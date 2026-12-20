import { D } from "./data.js";
import { S, set, save, emit } from "./store.js";

export function goodiesKinds() { return Object.values(D.kinds).filter((k) => k.goodie).map((k) => k.key); }
export function completionKinds() { return Object.values(D.kinds).filter((k) => k.completion).map((k) => k.key); }
export function enabled() {
  const f = S().filters;
  return new Set(f == null ? goodiesKinds() : f);
}
export function setEnabled(set_) { S().filters = [...set_]; save(); emit("filters"); }
export function toggleKind(k, on) { const e = enabled(); (on ?? !e.has(k)) ? e.add(k) : e.delete(k); setEnabled(e); }
export function toggleGroup(g, on) {
  const e = enabled(); const grp = D.groups.find((x) => x.key === g);
  const all = grp.kinds.every((k) => e.has(k));
  for (const k of grp.kinds) (on ?? !all) ? e.add(k) : e.delete(k);
  setEnabled(e);
}
export const only = (k) => setEnabled(new Set([k]));
export const showAll = () => setEnabled(new Set(Object.keys(D.kinds)));
export const hideAll = () => setEnabled(new Set());
export const applyGoodies = () => setEnabled(new Set(goodiesKinds()));
export const applyCompletion = () => setEnabled(new Set(completionKinds()));
export const questKinds = () => Object.values(D.kinds).filter((k) => k.group === "quests").map((k) => k.key);
export const applyQuests = () => setEnabled(new Set(questKinds()));

export function counts(kind) {
  const found = S().found; let f = 0, t = 0;
  for (const m of D.markers) if (m.k === kind) { t++; if (found[m.id]) f++; }
  return [f, t];
}
let countCache = null, countStamp = -1;
export function allCounts() {
  const stamp = Object.keys(S().found).length;
  if (countCache && stamp === countStamp) return countCache;
  const c = {}; const found = S().found;
  for (const m of D.markers) { const x = (c[m.k] ??= [0, 0]); x[1]++; if (found[m.id]) x[0]++; }
  countCache = c; countStamp = stamp; return c;
}
export function invalidateCounts() { countCache = null; }
