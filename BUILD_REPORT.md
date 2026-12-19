# Build report: Kris's Leonida Map v0.1.1

*19 Dec 2026. Replaces the v0.1.0 report.*

## At a glance

| | |
|---|---|
| **Live URL** | **https://kralnugames.com/gtavi-map/** (see the decision below) |
| GitHub Pages address | https://kralnu90.github.io/gtavi-map/, which redirects to the URL above |
| Repo | https://github.com/kralnu90/gtavi-map (public, as Kris decided) |
| Pushed commits | v0.1.1 build `f3f43ce`; wrestling update and app files now live `e6d8a58`; docs and report: see the latest commit on `main` |
| Deployment method | GitHub Actions workflow (`.github/workflows/pages.yml`) copies `app/` to the `gh-pages` branch on every push to `main`. GitHub Pages serves that branch. |
| Live tests | **94 / 94 pass against the live site** (offline 36, acceptance 47, Day pack 11) |
| Installed on Kris's phone? | **Not yet.** Kris needs to open the URL and install it. |

---

## ⚠️ Decision needed: the app is actually served from kralnugames.com

The `kralnu90` account's main GitHub site (`kralnu90.github.io`) uses the custom domain **kralnugames.com**. GitHub applies that domain to every project site on the account, so `kralnu90.github.io/gtavi-map/` permanently redirects to **`kralnugames.com/gtavi-map/`**. A single repo can't opt out.

- The app is **not linked** from the Kralnu Games hub, and `noindex` stops search engines listing it. But it does live under the kralnugames.com domain, which the original brief said to avoid without Kris's say-so.
- **Options:**
  1. **Keep it** at kralnugames.com/gtavi-map/. Nothing more to do. Recommended, since it's free, working and unlisted.
  2. **Move it** to a free host with its own address (Cloudflare Pages → `*.pages.dev`, or Netlify → `*.netlify.app`). This needs a free account, which Kris would have to sign into.
  3. **Take it down:** Kris turns Pages off in the repo's Settings → Pages, or asks me to delete the `gh-pages` branch.

---

## 1. Public-repo safety check: passed

| Check | Result |
|---|---|
| Passwords, tokens, API keys, private keys (all files and full git history) | None found |
| Personal email addresses | None. Commits use `noreply@anthropic.com`. Kris's email isn't anywhere in the repo. |
| Family names or other personal details | None. Only Kris's first name, as intended. |
| Local file paths (`/home`, `/tmp`, `/root`) | None in code or docs (only `/tmp/out` as an example in the test README) |
| `.gitignore` | Covers `.env*`, keys/certificates, `.claude/`, `.vscode/`, build/output folders, `node_modules`, Python caches |
| Rockstar screenshots, logos, fonts, key art | None. Assets are Open GTA 6 Map tiles (CC BY 4.0), our own building tiles, Open Sans glyphs (Apache 2.0) and our own drawn icons. |
| Open GTA 6 Map and GTADB attribution, licence links, change notes | Shown in the map corner and in Settings → About; also in DATA_SOURCES.md and NOTES.md |
| Unofficial fan-project disclaimer | In the app (About), README and NOTES.md |
| Credits wording | "Ideas, design and testing by Kris. Built with Claude, an AI by Anthropic. Produced with Muse, an AI by Meta." No Gemini credit, because Gemini didn't contribute. |

## 2. Live offline-pack test: passed

Run in headless Chromium on an emulated Pixel 7 against **https://kralnugames.com/gtavi-map/**:

- **Night Compact** (29.6 MB, 7,009 files) downloaded from GitHub Pages in **137 s**. **Night Detailed** (39.8 MB, 6,720 files) took **138 s**. Zero failed files.
- **Airplane mode:** network off → reload → the app boots and the Offline badge shows. Zoomed to all of Leonida, Vice City, the Keys, the north and the Grassrivers: every map tile was served from the saved pack with no failures. Marker cards, building cards, flash cards, Goodies and saved progress all worked.
- **Day pack** (82.5 MB) downloaded live in **180 s**. Day style worked fully offline in the same five areas.
- **Install check:** Chrome reports **no installability errors**. The manifest loads, and the service-worker scope is `/gtavi-map/`. All paths are relative and work under the subpath.
- **Acceptance tests** 2–11, 14 and 15 also pass on the live site.
- Speeds above were measured through this cloud session's network. A phone on home Wi-Fi may be faster or slower.

## 3. Building confidence: now visible on the map

| Status | Count | Look |
|---|---|---|
| Enterable: confirmed (2+ sources) | 347 | **Dark red**, thick solid outline, ★ up close |
| Enterable: reported (1 source) | 2,632 | **Light red**, thin outline, ⇥ up close |
| Possibly enterable (only a shop pin inside) | 53 | Grey, dashed outline |
| Closed | 3,752 | Blue |
| Unknown | 2,566 | Hatched blue-grey, ? up close |

The legend and building cards name each status ("Enterable — confirmed ★" / "Enterable — reported"). Symbols mean it doesn't depend on colour alone.

## 4. Report gaps closed

- **Feature checklist:** see **FEATURE_CHECKLIST.md**: every brief feature marked Done, Partial or Missing. Summary:
  - **Done:** custom markers, lists, favourites, notes, Nearest goodies, Next nearby, 100% section, backup/restore, settings, Garage.
  - **Partial:**
    - Route planner: straight-line only, because there's no licensed road network.
    - Transit stations: they're markers in the Transport category, with no separate toggle.
    - Building types: most footprints are unnamed.
    - "How to get in" details: mostly unknown in the open data.
  - **Missing:** sunset style, route shields, terrain, 3D/traffic (optional extras), district filter on cards, optional screenshot pack (rights unclear).
- **Wrestling:** re-checked, and both moves are now in (35 moves).
  - **Single-leg takedown: verified.** outputlag.com and khelnow.com agree: grab, stick down-left, *hold* Square/X. Only outputlag says it's Lucia's move.
  - **Arm break: disputed.** outputlag says Square/X flicks (ground and standing versions). khelnow says R2/RT flicks (shoulder and twist versions). The card shows both and says which to try first.
  - sportskeeda, gamerant and mobalytics refused automated reading, so they weren't used.
- **Super Jump:** labelled **"Disputed — may not exist"** in red on both faces of the card (checked in the app). The four codes with disputed unlocks show "Unlock disputed".
- **Day-pack airplane-mode test:** run and passed, both locally and live (above).

## 5. Other changes in v0.1.1

- Marker size setting now runs 70%–200%, as the brief asks.
- Installed copies get an "Update" prompt and keep their progress.

## Remaining bugs and decisions

1. **Decision:** keep, move or take down the kralnugames.com address (see the top).
2. **Kris to test:** open the live URL on the phone in Chrome → ⋮ → Add to Home screen → Settings → Offline map pack → download Compact + Detailed on Wi-Fi → airplane mode test. Not yet done on a real phone.
3. Still not checked in-game: a sample of red and blue buildings, and the two new wrestling inputs.
4. Known limits: see the Partial and Missing lists in FEATURE_CHECKLIST.md.
5. The first deploy attempt with GitHub's standard Pages action failed, because only the repo owner can switch Pages on. The `gh-pages` branch route avoided that, and the failed run in the Actions history can be ignored.
