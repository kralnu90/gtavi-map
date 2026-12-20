// Share a Pin: a fixed Leonida place travels inside the link itself (in the #hash, which
// browsers never send to the server). No accounts, no backend, no tracking.
//
// Link format, version 1 (all values URL-encoded, unknown keys ignored):
//   <app URL>#pin=1&t=<m|b|c|p>&id=<built-in id>&x=<0..1024>&y=<0..1024>&n=<name>&k=<category>&ic=<icon>&co=<#rrggbb>&no=<note>
//   t: m = built-in marker, b = building, c = custom pin, p = dropped pin
//   id: only for m and b. x/y: map units (always sent, the fallback if the id stops matching).
//   n: display name. k: marker category key (m only). ic/co: icon and colour (c only).
//   no: the sender's note (c only, and only when the sender ticks "Include my note").
import { D, toGame, toLL, districtAt, loadBuildingMeta, loadDeck } from "./data.js";
import { S, save, emit, uid } from "./store.js";
import { openPage, closeAll, esc, h, toast, modal, confirmBox, isOpen, topKey } from "./ui.js";
import { map, flyTo, select } from "./map.js";

export const VERSION = 1;
const MAX_HASH = 1500, MAX_NAME = 60, MAX_NOTE = 280;
const TYPES = { m: "marker", b: "building", c: "custom pin", p: "dropped pin" };
export const PIN_ICONS = ["📌", "⭐", "💰", "🔫", "🚗", "🏠", "❗", "🎯", "🍔", "💎", "🐊", "📦", "📍"];
const SHARE_SVG = `<svg class="share-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>`;

/** The Share button used on every card (icon + text label). */
export const shareButton = (id = "shareBtn") => `<button class="btn share" id="${id}">${SHARE_SVG}<span>Share</span></button>`;

