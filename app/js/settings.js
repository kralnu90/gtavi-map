// Settings: display, offline map pack, storage, about/credits, What's New, protected resets.
import { D } from "./data.js";
import { S, settings, set, save, on as onStore, resetProgress, resetCards, resetSettings, resetEverything, restoreSafety, getSafety, DEFAULT_SETTINGS } from "./store.js";
import { openPage, esc, h, toast, rerender, confirmBox, modal, topKey } from "./ui.js";
import { setStyle, refreshAll } from "./map.js";
import { installPrompt, isInstalled, promptInstall, getLatest } from "./main.js";
import { packIndex, installed, download, stop, remove, storageInfo, requestPersist, mb, isRunning, updatesAvailable } from "./offline.js";

export const CHANGES = [
  { v: "0.1.6", date: "30 Dec 2026", items: [
    "New ⭐ Permanent upgrades deck (Cards tab): stat boosts, unique weapons and gear, free vehicles, garages and big cash jobs, in five sections with a progress count each. Every card says who gets it (Jason, Lucia or both), how to unlock it step by step, what it gives, its sources and whether that's confirmed, reported or disputed.",
    "Sort by payout, show one character, show only what you haven't done or only missables. Tick cards done; ticks are saved on your phone and in backups.",
    "“Show on map” lights up the spot for now, even if your filters or Hide found would hide it. Your settings don't change.",
    "Missables now use traffic lights: 🔴 missable forever (pulsing red ring and a MISSABLE badge), 🟠 missable for now (badge says until or from when), 🟢 always available (no badge). There's a “Missables only” switch in the legend and Quick layers.",
    "New 📖 Where am I in the story? Pick the next mission you haven't started and the app warns you before missables expire. Spoiler-light (on by default) hides item names until you tap them.",
    "New ⚠️ Missables checklist: everything in story order, grouped by point of no return, with “Missables secured: X of Y”. It also shows on the Goodies and 100% pages.",
    "A section with nothing verified would say so rather than be padded. Nothing here has been checked in-game by us: it all comes from public guides, cross-checked, with the sources on every card.",
  ] },
  { v: "0.1.5", date: "20 Dec 2026", items: [
    "New Quests & side jobs group: side missions, vehicle requests, Bret's target decks and Wyman's car parts, with a 📜 Quests button in Goodies.",
    "Quest pins have Mark done, and a Quests & side jobs section on the 100% page. Bret's target decks count toward 100%, as in the source.",
    "16 newly located quest pins (3 side missions, 13 target decks). Vehicle requests and Wyman's parts moved out of Standout vehicles and Other — anything you'd ticked stays ticked.",
    "With spoilers set to None, quest details (which can name chapters and missions) stay folded until you tap them.",
  ]},
  { v: "0.1.4", date: "20 Dec 2026", items: [
    "Share a Pin: every marker, building, your own pins and any spot you long-press now has a Share button. It sends a link; when a friend opens it, the map flies there and shows the pin with a pulsing ring.",
    "The place travels inside the link itself — no accounts, no server. For your own pins you choose whether your note goes in.",
    "Got a link? Save it to your pins, add it to a list, or dismiss it. Nothing on your map, progress or settings changes unless you tap a button.",
  ]},
  { v: "0.1.3", date: "19 Dec 2026", items: [
    "Much faster map, especially offline: map squares now load from your downloaded packs in a few milliseconds instead of a third of a second each.",
    "The app itself starts faster too.",
    "With no signal, missing map squares are skipped straight away instead of waiting.",
  ]},
  { v: "0.1.2", date: "19 Dec 2026", items: [
    "Now listed in the Apps section of kralnugames.com.",
    "New Install button in Settings (shows only when your phone can install it).",
    "New ‘Get latest version’ button in What's New — it never deletes your offline map or progress.",
    "About now has a Send feedback button (hello@kralnugames.com).",
  ]},
  { v: "0.1.1", date: "19 Dec 2026", items: [
    "Confirmed enterable buildings (2+ sources) are now dark red with a ★; reported ones (1 source) are light red with ⇥. Legend and building cards updated.",
    "“Possibly enterable” buildings are now grey with a dashed outline.",
    "Disputed cheats show a red label on both sides of the card.",
    "Wrestling: added Single-leg takedown and Arm break (disputed — sources give different buttons).",
    "Now hosted on GitHub Pages.",
  ] },
  { v: "0.1.0", date: "18 Dec 2026", items: [
    "First build: offline Leonida map with 10,175 community-reported markers in 65 categories.",
    "Building layer: 9,350 traced footprints coloured red (enterable), blue (closed) or hatched (unknown), each with the reason for its colour.",
    "Goodies preset, 100% tracker, My markers, lists, Garage, notes and backup/restore.",
    "Flash cards: Random Events, Tips and Tricks, Cheat Codes (with practice pad) and Wrestling Moves.",
    "Downloadable offline map packs with progress, resume, delete and delta updates.",
  ] },
];
const BTYPES = [["house", "Homes"], ["shop", "Shops"], ["food", "Food & drink"], ["hotel", "Hotels"], ["garage", "Garages"], ["services", "Services"],
  ["nightlife", "Nightlife"], ["leisure", "Leisure"], ["government", "Government"], ["industrial", "Industrial"], ["transport", "Transport"], ["landmark", "Landmarks"], ["office", "Offices"], ["other", "Unnamed / other"]];

