# Changelog

## 0.1.6 — 30 Dec 2026
- **⭐ Permanent upgrades deck** (Cards tab): 44 cards in five sections with "done / total" each: Character upgrades 12, Weapons and gear 18, Vehicles 7, Properties and business income 5, Activities with permanent rewards 10 (some cards sit in two sections). Each card: character (letter icon + label, never colour alone), numbered unlock steps, benefit/payout (exact figures only where a source gives them, flagged when one source), requirements, missable badge, confidence (confirmed / reported / disputed) with linked sources, Show on map, Done tick. Filters: Jason / Lucia / Both, payout highest first, not done yet, missable only.
- **Traffic-light missables** on map pins, cards, lists and the marker card: 🔴 missable forever (pulsing red ring + "MISSABLE" label; steady ring with reduced motion), 🟠 missable for now (dashed orange ring + "FOR NOW"; badge gives the window), 🟢 always available (no badge). Legend rows explain all three. "Missables only" switch in the legend and Quick layers (overrides the category filter while on, never changes it).
- **Story-progress guard**: "📖 Where am I in the story?" (next mission not started, saved locally). Warnings such as "⚠️ Before you start “Tourist Trap”: 7 missables expire — 1 upgrade, 2 clothing items, …" with each item's character, reward, steps, Show on map and Done tick; done items drop out. "I've started it" asks first when something would expire. Spoiler-light (default on) hides item names until tapped and names only missions Kris has reached.
- **⚠️ Missables checklist**: all 47 missables in story order, grouped by point of no return, "Missables secured: X of Y". Summary card on Goodies and 100%.
- Show on map: the item's pin(s) are shown for now even if filters or Hide found would hide them; a pill and toast clear it. Settings don't change.
- Ticks (`upg`) and story position are in backups (merge and replace) and Reset progress.
- Data: `tools/build_upgrades.py` → `data/upgrades.json` (57 items) + `data/story.json` (36 story checkpoints). Pins link only to existing Open GTA 6 Map markers; 15 items have no verified map spot and say so.
- Fix: missable rings and the shared pin no longer override MapLibre's absolute marker positioning (several HTML markers stacked below their pins).
- `tests/upgrades.test.js` (36 checks). `tests/acceptance.test.js`: the "Only" step now clicks the category Only button explicitly (the new "Missables only" chip matched the old loose selector first).

## 0.1.5 — 20 Dec 2026
- **Quests & side jobs** group: Side missions (9), Vehicle requests (28), Bret's target decks (15), Wyman's car parts (15), from Open GTA 6 Map @c606337 (CC BY 4.0) via `tools/add_quests.py`. 16 are new pins; 51 were re-filed from Other / Standout vehicles / Hunting with the same ids, so existing ticks are kept.
- Quest cards: "📜 Quest" badge, Mark done / ✓ Done. With spoilers on None, the description (which can name chapters and missions) is folded behind a tap. Shared quest pins open in the "tap to reveal" state on None.
- Goodies: 📜 Quests preset. 100% page: Quests & side jobs section. Bret's target decks count toward 100% (as upstream marks them), so the completion total rises by 15.
- `tests/quest.test.js` (7 checks).

## 0.1.4 — 20 Dec 2026
- **Share a Pin.** A Share button (share icon + "Share") on every marker card, building card, custom-pin card and the long-press "This spot" card. Uses the phone's share sheet; falls back to copying the link ("Link copied"), then to a selectable link box.
- The place travels inside the link's `#` fragment (never sent to the server). No accounts, backend or tracking. See NOTES.md → "Share links" for the exact format.
- Custom pins: Kris is told what the link contains and chooses whether his note goes in (off by default).
- Receiving: the map flies to the place, shows a pulsing pink "SHARED" pin and opens a "Shared with you" card (name, category, district, honest building status, included note). The real item is revealed even if filters/hide-found would hide it, without changing settings. Save to my pins (asks before a duplicate), Add to a list, Dismiss, or open the full card.
- Spoiler setting "None": secrets/easter eggs and story-linked random events open as "Shared pin — tap to reveal details".
- Damaged, oversized, tampered, newer-version and unknown-id links show a friendly message; unknown ids fall back to the shared position and name.
- Fix: a pin saved from a link now appears on the map straight away (first personal pin).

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
