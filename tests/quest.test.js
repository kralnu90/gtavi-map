// Quests & side jobs (v0.1.5). usage: node tests/quest.test.js [baseUrl]
const { chromium, devices } = require('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8765/';
(async () => { const b=await chromium.launch(); const errs=[]; const res=[];
 const ok=(n,c,i='')=>{res.push(c);console.log(`${c?'PASS':'FAIL'} ${n} ${i}`)};
 const ctx=await b.newContext({...devices['Pixel 7'], deviceScaleFactor:2}); const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 // pre-existing tick on a vehicle request must survive the re-filing
 await p.goto(BASE); await p.waitForFunction(()=>window.lmMap&&window.lmMap.loaded()); 
 await p.evaluate(async()=>{const s=await import('./js/store.js'); s.S().found['vehicle-request-001']=1; s.S().seenVersion='0.1.5'; s.save(true);});
 await p.reload(); await p.waitForFunction(()=>window.lmMap&&window.lmMap.loaded()); await p.waitForTimeout(800);
 const k=await p.evaluate(async()=>{const {D}=await import('./js/data.js'); const g=D.groups.find(g=>g.key==='quests'); return {g:g&&g.kinds, n:g&&g.kinds.map(k=>D.kinds[k].total), vr:D.byId.get('vehicle-request-001').k};});
 ok('quest group + counts', JSON.stringify(k.n)==='[9,28,15,15]' && k.vr==='vehrequest', JSON.stringify(k));
 // Quests preset from Goodies tab
 await p.click('[data-tab=goodies]'); await p.waitForTimeout(400); await p.click('#pQuest'); await p.waitForTimeout(800);
 const en=await p.evaluate(async()=>[...(await import('./js/filters.js')).enabled()].sort().join());
 ok('Quests preset', en==='bret,sidemission,vehrequest,wyman', en);
 // spoiler veil (setting None)
 await p.evaluate(async()=>{const {D}=await import('./js/data.js'); (await import('./js/details.js')).openMarker(D.byId.get('strangers-012'));}); await p.waitForTimeout(900);
 const body=await p.locator('#sheetBody').innerText(); const open=await p.locator('details.spoil').getAttribute('open');
 ok('spoiler None: description folded, Mark done shown', open===null && /tap to reveal/.test(body) && /Mark done/.test(body) && /Quest/.test(body), '');
 await p.screenshot({path:(process.env.OUT||'/tmp')+'/quest-card.png'});
 await p.click('#mFound'); await p.waitForTimeout(300);
 ok('Mark done toggles + toast', /✓ Done/.test(await p.locator('#mFound').innerText()) && /Done:/.test(await p.locator('#toast').innerText()));
 await p.evaluate(async()=>{const s=await import('./js/store.js'); s.set('settings.spoiler',1); (await import('./js/ui.js')).rerender();}); await p.waitForTimeout(300);
 ok('spoiler Light: description shown', await p.locator('details.spoil').count()===0 && /President Russo/.test(await p.locator('#sheetBody').innerText()));
 // 100% page
 await p.click('[data-tab=complete]'); await p.waitForTimeout(600);
 const c=await p.locator('#sheetBody').innerText();
 ok('100% page quests section (2 done: tick kept + new)', /Quests & side jobs/.test(c) && /2 of 67 done/.test(c), (c.match(/\d+ of \d+ done/)||[''])[0]);
 await p.screenshot({path:(process.env.OUT||'/tmp')+'/quest-100.png'});
 ok('no JS errors', errs.length===0, errs.join(' | '));
 console.log(`${res.filter(Boolean).length}/${res.length} passed`); await b.close(); })();
