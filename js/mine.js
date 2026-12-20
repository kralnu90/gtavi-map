// Mine: custom markers, lists & routes, favourites, notes, garage, backup/restore, orphans.
import { D, toLL, fromLL, dist, fmtDist, loadBuildingMeta, districtAt } from "./data.js";
import { S, save, emit, uid, exportBackup, diffBackup, applyBackup, on as onStore } from "./store.js";
import { openPage, esc, h, toast, promptBox, rerender, confirmBox, modal } from "./ui.js";
import { map, flyTo, drawRoute, centreUnits } from "./map.js";
import { openMarker, openBuildingById, markerList } from "./details.js";
import { shareButton, shareCustom, PIN_ICONS } from "./share.js";

export function open() { openPage({ title: "⭐ Mine", state: "half", root: true, key: "mine", render }); }

function render(el) {
  const st = S();
  const favN = Object.keys(st.fav).length, noteN = Object.keys(st.notes).length, orph = orphans();
  const g = Object.values(st.garage).filter((v) => v.owned).length;
  el.append(h(`<ul class="list">
    ${row("📌", "My markers", `${st.custom.length}`, "custom")}
    ${row("📋", "Lists & routes", `${st.lists.length}`, "lists")}
    ${row("★", "Favourites", `${favN}`, "fav")}
    ${row("📝", "Notes", `${noteN}`, "notes")}
    ${row("🚗", "Garage", `${g} owned`, "garage")}
    ${row("💾", "Backup & restore", "", "backup")}
    ${orph.length ? row("🗃", "Orphaned items", `${orph.length}`, "orphans") : ""}
  </ul>`));
  const pages = { custom: customPage, lists: listsPage, fav: favPage, notes: notesPage, garage: garagePage, backup: backupPage, orphans: orphanPage };
  el.querySelectorAll("[data-p]").forEach((b) => (b.onclick = () => pages[b.dataset.p]()));
}
const row = (ico, t, end, p) => `<li><button class="li-btn" data-p="${p}"><span class="ico">${ico}</span><span class="main"><b>${t}</b></span><span class="end">${end} ›</span></button></li>`;

// ---------------- custom markers (HTML, draggable)
const htmlMarkers = new Map();
export function renderCustomMarkers() {
  for (const m of htmlMarkers.values()) m.remove();
  htmlMarkers.clear();
  for (const c of S().custom) {
    const el = document.createElement("div");
    const size = 44 * (c.size || 1);
    el.className = "cm"; el.style.background = c.colour || "#ffb703"; el.style.width = el.style.height = size + "px"; el.style.fontSize = size * 0.5 + "px";
    el.textContent = c.icon || "📌"; el.title = c.name;
    const mk = new maplibregl.Marker({ element: el, draggable: true }).setLngLat(toLL(c.x, c.y)).addTo(map);
    mk.on("dragend", () => { const ll = mk.getLngLat(); [c.x, c.y] = fromLL(ll.lng, ll.lat); save(); toast(`Moved “${c.name}”`); });
    el.addEventListener("click", (e) => { e.stopPropagation(); editCustom(c); });
    htmlMarkers.set(c.id, mk);
  }
}
onStore((w) => { if ((w === "custom" || w === "*") && map) renderCustomMarkers(); });

