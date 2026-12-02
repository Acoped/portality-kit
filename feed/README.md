# feed/

The studio's games list, `v1/games.json`, and its pictures, `v1/img/`. GitHub Pages publishes this folder; every
Portality game reads `https://acoped.github.io/portality-kit/feed/v1/games.json` at most once a start, when its card
first shows (and keeps the last good copy), so one pull request here changes every shipped game's "More from
Portality" card from each game's next start that shows the card (no game rebuilt). The fields are in `v1/SCHEMA.md`.

## Add a game

1. Add an entry to `games` with its `steam_app_id`, `state` and `names.en` at least; a short, factual `taglines.en`
   from its public store page; `store_url` (`https://store.steampowered.com/app/<id>/`); an `order` (gaps of 10
   leave room).
2. Its picture: either a capsule beside the feed or its Steam header.
   - Capsule: save its header capsule at 460x215 as `v1/img/<app id>_460x215.jpg` (JPEG, quality about 88, under
     300 KB; the two here are about 22 KB), set `capsule` to `img/<app id>_460x215.jpg` and `capsule_sha256` to its
     hash: `sha256sum v1/img/<file>` (Git Bash) or `(Get-FileHash v1\img\<file>).Hash.ToLower()` (PowerShell).
   - Steam header: set `header_url` to the header image on the store page (right-click the header on
     store.steampowered.com, copy the image address, drop any `?t=...`). Its path changes when the store art changes:
     update it then, or the games keep the picture they cached, or draw the name.
3. Bump `updated` to today (games keep whichever of their bundled copy and the feed is newer).
4. Check the file: valid JSON, unique app ids, every `capsule_sha256` matching its file. The games say in their logs
   what they left out (Us vs Them: `studio feed: left out games[2] (...): why`).

A game whose store page is not public yet stays out of this public file (listing it would leak its name); add it
when its page goes up, as `wishlist`.

## Hide a game

- For a while: set `show_until` (or `show_from`) to a date, `"YYYY-MM-DD"`, UTC, both days included.
- From one game's card only: add that game's app id to `hide_in`.
- Everywhere: set `state` to `hidden` (or remove the entry). Bump `updated` either way.

## Change words

Edit `names` and `taglines`; add a language by adding its code (`"sv": "..."`) to each. Keep taglines to about 45
characters: Us vs Them's small card shows one line of 280 px at 12 px (the four here, 40 to 47 characters, fit) and
cuts a longer one after its last whole word with an ellipsis; its wide card and tooltip show the whole tagline (at
most 100 characters).

## Keep the games' copies in step

Each game ships the file as its fallback (Us vs Them: `data/ui/more_games.json`, its capsules in
`assets/ui/more_games/<app id>.jpg`). Copy the new file into a game when you next build it; until then the game
shows the newer feed it fetched. A game reads only `v1`: a breaking change goes to a new `v2/` folder beside it.
