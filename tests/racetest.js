const {chromium}=require('playwright'); const fs=require('fs');
const html='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>[hidden]{display:none!important}</style></head><body>'+fs.readFileSync('kolbenwerk.html','utf8')+'</body></html>';
const mock=`window.__store=JSON.parse(sessionStorage.getItem('mockdb')||'{}');window.claude={use:async n=>{await new Promise(r=>setTimeout(r,30));if(n==='user')return{id:async()=>'u1',isOwner:async()=>true};if(n==='db')return{doc:p=>({get:async()=>({exists:p in __store,data:()=>__store[p]}),set:async d=>{__store[p]=JSON.parse(JSON.stringify(d));sessionStorage.setItem('mockdb',JSON.stringify(__store));}}),collection:c=>({get:async()=>({docs:Object.keys(__store).filter(k=>k.startsWith(c+'/')&&k.split('/').length===2).map(k=>({id:k.split('/')[1],exists:true,data:()=>__store[k]}))})})};return null;}};`;
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({ignoreHTTPSErrors:true,viewport:{width:1400,height:1000}});await ctx.addInitScript(mock);
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await pg.route('**/*',r=>r.request().url().startsWith('https://kw.test')?r.fulfill({contentType:'text/html',body:html}):r.continue());
await pg.goto('https://kw.test/');await pg.waitForTimeout(400);
// load V12 GT preset
await pg.click('.mode[data-mode="garage"]'); await pg.click('.preset[data-p="'+await pg.evaluate(()=>PRESETS.findIndex(p=>p.name.startsWith('V12 Gran')))+'"]');
await pg.click('.mode[data-mode="race"]'); await pg.waitForTimeout(300);
console.log('opp', await pg.evaluate(()=>document.getElementById('opp').value), 'auto acc', JSON.stringify(await pg.evaluate(()=>{const a=ST.m.acc;return a&&{t100:a.t100,t200:a.t200,qm:a.qm&&a.qm.t,v:a.vTop}})));
await pg.click('#raceStart');
// perfect shifting driver
for(let i=0;i<400;i++){ await pg.waitForTimeout(50); const s=await pg.evaluate(()=>({ph:RACE.phase,rpm:RACE.st.rpm,opt:RACE.st.cs.shift[RACE.st.gi],gi:RACE.st.gi,n:RACE.st.cs.R.length,sh:RACE.st.shiftT})); if(s.ph==='done')break; if(s.ph==='run'&&s.gi<s.n-1&&s.sh<=0&&s.rpm>=s.opt-60) await pg.keyboard.press('ArrowUp'); if(i===60) await pg.screenshot({path:'race_mid.png'}); }
const r=await pg.evaluate(()=>({ph:RACE.phase,res:RACE.result&&{t100:RACE.result.run.t100,t200:RACE.result.run.t200,t300:RACE.result.run.t300,qm:RACE.result.run.qm,shifts:RACE.result.run.shifts,win:RACE.result.win},runs:ST.runs.length}));
console.log(JSON.stringify(r));
await pg.waitForTimeout(500); await pg.screenshot({path:'race_end.png'});
// friends
await pg.click('#rankTab button[data-t="friends"]'); await pg.waitForTimeout(200);
await pg.fill('#nick','King'); await pg.click('#postBest'); await pg.waitForTimeout(400);
console.log('board', await pg.evaluate(()=>document.querySelectorAll('#rankBody .rank tr').length), await pg.textContent('#boardMsg'));
// lazy driver: never shift -> limiter
await pg.click('#raceStart'); await pg.waitForTimeout(9000); console.log('noshift', JSON.stringify(await pg.evaluate(()=>({ph:RACE.phase,v:Math.round(RACE.st.v*3.6),gi:RACE.st.gi}))));
await pg.setViewportSize({width:390,height:900}); await pg.waitForTimeout(300); console.log('mobile scrollW', await pg.evaluate(()=>document.documentElement.scrollWidth));
await pg.evaluate(()=>scrollTo(0,0)); await pg.screenshot({path:'race_mob.png',fullPage:true});
console.log('errs',errs);await b.close();})();
