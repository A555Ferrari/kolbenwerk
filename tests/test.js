const M = require('../src/model.js');
const P = {
  start: {layout:'R4',bore:81,stroke:77.4,redline:6800,cr:10.5,dur:248,lsa:112,adv:30,fuel:'gas',lambda:0.88,tb:55,prim:70,muffler:0,turbo:false,boost:0.8,tsize:1,ic:true},
  f20c: {layout:'R4',bore:87,stroke:84,redline:9000,cr:11.7,dur:285,lsa:110,adv:34,fuel:'gas',lambda:0.87,tb:64,prim:45,muffler:1,turbo:false,boost:0.8,tsize:1,ic:true},
  r6t: {layout:'R6',bore:86,stroke:86,redline:7000,cr:8.5,dur:250,lsa:114,adv:26,fuel:'gas',lambda:0.80,tb:75,prim:60,muffler:1,turbo:true,boost:1.2,tsize:2,ic:true},
  v8: {layout:'V8C',bore:103.25,stroke:92,redline:6600,cr:10.5,dur:262,lsa:110,adv:32,fuel:'gas',lambda:0.87,tb:95,prim:75,muffler:1,turbo:false,boost:0.8,tsize:1,ic:true},
  v10: {layout:'V10',bore:88,stroke:79,redline:9000,cr:12,dur:285,lsa:112,adv:34,fuel:'gas',lambda:0.87,tb:110,prim:50,muffler:2,turbo:false,boost:0.8,tsize:1,ic:true},
  v12: {layout:'V12',bore:95,stroke:76,redline:9000,cr:12,dur:270,lsa:112,adv:35,fuel:'gas',lambda:0.87,tb:130,prim:46,muffler:2,turbo:false,boost:0.8,tsize:1,ic:true},
};
for (const [k,c] of Object.entries(P)) {
  const m = M.curve(c);
  console.log(k, m.d.disp.toFixed(2)+'L', Math.round(m.peakPS)+'PS@'+m.peakPSRpm, Math.round(m.peakTq)+'Nm@'+m.peakTqRpm, 'ps', m.psRed.toFixed(1), 'knock', m.knockLimited, m.maxRetard.toFixed(1), 'bmep', m.maxBmep.toFixed(1), 'tbLoss', m.tbLoss.toFixed(2), m.boostFrom||'', m.chokeFrom||'', m.warnings.map(w=>w.sev+':'+w.t).join(' | '));
}
// prim shift
const s = P.start;
for (const pr of [30,50,70,90,110]) { const m=M.curve({...s,prim:pr}); console.log('prim',pr, m.peakTqRpm, Math.round(m.peakPS)); }
for (const cr of [10,12,13,14,15]) { const m=M.curve({...s,cr}); console.log('cr',cr, Math.round(m.peakPS), m.knockLimited, m.maxRetard.toFixed(1)); }
for (const a of [20,25,30,35,40,45]) { const m=M.curve({...s,adv:a}); console.log('adv',a, Math.round(m.peakPS), m.knockLimited); }
console.log('bestNoKnock', M.bestNoKnockPS(s));
for (const t of [0,1,2]) { const m=M.curve({...s,turbo:true,cr:9,boost:1.0,tsize:t}); console.log('turbo',t, Math.round(m.peakPS), m.boostFrom, m.chokeFrom, m.knockLimited, m.maxRetard.toFixed(1)); }
console.log('e85 turbo', Math.round(M.curve({...s,turbo:true,cr:9,boost:1.0,tsize:1,fuel:'e85'}).peakPS), M.curve({...s,turbo:true,cr:9,boost:1.0,tsize:1,fuel:'e85'}).knockLimited);
console.log('tb 40', M.curve({...s,tb:40}).tbLoss.toFixed(2));
