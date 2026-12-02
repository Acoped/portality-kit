// A check of PortalityFeed's list rules with no network and no Unity player (portality-kit clients/unity): build it
// as a console program beside PortalityFeed.dll (see README.md) and run it with the path of feed/v1/games.json.
// It prints one line per check and exits with the number of failures.
using System;
using System.IO;
using System.Linq;

public static class PortalityFeedCheck
{
    static int failed;

    static void Ok(bool cond, string what)
    {
        Console.WriteLine((cond ? "ok   " : "FAIL ") + what);
        if (!cond) failed++;
    }

    static uint[] Ids(PortalityFeed.GamesList list, uint own, string today) =>
        PortalityFeed.ShownOf(list, own, today).Select(g => g.AppId).ToArray();

    public static int Main(string[] args)
    {
        var list = PortalityFeed.Parse(File.ReadAllText(args.Length > 0 ? args[0] : "games.json"));
        Ok(list.Valid, "the feed reads (" + list.Error + ")");
        Ok(list.Updated == "2026-12-02", "dates stay text: " + list.Updated);
        var ids = Ids(list, 5510140, "2026-12-02");
        Ok(ids.SequenceEqual(new uint[] { 5439380, 4270500, 1351180 }),
            "Us vs Them shows the other three by order: " + string.Join(",", ids));
        Ok(Ids(list, 5439380, "2026-12-02").SequenceEqual(new uint[] { 5510140, 4270500, 1351180 }),
            "Crate Escape shows the other three: never its own");
        var g = PortalityFeed.ShownOf(list, 5510140, "2026-12-02")[0];
        Ok(g.Name("sv") == "Crate Escape: Program & Deliver", "a missing language: English");
        Ok(g.StoreUrl == "https://store.steampowered.com/app/5439380/", "its store page: " + g.StoreUrl);
        foreach (var bad in new[] { "", "[]", "{not json", "{\"schema\": 2, \"games\": []}", "{\"schema\": 1}",
            "{\"schema\": \"1\", \"games\": []}" })
            Ok(!PortalityFeed.Parse(bad).Valid, "no list: " + bad);
        var odd = PortalityFeed.Parse(@"{""schema"": 1.0, ""updated"": ""2027-01-01T10:00:00Z"", ""extra"": true, ""games"": [
            {""steam_app_id"": 111, ""state"": ""released"", ""names"": {""en"": ""A""}, ""order"": 2},
            {""steam_app_id"": 222, ""state"": ""hidden"", ""names"": {""en"": ""B""}},
            {""steam_app_id"": 333, ""state"": ""wishlist"", ""names"": {""sv"": ""C""}},
            {""steam_app_id"": 444, ""state"": ""released"", ""names"": {""en"": ""D""}, ""store_url"": ""https://example.com/""},
            {""steam_app_id"": 555, ""state"": ""released"", ""names"": {""en"": ""E""}, ""header_url"": ""https://example.com/e.jpg""},
            {""steam_app_id"": 666, ""state"": ""released"", ""names"": {""en"": ""F""}, ""show_until"": ""2026-12-01""},
            {""steam_app_id"": 777, ""state"": ""early_access"", ""names"": {""en"": ""G""}, ""order"": 1, ""hide_in"": [999]},
            {""steam_app_id"": 888.5, ""state"": ""released"", ""names"": {""en"": ""H""}},
            {""steam_app_id"": -9, ""state"": ""released"", ""names"": {""en"": ""I""}},
            {""steam_app_id"": 1001, ""state"": ""released"", ""names"": {""en"": ""K""}, ""show_from"": 5},
            {""steam_app_id"": 1002, ""state"": ""released"", ""names"": {""en"": ""J""},
                ""store_url"": ""https://store.steampowered.com/app/1002/#x""},
            {""steam_app_id"": 111, ""state"": ""released"", ""names"": {""en"": ""A again""}}
        ]}");
        Ok(odd.Valid && odd.Updated == "2027-01-01T10:00:00Z", "a whole float schema reads; a timestamp stays text: "
            + odd.Updated);
        Ok(Ids(odd, 1, "2026-12-02").SequenceEqual(new uint[] { 777, 111 }), "rules: states, names, hosts, dates, ids: "
            + string.Join(",", Ids(odd, 1, "2026-12-02")));
        Ok(Ids(odd, 999, "2026-12-02").SequenceEqual(new uint[] { 111 }), "hide_in");
        Ok(odd.Games.First(x => x.AppId == 111).Name("en") == "A", "a repeated app id: the first stays");
        Console.WriteLine("portality feed client (C#): " + failed + " failed");
        return failed;
    }
}
