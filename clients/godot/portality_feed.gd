class_name PortalityFeed
extends Node
## The Portality studio games feed for a Godot 4 game (portality-kit `clients/godot`; the fields in
## `feed/v1/SCHEMA.md`). Us vs Them's own code is the same idea split by module (`StudioGames`, `GamesFeed`,
## `StudioFeed`, `FeedFetcher`, `MoreGamesCard`).
##
## Add it under the main menu (or as an autoload), set `own_app_id` and `bundled_path` (your copy of `games.json`),
## call `start()`, and draw `shown()`; `changed` fires when a fetched list or picture arrives. `art(game)` is a game's
## picture (its bundled capsule from `bundled_art_dir`, else the one fetched into the cache, else null: draw its name).
## `open_store(game)` opens the store page in the Steam overlay through GodotSteam when it runs, else in the browser.
##
## Set `online` false in tests and every automated run, and when the player turned the card off: it then never
## reaches the network. The fetch is a plain GET with no query, cookies or identifiers, once a start, with the cached
## copy's ETag.

signal changed()

const FEED_URL: String = "https://acoped.github.io/portality-kit/feed/v1/games.json"
const SCHEMA: int = 1
const FEED_TIMEOUT_S: float = 4.0
const FEED_MAX_BYTES: int = 65536
const ART_TIMEOUT_S: float = 8.0
const ART_MAX_BYTES: int = 307200
const GAMES_MAX: int = 32
const PUBLIC_STATES: PackedStringArray = ["released", "early_access", "wishlist"]
const STATES: PackedStringArray = ["released", "early_access", "wishlist", "hidden"]
const ART_HOSTS: PackedStringArray = ["shared.fastly.steamstatic.com", "shared.akamai.steamstatic.com",
		"shared.cloudflare.steamstatic.com", "cdn.fastly.steamstatic.com", "cdn.akamai.steamstatic.com",
		"cdn.cloudflare.steamstatic.com"]
const STORE_PREFIX: String = "https://store.steampowered.com/app/"
const CACHE_DIR: String = "user://cache/portality_feed"

## This game's Steam app id: its own card never shows it.
@export var own_app_id: int = 0
## This game's copy of `games.json` (shown until a newer feed arrives, and whenever the network fails).
@export var bundled_path: String = "res://data/portality_games.json"
## Bundled capsules, `<app id>.jpg` ("" none).
@export var bundled_art_dir: String = ""
## `utm_source` of a store page opened in the browser ("" none).
@export var utm_source: String = ""
## False: never reaches the network (tests, automated runs, the card turned off).
@export var online: bool = true

## The list now: `{valid, error, updated, games}`, each game a Dictionary (see `parse`).
var list: Dictionary = {}

static var _day_rx: RegEx = RegEx.create_from_string("^[0-9]{4}-[0-9]{2}-[0-9]{2}$")

var _http: HTTPRequest = null
var _asked: bool = false
var _art_queue: Array[Dictionary] = []
var _art: Dictionary = {}


## Reads the newer of the bundled copy and the cache, then (when `online`) asks the feed once.
func start() -> void:
	var bundled: Dictionary = parse(_read_text(bundled_path))
	var cached: Dictionary = parse(_read_text(CACHE_DIR.path_join("games.json")))
	list = cached if _newer(cached, bundled) else bundled
	if online and not _asked:
		_asked = true
		var headers: PackedStringArray = PackedStringArray()
		var etag: String = _read_text(CACHE_DIR.path_join("games.etag")).strip_edges()
		var cached_valid: bool = cached.get("valid", false)
		if not etag.is_empty() and cached_valid:
			headers.append("If-None-Match: " + etag)
		_fetch(FEED_URL, FEED_MAX_BYTES, FEED_TIMEOUT_S, headers, _on_feed)


## The games to show on `today` ("YYYY-MM-DD", UTC; "" today): public states, never this game or one hidden from it,
## inside their dates, by `order`, then the file's order.
func shown(today: String = "") -> Array[Dictionary]:
	return shown_of(list, own_app_id, today if not today.is_empty() else Time.get_date_string_from_system(true))


## A game's picture: its bundled capsule, else its fetched one, else null (draw its name on the studio's navy).
func art(game: Dictionary) -> Texture2D:
	var app_id: int = game.get("app_id", 0)
	if _art.has(app_id):
		return _art[app_id]
	var tex: Texture2D = null
	var bundled: String = "" if bundled_art_dir.is_empty() else bundled_art_dir.path_join("%d.jpg" % app_id)
	if not bundled.is_empty() and ResourceLoader.exists(bundled):
		tex = load(bundled) as Texture2D
	if tex == null:
		var img: Image = image_of(_read_bytes(_art_file(game)))
		tex = ImageTexture.create_from_image(img) if img != null else null
	if tex != null:
		_art[app_id] = tex
	return tex