// ---------------------------------------------------------------- text safety
// Plain text only: drop control and bidi-override characters, collapse whitespace in names.
const clean = (s, max, oneLine = true) => {
  let t = String(s ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
  if (oneLine) t = t.replace(/\s+/g, " ");
  t = t.trim();
  return [...t].length > max ? null : t; // too long = reject (count characters, not UTF-16 units)
};
const shorten = (s, max) => { const a = [...String(s ?? "").trim()]; return a.length > max ? a.slice(0, max - 1).join("") + "…" : a.join(""); };
const num = (v) => (v != null && /^-?\d{1,4}(\.\d{1,3})?$/.test(v) ? +v : NaN);
const r2 = (v) => Math.round(v * 100) / 100;

// ---------------------------------------------------------------- build
export function buildLink(p) {
  const q = new URLSearchParams();
  q.set("pin", String(VERSION)); q.set("t", p.t);
  if (p.id) q.set("id", p.id);
  q.set("x", String(r2(p.x))); q.set("y", String(r2(p.y)));
  if (p.n) q.set("n", shorten(p.n, MAX_NAME));
  if (p.k) q.set("k", p.k);
  if (p.ic) q.set("ic", p.ic);
  if (p.co) q.set("co", p.co);
  if (p.no) q.set("no", shorten(p.no, MAX_NOTE));
  const base = location.href.replace(/[#?].*$/, "");
  // URLSearchParams writes spaces as "+"; %20 survives more chat apps' link detection
  return base + "#" + q.toString().replace(/\+/g, "%20");
}

// ---------------------------------------------------------------- parse + validate
/** Returns {ok:true, p} or {ok:false, why}. Never throws. */
export function parseHash(hash) {
  try {
    const raw = String(hash || "").replace(/^#/, "");
    if (!/(^|&)pin=/.test(raw)) return { ok: false, why: "none" };
    if (raw.length > MAX_HASH) return { ok: false, why: "This shared link is too long to be a real pin link, so it was ignored." };
    const q = new URLSearchParams(raw);
    const v = q.get("pin");
    if (v !== String(VERSION)) return { ok: false, why: /^\d+$/.test(v || "") && +v > VERSION
      ? "This pin was shared from a newer version of the map. Update the app (Settings → What's new → Get latest version), then open the link again."
      : "This shared link isn't in a format the map understands." };
    const t = q.get("t");
    if (!TYPES[t]) return { ok: false, why: "This shared link is damaged (unknown pin type)." };
    const x = num(q.get("x")), y = num(q.get("y"));
    if (!(x >= 0 && x <= 1024 && y >= 0 && y <= 1024)) return { ok: false, why: "This shared link has an impossible map position, so it was ignored." };
    const p = { t, x, y };
    const id = q.get("id");
    if (t === "m" || t === "b") {
      if (!id || !/^[A-Za-z0-9_-]{1,40}$/.test(id)) return { ok: false, why: "This shared link is damaged (bad item id)." };
      p.id = id;
    }
    const n = clean(q.get("n"), MAX_NAME); if (n == null) return { ok: false, why: "This shared link's name is too long, so it was ignored." };
    p.n = n;
    const k = q.get("k"); if (t === "m" && k && /^[a-z_]{1,30}$/.test(k)) p.k = k;
    if (t === "c") {
      const ic = q.get("ic"); p.ic = PIN_ICONS.includes(ic) ? ic : "📌";
      const co = q.get("co"); p.co = /^#[0-9a-fA-F]{6}$/.test(co || "") ? co.toLowerCase() : "#ffb703";
      if (q.has("no")) { const no = clean(q.get("no"), MAX_NOTE, false); if (no == null) return { ok: false, why: "This shared link's note is too long, so it was ignored." }; if (no) p.no = no; }
    }
    return { ok: true, p };
  } catch {
    return { ok: false, why: "This shared link couldn't be read." };
  }
}

// ---------------------------------------------------------------- send
/** Native share sheet → clipboard → manual copy box. Resolves to "shared" | "cancelled" | "copied" | "manual". */
export async function sendLink(url, title, text) {
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return "shared"; }
    catch (e) { if (e && e.name === "AbortError") return "cancelled"; /* otherwise fall through to copying */ }
  }
  try {
    if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
    await navigator.clipboard.writeText(url);
    toast("Link copied — paste it into a message.");
    return "copied";
  } catch {
    await manualCopy(url);
    return "manual";
  }
}
function manualCopy(url) {
  return modal(`<p><b>Copy this link</b></p><p class="muted">Your browser didn't allow automatic copying. Select the link and copy it.</p>
    <textarea id="shareUrl" readonly rows="4" style="width:100%;font-size:.9rem">${esc(url)}</textarea>
    <div class="row grow" style="margin-top:12px"><button class="btn" data-v="copy">Copy</button><button class="btn primary" data-v="done">Done</button></div>`,
  (box, done) => {
    const ta = box.querySelector("#shareUrl"); setTimeout(() => { ta.focus(); ta.select(); }, 50);
    box.querySelector('[data-v="copy"]').onclick = () => { ta.focus(); ta.select(); let ok = false; try { ok = document.execCommand("copy"); } catch {} toast(ok ? "Link copied" : "Select the text and use your phone's Copy"); };
    box.querySelector('[data-v="done"]').onclick = () => done(true);
  });
}
const msg = (name) => ({ title: `Leonida Map pin: ${name}`, text: `I found this on Kris's Leonida Map: ${name}` });

export function shareMarker(m) {
  const url = buildLink({ t: "m", id: m.id, x: m.x, y: m.y, n: m.n, k: m.k });
  const { title, text } = msg(m.n); return sendLink(url, title, text);
}
export function shareBuilding(id, name, x, y) {
  const url = buildLink({ t: "b", id, x, y, n: name });
  const { title, text } = msg(name); return sendLink(url, title, text);
}
/** Custom pin: say what the link will contain, and let Kris choose whether his note goes in. */
export async function shareCustom(c) {
  const hasNote = !!(c.note && c.note.trim());
  const ok = await modal(`<p><b>Share “${esc(c.name)}”</b></p>
    <p class="muted">Anyone who gets the link can read what's in it: the pin's <b>name</b>, icon, colour and position on the map. Nothing else from your app is included — no progress, lists, other pins or device details.</p>
    ${hasNote ? `<label class="toggle" style="margin:10px 0">Include my note <input type="checkbox" id="incNote"></label>
      <div class="card small muted" style="white-space:pre-wrap">${esc(shorten(c.note, MAX_NOTE))}</div>
      ${[...c.note.trim()].length > MAX_NOTE ? `<p class="muted">Only the first ${MAX_NOTE} characters would be sent.</p>` : ""}` : ""}
    <div class="row grow" style="margin-top:12px"><button class="btn" data-v="0">Cancel</button><button class="btn primary" data-v="1">${SHARE_SVG}<span>Share link</span></button></div>`,
  (box, done) => box.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => done(b.dataset.v === "1" ? { note: !!box.querySelector("#incNote")?.checked } : null))));
  if (!ok) return "cancelled";
  const url = buildLink({ t: "c", x: c.x, y: c.y, n: c.name, ic: PIN_ICONS.includes(c.icon) ? c.icon : "📌", co: /^#[0-9a-f]{6}$/i.test(c.colour || "") ? c.colour : "#ffb703", no: ok.note ? c.note : "" });
  const { title, text } = msg(c.name); return sendLink(url, title, text);
}
/** Dropped pin (long-press): an exact spot with an optional name. */
export async function shareSpot(x, y) {
  const def = `Spot in ${districtAt(x, y) || "Leonida"}`;
  const name = await modal(`<p><b>Share this exact spot</b></p>
    <label>Name (optional — anyone with the link can read it)<input type="text" id="spotName" maxlength="${MAX_NAME}" value="${esc(def)}"></label>
    <div class="row grow" style="margin-top:12px"><button class="btn" data-v="0">Cancel</button><button class="btn primary" data-v="1">${SHARE_SVG}<span>Share link</span></button></div>`,
  (box, done) => box.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => done(b.dataset.v === "1" ? (box.querySelector("#spotName").value.trim() || def) : null))));
  if (name == null) return "cancelled";
  const url = buildLink({ t: "p", x, y, n: name });
  const { title, text } = msg(name); return sendLink(url, title, text);
}

