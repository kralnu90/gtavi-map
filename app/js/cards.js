import { D, loadDeck } from "./data.js";
import { S, save, emit, set } from "./store.js";
import { openPage, esc, h, toast, rerender, closeAll } from "./ui.js";
import { highlight, fitUnits } from "./map.js";

export const DECKS = [
  { id: "events", name: "Random Events", icon: "❗" },
  { id: "tips", name: "Tips & Tricks", icon: "💡" },
  { id: "cheats", name: "Cheat Codes", icon: "🎮" },
  { id: "wrestling", name: "Wrestling Moves", icon: "🤼" },
];
const ARROW = { U: "↑", D: "↓", L: "←", R: "→" };
const SPOIL = ["No story spoilers", "Light spoilers", "Story spoilers"];

export async function open() {
  await Promise.all(DECKS.map((d) => loadDeck(d.id)));
  openPage({ title: "🃏 Flash cards", state: "full", root: true, key: "cards", render: (el) => {
    const st = S();
    el.append(h(`<p class="muted">Spoiler level: <b>${SPOIL[st.settings.spoiler]}</b> (change in Settings). Every card shows its sources and confidence on the back.</p>
      <div class="sec-grid" style="margin-bottom:6px"><button class="sec-tile" id="oUpg"><span class="si">⭐</span><span class="sn">Permanent upgrades</span><span class="sp">Stats, guns, cars, cash</span></button>
      <button class="sec-tile" id="oMiss"><span class="si">⚠️</span><span class="sn">Missables checklist</span><span class="sp">In story order</span></button>
      <button class="sec-tile" id="oStory"><span class="si">📖</span><span class="sn">Where am I in the story?</span><span class="sp">Warnings before you miss out</span></button></div>`));
    const U = () => import("./upgrades.js");
    el.querySelector("#oUpg").onclick = () => U().then((u) => u.openDeck());
    el.querySelector("#oMiss").onclick = () => U().then((u) => u.openChecklist());
    el.querySelector("#oStory").onclick = () => U().then((u) => u.openStory());
    for (const d of DECKS) {
      const cards = D.cards[d.id].filter((c) => c.kind !== "info");
      const know = cards.filter((c) => st.cards[c.id]?.know === true).length;
      const b = h(`<button class="card" data-deck="${d.id}" style="width:100%;text-align:left;margin:10px 0"><div class="row"><span style="font-size:2rem">${d.icon}</span><b style="flex:1;font-size:1.15rem">${d.name}</b><span>${cards.length} cards</span></div>
        <div class="muted" style="margin:6px 0">Know it: ${know} / ${cards.length}</div><div class="bar"><i style="width:${cards.length ? (100 * know) / cards.length : 0}%"></i></div></button>`).firstChild;
      b.onclick = () => openDeck(d.id);
      el.append(b);
    }
  } });
}