export async function addCustomAt(x, y) {
  const name = await promptBox("Name for this marker", "My spot"); if (name == null) return;
  const c = { id: "c-" + uid(), name: name || "My spot", note: "", icon: "📌", colour: "#ffb703", size: 1, x, y };
  S().custom.push(c); save(); emit("custom"); toast("Marker added — drag it to fine-tune");
}
const ICONS = PIN_ICONS.slice(0, 12);
const COLOURS = ["#ffb703", "#ff5a5f", "#5b8cff", "#3ccf7a", "#c77dff", "#ffffff"];
function editCustom(c) {
  openPage({ title: `${c.icon} ${c.name}`, state: "half", key: "c:" + c.id, render: (el) => {
    el.append(h(`<div class="stack">
      ${c.shared ? `<p class="muted">🔗 Saved from a shared link.</p>` : ""}
      <div class="row grow">${shareButton("cShare")}</div>
      <label>Name<input type="text" id="cn" value="${esc(c.name)}"></label>
      <label>Note<textarea id="cnote">${esc(c.note || "")}</textarea></label>
      <div><b>Icon</b><div class="chips">${ICONS.map((i) => `<button class="chip ${c.icon === i ? "on" : ""}" data-i="${i}">${i}</button>`).join("")}</div></div>
      <div><b>Colour</b><div class="chips">${COLOURS.map((k) => `<button class="chip ${c.colour === k ? "on" : ""}" data-c="${k}" style="background:${k};width:48px"></button>`).join("")}</div></div>
      <div><b>Size</b><input type="range" id="cs" min="0.7" max="2" step="0.1" value="${c.size || 1}"></div>
      <p class="muted">${esc(districtAt(c.x, c.y) || "")} · Drag the marker on the map to move it.</p>
      <div class="row grow"><button class="btn primary" id="cSave">Save</button><button class="btn" id="cFly">Show on map</button></div>
      <div class="row grow"><button class="btn" id="cList">➕ Add to list</button><button class="btn danger" id="cDel">Delete marker</button></div></div>`));
    el.querySelectorAll("[data-i]").forEach((b) => (b.onclick = () => { c.icon = b.dataset.i; el.querySelectorAll("[data-i]").forEach((x) => x.classList.toggle("on", x === b)); }));
    el.querySelectorAll("[data-c]").forEach((b) => (b.onclick = () => { c.colour = b.dataset.c; el.querySelectorAll("[data-c]").forEach((x) => x.classList.toggle("on", x === b)); }));
    el.querySelector("#cSave").onclick = () => { c.name = el.querySelector("#cn").value || c.name; c.note = el.querySelector("#cnote").value; c.size = +el.querySelector("#cs").value; save(); emit("custom"); toast("Saved"); };
    el.querySelector("#cFly").onclick = () => flyTo(c.x, c.y, 8);
    el.querySelector("#cShare").onclick = () => shareCustom(c);
    el.querySelector("#cList").onclick = () => import("./details.js").then((d) => d.addToList(c.id));
    el.querySelector("#cDel").onclick = async () => { if (await confirmBox(`Delete “${c.name}”?`, "Delete", true)) { S().custom = S().custom.filter((x) => x !== c); save(); emit("custom"); history.back(); } };
  } });
}
function customPage() {
  openPage({ title: "📌 My markers", state: "full", render: (el) => {
    el.append(h(`<p class="muted">Long-press the map (or tap below) to add one. Drag markers on the map to move them.</p>
      <button class="btn primary" id="addC" style="width:100%">➕ Add at map centre</button>`));
    el.querySelector("#addC").onclick = () => { const [x, y] = centreUnits(); addCustomAt(x, y); };
    const ul = document.createElement("ul"); ul.className = "list";
    for (const c of S().custom) {
      const li = document.createElement("li");
      li.innerHTML = `<button class="li-btn"><span class="ico">${esc(c.icon)}</span><span class="main"><b>${esc(c.name)}</b><span class="muted">${esc(c.note || "")}</span></span></button>`;
      li.firstChild.onclick = () => { flyTo(c.x, c.y, 8); editCustom(c); };
      ul.append(li);
    }
    el.append(ul);
  } });
}

