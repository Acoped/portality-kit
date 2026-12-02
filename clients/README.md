# clients/

One small client per engine family for the studio games feed (`../feed/v1/games.json`, fields in
`../feed/v1/SCHEMA.md`). Copy the one your game needs; each folder's README shows how and what was checked.

| Folder | For | Steam overlay and ownership through | Checked |
|---|---|---|---|
| `godot/` | Godot 4 (GDScript), as in Us vs Them | GodotSteam, when it runs | 14 checks, Godot 4.7.2, strict typing |
| `unity/` | Unity 2021.3+ (C#) | Steamworks.NET (`PORTALITY_STEAMWORKS`) | compiled with Unity's compiler; 16 list checks |
| `js/` | Web pages, Electron, Node 20+ | steamworks.js hooks (main process) | 36 checks, Node 24 |

An Unreal game would do the same with the HTTP module (`FHttpModule`, a GET with a timeout) and the Steamworks SDK's
`SteamFriends()->ActivateGameOverlayToStore`; no client is written for it yet.

## Every client keeps the same rules

- Show a game only when its `state` is `released`, `early_access` or `wishlist`, it is not this game (`own app id`)
  and not hidden from it (`hide_in`), and today (UTC) is inside `show_from` and `show_until`. Sort by `order`, then
  the file's order. Show the games the player owns (Steam ownership) last.
- Start from the newer (by `updated`) of the copy shipped with the game and the cached copy; a good fetched list
  replaces both. A list that is not schema 1 is ignored; a game that breaks a rule is left out, the rest stay.
- Ask the feed at most once a start, a plain GET with no query, cookies or identifiers; never in tests, automated runs
  or when the player turned the card off (each client's `online` flag). Keep the last good copy for offline starts.
- Pictures: a capsule beside the feed (checked against `capsule_sha256` when given) or a Steam header from Steam's
  image servers; at most 300 KB, JPEG or PNG. With no picture, draw the game's name on the studio navy `#01295d` with
  a cyan `#3ecffc` line.
- Open the store page in the Steam overlay when Steam runs, else in the browser with `?utm_source=<game>`.
- Steam's rules for such a card: never ask for a review, never reward a click. Keep it off the play screens (Us vs
  Them shows it on the main menu only, from the 5th start).