export async function openDeck(deckId, startId) {
  const all = await loadDeck(deckId);
  const deck = DECKS.find((d) => d.id === deckId);
  const v = { f: { cat: "", who: "", conf: "", fav: false, learning: false, q: "" }, order: null, i: 0, flipped: false, showSpoilers: false, practice: null };
  const visible = () => {
    const st = S(), sp = st.settings.spoiler;
    let list = all.filter((c) => (v.showSpoilers || (c.spoiler ?? 0) <= sp));
    if (v.f.cat) list = list.filter((c) => c.category === v.f.cat || c.kind === "info");
    if (v.f.who) list = list.filter((c) => { const ch = (c.character || "").toLowerCase(), w = v.f.who.toLowerCase();
      return c.kind === "info" || ch.includes(w) || (w !== "both" && ch.startsWith("both")); });
    if (v.f.conf) list = list.filter((c) => (c.status || c.confidence || "").startsWith(v.f.conf));
    if (v.f.fav) list = list.filter((c) => st.cards[c.id]?.fav);
    if (v.f.learning) list = list.filter((c) => st.cards[c.id]?.know === false); // cards marked "Still learning"
    if (v.f.q) { const q = v.f.q.toLowerCase(); list = list.filter((c) => JSON.stringify(c).toLowerCase().includes(q)); }
    if (v.order) list = v.order.map((id) => list.find((c) => c.id === id)).filter(Boolean);
    return list;
  };
  if (startId) { const k = all.findIndex((c) => c.id === startId); if (k >= 0) { v.i = visible().findIndex((c) => c.id === startId); if (v.i < 0) { v.showSpoilers = true; v.i = visible().findIndex((c) => c.id === startId); } } }
  const cats = [...new Set(all.map((c) => c.category).filter(Boolean))];
  const hidden = all.filter((c) => (c.spoiler ?? 0) > S().settings.spoiler).length;

  openPage({ title: `${deck.icon} ${deck.name}`, state: "full", key: "deck:" + deckId, render: (el) => {
    const list = visible(); v.i = Math.max(0, Math.min(v.i, list.length - 1));
    const c = list[v.i], st = S(), cs = (c && st.cards[c.id]) || {};
    el.append(h(`
      <input type="search" id="cq" placeholder="Search this deck…" value="${esc(v.f.q)}">
      <div class="chips">
        <button class="chip ${v.order ? "on" : ""}" id="shuf">🔀 Shuffle</button>
        <button class="chip ${v.f.fav ? "on" : ""}" id="ffav">★ Favourites</button>
        <button class="chip ${v.f.learning ? "on" : ""}" id="flearn">📖 Still learning</button>
        ${cats.length > 1 ? cats.map((k) => `<button class="chip ${v.f.cat === k ? "on" : ""}" data-cat="${esc(k)}">${esc(k)}</button>`).join("") : ""}
        ${deckId === "wrestling" ? ["Jason", "Lucia", "Both"].map((w) => `<button class="chip ${v.f.who === w ? "on" : ""}" data-who="${w}">${w}</button>`).join("") : ""}
        ${["verified", "reported", "disputed"].map((k) => `<button class="chip ${v.f.conf === k ? "on" : ""}" data-conf="${k}">${k}</button>`).join("")}
      </div>
      ${hidden && !v.showSpoilers ? `<p class="muted">${hidden} card(s) hidden by your spoiler setting. <button class="chip" id="spo">Show them</button></p>` : ""}
      ${!c ? `<p class="muted">No cards match these filters.</p>` : `
      <div class="muted" style="text-align:center">${v.i + 1} / ${list.length} · tap card to flip, swipe for next</div>
      <div class="flash-wrap"><div class="flash ${v.flipped ? "flipped" : ""}" id="flash">
        <div class="face front">${front(c)}</div><div class="face back">${back(c)}</div></div></div>
      <div class="row grow"><button class="btn" id="prev">‹ Prev</button><button class="btn primary" id="flip">Flip</button><button class="btn" id="next">Next ›</button></div>
      ${c.kind === "info" ? "" : `<div class="row grow" style="margin-top:8px">
        <button class="btn ${cs.know === true ? "on" : ""}" id="know">✓ Know it</button>
        <button class="btn ${cs.know === false ? "on" : ""}" id="learn">📖 Still learning</button>
        <button class="btn ${cs.fav ? "on" : ""}" id="cfav">${cs.fav ? "★" : "☆"}</button></div>`}
      <div class="row grow" style="margin-top:8px">
        ${c.mapPins?.length ? `<button class="btn" id="onmap">🗺 Show on map (${c.mapPins.length} reported spots)</button>` : ""}
        ${c.sequence ? `<button class="btn" id="prac">🎯 Practise this code</button>` : ""}
      </div><div id="practice"></div>`}`));
    const q = el.querySelector("#cq"); q.oninput = () => { v.f.q = q.value; v.i = 0; rerenderKeepFocus(); };
    el.querySelector("#shuf").onclick = () => { v.order = v.order ? null : shuffle(all.map((x) => x.id)); v.i = 0; rerender(); };
    el.querySelector("#ffav").onclick = () => { v.f.fav = !v.f.fav; v.i = 0; rerender(); };
    el.querySelector("#flearn").onclick = () => { v.f.learning = !v.f.learning; v.i = 0; rerender(); };
    el.querySelectorAll("[data-cat]").forEach((b) => (b.onclick = () => { v.f.cat = v.f.cat === b.dataset.cat ? "" : b.dataset.cat; v.i = 0; rerender(); }));
    el.querySelectorAll("[data-who]").forEach((b) => (b.onclick = () => { v.f.who = v.f.who === b.dataset.who ? "" : b.dataset.who; v.i = 0; rerender(); }));
    el.querySelectorAll("[data-conf]").forEach((b) => (b.onclick = () => { v.f.conf = v.f.conf === b.dataset.conf ? "" : b.dataset.conf; v.i = 0; rerender(); }));
    el.querySelector("#spo")?.addEventListener("click", () => { v.showSpoilers = true; rerender(); });
    if (!c) return;
    const go = (d) => { v.i = (v.i + d + list.length) % list.length; v.flipped = false; v.practice = null; rerender(); };
    let lastTouch = 0;
    const flip = () => { v.flipped = !v.flipped; el.querySelector("#flash").classList.toggle("flipped", v.flipped); };
    el.querySelector("#prev").onclick = () => go(-1);
    el.querySelector("#next").onclick = () => go(1);
    el.querySelector("#flip").onclick = flip;
    const fl = el.querySelector(".flash-wrap"); let sx = null, sy = null;
    fl.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    fl.addEventListener("touchend", (e) => {
      lastTouch = Date.now();
      if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1); else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) flip();
    });
    fl.addEventListener("click", () => { if (Date.now() - lastTouch > 700) flip(); }); // mouse / emulated taps
    const mark = (patch) => { st.cards[c.id] = { ...(st.cards[c.id] || {}), ...patch }; save(); emit("cards"); rerender(); };
    el.querySelector("#know")?.addEventListener("click", () => mark({ know: cs.know === true ? undefined : true }));
    el.querySelector("#learn")?.addEventListener("click", () => mark({ know: cs.know === false ? undefined : false }));
    el.querySelector("#cfav")?.addEventListener("click", () => mark({ fav: !cs.fav }));
    el.querySelector("#onmap")?.addEventListener("click", () => showOnMap(c));
    el.querySelector("#prac")?.addEventListener("click", () => practise(el.querySelector("#practice"), c));
  } });
}
function rerenderKeepFocus() {
  const pos = document.activeElement?.selectionStart; rerender();
  const q = document.getElementById("cq"); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch {} }
}
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const confBadge = (c) => { const s = c.status === "disputed-unlock" ? "disputed unlock" : (c.confidence || ""); const col = s.startsWith("verified") ? "green" : s.includes("disput") ? "red" : "amber"; return `<span class="badge ${col}">${esc(s)}</span>`; };
const prov = (c) => `<p class="prov">${confBadge(c)} Sources: ${esc((c.sources || []).join(", "))} · checked ${esc(c.checked || "")}${c.spoiler ? ` · ${SPOIL[c.spoiler]}` : ""}</p>`;
const flag = (c) => (c.disagreement ? `<div class="flagbox"><b>Sources disagree:</b> ${esc(c.disagreement)}</div>` : "");
const lines = (t) => esc(t).replace(/\n/g, "<br>");
function steps(arr) { return `<ol class="steps">${arr.map((s) => `<li>${esc(s).replace(/\b(L1|R1|L2|R2|L3|R3|LB|RB|LT|RT|LS|RS|Square|Cross|Circle|Triangle|X|A|B|Y)\b/g, '<span class="kbd">$1</span>')}</li>`).join("")}</ol>`; }

