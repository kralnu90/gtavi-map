// Bottom sheet with a page stack (Back = previous page, then close), toasts, modals.
const sheet = document.getElementById("sheet");
const body = document.getElementById("sheetBody");
const title = document.getElementById("sheetTitle");
const backBtn = document.getElementById("sheetBack");
const STATES = { peek: 0.34, half: 0.58, full: 0.94 };
let stack = []; // [{title, render, state, onClose, scroll}]
let historyDepth = 0;

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export function h(html) { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content; }

function maxSheet() { return window.innerHeight - (document.getElementById("tabs")?.offsetHeight || 68) - 8; }
// The sheet is sized to the visible amount (not slid off-screen), so its scroll area always ends on screen.
function applyState(st) {
  sheet.dataset.state = st;
  if (st === "closed") { sheet.style.transform = ""; return; }
  const frac = STATES[st] ?? STATES.half;
  sheet.style.height = Math.round(maxSheet() * (frac / STATES.full)) + "px";
  sheet.style.transform = "translateY(0)";
}

function renderTop() {
  const top = stack.at(-1);
  if (!top) { applyState("closed"); onSheetChange?.(null); return; }
  title.textContent = top.title;
  backBtn.style.visibility = stack.length > 1 ? "visible" : "hidden";
  body.innerHTML = "";
  const out = top.render(body);
  if (out instanceof Node) body.append(out);
  body.scrollTop = top.scroll || 0;
  applyState(top.state || "half");
  onSheetChange?.(top);
}
let onSheetChange = null;
export function onSheet(f) { onSheetChange = f; }

/** Open a page. root=true replaces the whole stack (tab switch). */
export function openPage({ title: t, render, state = "half", root = false, onClose, key }) {
  if (root) { for (const p of stack) p.onClose?.(); stack = []; }
  else if (stack.length) stack.at(-1).scroll = body.scrollTop;
  stack.push({ title: t, render, state, onClose, key });
  history.pushState({ lm: stack.length }, "");
  historyDepth++;
  renderTop();
}
export function rerender() {
  const top = stack.at(-1); if (!top) return;
  const sc = body.scrollTop; body.innerHTML = ""; const out = top.render(body); if (out instanceof Node) body.append(out); body.scrollTop = sc;
}
export const topKey = () => stack.at(-1)?.key;
export const isOpen = () => stack.length > 0;
function popPage() {
  const p = stack.pop(); p?.onClose?.();
  renderTop();
}
export function back() { if (stack.length) history.back(); }
export function closeAll() {
  const n = stack.length;
  for (const p of stack) p.onClose?.();
  stack = []; renderTop();
  if (n) { ignorePops += n; history.go(-n); }
}
let ignorePops = 0;
window.addEventListener("popstate", () => {
  if (ignorePops > 0) { ignorePops--; return; }
  if (document.getElementById("modal").hidden === false) { closeModal(); return; }
  if (stack.length) popPage();
});
backBtn.onclick = () => back();
document.getElementById("sheetClose").onclick = () => closeAll();

// ---- drag the sheet between peek / half / full
(function drag() {
  const handle = document.getElementById("sheetHandle");
  const head = sheet.querySelector(".sheet-head");
  let y0 = null, t0 = 0, startT = 0;
  const current = () => sheet.getBoundingClientRect().height;
  const start = (e) => { y0 = (e.touches ? e.touches[0] : e).clientY; t0 = current(); startT = Date.now(); sheet.classList.add("dragging"); };
  const move = (e) => {
    if (y0 == null) return;
    const y = (e.touches ? e.touches[0] : e).clientY;
    sheet.style.height = Math.max(40, Math.min(maxSheet(), t0 - (y - y0))) + "px";
  };
  const end = (e) => {
    if (y0 == null) return;
    sheet.classList.remove("dragging");
    const y = (e.changedTouches ? e.changedTouches[0] : e).clientY, dy = y - y0, fast = Date.now() - startT < 250;
    y0 = null;
    const avail = maxSheet() / STATES.full, vis = current();
    if (vis < avail * 0.18 || (fast && dy > 80 && sheet.dataset.state === "peek")) { closeAll(); return; }
    const order = ["peek", "half", "full"];
    let best = "half", bd = 1e9;
    for (const st of order) { const d = Math.abs(avail * STATES[st] - vis); if (d < bd) { bd = d; best = st; } }
    if (fast && Math.abs(dy) > 40) {
      const i = order.indexOf(sheet.dataset.state);
      best = order[Math.max(0, Math.min(2, i + (dy < 0 ? 1 : -1)))];
    }
    const top = stack.at(-1); if (top) top.state = best;
    applyState(best);
  };
  for (const el of [handle, head]) {
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("mousedown", start);
  }
  window.addEventListener("touchmove", move, { passive: true });
  window.addEventListener("mousemove", move);
  window.addEventListener("touchend", end);
  window.addEventListener("mouseup", end);
  window.addEventListener("resize", () => { if (stack.length) applyState(sheet.dataset.state); });
})();
export function setSheetState(st) { const top = stack.at(-1); if (top) { top.state = st; applyState(st); } }

// ---- toast with optional action (Undo)
let toastTimer;
export function toast(text, action, ms = 4500) {
  const t = document.getElementById("toast");
  t.innerHTML = ""; t.append(h(`<span class="t">${esc(text)}</span>`));
  if (action) { const b = document.createElement("button"); b.className = "btn primary"; b.textContent = action.label; b.onclick = () => { t.hidden = true; action.run(); }; t.append(b); }
  t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), action ? 8000 : ms);
}

// ---- modal (confirm / prompt / custom)
let modalResolve = null;
export function modal(html, wire) {
  const m = document.getElementById("modal");
  m.innerHTML = `<div class="box">${html}</div>`; m.hidden = false;
  history.pushState({ modal: 1 }, "");
  return new Promise((res) => { modalResolve = res; wire?.(m.firstChild, (v) => { finishModal(v); }); });
}
function finishModal(v) { const m = document.getElementById("modal"); if (m.hidden) return; m.hidden = true; modalResolve?.(v); modalResolve = null; ignorePops++; history.back(); }
function closeModal() { const m = document.getElementById("modal"); m.hidden = true; modalResolve?.(null); modalResolve = null; }
document.getElementById("modal").addEventListener("click", (e) => { if (e.target.id === "modal") finishModal(null); });
export function confirmBox(text, okLabel = "Yes", danger = false) {
  return modal(`<p class="big">${esc(text)}</p><div class="row grow"><button class="btn" data-v="0">Cancel</button><button class="btn ${danger ? "danger" : "primary"}" data-v="1">${esc(okLabel)}</button></div>`,
    (box, done) => box.querySelectorAll("button").forEach((b) => (b.onclick = () => done(b.dataset.v === "1"))));
}
export function promptBox(label, value = "", multiline = false) {
  return modal(`<p><b>${esc(label)}</b></p>${multiline ? `<textarea id="pv">${esc(value)}</textarea>` : `<input type="text" id="pv" value="${esc(value)}">`}
    <div class="row grow" style="margin-top:12px"><button class="btn" data-v="0">Cancel</button><button class="btn primary" data-v="1">Save</button></div>`,
    (box, done) => { const i = box.querySelector("#pv"); setTimeout(() => i.focus(), 50);
      box.querySelectorAll("button").forEach((b) => (b.onclick = () => done(b.dataset.v === "1" ? i.value : null))); });
}
export function on(root, sel, ev, f) { root.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, (e) => f(e, el))); }
