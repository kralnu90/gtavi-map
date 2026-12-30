// Marker and building detail pages, Next nearby, Nearest goodies.
import { D, dist, fmtDist, toGame, districtAt, loadBuildingMeta, loadDeck } from "./data.js";
import { S, toggleFlag, set, save, emit, uid } from "./store.js";
import { openPage, esc, h, toast, promptBox, modal, rerender } from "./ui.js";
import { flyTo, select, highlight, map, centreUnits } from "./map.js";
import { enabled } from "./filters.js";
import { shareButton, shareMarker, shareBuilding } from "./share.js";

const CONF = { community: "Community-reported (Open GTA 6 Map)", unrated: "Not rated by source" };
const SRCNAME = { "og6-loc": "Open GTA 6 Map — locations.json", "og6-place": "Open GTA 6 Map — places.json (from GTADB landmarks)" };

export function kindName(k) { return D.kinds[k]?.name || k; }
export function markerLabel(m) { return `${D.kinds[m.k]?.icon || "📍"} ${m.n}`; }

let eventCardIndex = null;
async function relatedCard(m) {
  if (m.k !== "event") return null;
  if (!eventCardIndex) {
    eventCardIndex = new Map();
    for (const c of await loadDeck("events")) for (const id of c.mapPins || []) eventCardIndex.set(id, c);
  }
  return eventCardIndex.get(m.id) || null;
}

export function openMarker(m, { fly = true, state = "half" } = {}) {
  if (fly) flyTo(m.x, m.y, Math.max(7, map.getZoom()));
  select({ kind: "marker", id: m.id, x: m.x, y: m.y, name: m.n });
  S().view = { ...(S().view || {}), sel: m.id }; save();
  openPage({ title: markerLabel(m), state, key: "m:" + m.id, onClose: () => { select(null); highlight(null); }, render: (el) => renderMarker(el, m) });
}

