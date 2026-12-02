// The Portality studio games feed for a Unity game (portality-kit clients/unity; the fields in feed/v1/SCHEMA.md).
// Needs com.unity.nuget.newtonsoft-json. For the Steam overlay and ownership it uses Steamworks.NET: define
// PORTALITY_STEAMWORKS (Player Settings > Scripting Define Symbols) in a project that has it.
using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.Networking;
#if PORTALITY_STEAMWORKS
using Steamworks;
#endif

public class PortalityFeed : MonoBehaviour
{
    public const string FeedUrl = "https://acoped.github.io/portality-kit/feed/v1/games.json";
    public const int Schema = 1;
    const int FeedTimeoutS = 4;
    const int FeedMaxBytes = 65536;
    const int ArtTimeoutS = 8;
    const int ArtMaxBytes = 307200;
    const int GamesMax = 32;
    const string StorePrefix = "https://store.steampowered.com/app/";
    static readonly string[] PublicStates = { "released", "early_access", "wishlist" };
    static readonly string[] States = { "released", "early_access", "wishlist", "hidden" };
    static readonly string[] ArtHosts = {
        "shared.fastly.steamstatic.com", "shared.akamai.steamstatic.com", "shared.cloudflare.steamstatic.com",
        "cdn.fastly.steamstatic.com", "cdn.akamai.steamstatic.com", "cdn.cloudflare.steamstatic.com" };

    public class Game
    {
        public uint AppId;
        public string State = "";
        public Dictionary<string, string> Names = new Dictionary<string, string>();
        public Dictionary<string, string> Taglines = new Dictionary<string, string>();
        public string Capsule = "", CapsuleSha256 = "", HeaderUrl = "", StoreUrl = "";
        public long Order;
        public int Index;
        public string ShowFrom = "", ShowUntil = "";
        public List<uint> HideIn = new List<uint>();

        // Its name or tagline in `lang` ("sv"), else English.
        public string Name(string lang) => Names.TryGetValue(lang, out var t) ? t : Names["en"];
        public string Tagline(string lang) =>
            Taglines.TryGetValue(lang, out var t) ? t : (Taglines.TryGetValue("en", out var en) ? en : "");
    }

    public class GamesList
    {
        public bool Valid;
        public string Error = "", Updated = "";
        public List<Game> Games = new List<Game>();
    }

    [Serializable]
    public class BundledCapsule
    {
        public uint appId;
        public Texture2D capsule;
    }

    [Tooltip("This game's Steam app id: its own card never shows it.")]
    public uint ownAppId;
    [Tooltip("This game's copy of feed/v1/games.json (shown until a newer feed arrives, and when the network fails).")]
    public TextAsset bundled;
    [Tooltip("Capsules shipped with the game (optional).")]
    public List<BundledCapsule> bundledCapsules = new List<BundledCapsule>();
    [Tooltip("Browser store links get ?utm_source=<this> (empty: none).")]
    public string utmSource = "";
    [Tooltip("False: never reaches the network (tests, automated runs, the card turned off).")]
    public bool online = true;

    // Fires when a fetched list or picture arrives: draw the card again.
    public event Action Changed;
    public GamesList Current { get; private set; } = new GamesList();

    readonly Dictionary<uint, Texture2D> art = new Dictionary<uint, Texture2D>();
    bool asked;
    static string CacheDir => Path.Combine(Application.persistentDataPath, "portality_feed");

    // Reads the newer of the bundled copy and the cache, then (when online) asks the feed once.
    public void Begin()
    {
        var bundledList = Parse(bundled != null ? bundled.text : "");
        var cachedList = Parse(ReadText(Path.Combine(CacheDir, "games.json")));
        Current = Newer(cachedList, bundledList) ? cachedList : bundledList;
        if (online && !asked)
        {
            asked = true;
            var etag = cachedList.Valid ? ReadText(Path.Combine(CacheDir, "games.etag")).Trim() : "";
            StartCoroutine(FetchFeed(etag));
        }
    }

    // The games to show today (UTC): public states, never this game or one hidden from it, inside their dates, by
    // order, then the file's order.
    public List<Game> Shown() => ShownOf(Current, ownAppId, DateTime.UtcNow.ToString("yyyy-MM-dd"));

    public static List<Game> ShownOf(GamesList list, uint own, string today) =>
        list.Games.Where(g => PublicStates.Contains(g.State) && g.AppId != own && !g.HideIn.Contains(own)
                && (g.ShowFrom == "" || string.CompareOrdinal(today, g.ShowFrom) >= 0)
                && (g.ShowUntil == "" || string.CompareOrdinal(today, g.ShowUntil) <= 0))
            .OrderBy(g => g.Order).ThenBy(g => g.Index).ToList();

