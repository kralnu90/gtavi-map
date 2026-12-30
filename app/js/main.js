import { D, loadCore, loadBuildingMeta, norm, wordScore, toLL, fromLL, dist } from "./data.js";
import { S, settings, set, save, on as onStore } from "./store.js";
import { initMap, map, refreshAll, refreshMarkers, refreshBuildings, refreshDisplay, refreshBuildingTicks, flyTo, fitUnits, setRasterMax, centreUnits } from "./map.js";
import { openPage, closeAll, esc, h, toast, onSheet, isOpen, topKey, rerender } from "./ui.js";
import { enabled, invalidateCounts } from "./filters.js";
import { openMarker, openBuilding, nearestGoodies } from "./details.js";
import { shareButton, shareSpot, receiveFromHash } from "./share.js";

const tabs = document.querySelectorAll("#tabs button");
let missNudge = null;
function setTab(name) { tabs.forEach((b) => b.classList.toggle("on", b.dataset.tab === name)); }

async function boot() {
  document.documentElement.style.setProperty("--fs", `${18 * (settings().textScale || 1)}px`);
  await loadCore();
  const { packsReady, initOffline } = await import("./offline.js");
  setRasterMax((await packsReady()).rasterMax);
  initMap(() => {
    refreshAll(enabled());
    loadBuildingMeta().then(refreshBuildingTicks);
    import("./upgrades.js").then(async (u) => { await u.loadUpgrades(); u.initMapHooks(); refreshMarkers(enabled()); missNudge = u.bootNudge; })
      .catch((e) => console.error("upgrades", e));
    if (S().custom.length) import("./mine.js").then((m) => m.renderCustomMarkers());
    receiveFromHash().then((shared) => {
      if (shared) return; // a shared pin takes the screen; What's New waits for the next visit
      const sel = settings().restore && S().view?.sel;
      if (sel && D.byId.has(sel)) openMarker(D.byId.get(sel), { fly: false, state: "peek" });
      whatsNew().then((shown) => { if (!shown) setTimeout(() => missNudge?.(), 1500); });
    }).catch((e) => console.error("share link", e));
  });
  window.addEventListener("hashchange", () => { if (map?.loaded()) receiveFromHash(); });
  wireMap();
  initOffline();
  onStore((what) => {
    if (["found", "*", "filters", "upg", "story", "settings.missOnly"].includes(what)) { invalidateCounts(); refreshMarkers(enabled()); }
    if (what === "*") { refreshAll(enabled()); import("./mine.js").then((m) => m.renderCustomMarkers()); }
  });
}

function wireMap() {
  document.getElementById("zin").onclick = () => map.zoomIn();
  document.getElementById("zout").onclick = () => map.zoomOut();
  document.getElementById("north").onclick = () => { map.easeTo({ bearing: 0 }); fitUnits(250, 270, 650, 760); };
  document.getElementById("jump").onclick = districtJump;
  document.getElementById("legendBtn").onclick = legend;
  document.getElementById("layersBtn").onclick = quickLayers;
  document.getElementById("searchBtn").onclick = search;
  tabs.forEach((b) => (b.onclick = () => openTab(b.dataset.tab)));
  onSheet((top) => { if (!top) setTab("map"); });

  map.on("moveend", () => {
    if (!settings().restore) return;
    const c = map.getCenter(); S().view = { ...(S().view || {}), c: fromLL(c.lng, c.lat), z: map.getZoom() }; save();
  });
  map.on("click", (e) => {
    const pad = 14, box = [[e.point.x - pad, e.point.y - pad], [e.point.x + pad, e.point.y + pad]];
    const pins = map.queryRenderedFeatures(box, { layers: ["pins", "reveal"] });
    if (pins.length) {
      // nearest pin to the tap
      pins.sort((a, b) => { const pa = map.project(a.geometry.coordinates), pb = map.project(b.geometry.coordinates);
        return Math.hypot(pa.x - e.point.x, pa.y - e.point.y) - Math.hypot(pb.x - e.point.x, pb.y - e.point.y); });
      const m = D.byId.get(pins[0].properties.id); if (m) { openMarker(m, { fly: false }); return; }
    }
    const cl = map.queryRenderedFeatures(box, { layers: ["clusters"] });
    if (cl.length) { map.easeTo({ center: cl[0].geometry.coordinates, zoom: map.getZoom() + 2 }); return; }
    const b = map.queryRenderedFeatures(e.point, { layers: ["bld-fill", "bld-unknown"] });
    if (b.length) { openBuilding(b[0]); return; }
    if (isOpen() && (topKey()?.startsWith("m:") || topKey()?.startsWith("b:"))) closeAll();
  });
  // long-press: add custom marker / nearest goodies here
  let lp = null;
  map.on("touchstart", (e) => { if (e.originalEvent.touches.length !== 1) return; const p = e.lngLat; lp = setTimeout(() => longPress(p), 600); });
  for (const ev of ["touchend", "touchmove", "dragstart", "zoomstart"]) map.on(ev, () => clearTimeout(lp));
  map.on("contextmenu", (e) => longPress(e.lngLat));
  window.addEventListener("online", () => offlineBadge());
  window.addEventListener("offline", () => offlineBadge());
  offlineBadge();
}
function offlineBadge() { document.getElementById("offlineBadge").hidden = navigator.onLine; }