function renderMarker(el, m) {
  const st = S(), k = D.kinds[m.k] || {};
  const [gx, gy] = toGame(m.x, m.y);
  const found = !!st.found[m.id], fav = !!st.fav[m.id], note = st.notes[m.id];
  const district = m.dist || m.a || districtAt(m.x, m.y) || "—";
  const quest = k.group === "quests", veil = m.d && (k.spoiler || 0) > (st.settings.spoiler || 0);
  const [DONE, MARK] = quest ? ["✓ Done", "Mark done"] : ["✓ Found", "Mark found"];
  const frag = h(`
  <div class="stack">
    <div><span class="badge">${esc(k.name || m.k)}</span>${m.t && m.t !== k.name ? `<span class="badge">${esc(m.t)}</span>` : ""}
      ${m.ue ? `<span class="badge amber">Ultimate Edition only</span>` : ""}${m.k === "event" ? `<span class="badge red">Approximate trigger area</span>` : ""}
      ${quest ? `<span class="badge amber">📜 Quest</span>` : ""}${found ? `<span class="badge green">${quest ? "Done" : "Found"} ✓</span>` : ""}</div>
    <div class="row grow">
      ${k.trackable ? `<button class="btn ${found ? "on" : "primary"}" id="mFound">${found ? DONE : MARK}</button>` : ""}
      <button class="btn ${fav ? "on" : ""}" id="mFav">${fav ? "★ Favourite" : "☆ Favourite"}</button>
    </div>
    ${!m.d ? `<div class="muted">No description in the source data.</div>`
      : veil ? `<details class="spoil card"><summary>Details may name story chapters, characters or missions — tap to reveal</summary><p class="big">${esc(m.d)}</p></details>`
      : `<div class="card big">${esc(m.d)}</div>`}
    ${quest ? `<div class="muted" style="font-size:.85rem">Quest pins mark where it starts or where the item is, as reported by players. Unlock order and steps come from the source text.</div>` : ""}
    ${m.k === "event" ? `<div class="flagbox">Random events have no fixed marker in the game. This pin is one player's report of where it started — listen for it nearby, it may trigger elsewhere.</div>` : ""}
    ${note ? `<div class="card"><b>My note:</b> ${esc(note)}</div>` : ""}
    <dl class="kv"><dt>District</dt><dd>${esc(district)}</dd>${m.a && m.a !== district ? `<dt>Area</dt><dd>${esc(m.a)}</dd>` : ""}
      <dt>Coordinates</dt><dd>${gx}, ${gy} <span class="muted">(game units)</span></dd></dl>
    <div id="relUpg"></div><div id="relCard"></div>
    <div class="row grow">${shareButton("mShare")}</div>
    <div class="row grow">
      <button class="btn" id="mNote">📝 ${note ? "Edit note" : "Add note"}</button>
      <button class="btn" id="mList">➕ Add to list</button>
    </div>
    <div class="row grow">
      <button class="btn" id="mNext">⏭ Next nearby</button>
      <button class="btn" id="mGood">💎 Nearest goodies</button>
    </div>
    ${m.b ? `<button class="btn" id="mBld" style="width:100%">🏠 Open the building it sits in</button>` : ""}
    <p class="prov">Source: ${esc(SRCNAME[m.src] || m.src)} · ${esc(CONF[m.cf] || m.cf)} · data checked ${esc(D.version.data)} · id ${esc(m.id)}<br>
      Text is the source's original wording (CC BY 4.0).</p>
  </div>`);
  el.append(frag);
  import("./upgrades.js").then((u) => { const box = el.querySelector("#relUpg"); if (!box || !u.isReady()) return; box.innerHTML = u.markerInfo(m); u.wireMarkerInfo(box); });
  el.querySelector("#mFound")?.addEventListener("click", () => {
    const now = toggleFlag("found", m.id);
    toast(now ? `${quest ? "Done" : "Found"}: ${m.n}` : `Unmarked: ${m.n}`, now ? { label: "Undo", run: () => toggleFlag("found", m.id, false) } : null);
    rerender();
  });
  el.querySelector("#mFav").onclick = () => { toggleFlag("fav", m.id); rerender(); };
  el.querySelector("#mNote").onclick = async () => { const v = await promptBox("Note for " + m.n, note || "", true); if (v != null) { v.trim() ? (st.notes[m.id] = v.trim()) : delete st.notes[m.id]; save(); emit("notes"); rerender(); } };
  el.querySelector("#mList").onclick = () => addToList(m.id);
  el.querySelector("#mShare").onclick = () => shareMarker(m);
  el.querySelector("#mNext").onclick = () => nextNearby(m);
  el.querySelector("#mGood").onclick = () => nearestGoodies(m.x, m.y);
  el.querySelector("#mBld")?.addEventListener("click", () => openBuildingById(m.b));
  relatedCard(m).then((c) => {
    const box = el.querySelector("#relCard"); if (!c || !box) return;
    box.append(h(`<button class="btn" style="width:100%">🃏 Flash card: ${esc(c.title)}</button>`));
    box.firstChild.onclick = () => import("./cards.js").then((x) => x.openDeck("events", c.id));
  });
}

export function nextNearby(m) {
  const st = S(), same = st.settings.sameDistrict, d0 = m.dist;
  let best = null, bd = 1e9;
  for (const o of D.markers) {
    if (o.k !== m.k || o.id === m.id || st.found[o.id]) continue;
    if (same && d0 && o.dist !== d0) continue;
    const d = dist([m.x, m.y], [o.x, o.y]);
    if (d < bd) { bd = d; best = o; }
  }
  if (!best) { toast(same ? "No more unfound ones in this district" : "None left unfound in this category 🎉"); return; }
  toast(`${fmtDist(bd)} away`);
  openMarker(best);
}

export function nearestGoodies(x, y) {
  const st = S(), list = [];
  for (const o of D.markers) {
    const k = D.kinds[o.k]; if (!k?.goodie || st.found[o.id]) continue;
    list.push([dist([x, y], [o.x, o.y]), o]);
  }
  list.sort((a, b) => a[0] - b[0]);
  const top = list.slice(0, 40);
  highlight(top.slice(0, 12).map((t) => t[1]));
  openPage({ title: "Nearest goodies", state: "half", onClose: () => highlight(null), render: (el) => {
    el.append(h(`<p class="muted">Closest unfound goodies to ${x === undefined ? "the map centre" : "this spot"}, straight-line distance. Ringed on the map: nearest 12.</p>`));
    el.append(markerList(top.map((t) => t[1]), (o) => fmtDist(dist([x, y], [o.x, o.y]))));
  } });
}

export function markerList(items, endText) {
  const ul = document.createElement("ul"); ul.className = "list";
  const st = S();
  const chunk = 200; let shown = 0;
  const more = () => {
    for (const o of items.slice(shown, shown + chunk)) {
      const li = document.createElement("li");
      li.innerHTML = `<button class="li-btn"><span class="ico">${D.kinds[o.k]?.icon || "📍"}</span><span class="main"><b>${esc(o.n)}${st.found[o.id] ? " ✓" : ""}</b><span class="muted">${esc(D.kinds[o.k]?.name || o.k)} · ${esc(o.dist || o.a || "")}</span></span><span class="end">${endText ? esc(endText(o)) : ""}</span></button>`;
      li.firstChild.onclick = () => openMarker(o);
      ul.append(li);
    }
    shown += chunk;
    if (shown < items.length) {
      const li = document.createElement("li"); li.innerHTML = `<button class="btn" style="width:100%;margin:8px 0">Show more (${items.length - shown} left)</button>`;
      li.firstChild.onclick = () => { li.remove(); more(); }; ul.append(li);
    }
  };
  if (!items.length) ul.innerHTML = `<li class="muted" style="padding:12px 0">Nothing here.</li>`;
  else more();
  return ul;
}

export async function addToList(itemId) {
  const st = S();
  const html = `<p><b>Add to which list?</b></p><ul class="list">${st.lists.map((l) => `<li><button class="li-btn" data-id="${l.id}"><span class="ico">${l.route ? "🧭" : "📋"}</span><span class="main"><b>${esc(l.name)}</b></span><span class="end">${l.items.length}</span></button></li>`).join("")}
    <li><button class="li-btn" data-id="__new"><span class="ico">➕</span><span class="main"><b>New list…</b></span></button></li></ul>`;
  const id = await modal(html, (box, done) => box.querySelectorAll("[data-id]").forEach((b) => (b.onclick = () => done(b.dataset.id))));
  if (!id) return;
  let list = st.lists.find((l) => l.id === id);
  if (id === "__new") {
    const name = await promptBox("List name", "My list"); if (!name) return;
    list = { id: uid(), name, items: [] }; st.lists.push(list);
  }
  if (!list.items.some((i) => i.id === itemId)) list.items.push({ id: itemId, done: false });
  save(); emit("lists"); toast(`Added to “${list.name}”`);
}

// ---------------- buildings
const STATUS_TXT = { confirmed: ["Enterable — confirmed ★", "red", "Two or more independent sources agree (dark red on the map)"], reported: ["Enterable — reported", "red", "One source only — not confirmed (light red on the map)"],
  likely: ["Possibly enterable", "amber", "A shop/service pin sits here"], closed: ["Closed — reported", "blue", "Scenery-only per source"], unknown: ["Unknown", "", "No data"] };
const TYPE_TXT = { house: "House / residential", shop: "Shop", food: "Food & drink", hotel: "Hotel", garage: "Garage / workshop", services: "Services", nightlife: "Nightlife / bar",
  government: "Government / police", industrial: "Industrial", landmark: "Landmark", leisure: "Leisure", office: "Office", transport: "Transport", other: "Building" };
const CODE = { 3: "confirmed", 2: "reported", 1: "likely", 0: "unknown", "-1": "closed" };

export async function openBuilding(feature) {
  const p = feature.properties;
  const meta = (await loadBuildingMeta())[p.id];
  const b = meta || { status: CODE[p.s], type: p.t, district: p.d, derivation: "No open data about access for this footprint.", evidence: [], clues: [], contents: [] };
  const geom = feature.geometry; let cx, cy;
  if (meta) { cx = meta.x; cy = meta.y; }
  else { const ring = (geom.type === "Polygon" ? geom.coordinates[0] : geom.coordinates[0][0]); const ll = ring.reduce((a, c) => [a[0] + c[0], a[1] + c[1]], [0, 0]).map((v) => v / ring.length); const { fromLL } = await import("./data.js"); [cx, cy] = fromLL(ll[0], ll[1]); }
  showBuilding(p.id, b, cx, cy);
}
export async function openBuildingById(id) {
  const meta = (await loadBuildingMeta())[id];
  if (!meta) { toast("No details for that building"); return; }
  flyTo(meta.x, meta.y, 8.2);
  showBuilding(id, meta, meta.x, meta.y);
}
function showBuilding(id, b, cx, cy) {
  select({ kind: "building", id });
  const name = (b.name && b.name !== "?" ? b.name : "") || (b.type === "house" ? "Unnamed house" : "Unnamed building");
  openPage({ title: "🏠 " + name, state: "half", key: "b:" + id, onClose: () => select(null), render: (el) => {
    const st = S(), [label, col, why] = STATUS_TXT[b.status] || STATUS_TXT.unknown;
    const visited = !!st.visited[id], looted = !!st.looted[id], note = st.notes[id];
    const contents = (b.contents || []).map((i) => D.byId.get(i)).filter(Boolean);
    el.append(h(`<div class="stack">
      <div class="legend-item"><span class="swatch ${b.status === "closed" ? "sw-blue" : b.status === "likely" ? "sw-likely" : b.status === "unknown" ? "sw-unk" : b.status === "confirmed" ? "sw-conf" : "sw-rep"}"></span>
        <div><b style="font-size:1.2rem">${esc(label)}</b><div class="muted">${esc(why)}</div></div></div>
      <dl class="kv"><dt>Name</dt><dd>${esc(name)}${b.aka?.length ? `<br><span class="muted">also: ${esc(b.aka.join(", "))}</span>` : ""}</dd>
        <dt>Type</dt><dd>${esc(TYPE_TXT[b.type] || b.type || "Building")}</dd>
        <dt>District</dt><dd>${esc(b.district || districtAt(cx, cy) || "—")}</dd>
        <dt>How in</dt><dd>${b.status === "confirmed" || b.status === "reported" ? "Not recorded in open data — look for the door with Focus (L3 + R3) and the white line on the minimap. Access may be only a garage, lobby or corridor." : "—"}</dd></dl>
      <div class="row grow">${shareButton("bShare")}</div>
      <div class="row grow">
        <button class="btn ${visited ? "on" : ""}" id="bVis">${visited ? "✓ Visited" : "Mark visited"}</button>
        <button class="btn ${looted ? "on" : ""}" id="bLoot">${looted ? "✓ Looted" : "Mark looted"}</button>
      </div>
      ${note ? `<div class="card"><b>My note:</b> ${esc(note)}</div>` : ""}
      <div class="row grow"><button class="btn" id="bNote">📝 ${note ? "Edit note" : "Add note"}</button><button class="btn" id="bList">➕ Add to list</button></div>
      <button class="btn" id="bNear" style="width:100%">💎 Show nearby goodies</button>
      <h4>Known inside / at this building</h4>
      <div id="bContents"></div>
      <h4>Why this status</h4>
      <div class="card small">${esc(b.derivation)}${(b.evidence || []).length ? `<ul>${b.evidence.map((e) => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}
        ${(b.clues || []).length ? `<div class="muted">Clues:</div><ul>${b.clues.map((e) => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}</div>
      <p class="prov">Confidence: ${esc(b.confidence || "none")} · Sources: ${esc((b.sources || []).map((s) => ({ gtadb: "GTADB", og6: "Open GTA 6 Map", shade: "in-game map shade (GTADB tiles, automated)" }[s] || s)).join(", ") || "footprint only (traced from Open GTA 6 Map tiles)")} · checked ${esc(b.checked || D.version.data)} · id ${esc(id)}</p>
    </div>`));
    el.querySelector("#bContents").append(contents.length ? markerList(contents) : h(`<p class="muted">Nothing recorded in the open data.</p>`));
    const flag = (bucket) => { const now = toggleFlag(bucket, id); map.setFeatureState({ source: "bld", sourceLayer: "buildings", id }, { [bucket]: now });
      import("./map.js").then((x) => x.refreshBuildingTicks()); rerender(); };
    el.querySelector("#bVis").onclick = () => flag("visited");
    el.querySelector("#bLoot").onclick = () => flag("looted");
    el.querySelector("#bNote").onclick = async () => { const v = await promptBox("Note for " + name, note || "", true); if (v != null) { v.trim() ? (st.notes[id] = v.trim()) : delete st.notes[id]; save(); emit("notes"); rerender(); } };
    el.querySelector("#bList").onclick = () => addToList(id);
    el.querySelector("#bShare").onclick = () => shareBuilding(id, name, cx, cy);
    el.querySelector("#bNear").onclick = () => nearestGoodies(cx, cy);
  } });
}
export { TYPE_TXT, STATUS_TXT };
