// Permanent Upgrades deck, traffic-light missables, story-progress guard and the
// missables checklist (v0.1.6). Data: data/upgrades.json + data/story.json, built by
// tools/build_upgrades.py from cross-checked public guides (sources listed per item).
import { D } from "./data.js";
import { S, save, emit, set, settings, toggleFlag } from "./store.js";
import { openPage, esc, h, toast, rerender, closeAll, modal } from "./ui.js";
import { map, flyTo, fitUnits, setReveal, setMarkerHook, setMarkerFilter, refreshMarkers } from "./map.js";
import { enabled } from "./filters.js";

export const U = { items: [], byId: new Map(), sections: [], sources: {}, ms: [], order: {}, msById: new Map(), byPin: new Map() };
let ready = null;
const j = (p) => fetch(p).then((r) => { if (!r.ok) throw new Error(p + " " + r.status); return r.json(); });

export function loadUpgrades() {
  ready ??= Promise.all([j("data/upgrades.json"), j("data/story.json")]).then(([u, s]) => {
    U.items = u.items; U.sections = u.sections; U.sources = u.sources; U.checked = u.checked;
    U.ms = s.milestones; U.ms.forEach((m, i) => { U.order[m.id] = i; U.msById.set(m.id, m); });
    for (const it of U.items) {
      U.byId.set(it.id, it);
      for (const p of pinIds(it)) (U.byPin.get(p) || U.byPin.set(p, []).get(p)).push(it);
    }
    return U;
  });
  return ready;
}
export const isReady = () => U.items.length > 0;

// ---------------------------------------------------------------- state helpers
const pinIds = (it) => it.pinKind ? D.markers.filter((m) => m.k === it.pinKind).map((m) => m.id) : it.pins;
export const isDone = (it) => !!S().upg?.[it.id];
export const posId = () => S().story || null;                 // next story point not yet started (null = not set)
const posIdx = () => U.order[posId()] ?? 0;
const light = () => settings().spoilerLight !== false;
const revealed = new Set();                                    // names tapped open this session (spoiler-light)
const deadline = (it) => it.during || it.until;

/** Where an item stands against Kris's story position. */
export function itemState(it) {
  if (isDone(it)) return "done";
  if (!posId()) return "open";                                // story position not set: claim nothing
  const p = posIdx(), d = deadline(it);
  if (d && p > U.order[d]) return "gone";                     // its window has passed
  if (it.during && p === U.order[it.during]) return "inside"; // grab it in the very next mission
  if (it.from && p <= U.order[it.from]) return "locked";      // not unlocked yet
  return "open";
}
export const missables = () => U.items.filter((i) => i.miss);
const live = (it) => it.miss && !isDone(it) && itemState(it) !== "gone";

/** Mission names: shown when spoiler-light is off, or for missions Kris has reached (the next one included). */
export function msName(id, { quote = true } = {}) {
  const m = U.msById.get(id); if (!m) return "";
  if (!light() || U.order[id] <= posIdx()) return quote && m.no ? `“${m.name}”` : m.name;
  return m.pnr ? `the Chapter ${m.ch} point of no return` : `a Chapter ${m.ch} mission`;
}
function windowText(it) {
  if (it.during) return `During ${msName(it.during)}`;
  if (it.until) return `Until ${msName(it.until)}${it.from && itemState(it) === "locked" ? ` · from ${msName(it.from)}` : ""}`;
  return it.window || (it.ch ? `Chapter ${it.ch}` : "");
}
export function missBadge(it, { short = false } = {}) {
  if (!it.miss) return "";
  const w = short ? "" : ` · ${esc(windowText(it))}`;
  return it.miss === "red" ? `<span class="badge miss-red">🔴 MISSABLE${w}</span>` : `<span class="badge miss-orange">🟠 MISSABLE FOR NOW${w}</span>`;
}
const CONF = { confirmed: ["green", "Confirmed"], reported: ["amber", "Reported"], disputed: ["red", "Disputed"] };
export const confBadge = (it) => `<span class="badge ${CONF[it.conf][0]}">${CONF[it.conf][1]}</span>`;
const WHO = { jason: ["J", "Jason"], lucia: ["L", "Lucia"], both: ["J+L", "Both"], either: ["J/L", "Whoever does it"], unknown: ["?", "Not stated"] };
export const whoChip = (it) => `<span class="who who-${it.who}"><i>${WHO[it.who][0]}</i>${WHO[it.who][1]}</span>`;
const TYPE = { upgrade: ["upgrade", "upgrades"], weapon: ["weapon", "weapons"], gear: ["clothing item", "clothing items"], vehicle: ["vehicle", "vehicles"],
  property: ["property", "properties"], cash: ["cash job", "cash jobs"], activity: ["activity", "activities"], collectible: ["collectible", "collectibles"] };
