# Kris's Leonida Map

A personal, offline-first companion map for GTA VI's Leonida, built as an installable phone web app (PWA). Unofficial; not affiliated with Rockstar Games. Personal use only.

- Zoomable map with 10,175 community-reported markers and a one-tap **Goodies** preset.
- Buildings coloured **red = enterable**, **blue = closed**, **hatched = unknown**. Tap any building to see why it has that colour.
- Flash cards: Random Events, Tips and Tricks, Cheat Codes (with a practice pad), Wrestling Moves.
- 100% checklist, your own markers, lists, Garage, notes, backup and restore.
- Works in airplane mode once the map pack is downloaded.

## Install on an Android phone

**Live app:** https://kralnugames.com/gtavi-map/

Listed in the Apps section of the Kralnu Games hub: https://kralnugames.com/apps/

(GitHub Pages publishes it at kralnu90.github.io/gtavi-map/, which redirects there because the account's main GitHub site uses the kralnugames.com domain.)

1. Open that address in **Chrome** on the phone.
2. Chrome menu (⋮) → **Add to Home screen** → **Install**.
3. Open the app from the home screen → **Settings → Offline map pack** → download **Night — Compact** (29.6 MB), then **Night — Detailed** (39.8 MB). Use Wi-Fi.
4. Optionally tap **Storage → Ask the phone to keep my data**. Installed apps usually get this automatically.
5. Test it: turn on airplane mode, close the app fully, reopen it and zoom around.

Your progress is stored on the phone (browser storage). Export a backup now and then (⭐ Mine → Backup & restore). Clearing Chrome's site data deletes the map pack **and** your progress.

### Hosting

GitHub Pages, free for this public repo, served from the `gh-pages` branch. The workflow in `.github/workflows/pages.yml` copies the `app/` folder to `gh-pages` on every push to `main` that changes `app/`, and GitHub then republishes the site. Nothing here costs money.

## Project layout

```
app/                  the web app (deploy this folder)
  index.html, sw.js, manifest.webmanifest, icons/
  js/                 ES modules, no build step
  css/app.css
  data/               markers, categories, districts, buildings-meta, cards/, packs/ (pack manifests)
  tiles/night|day/    base map tiles (downloaded into the offline pack)
  tiles/bld/          building vector tiles (z5–8)
  vendor/             MapLibre GL JS (BSD-3)
  fonts/              Open Sans Bold glyphs (Apache 2.0)
tools/                build scripts (Python + Node)
DATA_SOURCES.md       data audit: sources, licences, counts, gaps
NOTES.md              credits and licences
CHANGELOG.md          version history (also shown in-app as What's New)
```

## Rebuilding the data

Requirements: Python 3 with `opencv-python numpy shapely pillow`, plus Node 20+ with `geojson-vt@3 vt-pbf`. Sources: clone `fbritoferreira/gta6` (OG6) and `rolux/gtadb.org` (GTADB).

```sh
python3 tools/trace_buildings.py  OG6/public/tiles/day/5  build/buildings_raw.geojson
python3 tools/shade_status.py     GTADB/maps/tiles/6/day/6  build/buildings_raw.geojson  build/shade.json
python3 tools/build_data.py       OG6  GTADB  build/buildings_raw.geojson  app/data  build/buildings.geojson  build/shade.json
node    tools/make_vector_tiles.mjs build/buildings.geojson app/tiles/bld 5 8
python3 tools/pack_tiles.py       OG6/public  app
python3 tools/cards/gen_cheats.py    app/data/cards/cheats.json
python3 tools/cards/gen_wrestling.py app/data/cards/wrestling.json
python3 tools/cards/gen_events.py    OG6/public/data/locations.json app/data/cards/events.json
python3 tools/cards/gen_tips.py      app/data/cards/tips.json
```

After changing data, bump `VER` in `app/sw.js` and `app/data/version.json`, and add a `CHANGES` entry in `app/js/settings.js`. Installed copies then offer **Update**, and progress is kept. Pack manifests carry per-file hashes, so a pack update only downloads changed tiles.
