// Kris's personal state: settings + progress. Kept apart from bundled reference
// data (keyed by stable ids), so data updates never overwrite ticks and notes.
const KEY = "lm.user.v1";
const SAFETY = "lm.safety.v1";

export const DEFAULT_SETTINGS = {
  labels: true,            // district labels
  names: "selected",       // marker names: off | selected | always
  markerSize: 1,           // 0.7 .. 2
  buildings: "all",        // all | enterable | off
  enterHighlight: true,
  bTypes: null,            // null = all building types
  rails: false,            // transit lines overlay
  style: "night",          // night | day
  restore: true,           // open where I left off
  foundMode: "dim",        // hide | dim | show
  spoiler: 0,              // 0 none, 1 light, 2 story
  console: "ps5",          // ps5 | xbox
  textScale: 1,
  sameDistrict: false,     // Next nearby within current district
  spoilerLight: true,      // missables/story: hide item names until tapped, show only the mission names needed
  missOnly: false,         // map: show missable pins only (category filters are kept, not changed)
};

export function blank() {
  return {
    v: 1,
    settings: { ...DEFAULT_SETTINGS },
    found: {}, visited: {}, looted: {}, fav: {}, notes: {},
    custom: [],            // {id,name,note,icon,colour,size,x,y}
    lists: [],             // {id,name,items:[{id,done}] , route?:bool}
    garage: {},            // markerId -> {owned,wanted,found,note}
    cards: {},             // cardId -> {know:bool|undefined, fav:bool}
    upg: {},               // upgrade/missable item id -> time ticked done
    story: null,           // story checkpoint id: the next mission not started yet
    presets: [],           // {id,name,kinds:[...]}
    filters: null,         // array of enabled kinds (null => Goodies default)
    view: null,            // {c:[x,y], z, sel}
    packs: {},             // packId -> {version, date, files:{path:hash}}
    seenVersion: null,
  };
}

let state = load();
const listeners = new Set();

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.v === 1) {
      const b = blank();
      return { ...b, ...s, settings: { ...b.settings, ...(s.settings || {}) } };
    }
  } catch (e) { console.warn("state load failed", e); }
  return blank();
}

let saveTimer = null;
export function save(now = false) {
  clearTimeout(saveTimer);
  const go = () => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { console.error("save failed", e); }
  };
  if (now) go(); else saveTimer = setTimeout(go, 250);
}
window.addEventListener("pagehide", () => save(true));
document.addEventListener("visibilitychange", () => { if (document.hidden) save(true); });

export const S = () => state;
export const settings = () => state.settings;

export function set(path, value) {
  const keys = path.split(".");
  let o = state;
  for (const k of keys.slice(0, -1)) o = o[k] ??= {};
  o[keys.at(-1)] = value;
  save();
  emit(path);
}
export function toggleFlag(bucket, id, on) {
  const b = state[bucket];
  const now = on ?? !b[id];
  if (now) b[id] = Date.now(); else delete b[id];
  save(); emit(bucket);
  return now;
}
export function emit(what) { for (const f of [...listeners]) f(what); } // copy: a listener may re-subscribe while we iterate
export function on(f) { listeners.add(f); return () => listeners.delete(f); }

// ---------- safety copies, backup, restore
export function safetyCopy(reason) {
  try { localStorage.setItem(SAFETY, JSON.stringify({ reason, at: new Date().toISOString(), state })); } catch {}
}
export function getSafety() { try { return JSON.parse(localStorage.getItem(SAFETY)); } catch { return null; } }

export function exportBackup(appVersion) {
  const { packs, ...rest } = state; // map packs are device storage, not progress
  return { kind: "kris-leonida-map-backup", app: appVersion, exported: new Date().toISOString(), data: rest };
}

export function diffBackup(b) {
  const d = b.data || {};
  const count = (o) => (o ? Object.keys(o).length : 0);
  const rows = [];
  for (const k of ["found", "visited", "looted", "fav", "notes", "garage", "cards", "upg"]) rows.push([k, count(state[k]), count(d[k])]);
  for (const k of ["custom", "lists", "presets"]) rows.push([k, (state[k] || []).length, (d[k] || []).length]);
  return rows;
}

export function applyBackup(b, mode) {
  const d = b.data;
  if (!d || typeof d !== "object") throw new Error("Not a backup file");
  safetyCopy("before restore");
  if (mode === "replace") {
    const packs = state.packs;
    state = { ...blank(), ...d, settings: { ...DEFAULT_SETTINGS, ...(d.settings || {}) }, packs };
  } else {
    for (const k of ["found", "visited", "looted", "fav", "notes", "garage", "cards", "upg"]) state[k] = { ...(state[k] || {}), ...(d[k] || {}) };
    if (!state.story && d.story) state.story = d.story;
    for (const k of ["custom", "lists", "presets"]) {
      const ids = new Set(state[k].map((x) => x.id));
      for (const x of d[k] || []) if (!ids.has(x.id)) state[k].push(x);
    }
  }
  save(true); emit("*");
}

export function resetProgress() {
  safetyCopy("before reset progress");
  state.found = {}; state.visited = {}; state.looted = {}; state.upg = {}; state.story = null;
  save(true); emit("*");
}
export function resetCards() { safetyCopy("before reset cards"); state.cards = {}; save(true); emit("*"); }
export function resetSettings() { safetyCopy("before reset settings"); state.settings = { ...DEFAULT_SETTINGS }; save(true); emit("*"); }
export function resetEverything() {
  safetyCopy("before reset everything");
  const packs = state.packs; state = blank(); state.packs = packs; save(true); emit("*");
}
export function restoreSafety() {
  const s = getSafety(); if (!s) return false;
  state = s.state; save(true); emit("*"); return true;
}
export const uid = () => Math.random().toString(36).slice(2, 10);