function longPress(ll) {
  const [x, y] = fromLL(ll.lng, ll.lat);
  openPage({ title: "This spot", state: "peek", render: (el) => {
    el.append(h(`<div class="row grow"><button class="btn primary" id="lpAdd">📌 Add my marker here</button><button class="btn" id="lpNear">💎 Nearest goodies</button></div>
      <div class="row grow" style="margin-top:10px">${shareButton("lpShare")}</div>`));
    el.querySelector("#lpShare").onclick = () => shareSpot(x, y);
    el.querySelector("#lpAdd").onclick = () => import("./mine.js").then((m) => m.addCustomAt(x, y));
    el.querySelector("#lpNear").onclick = () => nearestGoodies(x, y);
  } });
}

export async function openTab(name) {
  setTab(name);
  if (name === "map") { closeAll(); return; }
  const mod = await import(`./${{ goodies: "goodies", cards: "cards", complete: "complete", mine: "mine", settings: "settings" }[name]}.js`);
  mod.open();
}

// ---------- search (markers, categories, districts, named buildings)
function search() {
  let q = "";
  openPage({ title: "Search", state: "full", key: "search", render: (el) => {
    el.append(h(`<input type="search" id="q" placeholder="Name, category, district… (typos OK)" autocomplete="off" value="${esc(q)}"><div id="res" style="margin-top:8px"></div>`));
    const input = el.querySelector("#q"), res = el.querySelector("#res");
    const run = () => {
      q = input.value; const nq = norm(q); res.innerHTML = "";
      if (nq.length < 2) { res.append(h(`<p class="muted">Try “flamingo”, “vice beach”, “safe”, “ammu”, “jason's house”.</p>`)); return; }
      const out = [];
      for (const d of D.districts) { const s = wordScore(nq, norm(d.name)); if (s) out.push([s + 2, "d", d]); }
      for (const k of Object.values(D.kinds)) { const s = wordScore(nq, norm(k.name + " " + k.key)); if (s) out.push([s + 1.5, "k", k]); }
      for (const m of D.markers) { const s = wordScore(nq, norm(m.n + " " + m.t + " " + (m.dist || ""))); if (s) out.push([s, "m", m]); }
      if (D.bmeta) for (const [id, b] of Object.entries(D.bmeta)) if (b.name) { const s = wordScore(nq, norm(b.name)); if (s) out.push([s - 0.2, "b", { id, ...b }]); }
      out.sort((a, b) => b[0] - a[0]);
      const ul = document.createElement("ul"); ul.className = "list";
      for (const [, t, o] of out.slice(0, 80)) {
        const li = document.createElement("li");
        const [ico, title, sub] = t === "d" ? ["📍", o.name, "District — fly there"] : t === "k" ? [o.icon, o.name, `Category · ${o.count} markers — show only this`]
          : t === "b" ? ["🏠", o.name, `Building · ${o.status}`] : [D.kinds[o.k]?.icon, o.n, `${D.kinds[o.k]?.name || o.k} · ${o.dist || o.a || ""}`];
        li.innerHTML = `<button class="li-btn"><span class="ico">${ico || "📍"}</span><span class="main"><b>${esc(title)}</b><span class="muted">${esc(sub)}</span></span></button>`;
        li.firstChild.onclick = () => {
          if (t === "d") { flyDistrict(o); closeAll(); }
          else if (t === "k") import("./filters.js").then((f) => { f.only(o.key); toast(`Showing only ${o.name}`); closeAll(); });
          else if (t === "b") import("./details.js").then((d) => d.openBuildingById(o.id));
          else openMarker(o);
        };
        ul.append(li);
      }
      if (!out.length) ul.innerHTML = `<li class="muted" style="padding:12px 0">No matches.</li>`;
      res.append(ul);
    };
    input.oninput = run; run(); setTimeout(() => input.focus(), 120);
  } });
}