// ---------------- lists & routes
function resolve(id) {
  const m = D.byId.get(id); if (m) return { id, name: m.n, icon: D.kinds[m.k]?.icon, x: m.x, y: m.y, open: () => openMarker(m) };
  const c = S().custom.find((x) => x.id === id); if (c) return { id, name: c.name, icon: c.icon, x: c.x, y: c.y, open: () => { flyTo(c.x, c.y, 8); editCustom(c); } };
  const b = D.bmeta?.[id]; if (b) return { id, name: b.name || "Building", icon: "🏠", x: b.x, y: b.y, open: () => openBuildingById(id) };
  return null;
}
function listsPage() {
  openPage({ title: "📋 Lists & routes", state: "full", render: (el) => {
    const st = S();
    el.append(h(`<div class="row grow"><button class="btn primary" id="nl">➕ New list</button><button class="btn" id="nr">🧭 New route</button></div>`));
    el.querySelector("#nl").onclick = async () => { const n = await promptBox("List name", "Tonight's loot run"); if (n) { st.lists.push({ id: uid(), name: n, items: [] }); save(); rerender(); } };
    el.querySelector("#nr").onclick = async () => { const n = await promptBox("Route name", "Route"); if (n) { st.lists.push({ id: uid(), name: n, items: [], route: true }); save(); rerender(); } };
    for (const l of st.lists) {
      const done = l.items.filter((i) => i.done || st.found[i.id]).length;
      const card = h(`<button class="card" style="width:100%;text-align:left;margin-top:10px"><div class="row"><b style="flex:1">${l.route ? "🧭" : "📋"} ${esc(l.name)}</b><span>${done}/${l.items.length}</span></div>
        <div class="bar" style="margin-top:8px"><i style="width:${l.items.length ? (100 * done) / l.items.length : 0}%"></i></div></button>`).firstChild;
      card.onclick = () => listPage(l);
      el.append(card);
    }
    if (!st.lists.length) el.append(h(`<p class="muted">No lists yet. Use “Add to list” on any marker or building.</p>`));
  } });
}
function listPage(l) {
  openPage({ title: (l.route ? "🧭 " : "📋 ") + l.name, state: "full", onClose: () => drawRoute(null), render: (el) => {
    const st = S(); const items = l.items.map((i) => ({ ...i, r: resolve(i.id) }));
    let total = 0; const pts = items.filter((i) => i.r).map((i) => i.r);
    for (let k = 1; k < pts.length; k++) total += dist([pts[k - 1].x, pts[k - 1].y], [pts[k].x, pts[k].y]);
    if (l.route) drawRoute(pts); else drawRoute(null);
    el.append(h(`${l.route ? `<div class="flagbox">Total ${fmtDist(total)} <b>straight-line</b> between stops in this order. Not a road route — no licensed road graph is bundled.</div>` : ""}
      <div class="row grow"><button class="btn" id="ren">Rename</button>${l.route ? `<button class="btn" id="fit">Show route</button>` : `<button class="btn" id="toRoute">Use as route</button>`}<button class="btn danger" id="del">Delete</button></div>`));
    const ul = document.createElement("ul"); ul.className = "list";
    items.forEach((it, idx) => {
      const li = document.createElement("li");
      const done = it.done || st.found[it.id];
      li.innerHTML = `<div class="row" style="min-height:60px"><input type="checkbox" ${done ? "checked" : ""} style="width:28px;height:28px">
        <button class="li-btn" style="flex:1"><span class="ico">${it.r ? esc(it.r.icon || "📍") : "❔"}</span><span class="main"><b>${esc(it.r ? it.r.name : "Missing item " + it.id)}</b></span></button>
        <button class="icon-btn" data-up>↑</button><button class="icon-btn" data-dn>↓</button><button class="icon-btn" data-x>✕</button></div>`;
      li.querySelector("input").onchange = (e) => { l.items[idx].done = e.target.checked; save(); };
      li.querySelector(".li-btn").onclick = () => it.r?.open();
      li.querySelector("[data-up]").onclick = () => { if (idx) { [l.items[idx - 1], l.items[idx]] = [l.items[idx], l.items[idx - 1]]; save(); rerender(); } };
      li.querySelector("[data-dn]").onclick = () => { if (idx < l.items.length - 1) { [l.items[idx + 1], l.items[idx]] = [l.items[idx], l.items[idx + 1]]; save(); rerender(); } };
      li.querySelector("[data-x]").onclick = () => { l.items.splice(idx, 1); save(); rerender(); };
      ul.append(li);
    });
    el.append(ul);
    el.querySelector("#ren").onclick = async () => { const n = await promptBox("Rename", l.name); if (n) { l.name = n; save(); rerender(); } };
    el.querySelector("#del").onclick = async () => { if (await confirmBox(`Delete “${l.name}”? Items themselves are not affected.`, "Delete", true)) { st.lists = st.lists.filter((x) => x !== l); save(); history.back(); } };
    el.querySelector("#toRoute")?.addEventListener("click", () => { l.route = true; save(); rerender(); });
    el.querySelector("#fit")?.addEventListener("click", () => { if (pts.length) { const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
      import("./map.js").then((m) => m.fitUnits(Math.min(...xs) - 3, Math.min(...ys) - 3, Math.max(...xs) + 3, Math.max(...ys) + 3)); } });
  } });
}

