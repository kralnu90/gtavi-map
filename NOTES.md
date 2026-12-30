# NOTES.md — credits and licences

## People and AIs

- **Kris** — idea, design and testing.
- **Claude** (an AI by Anthropic) — builder: data pipeline, app code, card research and writing, tests.
- **Muse** (an AI by Meta) — producer and brief writer.
- Gemini — not involved in this build (no art or imagery was made), so it isn't credited.

In-app credit (Settings → About):
> Ideas, design and testing by Kris. Built with Claude, an AI by Anthropic. Produced with Muse, an AI by Meta.

## Third-party data, fonts, icons and libraries

| What | Used for | Licence | Link |
|---|---|---|---|
| Open GTA 6 Map (fbritoferreira) | Base-map tiles, markers, places, categories, districts, railways | CC BY 4.0 | https://github.com/fbritoferreira/gta6 |
| GTADB — GTA VI Landmarks Data | Building names, landmark tags (ENTERABLE) | CC BY 4.0 | https://map.gtadb.org |
| GTADB — GTA VI Map Tiles | Measured only (building shade), not bundled | CC BY 4.0 | https://map.gtadb.org |
| MapLibre GL JS 5.24.2 | Map rendering | BSD-3-Clause | https://maplibre.org |
| Open Sans Bold (glyph PBFs via openmaptiles/fonts) | Map label font | Apache 2.0 | https://github.com/openmaptiles/fonts |
| geojson-vt 3 / vt-pbf | Build-time vector tiling (not shipped) | ISC / MIT | npm |
| OpenCV, NumPy, Shapely, Pillow | Build-time tracing and data scripts (not shipped) | Apache 2.0 / BSD / BSD / HPND | PyPI |
| Icons | System emoji only; no icon set is bundled | — | — |

No Rockstar Games or Take-Two material (screenshots, logos, fonts, key art, leaked assets) is used. This is an unofficial, personal fan tool, not affiliated with or endorsed by them.

Full provenance, counts and rights notes: see `DATA_SOURCES.md`.

## Project rules (from the brief)

Personal use only. No accounts, ads, analytics, tracking or backend. No paid services, no monetisation. On 19 Dec 2026 Kris decided the repo stays **public** and the app is hosted on **GitHub Pages** (free for public repos). On 19 Dec 2026 Kris asked for it to be added to the **Apps section of the Kralnu Games hub** (kralnugames.com/apps/); it has a card there and a hub news post. A Ko-fi button was deliberately **not** added inside the map app, because Kris said this project has no monetisation (the hub footer already has Ko-fi).

## Performance rule (from the 0.1.3 fix)
Never call `caches.match(..., { ignoreSearch: true })` across all caches in `sw.js`. Chrome then scans every entry of every pack cache (thousands of tiles) instead of using its index: ~40 ms per lookup on a desktop, worse on a phone. Pack tiles are stored under their plain path, so an exact match finds them; app files are looked up in the small `shell-*` cache only.

## Share links (v0.1.4)
Format, version 1 — everything is in the URL fragment (after `#`), which browsers do not send to the server:
`https://kralnugames.com/gtavi-map/#pin=1&t=<m|b|c|p>&id=<id>&x=<0..1024>&y=<0..1024>&n=<name>&k=<category>&ic=<icon>&co=<#rrggbb>&no=<note>`
- `t`: m built-in marker, b building, c custom pin, p dropped (long-press) pin. `id` only for m/b. `x`/`y` map units, 2 decimals, always sent as the fallback.
- `n` name (≤60 chars), `k` marker category (m only), `ic`/`co` icon and colour (c only), `no` note (c only, only if the sender ticks "Include my note", ≤280 chars).
- Personal information a link can contain: only the pin's name and, if chosen, its note — whatever Kris typed. Never progress, lists, other pins, settings or device details.
- Receiving validates everything (version, type, id pattern, coordinate range, lengths, icon allowlist, colour pattern; hash ≤1,500 chars), strips control/bidi characters, and only ever puts text in with `textContent`/escaping. The hash is removed from the address bar after reading.
- Code: `app/js/share.js`; tests: `tests/share.test.js` (brief tests 1-15, 17).
- Spoilers: markers have no spoiler field, so "would be hidden as a spoiler" is defined as: Secrets & easter eggs group (light spoiler) and random events whose flash card has a spoiler level above the setting.
- Not verified: whether Android opens the installed app (rather than Chrome) when a link is tapped in a chat app. Either way the link works in Chrome.

## Quests (v0.1.5)
Quest pins come only from Open GTA 6 Map's located quest types (see DATA_SOURCES.md). No story missions: no open, reusable source has them, and guide sites are off-limits. To refresh: clone fbritoferreira/gta6, run `python3 tools/add_quests.py <clone> app/data`, bump version.json/sw.js, run tests. Kinds in group "quests" carry `spoiler: 1`; the marker card folds the description when the spoiler setting is lower.

## Permanent upgrades & missables (v0.1.6)
- Data lives in `tools/build_upgrades.py` (hand-written, our own wording, sources per item). Run `python3 tools/build_upgrades.py app/data`: it refuses to write if a pin, story point, source or section is unknown, if a "confirmed" item has fewer than two directly read outlets, or a disputed item has no note. Then bump version.json/sw.js and run `tests/upgrades.test.js`.
- Confidence: confirmed = two independent outlets we read directly agree (Stealthy Gaming only counts when it credits someone other than Beebom for that fact); reported = one; disputed = they disagree (the card says how).
- Traffic lights: `miss: "red"` gone for good after its window; `"orange"` limited window but a replacement or second copy exists; none = always available. Windows: `until` (expires when you start that story point), `during` (only inside that mission), `from` (unlocks after it), or free text `window`.
- Story position (`S().story`) = the next story checkpoint not started yet. Not set = no "gone"/"locked" claims. Mission names and order: Beebom's mission list; points of no return: Game Rant, Beebom and Stealthy Gaming.
- Map: rings are MapLibre HTML markers drawn only for pins currently on the map (hook from `refreshMarkers`), hidden below zoom 5.2 (clusters). Never give `.maplibregl-marker` elements `position: relative`.
- Nothing here has been checked in-game by us or by Kris yet.
- Known limits: no exact stat-boost amounts exist publicly, so none are shown; some windows are free text (timed jobs) and only join the story warning through their chapter's point of no return; mission list covers only the checkpoints that matter for missables.