const hidden = (it) => light() && it.spoil && !revealed.has(it.id);
function nameHtml(it) {
  return hidden(it) ? `<button class="reveal" data-rev="${esc(it.id)}" aria-label="Hidden to avoid spoilers. Tap to reveal">🙈 <b>Hidden name</b> <span class="muted">— ${esc(it.hint)} · tap to reveal</span></button>` : `<b>${esc(it.name)}</b>`;
}
function wireReveal(el) { el.querySelectorAll("[data-rev]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); revealed.add(b.dataset.rev); rerender(); })); }
const srcLinks = (it) => it.src.map((k) => `<a href="${esc(U.sources[k].url)}" target="_blank" rel="noopener">${esc(U.sources[k].name)}</a>`).join(" · ");
const stepsHtml = (it) => `<ol class="steps">${it.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`;

// ---------------------------------------------------------------- warning (story guard)
/** Items that expire when Kris starts the next story point, or that sit inside it. */
export function warningFor(id = posId()) {
  if (!id) return null;
  const m = U.msById.get(id), items = U.items.filter((it) => it.miss && !isDone(it) && (it.until === id || it.during === id) && itemState(it) !== "locked");
  return items.length ? { m, items } : null;
}
function tally(items) {
  const c = {}; for (const it of items) c[it.type] = (c[it.type] || 0) + 1;
  return Object.entries(c).map(([t, n]) => `${n} ${TYPE[t][n > 1 ? 1 : 0]}`).join(", ");
}
export function warningHeadline(w) {
  const n = w.items.length, name = `“${w.m.name}”`, ins = w.items.filter((i) => i.during === w.m.id).length;
  const s = n > 1 ? "missables" : "missable";
  if (w.m.pnr) return `⚠️ Before you start ${name}: ${n} ${s} ${ins === n ? "are inside it" : "expire"} — ${tally(w.items)}.`;
  if (ins === n) return `🎯 Inside ${name}: ${n} ${s} to grab during the mission — ${tally(w.items)}.`;
  return `⏳ Before you start ${name}: ${n} ${s} expire — ${tally(w.items)}.`;
}
/** The warning box: headline + rows (character, reward, steps, Show on Map, done tick). Done items drop out. */
export function warningBox(el, { compact = false } = {}) {
  const w = warningFor(); if (!w) return;
  const box = h(`<div class="warnbox miss-warn" id="missWarn"><p class="big" style="margin:0 0 6px"><b>${esc(warningHeadline(w))}</b></p>
    ${w.m.pnr && w.m.note ? `<p style="margin:0 0 6px">${esc(w.m.note)}</p>` : ""}<div class="wrows"></div>
    ${compact ? `<button class="btn" data-open="story">📖 Story position</button> <button class="btn" data-open="check">⚠️ Full checklist</button>` : ""}</div>`).firstChild;
  const rows = box.querySelector(".wrows");
  for (const it of w.items) rows.append(itemRow(it, { inWarning: true }));
  box.querySelector("[data-open=story]")?.addEventListener("click", openStory);
  box.querySelector("[data-open=check]")?.addEventListener("click", openChecklist);
  el.append(box);
}

// ---------------------------------------------------------------- one row / card
function itemRow(it, { inWarning = false, deck = false } = {}) {
  const st = itemState(it), done = st === "done", hasPins = pinIds(it).length > 0;
  const gone = st === "gone" ? `<span class="badge">${it.miss === "orange" ? "Window passed here — see notes" : "Window passed (by your story position)"}</span>` : "";
  const locked = st === "locked" ? `<span class="badge">🔒 Not unlocked yet</span>` : "";
  const inside = st === "inside" ? `<span class="badge red">🎯 In your next mission</span>` : "";
  const pay = it.pay ? `<span class="pay">💰 ${esc(it.reward.match(/\$[\d,]+/)?.[0] || "$" + it.pay.toLocaleString("en-GB"))}</span>` : "";
  const veil = hidden(it);
  const row = h(`<div class="upg ${done ? "done" : ""} ${st === "gone" ? "gone" : ""}" data-id="${esc(it.id)}">
    <div class="upg-head">${nameHtml(it)}</div>
    <div class="upg-badges">${missBadge(it)}${whoChip(it)}${confBadge(it)}${pay}${inside}${locked}${gone}${done ? `<span class="badge green">✓ Done</span>` : ""}</div>
    ${veil ? "" : `<p class="upg-reward"><b>${it.type === "upgrade" ? "Benefit" : "Reward"}:</b> ${esc(it.reward)}</p>`}
    ${veil ? "" : `<details class="upg-more" ${inWarning ? "" : ""}><summary>How to unlock${it.req ? ", requirements" : ""} and sources</summary>
      ${stepsHtml(it)}${it.req ? `<p><b>Requirements:</b> ${esc(it.req)}</p>` : ""}${it.miss && it.window ? `<p><b>Window:</b> ${esc(it.window)}</p>` : ""}
      ${it.note ? `<div class="flagbox"><b>${it.conf === "disputed" ? "Sources disagree:" : "Note:"}</b> ${esc(it.note)}</div>` : ""}
      <p class="prov">${confBadge(it)} Sources: ${srcLinks(it)} · checked ${esc(it.checked)}</p></details>`}
    <div class="row grow upg-btns">
      <button class="btn" data-map ${hasPins ? "" : "disabled"}>${hasPins ? "🗺 Show on map" : "No verified map spot"}</button>
      <button class="btn ${done ? "on" : "primary"}" data-done aria-pressed="${done}">${done ? "✓ Done" : "Mark done"}</button>
    </div></div>`).firstChild;
  row.querySelector("[data-map]").onclick = () => showOnMap(it);
  row.querySelector("[data-done]").onclick = () => {
    const now = toggleFlag("upg", it.id);
    toast(now ? `Done: ${veil ? "item" : it.name}` : `Not done: ${veil ? "item" : it.name}`, now ? { label: "Undo", run: () => toggleFlag("upg", it.id, false) } : null);
    rerender();
  };
  wireReveal(row);
  return row;
}

// ---------------------------------------------------------------- Show on map (temporary reveal)
let revealing = null;
export async function showOnMap(it) {
  await loadUpgrades();
  const pts = pinIds(it).map((id) => D.byId.get(id)).filter(Boolean);
  if (!pts.length) return;
  revealing = { it, pts };
  setReveal(pts); revealPill(); closeAll();
  if (pts.length === 1) {
    const { openMarker } = await import("./details.js");
    openMarker(pts[0], { state: "peek" });
  } else {
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    fitUnits(Math.min(...xs) - 8, Math.min(...ys) - 8, Math.max(...xs) + 8, Math.max(...ys) + 8);
  }
  toast(`${pts.length > 1 ? pts.length + " spots" : "Spot"} shown for now — your filters and settings haven't changed`, { label: "Clear", run: clearReveal });
}
export function clearReveal() { revealing = null; setReveal(null); document.getElementById("revealPill")?.remove(); }
function revealPill() {
  document.getElementById("revealPill")?.remove();
  const b = document.createElement("button"); b.id = "revealPill"; b.className = "reveal-pill";
  b.innerHTML = `👁 Showing ${revealing.pts.length > 1 ? revealing.pts.length + " pins" : "1 pin"} for now <b>✕</b>`;
  b.setAttribute("aria-label", "Stop showing the revealed pins"); b.onclick = clearReveal;
  document.body.append(b);
}

// ---------------------------------------------------------------- map rings + missables-only filter
let ringMarkers = [];
const ringsWanted = new Map();
export function initMapHooks() {
  setMarkerFilter(() => (settings().missOnly && isReady() ? missPinSet() : null));
  setMarkerHook((drawn) => drawRings(drawn));
  const zc = () => map && document.body.classList.toggle("lowzoom", map.getZoom() < 5.2);
  map.on("zoom", zc); zc();
}
export function missPinSet() {
  const s = new Set();
  for (const it of missables()) if (itemState(it) !== "gone") for (const p of pinIds(it)) s.add(p);
  return s;
}
function drawRings(drawn) {
  for (const r of ringMarkers) r.remove();
  ringMarkers = [];
  if (!isReady()) return;
  ringsWanted.clear();
  for (const it of missables()) {
    if (!live(it)) continue;
    for (const p of pinIds(it)) if (drawn.has(p)) {
      const prev = ringsWanted.get(p); if (!prev || (prev.miss === "orange" && it.miss === "red")) ringsWanted.set(p, it);
    }
  }
  for (const [p, it] of ringsWanted) {
    const m = D.byId.get(p); if (!m) continue;
    const el = document.createElement("div");
    el.className = `miss-ring ${it.miss}`; el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<span class="mr"></span><span class="mt">${it.miss === "red" ? "MISSABLE" : "FOR NOW"}</span>`;
    ringMarkers.push(new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat(toLLq(m)).addTo(map));
  }
}
const toLLq = (m) => [(m.x / 1024) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * m.y) / 1024))) * 180) / Math.PI];
export function refreshMiss() { refreshMarkers(enabled()); }
export function toggleMissOnly(on) {
  set("settings.missOnly", on ?? !settings().missOnly);
  refreshMiss();
  toast(settings().missOnly ? "Showing missables only (your category filters are kept)" : "Missables-only off — your filters are back");
}

// ---------------------------------------------------------------- marker card hook
export function markerInfo(m) {
  const its = U.byPin.get(m.id); if (!its?.length) return "";
  return `<div class="card upg-link">${its.map((it) => `<div class="row" style="flex-wrap:wrap;gap:4px">${missBadge(it) || `<span class="badge">⭐ Upgrade</span>`}
    <button class="chip" data-upg="${esc(it.id)}">${hidden(it) ? `${esc(it.hint)} (name hidden)` : esc(it.name)} ›</button></div>`).join("")}</div>`;
}
export function wireMarkerInfo(el) { el.querySelectorAll("[data-upg]").forEach((b) => (b.onclick = () => openItem(U.byId.get(b.dataset.upg)))); }
function openItem(it) {
  openPage({ title: it.miss ? "⚠️ Missable" : "⭐ Upgrade", state: "half", key: "upg:" + it.id, render: (el) => el.append(itemRow(it)) });
}

// ---------------------------------------------------------------- Permanent Upgrades deck
const view = { sec: "", who: "", sort: "", notDone: false, missOnly: false };
export async function openDeck() {
  await loadUpgrades();
  openPage({ title: "⭐ Permanent upgrades", state: "full", key: "upg-deck", render: (el) => {
    const inSec = (s) => U.items.filter((i) => i.sec.includes(s));
    const all = U.items.filter((i) => i.sec.length);
    const nDone = (l) => l.filter(isDone).length;
    el.append(h(`<p class="muted">Upgrades that stay with you for good, from cross-checked public guides. Every card lists its sources. Nothing is padded: if a section has no verified entries, it stays empty.</p>
      <div class="sec-grid">${[{ key: "", name: "All", icon: "⭐" }, ...U.sections].map((s) => { const l = s.key ? inSec(s.key) : all;
        return `<button class="sec-tile ${view.sec === s.key ? "on" : ""}" data-sec="${s.key}"><span class="si">${s.icon}</span><span class="sn">${esc(s.name)}</span><span class="sp">${nDone(l)} / ${l.length} done</span></button>`; }).join("")}</div>
      <div class="chips" aria-label="Filter and sort">
        ${["jason", "lucia", "both"].map((w) => `<button class="chip ${view.who === w ? "on" : ""}" data-who="${w}">${whoChip({ who: w })}</button>`).join("")}
        <button class="chip ${view.sort === "pay" ? "on" : ""}" id="sPay">💰 Payout: highest first</button>
        <button class="chip ${view.notDone ? "on" : ""}" id="sNot">Not done yet</button>
        <button class="chip ${view.missOnly ? "on" : ""}" id="sMiss">⚠️ Missable only</button>
      </div><div id="warn"></div><div id="list"></div>`));
    warningBox(el.querySelector("#warn"), { compact: true });
    let list = view.sec ? inSec(view.sec) : all;
    if (view.who) list = list.filter((i) => i.who === view.who || i.who === "both" || (view.who !== "both" && i.who === "either"));
    if (view.notDone) list = list.filter((i) => !isDone(i));
    if (view.missOnly) list = list.filter((i) => i.miss);
    if (view.sort === "pay") list = [...list].sort((a, b) => (b.pay || 0) - (a.pay || 0));
    const box = el.querySelector("#list");
    if (view.sec && !inSec(view.sec).length) box.append(h(`<p class="muted">No verified entries in this section yet.</p>`));
    else if (!list.length) box.append(h(`<p class="muted">No cards match these filters.</p>`));
    if (view.sort === "pay") box.append(h(`<p class="muted">Sorted by cash payout. Cards without a cash figure come last.</p>`));
    for (const it of list) box.append(itemRow(it, { deck: true }));
    el.querySelectorAll("[data-sec]").forEach((b) => (b.onclick = () => { view.sec = b.dataset.sec; rerender(); }));
    el.querySelectorAll("[data-who]").forEach((b) => (b.onclick = () => { view.who = view.who === b.dataset.who ? "" : b.dataset.who; rerender(); }));
    el.querySelector("#sPay").onclick = () => { view.sort = view.sort === "pay" ? "" : "pay"; rerender(); };
    el.querySelector("#sNot").onclick = () => { view.notDone = !view.notDone; rerender(); };
    el.querySelector("#sMiss").onclick = () => { view.missOnly = !view.missOnly; rerender(); };
  } });
}

// ---------------------------------------------------------------- story position
export async function openStory() {
  await loadUpgrades();
  openPage({ title: "📖 Where am I in the story?", state: "full", key: "story", render: (el) => {
    const cur = posId(), m = cur ? U.msById.get(cur) : null, i = posIdx();
    el.append(h(`<p class="muted">Pick the next story mission you <b>haven't started yet</b>. Saved on this phone only. The app uses it to warn you before missables expire.</p>
      <label class="toggle">Spoiler-light (hide item names until tapped, show only the mission names you need) <input type="checkbox" id="sl" ${light() ? "checked" : ""}></label>
      <div class="card"><div class="muted">Next up</div>
        <p class="big" style="margin:4px 0">${m ? `Chapter ${m.ch > 5 ? "—" : m.ch} · <b>${esc(m.ch > 5 ? m.name : msName(cur))}</b>${m.pnr ? ` <span class="badge red">Point of no return</span>` : ""}` : "<b>Not set yet</b> — choose a chapter below."}</p>
        ${m?.pnr && m.note ? `<p class="muted">${esc(m.note)}</p>` : ""}
        <div class="row grow">${m && i > 0 ? `<button class="btn" id="back1">◀ Back one</button>` : ""}${m && m.id !== "end" ? `<button class="btn primary" id="adv">✓ I've started it — next</button>` : ""}</div></div>
      <div id="warn"></div>
      <h4>Jump to a chapter</h4><div class="chips">${[1, 2, 3, 4, 5].map((c) => `<button class="chip ${m?.ch === c ? "on" : ""}" data-ch="${c}">Chapter ${c}</button>`).join("")}<button class="chip ${cur === "end" ? "on" : ""}" data-ch="end">Finished the story</button></div>
      <h4>Story checkpoints</h4><p class="muted">Only missions that matter for missables are listed. ${light() ? "Spoiler-light hides the names of missions you haven't reached." : ""}</p><div id="msl"></div>
      <p class="prov">Mission order: Beebom's mission list. Points of no return: Game Rant, Beebom and Stealthy Gaming agree. Checked ${esc(U.checked)}.</p>`));
    warningBox(el.querySelector("#warn"));
    const box = el.querySelector("#msl");
    let ch = 0;
    U.ms.forEach((x, k) => {
      if (x.ch !== ch) { ch = x.ch; box.append(h(`<h4 style="margin:12px 0 4px">${ch > 5 ? "After the story" : "Chapter " + ch}</h4>`)); }
      const hide = light() && k > i;
      const nItems = U.items.filter((it) => it.miss && (it.until === x.id || it.during === x.id)).length;
      const row = h(`<button class="ms-row ${k === i ? "cur" : k < i ? "past" : ""}" data-ms="${x.id}" ${hide ? "disabled" : ""}>
        <span>${k < i ? "✓" : k === i ? "▶" : "·"}</span><span class="main">${hide ? `<i class="muted">${x.pnr ? "Point of no return" : "Later mission"} (hidden)</i>` : esc(x.name)}${x.pnr && !hide ? ` <span class="badge red">Point of no return</span>` : ""}</span>
        ${nItems ? `<span class="badge">${nItems} missable${nItems > 1 ? "s" : ""}</span>` : ""}</button>`).firstChild;
      box.append(row);
    });
    el.querySelector("#sl").onchange = (e) => { set("settings.spoilerLight", e.target.checked); revealed.clear(); rerender(); };
    el.querySelector("#adv")?.addEventListener("click", () => advance());
    el.querySelector("#back1")?.addEventListener("click", () => setPos(U.ms[i - 1].id));
    el.querySelectorAll("[data-ch]").forEach((b) => (b.onclick = () => setPos(b.dataset.ch === "end" ? "end" : `c${b.dataset.ch}-start`)));
    el.querySelectorAll("[data-ms]").forEach((b) => (b.onclick = () => setPos(b.dataset.ms)));
  } });
}
export function setPos(id) { S().story = id; save(); emit("story"); refreshMiss(); rerender(); }
/** "I've started it": the guard. If missables expire here, show them first and ask. */
export async function advance() {
  const cur = posId() || "c1-start", w = warningFor(cur), next = U.ms[U.order[cur] + 1];
  if (w) {
    const ok = await modal(`<p class="big"><b>${esc(warningHeadline(w))}</b></p>
      <p>${w.items.map((it) => `• ${hidden(it) ? esc(it.hint) : esc(it.name)}`).join("<br>")}</p>
      <p class="muted">Tick them off on the list first, or carry on if you've got what you want.</p>
      <div class="row grow"><button class="btn primary" data-v="0">Go back to the list</button><button class="btn danger" data-v="1">I've started it anyway</button></div>`,
      (box, done) => box.querySelectorAll("button").forEach((b) => (b.onclick = () => done(b.dataset.v === "1"))));
    if (!ok) return;
  }
  if (next) setPos(next.id);
}