function front(c) {
  if (c.kind === "info") return `<h2>${esc(c.title)}</h2><p class="big">${esc(c.front)}</p><p class="muted">Tap to flip.</p>`;
  if (c.deck === "cheats") return `<span class="badge">${esc(c.category)}</span>${c.status === "disputed" ? `<span class="badge red">Disputed — may not exist</span>` : c.status === "disputed-unlock" ? `<span class="badge red">Unlock disputed</span>` : ""}<h2>${esc(c.title)}</h2>
    <div class="arrows">${c.sequence.map((s) => `<span>${ARROW[s]}</span>`).join("")}</div><p class="muted">Phone up (D-pad ↑) · hold ${S().settings.console === "xbox" ? "LB + RB" : "L1 + R1"} · enter arrows</p>`;
  if (c.deck === "wrestling") return `<span class="badge">${esc(c.category)}</span>${confBadge(c)}<h2>${esc(c.title)}</h2><p class="big">👤 ${esc(c.character)}<br>📍 ${esc(c.position)}</p>
    ${c.category === "Move" ? `<p class="muted">What's the input on ${S().settings.console === "xbox" ? "Xbox" : "PS5"}? Flip to check.</p>` : ""}`;
  if (c.deck === "events") return `${confBadge(c)}<span class="badge red">Approximate area</span><h2>${esc(c.title)}</h2>
    <dl class="kv big"><dt>Where</dt><dd>${esc(c.district)}</dd><dt>When</dt><dd>${esc(c.time)}</dd><dt>Needs</dt><dd>${esc(c.requirements)}</dd></dl><p class="big">👂 ${esc(c.start)}</p>`;
  if (c.deck === "tips") return `<span class="badge">${esc(c.category)}</span><h2>${esc(c.title)}</h2><p class="big"><b>Situation:</b> ${esc(c.situation)}</p>`;
  return `<h2>${esc(c.title)}</h2>`;
}
function back(c) {
  if (c.kind === "info") return `<h2>${esc(c.title)}</h2><p class="big">${lines(c.back)}</p>${prov(c)}`;
  if (c.deck === "cheats") {
    const ps = `<p><b>PS5:</b> ${esc(c.entry.ps5)}</p>`, xb = `<p><b>Xbox:</b> ${esc(c.entry.xbox)}</p>`;
    const badge = c.status === "disputed" ? `<span class="badge red">Disputed — may not exist</span>` : c.status === "disputed-unlock" ? `<span class="badge red">Unlock condition disputed</span>` : "";
    return `${badge}<h2>${esc(c.title)}</h2><p class="big">${esc(c.effect)}</p>${S().settings.spoiler >= 1 || c.unlock === "Finish the story" ? `<p><b>Unlock:</b> ${esc(c.unlock)}</p>` : `<details class="spoil" onclick="event.stopPropagation()"><summary>Unlock (may name a mission) — tap to reveal</summary><p>${esc(c.unlock)}</p></details>`}
      <div class="arrows">${c.sequence.map((s) => `<span>${ARROW[s]}</span>`).join("")}</div>
      ${S().settings.console === "xbox" ? xb + ps : ps + xb}<div class="warnbox">${esc(c.warning)}</div>${flag(c)}${prov(c)}`;
  }
  if (c.deck === "wrestling") {
    const xbox = S().settings.console === "xbox";
    const a = `<h4>${xbox ? "Xbox" : "PS5"}</h4>${steps(xbox ? c.xboxSteps : c.ps5Steps)}`, b = `<details><summary>${xbox ? "PS5" : "Xbox"}</summary>${steps(xbox ? c.ps5Steps : c.xboxSteps)}</details>`;
    return `<h2>${esc(c.title)}</h2>${c.prerequisites ? `<p><b>First:</b> ${esc(c.prerequisites)}</p>` : ""}${a}${b}
      ${c.timing ? `<p><b>Timing:</b> ${esc(c.timing)}</p>` : ""}<p><b>Does:</b> ${esc(c.effect)}</p>${c.lethal ? `<p><b>Lethal?</b> ${esc(c.lethal)}</p>` : ""}
      ${c.failureNotes ? `<p><b>If it fails:</b> ${esc(c.failureNotes)}</p>` : ""}<p class="muted">${esc(c.classicNotes)}</p>${flag(c)}${prov(c)}`;
  }
  if (c.deck === "events") return `<h2>${esc(c.title)}</h2><p class="big"><b>Do:</b> ${esc(c.todo)}</p>${c.choices && c.choices !== "—" ? `<p><b>Choices:</b> ${esc(c.choices)}</p>` : ""}
    <p><b>Reward:</b> ${esc(c.reward)}</p><div class="warnbox">⚠️ ${esc(c.warning)} Interactive events are one-time — save first.</div>${flag(c)}${prov(c)}`;
  if (c.deck === "tips") return `<h2>${esc(c.title)}</h2><p class="big"><b>Do this:</b> ${esc(c.todo)}</p><p><b>Why it helps:</b> ${esc(c.why)}</p>${c.watch ? `<div class="warnbox"><b>Watch out:</b> ${esc(c.watch)}</div>` : ""}${flag(c)}${prov(c)}`;
  return "";
}

