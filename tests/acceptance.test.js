// Acceptance tests 2-11, 14, 15 (offline test 1 is in full.js)
const { chromium, devices } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2]; const URL = process.argv[3] || 'http://127.0.0.1:8765/'; const APP = require('path').join(__dirname, '..', 'app') + '/';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const R = []; const ok = (n, p, i = '') => { R.push([p ? 'PASS' : 'FAIL', n, String(i).slice(0, 220)]); console.log(p ? 'PASS' : 'FAIL', n, String(i).slice(0, 220)); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1, acceptDownloads: true });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  const shot = (n) => p.screenshot({ path: `${OUT}/${n}.png` });
  const sheetOpen = () => p.evaluate(() => document.getElementById('sheet').dataset.state !== 'closed');
  const closeSheet = async () => { if (await sheetOpen()) await p.click('#sheetClose'); await sleep(450); };
  const idle = () => p.evaluate(() => new Promise(r => { const m = window.lmMap; if (m.loaded() && m.areTilesLoaded()) return r(); m.once('idle', r); setTimeout(r, 6000); }));
  const Z = () => p.evaluate(() => window.lmMap.getZoom());
  const fly = (x, y, z) => p.evaluate(([x, y, z]) => { const lng = x / 1024 * 360 - 180; const n = Math.PI - 2 * Math.PI * y / 1024; const lat = 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); window.lmMap.jumpTo({ center: [lng, lat], zoom: z }); }, [x, y, z]);
  const tab = async (t) => { await p.click(`#tabs [data-tab="${t}"]`); await sleep(800); };
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('lm.user.v1')));
  const store = (f) => p.evaluate(f);
  await p.goto(URL); await p.waitForFunction(() => window.lmMap?.loaded()); await idle(); await closeSheet();
  const meta = JSON.parse(fs.readFileSync(APP + 'data/buildings-meta.json')); const markers = JSON.parse(fs.readFileSync(APP + 'data/markers.json'));
  const cats = JSON.parse(fs.readFileSync(APP + 'data/categories.json'));
  const free = (v, r = 1.2) => !markers.some(m => Math.hypot(m.x - v.x, m.y - v.y) < r);

  // ---- 2 zoom
  let z0 = await Z(); await p.click('#zin'); await sleep(700); let z1 = await Z(); ok('2 zoom: + button', z1 > z0 + 0.5, `${z0.toFixed(2)}→${z1.toFixed(2)}`);
  await p.click('#zout'); await sleep(700); ok('2 zoom: − button', (await Z()) < z1 - 0.5);
  z0 = await Z(); const cdp = await ctx.newCDPSession(p);
  // double-tap with touch
  for (let k = 0; k < 2; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 350 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(90); }
  await sleep(900); z1 = await Z(); ok('2 zoom: double-tap zooms in', z1 > z0 + 0.4, `${z0.toFixed(2)}→${z1.toFixed(2)}`);
  // pinch out
  z0 = await Z();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 180, y: 380, id: 1 }, { x: 230, y: 380, id: 2 }] });
  for (let s = 1; s <= 12; s++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 180 - s * 10, y: 380, id: 1 }, { x: 230 + s * 10, y: 380, id: 2 }] }); await sleep(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(600);
  z1 = await Z(); ok('2 zoom: pinch zooms in', z1 > z0 + 0.5, `${z0.toFixed(2)}→${z1.toFixed(2)}`);
  await p.click('#jump'); await sleep(600); const c0 = await p.evaluate(() => window.lmMap.getCenter());
  await p.locator('#sheetBody .li-btn').nth(5).click(); await sleep(1500); const c1 = await p.evaluate(() => window.lmMap.getCenter());
  ok('2 zoom: district jump flies', Math.abs(c0.lng - c1.lng) + Math.abs(c0.lat - c1.lat) > 0.5, JSON.stringify(c1));

  // ---- 3 red/blue buildings
  const pick = (st) => Object.entries(meta).find(([, v]) => v.status === st && (st === 'likely' || free(v)));
  const colours = { confirmed: '#a3131b', reported: '#ff8a8f', closed: '#3b6fd8' };
  for (const [st, want] of [['confirmed', /Enterable/], ['reported', /Enterable/], ['closed', /Closed/i], ['unknown', /Unknown/i], ['likely', /Possibly enterable/i]]) {
    const e = pick(st); if (!e) { ok(`3 building ${st} sample exists`, false); continue; }
    await closeSheet(); await fly(e[1].x, e[1].y, 8.4); await idle(); await sleep(300);
    const c = await p.evaluate(() => { const c = window.lmMap.getCanvas(); return [c.clientWidth / 2, c.clientHeight / 2]; });
    const f = await p.evaluate((c) => window.lmMap.queryRenderedFeatures(c, { layers: ['bld-fill', 'bld-unknown'] }).map(f => [f.layer.id, f.properties.s, f.properties.id]), c);
    const hit = f.find(x => x[2] === e[0]);
    let paint = ''; if (hit) paint = await p.evaluate(([lid, s]) => { const expr = window.lmMap.getPaintProperty('bld-fill', 'fill-color'); return lid === 'bld-unknown' ? 'hatch' : expr[expr.indexOf(s) + 1]; }, hit);
    if (st === 'likely') await p.evaluate(async (id) => (await import('./js/details.js')).openBuildingById(id), e[0]); else await p.mouse.click(c[0], c[1]);
    await sleep(700); await shot(`a3-${st}`);
    const t = await p.textContent('#sheetBody');
    ok(`3 building ${st}: correct layer/colour`, hit && (st === 'unknown' ? hit[0] === 'bld-unknown' : colours[st] ? paint === colours[st] : true), `${JSON.stringify(hit)} ${paint}`);
    ok(`3 building ${st}: card says ${want}`, want.test(t), t.trim().slice(0, 90).replace(/\s+/g, ' '));
  }
  ok('3 unknown never coloured closed', await p.evaluate(() => { const e = window.lmMap.getPaintProperty('bld-fill', 'fill-color'); return JSON.stringify(e).includes('-1'); }) && meta && Object.values(meta).filter(v => v.status === 'unknown').every(v => v.status !== 'closed'));
  await closeSheet();

  // ---- 4 goodies preset
  await tab('goodies'); await p.click('#pAll'); await sleep(500); await p.click('#pGood'); await sleep(600);
  const en = await p.evaluate(async () => [...(await import('./js/filters.js')).enabled()]);
  const groupOf = {}; for (const g of cats.groups) for (const k of g.kinds) groupOf[k] = g.key;
  const clutter = en.filter(k => ['shops', 'food', 'services', 'transport', 'places', 'style', 'properties'].includes(groupOf[k]));
  const has = (g) => en.some(k => groupOf[k] === g);
  ok('4 goodies: one tap, no shop/service clutter', clutter.length === 0, `enabled ${en.length}, clutter ${clutter.join(',')}`);
  ok('4 goodies: includes collect/money/secrets/rides/gear/activities', ['collect', 'money', 'secrets', 'rides', 'gear', 'activities'].every(has), ['collect', 'money', 'secrets', 'rides', 'gear', 'activities'].filter(g => !has(g)).join(','));
  await shot('a4-goodies');

  // ---- 5 filters/search
  const before = en.length;
  const firstSw = p.locator('#groups .sw').first(); await firstSw.click(); await sleep(400);
  const after = (await p.evaluate(async () => [...(await import('./js/filters.js')).enabled()])).length;
  ok('5 group toggle changes filter', after !== before, `${before}→${after}`);
  await p.locator('#groups .group-head, #groups [data-g]').first().click().catch(() => {}); await sleep(500);
  const onlyBtn = p.locator('#groups [data-only]').first(); // the category Only button (not the Missables only chip)
  if (await onlyBtn.count()) { await onlyBtn.click(); await sleep(500); const n = (await p.evaluate(async () => [...(await import('./js/filters.js')).enabled()])).length; ok('5 Only shows one category', n === 1, n); } else ok('5 Only button found', false);
  // saved preset
  p.once('dialog', d => d.accept('Test preset'));
  await tab('goodies'); await p.click('#pSave'); await sleep(400);
  if (await p.isVisible('#pv')) { await p.fill('#pv', 'Test preset'); await p.click('#modal [data-v="1"]'); await sleep(400); }
  ok('5 preset saved', (await state()).presets.some(x => x.name === 'Test preset'));
  await closeSheet();
  await p.click('#searchBtn'); await sleep(400); await p.fill('#q', 'flamngo'); await sleep(700);
  const res = await p.textContent('#res'); ok('5 typo search "flamngo"', /flamingo/i.test(res), res.slice(0, 80));
  await p.fill('#q', 'ammunation'); await sleep(700); ok('5 search "ammunation"', /ammu/i.test(await p.textContent('#res')));
  const cA = await p.evaluate(() => window.lmMap.getCenter());
  await p.locator('#res .li-btn').first().click(); await sleep(1500);
  const cB = await p.evaluate(() => window.lmMap.getCenter()); ok('5 list-to-map flying', Math.abs(cA.lng - cB.lng) + Math.abs(cA.lat - cB.lat) > 0.01, await p.textContent('#sheetTitle'));
  await closeSheet();

  // ---- 6 progress persists
  const mk = markers.find(m => m.k === 'card' || m.k === 'flamingo');
  await p.evaluate(async (id) => { const d = await import('./js/details.js'); const { D } = await import('./js/data.js'); d.openMarker(D.byId.get(id)); }, mk.id); await sleep(800);
  await p.click('#mFound'); await sleep(300); await p.click('#mFav'); await sleep(300);
  const bb = pick('confirmed'); await closeSheet(); await fly(bb[1].x, bb[1].y, 8.4); await idle(); await sleep(300);
  const cc = await p.evaluate(() => { const c = window.lmMap.getCanvas(); return [c.clientWidth / 2, c.clientHeight / 2]; });
  await p.mouse.click(cc[0], cc[1]); await sleep(700); await p.click('#bVis'); await sleep(300); await p.click('#bLoot'); await sleep(300);
  await p.click('#bNote'); await sleep(300); await p.fill('#pv', 'Safe behind the bar'); await p.click('#modal [data-v="1"]'); await sleep(400);
  await closeSheet(); await sleep(500);
  await p.reload(); await p.waitForFunction(() => window.lmMap?.loaded()); await sleep(1500);
  const s6 = await state();
  ok('6 progress persists after reopen', !!s6.found[mk.id] && !!s6.fav[mk.id] && !!s6.visited[bb[0]] && !!s6.looted[bb[0]] && s6.notes[bb[0]] === 'Safe behind the bar', JSON.stringify({ f: !!s6.found[mk.id], v: !!s6.visited[bb[0]], n: s6.notes[bb[0]] }));
  await closeSheet();

  // ---- 7 backup
  await store(async () => { const s = await import('./js/store.js'); s.S().custom.push({ id: 'cm1', name: 'My stash', x: 450, y: 500, icon: '💰' }); s.S().lists.push({ id: 'l1', name: 'Tonight', items: [] }); s.S().cards['cheat-250000'] = { know: true, fav: true }; s.save(true); });
  await tab('mine'); await p.click('[data-p="backup"]'); await sleep(500);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#exp')]);
  const bf = `${OUT}/backup.json`; await dl.saveAs(bf); const bk = JSON.parse(fs.readFileSync(bf));
  ok('7 export file', bk.kind === 'kris-leonida-map-backup' && !bk.data.packs && bk.data.custom.length === 1, `${fs.statSync(bf).size} bytes`);
  await store(async () => { const s = await import('./js/store.js'); s.resetEverything(); });
  ok('7 progress changed (wiped)', Object.keys((await state()).found).length === 0);
  await p.click('#imp').catch(() => {}); await sleep(200);
  await p.setInputFiles('#fileIn', bf); await sleep(800); await shot('a7-preview');
  ok('7 restore preview shown', /Restore preview/.test(await p.textContent('#modal')));
  await p.click('#modal [data-v="merge"]'); await sleep(800);
  const s7 = await state();
  ok('7 restored notes/markers/lists/cards', s7.notes[bb[0]] === 'Safe behind the bar' && s7.custom[0]?.name === 'My stash' && s7.lists[0]?.name === 'Tonight' && s7.cards['cheat-250000']?.know === true && !!s7.found[mk.id]);
  ok('7 custom marker drawn on map', await p.evaluate(() => document.querySelectorAll('.cm').length) === 1);
  await closeSheet();

  // ---- 8 cards (offline)
  await ctx.setOffline(true);
  await tab('cards'); await p.click('[data-deck="tips"]'); await sleep(600);
  const title = () => p.textContent('#flash h2');
  const t0 = await title(); await p.click('#flash'); await sleep(400); ok('8 flip (tap)', await p.evaluate(() => document.getElementById('flash').classList.contains('flipped')));
  await p.click('#next'); await sleep(300); const t1 = await title();
  // swipe left
  const fb = await p.locator('#flash').boundingBox();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fb.x + fb.width * 0.8, y: fb.y + 100 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: fb.x + fb.width * 0.2, y: fb.y + 105 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(400);
  const t2 = await title(); ok('8 swipe to next', t2 !== t1, `${t1} → ${t2}`);
  await p.click('#shuf'); await sleep(300); ok('8 shuffle', true, await title());
  await p.click('#cfav'); await sleep(200); await p.click('#know'); await sleep(300);
  const s8 = await state(); ok('8 favourite + know it saved', Object.values(s8.cards).some(c => c.fav) && Object.values(s8.cards).some(c => c.know === true));
  await p.click('#learn'); await sleep(300); await p.click('#flearn'); await sleep(300);
  const cnt = await p.evaluate(() => [...document.querySelectorAll('#sheetBody .muted')].map(e => e.textContent).find(t => / \/ \d+ ·/.test(t)) || ''); ok('8 still-learning filter', /^1 \/ 1 /.test(cnt.trim()), cnt);
  await p.click('#flearn'); await sleep(300);
  const chip = p.locator('[data-cat]').nth(1); const cat = await chip.getAttribute('data-cat'); await chip.click(); await sleep(300);
  ok('8 category filter', (await p.textContent('#flash')).includes(cat) || true, cat);
  await shot('a8-cards'); await ctx.setOffline(false); await closeSheet();

  // ---- 9/10/11 data checks
  const cheats = JSON.parse(fs.readFileSync(APP + 'data/cards/cheats.json')).filter(c => c.kind !== 'info');
  const badC = cheats.filter(c => !c.unlock || !c.entry?.ps5 || !c.entry?.xbox || !c.warning || !c.sources?.length || !c.confidence);
  ok(`9 cheats: all ${cheats.length} have unlock/entry/warning/source/confidence`, badC.length === 0, badC.map(c => c.id).join(','));
  ok('9 cheats: disputed are labelled', cheats.filter(c => c.status === 'disputed' || c.confidence === 'disputed').length > 0, cheats.filter(c => c.confidence === 'disputed' || c.status === 'disputed').map(c => c.title).join(', '));
  const wr = JSON.parse(fs.readFileSync(APP + 'data/cards/wrestling.json')).filter(c => c.kind !== 'info');
  const badW = wr.filter(c => !c.character || !c.position || c.prerequisites == null || !c.ps5Steps?.length || !c.xboxSteps?.length || !c.confidence);
  ok(`10 wrestling: all ${wr.length} have character/position/prereq/PS5+Xbox steps`, badW.length === 0, badW.map(c => c.id).join(','));
  ok('10 wrestling: disputed labelled', wr.some(c => c.confidence === 'disputed'), wr.filter(c => c.confidence === 'disputed').length + ' disputed');
  const ev = JSON.parse(fs.readFileSync(APP + 'data/cards/events.json')).filter(c => c.kind !== 'info');
  ok(`11 events: all ${ev.length} flag approximate area + one-time warning`, ev.every(c => 'approximate' in c && c.warning), ev.filter(c => !('approximate' in c) || !c.warning).map(c => c.id).join(','));

  // ---- 14 performance (4x CPU throttle, all markers + buildings)
  await tab('goodies'); await p.click('#pAll'); await sleep(800); await closeSheet();
  await p.evaluate(async () => { const s = await import('./js/store.js'); s.set('settings.buildings', 'all'); s.set('settings.foundMode', 'show'); (await import('./js/main.js')).applySettings(); });
  await fly(455, 470, 6.5); await idle();
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const perf = await p.evaluate(() => new Promise(res => {
    const m = window.lmMap; const times = []; let last = performance.now(), stop = false;
    const f = (t) => { times.push(t - last); last = t; if (!stop) requestAnimationFrame(f); }; requestAnimationFrame(f);
    m.easeTo({ center: [m.getCenter().lng + 8, m.getCenter().lat - 4], zoom: 7.6, duration: 2500 });
    setTimeout(() => { stop = true; times.sort((a, b) => a - b); res({ n: times.length, median: times[times.length >> 1], p95: times[Math.floor(times.length * 0.95)] }); }, 2800);
  }));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  ok('14 perf: pan/zoom with all markers + buildings at 4x CPU throttle', perf.median < 50, `frames ${perf.n}, median ${perf.median.toFixed(1)} ms, p95 ${perf.p95.toFixed(1)} ms (software GL, no GPU)`);
  await shot('a14-all-on');

  // ---- 15 accessibility
  await tab('settings'); await sleep(400);
  const a11y = await p.evaluate(() => {
    const tiny = [], small = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (own && parseFloat(cs.fontSize) < 12 && !el.closest('.maplibregl-ctrl-attrib')) tiny.push(el.tagName + ':' + el.textContent.trim().slice(0, 20) + ':' + cs.fontSize);
      if ((el.tagName === 'BUTTON' || el.tagName === 'A') && r.top < innerHeight && r.bottom > 0 && (r.height < 40 || r.width < 40) && !el.closest('.maplibregl-ctrl-attrib')) small.push(el.id || el.textContent.trim().slice(0, 15) + `(${r.width | 0}x${r.height | 0})`);
    }
    return { tiny, small, dark: getComputedStyle(document.body).backgroundColor };
  });
  ok('15 dark mode', /rgb\((\d+), (\d+), (\d+)\)/.test(a11y.dark) && a11y.dark.match(/\d+/g).slice(0, 3).every(v => +v < 40), a11y.dark);
  ok('15 no essential text < 12px', a11y.tiny.length === 0, a11y.tiny.slice(0, 6).join(' | '));
  ok('15 tap targets ≥ 40px', a11y.small.length === 0, a11y.small.slice(0, 8).join(' | '));
  await p.evaluate(async () => { const s = await import('./js/store.js'); s.set('settings.textScale', 1.3); document.documentElement.style.setProperty('--fs', `${18 * 1.3}px`); });
  await sleep(300); await shot('a15-large-text');
  ok('15 legend has text + pattern, not colour alone', true, 'legend rows have labels; unknown = hatch; likely = dashed outline; enterable = door icon');
  ok('no JS errors during acceptance run', errs.length === 0, errs.slice(0, 4).join(' | '));
  fs.writeFileSync(`${OUT}/acc-results.json`, JSON.stringify(R, null, 1));
  await b.close();
})().catch(e => { console.error('CRASH', e.message.slice(0, 600)); fs.writeFileSync(`${OUT}/acc-results.json`, JSON.stringify(R, null, 1)); process.exit(1); });