// ---------------------------------------------------------------- missables checklist
const cview = { hideDone: false, ahead: false };
export async function openChecklist() {
  await loadUpgrades();
  openPage({ title: "⚠️ Missables checklist", state: "full", key: "missables", render: (el) => {
    const all = missables(), done = all.filter(isDone).length;
    el.append(h(`<div class="card"><div class="row"><b style="flex:1;font-size:1.2rem">Missables secured: ${done} of ${all.length}</b></div>
      <div class="bar"><i style="width:${all.length ? (100 * done) / all.length : 0}%"></i></div>
      <p class="muted">Every missable we could verify, in story order, grouped by point of no return. Guides agree none of them block 100% completion or trophies; they're unique rewards you can't get back.</p></div>
      <div class="chips"><button class="chip" id="cStory">📖 ${posId() ? "Story: " + esc(storyShort()) : "Set where you are"}</button>
        <button class="chip ${cview.ahead ? "on" : ""}" id="cAhead">Still possible only</button>
        <button class="chip ${cview.hideDone ? "on" : ""}" id="cHide">Hide done</button>
        <button class="chip ${settings().missOnly ? "on" : ""}" id="cMap">🗺 Missables only on map</button></div>
      <div id="warn"></div><div id="groups"></div>`));
    warningBox(el.querySelector("#warn"));
    const groups = new Map();
    for (const it of all) {
      if (cview.hideDone && isDone(it)) continue;
      if (cview.ahead && itemState(it) === "gone") continue;
      const g = groupOf(it); (groups.get(g.key) || groups.set(g.key, { ...g, items: [] }).get(g.key)).items.push(it);
    }
    const box = el.querySelector("#groups");
    for (const g of [...groups.values()].sort((a, b) => a.order - b.order)) {
      const gd = g.items.filter(isDone).length;
      box.append(h(`<h3 class="grp">${esc(g.title())} <span class="muted">${gd}/${g.items.length}</span></h3>${g.sub ? `<p class="muted" style="margin-top:0">${esc(g.sub)}</p>` : ""}`));
      g.items.sort((a, b) => (U.order[deadline(a)] ?? 999) - (U.order[deadline(b)] ?? 999));
      for (const it of g.items) box.append(itemRow(it));
    }
    if (!groups.size) box.append(h(`<p class="muted">Nothing to show with these filters.</p>`));
    el.querySelector("#cStory").onclick = openStory;
    el.querySelector("#cAhead").onclick = () => { cview.ahead = !cview.ahead; rerender(); };
    el.querySelector("#cHide").onclick = () => { cview.hideDone = !cview.hideDone; rerender(); };
    el.querySelector("#cMap").onclick = () => { toggleMissOnly(); rerender(); };
  } });
}
function storyShort() { const m = U.msById.get(posId()); return !m ? "" : m.ch > 5 ? m.name : m.id.endsWith("-start") ? `start of Chapter ${m.ch}` : `Chapter ${m.ch}, next: ${msName(m.id, { quote: false })}`; }
function groupOf(it) {
  const d = deadline(it);
  let pnr = null;
  if (d) pnr = U.ms.slice(U.order[d]).find((m) => m.pnr);
  else if (it.ch) pnr = U.ms.find((m) => m.ch === it.ch && m.pnr);
  if (!pnr) return { key: "any", order: 1e6, title: () => "Any time (one-off events and side jobs)", sub: "Not tied to a story mission." };
  return { key: pnr.id, order: U.order[pnr.id], title: () => light() && U.order[pnr.id] > posIdx() ? `Chapter ${pnr.ch} — before its point of no return` : `Chapter ${pnr.ch} — before ${msName(pnr.id)} (point of no return)`, sub: "" };
}