    // A game's picture: its bundled capsule, else the one fetched into the cache, else null (draw its name on
    // #01295d over a #3ecffc line).
    public Texture2D Art(Game g)
    {
        if (art.TryGetValue(g.AppId, out var tex)) return tex;
        tex = bundledCapsules.FirstOrDefault(c => c != null && c.appId == g.AppId)?.capsule;
        if (tex == null)
        {
            var path = ArtFile(g);
            if (path == "" || !File.Exists(path)) return null;
            tex = new Texture2D(2, 2);
            if (!tex.LoadImage(File.ReadAllBytes(path)))
            {
                Destroy(tex);
                return null;
            }
        }
        art[g.AppId] = tex;
        return tex;
    }

    // Opens the game's store page: the Steam overlay when it runs, else the browser.
    public void OpenStore(Game g)
    {
#if PORTALITY_STEAMWORKS
        try
        {
            if (SteamUtils.IsOverlayEnabled())
            {
                SteamFriends.ActivateGameOverlayToStore(new AppId_t(g.AppId),
                    EOverlayToStoreFlag.k_EOverlayToStoreFlag_None);
                return;
            }
        }
        catch (InvalidOperationException) { } // Steam not initialised: the browser
#endif
        Application.OpenURL(g.StoreUrl + (utmSource != "" ? "?utm_source=" + UnityWebRequest.EscapeURL(utmSource) : ""));
    }

    // True when the player's Steam account owns the game (show those last); false without Steam.
    public bool Owns(uint appId)
    {
#if PORTALITY_STEAMWORKS
        try { return SteamApps.BIsSubscribedApp(new AppId_t(appId)); }
        catch (InvalidOperationException) { return false; }
#else
        return false;
#endif
    }

    // ---- the list ----

    // Strict: no JSON object, another schema or no games array is no list; a game that breaks a rule is left out.
    public static GamesList Parse(string text)
    {
        var list = new GamesList();
        JObject root;
        try
        {
            // Dates stay text: by default Newtonsoft reads a timestamp ("2027-01-01T10:00:00Z") as a DateTime.
            using (var reader = new JsonTextReader(new StringReader(text)) { DateParseHandling = DateParseHandling.None })
                root = JObject.Load(reader);
        }
        catch (Exception) { root = null; }
        if (root == null)
        {
            list.Error = "not a JSON object";
            return list;
        }
        if (Int(root["schema"]) != Schema || !(root["games"] is JArray entries))
        {
            list.Error = "not schema " + Schema + " with a games array";
            return list;
        }
        list.Valid = true;
        list.Updated = Str(root["updated"]);
        var seen = new HashSet<uint>();
        for (int i = 0; i < entries.Count && i < GamesMax; i++)
        {
            var g = ReadGame(entries[i] as JObject, i);
            if (g != null && seen.Add(g.AppId)) list.Games.Add(g);
        }
        return list;
    }

    static Game ReadGame(JObject e, int index)
    {
        if (e == null) return null;
        var id = Int(e["steam_app_id"]) ?? 0;
        var g = new Game
        {
            Index = index,
            State = Str(e["state"]),
            Names = Texts(e["names"], 64),
            Taglines = Texts(e["taglines"], 100),
            Capsule = Str(e["capsule"]),
            CapsuleSha256 = Str(e["capsule_sha256"]).ToLowerInvariant(),
            HeaderUrl = Str(e["header_url"]),
            StoreUrl = Str(e["store_url"]),
            Order = Int(e["order"]) ?? 0,
            ShowFrom = Str(e["show_from"]),
            ShowUntil = Str(e["show_until"]),
        };
        if (id <= 0 || id > uint.MaxValue || !States.Contains(g.State) || !g.Names.ContainsKey("en")) return null;
        g.AppId = (uint)id;
        var page = StorePrefix + g.AppId;
        if (g.StoreUrl == "") g.StoreUrl = page + "/";
        else if (!(g.StoreUrl == page || g.StoreUrl.StartsWith(page + "/"))
            || g.StoreUrl.IndexOfAny(new[] { '?', '#' }) >= 0) return null;
        if (!IsDay(g.ShowFrom) || !IsDay(g.ShowUntil)) return null;
        if (g.Capsule.Contains("..") || g.Capsule.Contains(":") || g.Capsule.StartsWith("/")) return null;
        if (g.HeaderUrl != "" && !ArtHostOk(g.HeaderUrl)) return null;
        if (e["hide_in"] is JArray hide)
            foreach (var h in hide)
                g.HideIn.Add(Int(h) is long n && n > 0 && n <= uint.MaxValue ? (uint)n : 0);
        return g;
    }

    // A whole number (an integer or a float with no fraction), else null.
    static long? Int(JToken t)
    {
        try
        {
            if (t == null) return null;
            if (t.Type == JTokenType.Integer) return (long)t;
            if (t.Type != JTokenType.Float) return null;
            var d = (double)t;
            return !double.IsInfinity(d) && Math.Floor(d) == d && Math.Abs(d) < 9e15 ? (long)d : (long?)null;
        }
        catch (OverflowException) { return null; }
    }

    // "" or a "YYYY-MM-DD" text.
    static bool IsDay(string s) =>
        s == "" || System.Text.RegularExpressions.Regex.IsMatch(s, "^[0-9]{4}-[0-9]{2}-[0-9]{2}$");

