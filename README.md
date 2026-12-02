# Portality Kit

The shared pieces every Portality AB game uses, kept in one place:

| Folder | What it is | How a game uses it |
|---|---|---|
| [`brand/`](brand/) | The Portality mark, wordmark and lockups (SVG and PNG, light and dark), the colours, clear space and minimum sizes | Copy the files you need |
| [`splash/`](splash/) | The animated Portality splash (about 4.6 s, with the spoken name): OGV for Godot, MP4 (H.264) for Unity, Unreal and the web, and its sound as WAV | Bundle it and play it before the game's own intro (see `splash/README.md` for each engine) |
| [`feed/v1/`](feed/v1/) | `games.json`, the live list of our games for the "More from Portality" card | Each game reads it at start and falls back to a bundled copy |
| [`clients/`](clients/) | Small readers for the feed: GDScript (Godot), C# (Unity) and JavaScript | Copy the one for your engine |

## One place, every game

- **The games list is live.** Every game fetches
  [`https://acoped.github.io/portality-kit/feed/v1/games.json`](https://acoped.github.io/portality-kit/feed/v1/games.json)
  once per start (GitHub Pages serves this repository's `feed/` folder). Edit `feed/v1/games.json` here and every
  game shows the change at its next start, with no game update: add a game when its store page goes public, change
  its state from "coming soon" to "out now", reorder, or hide one. A game never lists itself. Each game also ships a
  copy of the file, so the card still works offline, behind a firewall or if the feed is ever unreachable.
- **The splash and the logos are bundled.** A splash has to play instantly at start and offline, so each game ships
  its own copy. To update every game, change the files here, then copy them into each game (or add this repository
  as a git submodule and pull) when that game next ships an update.
- **Breaking changes** to the feed's format get a new version folder (`feed/v2/`); `v1` stays as it is for the games
  already out.

## Rules the card keeps (Steam's and ours)

- It never asks for a review, and nothing rewards a click (Steam forbids asking for reviews from inside a game).
- It shows only on the main menu, never during play, from a game's 5th start on, and players can turn it off in
  Settings ("Show our other games"); off also stops the fetch.
- It sends nothing about the player: one plain HTTPS GET of a static file.

## Licence

- The code in `clients/` is under the MIT licence (see `LICENSE`).
- Everything in `brand/` and `splash/` is Portality AB's brand: all rights reserved. It may be used in Portality AB's
  own games and materials, and by press and storefronts to refer to Portality AB, but not modified or used to suggest
  endorsement. The wordmark is set in Rajdhani (SIL Open Font Licence 1.1, outlined to paths). The splash's voice is
  generated with Kokoro (Apache 2.0).