// ---------------------------------------------------------------- summary card for Goodies / 100% / Cards
export function summaryCard(el) {
  if (!isReady()) { loadUpgrades().then(() => rerender()); return; }
  const all = missables(), done = all.filter(isDone).length, w = warningFor();
  const card = h(`<div class="card miss-sum"><div class="row"><b style="flex:1">⚠️ Missables</b><b>${done} / ${all.length} secured</b></div>
    <div class="bar"><i style="width:${all.length ? (100 * done) / all.length : 0}%"></i></div>
    ${w ? `<p style="margin:6px 0"><b>${esc(warningHeadline(w))}</b></p>` : `<p class="muted" style="margin:6px 0">${posId() ? "Nothing expires at your next story mission." : "Tell the app where you are in the story to get warnings before missables expire."}</p>`}
    <div class="chips"><button class="chip" data-a="check">⚠️ Checklist</button><button class="chip" data-a="story">📖 Story position</button>
      <button class="chip ${settings().missOnly ? "on" : ""}" data-a="map">🗺 Missables only</button><button class="chip" data-a="deck">⭐ Upgrades</button></div></div>`).firstChild;
  card.querySelector("[data-a=check]").onclick = openChecklist;
  card.querySelector("[data-a=story]").onclick = openStory;
  card.querySelector("[data-a=map]").onclick = () => { toggleMissOnly(); rerender(); };
  card.querySelector("[data-a=deck]").onclick = openDeck;
  el.append(card);
}

/** Once per visit: a gentle nudge if something expires at Kris's next story mission. */
export function bootNudge() {
  const w = warningFor(); if (!w) return;
  toast(warningHeadline(w), { label: "See list", run: openChecklist });
}
