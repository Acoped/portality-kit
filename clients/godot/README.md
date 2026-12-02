# clients/godot

`portality_feed.gd` (`class_name PortalityFeed`, Godot 4.x) reads the studio games feed for a "More from Portality"
card. One file, no dependencies; GodotSteam is used when it runs (`Engine.has_singleton("Steam")`).

```gdscript
var feed: PortalityFeed = PortalityFeed.new()
feed.own_app_id = 5439380                                 # this game's Steam app id: never shown on its own card
feed.bundled_path = "res://data/portality_games.json"     # a copy of feed/v1/games.json, shipped with the game
feed.bundled_art_dir = "res://assets/portality_games"     # optional: <app id>.jpg capsules shipped with the game
feed.utm_source = "crate_escape"                          # browser store links get ?utm_source=crate_escape
feed.online = not automated_run and player_wants_card    # false: never touches the network
add_child(feed)
feed.changed.connect(redraw_card)
feed.start()

for game: Dictionary in feed.shown():                     # by order, public states, dates honoured
	var name: String = PortalityFeed.text_of(game, "names", TranslationServer.get_locale().left(2))
	var picture: Texture2D = feed.art(game)               # null: draw the name on #01295d with a #3ecffc line
	...
feed.open_store(game)                                     # Steam overlay, else the browser
```

What it does: reads the newer of the bundled copy and its cache (`user://cache/portality_feed/`), then asks the feed
once (a plain GET, 4 s, 64 KB, the cached ETag as `If-None-Match`); a good answer replaces the list and the cache, a
304 keeps it, anything else is ignored. Then it fetches the missing pictures one at a time (300 KB, JPEG or PNG,
32x16 to 1024x512; a capsule must match its `capsule_sha256` when the list gives one). `owns(app_id)` asks Steam
whether the player owns a game (show those last). `shown()` is empty until `start()` has run.

A game breaking a rule is left out of the list: no `names.en`, an unknown `state`, a `store_url` that is not its own
Steam page (or has a `?` or `#`), a `header_url` off Steam's image servers, a date that is not `YYYY-MM-DD`.

Card rules (Steam's): never ask for a review, never reward a click.

`test_portality_feed.gd` checks it with no network. Put both files, `games.json` and `img/5439380_460x215.jpg` in a
project and run `godot --headless --path . -s res://test_portality_feed.gd -- feed=res://games.json`; it prints a line
per check and quits with the failures (0). It passed (14 checks) on Godot 4.7.2 with every unsafe-typing warning as
an error.
