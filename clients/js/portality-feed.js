// The Portality studio games feed for a JavaScript game: a web page, an Electron renderer or Node 20+
// (portality-kit clients/js; the fields in feed/v1/SCHEMA.md). An ES module with no dependencies.
//
//   import { PortalityFeed, textOf } from "./portality-feed.js";
//   const feed = new PortalityFeed({ ownAppId: 5439380, bundled: gamesJsonText, utmSource: "crate_escape" });
//   feed.addEventListener("change", drawCard);
//   await feed.start();
//   for (const game of feed.shown()) drawGame(textOf(game, "names", lang), feed.artUrl(game));
//   feed.openStore(game);
//
// Pass `online: false` in tests and every automated run, and when the player turned the card off: it then never
// reaches the network. The fetch is a plain GET with no query, cookies, referrer or identifiers, once a start.

export const FEED_URL = "https://acoped.github.io/portality-kit/feed/v1/games.json";
export const SCHEMA = 1;
const FEED_TIMEOUT_MS = 4000;
const FEED_MAX_BYTES = 65536;
const ART_TIMEOUT_MS = 8000;
const ART_MAX_BYTES = 307200;
const GAMES_MAX = 32;
const PUBLIC_STATES = ["released", "early_access", "wishlist"];
const STATES = ["released", "early_access", "wishlist", "hidden"];
const ART_HOSTS = ["shared.fastly.steamstatic.com", "shared.akamai.steamstatic.com",
  "shared.cloudflare.steamstatic.com", "cdn.fastly.steamstatic.com", "cdn.akamai.steamstatic.com",
  "cdn.cloudflare.steamstatic.com"];
const STORE_PREFIX = "https://store.steampowered.com/app/";
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KEY = "portality_feed.";

export class PortalityFeed extends EventTarget {
  /**
   * @param {object} o
   * @param {number} o.ownAppId this game's Steam app id: its own card never shows it
   * @param {string|object} [o.bundled] this game's copy of games.json (its text, or the object a bundler imported)
   * @param {Object<number, string>} [o.bundledArt] capsule URLs shipped with the game, by app id
   * @param {string} [o.utmSource] a store page opened in the browser gets ?utm_source=<this> ("" none)
   * @param {boolean} [o.online] false: never reaches the network (tests, automated runs, the card turned off)
   * @param {Storage|null} [o.storage] the cache (getItem/setItem): localStorage by default, null none
   * @param {(appId: number) => boolean|Promise<boolean>} [o.steamOpenStore] opens the store page in the Steam
   *   overlay, true when it did (see steamworksHooks)
   * @param {(appId: number) => boolean} [o.steamOwns] true when the player's Steam account owns the game
   * @param {(url: string) => void} [o.openUrl] opens a web page (default window.open; Electron: shell.openExternal)
   * @param {typeof fetch} [o.fetch] the fetch to use (tests)
   */
  constructor(o = {}) {
    super();
    this.ownAppId = o.ownAppId ?? 0;
    this.bundled = o.bundled ?? "";
    this.bundledArt = o.bundledArt ?? {};
    this.utmSource = o.utmSource ?? "";
    this.online = o.online ?? true;
    this.storage = o.storage !== undefined ? o.storage : defaultStorage();
    this.steamOpenStore = o.steamOpenStore ?? null;
    this.steamOwns = o.steamOwns ?? null;
    this.openUrl = o.openUrl ?? ((url) => globalThis.open?.(url, "_blank", "noopener"));
    this.fetch = o.fetch ?? globalThis.fetch?.bind(globalThis);
    /** The list now: {valid, error, updated, games} (see parse). */
    this.list = parse("");
    this._asked = false;
    this._art = new Map();
  }

  /** Reads the newer of the bundled copy and the cache, then (when online) asks the feed once and fetches the
   * missing pictures; "change" fires when a fetched list or picture arrives. Never throws. */
  async start() {
    const bundled = parse(this.bundled);
    const cached = parse(this._load("games") ?? "");
    this.list = newer(cached, bundled) ? cached : bundled;
    if (!this.online || this._asked) return;
    this._asked = true;
    const res = await this._get(FEED_URL, FEED_MAX_BYTES, FEED_TIMEOUT_MS, cached.valid ? this._load("etag") ?? "" : "");
    if (res.status === 200) {
      const text = new TextDecoder().decode(res.bytes);
      const fresh = parse(text);
      if (!fresh.valid) {
        console.warn(`portality feed: a bad list (${fresh.error}); the bundled one stays`);
        return;
      }
      this._save("games", text);
      if (res.etag !== "") this._save("etag", res.etag);
      this.list = fresh;
      this.dispatchEvent(new Event("change"));
    } else if (res.status !== 304) {
      return;
    }
    for (const g of this.shown()) {
      if (this.artUrl(g) === "" && artUrlOf(g) !== "") await this._fetchArt(g);
    }
  }

  /** The games to show on `today` ("YYYY-MM-DD", UTC). */
  shown(today = new Date().toISOString().slice(0, 10)) {
    return shownOf(this.list, this.ownAppId, today);
  }

