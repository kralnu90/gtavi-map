// Permanent Upgrades & Missables (v0.1.6). usage: OUT=dir node tests/upgrades.test.js [baseUrl]
// Phone-size (Pixel 7). Covers: deck sections, card fields, sorting/filters, done ticks across reload,
// Show on map reveal, traffic-light badges (map, cards, lists), story warning + guard, spoiler-light,
// checklist order/progress, backup, Goodies/100% summary, and offline use from the service worker cache.
const { chromium, devices } = require('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = process.env.OUT || '/tmp';
(async () => {
  const b = await chromium.launch(); const errs = [], res = [];
  const ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${i}`); };
  const ctx = await b.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  const ready = async () => { await p.waitForFunction(() => window.lmMap && window.lmMap.loaded()); await p.waitForFunction(async () => (await import('./js/upgrades.js')).isReady()); await p.waitForTimeout(300); };
  const body = () => p.locator('#sheetBody').innerText();
  const U = (f, a) => p.evaluate(f, a);

  await p.goto(BASE); await ready();
  await U(async () => { const s = await import('./js/store.js'); s.S().seenVersion = '0.1.6'; s.S().upg = {}; s.S().story = null; s.S().settings.spoilerLight = true; s.S().settings.missOnly = false; s.save(true); });
  await p.reload(); await ready();
  const data = await (await p.request.get(BASE + 'data/upgrades.json')).json();
  const story = await (await p.request.get(BASE + 'data/story.json')).json();

  // ---- deck: sections + card fields
  await p.click('[data-tab=cards]'); await p.waitForTimeout(300); await p.click('#oUpg'); await p.waitForTimeout(500);
  const tiles = await p.locator('.sec-tile').allInnerTexts();
  const secCounts = Object.fromEntries(data.sections.map((s) => [s.name, data.items.filter((i) => i.sec.includes(s.key)).length]));
  ok('deck: All + 5 section tiles with progress', tiles.length === 6 && data.sections.every((s) => tiles.some((t) => t.includes(s.name) && t.includes(`0 / ${secCounts[s.name]} done`))), JSON.stringify(secCounts));
  const deckN = data.items.filter((i) => i.sec.length).length;
  ok('deck: every card listed under All', await p.locator('.upg').count() === deckN, `${deckN} cards`);
  const fields = await p.$$eval('.upg', (els) => els.every((e) => e.querySelector('.who i') && e.querySelector('.who').innerText.trim().length > 1
    && e.querySelector('.badge.green, .badge.amber, .badge.red') && e.querySelector('[data-map]') && e.querySelector('[data-done]')));
  ok('card fields: character icon+label, confidence, Show on map, Done tick', fields);
  await p.screenshot({ path: OUT + '/upg-deck.png' });
  // open one card (Final Flush is not a spoiler, so its name shows)
  const ff = p.locator('.upg[data-id=final-flush]'); await ff.locator('summary').click(); await p.waitForTimeout(200);
  const fft = await ff.innerText();
  ok('card back: numbered steps, sources, confidence', (await ff.locator('ol.steps li').count()) === 5 && /Sources:/.test(fft) && /Confirmed/.test(fft) && /Stamina/.test(fft));
  await ff.scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/upg-card.png' });
  // section filter
  await p.click('.sec-tile[data-sec=character]'); await p.waitForTimeout(250);
  ok('section filter: Character upgrades', await p.locator('.upg').count() === secCounts['Character upgrades']);
  await p.click('.sec-tile[data-sec=""]'); await p.waitForTimeout(250);
  // sort by payout
  await p.click('#sPay'); await p.waitForTimeout(250);
  const order = await p.$$eval('.upg', (els) => els.map((e) => e.dataset.id));
  const pays = order.map((id) => data.items.find((i) => i.id === id).pay || 0);
  ok('sort: payout highest first', pays.every((v, i) => i === 0 || pays[i - 1] >= v) && pays[0] === Math.max(...pays), pays.slice(0, 5).join(','));
  await p.click('#sPay');
  // character filter
  await p.click('[data-who=lucia]'); await p.waitForTimeout(250);
  const who = await p.$$eval('.upg', (els) => els.map((e) => e.dataset.id));
  ok('filter: Lucia (Lucia, both, whoever does it)', who.length > 0 && who.every((id) => ['lucia', 'both', 'either'].includes(data.items.find((i) => i.id === id).who)), `${who.length}`);
  await p.click('[data-who=lucia]');
  // missable only
  await p.click('#sMiss'); await p.waitForTimeout(250);
  const mo = await p.$$eval('.upg', (els) => els.map((e) => e.dataset.id));
  ok('filter: missable only', mo.length === data.items.filter((i) => i.sec.length && i.miss).length && mo.every((id) => data.items.find((i) => i.id === id).miss));
  await p.click('#sMiss');
  // done tick + persistence
  await p.locator('.upg[data-id=final-flush] [data-done]').click(); await p.waitForTimeout(300);
  await p.click('#sNot'); await p.waitForTimeout(250);
  ok('filter: not done hides ticked card', await p.locator('.upg[data-id=final-flush]').count() === 0);
  await p.click('#sNot');
  await p.reload(); await ready();
  await p.click('[data-tab=cards]'); await p.waitForTimeout(300); await p.click('#oUpg'); await p.waitForTimeout(400);
  const t2 = await p.locator('.sec-tile[data-sec=character]').innerText();
  ok('done tick survives reload + section progress', /1 \/ \d+ done/.test(t2) && /✓ Done/.test(await p.locator('.upg[data-id=final-flush] [data-done]').innerText()), t2.replace(/\n/g, ' '));

  // ---- Show on map: reveal ignores filters and Hide found, changes nothing
  await U(async () => { (await import('./js/filters.js')).hideAll(); const s = await import('./js/store.js'); s.set('settings.foundMode', 'hide'); s.S().found['easter-egg-230'] = 1; s.save(true); });
  const before = await U(async () => JSON.stringify([(await import('./js/store.js')).S().filters, (await import('./js/store.js')).S().settings]));
  await p.locator('.upg[data-id=experimental-drug] [data-map]').click(); await p.waitForTimeout(1500);
  const rv = await U(() => { const f = window.lmMap.querySourceFeatures('reveal'); return f.map((x) => x.properties.id); });
  const after = await U(async () => JSON.stringify([(await import('./js/store.js')).S().filters, (await import('./js/store.js')).S().settings]));
  ok('Show on map: hidden pin revealed, card open, settings unchanged', rv.includes('easter-egg-230') && before === after && /Experimental Drug/.test(await p.locator('#sheetTitle').innerText()) && await p.locator('#revealPill').count() === 1, rv.join());
  await p.screenshot({ path: OUT + '/upg-showonmap.png' });
  await p.click('#revealPill'); await p.waitForTimeout(300);
  ok('reveal clears', (await U(() => window.lmMap.querySourceFeatures('reveal').length)) === 0 && await p.locator('#revealPill').count() === 0);
  await U(async () => { (await import('./js/filters.js')).applyGoodies(); const s = await import('./js/store.js'); s.set('settings.foundMode', 'dim'); delete s.S().found['easter-egg-230']; s.save(true); });

  // ---- traffic lights on the map
  await U(async () => { const u = await import('./js/upgrades.js'); u.setPos('c1-start'); u.toggleMissOnly(true); });
  await p.waitForTimeout(500);
  const drawn = await U(async () => { const u = await import('./js/upgrades.js'); const want = [...u.missPinSet()].sort(); const got = [...new Set(window.lmMap.querySourceFeatures('markers').filter((f) => !f.properties.cluster).map((f) => f.properties.id))]; return { want: want.length, extra: got.filter((g) => !want.includes(g)).length }; });
  ok('Missables only: no other pins drawn', drawn.extra === 0 && drawn.want > 20, JSON.stringify(drawn));
  await U(async () => { const { D } = await import('./js/data.js'); const m = D.byId.get('unique-weapon-039'); window.lmMap.jumpTo({ center: [(m.x / 1024) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * m.y) / 1024))) * 180) / Math.PI], zoom: 8.6 }); });
  await p.waitForTimeout(1200);
  const rings = await U(() => ({ red: document.querySelectorAll('.miss-ring.red').length, orange: document.querySelectorAll('.miss-ring.orange').length, txt: [...document.querySelectorAll('.miss-ring .mt')].map((e) => e.textContent), anim: getComputedStyle(document.querySelector('.miss-ring.red'), '::before').animationName }));
  ok('map: red ring with MISSABLE text, orange dashed ring with FOR NOW', rings.red > 0 && rings.orange > 0 && rings.txt.includes('MISSABLE') && rings.txt.includes('FOR NOW') && rings.anim === 'miss-pulse', JSON.stringify(rings));
  const off = await U(async () => { const { D } = await import('./js/data.js'); const m = D.byId.get('unique-weapon-039'); const pt = window.lmMap.project([(m.x / 1024) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * m.y) / 1024))) * 180) / Math.PI]);
    const r = window.lmMap.getContainer().getBoundingClientRect(); let best = 1e9; for (const e of document.querySelectorAll('.miss-ring')) { const b = e.getBoundingClientRect(); best = Math.min(best, Math.hypot(b.x + b.width / 2 - r.x - pt.x, b.y + b.height / 2 - r.y - pt.y)); } return Math.round(best); });
  ok('map: ring centred on its pin', off <= 2, off + ' px');
  await U(async () => (await import('./js/ui.js')).closeAll()); await p.waitForTimeout(300);
  await p.screenshot({ path: OUT + '/upg-map-rings.png' });
  // marker card badge
  await U(async () => { const { D } = await import('./js/data.js'); (await import('./js/details.js')).openMarker(D.byId.get('unique-weapon-039'), { fly: false }); }); await p.waitForTimeout(600);
  ok('marker card: MISSABLE badge links to the item', /MISSABLE/.test(await p.locator('#relUpg').innerText()));
  await U(async () => (await import('./js/ui.js')).closeAll());
  // reduced motion: steady ring
  const rctx = await b.newContext({ ...devices['Pixel 7'], reducedMotion: 'reduce' }); const rp = await rctx.newPage();
  await rp.goto(BASE); await rp.waitForFunction(() => window.lmMap && window.lmMap.loaded());
  await rp.evaluate(async () => { const s = await import('./js/store.js'); s.S().seenVersion = '0.1.6'; s.S().settings.missOnly = true; s.save(true); });
  await rp.reload(); await rp.waitForFunction(() => window.lmMap && window.lmMap.loaded()); await rp.waitForFunction(async () => (await import('./js/upgrades.js')).isReady());
  await rp.evaluate(async () => { const { D } = await import('./js/data.js'); const m = D.byId.get('unique-weapon-039'); window.lmMap.jumpTo({ center: [(m.x / 1024) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * m.y) / 1024))) * 180) / Math.PI], zoom: 8.6 }); });
  await rp.waitForTimeout(1200);
  const rm = await rp.evaluate(() => { const e = document.querySelector('.miss-ring.red'); return e && [getComputedStyle(e, '::before').animationName, getComputedStyle(e.querySelector('.mr')).borderTopStyle]; });
  ok('reduced motion: red ring steady (no pulse), still shown', rm && rm[0] === 'none' && rm[1] === 'solid', JSON.stringify(rm));
  await rctx.close();

  // ---- story warning before a point of no return
  await U(async () => { const u = await import('./js/upgrades.js'); u.toggleMissOnly(false); u.setPos('tourist-trap'); });
  await p.click('[data-tab=cards]'); await p.waitForTimeout(300); await p.click('#oStory'); await p.waitForTimeout(500);
  const exp = data.items.filter((i) => i.miss && (i.until === 'tourist-trap' || i.during === 'tourist-trap'));
  const wt = await p.locator('#missWarn').innerText();
  ok('warning: “Before you start Tourist Trap: N missables expire — …”', new RegExp(`Before you start “Tourist Trap”: ${exp.length} missables expire — `).test(wt), wt.split('\n')[0]);
  ok('warning rows: character, reward/steps or hidden name, Show on map, done tick', await p.locator('#missWarn .upg').count() === exp.length && await p.locator('#missWarn .upg .who').count() === exp.length && await p.locator('#missWarn [data-map]').count() === exp.length && await p.locator('#missWarn [data-done]').count() === exp.length);
  const veiled = await p.locator('#missWarn .reveal').count();
  ok('spoiler-light on: story item names hidden until tapped', veiled === exp.filter((i) => i.spoil).length && veiled > 0, `${veiled} hidden`);
  await p.locator('#missWarn .reveal').first().click(); await p.waitForTimeout(200);
  ok('tap reveals one name', await p.locator('#missWarn .reveal').count() === veiled - 1);
  const laterHidden = await p.locator('.ms-row[disabled]').count();
  ok('spoiler-light on: later mission names hidden', laterHidden === story.milestones.length - 1 - story.milestones.findIndex((m) => m.id === 'tourist-trap') && !/Cartel Heist/.test(await body()), `${laterHidden} hidden`);
  await p.screenshot({ path: OUT + '/upg-warning.png' });
  await p.locator('#missWarn [data-done]').first().click(); await p.waitForTimeout(300);
  ok('done item drops out of the warning', await p.locator('#missWarn .upg').count() === exp.length - 1);
  // the guard: advancing asks first
  await p.click('#adv'); await p.waitForTimeout(300);
  ok('guard: starting the mission asks first', /Before you start “Tourist Trap”/.test(await p.locator('#modal').innerText()));
  await p.locator('#modal [data-v="0"]').click(); await p.waitForTimeout(200);
  ok('guard: Go back keeps position', (await U(async () => (await import('./js/store.js')).S().story)) === 'tourist-trap');
  await p.click('#adv'); await p.waitForTimeout(300); await p.locator('#modal [data-v="1"]').click(); await p.waitForTimeout(300);
  ok('guard: started anyway moves on', (await U(async () => (await import('./js/store.js')).S().story)) === 'home-sweet-home');
  // spoiler-light off
  await p.locator('#sl').uncheck(); await p.waitForTimeout(300);
  ok('spoiler-light off: all mission names and item names shown', await p.locator('.ms-row[disabled]').count() === 0 && /The Cartel Heist/.test(await body()) && await p.locator('.reveal').count() === 0);
  await p.locator('#sl').check(); await p.waitForTimeout(200);

  // ---- checklist
  await U(async () => (await import('./js/upgrades.js')).setPos('c1-start'));
  await p.click('[data-tab=cards]'); await p.waitForTimeout(300); await p.click('#oMiss'); await p.waitForTimeout(500);
  const miss = data.items.filter((i) => i.miss), ticked = await U(async () => Object.keys((await import('./js/store.js')).S().upg)), doneN = ticked.filter((id) => miss.some((i) => i.id === id)).length;
  const ct = await body();
  ok('checklist: “Missables secured: X of Y”', ct.includes(`Missables secured: ${doneN} of ${miss.length}`), `${doneN} of ${miss.length}`);
  const heads = await p.locator('h3.grp').allInnerTexts();
  const chs = heads.map((t) => (t.match(/Chapter (\d)/) || [0, 9])[1] * 1);
  ok('checklist: grouped by point of no return, story order', chs.every((c, i) => i === 0 || chs[i - 1] <= c) && chs[0] === 1 && /Any time/.test(heads.at(-1)), heads.map((x) => x.replace(/\n/g, ' ')).join(' | '));
  ok('checklist: rows have badge, character, map, done', await p.locator('.upg').count() === miss.length && await p.locator('.upg .badge.miss-red, .upg .badge.miss-orange').count() === miss.length);
  await p.screenshot({ path: OUT + '/upg-checklist.png' });

  // ---- Goodies + 100% summary
  await p.click('[data-tab=goodies]'); await p.waitForTimeout(700);
  ok('Goodies shows missables summary', /Missables/.test(await body()) && /secured/.test(await body()));
  await p.click('[data-tab=complete]'); await p.waitForTimeout(700);
  ok('100% shows missables summary', /secured/.test(await body()));

  // ---- backup / restore
  const bk = await U(async () => { const s = await import('./js/store.js'); const x = s.exportBackup('0.1.6'); const d = s.diffBackup(x).find((r) => r[0] === 'upg');
    s.S().upg = {}; s.S().story = null; s.applyBackup(x, 'replace'); return { has: Object.keys(x.data.upg).length, story: x.data.story, diff: d, back: Object.keys(s.S().upg).length, st: s.S().story }; });
  ok('backup includes ticks + story position, restore brings them back', bk.has === ticked.length && bk.story === 'c1-start' && bk.back === ticked.length && bk.st === 'c1-start', JSON.stringify(bk));

  // ---- offline (served from the service worker cache)
  await p.waitForFunction(async () => !!(await navigator.serviceWorker.ready).active);
  await p.reload(); await ready();
  const cached = await U(async () => { const c = await caches.open('shell-0.1.6'); return [!!(await c.match('data/upgrades.json')), !!(await c.match('data/story.json')), !!(await c.match('js/upgrades.js'))]; });
  ok('offline data: upgrades, story and module in the app cache', cached.every(Boolean), JSON.stringify(cached));
  await ctx.setOffline(true);
  await p.reload(); await ready();
  await p.click('[data-tab=cards]'); await p.waitForTimeout(300); await p.click('#oUpg'); await p.waitForTimeout(500);
  ok('offline: deck opens with ticks kept', await p.locator('.upg').count() === deckN && /✓ Done/.test(await p.locator('.upg[data-id=final-flush] [data-done]').innerText()));
  await ctx.setOffline(false);

  ok('no JS errors', errs.length === 0, errs.join(' | '));
  console.log(`${res.filter(Boolean).length}/${res.length} passed`); await b.close();
})();
