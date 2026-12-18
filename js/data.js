// Bundled reference data (read-only) + helpers.
export const D = {
  markers: [], byId: new Map(), kinds: {}, groups: [], districts: [], labels: [],
  bmeta: null, cards: {}, version: null, stats: null, rails: null,
};

const j = (p) => fetch(p).then((r) => { if (!r.ok) throw new Error(p + " " + r.status); return r.json(); });

export async function loadCore() {
  const [markers, cats, dist, version, stats] = await Promise.all([
    j("data/markers.json"), j("data/categories.json"), j("data/districts.json"), j("data/version.json"), j("data/stats.json"),
  ]);
  D.markers = markers; D.kinds = cats.kinds; D.groups = cats.groups; D.version = version; D.stats = stats;
  D.districts = dist.districts; D.labels = dist.labels;
  for (const m of markers) D.byId.set(m.id, m);
  for (const k of Object.values(D.kinds)) k.total = 0;
  for (const m of markers) if (D.kinds[m.k]) D.kinds[m.k].total++;
}
export async function loadBuildingMeta() {
  if (!D.bmeta) D.bmeta = await j("data/buildings-meta.json");
  return D.bmeta;
}
export async function loadDeck(deck) {
  if (!D.cards[deck]) D.cards[deck] = await j(`data/cards/${deck}.json`);
  return D.cards[deck];
}
export async function loadRails() { if (!D.rails) D.rails = await j("data/rails.json"); return D.rails; }

// ---- coordinates: Open GTA 6 Map units (0..1024 square) laid over Web Mercator
export function toLL(x, y) {
  return [(x / 1024) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 1024))) * 180) / Math.PI];
}
export function fromLL(lng, lat) {
  const x = ((lng + 180) / 360) * 1024;
  const s = Math.sin((lat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 1024;
  return [x, y];
}
// game coordinates as Open GTA 6 Map defines them: x=(gx+16384)/32, y=(16384-gy)/32
export const toGame = (x, y) => [Math.round(x * 32 - 16384), Math.round(16384 - y * 32)];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); // map units
export const metres = (u) => u * 32; // 1 map unit = 32 game units (~metres)
export function fmtDist(u) { const m = metres(u); return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`; }

function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
    const [xi, yi] = ring[i], [xk, yk] = ring[k];
    if (yi > y !== yk > y && x < ((xk - xi) * (y - yi)) / (yk - yi) + xi) inside = !inside;
  }
  return inside;
}
export function districtAt(x, y) {
  for (const d of D.districts) for (const r of d.rings) if (inRing(x, y, r)) return d.name;
  return "";
}

// ---- forgiving search
export const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9$ ]+/g, " ").trim();
function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i;
    for (let k = 1; k <= b.length; k++) {
      cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
      best = Math.min(best, cur[k]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
export function wordScore(q, text) {
  // every query word must match a word in text (prefix, substring, or small typo)
  const words = text.split(" ");
  let score = 0;
  for (const qw of q.split(" ").filter(Boolean)) {
    let best = 0;
    for (const w of words) {
      if (w === qw) { best = 3; break; }
      if (w.startsWith(qw)) best = Math.max(best, 2.5);
      else if (qw.length >= 3 && w.includes(qw)) best = Math.max(best, 1.8);
      else if (qw.length >= 4) {
        const tol = qw.length >= 8 ? 2 : 1;
        if (lev(qw, w.slice(0, qw.length + tol), tol) <= tol) best = Math.max(best, 1.2);
      }
    }
    if (!best) return 0;
    score += best;
  }
  return score;
}