  /** A picture for an <img src>: the bundled capsule, else the fetched one (a data: URL), else "" (draw the name on
   * #01295d over a #3ecffc line). */
  artUrl(g) {
    const bundled = this.bundledArt[g.appId];
    if (bundled) return bundled;
    const url = artUrlOf(g);
    if (url === "") return "";
    let art = this._art.get(g.appId);
    if (art === undefined) {
      try {
        art = JSON.parse(this._load(`art.${g.appId}`) ?? "null") ?? undefined;
      } catch {
        art = undefined;
      }
      if (art !== undefined) this._art.set(g.appId, art);
    }
    const good = isObject(art) && art.url === url && typeof art.data === "string" && art.data.startsWith("data:image/");
    return good ? art.data : "";
  }

  /** Opens the game's store page: the Steam overlay when steamOpenStore opens it, else the browser. Resolves to
   * "overlay" or "browser". */
  async openStore(g) {
    if (this.steamOpenStore) {
      try {
        if ((await this.steamOpenStore(g.appId)) === true) return "overlay";
      } catch {
        // no overlay: the browser
      }
    }
    this.openUrl(g.storeUrl + (this.utmSource !== "" ? "?utm_source=" + encodeURIComponent(this.utmSource) : ""));
    return "browser";
  }

  /** True when the player's Steam account owns the game (show those last); false without Steam. */
  owns(appId) {
    try {
      return this.steamOwns !== null && this.steamOwns(appId) === true;
    } catch {
      return false;
    }
  }

  async _fetchArt(g) {
    const url = artUrlOf(g);
    const res = await this._get(url, ART_MAX_BYTES, ART_TIMEOUT_MS, "");
    if (res.status !== 200) return;
    const size = imageSize(res.bytes);
    if (size === null || size.width < 32 || size.height < 16 || size.width > 1024 || size.height > 512) return;
    if (g.capsule !== "" && g.capsuleSha256 !== "" && (await sha256Hex(res.bytes)) !== g.capsuleSha256) return;
    const art = { url, data: `data:${size.type};base64,${base64(res.bytes)}` };
    this._art.set(g.appId, art);
    this._save(`art.${g.appId}`, JSON.stringify(art));
    this.dispatchEvent(new Event("change"));
  }

  // One GET: {status: 200 with bytes and etag, 304, or 0 (no answer, an error, too big or too slow)}. A browser
  // revalidates with its own HTTP cache (an If-None-Match from a page would need a CORS preflight); Node sends the
  // cached ETag itself.
  async _get(url, maxBytes, timeoutMs, etag) {
    const none = { status: 0, bytes: null, etag: "" };
    if (!this.online || typeof this.fetch !== "function") return none;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const node = typeof document === "undefined" && typeof process !== "undefined" && !!process.versions?.node;
      const init = { signal: ctl.signal, credentials: "omit", referrerPolicy: "no-referrer", redirect: "follow" };
      if (!node) init.cache = "no-cache";
      else if (etag !== "") init.headers = { "If-None-Match": etag };
      const res = await this.fetch(url, init);
      if (res.status !== 200) return { ...none, status: res.status === 304 ? 304 : 0 };
      const bytes = await readCapped(res, maxBytes, ctl);
      return bytes === null ? none : { status: 200, bytes, etag: res.headers.get("etag") ?? "" };
    } catch {
      return none;
    } finally {
      clearTimeout(timer);
    }
  }

  _load(key) {
    try {
      return this.storage?.getItem(KEY + key) ?? null;
    } catch {
      return null;
    }
  }

  _save(key, value) {
    try {
      this.storage?.setItem(KEY + key, value);
    } catch {
      // full or blocked: no cache
    }
  }
}

/** Hooks for steamworks.js where its client runs (Electron's main process: call them from a renderer over IPC):
 * {steamOpenStore, steamOwns}. `overlay: false` (macOS, where an Electron game shows no overlay) leaves the store
 * page to the browser. */
export function steamworksHooks(client, { overlay = true } = {}) {
  return {
    steamOpenStore: (appId) => {
      if (!overlay) return false;
      client.overlay.activateToStore(appId, 0); // 0: StoreFlag.None
      return true;
    },
    steamOwns: (appId) => client.apps.isSubscribedApp(appId) === true,
  };
}

// ---- the list ----

/** `text` (a string, or an object already parsed) as a list: {valid, error, updated, games}. Strict: no JSON object,
 * another schema or no games array is no list; a game that breaks a rule is left out. Each game: {appId, state, names,
 * taglines, capsule, capsuleSha256, headerUrl, storeUrl, order, index, showFrom, showUntil, hideIn}. */
export function parse(text) {
  const out = { valid: false, error: "", updated: "", games: [] };
  let root = null;
  if (typeof text === "string") {
    try {
      root = JSON.parse(text);
    } catch {
      root = null;
    }
  } else {
    root = text ?? null;
  }
  if (!isObject(root)) {
    out.error = "not a JSON object";
    return out;
  }
  if (intOf(root.schema, -1) !== SCHEMA || !Array.isArray(root.games)) {
    out.error = `not schema ${SCHEMA} with a games array`;
    return out;
  }
  out.valid = true;
  out.updated = typeof root.updated === "string" ? root.updated : "";
  const seen = new Set();
  root.games.slice(0, GAMES_MAX).forEach((e, i) => {
    const g = gameOf(e, i);
    if (g !== null && !seen.has(g.appId)) {
      seen.add(g.appId);
      out.games.push(g);
    }
  });
  return out;
}

