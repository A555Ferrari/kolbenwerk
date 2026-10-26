const {chromium}=require('playwright'); const fs=require('fs');
const html='<!doctype html><html><head><meta charset="utf-8"><style>[hidden]{display:none!important}</style></head><body>'+fs.readFileSync('kolbenwerk.html','utf8')+'</body></html>';
const mock=`window.__store={};window.claude={use:async n=>{if(n==='user')return{id:async()=>'u1',isOwner:async()=>true};if(n==='db')return{doc:p=>({get:async()=>({exists:p in __store,data:()=>__store[p]}),set:async d=>{__store[p]=JSON.parse(JSON.stringify(d));}}),collection:c=>({get:async()=>({docs:Object.keys(__store).filter(k=>k.startsWith(c+'/')&&k.split('/').length===2).map(k=>({id:k.split('/')[1],exists:true,data:()=>__store[k]}))})})};return null;}};`;
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({ignoreHTTPSErrors:true,viewport:{width:1400,height:1000}});await ctx.addInitScript(mock);
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.route('**/*',r=>r.request().url().startsWith('https://kw.test')?r.fulfill({contentType:'text/html',body:html}):r.continue());
await pg.goto('https://kw.test/');await pg.waitForTimeout(400);
const drive=(mode)=>pg.evaluate((mode)=>{ raceStart(); let guard=0; while((RACE.phase==='count'||RACE.phase==='run')&&guard++<40000){ raceStep(0.004); const st=RACE.st; if(RACE.phase==='run'&&st.shiftT<=0&&st.gi<st.cs.R.length-1){ if(mode==='perfect'&&st.rpm>=st.cs.shift[st.gi]-20) raceShiftUser(); if(mode==='early'&&st.rpm>=st.cs.shift[st.gi]*0.75) raceShiftUser(); if(mode==='late'&&st.cut&&RACE.limT>0.6) raceShiftUser(); } }
 const r=RACE.result; return r&&{t100:r.run.t100&&+r.run.t100.toFixed(2),t200:r.run.t200&&+r.run.t200.toFixed(2),t300:r.run.t300&&+r.run.t300.toFixed(2),qm:r.run.qm,shifts:r.run.shifts,win:r.win,dnf:r.run.dnf,opp:RACE.opp.name}; },mode);
for (const name of ['V12 Gran','Startmotor','Reihen-6 Turbo','F1 V10']) {
  await pg.evaluate((n)=>{const p=PRESETS.find(p=>p.name.startsWith(n)); ST.fromPreset=true; loadCfg(Object.assign({},p.cfg,{name:p.name})); S.health=100; S.blown=null; pickOpp();},name);
  console.log(name, 'auto:', JSON.stringify(await pg.evaluate(()=>{ensureAcc(true);const a=ST.m.acc;return {t100:+a.t100.toFixed(2),qm:a.qm&&+a.qm.t.toFixed(2)}})));
  for (const m of ['perfect','early','late']) console.log('  ',m, JSON.stringify(await drive(m)));
}
console.log('runs', await pg.evaluate(()=>ST.runs.length), 'rank rows', await pg.evaluate(()=>{setMode('race');renderRanking();return document.querySelectorAll('#rankBody tr').length}));
await pg.evaluate(()=>{document.querySelector('#rankTab button[data-t="friends"]').click()}); await pg.waitForTimeout(200);
await pg.fill('#nick','King'); await pg.click('#postBest'); await pg.waitForTimeout(300);
console.log('board rows', await pg.evaluate(()=>document.querySelectorAll('#rankBody tr').length), await pg.textContent('#boardMsg'));
await pg.evaluate(()=>{document.querySelector('details').open=true}); await pg.fill('#importRun', JSON.stringify({nick:'Matteo<script>',runs:[{name:'GTR<b>',ps:600,t100:2.9,qm:10.5,vTop:300}]})); await pg.click('#importBtn'); await pg.waitForTimeout(300);
console.log('after import rows', await pg.evaluate(()=>document.querySelectorAll('#rankBody tr').length), 'escaped', await pg.evaluate(()=>document.getElementById('rankBody').innerHTML.includes('&lt;script&gt;')));
await pg.screenshot({path:'race_rank.png'});
console.log('errs',errs);await b.close();})();