// ---------------- favourites / notes
function favPage() {
  openPage({ title: "★ Favourites", state: "full", render: (el) => {
    const ids = Object.keys(S().fav);
    el.append(markerList(ids.map((i) => D.byId.get(i)).filter(Boolean)));
  } });
}
async function notesPage() {
  await loadBuildingMeta();
  openPage({ title: "📝 Notes", state: "full", render: (el) => {
    const ul = document.createElement("ul"); ul.className = "list";
    for (const [id, text] of Object.entries(S().notes)) {
      const r = resolve(id);
      const li = document.createElement("li");
      li.innerHTML = `<button class="li-btn"><span class="ico">${r ? esc(r.icon || "📍") : "🗃"}</span><span class="main"><b>${esc(r ? r.name : id)}</b><span class="muted">${esc(text)}</span></span></button>`;
      li.firstChild.onclick = () => r?.open(); ul.append(li);
    }
    if (!ul.children.length) ul.innerHTML = `<li class="muted" style="padding:12px 0">No notes yet.</li>`;
    el.append(ul);
  } });
}

// ---------------- garage (standout vehicles from Open GTA 6 Map)
function garagePage() {
  let q = "", filter = "all";
  openPage({ title: "🚗 Garage", state: "full", key: "garage", render: (el) => {
    const st = S();
    el.append(h(`<p class="muted">Vehicles are Open GTA 6 Map's “Standout vehicles” pins (${D.kinds.vehicle?.total || 0}). Many are one-off spawns; locations and wording are community reports. No performance stats — none are in open data.</p>
      <input type="search" id="gq" placeholder="Search vehicles…" value="${esc(q)}">
      <div class="chips">${["all", "owned", "wanted", "found", "todo"].map((f) => `<button class="chip ${filter === f ? "on" : ""}" data-f="${f}">${{ all: "All", owned: "Owned", wanted: "Wanted", found: "Found", todo: "Not found" }[f]}</button>`).join("")}</div><div id="gl"></div>`));
    const draw = () => {
      const box = el.querySelector("#gl"); box.innerHTML = "";
      const nq = q.toLowerCase();
      let items = D.markers.filter((m) => m.k === "vehicle" && (!nq || (m.n + " " + m.d).toLowerCase().includes(nq)));
      items = items.filter((m) => { const g = st.garage[m.id] || {}; return filter === "all" || (filter === "todo" ? !st.found[m.id] : filter === "found" ? st.found[m.id] : g[filter]); });
      const ul = document.createElement("ul"); ul.className = "list";
      for (const m of items.slice(0, 300)) {
        const g = st.garage[m.id] || {};
        const li = document.createElement("li");
        li.innerHTML = `<div class="row" style="padding:6px 0"><button class="li-btn" style="flex:1;min-width:0"><span class="ico">🚗</span><span class="main"><b>${esc(m.n)}</b><span class="muted">${esc(m.dist || m.a || "")}${g.note ? " · 📝 " + esc(g.note) : ""}</span></span></button>
          <button class="chip ${g.owned ? "on" : ""}" data-k="owned">Owned</button><button class="chip ${g.wanted ? "on" : ""}" data-k="wanted">Want</button><button class="chip" data-k="note">📝</button></div>`;
        li.querySelector(".li-btn").onclick = () => openMarker(m);
        li.querySelectorAll("[data-k]").forEach((b) => (b.onclick = async () => {
          const gg = (st.garage[m.id] ??= {});
          if (b.dataset.k === "note") { const v = await promptBox("Note for " + m.n, gg.note || "", true); if (v != null) gg.note = v; }
          else gg[b.dataset.k] = !gg[b.dataset.k];
          save(); draw();
        }));
        ul.append(li);
      }
      if (items.length > 300) ul.append(h(`<li class="muted" style="padding:10px 0">${items.length - 300} more — narrow the search.</li>`));
      box.append(ul);
    };
    el.querySelector("#gq").oninput = (e) => { q = e.target.value; draw(); };
    el.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { filter = b.dataset.f; rerender(); }));
    draw();
  } });
}