export function open() { openPage({ title: "⚙️ Settings", state: "full", root: true, key: "settings", render }); }

const apply = () => import("./main.js").then((m) => m.applySettings());
const seg = (key, opts, s) => `<div class="seg" data-k="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(s[key]) === String(v) ? "on" : ""}">${l}</button>`).join("")}</div>`;
const tog = (key, label, s) => `<label class="toggle">${label} <input type="checkbox" data-t="${key}" ${s[key] ? "checked" : ""}></label>`;
const row = (ico, t, sub, p) => `<li><button class="li-btn" data-p="${p}"><span class="ico">${ico}</span><span class="main"><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</span><span class="end">›</span></button></li>`;

function render(el) {
  const ver = D.version || {};
  const packs = S().packs, any = Object.values(packs).some((p) => p.complete);
  el.append(h(`<ul class="list">
    ${installPrompt && !isInstalled() ? row("📲", "Install on this phone", "Adds it to your home screen", "install") : ""}
    ${row("🗺️", "Offline map pack", any ? "Installed — works in airplane mode" : "Not downloaded yet — tap to download", "offline")}
    ${row("🎨", "Map display", "Style, buildings, markers, labels", "display")}
    ${row("🃏", "Cards & spoilers", "Spoiler level, controller buttons", "cards")}
    ${row("💽", "Storage", "Space used, keep data safe", "storage")}
    ${row("✨", "What's new", `Version ${esc(ver.app)}`, "news")}
    ${row("ℹ️", "About, credits & data sources", "", "about")}
    ${row("🧯", "Reset…", "Separate, confirmed resets", "reset")}
  </ul>
  <p class="muted" style="text-align:center">Kris's Leonida Map · v${esc(ver.app)} · data ${esc(ver.data)}<br>A Kralnu Games app · offline, no accounts, no tracking.</p>`));
  const install = async () => { if (await promptInstall()) rerender(); };
  const pages = { install, offline: offlinePage, display: displayPage, cards: cardsPage, storage: storagePage, news: showWhatsNew, about: aboutPage, reset: resetPage };
  el.querySelectorAll("[data-p]").forEach((b) => (b.onclick = () => pages[b.dataset.p]()));
}

function wire(el, after) {
  el.querySelectorAll(".seg").forEach((sg) => sg.querySelectorAll("button").forEach((b) => (b.onclick = () => {
    const raw = b.dataset.v, v = isNaN(+raw) ? raw : +raw;
    set("settings." + sg.dataset.k, v); after?.(sg.dataset.k, v); rerender();
  })));
  el.querySelectorAll("[data-t]").forEach((c) => (c.onchange = () => { set("settings." + c.dataset.t, c.checked); after?.(c.dataset.t, c.checked); }));
}

