# Feature checklist against the original brief (v0.1.1)

**Done** = built and tested. **Partial** = works, but part of the brief's wording isn't met (the reason is given). **Missing** = not built.

## Product shape and design

| Feature | Status | Notes |
|---|---|---|
| Installable phone-first PWA | Done | Manifest, icons, service worker. Live on GitHub Pages. |
| Dark mode by default | Done | |
| Large text and large tap targets | Done | No essential text under 12 px; tap targets at least 40 px (tested). Text size setting goes up to 130%. |
| Draggable bottom-sheet panels | Done | Peek, half and full positions. |
| Grouped menus, clear Back behaviour | Done | Phone Back button steps back through panels. |
| Map is home and reopens where left off | Done | Centre, zoom, filters and selected marker are restored. |
| Version, What's New, credits, licences | Done | Settings → What's new and About. |
| Settings remembered between sessions | Done | |
| Resets separated and confirmed | Done | Four separate resets plus undo from a safety copy. "Reset everything" asks you to type RESET. |

## Map

| Feature | Status | Notes |
|---|---|---|
| Pinch, drag, double-tap, two-finger tap to zoom out | Done | Tested with simulated touch. |
| + / − buttons, north/reset button | Done | |
| District jump list | Done | Uses the outlines in Open GTA 6 Map (approximate). |
| Search for places, categories, districts, markers (typo-tolerant) | Done | |
| Labels toggle; marker names off / selected / always | Done | |
| Marker size 70%–200% | Done | Was 80–170% in v0.1.0, fixed in v0.1.1. |
| Day / night style | Done | |
| Sunset style | Missing | No sunset tiles exist in the licensed data. |
| Zoom from all of Leonida down to individual houses | Done | Building outlines are vector, so they stay sharp. |
| Base map: land, water, roads, parks, beaches, built-up areas | Done | Drawn into the Open GTA 6 Map tiles. |
| Railways overlay | Done | Toggle in Quick layers and Settings. |
| Route shields | Missing | The source has a shields file (`routes.json`); not wired in yet. |
| Terrain / relief shading | Missing | No licensed elevation data. |
| 3D buildings / animated traffic | Missing | Optional v0.3 extras in the brief. No height data. |

## Offline

| Feature | Status | Notes |
|---|---|---|
| Deliberate download with size shown first | Done | Compact 29.6 MB, Detailed 39.8 MB, Day 82.5 MB. |
| Progress, pause/resume, retry, delete, date and version | Done | |
| Whole map works in airplane mode, including never-viewed areas | Done | Tested locally for Night and Day packs. Live-site test: see the build report. |
| Delta updates | Done | Per-file hashes: only changed tiles download. |
| Persistent storage request, status and warning | Done | |
| Updates keep progress | Done | Progress is keyed by stable IDs and stored separately from the pack. |
| Optional screenshot pack | Missing | Image rights unclear, so deliberately not offered. |

## Buildings (red / blue)

| Feature | Status | Notes |
|---|---|---|
| Confirmed enterable shown dark red, reported shown light red | Done | New in v0.1.1. ★ symbol for confirmed, ⇥ for reported up close. |
| Closed blue; unknown hatched blue-grey; possibly enterable grey dashed | Done | |
| Doesn't rely on colour alone | Done | Outline weight, dashes, hatching, ★ / ⇥ / ? symbols, ✓ for visited. |
| Legend always available | Done | 🔑 button on the map. |
| Enterable only / All / Off toggle | Done | |
| Building type filters | Partial | Types are guessed from names and nearby pins; most footprints (7,518) are "Unnamed / other". |
| Building card details | Partial | Card shows name, type, district, status with sources, contents and clues. "How access works" (which door, mission-only, etc.) is mostly unknown in open data, so the card says so. |
| Card buttons: visited, looted, note, list, nearby goodies | Done | |
| Coverage shown honestly | Done | About + DATA_SOURCES.md. Nothing is tested in-game. |

## Markers and Goodies

| Feature | Status | Notes |
|---|---|---|
| One-tap Goodies preset | Done | 43 categories, no shops or services (tested). |
| Group / category show-hide, Only this, Show all / Hide all | Done | |
| Saved filter presets | Done | |
| Category counts with found / total | Done | |
| List view (category and in-view); tap to fly | Done | |
| Clustering at low zoom | Done | |
| Marker card (name, category, district, original description, coordinates, source) | Done | |
| Related flash card on marker | Partial | Random-event pins link to their card. Other categories have no matching cards. |
| Mark found; hide / dim / show found | Done | |
| Favourites | Done | |
| Notes on any marker or building | Done | |
| Add to personal list | Done | |
| **Next nearby** (same category, optionally same district) | Done | |
| **Nearest goodies** (from a marker, building, long-press or map centre) | Done | |
| **Route planner** (stops, reorder, total distance) | Partial | Works, but distances are straight-line (clearly labelled). No licensed road network. |

## 100%, Mine, Garage, Transit

| Feature | Status | Notes |
|---|---|---|
| 100% checklist with per-category found / total and % | Done | 2,340 items from the source's 100%-completion categories. |
| Overall % from bundled data only; goodies % separate | Done | |
| Mark all found with Undo | Done | |
| Reset progress keeps custom markers, notes and lists | Done | |
| Custom markers: name, note, icon, colour, size, draggable | Done | |
| Personal lists with progress bars | Done | |
| Favourites and notes pages | Done | |
| Orphaned-items area | Done | Shown in Mine when a data update removes something you had ticked or noted. |
| **Garage**: vehicle list, search, filter, owned / wanted / found, note, locations on map | Done | Uses the source's 849 vehicle pins. No invented stats or spawn points. |
| **Transit**: lines toggle | Done | Railways overlay. |
| **Transit**: stations | Partial | 31 stations, plus bus stops, ferries and more, are markers in the Transport category. There's no separate stations toggle (use Goodies → Transport → Only). Tapping a station gives "Nearest goodies". Line names appear only where the station name includes them. No timetables, by design. |

## Flash cards

| Feature | Status | Notes |
|---|---|---|
| Four decks present | Done | Events 19, Tips 28, Cheats 62, Wrestling 35. |
| Tap or swipe to flip; next / previous; swipe navigation | Done | |
| Shuffle, search, favourites, Know it / Still learning, per-deck progress | Done | |
| Filter by category, character, confidence | Done | |
| Filter by district | Missing | Only event cards carry a district. |
| Spoiler control (no spoilers by default) | Done | |
| Source, date checked and confidence on every card | Done | |
| Show on map | Done | Random-event cards highlight their reported spots (marked approximate). |
| Cheat practice mode | Done | |
| Disputed cheats labelled | Done | Super Jump shows "Disputed — may not exist" on both faces. Four codes show "Unlock disputed". |
| Wrestling: character, position, prerequisites, PS5 and Xbox steps | Done | |
| Wrestling: arm break and single-leg takedown | Done | Added 19 Dec 2026. Single-leg: verified (2 sources agree). Arm break: **disputed**, because the sources give different buttons; both versions are on the card. |
| Works offline | Done | Tested. |

## Backup, restore and updates

| Feature | Status | Notes |
|---|---|---|
| One-file JSON backup (progress, notes, markers, lists, garage, cards, presets, settings) | Done | |
| Restore with preview, merge or replace, automatic safety copy | Done | |
| Version, data date and pack size shown in Settings | Done | |
| Update prompt that keeps progress | Done | Tap Update; the page doesn't reload on its own. |
