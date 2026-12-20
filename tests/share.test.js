// Share a Pin acceptance tests (brief "Share a Pin", tests 1-15 and 17).
// usage: node tests/share.test.js <outDir> [baseUrl]   (default base http://127.0.0.1:8765/)
const { chromium, devices } = require("playwright");
const fs = require("fs");
const OUT = process.argv[2] || "/tmp/out";
const BASE = process.argv[3] || "http://127.0.0.1:8765/";
const RECEIVE_ONLY = process.argv.includes("--receive-only");
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const pass = (n, ok, info = "") => { results.push({ n, ok: !!ok, info }); console.log(`${ok ? "PASS" : "FAIL"} ${n} ${info}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let browser;
// shareMode: native (mock navigator.share), clip (no navigator.share), deny (no share, clipboard refuses)
async function newPage(shareMode = "native", { offline = false } = {}) {
  const ctx = await browser.newContext({ ...devices["Pixel 7"], permissions: ["clipboard-read", "clipboard-write"] });
  await ctx.addInitScript((mode) => {
    window.__dialogs = 0; window.alert = () => window.__dialogs++;
    if (mode === "native") Object.defineProperty(navigator, "share", { configurable: true, value: async (d) => { window.__shared = d; } });
    else Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
    if (mode === "deny") Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.reject(new DOMException("denied", "NotAllowedError")) } });
  }, shareMode);
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) page.errors.push(m.text()); });
  page.on("dialog", (d) => { page.errors.push("dialog: " + d.message()); d.dismiss(); });
  return { ctx, page };
}
async function ready(page) {
  await page.waitForFunction(() => window.lmMap && window.lmMap.loaded(), null, { timeout: 60000 });
  await sleep(800);
}
async function open(page, url) { await page.goto(url); await ready(page); }
const mod = (page, f, arg) => page.evaluate(f, arg);
async function sheet(page) { return { title: await page.locator("#sheetTitle").innerText(), body: await page.locator("#sheetBody").innerText() }; }
async function lastShared(page) { await sleep(400); return page.evaluate(() => window.__shared?.url || null); }
async function sharedState(page) {
  return page.evaluate(async () => {
    const s = await import("./js/share.js"); const c = s.sharedNow(); const m = window.lmMap;
    const pin = document.querySelector(".shared-pin");
    return { has: !!c, p: c?.p, x: c?.x, y: c?.y, revealed: c?.revealed, pin: !!pin, pinText: pin?.textContent,
      realCount: m.queryRenderedFeatures({ layers: ["shared-real"] }).length, bldFilter: JSON.stringify(m.getFilter("shared-bld")), hash: location.hash,
      centre: (() => { const cc = m.getCenter(); return [cc.lng, cc.lat]; })() };
  });
}
async function receive(url, prep) {
  const { ctx, page } = await newPage("native");
  if (prep) { await open(page, BASE); await prep(page); }
  await page.goto("about:blank"); await page.goto(url); await ready(page); await sleep(1200);
  return { ctx, page };
}

(async () => {
  browser = await chromium.launch();
  const links = {};

  if (!RECEIVE_ONLY) {
    // ------------------------------------------------ SENDER
    const S1 = await newPage("native"); const sp = S1.page;
    await open(sp, BASE);
    const ids = await mod(sp, async () => {
      const { D } = await import("./js/data.js"); const meta = await (await import("./js/data.js")).loadBuildingMeta();
      const goodie = D.markers.find((m) => m.k === "loot");
      const egg = D.markers.find((m) => D.kinds[m.k]?.group === "secrets");
      const pick = (st) => Object.entries(meta).find(([, b]) => b.status === st && b.name && b.name !== "?")?.[0] || Object.entries(meta).find(([, b]) => b.status === st)[0];
      return { goodie: goodie.id, goodieName: goodie.n, egg: egg.id, eggName: egg.n, conf: pick("confirmed"), rep: pick("reported"), closed: pick("closed") };
    });

    // 1. built-in marker via the card's Share button (native share sheet mocked)
    await mod(sp, async (id) => { const { D } = await import("./js/data.js"); (await import("./js/details.js")).openMarker(D.byId.get(id)); }, ids.goodie);
    await sleep(500);
    const shareBtnOk = await sp.locator("#mShare").isVisible() && (await sp.locator("#mShare").innerText()).includes("Share") && (await sp.locator("#mShare svg").count()) === 1;
    const box = await sp.locator("#mShare").boundingBox();
    await sp.locator("#mShare").click();
    links.marker = await lastShared(sp);
    const nativeArgs = await sp.evaluate(() => window.__shared);
    pass("6a native share sheet used, with title/text", nativeArgs && /Leonida Map pin: /.test(nativeArgs.title) && /Kris's Leonida Map/.test(nativeArgs.text) && nativeArgs.url, JSON.stringify(nativeArgs));
    pass("share button on marker card (icon + label, ≥44px tall)", shareBtnOk && box.height >= 44, `${Math.round(box.height)}px`);

    // 2. buildings
    for (const k of ["conf", "rep", "closed"]) {
      await mod(sp, async (id) => (await import("./js/details.js")).openBuildingById(id), ids[k]); await sleep(600);
      await sp.locator("#bShare").click(); links["b_" + k] = await lastShared(sp);
    }
    pass("share button on building card", !!links.b_conf && !!links.b_rep && !!links.b_closed);

    // 3 + 4 + 15. custom pin with tricky text, via Mine → My markers
    const tricky = `<img src=x onerror=alert(1)> Tom's "best" spot & café 🐊 東京`;
    const note = `Line one <b>bold?</b>\nSecond line — émoji 🎉 & "quotes"`;
    await mod(sp, async ([n, no]) => { const s = await import("./js/store.js"); s.S().custom.push({ id: "c-test1", name: n, note: no, icon: "🐊", colour: "#c77dff", size: 1, x: 512.34, y: 498.76 }); s.save(true); s.emit("custom"); }, [tricky, note]);
    const openCustom = async () => { await sp.click("[data-tab=mine]"); await sleep(400); await sp.click("[data-p=custom]"); await sleep(400); await sp.locator("#sheetBody .li-btn").filter({ hasText: "Tom's" }).first().click(); await sleep(500); };
    await openCustom();
    pass("share button on custom-pin card", await sp.locator("#cShare").isVisible());
    await sp.locator("#cShare").click(); await sleep(300);
    const warn = await sp.locator("#modal").innerText();
    pass("custom pin: warns what the link contains + note choice (off by default)", /Anyone who gets the link can read/.test(warn) && (await sp.locator("#incNote").isChecked()) === false, warn.slice(0, 90).replace(/\n/g, " "));
    await sp.locator("#incNote").check(); await sp.locator('#modal [data-v="1"]').click();
    links.customNote = await lastShared(sp);
    await sp.locator("#cShare").click(); await sleep(300); await sp.locator('#modal [data-v="1"]').click();
    links.customNoNote = await lastShared(sp);
    pass("4a note left out: absent from link payload", !!links.customNoNote && !/[&#]no=/.test(links.customNoNote) && /[&#]no=/.test(links.customNote), "");

    // 5. dropped pin via long-press (right-click = contextmenu → same handler)
    await sp.click("#sheetClose"); await sleep(300);
    const vp = sp.viewportSize();
    await sp.mouse.click(vp.width / 2, vp.height / 3, { button: "right" }); await sleep(500);
    const spot = await mod(sp, async ([x, y]) => { const { fromLL } = await import("./js/data.js"); const ll = window.lmMap.unproject([x, y]); return fromLL(ll.lng, ll.lat); }, [vp.width / 2, vp.height / 3]);
    pass("share button on long-press card", await sp.locator("#lpShare").isVisible());
    await sp.locator("#lpShare").click(); await sleep(300);
    await sp.fill("#spotName", "Meet here 🚤 at 9"); await sp.locator('#modal [data-v="1"]').click();
    links.spot = await lastShared(sp); links.spotXY = spot;

    // spoiler item link
    await mod(sp, async (id) => { const { D } = await import("./js/data.js"); (await import("./js/details.js")).openMarker(D.byId.get(id)); }, ids.egg);
    await sleep(400); await sp.locator("#mShare").click(); links.egg = await lastShared(sp);
    pass("no sender JS errors", sp.errors.length === 0, sp.errors.join(" | "));
    await S1.ctx.close();

    // 6b. clipboard fallback
    const S2 = await newPage("clip"); await open(S2.page, BASE);
    await mod(S2.page, async (id) => { const { D } = await import("./js/data.js"); (await import("./js/details.js")).openMarker(D.byId.get(id)); }, ids.goodie);
    await sleep(400); await S2.page.locator("#mShare").click(); await sleep(500);
    const clip = await S2.page.evaluate(() => navigator.clipboard.readText());
    const toastTxt = await S2.page.locator("#toast").innerText().catch(() => "");
    pass("6b clipboard fallback + 'Link copied'", clip === links.marker && /Link copied/.test(toastTxt), toastTxt);
    // 7. offline in the cached app: create + copy a link with the network off
    await S2.page.reload(); await ready(S2.page); await sleep(1500); // service worker now controls the page
    await S2.ctx.setOffline(true); await S2.page.reload(); await ready(S2.page);
    await mod(S2.page, async (id) => { const { D } = await import("./js/data.js"); (await import("./js/details.js")).openMarker(D.byId.get(id), { fly: false }); }, ids.goodie);
    await sleep(400); await S2.page.locator("#mShare").click(); await sleep(500);
    const clipOff = await S2.page.evaluate(() => navigator.clipboard.readText());
    pass("7 create/copy link offline (cached app)", clipOff === links.marker && S2.page.errors.length === 0, S2.page.errors.join(" | "));
    await S2.ctx.close();

    // 6c. clipboard denied → manual copy box
    const S3 = await newPage("deny"); await open(S3.page, BASE);
    await mod(S3.page, async (id) => { const { D } = await import("./js/data.js"); (await import("./js/details.js")).openMarker(D.byId.get(id)); }, ids.goodie);
    await sleep(400); await S3.page.locator("#mShare").click(); await sleep(500);
    const manual = await S3.page.locator("#shareUrl").inputValue().catch(() => null);
    pass("6c manual-copy box when clipboard is denied", manual === links.marker, manual ? "link shown in selectable box" : "no box");
    await S3.page.screenshot({ path: `${OUT}/share-manual.png` });
    await S3.ctx.close();
    fs.writeFileSync(`${OUT}/share-links.json`, JSON.stringify({ ...links, ids }, null, 1));
  } else {
    Object.assign(links, JSON.parse(fs.readFileSync(`${OUT}/share-links.json`, "utf8")));
    const rebase = (u) => (typeof u === "string" ? BASE + u.slice(u.indexOf("#")) : u);
    for (const k of Object.keys(links)) links[k] = rebase(links[k]);
  }
  const ids = JSON.parse(fs.readFileSync(`${OUT}/share-links.json`, "utf8")).ids;

  // ------------------------------------------------ RECEIVER
  // 1 + 8. fresh profile, no pack, online
  {
    const { ctx, page } = await receive(links.marker);
    const st = await sharedState(page), sh = await sheet(page);
    const noPrompts = (await page.locator("#modal").isHidden()) && !/What's new/i.test(sh.title);
    const packs = await page.evaluate(async () => Object.keys((await import("./js/store.js")).S().packs).length);
    pass("1 marker link: flies, highlights real item, opens Shared with you", st.has && st.pin && st.realCount === 1 && sh.title.includes("Shared with you") && sh.body.includes(ids.goodieName), `${ids.goodieName}`);
    pass("8 first-time recipient, no offline pack, no install/download prompt", noPrompts && packs === 0 && st.hash === "", `packs=${packs}`);
    await page.screenshot({ path: `${OUT}/share-recv-marker.png` });
    pass("1b no recipient JS errors", page.errors.length === 0, page.errors.join(" | "));
    await ctx.close();
  }
  // 2. buildings
  for (const [k, want, sw] of [["conf", "Enterable — confirmed", "sw-conf"], ["rep", "Enterable — reported", "sw-rep"], ["closed", "Closed — reported", "sw-blue"]]) {
    const { ctx, page } = await receive(links["b_" + k]);
    const st = await sharedState(page), sh = await sheet(page);
    const swatch = await page.locator(`#sheetBody .swatch.${sw}`).count();
    const fill = await page.evaluate(() => { const f = window.lmMap.queryRenderedFeatures({ layers: ["shared-bld"] }); return f.length ? JSON.stringify(window.lmMap.getPaintProperty("shared-bld", "fill-color")) + " s=" + f[0].properties.s : "none"; });
    pass(`2 building (${k}): status wording + colour`, sh.body.includes(want) && swatch === 1 && st.bldFilter.includes(ids[k]) && fill !== "none", `${want}; rendered ${fill.slice(-5)}`);
    if (k === "conf") await page.screenshot({ path: `${OUT}/share-recv-building.png` });
    await ctx.close();
  }
  // 3 + 15. custom pin with note
  {
    const { ctx, page } = await receive(links.customNote);
    const st = await sharedState(page);
    const name = await page.locator("#spName").textContent(), noteTxt = await page.locator("#spNote").textContent();
    const imgs = await page.locator("#sheetBody img, .shared-pin img").count();
    const dialogs = await page.evaluate(() => window.__dialogs);
    pass("3 custom pin: name, icon, colour and note match", st.p.ic === "🐊" && st.p.co === "#c77dff" && name.includes("Tom's") && noteTxt.includes("Second line") && st.pinText.includes("🐊"), `${name} | ${st.p.ic} ${st.p.co}`);
    pass("15 HTML-looking text, emoji, punctuation, CJK shown as plain text", name === `<img src=x onerror=alert(1)> Tom's "best" spot & café 🐊 東京` && noteTxt.includes("<b>bold?</b>") && imgs === 0 && dialogs === 0 && page.errors.length === 0, `imgs=${imgs} dialogs=${dialogs}`);
    await page.screenshot({ path: `${OUT}/share-recv-custom.png` });
    await ctx.close();
  }
  // 4. note left out
  {
    const { ctx, page } = await receive(links.customNoNote);
    const has = await page.locator("#spNote").count(); const body = (await sheet(page)).body;
    pass("4 note left out: absent from recipient card", has === 0 && !body.includes("Second line"));
    await ctx.close();
  }
  // 5. dropped pin
  {
    const { ctx, page } = await receive(links.spot);
    const st = await sharedState(page), sh = await sheet(page);
    const [sx, sy] = links.spotXY;
    pass("5 dropped pin at the exact coordinates", st.p.t === "p" && Math.abs(st.x - sx) < 0.011 && Math.abs(st.y - sy) < 0.011 && sh.body.includes("Meet here 🚤 at 9"), `sent ${sx.toFixed(3)},${sy.toFixed(3)} got ${st.x},${st.y}`);
    await ctx.close();
  }
  // 9. filters + hide-found would hide it; settings must be unchanged afterwards
  {
    const { ctx, page } = await receive(links.marker, async (p) => {
      await p.evaluate(async (id) => { const s = await import("./js/store.js"); s.S().filters = []; s.S().settings.foundMode = "hide"; s.S().found[id] = 1; s.S().settings.buildings = "off"; s.save(true); }, ids.goodie);
    });
    const st = await sharedState(page);
    const after = await page.evaluate(async (id) => { const s = (await import("./js/store.js")).S(); return { f: JSON.stringify(s.filters), fm: s.settings.foundMode, found: !!s.found[id], b: s.settings.buildings }; }, ids.goodie);
    const inMain = await page.evaluate((id) => window.lmMap.queryRenderedFeatures({ layers: ["pins"] }).some((f) => f.properties.id === id), ids.goodie);
    await page.reload(); await ready(page);
    const afterReload = await page.evaluate(async () => { const s = (await import("./js/store.js")).S(); return JSON.stringify(s.filters) + s.settings.foundMode + s.settings.buildings; });
    pass("9 shown despite filters/hide-found, settings untouched", st.realCount === 1 && st.pin && !inMain && after.f === "[]" && after.fm === "hide" && after.found && after.b === "off" && afterReload === "[]hideoff", JSON.stringify(after));
    await ctx.close();
  }
  // 10 + 11 + 12. save, duplicate, dismiss, reload, Mine, backup
  {
    const { ctx, page } = await receive(links.customNote);
    await page.click("#spSave"); await sleep(400);
    let n = await page.evaluate(async () => (await import("./js/store.js")).S().custom.length);
    await page.click("#spSave"); await sleep(300);
    const dupAsked = /already have a saved pin/.test(await page.locator("#modal").innerText());
    await page.locator('#modal [data-v="0"]').click(); await sleep(300);
    const n2 = await page.evaluate(async () => (await import("./js/store.js")).S().custom.length);
    await page.click("#spSave"); await sleep(300); await page.locator('#modal [data-v="1"]').click(); await sleep(300);
    const n3 = await page.evaluate(async () => (await import("./js/store.js")).S().custom.length);
    pass("11 saving twice asks; Cancel keeps one, 'Save another copy' adds one", n === 1 && dupAsked && n2 === 1 && n3 === 2, `${n} → ${n2} → ${n3}`);
    await page.click("#spDismiss"); await sleep(300);
    const st = await sharedState(page);
    const kept = await page.evaluate(async () => (await import("./js/store.js")).S().custom.length);
    const cms = await page.locator(".cm").count();
    pass("12 Dismiss removes only the temporary shared pin", !st.has && !st.pin && kept === 2 && cms === 2, `saved kept ${kept}, on map ${cms}`);
    await page.reload(); await ready(page);
    const survived = await page.evaluate(async () => (await import("./js/store.js")).S().custom.filter((c) => c.shared).length);
    await page.click("[data-tab=mine]"); await sleep(300); await page.click("[data-p=custom]"); await sleep(300);
    const inMine = await page.locator("#sheetBody .li-btn").filter({ hasText: "Tom's" }).count();
    const backup = await page.evaluate(async () => { const s = await import("./js/store.js"); const b = s.exportBackup("t"); return b.data.custom.filter((c) => c.shared).length; });
    // restore into a fresh profile
    const b = await page.evaluate(async () => (await import("./js/store.js")).exportBackup("t"));
    const R = await newPage("native"); await open(R.page, BASE);
    const restored = await R.page.evaluate(async (b) => { const s = await import("./js/store.js"); s.applyBackup(b, "merge"); return s.S().custom.filter((c) => c.shared && c.note.includes("Second line")).length; }, b);
    pass("10 Save to my pins: survives reload, in Mine, in backup + restore", survived === 2 && inMine >= 1 && backup === 2 && restored === 2, `reload ${survived}, Mine ${inMine}, backup ${backup}, restored ${restored}`);
    await R.ctx.close(); await ctx.close();
  }
  // 10b. Add to a list (built-in)
  {
    const { ctx, page } = await receive(links.marker);
    await page.click("#spList"); await sleep(300); await page.locator('#modal [data-id="__new"]').click(); await sleep(300);
    await page.fill("#pv", "From friends"); await page.locator('#modal [data-v="1"]').click(); await sleep(300);
    const l = await page.evaluate(async () => (await import("./js/store.js")).S().lists.map((x) => x.name + ":" + x.items.length).join());
    pass("10b Add to a list", l === "From friends:1", l);
    await ctx.close();
  }
  // 13. spoiler-free mode
  {
    const { ctx, page } = await receive(links.egg);
    const st = await sharedState(page), sh = await sheet(page);
    const hidden = !st.revealed && sh.body.includes("tap to reveal") && !sh.body.includes(ids.eggName) && st.realCount === 0 && st.pin;
    await page.click("#spReveal"); await sleep(500);
    const sh2 = await sheet(page), st2 = await sharedState(page);
    pass("13 spoiler-free: details hidden until Reveal; location still shown", hidden && sh2.body.includes(ids.eggName) && st2.realCount === 1, ids.eggName);
    await ctx.close();
  }
  // 14. malformed / oversized / tampered / unknown id / newer version
  {
    const cases = [
      ["malformed type", "#pin=1&t=zz&x=1&y=1"],
      ["impossible coords", "#pin=1&t=p&x=99999&y=-5&n=x"],
      ["oversized", "#pin=1&t=c&x=500&y=500&n=a&no=" + "x".repeat(3000)],
      ["tampered id", "#pin=1&t=m&id=%3Cscript%3Ealert(1)%3C%2Fscript%3E&x=500&y=500"],
      ["garbage", "#pin=%E0%A4%A&&&t=%%%"],
      ["newer version", "#pin=9&t=m&id=x&x=1&y=1"],
      ["name too long", "#pin=1&t=p&x=500&y=500&n=" + "n".repeat(200)],
    ];
    for (const [label, h] of cases) {
      const { ctx, page } = await receive(BASE + h);
      const sh = await sheet(page); const warn = await page.locator("#sheetBody .warnbox").count();
      const usable = await page.evaluate(() => !!document.querySelector("#map canvas") && window.lmMap.loaded());
      pass(`14 ${label}: friendly message, map usable`, warn === 1 && usable && page.errors.length === 0 && !(await sharedState(page)).has, sh.body.split("\n")[0].slice(0, 80));
      if (label === "tampered id") await page.screenshot({ path: `${OUT}/share-bad.png` });
      await ctx.close();
    }
    const { ctx, page } = await receive(BASE + "#pin=1&t=m&id=gone-0001&x=505.5&y=470.25&n=Old%20safe&k=safe");
    const st = await sharedState(page), sh = await sheet(page);
    pass("14 unknown id: falls back to coordinates + title with a notice", st.has && st.x === 505.5 && sh.body.includes("couldn't be matched exactly") && sh.body.includes("Old safe"), "");
    await ctx.close();
  }

  await browser.close();
  fs.writeFileSync(`${OUT}/share-results.json`, JSON.stringify(results, null, 1));
  const f = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - f}/${results.length} passed`);
  process.exit(f ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
