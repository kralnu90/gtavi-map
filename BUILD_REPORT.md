# Build report: Kris's Leonida Map v0.1.0

*Report written 19 Dec 2026. Data built and checked 18 Dec 2026.*

**Status:** the app is built and committed to `kralnu90/gtavi-map` locally only. It has **not been pushed**, because the GitHub repo is **public** and the brief says to keep it private. It isn't installed on a phone yet either: Chrome needs an HTTPS address to install it, and choosing a host is Kris's call.

---

## 1. Version

App **v0.1.0**, data dated **18 Dec 2026**.

## 2. How to install

The app is the `app/` folder of plain web files.

1. Host it somewhere with HTTPS.
2. Open the address in **Chrome** on the phone → ⋮ → **Add to Home screen** → **Install**.
3. Open the app → **Settings → Offline map pack** → download **Night Compact**, then **Night Detailed** (on Wi-Fi).
4. Test it: turn on airplane mode, close the app fully, reopen it and zoom around.

Full steps are in `README.md`.

**Free hosting options:**

- **Cloudflare Pages** or **Netlify:** free tiers that can deploy from a private repo.
- **GitHub Pages:** free only for a *public* repo; using it with a private repo needs a paid plan.

Nothing set up so far costs money.

## 3. Map pack size and how to download it

In the app, go to **Settings → Offline map pack**.

| Pack | Size | Files |
|---|---|---|
| Night Compact | 29.6 MB | 7,009 |
| Night Detailed (recommended, needs Compact) | 39.8 MB | 6,720 |
| Day style (optional) | 82.5 MB | 8,998 |

- Recommended: Compact + Detailed = **69.4 MB**.
- The app itself and its data (about 9 MB) are saved automatically on first visit.
- Size is shown before you download, with progress and pause/resume. Each pack shows its date and version. You can delete a pack, and updates download only changed files.
- All of this is far below the 1.5 GB limit where the brief said to stop and ask.

## 4. Counts

**Markers:** 10,175 in 65 categories. 2,340 count towards 100%, and the Goodies preset turns on 43 categories.

**Buildings:** 9,350 traced.

| Status | Count | Shown as |
|---|---|---|
| Enterable: confirmed (2+ sources) | 347 | Red |
| Enterable: reported (1 source) | 2,632 | Red |
| Possibly enterable (only a shop pin inside) | 53 | Grey, dashed outline |
| Closed | 3,752 | Blue |
| Unknown | 2,566 | Hatched blue-grey |

**Cards** (each deck also has an intro card):

| Deck | Cards |
|---|---|
| Random Events | 19 |
| Tips and Tricks | 28 |
| Cheat Codes | 62 |
| Wrestling Moves | 33 |

## 5. Sources

- **Open GTA 6 Map (CC BY 4.0):** base map, markers and places.
- **GTADB (CC BY 4.0):** building names and "enterable" tags.
- **Flash cards:** facts cross-checked across several public guides and rewritten in our own words. Each card lists its sources.
- Nothing came from GTA Factory/ViceMap, IGN, Map Genie, GTABase or PowerPyx, and no Rockstar images are included.

Two rights points are written up in `DATA_SOURCES.md`:

- Open GTA 6 Map draws its own map tiles, but traces the shapes from Rockstar's printable map, as fan maps generally do.
- GTADB's tiles look like captures of the in-game map, so we only measured their colours and didn't bundle any of them.

## 6. Verified, reported or disputed

- **Building colours:** mostly an automated reading of how dark each building looks on the in-game map, so a building marked from that alone is only "reported". As a check, 73% of the buildings the other sources call enterable read dark. **Nothing has been tested in-game.**
- **Cheats:** 61 codes match exactly across five sources. 4 of those have disputed unlock conditions ($250,000, Unlimited Focus, Attack Force, Cycle Weather). **Super Jump** is disputed (only 2 of 6 sources list it).
- **Wrestling:** 22 verified, 10 reported, 1 disputed.
- **Random events:** 14 verified, 4 reported, 1 disputed. All are marked as approximate areas, with a warning that interactive events only happen once.
- **Tips:** 10 verified (both guides agree), 18 reported (one guide).

## 7. Missing or reduced

- No in-game verification of anything.
- Route distances are straight-line, not by road (the app says so).
- One wrestling guide couldn't be read. Arm-break and single-leg takedown moves are left out because no source lists them.
- The Day pack wasn't run through the airplane-mode test.

## 8. Test results

Run in headless Chromium on an emulated Pixel 7. **All 83 checks pass** (36 offline, 47 acceptance).

**Airplane mode:** downloaded Compact + Detailed (about 10 s each on a local server). With the network off, restarted the app and zoomed from all of Leonida into Vice City, the Keys, the north and the Grassrivers. Every map tile loaded from the saved pack. Marker cards, building cards, cards, Goodies and saved progress all worked.

**Other acceptance tests:**

- **Zoom:** pinch, double-tap, +/− and district jump.
- **Buildings:** red, blue and unknown buildings each draw correctly and open the right card.
- **Goodies:** one tap, no shops or services.
- **Filters and search:** filters, Only, saved presets, search with typos, and tapping a result to fly there.
- **Saving and backup:** progress survives a restart; backup → wipe → restore with preview.
- **Cards (offline):** flip, swipe, shuffle, filters, favourite, Know it / Still learning.
- **Card details:** every cheat and wrestling card has all the required details.
- **Accessibility:** dark mode, readable text size, tap targets of at least 40 px.
- **Speed:** with all markers and buildings on and the CPU slowed 4×, the map runs at about 30 fps (median frame 33 ms, worst 5% 67 ms). That's on software graphics, so a real phone should be faster.

**Bugs found and fixed during testing:**

- An infinite loop that crashed the page when a pack finished downloading.
- The page reloading in the middle of the first download.
- The bottom panel hiding the last items in a list.
- The whole cheat deck being hidden by the default no-spoilers setting. Now only unlock conditions that might name a mission are hidden behind a tap.

How to rerun the tests: see `tests/README.md`.

## 9. Known bugs and next fixes

1. Not yet tried on Kris's actual phone, so that's the first thing to test.
2. Check a sample of red and blue buildings against the game, and add a "report wrong colour" note.
3. Run the airplane-mode test with the Day pack.
4. Possibly road-based route distances.

---

## Decisions needed from Kris

- **Push to GitHub?** The repo `kralnu90/gtavi-map` is currently public. Make it private first, or confirm it can stay public.
- **Hosting:** which free host to use (Cloudflare Pages, Netlify, or GitHub Pages if the repo stays public).

## Project files

- `DATA_SOURCES.md`: data audit (sources, licences, counts, gaps, pack sizes, exclusions)
- `NOTES.md`: credits and licences
- `README.md`: install and rebuild instructions
- `CHANGELOG.md`: version history
- `tests/`: end-to-end tests
