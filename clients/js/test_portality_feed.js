// A check of portality-feed.js with no network (portality-kit clients/js). Run it with Node 20 or newer:
//
//   node clients/js/test_portality_feed.js [path of feed/v1/games.json]
//
// It reads the feed and its capsule from disk, gives the client a fake fetch, prints one line per check and exits
// with the number of failures.
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FEED_URL, PortalityFeed, parse, shownOf, textOf, imageSize, steamworksHooks } from "./portality-feed.js";

let failed = 0;
const ok = (cond, what) => {
  console.log((cond ? "ok   " : "FAIL ") + what);
  if (!cond) failed += 1;
};
const ids = (games) => games.map((g) => g.appId).join(",");
const TODAY = "2026-12-02";
const BASE = FEED_URL.slice(0, FEED_URL.lastIndexOf("/") + 1);

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

// A fetch with no network: `routes` maps a URL to [status, body, headers]; every call is kept in `asked`.
function fakeFetch(routes, asked) {
  return async (url, init) => {
    asked.push({ url, init });
    const r = routes[url] ?? [404, "", {}];
    return new Response(r[0] === 304 ? null : r[1], { status: r[0], headers: r[2] ?? {} });
  };
}

const feedPath = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), "..", "..", "feed", "v1", "games.json");
const text = await readFile(feedPath, "utf8");
const capsule = new Uint8Array(await readFile(join(dirname(feedPath), "img", "5439380_460x215.jpg")));

const list = parse(text);
ok(list.valid, `the feed reads (${list.error})`);
ok(ids(shownOf(list, 5510140, TODAY)) === "5439380,4270500,1351180", "Us vs Them shows the other three by order: "
  + ids(shownOf(list, 5510140, TODAY)));
ok(ids(shownOf(list, 5439380, TODAY)) === "5510140,4270500,1351180", "Crate Escape shows the other three");
const first = shownOf(list, 5510140, TODAY)[0];
ok(textOf(first, "names", "sv") === "Crate Escape: Program & Deliver", "a missing language: English");
ok(first.storeUrl === "https://store.steampowered.com/app/5439380/", "its store page: " + first.storeUrl);
ok(parse(JSON.parse(text)).valid, "an object a bundler imported reads too");
for (const bad of ["", "[]", "{not json", "{\"schema\": 2, \"games\": []}", "{\"schema\": 1}",
  "{\"schema\": \"1\", \"games\": []}"]) {
  ok(!parse(bad).valid, "no list: " + bad);
}
const odd = parse(JSON.stringify({ schema: 1, updated: "2027-01-01", extra: true, games: [
  { steam_app_id: 111, state: "released", names: { en: "A" }, order: 2 },
  { steam_app_id: 222, state: "hidden", names: { en: "B" } },
  { steam_app_id: 333, state: "wishlist", names: { sv: "C" } },
  { steam_app_id: 444, state: "released", names: { en: "D" }, store_url: "https://example.com/" },
  { steam_app_id: 555, state: "released", names: { en: "E" }, header_url: "https://example.com/e.jpg" },
  { steam_app_id: 666, state: "released", names: { en: "F" }, show_until: "2026-12-01" },
  { steam_app_id: 777, state: "early_access", names: { en: "G" }, order: 1, hide_in: [999] },
  { steam_app_id: 888.5, state: "released", names: { en: "H" } },
  { steam_app_id: 1001, state: "released", names: { en: "I" }, show_from: 5 },
  { steam_app_id: 1002, state: "released", names: { en: "J" }, store_url: "https://store.steampowered.com/app/1002/#x" },
  { steam_app_id: 111, state: "released", names: { en: "A again" } },
] }));
ok(ids(shownOf(odd, 1, TODAY)) === "777,111", "rules: states, names, hosts, dates, ids: " + ids(shownOf(odd, 1, TODAY)));
ok(ids(shownOf(odd, 999, TODAY)) === "111", "hide_in");
ok(textOf(odd.games.find((g) => g.appId === 111), "names", "en") === "A", "a repeated app id: the first stays");

const size = imageSize(capsule);
ok(size !== null && size.type === "image/jpeg" && size.width === 460 && size.height === 215,
  "a capsule reads, 460x215: " + JSON.stringify(size));
const png = new Uint8Array(24);
png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 2, 128, 0, 0, 0, 200]);
ok(JSON.stringify(imageSize(png)) === "{\"type\":\"image/png\",\"width\":640,\"height\":200}", "a PNG's size");
ok(imageSize(new TextEncoder().encode("<html><body>no picture</body></html>")) === null, "no picture: null");

// Offline: the bundled list, and no fetch at all.
const none = [];
const offline = new PortalityFeed({ ownAppId: 5510140, bundled: text, online: false, storage: null,
  fetch: fakeFetch({}, none) });
await offline.start();
ok(ids(offline.shown(TODAY)) === "5439380,4270500,1351180" && none.length === 0, "offline: the bundled list, no fetch");