function flyDistrict(d) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const r of d.rings) for (const [x, y] of r) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  fitUnits(x0, y0, x1, y1);
}
function districtJump() {
  const regions = [...D.districts].sort((a, b) => a.name.localeCompare(b.name));
  openPage({ title: "Jump to district", state: "half", key: "jump", render: (el) => {
    el.append(h(`<p class="muted">${regions.length} districts in Open GTA 6 Map's outlines (approximate — there is no official boundary data).</p>`));
    const ul = document.createElement("ul"); ul.className = "list";
    for (const d of regions) {
      const li = document.createElement("li"); li.innerHTML = `<button class="li-btn"><span class="ico">📍</span><span class="main"><b>${esc(d.name)}</b></span></button>`;
      li.firstChild.onclick = () => { flyDistrict(d); closeAll(); }; ul.append(li);
    }
    el.append(ul);
  } });
}

function legend() {
  openPage({ title: "Legend", state: "half", key: "legend", render: (el) => {
    const c = D.stats.building_status;
    el.append(h(`
    <div class="legend-item"><span class="swatch sw-conf"></span><div><b>Enterable — confirmed</b> (${c.confirmed}) — two or more independent sources agree. <b>Dark red</b>, thick solid outline, ★ symbol up close.</div></div>
    <div class="legend-item"><span class="swatch sw-rep"></span><div><b>Enterable — reported</b> (${c.reported}) — one source only (usually the map-shade reading). <b>Light red</b>, thin outline, ⇥ symbol up close.</div></div>
    <div class="legend-item"><span class="swatch sw-likely"></span><div><b>Possibly enterable</b> (${c.likely}) — only a shop/service pin sits inside. Grey with a dashed outline.</div></div>
    <div class="legend-item"><span class="swatch sw-blue"></span><div><b>Closed</b> (${c.closed}) — reported as scenery only. Blue, thin outline.</div></div>
    <div class="legend-item"><span class="swatch sw-unk"></span><div><b>Unknown</b> (${c.unknown}) — no data. Grey hatching, “?” up close. Unknown never means closed.</div></div>
    <div class="legend-item"><span class="swatch" style="background:#1d7a46;border-radius:50%;width:30px;color:#fff;text-align:center">✓</span><div>Visited or looted by you (building fades a little, keeps its colour).</div></div>
    <div class="flagbox"><b>How the game shows it:</b> on the in-game pause map, guides report that darker blue-grey footprints usually have an interior and pale ones are scenery. This app recolours known access <b>red</b> so it pops. “Enterable” can mean just a garage, lobby, corridor or one shop floor, and some only open during a mission.</div>
    <p class="muted">Most closed/enterable readings are automated readings of that map shading from community map captures (GTADB) — reported, not tested in-game. Tap any building to see exactly why it has its colour.</p>
    <h4>Markers</h4><p class="muted">Rings with emoji are markers; faded = found (Settings → Found markers). Numbered gold circles are clusters — tap to zoom in.</p>
    <h4>Missables</h4>
    <div class="legend-item"><span class="lg-ring red"></span><div><b>🔴 Missable forever</b> — a pulsing red ring (steady if your phone asks for less motion) with the word <b>MISSABLE</b>. Once its window closes it's gone for this playthrough.</div></div>
    <div class="legend-item"><span class="lg-ring orange"></span><div><b>🟠 Missable for now</b> — a dashed orange ring marked <b>FOR NOW</b>. It has a window (“Until …” or “From …”), but it comes back or has another copy later.</div></div>
    <div class="legend-item"><span class="lg-ring none"></span><div><b>🟢 Always available</b> — no ring and no badge.</div></div>
    <p class="muted">Rings show once you zoom in past the clusters, and disappear when you tick the item done. Windows follow your story position (Cards → Where am I in the story?).</p>
    <label class="toggle">Show missables only <input type="checkbox" id="lgMiss" ${settings().missOnly ? "checked" : ""}></label>`));
    el.querySelector("#lgMiss").onchange = (e) => import("./upgrades.js").then((u) => u.toggleMissOnly(e.target.checked));
  } });
}

