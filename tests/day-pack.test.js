// Day pack + Super Jump label check. Usage: node day.js OUTDIR [BASEURL]
const { chromium, devices } = require('playwright');
const OUT = process.argv[2], URL = process.argv[3] || 'http://127.0.0.1:8765/';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const ok = (n, p, i = '') => console.log(p ? 'PASS' : 'FAIL', n, i);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const tr = { ok: 0, bad: 0 }; p.on('response', r => { if (r.url().includes('/tiles/')) r.status() === 200 ? tr.ok++ : tr.bad++; });
  const idle = () => p.evaluate(() => new Promise(r => { const m = window.lmMap; if (m.loaded() && m.areTilesLoaded()) return r(); m.once('idle', r); setTimeout(r, 8000); }));
  const fly = (x, y, z) => p.evaluate(([x, y, z]) => { const lng = x / 1024 * 360 - 180; const n = Math.PI - 2 * Math.PI * y / 1024; const lat = 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); window.lmMap.jumpTo({ center: [lng, lat], zoom: z }); }, [x, y, z]);
  await p.goto(URL); await p.waitForFunction(() => window.lmMap?.loaded()); await idle();
  await p.evaluate(() => navigator.serviceWorker.ready);
  for (const id of (process.env.SKIPDL ? [] : ['night-compact', 'day'])) {
    const t0 = Date.now();
    const r = await p.evaluate(async (id) => { const m = await import('./js/offline.js'); return m.download(id, () => {}); }, id);
    ok(`download ${id}`, r.complete, `${((Date.now() - t0) / 1000).toFixed(0)} s, failed ${r.failed}`);
  }
  await p.evaluate(async () => { const s = await import('./js/store.js'); s.set('settings.style', 'day'); s.save(true); });
  await ctx.setOffline(true); await p.reload(); await p.waitForFunction(() => window.lmMap?.loaded()); await idle();
  const style = await p.evaluate(() => window.lmMap.getStyle().sources.base.tiles[0]);
  ok('offline: day style active', /tiles\/day\//.test(style), style);
  for (const [x, y, z, n] of [[455, 520, 3.5, 'whole'], [480, 600, 7.5, 'vice'], [300, 700, 7.5, 'keys'], [560, 320, 7.9, 'north'], [380, 420, 8.4, 'grassrivers']]) {
    tr.ok = tr.bad = 0; await fly(x, y, z); await idle(); await sleep(300); await p.screenshot({ path: `${OUT}/day-${n}.png` });
    ok(`offline day tiles at ${n} z${z}`, tr.ok > 0 && tr.bad === 0, JSON.stringify(tr));
  }
  // Super Jump label
  await p.evaluate(async () => { const s = await import('./js/store.js'); s.set('settings.style', 'night'); });
  await p.click('#tabs [data-tab="cards"]'); await sleep(800); await p.click('[data-deck="cheats"]'); await sleep(600);
  await p.fill('#cq', 'super jump'); await sleep(600);
  for (let k = 0; k < 5 && !/Super Jump/.test(await p.textContent('#flash h2')); k++) { await p.click('#next'); await sleep(300); }
  const front = await p.textContent('#flash'); await p.screenshot({ path: `${OUT}/superjump-front.png` });
  await p.click('#flash'); await sleep(500); const back = await p.textContent('#flash'); await p.screenshot({ path: `${OUT}/superjump-back.png` });
  ok('Super Jump front says Disputed', /Disputed/i.test(front), front.replace(/\s+/g, ' ').slice(0, 120));
  ok('Super Jump back explains dispute', /disput|only 2|two sources|gtaboom/i.test(back), back.replace(/\s+/g, ' ').slice(0, 300));
  ok('no JS errors', errs.length === 0, errs.join(' | '));
  await b.close();
})().catch(e => { console.error('CRASH', e.message.slice(0, 400)); process.exit(1); });
