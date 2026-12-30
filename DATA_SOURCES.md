# DATA_SOURCES.md — data audit for Kris's Leonida Map v0.1.1

Data built and checked on **18 December 2026**. Every count below comes from the bundled files (`app/data/stats.json` and the deck JSONs); the app shows the same numbers.

**Short version:** two openly licensed community datasets (both CC BY 4.0) supply the map, markers, landmarks and building evidence. The flash cards are written in our own words from public guides, with each card's sources listed on the card. No Rockstar artwork, screenshots, logos or fonts are bundled. Nothing is taken from GTA Factory/ViceMap, IGN, Map Genie, GTABase or PowerPyx.

---

## 1. Sources and licences

| # | Source | What we use | Licence | Version used |
|---|---|---|---|---|
| A | **Open GTA 6 Map** — github.com/fbritoferreira/gta6 | Night and Day base-map tiles; `locations.json` (markers); `places.json`; `categories.json`; `districts.json`/`labels.json`; `rails.json` | **CC BY 4.0** for data, tiles and original material. Its icons are Lucide (ISC), but **we don't use them**. | commit `07b5852` (18 Dec 2026); quest categories from commit `c606337` (20 Dec 2026) |
| B | **GTADB** — github.com/rolux/gtadb.org (map.gtadb.org) | `map/data/*/landmarks.json` (names, game coordinates, tags such as ENTERABLE); **read-only** pixel sampling of its `day` z6 map tiles to measure building shade | **CC BY 4.0** for data and images; MIT for code (no GTADB code is used) | commit `c3fe4f1` |
| C | Public guide pages (see §6) | Facts cross-checked for the flash cards. **No text was copied**: every card is rewritten in our own words, and each card lists its sources and check date. | Facts only, no copyrighted text | read 16–18 Dec 2026 |
| D | MapLibre GL JS 5.24.2 | Map renderer (vendored in `app/vendor/`) | BSD-3-Clause (`app/vendor/MAPLIBRE-LICENSE.txt`) | 5.24.2 |
| E | Open Sans Bold glyph PBFs from openmaptiles/fonts | District-label font on the map | Apache 2.0 (Open Sans) | ranges 0-255, 256-511, 8192-8447 |
| F | geojson-vt 3, vt-pbf | **Build time only**: cut the building vector tiles. Not shipped. | ISC / MIT | — |

### Required attribution (shown in the app: map corner + Settings → About)

- "Map data from Open GTA 6 Map (fbritoferreira), CC BY 4.0", with links to the repo and the licence. **Changes:** tiles re-packed into Web-Mercator folders; markers re-grouped into our categories; duplicate places merged; building footprints traced from the tiles.
- "GTA VI Landmarks Data (CC BY 4.0) — https://map.gtadb.org". **Changes:** joined to our footprints; tags used as evidence.
- "GTA VI Map Tiles (CC BY 4.0) — https://map.gtadb.org". **Changes:** only pixel colours were measured; no GTADB imagery is shipped.

### Rights notes we checked