// ---------------- backup / restore
function backupPage() {
  openPage({ title: "💾 Backup & restore", state: "half", render: (el) => {
    el.append(h(`<p>One file with your progress, notes, markers, lists, garage, card progress, presets and settings. The offline map pack is <b>not</b> in it (re-download that separately).</p>
      <div class="stack"><button class="btn primary" id="exp" style="width:100%">⬇ Export backup file</button>
      <button class="btn" id="imp" style="width:100%">⬆ Restore from file…</button>
      <button class="btn" id="safety" style="width:100%">↩ Restore the automatic safety copy</button></div>
      <p class="muted">A safety copy is kept automatically before every restore, reset or “mark all”.</p>`));
    el.querySelector("#exp").onclick = () => {
      const blob = new Blob([JSON.stringify(exportBackup(D.version.app), null, 1)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
      a.download = `leonida-map-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast("Backup saved to Downloads");
    };
    el.querySelector("#imp").onclick = () => {
      const fi = document.getElementById("fileIn"); fi.value = "";
      fi.onchange = async () => {
        try {
          const b = JSON.parse(await fi.files[0].text());
          if (b.kind !== "kris-leonida-map-backup") throw new Error("That isn't a backup from this app");
          const rows = diffBackup(b);
          const choice = await modal(`<h3>Restore preview</h3><p class="muted">Backup from ${esc(new Date(b.exported).toLocaleString("en-GB"))} (app ${esc(b.app)})</p>
            <table style="width:100%">${rows.map(([k, now, then]) => `<tr><td>${k}</td><td>now ${now}</td><td>→ file ${then}</td></tr>`).join("")}</table>
            <p><b>Merge</b> keeps everything you have and adds what's in the file. <b>Replace</b> makes it exactly the file.</p>
            <div class="row grow"><button class="btn" data-v="">Cancel</button><button class="btn" data-v="merge">Merge</button><button class="btn danger" data-v="replace">Replace</button></div>`,
            (box, done) => box.querySelectorAll("button").forEach((x) => (x.onclick = () => done(x.dataset.v))));
          if (!choice) return;
          applyBackup(b, choice); toast(`Restored (${choice}). Safety copy kept.`);
        } catch (e) { toast("Restore failed: " + e.message); }
      };
      fi.click();
    };
    el.querySelector("#safety").onclick = async () => {
      const { getSafety, restoreSafety } = await import("./store.js");
      const s = getSafety(); if (!s) { toast("No safety copy yet"); return; }
      if (await confirmBox(`Go back to the safety copy made ${new Date(s.at).toLocaleString()} (${s.reason})?`, "Restore")) { restoreSafety(); toast("Safety copy restored"); }
    };
  } });
}

// ---------------- orphans: progress/notes for ids no longer in the data
function orphans() {
  const st = S(), out = [];
  const known = (id) => D.byId.has(id) || st.custom.some((c) => c.id === id) || (D.bmeta ? !!D.bmeta[id] : id.startsWith("b"));
  for (const b of ["found", "fav", "notes", "garage"]) for (const id of Object.keys(st[b])) if (!known(id)) out.push([b, id]);
  return out;
}
function orphanPage() {
  openPage({ title: "🗃 Orphaned items", state: "half", render: (el) => {
    el.append(h(`<p class="muted">These ticks/notes point to markers that aren't in the current data (removed or renamed upstream). They're kept, not deleted.</p>`));
    const ul = document.createElement("ul"); ul.className = "list";
    for (const [b, id] of orphans()) ul.append(h(`<li style="padding:10px 0"><b>${esc(id)}</b> <span class="muted">${b}${b === "notes" ? ": " + esc(S().notes[id]) : ""}</span></li>`));
    el.append(ul);
  } });
}
