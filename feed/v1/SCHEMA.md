# The studio games feed, schema 1

`feed/v1/games.json` lists Portality's games for the "More from Portality" card that every game of the studio shows
on its main menu. GitHub Pages serves it at:

    https://acoped.github.io/portality-kit/feed/v1/games.json

Each game also ships a copy of this file (Us vs Them: `data/ui/more_games.json`). A game shows its copy whenever the
feed is missing, late or bad, so a game never needs the network to show its card.

## The file

```json
{
  "schema": 1,
  "updated": "2026-12-02",
  "studio": { "name": "Portality", "url": "https://portality.co" },
  "message": { "en": { "short": "...", "headline": "Enjoying {game}?", "body": "..." } },
  "games": [ { ...a game... } ]
}
```

| Field | Rule |
| --- | --- |
| `schema` | `1`. A client reads only the schema it knows; a breaking change is published as `feed/v2/` beside this one, and `v1` stays as it is for the games already shipped. |
| `updated` | `"YYYY-MM-DD"`. Of two good lists (a game's bundled copy and its cached feed) the newer wins, so bump it on every change. |
| `studio`, `message` | Optional texts for clients without texts of their own (`{game}` is the asking game's name). Us vs Them uses its own translated texts instead. |
| `games` | An array of at most 32 games. |

A game:

| Field | Rule |
| --- | --- |
| `steam_app_id` | Required. The game's Steam app id, unique in the list. |
| `state` | Required. `released`, `early_access`, `wishlist` (store page up, not out yet) or `hidden` (listed, never shown). |
| `names` | Required. A text per language code (`"en"`, `"sv"`, `"de"`...); `"en"` is required. At most 64 characters. |
| `taglines` | Optional. As `names`, at most 100 characters; short and factual, from the game's public store page. About 45 characters fit a small card's one line (README "Change words"). |
| `id` | Optional. A readable name for the entry (`"crate_escape"`), at most 64 characters. |
| `capsule` | Optional. A picture beside the feed: `"img/<app id>_460x215.jpg"` (JPEG or PNG, 460x215). |
| `capsule_sha256` | With `capsule`: its SHA-256 in lowercase hex. A client keeps a fetched capsule only when its hash matches. |
| `header_url` | Optional. The game's header capsule on Steam's image servers (`https://shared.fastly.steamstatic.com/...`, `shared.akamai`, `shared.cloudflare`, or the `cdn.` hosts of the same three). No query, no port. Used when there is no `capsule`. |
| `store_url` | Optional. `https://store.steampowered.com/app/<steam_app_id>/` (that game's page, no query or `#`); left out, clients build it. |
| `order` | Optional whole number, lowest first; ties keep the file's order. |
| `show_from`, `show_until` | Optional `"YYYY-MM-DD"` (UTC, both days included): the card shows the game only between them. |
| `hide_in` | Optional array of app ids whose cards leave this game out (a sequel that should not advertise to its own original, for example). |

Any other field is ignored, so new optional fields can be added to v1 without breaking a shipped game.

## What every client does

- Shows only `released`, `early_access` and `wishlist` games, never its own app id, never a game whose `hide_in` names
  it, only inside its dates (UTC), by `order`. Owned games (Steam's licences) may go last.
- Falls back to `"en"` for a missing language.
- Strict: a file that is no JSON object, has another `schema` or no `games` array is ignored (the bundled copy stays);
  a game that breaks a rule is left out and the rest stands.
- Fetches the feed at most once a start, with a short timeout (Us vs Them: 4 s), at most 64 KB, a plain GET with no
  query, cookies or identifiers; revalidates with the cached copy's ETag (`If-None-Match`; a web page leaves that to
  the browser's cache). Never in tests or other automated runs, never when the player turned the card off.
- Fetches a picture only from the feed's own folder (a `capsule`) or Steam's image servers (a `header_url`), at most
  300 KB, only a JPEG or PNG of a sane size (32x16 to 1024x512), and caches it; a game without a picture is drawn
  (its name on the studio's navy, `#01295d`, over a cyan line, `#3ecffc`).
- Opens a store page in the Steam overlay (`ActivateGameOverlayToStore`), else in the browser with
  `?utm_source=<game>`. Never asks for a review, never rewards a click (Steam's rules forbid both).
