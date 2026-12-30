import { D, dist, fmtDist } from "./data.js";
import { S, save, emit, uid } from "./store.js";
import { openPage, esc, h, toast, promptBox, rerender, confirmBox } from "./ui.js";
import * as F from "./filters.js";
import { markerList } from "./details.js";
import { bbox, centreUnits } from "./map.js";

export function open() {
  openPage({ title: "💎 Goodies & filters", state: "half", root: true, key: "goodies", render });
}

function render(el) {
  const e = F.enabled(), c = F.allCounts(), st = S();
  const isGoodies = sameSet(e, new Set(F.goodiesKinds()));
  el.append(h(`
    <div class="row grow">
      <button class="btn ${isGoodies ? "primary" : ""}" id="pGood">💎 Goodies</button>
      <button class="btn" id="pAll">Show all</button>
      <button class="btn" id="pNone">Hide all</button>
    </div>
    <div class="chips" style="margin-top:8px">
      <button class="chip" id="pComp">💯 100% items</button>
      <button class="chip" id="pQuest">📜 Quests</button>
      ${st.presets.map((p) => `<button class="chip" data-preset="${p.id}">⭐ ${esc(p.name)}</button>`).join("")}
      <button class="chip" id="pSave">＋ Save current as preset</button>
      ${st.presets.length ? `<button class="chip" id="pManage">Manage presets</button>` : ""}
    </div>
    <div class="row grow" style="margin:6px 0 4px"><button class="btn" id="inView">👁 List what's in view</button></div>
    <p class="muted">Goodies = collectibles, money & loot, secrets, standout vehicles, weapons, activities, crime/robbery jobs and random-event areas — no shops, food, transport or services. Counts are found / total in the bundled data.</p>
    <div id="miss"></div><div id="groups"></div>`));
  import("./upgrades.js").then((u) => { const b = el.querySelector("#miss"); if (b && !b.childNodes.length) u.summaryCard(b); });
  const groups = el.querySelector("#groups");
  for (const g of D.groups) {
    const ks = g.kinds; const onN = ks.filter((k) => e.has(k)).length;
    const gf = ks.reduce((a, k) => a + (c[k]?.[0] || 0), 0), gt = ks.reduce((a, k) => a + (c[k]?.[1] || 0), 0);
    const trackable = ks.some((k) => D.kinds[k].trackable);
    const box = h(`<div class="card" style="margin:8px 0;padding:6px 12px">
      <div class="group-head"><span style="font-size:1.4rem">${g.icon}</span><button class="gname">${esc(g.name)}<br><span class="muted">${trackable ? `${gf} / ${gt} found` : `${gt} places`} · ${onN}/${ks.length} shown</span></button>
      <button class="sw ${onN === ks.length ? "on" : onN ? "part" : ""}" aria-label="Show or hide ${esc(g.name)}"></button></div>
      <div class="cats" hidden></div></div>`).firstChild;
    const cats = box.querySelector(".cats");
    box.querySelector(".gname").onclick = () => { cats.hidden = !cats.hidden; open_[g.key] = !cats.hidden; };
    if (open_[g.key]) cats.hidden = false;
    box.querySelector(".sw").onclick = () => { F.toggleGroup(g.key); rerender(); };
    for (const k of ks) {
      const kd = D.kinds[k], [f, t] = c[k] || [0, 0];
      const row = h(`<div class="cat-row"><span style="font-size:1.25rem">${kd.icon}</span>
        <button class="cname">${esc(kd.name)}<br><span class="muted">${kd.trackable ? `${f} / ${t} found` : `${t}`}${kd.completion ? " · 100%" : ""}</span></button>
        <button class="chip" data-only>Only</button><button class="sw ${e.has(k) ? "on" : ""}" aria-label="Show ${esc(kd.name)}"></button></div>`).firstChild;
      row.querySelector(".sw").onclick = () => { F.toggleKind(k); rerender(); };
      row.querySelector("[data-only]").onclick = () => { F.only(k); toast(`Only ${kd.name}`); rerender(); };
      row.querySelector(".cname").onclick = () => categoryList(k);
      cats.append(row);
    }
    groups.append(box);
  }
  el.querySelector("#pGood").onclick = () => { F.applyGoodies(); toast("Goodies preset on"); rerender(); };
  el.querySelector("#pAll").onclick = () => { F.showAll(); rerender(); };
  el.querySelector("#pNone").onclick = () => { F.hideAll(); rerender(); };
  el.querySelector("#pComp").onclick = () => { F.applyCompletion(); toast("Showing 100% completion items"); rerender(); };
  el.querySelector("#pQuest").onclick = () => { F.applyQuests(); toast("Showing quests & side jobs"); rerender(); };
  el.querySelector("#inView").onclick = inView;
  el.querySelector("#pSave").onclick = async () => {
    const name = await promptBox("Preset name", "My filter"); if (!name) return;
    st.presets.push({ id: uid(), name, kinds: [...F.enabled()] }); save(); emit("presets"); rerender();
  };
  el.querySelectorAll("[data-preset]").forEach((b) => (b.onclick = () => { const p = st.presets.find((x) => x.id === b.dataset.preset); F.setEnabled(new Set(p.kinds)); toast(`Preset: ${p.name}`); rerender(); }));
  el.querySelector("#pManage")?.addEventListener("click", managePresets);
}
const open_ = {};
const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

