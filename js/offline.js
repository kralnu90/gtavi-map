// Offline map packs: deliberate download into Cache Storage, resumable,
// delta-updatable (per-file hashes), deletable. Separate from progress.
import { S, save, emit } from "./store.js";
import { setRasterMax } from "./map.js";

let index = null;
export async function packIndex() {
  if (index) return index;
  try { index = await (await fetch("data/packs/index.json")).json(); } catch { index = {}; }
  return index;
}
export const packState = (id) => S().packs[id];
export function installed(id) { const p = S().packs[id]; return !!(p && p.complete); }

export function computeRasterMax() {
  if (installed("night-detailed") && (S().settings.style === "night" || installed("day"))) return 7;
  if (!navigator.onLine && (installed("night-compact"))) return S().settings.style === "day" && installed("day") ? 7 : 6;
  return 7;
}
export async function packsReady() { await packIndex(); return { rasterMax: computeRasterMax() }; }
export function initOffline() {
  const upd = () => setRasterMax(computeRasterMax());
  window.addEventListener("online", upd); window.addEventListener("offline", upd);
}

let running = null;
export const isRunning = () => running;
export function stop() { if (running) running.stop = true; }

/** Download (or resume / update) a pack. onProgress({done,total,bytes,totalBytes,failed}) */
export async function download(id, onProgress) {
  if (running) throw new Error("Another download is running");
  const job = (running = { id, stop: false });
  try {
    const man = await (await fetch(`data/packs/${id}.json`, { cache: "no-store" })).json();
    const st = (S().packs[id] ??= { files: {}, complete: false });
    const cache = await caches.open("pack-" + id);
    const want = new Map(man.files.map(([p, size, hash]) => [p, { size, hash }]));
    // drop files no longer in the pack (delta update)
    for (const p of Object.keys(st.files)) if (!want.has(p)) { await cache.delete(p); delete st.files[p]; }
    const todo = man.files.filter(([p, , hash]) => st.files[p] !== hash);
    let done = man.files.length - todo.length, bytes = man.files.filter(([p, , h]) => st.files[p] === h).reduce((a, f) => a + f[1], 0), failed = 0;
    const totalBytes = man.bytes, total = man.files.length;
    st.complete = false; save();
    onProgress?.({ done, total, bytes, totalBytes, failed });
    let i = 0, lastSave = Date.now();
    const worker = async () => {
      while (i < todo.length && !job.stop) {
        const [p, size, hash] = todo[i++];
        let ok = false;
        for (let attempt = 0; attempt < 3 && !ok && !job.stop; attempt++) {
          try {
            const r = await fetch(p + "?v=" + hash, { cache: "no-store" });
            if (!r.ok) throw new Error(r.status);
            await cache.put(p, new Response(await r.blob(), { headers: { "content-type": r.headers.get("content-type") || "" } }));
            st.files[p] = hash; ok = true;
          } catch { await new Promise((res) => setTimeout(res, 600 * (attempt + 1))); }
        }
        if (ok) { done++; bytes += size; } else if (!job.stop) failed++;
        if (Date.now() - lastSave > 1500) { save(true); lastSave = Date.now(); }
        onProgress?.({ done, total, bytes, totalBytes, failed });
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    st.complete = !job.stop && failed === 0 && done === total;
    st.version = man.version; st.bytes = totalBytes; st.count = total;
    if (st.complete) st.date = new Date().toISOString();
    save(true); emit("packs");
    setRasterMax(computeRasterMax());
    return { complete: st.complete, failed, stopped: job.stop };
  } finally { running = null; }
}

export async function remove(id) {
  await caches.delete("pack-" + id);
  delete S().packs[id]; save(true); emit("packs");
  setRasterMax(computeRasterMax());
}

export async function storageInfo() {
  const out = { persisted: null, usage: null, quota: null };
  try { out.persisted = await navigator.storage?.persisted?.(); } catch {}
  try { const e = await navigator.storage?.estimate?.(); out.usage = e?.usage; out.quota = e?.quota; } catch {}
  return out;
}
export async function requestPersist() { try { return await navigator.storage.persist(); } catch { return false; } }
export const mb = (b) => (b == null ? "?" : b >= 1e9 ? (b / 1e9).toFixed(2) + " GB" : (b / 1e6).toFixed(1) + " MB");

/** Newer pack version on the server than what's installed? */
export async function updatesAvailable() {
  const idx = await packIndex(); const out = [];
  for (const [id, p] of Object.entries(idx)) { const s = S().packs[id]; if (s?.complete && s.version !== p.version) out.push(id); }
  return out;
}