function showOnMap(c) {
  const pts = c.mapPins.map((id) => D.byId.get(id)).filter(Boolean);
  if (!pts.length) return;
  highlight(pts);
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  closeAll();
  fitUnits(Math.min(...xs) - 6, Math.min(...ys) - 6, Math.max(...xs) + 6, Math.max(...ys) + 6);
  import("./filters.js").then((f) => { const e = f.enabled(); if (!e.has("event")) { e.add("event"); f.setEnabled(e); } });
  toast(`${pts.length} community-reported spots ringed — approximate, not guaranteed`, { label: "Clear", run: () => highlight(null) });
}

function practise(box, c) {
  let got = [];
  const draw = (msg = "") => {
    box.innerHTML = `<div class="card"><p class="muted">Tap the arrows in order (doesn't touch your game).</p>
      <div class="arrows">${got.map((s, i) => `<span style="border-color:${s === c.sequence[i] ? "var(--green)" : "var(--red)"}">${ARROW[s]}</span>`).join("") || "<span>…</span>"}</div>
      <div class="dpad"><span></span><button data-d="U">↑</button><span></span><button data-d="L">←</button><button data-d="X" style="font-size:1rem">reset</button><button data-d="R">→</button><span></span><button data-d="D">↓</button><span></span></div>
      <p class="big" style="text-align:center">${msg}</p></div>`;
    box.querySelectorAll("[data-d]").forEach((b) => (b.onclick = () => {
      if (b.dataset.d === "X") { got = []; draw(); return; }
      got.push(b.dataset.d);
      const ok = got.every((s, i) => s === c.sequence[i]);
      if (!ok) draw("✗ Wrong — tap reset and try again");
      else if (got.length === c.sequence.length) draw("✓ Perfect!");
      else draw(`${got.length} / ${c.sequence.length}`);
    }));
  };
  draw();
}
