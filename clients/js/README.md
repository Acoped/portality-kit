# clients/js

`portality-feed.js` is an ES module with no dependencies that reads the studio games feed for a "More from Portality"
card: in a web page, an Electron renderer, or Node 20 or newer. The same rules as the Godot client.

```js
import { PortalityFeed, textOf } from "./portality-feed.js";
import gamesJson from "./portality_games.json";            // a copy of feed/v1/games.json, shipped with the game

const feed = new PortalityFeed({
  ownAppId: 5439380,                                         // this game's Steam app id: never shown on its own card
  bundled: gamesJson,                                        // the text or the parsed object
  bundledArt: { 5510140: "img/more/5510140.jpg" },          // optional: capsules shipped with the game
  utmSource: "crate_escape",                                 // browser store links get ?utm_source=crate_escape
  online: !automatedRun && playerWantsCard,                  // false: never touches the network
  openUrl: (url) => window.desktop.openExternal(url),        // Electron: shell.openExternal in main
  steamOpenStore: (appId) => window.desktop.steamStore(appId),
  steamOwns: (appId) => ownedAppIds.has(appId),              // asked once in main, see below
});
feed.addEventListener("change", drawCard);
await feed.start();                                          // shown() is empty until start() has run

for (const game of feed.shown()) {                          // by order, public states, dates honoured
  const name = textOf(game, "names", lang);                  // English when the language is missing
  const src = feed.artUrl(game);                             // "": draw the name on #01295d with a #3ecffc line
}
feed.openStore(game);                                        // Steam overlay, else the browser
```

In Electron the steamworks.js client lives in the main process: build the hooks there and reach them over IPC.

```js
// main
const { steamworksHooks } = await import("./portality-feed.js");
const hooks = steamworksHooks(client, { overlay: process.platform !== "darwin" });   // macOS: no overlay in Electron
ipcMain.handle("steam-store", (_e, appId) => hooks.steamOpenStore(appId));
ipcMain.handle("steam-owns", (_e, appIds) => appIds.filter((id) => hooks.steamOwns(id)));
```

What it does: `start()` reads the newer of the bundled copy and its cache (`localStorage`, keys `portality_feed.*`;
pass `storage: null` for none), then asks the feed once (a GET with no cookies or referrer, 4 s, 64 KB); a good answer
replaces the list and the cache, anything else is ignored. A page revalidates through the browser's own HTTP cache
(sending `If-None-Match` itself would need a CORS preflight); Node sends the cached ETag. Then it fetches the missing
pictures one at a time (300 KB, JPEG or PNG, 32x16 to 1024x512, a capsule matching its `capsule_sha256` when the list
gives one, which needs Web Crypto: a secure page or Node) and keeps them as `data:` URLs.

Card rules (Steam's): never ask for a review, never reward a click.

`package.json` only marks this folder as ES modules for Node. `test_portality_feed.js` checks the client with no
network (a fake fetch): `node clients/js/test_portality_feed.js` from the kit folder prints a line per check and
exits with the failures. It passed (36 checks) on Node 24.19. Not run here: a browser page or an Electron renderer.