/** The games of `list` that app `own` shows on `today` ("YYYY-MM-DD", UTC): public states, never itself or one hidden
 * from it, inside their dates, by order, then the file's order. */
export function shownOf(list, own, today) {
  return (list?.games ?? []).filter((g) => PUBLIC_STATES.includes(g.state) && g.appId !== own
      && !g.hideIn.includes(own) && !(g.showFrom !== "" && today < g.showFrom)
      && !(g.showUntil !== "" && today > g.showUntil))
    .sort((a, b) => a.order - b.order || a.index - b.index);
}

/** A game's text in `lang` ("sv"), else English: `field` "names" or "taglines". */
export function textOf(game, field, lang) {
  const texts = game[field] ?? {};
  return texts[lang] ?? texts.en ?? "";
}

/** A picture's URL: its capsule beside the feed, else its Steam header ("" none). */
export function artUrlOf(game) {
  return game.capsule !== "" ? FEED_URL.slice(0, FEED_URL.lastIndexOf("/") + 1) + game.capsule : game.headerUrl;
}

/** A JPEG's or PNG's type and size from its first bytes, else null. */
export function imageSize(b) {
  if (!(b instanceof Uint8Array)) return null;
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return { type: "image/png", width: dv.getUint32(16), height: dv.getUint32(20) };
  }
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    if (marker === 0xff) {
      i += 1; // a fill byte
      continue;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      i += 2; // a marker with no length
      continue;
    }
    const sof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (sof) return { type: "image/jpeg", height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8] };
    i += 2 + ((b[i + 2] << 8) | b[i + 3]);
  }
  return null;
}

function gameOf(e, index) {
  if (!isObject(e)) return null;
  const appId = intOf(e.steam_app_id, 0);
  const names = textsOf(e.names, 64);
  const state = typeof e.state === "string" ? e.state : "";
  if (appId <= 0 || !STATES.includes(state) || names.en === undefined) return null;
  const page = STORE_PREFIX + appId;
  let storeUrl = str(e.store_url);
  if (storeUrl === "") storeUrl = page + "/";
  else if (!(storeUrl === page || storeUrl.startsWith(page + "/")) || /[?#]/.test(storeUrl)) return null;
  const capsule = str(e.capsule);
  if (capsule.includes("..") || capsule.includes(":") || capsule.startsWith("/")) return null;
  const headerUrl = str(e.header_url);
  if (headerUrl !== "" && !artHostOk(headerUrl)) return null;
  const showFrom = str(e.show_from);
  const showUntil = str(e.show_until);
  if ((showFrom !== "" && !DAY.test(showFrom)) || (showUntil !== "" && !DAY.test(showUntil))) return null;
  const hideIn = Array.isArray(e.hide_in) ? e.hide_in.map((h) => intOf(h, 0)) : [];
  return { appId, state, names, taglines: textsOf(e.taglines, 100), capsule,
    capsuleSha256: str(e.capsule_sha256).toLowerCase(), headerUrl, storeUrl, order: intOf(e.order, 0), index,
    showFrom, showUntil, hideIn };
}

function textsOf(v, most) {
  const out = Object.create(null);
  if (isObject(v)) {
    for (const [k, t] of Object.entries(v)) {
      if (typeof t === "string" && t.length > 0 && t.length <= most) out[k] = t;
    }
  }
  return out;
}

// A text field: "" when missing or null, "?" (no good value) when it is no string.
function str(v) {
  if (v === undefined || v === null) return "";
  return typeof v === "string" ? v : "?";
}

function intOf(v, fallback) {
  return Number.isSafeInteger(v) ? v : fallback;
}

function isObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function artHostOk(url) {
  return url.startsWith("https://") && !/[?#]/.test(url) && ART_HOSTS.includes(url.slice(8).split("/")[0]);
}

function newer(a, b) {
  return a.valid && (!b.valid || a.updated > b.updated);
}

async function readCapped(res, maxBytes, ctl) {
  if (Number(res.headers.get("content-length") ?? "0") > maxBytes) {
    ctl.abort();
    return null;
  }
  if (!res.body || typeof res.body.getReader !== "function") {
    const all = new Uint8Array(await res.arrayBuffer());
    return all.length <= maxBytes ? all : null;
  }
  const reader = res.body.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxBytes) {
      reader.cancel().catch(() => {});
      ctl.abort();
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

async function sha256Hex(bytes) {
  try {
    const digest = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", bytes));
    return Array.from(digest, (x) => x.toString(16).padStart(2, "0")).join("");
  } catch {
    return ""; // no Web Crypto (an insecure page): the capsule is not shown
  }
}

function base64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // blocked (a sandboxed frame)
  }
}