- **OG6 tiles are OG6's own renders, not Rockstar images.** OG6 draws them from data it traced out of Rockstar's printable Leonida map and community map tiles (see its `scripts/tiles/README.md`). OG6's licence explicitly excludes Rockstar's map art, and none is in its repo or ours. The geography (coastline, roads, building outlines) still ultimately comes from Rockstar's map, as it does for any fan map. We think that's acceptable for personal use, but Kris should know.
- **GTADB's "day" tiles look like captures of the in-game map.** They are licensed CC BY 4.0 by GTADB, but that may not cover Rockstar's underlying imagery. So we **did not bundle a single GTADB tile**. We only measured whether each footprint is drawn dark or pale (one number per building) and ship that reading as evidence.
- Marker **screenshots** from OG6 are **not bundled** (they're in-game captures).

---

### Quests & side jobs (v0.1.5)
`tools/add_quests.py` files Open GTA 6 Map's quest-type locations into an app group, from commit `c606337`: Side Mission → Side missions (9), Vehicle request → Vehicle requests (28), Target deck → Bret's target decks (15, a 100% category upstream), Wyman Car → Wyman's car parts (15). 51 were already in the app under Other / Standout vehicles / Hunting and were only re-filed (ids unchanged, so ticks carry over); 16 are newer than the main snapshot and were added (3 side missions, 13 target decks; marked `q` in markers.json). Text is the source's wording (CC BY 4.0). This is not a complete list of the game's quests: only what the source has located. Story missions are not in any open dataset we use, so none are shown. Everything else is still from `07b5852`.

### Permanent upgrades & missables (v0.1.6)
Facts read in late December 2026 (checked 30 Dec 2026) and rewritten in our own words; nothing copied or scraped, no screenshots. Sources read directly: Beebom (chapter 1–4 missables, permanent stat boosts, mission list), Game Rant (missables & points of no return; permanent stat upgrades), Stealthy Gaming (missables; stat boosts), VICE (stat boosts for both characters), Khel Now (permanent stat boosts), and Open GTA 6 Map's own marker text (CC BY 4.0). GTABase, PowerPyx and GameRiv were **not** visited; where Stealthy Gaming reports what they say, the card says "Stealthy Gaming reports …". Each item lists its sources and confidence in `data/upgrades.json` and on its card.

57 items: 44 deck cards (12 character, 18 weapons & gear, 7 vehicles, 5 properties & income, 10 activities; some in two sections) and 13 checklist-only missables. Traffic lights: 41 red, 6 orange, 10 none. Confidence: 22 confirmed, 23 reported, 12 disputed. 42 items link to existing Open GTA 6 Map pins; 15 have no verified spot and show "No verified map spot".

Left out on purpose: exact stat-boost amounts (no source has them), the Fountain of Youth (Game Rant: temporary), mini golf and the Vice-Dale hoop (single community notes about post-story access, too unclear), Randy's Chapter 4 wish-list cars and Eddie's NFT pitch (no reward), Kyle's and Yago's trophy-risk claims (noted on cards instead).

## 2. Counts before and after cleaning

### Markers

| Step | Count |
|---|---|
| OG6 `locations.json` read | 9,305 |
| OG6 `places.json` read | 1,019 |
| Places dropped as duplicates of a location (OG6's own merge rule: same name within 1 unit, or same category at the same spot) | −149 |
| **Markers shipped** | **10,175** (9,305 locations + 870 places) |
| Categories | 65 (in 16 groups) |
| Markers you can tick as found | 7,643 |
| Markers counted in the 100% checklist | 2,340 (categories on OG6's "100% Completion" list only) |
| Markers sitting inside a traced building | 4,736 |
| Marked "unverified" by OG6 | 11 (shown with a badge) |

Markers by group: Collectibles 2,353 · Money & loot 1,620 · Encounters 1,028 · Rides 871 · Activities 812 · Places 659 · Transport 582 · Services 536 · Food 486 · Gear 386 · Secrets 343 · Crime 251 · Style 113 · Wildlife 87 · Properties 28 · Shops 20.

The **Goodies** preset turns on 43 categories: collectibles, money/loot, secrets, rides, gear, activities, crime and encounters. It leaves out shops, food, services, transport, places, style, properties, leisure and fishing.

### GTADB landmarks

| Step | Count |
|---|---|
| Landmarks read | 7,003 |
| Placed on the map (have usable coordinates) | 6,894 |
| Matched to a traced footprint | 5,738 |
| Tagged ENTERABLE | 377 |

### Buildings

| Step | Count |
|---|---|
| Footprints traced from OG6 Day z5 tiles | **9,350** |
| With a name (from GTADB/OG6) | 5,428 |
| **Enterable — confirmed** (2+ independent sources agree) | **347** (dark red, ★ up close) |
| **Enterable — reported** (one source) | **2,632** (light red, ⇥ up close) |
| Possibly enterable (only a shop/service pin inside; no direct evidence) | 53 (grey, dashed outline) |
| **Closed — reported** (pale map shade and no interior evidence, or a source says no interior) | **3,752** (blue) |
| **Unknown** (no evidence, or mixed shade) | **2,566** (hatched blue-grey) |

Evidence behind each status (a building can have several): shade reading only 4,245 · GTADB + shade 3,401 · GTADB only 555 · GTADB + OG6 + shade 417 · OG6 + shade 37 · GTADB + OG6 19 · none 62.

**How "confirmed" and "reported" work.** There are three independent kinds of evidence:

1. A GTADB `ENTERABLE` tag.
2. An OG6 pin that implies an interior (stick-up store, smash-and-grab, safehouse, lab, bank, or a description saying you can go inside).
3. The **shade reading**. Guides (sixstargames, citing GamesRadar+, Dexerto, GameRiv and Insider Gaming) report that on the in-game pause map, darker footprints have interiors and pale ones are scenery. We sampled GTADB's captures of that map inside each footprint: dark ≥ 60 % of pixels → interior; pale ≥ 60 % → scenery; anything else → mixed, which we treat as unknown.

Validation of the shade reading: of the 418 footprints GTADB or OG6 independently report as enterable, **306 (73 %) read dark**. Of the 41 with two non-shade sources, **32 (78 %) read dark**. It's useful but not perfect, which is why a shade reading alone is only ever "reported". Where the shade is pale but other evidence says enterable, the card shows a conflict note.

**Nothing has been tested in-game for this build.** "Confirmed" means sources agree, not that we walked in.

### Flash cards

| Deck | Cards | Confidence |
|---|---|---|
| Random Events | 19 (+1 intro) | 14 verified (2+ sources), 4 reported, 1 disputed. 170 OG6 event pins linked to cards. **Every** event card is flagged "approximate area" (community-reported spots, not exact triggers). |
| Tips and Tricks | 28 (+1 intro) | 10 verified (both guides), 18 reported (one guide) |
| Cheat Codes | 62 (+1 intro) | 57 verified. 4 have a verified code but a **disputed unlock** ($250,000; Unlimited Focus; Attack Force; Cycle Weather). 1 is **disputed — may not exist** (Super Jump, listed by only 2 of 6 sources). |
| Wrestling Moves | 35 (+1 intro) | 23 verified, 10 reported, 2 disputed (Single-leg takedown verified and Arm break disputed, both added 19 Dec 2026) |

Cheat sequences: all 61 main codes matched **exactly** across gtaside, gtaboom, guiasgta6, chatexploded and gta6.mgame.gg (howtoplayhub matched its subset). Typo notes are on Rhino Tank and All Explosive Weapons, where one source mistyped them.

---

## 3. Coordinate conversion

- OG6 map units: a 1024 × 1024 square. Game (GTADB) coordinates convert as **x = (gx + 16384) / 32** and **y = (16384 − gy) / 32**, so 1 map unit = 32 game metres. We checked this against GTADB landmarks that OG6 also places (same L-ids): it is an exact match.
- The app lays the 1024-unit square over the whole Web-Mercator world, so **MapLibre zoom = OG6 tile zoom + 2**. OG6 `tiles-low` −2/−1 become z0/z1; OG6 z0–5 become z2–7. Tiles are 1024 px shown in 256 px slots.
- Building vector tiles: z5–z8, cut with geojson-vt.

## 4. Known gaps

- **Not "all" of anything.** These are the markers and buildings the community has reported so far. Interiors are mostly an automated reading of map shading, not an in-game test.
- 2,566 buildings are unknown and 62 have no evidence at all. Footprint tracing misses some small or merged buildings, and joins some neighbours.
- Random-event spots are approximate. Events have no map marker in the game.
- One wrestling page (gta6direct) was script-only and couldn't be read. Arm break and single-leg takedown were added on 19 Dec 2026 from outputlag.com and khelnow.com. The single-leg input matches across both. The arm-break input conflicts (Square/X vs R2/RT), so that card is Disputed.
- District outlines are OG6's approximations; there's no official boundary data.
- "Next nearby" and routes use straight-line distance, not road distance (labelled in the app).

## 5. Offline pack sizes

| Pack | Files | Size | Contents |
|---|---|---|---|
| Night — Compact | 7,009 | **29.6 MB** | Night base map z0–6 + all building tiles |
| Night — Detailed (recommended, needs Compact) | 6,720 | **39.8 MB** | Night z7 (sharpest street level) |
| Day style (optional) | 8,998 | **82.5 MB** | Day base map z0–7 |

Recommended install: Compact + Detailed = **69.4 MB**. All three = 151.9 MB. App shell and data (cached automatically on first visit) ≈ 9 MB. That's far below the 1.5 GB stop-and-ask threshold.

## 6. Card sources (facts only, rewritten)

- **Cheats:** gtaside.com, gtaboom.com, guiasgta6.com, chatexploded.com, gta6.mgame.gg, howtoplayhub.com (theloadout.com read for comparison). Red Bull and games.gg pages came back empty or blocked.
- **Wrestling:** beebom.com (16 Dec 2026), gtadojo.com, stealthygaming.com (an aggregator, so it counts as one source), outputlag.com and khelnow.com (4 Dec 2026), the last two read 19 Dec 2026. sportskeeda.com, gamerant.com and mobalytics.gg refused automated reading.
- **Random events:** gtaside.com, openleonida.com, gta6pocket.com, gta6playertools.com.
- **Tips:** neonquestlog.com beginner tips (built on GameSpot and Polygon hands-on guides; updated 14 Dec 2026) and gta6soft.com beginner tips (checked 20 Nov 2026).
- **Enterable-shade rule:** sixstargames.com (citing GamesRadar+, Dexerto, GameRiv and Insider Gaming).

## 7. Exclusions

- **Excluded on purpose:** GTA Factory/ViceMap, IGN, Map Genie, GTABase and PowerPyx. Nothing from them (code, data, text, icons, tiles or screenshots) was fetched or bundled.
- Not bundled: OG6 location screenshots and pin images; GTADB tiles and photos; any Rockstar artwork, logos, key art or fonts.
- Not invented: no pin, building status, cheat, wrestling input or event reward was made up. Anything single-source is marked Reported; conflicts are marked Disputed.
