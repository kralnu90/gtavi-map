# Changelog

## 0.1.3 — 19 Dec 2026
- Speed fix (reported by Kris: slow, especially offline). The service worker looked up every tile and app file with `caches.match(..., { ignoreSearch: true })`, which makes Chrome scan every entry of every cache (≈13,700 tiles with two packs) instead of using its index. Tiles now use an exact lookup; app files are looked up in the small app cache only.
- Measured offline on an emulated Pixel 7 at 4× CPU slowdown with Compact + Detailed packs: tile median 327 ms → 4.7 ms (p95 7 s → 43 ms); startup 9.6 s → 3.2 s; jumping around the map 5–9 s → 1.2–2 s.
- Offline, missing tiles are skipped immediately; online, a tile request gives up after 6 s on "connected but no internet" Wi-Fi.

## 0.1.2 — 19 Dec 2026
- Listed in the Apps section of the Kralnu Games hub (kralnugames.com/apps/), at Kris's request.
- Settings: Install button (only when the phone can install it); What's New: "Get latest version" (refreshes the app files only, never the offline map packs or saved progress).
- About: Kralnu Games name, kralnugames.com, hello@kralnugames.com and a Send feedback button.
- Removed the "noindex" tag now that the app is linked from the hub.

## 0.1.1 — 19 Dec 2026
- Confirmed enterable buildings (2+ sources) are dark red with a ★ symbol; reported ones (1 source) are light red with ⇥. Legend and building cards say which.
- "Possibly enterable" buildings are grey with a dashed outline.
- Disputed cheats carry a red label on both sides of the card.
- Marker size setting now runs 70%–200%.
- Wrestling deck: added Single-leg takedown (verified) and Arm break (disputed: sources give different buttons). 35 moves.
- Hosted on GitHub Pages: https://kralnugames.com/gtavi-map/ (kralnu90.github.io/gtavi-map/ redirects there).

## 0.1.0 — 18 Dec 2026
- First build. Offline Leonida map with 10,175 community-reported markers in 65 categories.
- 9,350 traced building footprints coloured red (enterable), blue (closed) or hatched (unknown), each with the reason for its colour and its sources.
- Goodies one-tap preset, filters, saved presets, typo-tolerant search, district jump.
- 100% checklist, found/visited/looted ticks, favourites, notes, custom draggable markers, lists and routes, Garage.
- Backup and restore with preview (merge or replace) and an automatic safety copy.
- Flash cards: Random Events (19), Tips and Tricks (28), Cheat Codes (62, with practice pad), Wrestling Moves (33).
- Offline map packs: Compact 29.6 MB, Detailed 39.8 MB, Day 82.5 MB, with progress, pause/resume, delete and delta updates.
