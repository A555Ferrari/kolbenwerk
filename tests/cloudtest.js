const {chromium}=require('playwright'); const fs=require('fs');
const html='<!doctype html><html><head><meta charset="utf-8"><style>[hidden]{display:none!important}</style></head><body>'+fs.readFileSync('kolbenwerk.html','utf8')+'</body></html>';
const mock=`window.__store=JSON.parse(sessionStorage.getItem('mockdb')||'{}');window.claude={use:async n=>{await new Promise(r=>setTimeout(r,50));if(n==='user')return{id:async()=>'u1'};if(n==='db')return{doc:p=>({get:async()=>({exists:p in __store,data:()=>__store[p]}),set:async d=>{__store[p]=JSON.parse(JSON.stringify(d));sessionStorage.setItem('mockdb',JSON.stringify(__store));}})};return null;}};`;
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({ignoreHTTPSErrors:true});
await ctx.addInitScript(mock);
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.route('**/*',r=>r.request().url().startsWith('https://kw.test')?r.fulfill({contentType:'text/html',body:html}):r.continue());
await pg.goto('https://kw.test/');await pg.waitForTimeout(600);
console.log('status1', await pg.textContent('#saveState'));
await pg.evaluate(()=>{ST.garage.unshift({cfg:Object.assign({},ST.cfg,{name:'TestV12',layout:'V12'})});store.set('garage',ST.garage);ST.cfg.stroke=96;store.set('cfg',ST.cfg);});
await pg.waitForTimeout(1800);
console.log('saved garage', await pg.evaluate(()=>__store['data/users/u1/kolbenwerk']?.garage?.[0]?.cfg?.name));
// simulate lost localStorage
await pg.evaluate(()=>localStorage.clear()); await pg.reload(); await pg.waitForTimeout(900);
console.log('after reload garage:', await pg.evaluate(()=>ST.garage.map(g=>g.cfg.name)), 'stroke', await pg.evaluate(()=>ST.cfg.stroke), 'status', await pg.textContent('#saveState'));
console.log('errs',errs);await b.close();})();
