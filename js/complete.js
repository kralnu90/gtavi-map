import { D } from "./data.js";
import { S, save, emit, safetyCopy } from "./store.js";
import { openPage, esc, h, toast, rerender, confirmBox } from "./ui.js";
import { allCounts, invalidateCounts, only } from "./filters.js";
import { markerList } from "./details.js";

export function open() { openPage({ title: "💯 100% checklist", state: "full", root: true, key: "complete", render }); }

function pct(f, t) { return t ? Math.round((f / t) * 1000) / 10 : 0; }
function bar(f, t) { return `<div class="bar"><i style="width:${t ? (100 * f) / t : 0}%"></i></div>`; }

function render(el) {
  invalidateCounts();
  const c = allCounts();
  const comp = Object.values(D.kinds).filter((k) => k.completion);
  const extra = Object.values(D.kinds).filter((k) => k.trackable && !k.completion && k.group !== "quests");
  const quests = Object.values(D.kinds).filter((k) => k.group === "quests");
  const sum = (ks) => ks.reduce((a, k) => [a[0] + (c[k.key]?.[0] || 0), a[1] + (c[k.key]?.[1] || 0)], [0, 0]);
  const [cf, ct] = sum(comp), [ef, et] = sum(extra), [qf, qt] = sum(quests);
  el.append(h(`
    <div class="card"><div class="row"><b style="flex:1;font-size:1.3rem">Completion items</b><b style="font-size:1.6rem;color:var(--accent)">${pct(cf, ct)}%</b></div>
      ${bar(cf, ct)}<p class="muted">${cf} of ${ct} — only the 100%-checklist categories that Open GTA 6 Map tracks (its list follows gta.wiki's “100% Completion” article). Story missions, challenges and anything without map locations aren't counted, so this isn't the game's own %.</p></div>
    <div id="miss" style="margin-top:12px"></div>
    <h3>Completion categories</h3><div id="comp"></div>
    <div class="card" style="margin-top:16px"><div class="row"><b style="flex:1">📜 Quests & side jobs</b><b>${pct(qf, qt)}%</b></div>${bar(qf, qt)}
      <p class="muted">${qf} of ${qt} done — side missions, vehicle requests, Bret's target decks and Wyman's car parts that Open GTA 6 Map has located. Not every quest in the game is on the map. Bret's target decks also count toward 100%.</p></div>
    <h3>Quests & side jobs</h3><div id="quests"></div>
    <div class="card" style="margin-top:16px"><div class="row"><b style="flex:1">Optional goodies</b><b>${pct(ef, et)}%</b></div>${bar(ef, et)}
      <p class="muted">${ef} of ${et} — other trackable pins (loot boxes, safes, vehicles, events…). Not part of 100%.</p></div>
    <h3>Optional goodies</h3><div id="extra"></div>`));
  const rows = (box, ks) => {
    for (const k of ks.sort((a, b) => a.name.localeCompare(b.name))) {
      const [f, t] = c[k.key] || [0, 0];
      const r = h(`<div style="padding:10px 0;border-bottom:1px solid var(--line)">
        <div class="row"><span style="font-size:1.3rem">${k.icon}</span><button class="cname" style="flex:1;background:none;border:0;text-align:left;font-size:1rem;min-height:44px"><b>${esc(k.name)}</b></button>
          <span>${f} / ${t}</span><b style="width:4.2em;text-align:right">${pct(f, t)}%</b></div>${bar(f, t)}</div>`).firstChild;
      r.querySelector(".cname").onclick = () => kindPage(k);
      box.append(r);
    }
  };
  import("./upgrades.js").then((u) => { const b = el.querySelector("#miss"); if (b && !b.childNodes.length) u.summaryCard(b); });
  rows(el.querySelector("#comp"), comp.filter((k) => k.group !== "quests").concat(comp.filter((k) => k.group === "quests"))); rows(el.querySelector("#extra"), extra); rows(el.querySelector("#quests"), quests);
}

function kindPage(k) {
  openPage({ title: `${k.icon} ${k.name}`, state: "full", render: (el) => {
    const st = S(), items = D.markers.filter((m) => m.k === k.key);
    const left = items.filter((m) => !st.found[m.id]), done = items.filter((m) => st.found[m.id]);
    const q = k.group === "quests", F = q ? "done" : "found";
    el.append(h(`<div class="row grow"><button class="btn" id="show">Show only on map</button><button class="btn" id="all">Mark all ${F}</button></div>
      <h4>Not ${F} (${left.length})</h4><div id="l"></div><h4>${q ? "Done" : "Found"} (${done.length})</h4><div id="d"></div>`));
    el.querySelector("#l").append(markerList(left)); el.querySelector("#d").append(markerList(done));
    el.querySelector("#show").onclick = () => { only(k.key); toast(`Only ${k.name}`); };
    el.querySelector("#all").onclick = async () => {
      if (!left.length) return;
      if (!(await confirmBox(`Mark all ${left.length} ${k.name} as ${F}?`, "Mark all"))) return;
      safetyCopy("before mark-all " + k.key);
      const t = Date.now(); for (const m of left) st.found[m.id] = t;
      save(true); emit("found"); rerender();
      toast(`Marked ${left.length} ${F}`, { label: "Undo", run: () => { for (const m of left) delete st.found[m.id]; save(true); emit("found"); rerender(); } });
    };
  } });
}