// ---------------- display
function displayPage() {
  openPage({ title: "Map display", state: "full", key: "display", render: (el) => {
    const s = settings();
    const types = s.bTypes;
    el.append(h(`<h4>Map style</h4>${seg("style", [["night", "Night"], ["day", "Day"]], s)}
      ${s.style === "day" && !installed("day") ? `<p class="muted">Day style tiles aren't in your offline pack — they load online only until you download the Day pack.</p>` : ""}
      <h4>Buildings</h4>${seg("buildings", [["enterable", "Enterable only"], ["all", "All buildings"], ["off", "Off"]], s)}
      ${tog("enterHighlight", "Enterable highlight (red)", s)}
      <h4>Building types</h4><div class="chips" id="bt">${BTYPES.map(([k, l]) => `<button class="chip ${!types || types.includes(k) ? "on" : ""}" data-b="${k}">${l}</button>`).join("")}</div>
      <p class="muted">Types are guesses from names and nearby pins; most footprints have no name, so keep “Unnamed / other” on unless you want only named places.</p>
      <h4>Found markers</h4>${seg("foundMode", [["hide", "Hide"], ["dim", "Dim"], ["show", "Show"]], s)}
      <h4>Marker size</h4>${seg("markerSize", [[0.7, "70%"], [1, "100%"], [1.4, "140%"], [2, "200%"]], s)}
      <h4>Marker names</h4>${seg("names", [["off", "Off"], ["selected", "Selected only"], ["always", "Always"]], s)}
      ${tog("labels", "District labels", s)}
      ${tog("rails", "Transit lines (railways)", s)}
      ${tog("restore", "Open where I left off", s)}
      ${tog("sameDistrict", "“Next nearby” stays in the same district", s)}
      <h4>Text size</h4>${seg("textScale", [[0.9, "A−"], [1, "A"], [1.15, "A+"], [1.3, "A++"]], s)}`));
    wire(el, (k) => {
      if (k === "style") setStyle(settings().style);
      else if (k === "textScale") document.documentElement.style.setProperty("--fs", `${18 * settings().textScale}px`);
      else apply();
    });
    el.querySelectorAll("[data-b]").forEach((b) => (b.onclick = () => {
      let t = settings().bTypes || BTYPES.map((x) => x[0]);
      t = t.includes(b.dataset.b) ? t.filter((x) => x !== b.dataset.b) : [...t, b.dataset.b];
      set("settings.bTypes", t.length === BTYPES.length ? null : t); apply(); rerender();
    }));
  } });
}

function cardsPage() {
  openPage({ title: "Cards & spoilers", state: "half", key: "cardset", render: (el) => {
    const s = settings();
    el.append(h(`<h4>Spoiler level</h4>${seg("spoiler", [[0, "None"], [1, "Light"], [2, "Story"]], s)}
      <p class="muted">None hides cheat unlock details, mission names and event outcomes until you tap “Reveal”. Story shows everything.</p>
      ${tog("spoilerLight", "Spoiler-light for missables and story warnings (names hidden until tapped)", s)}
      <h4>Controller buttons</h4>${seg("console", [["ps5", "PlayStation 5"], ["xbox", "Xbox Series"]], s)}`));
    wire(el);
  } });
}

// ---------------- offline pack
let prog = {};
function offlinePage() {
  let off = null;
  openPage({ title: "Offline map pack", state: "full", key: "offline", onClose: () => off?.(), render: (el) => {
    off?.(); off = onStore((w) => { if (w === "packs" && topKey() === "offline") rerender(); });
    el.append(h(`<p>Download the map once on Wi-Fi and it works with no signal — markers, buildings, cards and your progress are already stored on the phone. The pack is kept separate from your progress: deleting it never deletes ticks or notes.</p><div id="pk"><p class="muted">Loading…</p></div><div id="st"></div>`));
    paintPacks(el.querySelector("#pk"));
    storageLine(el.querySelector("#st"));
  } });
}
async function paintPacks(box) {
  const idx = await packIndex(); const upd = await updatesAvailable().catch(() => []);
  box.innerHTML = "";
  for (const [id, p] of Object.entries(idx)) {
    const st = S().packs[id], run = isRunning()?.id === id, pr = prog[id];
    const doneFiles = st ? Object.keys(st.files || {}).length : 0;
    const partial = st && !st.complete && doneFiles > 0;
    const status = run ? `Downloading… ${pr ? `${pr.done.toLocaleString()} / ${pr.total.toLocaleString()} files · ${mb(pr.bytes)} of ${mb(pr.totalBytes)}${pr.failed ? ` · ${pr.failed} failed` : ""}` : ""}`
      : st?.complete ? `✅ Installed ${new Date(st.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · version ${esc(st.version)}${upd.includes(id) ? " · <b>update available</b>" : ""}`
      : partial ? `⏸ Paused at ${doneFiles.toLocaleString()} / ${p.count.toLocaleString()} files — tap Resume` : "Not downloaded";
    const pct = run && pr ? Math.round((pr.bytes / pr.totalBytes) * 100) : st?.complete ? 100 : partial ? Math.round((doneFiles / p.count) * 100) : 0;
    const needs = p.requires && !installed(p.requires) && !st?.complete;
    const btns = run ? `<button class="btn" data-a="stop" data-id="${id}">Pause</button>`
      : `${!st?.complete ? `<button class="btn primary" data-a="dl" data-id="${id}" ${needs ? "disabled" : ""}>${partial ? "Resume" : `Download ${mb(p.bytes)}`}</button>` : ""}
         ${upd.includes(id) ? `<button class="btn primary" data-a="dl" data-id="${id}">Update (changed files only)</button>` : ""}
         ${st ? `<button class="btn danger" data-a="rm" data-id="${id}">Delete</button>` : ""}`;
    box.append(h(`<div class="card-box"><b>${esc(p.name)}</b><div class="muted">${esc(p.desc)}</div>
      <div class="muted">Size: <b>${mb(p.bytes)}</b> · ${p.count.toLocaleString()} files${p.requires && !installed(p.requires) ? ` · needs ${esc(idx[p.requires].name)} first` : ""}</div>
      <div class="bar"><i style="width:${pct}%"></i></div><div>${status}</div><div class="btnrow">${btns}</div></div>`));
  }
  box.querySelectorAll("[data-a]").forEach((b) => (b.onclick = async () => {
    const id = b.dataset.id, p = idx[id];
    if (b.dataset.a === "stop") { stop(); toast("Pausing… you can resume later."); return; }
    if (b.dataset.a === "rm") {
      if (!(await confirmBox(`Delete “${p.name}” (${mb(p.bytes)}) from this phone? Your progress, notes and markers are NOT affected. The map will need signal again until you re-download.`, "Delete pack", true))) return;
      await remove(id); toast("Pack deleted. Progress kept."); paintPacks(box); return;
    }
    if (!navigator.onLine) { toast("You're offline — connect to Wi-Fi to download."); return; }
    const conn = navigator.connection;
    if (conn && (conn.type === "cellular" || conn.saveData) && !(await confirmBox(`You seem to be on mobile data. Download ${mb(p.bytes)} anyway?`, "Download"))) return;
    if (!S().packs[id]) requestPersist();
    const t0 = Date.now(); let last = 0;
    const job = download(id, (x) => { prog[id] = x; if (Date.now() - last > 400) { last = Date.now(); if (topKey() === "offline") paintPacks(box); } });
    paintPacks(box);
    try {
      const r = await job;
      toast(r.complete ? `✅ ${p.name} ready offline (${Math.round((Date.now() - t0) / 1000)} s)` : r.stopped ? "Download paused — tap Resume to continue." : `${r.failed} files failed — tap Resume to retry them.`, null, 6000);
    } catch (e) { toast("Download problem: " + e.message); }
    delete prog[id];
    if (topKey() === "offline") { paintPacks(box); storageLine(document.getElementById("st")); }
  }));
}

async function storageLine(box) {
  if (!box) return;
  const s = await storageInfo();
  box.innerHTML = "";
  box.append(h(`<h4>Storage on this phone</h4>
    <div>Used by this app: <b>${mb(s.usage)}</b>${s.quota ? ` of ${mb(s.quota)} available to it` : ""}</div>
    <div>Protected from automatic clean-up: <b>${s.persisted ? "Yes ✅" : s.persisted === false ? "No" : "Unknown"}</b></div>
    ${s.persisted ? "" : `<button class="btn" id="persist">Ask the phone to keep my data</button><p class="muted">Installing the app to your home screen usually makes Chrome grant this automatically.</p>`}
    <div class="warnbox">Clearing this site's data in Chrome (or uninstalling the app) deletes the offline map <b>and</b> your progress. Make a backup in ⭐ Mine → Backup first.</div>`));
  box.querySelector("#persist")?.addEventListener("click", async () => { const ok = await requestPersist(); toast(ok ? "Granted — the phone won't auto-delete it." : "Not granted yet. Install the app to the home screen and try again."); storageLine(box); });
}
function storagePage() {
  openPage({ title: "Storage", state: "half", key: "storage", render: (el) => { const d = document.createElement("div"); el.append(d); storageLine(d); } });
}

// ---------------- what's new / about
export function showWhatsNew() {
  openPage({ title: "✨ What's new", state: "half", key: "news", render: (el) => {
    el.append(h(CHANGES.map((c) => `<h4>Version ${esc(c.v)} — ${esc(c.date)}</h4><ul class="bul">${c.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`).join("") +
      `<p class="muted">Your progress, notes, markers and offline map are kept across updates.</p>
      <button class="btn primary" id="latest" style="width:100%">⟳ Get latest version</button>`));
    el.querySelector("#latest").onclick = async () => {
      toast("Checking for a newer version…");
      const r = await getLatest();
      toast({ current: `You're up to date (v${D.version.app}).`, offline: "You're offline — connect to check for updates.", error: "Couldn't reach the server. Try again later.", updating: "Updating…" }[r]);
    };
  } });
}

function aboutPage() {
  openPage({ title: "About & credits", state: "full", key: "about", render: (el) => {
    const v = D.version || {}, st = D.stats || {}, bs = st.building_status || {};
    const idx = S().packs;
    el.append(h(`<div class="card-box"><b>Kris's Leonida Map</b>
      <div>App version <b>${esc(v.app)}</b> · Data <b>${esc(v.data)}</b></div>
      <div class="muted">Offline pack installed: ${Object.entries(idx).filter(([, p]) => p.complete).map(([k, p]) => `${esc(k)} (${mb(p.bytes)})`).join(", ") || "none"}</div>
      <p>A personal, unofficial companion map. Not affiliated with or endorsed by Rockstar Games or Take-Two Interactive. No Rockstar artwork, logos or fonts are used.</p></div>
      <h4>Credits</h4>
      <p><b>Ideas, design and testing by Kris. Built with Claude, an AI by Anthropic. Produced with Muse, an AI by Meta.</b></p>
      <p>A <b>Kralnu Games</b> app · <a href="https://kralnugames.com/" target="_blank" rel="noopener">kralnugames.com</a> · <a href="mailto:hello@kralnugames.com">hello@kralnugames.com</a></p>
      <a class="btn" style="display:block;text-align:center" href="mailto:hello@kralnugames.com?subject=Leonida%20Map%20feedback">✉️ Send feedback or report a wrong pin / building</a>
      <h4>Map data credits</h4>
      <ul class="bul">
        <li><b>Map data and base map tiles</b> from <a href="https://github.com/fbritoferreira/gta6" target="_blank" rel="noopener">Open GTA 6 Map</a> (fbritoferreira), <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Changed: tiles re-packed, markers re-categorised and merged, building footprints traced from the tiles.</li>
        <li><b>GTA VI Landmarks Data</b> (CC BY 4.0) — <a href="https://map.gtadb.org" target="_blank" rel="noopener">map.gtadb.org</a>. Changed: joined to footprints and used for names and enterable tags.</li>
        <li><b>GTA VI Map Tiles</b> (CC BY 4.0) — <a href="https://map.gtadb.org" target="_blank" rel="noopener">map.gtadb.org</a>. Used only to measure building shade; no GTADB imagery is bundled.</li>
        <li>Flash-card facts were cross-checked against public guides (listed on each card) and rewritten in our own words.</li>
      </ul>
      <h4>Software & fonts</h4>
      <ul class="bul">
        <li><a href="https://maplibre.org" target="_blank" rel="noopener">MapLibre GL JS</a> 5 — BSD-3-Clause</li>
        <li>Open Sans (map label glyphs, via OpenMapTiles fonts) — Apache 2.0 / OFL</li>
        <li>geojson-vt and vt-pbf (used at build time) — ISC / MIT</li>
        <li>Icons are system emoji; no icon set is bundled.</li>
      </ul>
      <h4>What the data covers</h4>
      <ul class="bul">
        <li>${(st.markers || 0).toLocaleString()} markers in ${st.categories} categories (${(st.completion || 0).toLocaleString()} count toward 100%).</li>
        <li>${(st.buildings || 0).toLocaleString()} building footprints: ${(bs.confirmed || 0) + (bs.reported || 0)} enterable (${bs.confirmed} confirmed by 2+ sources, ${bs.reported} reported by one), ${bs.likely} likely, ${bs.closed} closed, ${bs.unknown} unknown.</li>
        <li>This is <b>not</b> every marker or building in the game — it's what community sources have reported so far. Anything from one source is marked Reported; conflicts are marked Disputed.</li>
      </ul>
      <p class="muted">Full details: DATA_SOURCES.md and NOTES.md in the project.</p>`));
  } });
}

// ---------------- resets
function resetPage() {
  openPage({ title: "Reset", state: "half", key: "reset", render: (el) => {
    const sf = getSafety();
    el.append(h(`<p class="muted">Each reset is separate and asks first. A safety copy is saved automatically before any reset, so you can undo the last one. The offline map pack is never touched here.</p>
      <div class="btnrow col">
        <button class="btn" data-r="settings">Reset settings only</button>
        <button class="btn" data-r="cards">Reset flash-card progress</button>
        <button class="btn danger" data-r="progress">Reset found / visited / looted ticks</button>
        <button class="btn danger" data-r="all">Reset everything (progress, notes, markers, lists, settings)</button>
        ${sf ? `<button class="btn" data-r="undo">Undo: restore safety copy (${esc(sf.reason)}, ${new Date(sf.at).toLocaleString("en-GB")})</button>` : ""}
      </div>`));
    const acts = {
      settings: ["Reset all settings to default? Progress is kept.", resetSettings],
      cards: ["Forget which cards you know? Favourites are cleared too.", resetCards],
      progress: ["Clear every found, visited and looted tick, upgrade and missable ticks, and your story position? Notes, markers and lists are kept.", resetProgress],
      all: ["Erase ALL your progress, notes, custom markers, lists, garage and settings? Make a backup first if unsure.", resetEverything],
    };
    el.querySelectorAll("[data-r]").forEach((b) => (b.onclick = async () => {
      const r = b.dataset.r;
      if (r === "undo") { if (await confirmBox("Restore the safety copy? This replaces your current progress with it.", "Restore")) { restoreSafety(); after("Safety copy restored."); } return; }
      const [q, f] = acts[r];
      if (!(await confirmBox(q, "Reset", true))) return;
      if (r === "all") {
        const typed = await modal(`<h3>Are you sure?</h3><p>Type <b>RESET</b> to erase everything.</p><input id="rt" autocomplete="off"><div class="btnrow"><button class="btn" data-x="0">Cancel</button><button class="btn danger" data-x="1">Erase</button></div>`,
          (m, done) => m.querySelectorAll("[data-x]").forEach((x) => (x.onclick = () => done(x.dataset.x === "1" && m.querySelector("#rt").value.trim().toUpperCase() === "RESET"))));
        if (!typed) { toast("Nothing was erased."); return; }
      }
      f(); after("Done. Safety copy saved — you can undo it here.");
    }));
    function after(msg) {
      document.documentElement.style.setProperty("--fs", `${18 * (settings().textScale || 1)}px`);
      setStyle(settings().style); import("./filters.js").then((f) => f.invalidateCounts?.());
      import("./mine.js").then((m) => m.renderCustomMarkers()); toast(msg); rerender();
    }
  } });
}
export { DEFAULT_SETTINGS };
