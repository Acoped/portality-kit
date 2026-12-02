extends SceneTree
## A check of `portality_feed.gd` with no network (portality-kit `clients/godot`): run it headless from a Godot 4
## project that holds both files and a copy of `feed/v1/games.json`:
##
##   godot --headless --path . -s res://<folder>/test_portality_feed.gd -- feed=res://<folder>/games.json
##
## It prints one line per check and quits with the number of failures.

var _failed: int = 0


func _init() -> void:
	var feed_path: String = "res://games.json"
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with("feed="):
			feed_path = arg.substr(5)
	var text: String = FileAccess.get_file_as_string(feed_path)
	var list: Dictionary = PortalityFeed.parse(text)
	var valid: bool = list["valid"]
	_ok(valid, "the feed reads (%s)" % list["error"])
	var ids: Array[int] = _ids(PortalityFeed.shown_of(list, 5510140, "2026-12-02"))
	_ok(ids == [5439380, 4270500, 1351180], "Us vs Them shows the other three by order: %s" % [ids])
	_ok(_ids(PortalityFeed.shown_of(list, 5439380, "2026-12-02")) == [5510140, 4270500, 1351180],
			"Crate Escape shows the other three: never its own")
	var g: Dictionary = PortalityFeed.shown_of(list, 5510140, "2026-12-02")[0]
	_ok(PortalityFeed.text_of(g, "names", "sv") == "Crate Escape: Program & Deliver", "a missing language: English")
	for bad: String in ["", "[]", "{not json", "{\"schema\": 2, \"games\": []}", "{\"schema\": 1}"]:
		var bad_valid: bool = PortalityFeed.parse(bad)["valid"]
		_ok(not bad_valid, "no list: %s" % bad)
	var odd: String = JSON.stringify({"schema": 1, "updated": "2027-01-01", "extra": true, "games": [
		{"steam_app_id": 111, "state": "released", "names": {"en": "A"}, "order": 2},
		{"steam_app_id": 222, "state": "hidden", "names": {"en": "B"}},
		{"steam_app_id": 333, "state": "wishlist", "names": {"sv": "C"}},
		{"steam_app_id": 444, "state": "released", "names": {"en": "D"}, "store_url": "https://example.com/"},
		{"steam_app_id": 555, "state": "released", "names": {"en": "E"}, "header_url": "https://example.com/e.jpg"},
		{"steam_app_id": 666, "state": "released", "names": {"en": "F"}, "show_until": "2026-12-01"},
		{"steam_app_id": 777, "state": "early_access", "names": {"en": "G"}, "order": 1, "hide_in": [999]},
		{"steam_app_id": 888.5, "state": "released", "names": {"en": "H"}},
		{"steam_app_id": 1001, "state": "released", "names": {"en": "I"}, "show_from": 5},
		{"steam_app_id": 1002, "state": "released", "names": {"en": "J"},
				"store_url": "https://store.steampowered.com/app/1002/#x"},
		{"steam_app_id": 111, "state": "released", "names": {"en": "A again"}},
	]})
	var odd_list: Dictionary = PortalityFeed.parse(odd)
	var odd_ids: Array[int] = _ids(PortalityFeed.shown_of(odd_list, 1, "2026-12-02"))
	_ok(odd_ids == [777, 111], "rules: states, names, hosts, dates, ids: %s" % [odd_ids])
	_ok(_ids(PortalityFeed.shown_of(odd_list, 999, "2026-12-02")) == [111], "hide_in")
	var capsule: PackedByteArray = FileAccess.get_file_as_bytes(feed_path.get_base_dir().path_join(
			"img/5439380_460x215.jpg"))
	if not capsule.is_empty():
		var img: Image = PortalityFeed.image_of(capsule)
		_ok(img != null and img.get_size() == Vector2i(460, 215), "a capsule reads, 460x215")
	_ok(PortalityFeed.image_of("<html>".to_utf8_buffer()) == null, "no picture: null")
	var node: PortalityFeed = PortalityFeed.new()
	node.own_app_id = 5510140
	node.bundled_path = feed_path
	node.online = false
	root.add_child(node)
	node.start()
	_ok(_ids(node.shown("2026-12-02")) == [5439380, 4270500, 1351180], "offline: the bundled list")
	node.queue_free()
	print("portality feed client: %d failed" % _failed)
	quit(_failed)


func _ok(cond: bool, what: String) -> void:
	print(("ok   " if cond else "FAIL ") + what)
	if not cond:
		_failed += 1


static func _ids(games: Array[Dictionary]) -> Array[int]:
	var out: Array[int] = []
	for g: Dictionary in games:
		out.append(g["app_id"])
	return out