function categoryList(k) {
  const kd = D.kinds[k];
  openPage({ title: `${kd.icon} ${kd.name}`, state: "full", render: (el) => {
    const c0 = centreUnits();
    const items = D.markers.filter((m) => m.k === k).sort((a, b) => dist(c0, [a.x, a.y]) - dist(c0, [b.x, b.y]));
    const [f, t] = F.allCounts()[k] || [0, 0];
    el.append(h(`<p class="muted">${kd.trackable ? `${f} of ${t} found. ` : ""}Nearest to the map centre first. Tap to fly there.</p>
      <div class="row grow"><button class="btn" id="onlyThis">Show only this on map</button></div>`));
    el.querySelector("#onlyThis").onclick = () => { F.only(k); toast(`Only ${kd.name}`); };
    el.append(markerList(items, (o) => fmtDist(dist(c0, [o.x, o.y]))));
  } });
}

function inView() {
  const [x0, y0, x1, y1] = bbox(), c0 = centreUnits(), e = F.enabled();
  const items = D.markers.filter((m) => e.has(m.k) && m.x >= x0 && m.x <= x1 && m.y >= y0 && m.y <= y1)
    .sort((a, b) => dist(c0, [a.x, a.y]) - dist(c0, [b.x, b.y]));
  openPage({ title: `In view (${items.length})`, state: "full", render: (el) => {
    el.append(h(`<p class="muted">Markers of the shown categories on screen now, nearest the centre first.</p>`));
    el.append(markerList(items, (o) => fmtDist(dist(c0, [o.x, o.y]))));
  } });
}

function managePresets() {
  openPage({ title: "Presets", state: "half", render: (el) => {
    const st = S();
    el.append(h(`<p class="muted">The built-in Goodies preset can't be deleted.</p>`));
    for (const p of st.presets) {
      const row = h(`<div class="row" style="border-bottom:1px solid var(--line);padding:8px 0"><b style="flex:1">${esc(p.name)}</b><span class="muted">${p.kinds.length} categories</span>
        <button class="btn" data-r>Rename</button><button class="btn danger" data-d>Delete</button></div>`).firstChild;
      row.querySelector("[data-r]").onclick = async () => { const n = await promptBox("Rename preset", p.name); if (n) { p.name = n; save(); rerender(); } };
      row.querySelector("[data-d]").onclick = async () => { if (await confirmBox(`Delete preset “${p.name}”?`, "Delete", true)) { st.presets = st.presets.filter((x) => x !== p); save(); rerender(); } };
      el.append(row);
    }
  } });
}
