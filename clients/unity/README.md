# clients/unity

`PortalityFeed.cs` is a `MonoBehaviour` that reads the studio games feed for a "More from Portality" card in a Unity
game (Unity 2021.3 or newer). The same rules as the Godot client, in C#.

## Set up

1. Package Manager > Add package by name: `com.unity.nuget.newtonsoft-json`.
2. Copy `PortalityFeed.cs` into `Assets/`, and a copy of `feed/v1/games.json` (for example
   `Assets/Portality/portality_games.json`, a TextAsset).
3. With Steamworks.NET in the project, add `PORTALITY_STEAMWORKS` to Player Settings > Scripting Define Symbols: the
   store page then opens in the Steam overlay and `Owns` asks Steam. Without it both fall back (the browser, false).
4. Put the component on the main menu, drag the TextAsset to `bundled`, set `ownAppId` and `utmSource`, optionally
   drag shipped capsules to `bundledCapsules`.

```csharp
feed.online = !Application.isBatchMode && playerWantsCard;   // false: never touches the network
feed.Changed += Redraw;
feed.Begin();

void Redraw()
{
    foreach (var g in feed.Shown())                             // by order, public states, dates honoured
    {
        var name = g.Name(lang);                                 // "en" when the language is missing
        var picture = feed.Art(g);                               // null: draw the name on #01295d with a #3ecffc line
        var owned = feed.Owns(g.AppId);                          // show those last
    }
}

feed.OpenStore(game);                                           // Steam overlay, else the browser with utm_source
```

What it does: `Begin()` reads the newer of the bundled copy and its cache (`Application.persistentDataPath/
portality_feed/`), then asks the feed once (a plain GET, 4 s, 64 KB, the cached ETag as `If-None-Match`); a good
answer replaces the list and the cache, a 304 keeps it, anything else is ignored. Then it fetches the missing pictures
one at a time (300 KB, JPEG or PNG, 32x16 to 1024x512, a capsule matching its `capsule_sha256` when the list gives
one). `Shown()` is empty until `Begin()` has run. Steam calls before Steam is initialised fall back as above.

Card rules (Steam's): never ask for a review, never reward a click.

## Checked

- Compiled with Unity 2021.3.41f1's own C# compiler (C# 9) against UnityEngine 2021.3, Newtonsoft.Json 3.2.1 and
  Steamworks.NET 2025.164.1, with and without `PORTALITY_STEAMWORKS`: no errors or warnings.
- `PortalityFeedCheck.cs` (a console program, keep it out of `Assets/`) checks the list rules with no network and no
  Unity player: 16 checks passed on .NET 5. It builds against the same references plus the runtime's own
  assemblies; run it as `dotnet PortalityFeedCheck.dll feed/v1/games.json`.
- Not run here: the fetch, the cache and the pictures in a Unity player. Try them in a scratch scene first.
