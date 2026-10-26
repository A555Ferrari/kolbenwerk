const {chromium}=require('playwright'); const fs=require('fs');
const html='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>[hidden]{display:none!important}</style></head><body>'+fs.readFileSync('kolbenwerk.html','utf8')+'</body></html>';
(async()=>{
 const b=await chromium.launch(); const pg=await b.newPage({ignoreHTTPSErrors:true,viewport:{width:1440,height:1000}});
 const errs=[]; pg.on('pageerror',e=>errs.push('PAGE '+e.message)); pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await pg.route('**/*', r=> r.request().url().startsWith('https://kw.test')? r.fulfill({contentType:'text/html',body:html}) : r.continue());
 await pg.goto('https://kw.test/'); await pg.waitForTimeout(400);
 const ev=f=>pg.evaluate(f);
 const set=async(k,v)=>pg.evaluate(([k,v])=>{const el=document.getElementById('l-'+k); if(!el) throw new Error('no lesson control '+k); if(el.type==='checkbox') el.checked=v; else el.value=v; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true}));},[k,v]);
 const passed=()=>ev(()=>!document.getElementById('lNext')?.disabled);
 const next=async()=>{await pg.click('#lNext'); await pg.waitForTimeout(150);};
 const title=()=>ev(()=>document.querySelector('#lesson h2').textContent);
 const rev=async(ms=2500)=>{ if(!(await ev(()=>S.running))){await pg.click('#start'); await pg.waitForTimeout(1500);} await pg.keyboard.down('Space'); await pg.waitForTimeout(ms); await pg.keyboard.up('Space'); };
 const report=async(label)=>console.log((await passed())?'OK  ':'FAIL', label, '|', (await ev(()=>document.getElementById('lAfterT')?.textContent||'')).slice(0,110));
 console.log('mode', await ev(()=>document.body.dataset.mode));
 // Stufe 1
 await pg.screenshot({path:'L1.png'});
 await rev(); await report(await title());await next();
 const box=await pg.locator('#dyno').boundingBox(); await pg.mouse.move(box.x+box.width*0.5, box.y+120); await pg.waitForTimeout(150); await report(await title()); await next();
 await set('stroke',90); await report(await title()); await pg.screenshot({path:'L1_hub.png'}); await next();
 await set('bore',88); await report(await title()); await next();
 await set('redline',8200); await report(await title()); await next();
 await set('layout','V8C'); await report(await title()); await next();
 console.log('unlocked', await ev(()=>ST.unlocked), 'final page:', await title());
 await pg.click('#lNextStage'); await pg.waitForTimeout(150);
 // Stufe 2
 await set('cr',12.2); await report(await title()); await next();
 await set('dur',290); await report(await title()); await next();
 await set('redline',8800); await set('stroke',80); await report(await title()); await next();
 await set('lsa',105); await report(await title()); await pg.screenshot({path:'L2.png'}); await next();
 await pg.click('#lNextStage'); await pg.waitForTimeout(150);
 // Stufe 3
 await set('adv',45); await report(await title()); await next();
 const best=await ev(()=>{let bestA=10,bestP=0;for(let a=10;a<=50;a+=0.5){const m=curve(Object.assign({},ST.cfg,{adv:a}));if(!m.knockLimited&&m.peakPS>bestP){bestP=m.peakPS;bestA=a;}}return bestA;});
 await set('adv',best); await report(await title()+' adv='+best); await next();
 await set('fuel','e85'); await set('cr',13); await report(await title()); await next();
 await set('lambda',1.02); await set('lambda',0.87); await report(await title()); await next();
 await pg.click('#lNextStage'); await pg.waitForTimeout(150);
 // Stufe 4
 await set('tb',40); await set('tb',140); await report(await title()); await next();
 const pr=await ev(()=>ST.cfg.prim); await set('prim', pr>60?pr-35:pr+35); await report(await title()); await next();
 await set('muffler',3); await report(await title()); await next();
 await pg.click('#lNextStage'); await pg.waitForTimeout(150);
 // Stufe 5 (sicherer Grundmotor)
 await set('turbo',true); await report(await title()); await next();
 await set('tsize',2); await ev(()=>{document.getElementById('dyn').checked=true}); await rev(7000); await report(await title()); await next();
 await set('boost',1.5); await set('cr',8.5); await set('fuel','e85'); await set('adv',16); await report(await title()+' knock='+await ev(()=>ST.m.knockLimited)); await next();
 await set('ic',false); await set('ic',true); await report(await title()); await next();
 console.log('unlocked', await ev(()=>ST.unlocked), 'final:', await title());
 await pg.click('#lNextStage'); await pg.waitForTimeout(150); console.log('stage6:', await title());
 // Modes
 await pg.click('.mode[data-mode="shop"]'); await pg.waitForTimeout(300); await pg.screenshot({path:'shop.png'});
 console.log('shop rows', await ev(()=>document.querySelectorAll('#controls .row').length));
 await pg.click('.mode[data-mode="garage"]'); await pg.waitForTimeout(200); await pg.click('.preset[data-p="7"]'); await pg.waitForTimeout(200);
 console.log('garage preset', await ev(()=>ST.cfg.name), await ev(()=>document.getElementById('presetMsg').textContent));
 await pg.screenshot({path:'garage.png'});
 // Neustart: Fortschritt bleibt
 await pg.reload(); await pg.waitForTimeout(500); console.log('after reload mode', await ev(()=>document.body.dataset.mode), 'unlocked', await ev(()=>ST.unlocked));
 // mobile learn
 await pg.click('.mode[data-mode="learn"]'); await pg.setViewportSize({width:390,height:860}); await pg.waitForTimeout(300);
 console.log('mobile scrollW', await ev(()=>document.documentElement.scrollWidth));
 await pg.evaluate(()=>window.scrollTo(0,0)); await pg.screenshot({path:'mob_learn.png'});
 console.log('ERRORS', errs);
 await b.close();
})();