## Opens `game`'s store page: the Steam overlay when GodotSteam runs with it, else the browser.
func open_store(game: Dictionary) -> void:
	var app_id: int = game.get("app_id", 0)
	if Engine.has_singleton("Steam"):
		var steam: Object = Engine.get_singleton("Steam")
		if steam.call("isOverlayEnabled") == true:
			steam.call("activateGameOverlayToStore", app_id, 0)
			return
	var url: String = str(game.get("store_url", ""))
	OS.shell_open(url + ("?utm_source=" + utm_source.uri_encode() if not utm_source.is_empty() else ""))


## True when the player's Steam account owns `app_id` (show those last); false without GodotSteam.
func owns(app_id: int) -> bool:
	if not Engine.has_singleton("Steam"):
		return false
	return Engine.get_singleton("Steam").call("isSubscribedApp", app_id) == true


# ---- the list ----

## `text` as a list: `{valid, error, updated, games}`. Strict: no JSON object, another schema or no `games` array is no
## list; a game that breaks a rule is left out. Each game: `{app_id, state, names, taglines, capsule, capsule_sha256,
## header_url, store_url, order, index, show_from, show_until, hide_in}`.
static func parse(text: String) -> Dictionary:
	var out: Dictionary = {"valid": false, "error": "", "updated": "", "games": []}
	# A JSON instance reports a bad text quietly (JSON.parse_string prints an engine error).
	var json: JSON = JSON.new()
	var data: Variant = json.data if json.parse(text) == OK else null
	if not (data is Dictionary):
		out["error"] = "not a JSON object"
		return out
	var root: Dictionary = data
	if _int(root.get("schema"), -1) != SCHEMA or not (root.get("games") is Array):
		out["error"] = "not schema %d with a games array" % SCHEMA
		return out
	out["valid"] = true
	out["updated"] = str(root.get("updated", ""))
	var games: Array = []
	var seen: Dictionary = {}
	var entries: Array = root["games"]
	for i: int in range(mini(entries.size(), GAMES_MAX)):
		var g: Dictionary = _game(entries[i], i)
		if not g.is_empty() and not seen.has(g["app_id"]):
			seen[g["app_id"]] = true
			games.append(g)
	out["games"] = games
	return out


## The games of `of` that app `own` shows on `today` (see `shown`).
static func shown_of(of: Dictionary, own: int, today: String) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for v: Variant in of.get("games", []):
		var g: Dictionary = v
		var state: String = g["state"]
		var from: String = g["show_from"]
		var until: String = g["show_until"]
		var hide: Array = g["hide_in"]
		if not PUBLIC_STATES.has(state) or g["app_id"] == own or hide.has(own):
			continue
		if (not from.is_empty() and today < from) or (not until.is_empty() and today > until):
			continue
		out.append(g)
	out.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		return a["order"] < b["order"] or (a["order"] == b["order"] and a["index"] < b["index"]))
	return out


## A game's text in `lang`, else English: `field` "names" or "taglines".
static func text_of(game: Dictionary, field: String, lang: String) -> String:
	var texts: Dictionary = game.get(field, {})
	return str(texts.get(lang, texts.get("en", "")))


static func _game(v: Variant, index: int) -> Dictionary:
	if not (v is Dictionary):
		return {}
	var e: Dictionary = v
	var app_id: int = _int(e.get("steam_app_id"), 0)
	var names: Dictionary = _texts(e.get("names"), 64)
	var state: String = str(e.get("state", ""))
	if app_id <= 0 or not STATES.has(state) or not names.has("en"):
		return {}
	var store: String = str(e.get("store_url", ""))
	var page: String = "%s%d" % [STORE_PREFIX, app_id]
	if store.is_empty():
		store = page + "/"
	elif not (store == page or store.begins_with(page + "/")) or store.contains("?") or store.contains("#"):
		return {}
	var from: Variant = e.get("show_from", "")
	var until: Variant = e.get("show_until", "")
	if not (_is_day(from) and _is_day(until)):
		return {}
	var capsule: String = str(e.get("capsule", ""))
	if capsule.contains("..") or capsule.contains(":") or capsule.begins_with("/"):
		return {}
	var header: String = str(e.get("header_url", ""))
	if not header.is_empty() and not _art_host_ok(header):
		return {}
	var hide: Array = []
	for h: Variant in (e.get("hide_in", []) if e.get("hide_in", []) is Array else []):
		hide.append(_int(h, 0))
	return {"app_id": app_id, "state": state, "names": names, "taglines": _texts(e.get("taglines"), 100),
			"capsule": capsule, "capsule_sha256": str(e.get("capsule_sha256", "")).to_lower(), "header_url": header,
			"store_url": store, "order": _int(e.get("order", 0), 0), "index": index,
			"show_from": from, "show_until": until, "hide_in": hide}


## True for "" or a "YYYY-MM-DD" text.
static func _is_day(v: Variant) -> bool:
	return v is String and ((v as String).is_empty() or _day_rx.search(v as String) != null)


static func _texts(v: Variant, most: int) -> Dictionary:
	var out: Dictionary = {}
	if v is Dictionary:
		for k: Variant in (v as Dictionary):
			var t: Variant = (v as Dictionary)[k]
			if k is String and t is String and not (t as String).is_empty() and (t as String).length() <= most:
				out[k] = t
	return out


