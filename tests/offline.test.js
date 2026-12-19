const { chromium, devices } = require('playwright');
const OUT = process.argv[2]; const URL = process.argv[3] || 'http://127.0.0.1:8765/';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const results = [];
const ok = (name, pass, info = '') => { results.push([pass ? 'PASS' : 'FAIL', name, info]); console.log(pass ? 'PASS' : 'FAIL', name, info); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errs = []; const failedReq = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  p.on('requestfailed', r => failedReq.push(r.url()));
  const tileResp = { ok: 0, bad: 0, sw: 0 };
  p.on('response', r => { if (r.url().includes('/tiles/')) { if (r.status() === 200) tileResp.ok++; else { tileResp.bad++; (global.BAD ||= []).push(r.url()); } if (r.fromServiceWorker()) tileResp.sw++; } });
  const shot = (n) => p.screenshot({ path: `${OUT}/${n}.png` });
  const idle = () => p.evaluate(() => new Promise(r => { const m = window.lmMap; if (m.loaded() && m.areTilesLoaded()) return r(); m.once('idle', r); setTimeout(r, 8000); }));
  const tab = async (t) => { await p.click(`#tabs [data-tab="${t}"]`); await sleep(700); };
  const sheetOpen = () => p.evaluate(() => document.getElementById('sheet').dataset.state !== 'closed');
  const closeSheet = async () => { if (await sheetOpen()) await p.click('#sheetClose'); await sleep(500); };

  let t0 = Date.now();
  await p.goto(URL); await p.waitForFunction(() => window.lmMap && window.lmMap.loaded(), null, { timeout: 30000 }); await idle();
  ok('cold start to map ready', true, `${Date.now() - t0} ms`);
  ok('What\'s New shows on first run', await p.isVisible('text=Version 0.1.0'));
  await shot('02-whatsnew'); await closeSheet(); await shot('03-overview');

  // Goodies tab
  await tab('goodies'); await shot('04-goodies');
  const pinCount = async () => p.evaluate(() => window.lmMap.querySourceFeatures('markers').length);
  ok('Goodies tab opens', await p.isVisible('#sheetTitle'), await p.textContent('#sheetTitle'));
  await closeSheet();

  // zoom into Vice City, find an enterable building & a pin
  await p.evaluate(() => window.lmMap.jumpTo({ center: window.lmMap.unproject([206, 300]), zoom: 1.9 }));
  const fly = (x, y, z) => p.evaluate(([x, y, z]) => { const lng = x / 1024 * 360 - 180; const n = Math.PI - 2 * Math.PI * y / 1024; const lat = 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); window.lmMap.jumpTo({ center: [lng, lat], zoom: z }); }, [x, y, z]);
  // pick a confirmed building from meta
  const meta = await p.evaluate(async () => (await (await fetch('data/buildings-meta.json')).json()));
  const mk = await p.evaluate(async () => (await (await fetch('data/markers.json')).json()).map(m => [m.x, m.y]));
  const conf = Object.entries(meta).find(([, v]) => v.status === 'confirmed' && !mk.some(([x, y]) => Math.hypot(x - v.x, y - v.y) < 1.0));
  await fly(conf[1].x, conf[1].y, 8.2); await idle(); await sleep(500);
  await shot('05-vice-buildings');
  const ctr = await p.evaluate(() => { const c = window.lmMap.getCanvas(); return [c.clientWidth / 2, c.clientHeight / 2]; });
  const bf = await p.evaluate(([x, y]) => window.lmMap.queryRenderedFeatures([x, y], { layers: ['bld-fill', 'bld-unknown'] }).map(f => f.properties), ctr);
  ok('building rendered under confirmed point', bf.length > 0, JSON.stringify(bf[0] || {}));
  await p.mouse.click(ctr[0], ctr[1]); await sleep(900); await shot('06-building-card');
  const sheetT = await p.textContent('#sheetTitle'); const body = await p.textContent('#sheetBody');
  ok('tap building opens card', (await sheetOpen()) && /visited|looted/i.test(body), `${sheetT} :: ${body.slice(0, 120)}`);
  for (const lbl of ['Mark visited', 'Mark looted', 'note', 'list', 'goodies']) ok(`building card has "${lbl}"`, body.toLowerCase().includes(lbl.toLowerCase()));
  await closeSheet();

  // marker tap
  await fly(conf[1].x, conf[1].y, 7); await idle(); await sleep(400);
  const pin = await p.evaluate(() => { const c = window.lmMap.getCanvas(); const fs = window.lmMap.queryRenderedFeatures([[40, 120], [c.clientWidth - 90, c.clientHeight - 300]], { layers: ['pins'] }); if (!fs.length) return null; const f = fs[0]; const pt = window.lmMap.project(f.geometry.coordinates); return { x: pt.x, y: pt.y, n: f.properties.n || f.properties.id }; });
  ok('pins rendered at z7', !!pin, JSON.stringify(pin));
  if (pin) { await p.mouse.click(pin.x, pin.y); await sleep(800); await shot('07-marker-card'); ok('tap pin opens marker card', (await sheetOpen()) && /found/i.test(await p.textContent('#sheetBody')), await p.textContent('#sheetTitle')); await closeSheet(); }

  // legend
  await p.click('#legendBtn'); await sleep(500); await shot('08-legend'); ok('legend open', /enterable/i.test(await p.textContent('#sheetBody'))); await closeSheet();

  // cards
  await tab('cards'); await shot('09-decks');
  for (const d of ['events', 'tips', 'cheats', 'wrestling']) {
    const btn = p.locator(`[data-deck="${d}"]`);
    if (!(await btn.count())) { ok(`deck ${d} listed`, false); continue; }
    await btn.first().click(); await sleep(700);
    await shot(`10-deck-${d}`);
    const flash = p.locator('.flash').first();
    if (await flash.count()) { await flash.click(); await sleep(700); await shot(`11-deck-${d}-flipped`); }
    ok(`deck ${d} opens`, (await flash.count()) > 0);
    await p.click('#sheetBack'); await sleep(500);
  }
  await closeSheet();

  // 100% and mine
  await tab('complete'); await shot('12-complete'); ok('100% tab', /%/.test(await p.textContent('#sheetBody'))); await closeSheet();
  await tab('mine'); await shot('13-mine'); await closeSheet();

  // settings -> offline pack download
  await tab('settings'); await shot('14-settings');
  await p.click('text=Offline map pack'); await sleep(1500); await shot('15-offline-before');
  const sizesShown = /29\.6 MB/.test(await p.textContent('#sheetBody'));
  ok('pack size shown before download', sizesShown);
  for (const id of ['night-compact', 'night-detailed']) {
    t0 = Date.now();
    await p.click(`[data-a="dl"][data-id="${id}"]`);
    await sleep(3000); if (id === 'night-compact') await shot('16-offline-progress');
    await p.waitForFunction((id) => JSON.parse(localStorage.getItem('lm.user.v1')).packs[id]?.complete === true, id, { timeout: 600000, polling: 1000 });
    ok(`download ${id}`, true, `${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await sleep(1200);
  }
  await shot('17-offline-installed');
  const sw = await p.evaluate(async () => { const r = await navigator.serviceWorker.ready; return !!r.active; });
  ok('service worker active', sw);
  const cacheInfo = await p.evaluate(async () => { const out = {}; for (const k of await caches.keys()) out[k] = (await (await caches.open(k)).keys()).length; return out; });
  ok('caches populated', Object.keys(cacheInfo).length >= 3, JSON.stringify(cacheInfo));
  // mark something found to verify progress survives offline
  await p.evaluate(async () => { const s = await import('./js/store.js'); s.toggleFlag('found', 'TEST-SURVIVES', true); s.save(true); });

  // AIRPLANE MODE
  await ctx.setOffline(true);
  failedReq.length = 0; errs.length = 0;
  await p.reload(); await p.waitForFunction(() => window.lmMap && window.lmMap.loaded(), null, { timeout: 30000 }); await idle();
  ok('offline: app boots', true);
  ok('offline: offline badge visible', await p.isVisible('#offlineBadge')); await closeSheet();
  await shot('20-offline-overview');
  const spots = [[455, 520, 4, 'whole'], [conf[1].x + 25, conf[1].y + 20, 7.5, 'vice-city'], [300, 700, 7.5, 'keys'], [560, 320, 7.5, 'north'], [380, 420, 8.4, 'grassrivers']];
  for (const [x, y, z, n] of spots) {
    tileResp.ok = tileResp.bad = tileResp.sw = 0; await fly(x, y, z); await idle(); await sleep(400); await shot(`21-offline-${n}`);
    ok(`offline: tiles served at ${n} z${z}`, tileResp.ok > 0 && tileResp.bad === 0, JSON.stringify(tileResp)); tileResp.ok = tileResp.bad = tileResp.sw = 0;
  }
  const tileFails = failedReq.filter(u => u.includes('/tiles/'));
  ok('offline: no failed tile requests within pack', tileFails.length === 0, tileFails.slice(0, 3).join(' '));
  await closeSheet(); await fly(conf[1].x, conf[1].y, 8.2); await idle(); await sleep(400);
  await p.mouse.click(ctr[0], ctr[1]); await sleep(800); ok('offline: building card', /visited/i.test(await p.textContent('#sheetBody'))); await shot('22-offline-building'); await closeSheet();
  await tab('cards'); await p.locator('[data-deck="cheats"]').first().click(); await sleep(600); ok('offline: cheat deck', (await p.locator('.flash').count()) > 0); await shot('23-offline-cards'); await closeSheet();
  ok('offline: progress kept', await p.evaluate(() => !!JSON.parse(localStorage.getItem('lm.user.v1')).found['TEST-SURVIVES']));
  await tab('goodies'); ok('offline: goodies', (await p.textContent('#sheetBody')).length > 50); await closeSheet();
  ok('offline: no JS errors', errs.filter(e => !/Failed to load resource|404/.test(e)).length === 0, errs.slice(0, 5).join(' | '));
  require('fs').writeFileSync(`${OUT}/bad.txt`, (global.BAD||[]).join('\n'));
  require('fs').writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errs, cacheInfo }, null, 1));
  await b.close();
})().catch(e => { console.error('CRASH', e); process.exit(1); });