function quickLayers() {
  openPage({ title: "Quick layers", state: "half", key: "layers", render: (el) => {
    const s = settings();
    const seg = (key, opts) => `<div class="seg" data-k="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${s[key] === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
    el.append(h(`<h4>Buildings</h4>${seg("buildings", [["enterable", "Enterable only"], ["all", "All buildings"], ["off", "Buildings off"]])}
      <h4>Found markers</h4>${seg("foundMode", [["hide", "Hide"], ["dim", "Dim"], ["show", "Show"]])}
      <h4>Marker names</h4>${seg("names", [["off", "Off"], ["selected", "Selected only"], ["always", "Always"]])}
      <label class="toggle">District labels <input type="checkbox" data-t="labels" ${s.labels ? "checked" : ""}></label>
      <label class="toggle">Enterable highlight (red) <input type="checkbox" data-t="enterHighlight" ${s.enterHighlight ? "checked" : ""}></label>
      <label class="toggle">Transit lines (railways) <input type="checkbox" data-t="rails" ${s.rails ? "checked" : ""}></label>
      <label class="toggle">⚠️ Missables only <input type="checkbox" id="qlMiss" ${s.missOnly ? "checked" : ""}></label>
      <p class="muted">More in Settings. Transit stations are a marker category under Goodies → Transport.</p>`));
    el.querySelectorAll(".seg").forEach((sg) => sg.querySelectorAll("button").forEach((b) => (b.onclick = () => { set("settings." + sg.dataset.k, b.dataset.v); applySettings(); rerender(); })));
    el.querySelectorAll("[data-t]").forEach((c) => (c.onchange = () => { set("settings." + c.dataset.t, c.checked); applySettings(); }));
    el.querySelector("#qlMiss").onchange = (e) => import("./upgrades.js").then((u) => u.toggleMissOnly(e.target.checked));
  } });
}
export function applySettings() { refreshAll(enabled()); }

async function whatsNew() {
  const v = D.version.app;
  if (S().seenVersion === v) return false;
  S().seenVersion = v; save();
  const { showWhatsNew } = await import("./settings.js");
  showWhatsNew(); return true;
}

// service worker
let wantReload = false;
// Install button (shown in Settings only when Chrome offers it and the app isn't installed yet)
export let installPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; });
window.addEventListener("appinstalled", () => { installPrompt = null; toast("Installed — open it from your home screen."); });
export const isInstalled = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
export async function promptInstall() {
  if (!installPrompt) return false;
  installPrompt.prompt(); const r = await installPrompt.userChoice; installPrompt = null; return r.outcome === "accepted";
}
/** "Get latest version": check the server, apply a waiting update, or force a fresh copy. Progress and map packs are kept. */
export async function getLatest() {
  if (!navigator.onLine) return "offline";
  const reg = await navigator.serviceWorker?.getRegistration();
  try { await reg?.update(); } catch {}
  await new Promise((r) => setTimeout(r, 1500));
  if (reg?.waiting) { wantReload = true; reg.waiting.postMessage("skipWaiting"); return "updating"; }
  let server = null;
  try { server = (await (await fetch("data/version.json", { cache: "no-store" })).json()).app; } catch { return "error"; }
  if (server && server !== D.version.app) {
    for (const k of await caches.keys()) if (k.startsWith("shell-")) await caches.delete(k); // never the map packs
    location.reload(); return "updating";
  }
  return "current";
}
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").then((reg) => {
    reg.addEventListener("updatefound", () => {
      const nw = reg.installing;
      nw?.addEventListener("statechange", () => {
        if (nw.state === "installed" && navigator.serviceWorker.controller)
          toast("A new version is ready. Your progress is kept.", { label: "Update", run: () => { wantReload = true; nw.postMessage("skipWaiting"); } });
      });
    });
  });
  // Reload only when Kris tapped "Update" — never on the first install (that would interrupt a pack download).
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (wantReload) { wantReload = false; location.reload(); } });
}

boot().catch((e) => { console.error(e); document.body.append(h(`<div class="warnbox" style="position:fixed;top:80px;left:10px;right:10px;z-index:99">Couldn't start: ${esc(e.message)}</div>`)); });