// Online: a newer list arrives with an ETag, then the pictures; a capsule whose hash differs is not shown.
const newerList = JSON.parse(text);
newerList.updated = "2027-01-01";
newerList.games.find((g) => g.steam_app_id === 4270500).capsule_sha256 = "0".repeat(64);
newerList.games.find((g) => g.steam_app_id === 1351180).names.en = "Fetched name";
const routes = {
  [FEED_URL]: [200, JSON.stringify(newerList), { etag: "\"v2\"" }],
  [BASE + "img/5439380_460x215.jpg"]: [200, capsule, { "content-type": "image/jpeg" }],
  [BASE + "img/4270500_460x215.jpg"]: [200, capsule, { "content-type": "image/jpeg" }],
};
const storage = memoryStorage();
const asked = [];
let changes = 0;
const feed = new PortalityFeed({ ownAppId: 5510140, bundled: text, storage, fetch: fakeFetch(routes, asked) });
feed.addEventListener("change", () => { changes += 1; });
await feed.start();
const byId = (f, id) => f.shown(TODAY).find((g) => g.appId === id);
ok(textOf(byId(feed, 1351180), "names", "en") === "Fetched name", "the newer list replaces the bundled one");
ok(feed.artUrl(byId(feed, 5439380)).startsWith("data:image/jpeg;base64,"), "a capsule with its hash: shown");
ok(feed.artUrl(byId(feed, 4270500)) === "", "a capsule with another hash: not shown (the name is drawn)");
ok(changes === 2, "change fired for the list and the picture: " + changes);
ok(storage.getItem("portality_feed.etag") === "\"v2\"", "the ETag is kept");
const plain = asked[0].init;
ok(asked[0].url === FEED_URL && plain.credentials === "omit" && plain.referrerPolicy === "no-referrer"
  && plain.headers === undefined, "a plain GET: no cookies, referrer or headers");

// The next start: it sends the ETag, the feed answers 304, the cached list and picture stay unfetched.
const again = [];
const routes304 = { ...routes, [FEED_URL]: [304, null, {}] };
const next = new PortalityFeed({ ownAppId: 5510140, bundled: text, storage, fetch: fakeFetch(routes304, again) });
await next.start();
ok(again[0].init.headers?.["If-None-Match"] === "\"v2\"", "the next start sends the ETag");
ok(textOf(byId(next, 1351180), "names", "en") === "Fetched name", "304: the cached list stays");
ok(next.artUrl(byId(next, 5439380)).startsWith("data:image/jpeg;base64,")
  && !again.some((a) => a.url.endsWith("5439380_460x215.jpg")), "304: the cached picture, not fetched again");

// A list over 64 KB or a bad list: ignored, the bundled one stays.
const big = { [FEED_URL]: [200, JSON.stringify(newerList) + " ".repeat(70000), {}] };
const bigFeed = new PortalityFeed({ ownAppId: 5510140, bundled: text, storage: null, fetch: fakeFetch(big, []) });
await bigFeed.start();
ok(textOf(byId(bigFeed, 1351180), "names", "en") !== "Fetched name", "a list over 64 KB is ignored");
const bad = { [FEED_URL]: [200, "{\"schema\": 2, \"games\": []}", {}] };
const badFeed = new PortalityFeed({ ownAppId: 5510140, bundled: text, storage: null, fetch: fakeFetch(bad, []) });
await badFeed.start();
ok(badFeed.shown(TODAY).length === 3, "a bad list is ignored");

// The store page: the overlay when it opens it, else the browser with utm_source.
const opened = [];
const shop = new PortalityFeed({ ownAppId: 5510140, bundled: text, online: false, storage: null,
  utmSource: "my game", openUrl: (u) => opened.push(u), steamOpenStore: () => false });
ok(shop.shown(TODAY).length === 0, "nothing before start()");
await shop.start();
const g = shop.shown(TODAY)[0];
ok(await shop.openStore(g) === "browser"
  && opened[0] === "https://store.steampowered.com/app/5439380/?utm_source=my%20game", "the browser: " + opened[0]);
const calls = [];
const client = { overlay: { activateToStore: (id, flag) => calls.push([id, flag]) },
  apps: { isSubscribedApp: (id) => id === 4270500 } };
const steam = new PortalityFeed({ ownAppId: 5510140, bundled: text, online: false, storage: null,
  openUrl: (u) => opened.push(u), ...steamworksHooks(client) });
ok(await steam.openStore(g) === "overlay" && JSON.stringify(calls) === "[[5439380,0]]", "the overlay's store page");
ok(steam.owns(4270500) && !steam.owns(5439380), "owns asks Steam");
const mac = new PortalityFeed({ ownAppId: 5510140, bundled: text, online: false, storage: null,
  openUrl: (u) => opened.push(u), ...steamworksHooks(client, { overlay: false }) });
ok(await mac.openStore(g) === "browser" && calls.length === 1, "overlay: false leaves it to the browser");
const broken = new PortalityFeed({ ownAppId: 5510140, bundled: text, online: false, storage: null,
  openUrl: (u) => opened.push(u), steamOpenStore: () => { throw new Error("no Steam"); } });
ok(await broken.openStore(g) === "browser", "a Steam error: the browser");

console.log(`portality feed client (JS): ${failed} failed`);
process.exitCode = failed;