static func _int(v: Variant, fallback: int) -> int:
	if v is int:
		return v
	if v is float:
		var f: float = v
		if is_finite(f) and floorf(f) == f:
			return int(f)
	return fallback


static func _art_host_ok(url: String) -> bool:
	if not url.begins_with("https://") or url.contains("?"):
		return false
	var host: String = url.substr(8).get_slice("/", 0)
	return ART_HOSTS.has(host)


static func _newer(a: Dictionary, b: Dictionary) -> bool:
	var a_valid: bool = a.get("valid", false)
	var b_valid: bool = b.get("valid", false)
	return a_valid and (not b_valid or str(a["updated"]) > str(b["updated"]))


# ---- the network and the cache ----

func _on_feed(code: int, body: PackedByteArray, headers: PackedStringArray) -> void:
	if code == 200:
		var fresh: Dictionary = parse(body.get_string_from_utf8())
		var fresh_valid: bool = fresh["valid"]
		if not fresh_valid:
			push_warning("portality feed: a bad list (%s); the bundled one stays" % fresh["error"])
			return
		_write(CACHE_DIR.path_join("games.json"), body)
		for h: String in headers:
			if h.to_lower().begins_with("etag:"):
				_write(CACHE_DIR.path_join("games.etag"), h.substr(5).strip_edges().to_utf8_buffer())
		list = fresh
		_art.clear()
		changed.emit()
	elif code != 304:
		return
	for g: Dictionary in shown():
		if art(g) == null and not _art_url(g).is_empty():
			_art_queue.append(g)
	_next_art()


func _next_art() -> void:
	if _art_queue.is_empty():
		return
	var g: Dictionary = _art_queue.pop_front()
	_fetch(_art_url(g), ART_MAX_BYTES, ART_TIMEOUT_S, PackedStringArray(), _on_art.bind(g))


func _on_art(code: int, body: PackedByteArray, _headers: PackedStringArray, g: Dictionary) -> void:
	var sha: String = g["capsule_sha256"]
	var good: bool = code == 200 and image_of(body) != null
	if good and not str(g["capsule"]).is_empty() and not sha.is_empty():
		var ctx: HashingContext = HashingContext.new()
		ctx.start(HashingContext.HASH_SHA256)
		ctx.update(body)
		good = ctx.finish().hex_encode() == sha
	if good:
		_write(_art_file(g), body)
		_art.erase(g["app_id"])
		changed.emit()
	_next_art()


## A picture's URL: its capsule beside the feed, else its Steam header.
static func _art_url(g: Dictionary) -> String:
	var capsule: String = g["capsule"]
	return FEED_URL.get_base_dir().path_join(capsule) if not capsule.is_empty() else str(g["header_url"])


static func _art_file(g: Dictionary) -> String:
	var url: String = _art_url(g)
	if url.is_empty():
		return ""
	return CACHE_DIR.path_join("art_%d_%s.%s" % [g["app_id"], url.sha256_text().left(12),
			"png" if url.get_extension().to_lower() == "png" else "jpg"])


## `bytes` as a picture: a whole JPEG or PNG of 32x16 to 1024x512, else null.
static func image_of(bytes: PackedByteArray) -> Image:
	if bytes.size() < 8:
		return null
	var img: Image = Image.new()
	var png: bool = bytes[0] == 0x89 and bytes[1] == 0x50
	var jpeg: bool = bytes[0] == 0xFF and bytes[1] == 0xD8
	var err: Error = img.load_png_from_buffer(bytes) if png else (img.load_jpg_from_buffer(bytes) if jpeg else FAILED)
	if err != OK or img.get_width() < 32 or img.get_height() < 16 or img.get_width() > 1024 or img.get_height() > 512:
		return null
	return img


func _fetch(url: String, max_bytes: int, timeout_s: float, headers: PackedStringArray, done: Callable) -> void:
	if not online:
		return
	if _http == null:
		_http = HTTPRequest.new()
		_http.use_threads = true
		_http.accept_gzip = true
		_http.max_redirects = 4
		add_child(_http)
	_http.body_size_limit = max_bytes
	_http.timeout = timeout_s
	var on_done: Callable = func(result: int, code: int, heads: PackedStringArray, body: PackedByteArray) -> void:
		done.call(code if result == HTTPRequest.RESULT_SUCCESS else 0, body, heads)
	_http.request_completed.connect(on_done, CONNECT_ONE_SHOT)
	if _http.request(url, headers) != OK:
		_http.request_completed.disconnect(on_done)
		done.call(0, PackedByteArray(), PackedStringArray())


static func _read_text(path: String) -> String:
	return FileAccess.get_file_as_string(path) if not path.is_empty() and FileAccess.file_exists(path) else ""


static func _read_bytes(path: String) -> PackedByteArray:
	return FileAccess.get_file_as_bytes(path) if not path.is_empty() and FileAccess.file_exists(path) else PackedByteArray()


static func _write(path: String, bytes: PackedByteArray) -> void:
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	var f: FileAccess = FileAccess.open(path, FileAccess.WRITE)
	if f != null:
		f.store_buffer(bytes)