    static string Str(JToken t) => t == null || t.Type == JTokenType.Null ? "" : t.ToString();

    static Dictionary<string, string> Texts(JToken t, int most)
    {
        var o = new Dictionary<string, string>();
        if (t is JObject obj)
            foreach (var p in obj.Properties())
            {
                if (p.Value.Type != JTokenType.String) continue;
                var s = p.Value.ToString();
                if (s.Length > 0 && s.Length <= most) o[p.Name] = s;
            }
        return o;
    }

    static bool ArtHostOk(string url) =>
        url.StartsWith("https://") && !url.Contains("?") && ArtHosts.Contains(url.Substring(8).Split('/')[0]);

    static bool Newer(GamesList a, GamesList b) =>
        a.Valid && (!b.Valid || string.CompareOrdinal(a.Updated, b.Updated) > 0);

    // ---- the network and the cache ----

    IEnumerator FetchFeed(string etag)
    {
        using (var req = UnityWebRequest.Get(FeedUrl))
        {
            req.timeout = FeedTimeoutS;
            if (etag != "") req.SetRequestHeader("If-None-Match", etag);
            yield return Send(req, FeedMaxBytes);
            var code = Code(req, FeedMaxBytes);
            if (code == 200)
            {
                var body = req.downloadHandler.data;
                var fresh = Parse(Encoding.UTF8.GetString(body));
                if (!fresh.Valid)
                {
                    Debug.LogWarning("portality feed: a bad list (" + fresh.Error + "); the bundled one stays");
                    yield break;
                }
                Write(Path.Combine(CacheDir, "games.json"), body);
                var tag = req.GetResponseHeader("ETag");
                if (!string.IsNullOrEmpty(tag)) Write(Path.Combine(CacheDir, "games.etag"), Encoding.UTF8.GetBytes(tag));
                Current = fresh;
                art.Clear();
                Changed?.Invoke();
            }
            else if (code != 304) yield break;
        }
        foreach (var g in Shown())
            if (Art(g) == null && ArtUrl(g) != "") yield return FetchArt(g);
    }

    IEnumerator FetchArt(Game g)
    {
        using (var req = UnityWebRequest.Get(ArtUrl(g)))
        {
            req.timeout = ArtTimeoutS;
            yield return Send(req, ArtMaxBytes);
            if (Code(req, ArtMaxBytes) != 200) yield break;
            var body = req.downloadHandler.data;
            if (g.Capsule != "" && g.CapsuleSha256 != "" && Sha256(body) != g.CapsuleSha256) yield break;
            var tex = new Texture2D(2, 2);
            var ok = tex.LoadImage(body) && tex.width >= 32 && tex.height >= 16 && tex.width <= 1024 && tex.height <= 512;
            Destroy(tex);
            if (!ok) yield break;
            Write(ArtFile(g), body);
            art.Remove(g.AppId);
            Changed?.Invoke();
        }
    }

    // Sends `req` and stops it once it holds more than `maxBytes`.
    static IEnumerator Send(UnityWebRequest req, int maxBytes)
    {
        var op = req.SendWebRequest();
        while (!op.isDone)
        {
            if (req.downloadedBytes > (ulong)maxBytes)
            {
                req.Abort();
                yield break;
            }
            yield return null;
        }
    }

    // The answer's HTTP code, or 0 (no answer, a network error, or a body over `maxBytes`).
    static long Code(UnityWebRequest req, int maxBytes)
    {
        if (req.responseCode == 304) return 304;
        if (req.result != UnityWebRequest.Result.Success) return 0;
        var data = req.downloadHandler.data;
        return data != null && data.Length <= maxBytes ? req.responseCode : 0;
    }

    // A picture's URL: its capsule beside the feed, else its Steam header.
    static string ArtUrl(Game g) =>
        g.Capsule != "" ? FeedUrl.Substring(0, FeedUrl.LastIndexOf('/') + 1) + g.Capsule : g.HeaderUrl;

    static string ArtFile(Game g)
    {
        var url = ArtUrl(g);
        if (url == "") return "";
        var ext = url.EndsWith(".png", StringComparison.OrdinalIgnoreCase) ? ".png" : ".jpg";
        return Path.Combine(CacheDir, "art_" + g.AppId + "_" + Sha256(Encoding.UTF8.GetBytes(url)).Substring(0, 12) + ext);
    }

    static string Sha256(byte[] bytes)
    {
        using (var sha = System.Security.Cryptography.SHA256.Create())
            return string.Concat(sha.ComputeHash(bytes).Select(b => b.ToString("x2")));
    }

    static string ReadText(string path) => File.Exists(path) ? File.ReadAllText(path) : "";

    static void Write(string path, byte[] bytes)
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            File.WriteAllBytes(path, bytes);
        }
        catch (IOException e) { Debug.LogWarning("portality feed: no cache (" + e.Message + ")"); }
    }
}