// ---------------------------------------------------------------- receive
let current = null;   // {p, real, bmeta, revealed, marker}
let pinMarker = null;

/** Called at start-up and on hashchange. Returns true if a share link was handled. */
export async function receiveFromHash() {
  const res = parseHash(location.hash);
  if (!res.ok && res.why === "none") return false;
  // drop the hash so the pin details don't stay in the address bar or history
  try { history.replaceState(history.state, "", location.href.replace(/#.*$/, "")); } catch {}
  if (!res.ok) { badLink(res.why); return true; }
  await showShared(res.p);
  return true;
}

function badLink(why) {
  openPage({ title: "🔗 Shared link", state: "peek", key: "share-bad", render: (el) => {
    el.append(h(`<div class="stack"><div class="warnbox">${esc(why)}</div><p class="muted">The map works as normal. Ask whoever sent it to share the pin again.</p>
      <button class="btn primary" id="sbOk" style="width:100%">OK</button></div>`));
    el.querySelector("#sbOk").onclick = () => closeAll();
  } });
}

async function spoilerHidden(p, real) {
  if (p.t !== "m" || !real) return false;
  const lvl = S().settings.spoiler || 0;
  if (D.kinds[real.k]?.group === "secrets") return lvl < 1;           // secrets & easter eggs count as light spoilers
  if ((D.kinds[real.k]?.spoiler || 0) > lvl) return true;              // quests (they name chapters and missions)
  if (real.k === "event") {                                            // random events: use the flash card's spoiler level
    try { const card = (await loadDeck("events")).find((c) => (c.mapPins || []).includes(real.id)); return (card?.spoiler ?? 0) > lvl; } catch { return false; }
  }
  return false;
}

export async function showShared(p) {
  dismiss(false);
  let real = null, bmeta = null, unmatched = false;
  if (p.t === "m") { real = D.byId.get(p.id) || null; unmatched = !real; }
  if (p.t === "b") { bmeta = (await loadBuildingMeta())[p.id] || null; unmatched = !bmeta; }
  const x = real ? real.x : bmeta ? bmeta.x : p.x, y = real ? real.y : bmeta ? bmeta.y : p.y;
  current = { p, real, bmeta, unmatched, x, y, revealed: !(await spoilerHidden(p, real)) };
  drawShared();
  openCard(); // open first, so the fly-to keeps the pin above the card
  flyTo(x, y, p.t === "b" ? 8.2 : 7.8);
}

function displayName() {
  const { p, real, bmeta } = current;
  if (real) return real.n;
  if (bmeta) return (bmeta.name && bmeta.name !== "?" ? bmeta.name : "") || (bmeta.type === "house" ? "Unnamed house" : "Unnamed building");
  return p.n || (p.t === "p" ? "Shared spot" : "Shared pin");
}
function pinIcon() {
  const { p, real } = current;
  if (!current.revealed) return "🔗";
  if (p.t === "c") return p.ic;
  if (p.t === "b") return "🏠";
  if (real) return D.kinds[real.k]?.icon || "📍";
  return "📍";
}

function drawShared() {
  const { p, real, x, y, revealed } = current;
  // 1) the big temporary shared pin (HTML, pulsing ring) — never part of the user's own markers
  const el = document.createElement("div");
  el.className = "shared-pin"; el.setAttribute("role", "button"); el.setAttribute("aria-label", "Shared pin — open details");
  const dot = document.createElement("div"); dot.className = "sp-dot"; dot.textContent = pinIcon();
  if (p.t === "c" && revealed) dot.style.background = p.co;
  const ring = document.createElement("div"); ring.className = "sp-ring";
  const lbl = document.createElement("div"); lbl.className = "sp-lbl"; lbl.textContent = "Shared";
  el.append(ring, dot, lbl);
  el.addEventListener("click", (e) => { e.stopPropagation(); openCard(); });
  pinMarker = new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat(ll(x, y)).addTo(map);
  // 2) temporarily reveal the real item even if filters / hide-found would hide it (settings untouched)
  const src = map.getSource("shared-real");
  if (src) src.setData(real && revealed ? { type: "FeatureCollection", features: [{ type: "Feature", properties: { k: real.k }, geometry: { type: "Point", coordinates: ll(real.x, real.y) } }] } : EMPTY);
  if (map.getLayer("shared-bld")) map.setFilter("shared-bld", ["==", ["get", "id"], p.t === "b" && current.bmeta ? p.id : "__none"]);
  if (map.getLayer("shared-bld-line")) map.setFilter("shared-bld-line", ["==", ["get", "id"], p.t === "b" && current.bmeta ? p.id : "__none"]);
}
const EMPTY = { type: "FeatureCollection", features: [] };
const ll = (x, y) => toLL(x, y);

/** Remove only the temporary shared pin. Never touches saved pins, progress or settings. */
export function dismiss(closeSheet = true) {
  pinMarker?.remove(); pinMarker = null;
  map?.getSource("shared-real")?.setData(EMPTY);
  if (map?.getLayer("shared-bld")) { map.setFilter("shared-bld", ["==", ["get", "id"], "__none"]); map.setFilter("shared-bld-line", ["==", ["get", "id"], "__none"]); }
  const was = current; current = null;
  if (closeSheet && was && isOpen() && topKey() === "share") closeAll();
}
export const sharedNow = () => current;

function openCard() {
  if (!current) return;
  openPage({ title: "🔗 Shared with you", state: "half", key: "share", render: renderCard });
}

async function renderCard(el) {
  if (!current) { el.append(h(`<p class="muted">This shared pin was dismissed.</p>`)); return; }
  const c = current, { p, real, bmeta, x, y } = c;
  const [gx, gy] = toGame(x, y);
  const district = (real && (real.dist || real.a)) || bmeta?.district || districtAt(x, y) || "—";
  const kindName = real ? D.kinds[real.k]?.name || real.k : p.k && D.kinds[p.k] ? D.kinds[p.k].name : null;
  const what = { m: "A map marker", b: "A building", c: "Someone's own pin", p: "An exact spot on the map" }[p.t];

  if (!c.revealed) {
    el.append(h(`<div class="stack">
      <div class="shared-head"><span class="badge pink">🔗 Shared pin</span></div>
      <p class="big"><b>Shared pin — tap to reveal details</b></p>
      <p class="muted">Its spot is shown on the map. Your spoiler setting hides what it is (it's a secret or a story-linked event), so its name, description and any note stay hidden until you choose.</p>
      <button class="btn primary" id="spReveal" style="width:100%">👁 Reveal details</button>
      <div class="row grow"><button class="btn" id="spSave">📌 Save to my pins</button><button class="btn" id="spDismiss">✕ Dismiss</button></div>
      <p class="prov">This pin came from a shared link. Nothing has been added to your map, progress or settings.</p></div>`));
    el.querySelector("#spReveal").onclick = () => { c.revealed = true; pinMarker?.remove(); drawShared(); openCardRefresh(); };
    el.querySelector("#spSave").onclick = () => saveCopy();
    el.querySelector("#spDismiss").onclick = () => dismiss(true);
    return;
  }

  let statusHtml = "";
  if (p.t === "b" && bmeta) {
    const { STATUS_TXT } = await import("./details.js");
    const [label, , why] = STATUS_TXT[bmeta.status] || STATUS_TXT.unknown;
    const sw = bmeta.status === "closed" ? "sw-blue" : bmeta.status === "likely" ? "sw-likely" : bmeta.status === "unknown" ? "sw-unk" : bmeta.status === "confirmed" ? "sw-conf" : "sw-rep";
    statusHtml = `<div class="legend-item"><span class="swatch ${sw}"></span><div><b>${esc(label)}</b><div class="muted">${esc(why)}</div></div></div>`;
  }
  const note = p.t === "c" && p.no ? p.no : "";
  el.append(h(`<div class="stack">
    <div class="shared-head"><span class="badge pink">🔗 From a shared link</span>${kindName ? `<span class="badge">${esc(kindName)}</span>` : ""}</div>
    <div class="row" style="align-items:center;gap:12px"><span class="sp-dot sp-inline" ${p.t === "c" ? `style="background:${esc(p.co)}"` : ""}>${esc(pinIcon())}</span>
      <b style="font-size:1.3rem" id="spName"></b></div>
    ${c.unmatched ? `<div class="flagbox">The original ${p.t === "b" ? "building" : "marker"} couldn't be matched exactly — the map data may have changed since it was shared. It's shown at the shared position with the shared name.</div>` : ""}
    ${statusHtml}
    ${real?.d ? `<div class="card">${esc(real.d)}</div>` : ""}
    ${note ? `<div class="card"><b>Note included with the link:</b><div id="spNote" style="white-space:pre-wrap;margin-top:4px"></div></div>` : ""}
    <dl class="kv"><dt>What</dt><dd>${esc(what)}</dd><dt>District</dt><dd>${esc(district)}</dd><dt>Coordinates</dt><dd>${gx}, ${gy} <span class="muted">(game units)</span></dd></dl>
    <div class="row grow"><button class="btn primary" id="spSave">📌 Save to my pins</button><button class="btn" id="spList">➕ Add to a list</button></div>
    ${real || bmeta ? `<button class="btn" id="spOpen" style="width:100%">Open the full ${real ? "marker" : "building"} card (favourite, note, found…)</button>` : ""}
    <button class="btn" id="spDismiss" style="width:100%">✕ Dismiss shared pin</button>
    <p class="prov">This pin came from a shared link. Nothing has been added to your map, progress or settings unless you tap a button above. It's shown even if your filters would normally hide it.</p>
  </div>`));
  // untrusted text goes in as text, never HTML
  el.querySelector("#spName").textContent = displayName();
  if (note) el.querySelector("#spNote").textContent = note;
  el.querySelector("#spSave").onclick = () => saveCopy();
  el.querySelector("#spList").onclick = () => addSharedToList();
  el.querySelector("#spDismiss").onclick = () => dismiss(true);
  el.querySelector("#spOpen")?.addEventListener("click", async () => {
    const d = await import("./details.js");
    if (real) d.openMarker(real, { fly: false }); else d.openBuildingById(p.id);
  });
}
function openCardRefresh() { import("./ui.js").then((u) => u.rerender()); }

function copyFields() {
  const { p, real, bmeta, x, y } = current;
  const name = displayName();
  if (p.t === "c") return { name: name || "Shared pin", note: p.no || "", icon: p.ic, colour: p.co, x, y };
  if (p.t === "m") return { name, note: "", icon: real ? D.kinds[real.k]?.icon || "📍" : "📍", colour: real ? D.kinds[real.k]?.colour || "#ff006e" : "#ff006e", x, y, ref: real ? real.id : undefined };
  if (p.t === "b") return { name, note: "", icon: "🏠", colour: "#ff5a5f", x, y, ref: bmeta ? p.id : undefined };
  return { name, note: "", icon: "📍", colour: "#ff006e", x, y };
}
/** Save a personal copy; asks before making a likely duplicate. Returns the saved/existing pin or null. */
export async function saveCopy() {
  if (!current) return null;
  const f = copyFields(), st = S();
  const dup = st.custom.find((c) => (f.ref && c.ref === f.ref) || (Math.abs(c.x - f.x) < 0.05 && Math.abs(c.y - f.y) < 0.05 && c.name === f.name));
  if (dup) {
    const again = await confirmBox(`You already have a saved pin here: “${dup.name}”. Save another copy?`, "Save another copy");
    if (!again) { toast("Kept your existing pin — nothing changed."); return dup; }
  }
  const c = { id: "c-" + uid(), name: f.name, note: f.note, icon: f.icon, colour: f.colour, size: 1, x: f.x, y: f.y, shared: true, ...(f.ref ? { ref: f.ref } : {}) };
  st.custom.push(c); save(true); emit("custom");
  (await import("./mine.js")).renderCustomMarkers(); // first personal pin: the pin layer may not be loaded yet
  toast(`Saved to your pins: ${c.name}`);
  return c;
}
async function addSharedToList() {
  const { p, real, bmeta } = current;
  const d = await import("./details.js");
  if (real) return d.addToList(real.id);
  if (bmeta) return d.addToList(p.id);
  // a custom/dropped pin needs a saved copy before a list can point at it
  if (!(await confirmBox("To add this to a list, it's first saved to your pins. OK?", "Save and add"))) return;
  const c = await saveCopy(); if (c) d.addToList(c.id);
}

/** Map layers for the temporary reveal (added with the other layers in map.js). */
export function addShareLayers(m, markerSize = 1) {
  if (m.getSource("shared-real")) return;
  m.addSource("shared-real", { type: "geojson", data: EMPTY });
  m.addLayer({ id: "shared-real", type: "symbol", source: "shared-real",
    layout: { "icon-image": ["concat", "k-", ["get", "k"]], "icon-size": 0.95 * markerSize, "icon-allow-overlap": true, "icon-ignore-placement": true } });
  m.addLayer({ id: "shared-bld", type: "fill", source: "bld", "source-layer": "buildings", filter: ["==", ["get", "id"], "__none"],
    paint: { "fill-color": ["match", ["get", "s"], 3, "#a3131b", 2, "#ff8a8f", 1, "#7c8796", -1, "#3b6fd8", "#7c8796"], "fill-opacity": 0.85 } });
  m.addLayer({ id: "shared-bld-line", type: "line", source: "bld", "source-layer": "buildings", filter: ["==", ["get", "id"], "__none"],
    paint: { "line-color": "#ff4fd8", "line-width": 4 } });
}
/** After a style switch the layers are rebuilt; redraw what was being shown. */
export function redrawShared() { if (current) { pinMarker?.remove(); drawShared(); } }
