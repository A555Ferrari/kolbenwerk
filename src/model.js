// ===== Motor-Modell (vereinfachtes Mittelwert-Modell) =====
const EV = (n, step, alt) => Array.from({length:n}, (_, i) => [i*step, alt ? i%2 : 0]);
const LAYOUTS = {
  R3:  {name:'Reihen-3',  n:3,  ev:EV(3,240,false)},
  R4:  {name:'Reihen-4',  n:4,  ev:EV(4,180,false)},
  R5:  {name:'Reihen-5',  n:5,  ev:EV(5,144,false)},
  R6:  {name:'Reihen-6',  n:6,  ev:EV(6,120,false)},
  B4:  {name:'Boxer-4 (ungleiche Krümmer)', n:4, ev:[[0,0],[180,1],[360,0],[540,1]], uneq:true},
  V6:  {name:'V6',  n:6,  ev:EV(6,120,true)},
  V8C: {name:'V8 Crossplane', n:8, ev:[[0,0],[90,1],[180,1],[270,0],[360,1],[450,0],[540,0],[630,1]]},
  V8F: {name:'V8 Flatplane',  n:8, ev:EV(8,90,true)},
  V10: {name:'V10', n:10, ev:EV(10,72,true)},
  V12: {name:'V12', n:12, ev:EV(12,60,true)},
};
const FUELS = {
  gas:  {name:'Benzin 98', stoich:14.7, lhv:43.4, res:1.00, cool:1.00},
  e85:  {name:'E85',       stoich:9.8,  lhv:29.2, res:1.30, cool:1.03},
  meth: {name:'Methanol',  stoich:6.45, lhv:19.9, res:1.45, cool:1.07},
};
const MUFFLERS = [
  {name:'Serie', f:0.94, lp:900,  pop:0.015},
  {name:'Sport', f:0.97, lp:1700, pop:0.035},
  {name:'Offen', f:1.00, lp:3200, pop:0.06},
  {name:'Straight Pipe', f:1.01, lp:7000, pop:0.09},
];
const TURBOS = [
  {name:'Klein',  spool:0.65, cap:110, tau:0.35},
  {name:'Mittel', spool:1.00, cap:230, tau:0.60},
  {name:'Gross',  spool:1.45, cap:420, tau:1.00},
  {name:'Twin (2× gross)', spool:1.1, cap:840, tau:0.85},
];

const LIMITS = {
  layout:Object.keys(LAYOUTS), fuel:Object.keys(FUELS),
  bore:[60,110], stroke:[35,110], redline:[3500,20000], cr:[7.5,15], dur:[220,360], lsa:[102,120],
  adv:[10,50], lambda:[0.75,1.10], tb:[35,180], prim:[20,110], muffler:[0,3],
  boost:[0.2,2.5], tsize:[0,3],
};

function clampCfg(raw, base) {
  const c = Object.assign({}, base, raw || {});
  for (const k of ['bore','stroke','redline','cr','dur','lsa','adv','lambda','tb','prim','muffler','boost','tsize']) {
    let v = Number(c[k]); if (!isFinite(v)) v = base[k];
    c[k] = Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], v));
  }
  c.muffler = Math.round(c.muffler); c.tsize = Math.round(c.tsize);
  if (!LAYOUTS[c.layout]) c.layout = base.layout;
  if (!FUELS[c.fuel]) c.fuel = base.fuel;
  c.turbo = !!c.turbo; c.ic = !!c.ic; c.tbAuto = !!c.tbAuto;
  c.name = String(c.name || base.name).slice(0, 40);
  return c;
}

function derive(c) {
  const L = LAYOUTS[c.layout];
  const cc = Math.PI/4 * (c.bore/10)**2 * (c.stroke/10);
  const disp = L.n * cc / 1000;
  const overlap = c.dur - 2*c.lsa;
  return {
    n:L.n, cc, disp, overlap,
    camPeak: 2600 + (c.dur-220)*80 + Math.max(0, c.dur-300)*75 - (c.lsa-112)*25,
    camWidth: Math.max(1500, 3600 - (c.dur-220)*14 - overlap*6 + (c.lsa-112)*40) + Math.max(0, c.dur-300)*45,
    veMax: 0.86 + (c.dur-220)*0.0011 + Math.max(0,overlap)*0.0006,
    tune: 4.2e5 / c.prim,
    fuel: FUELS[c.fuel], muff: MUFFLERS[c.muffler], tur: TURBOS[c.tsize],
    spoolFull: Math.min(9500, Math.max(1500, 3400*TURBOS[c.tsize].spool*Math.sqrt(3/disp))),
  };
}

function effTb(c, d) {
  if (!c.tbAuto) return c.tb;
  const need = d.disp*c.redline/120*1.05/0.7;
  return Math.min(180, Math.max(35, Math.round(Math.sqrt(need/0.034))));
}
function veBase(c, d, rpm) {
  const ps = 2*c.stroke/1000*rpm/60;
  const cam = d.veMax*(0.55 + 0.45/(1+((rpm-d.camPeak)/d.camWidth)**2));
  const bump = 1 + 0.09*Math.exp(-(((rpm-d.tune)/1400)**2));
  const choke = 1/(1+(ps/(31 + 2*Math.min(1.5, Math.max(0, c.bore/c.stroke - 1))))**8);
  const demand = d.disp*rpm/120*cam*bump*choke;
  const tb = effTb(c, d);
  const cap = 0.034*tb*tb;
  const tbF = 1/Math.pow(1+0.5*(demand/cap)**4, 0.25);
  return {ve:cam*bump*choke*tbF*d.muff.f, tbF, ps};
}

// Ladedruck im eingeschwungenen Zustand (Volllast) als Druckverhältnis
function boostSS(c, d, rpm) {
  if (!c.turbo) return {pr:1, choked:false, target:1};
  const target = 1 + c.boost/1.013;
  const s0 = d.spoolFull*0.55, s1 = d.spoolFull;
  let t = Math.min(1, Math.max(0, (rpm-s0)/(s1-s0))); t = t*t*(3-2*t);
  let pr = 1 + (target-1)*t;
  const ve = veBase(c, d, rpm).ve;
  const prMax = d.tur.cap / Math.max(1, d.disp*rpm/120*ve);
  let choked = false;
  if (pr > prMax && t > 0.5) { choked = true; pr = Math.max(1, prMax); }
  return {pr, choked, target};
}

function point(c, d, rpm, pr) {
  const k = rpm/1000;
  const vb = veBase(c, d, rpm);
  const boostP = Math.max(0, pr-1);
  const iat = c.turbo ? 1 + (c.ic ? 0.04 : 0.22)*boostP : 1;
  const air = d.disp*1.184*vb.ve*pr/iat*d.fuel.cool;
  const lam = c.lambda;
  const powerF = lam <= 0.87 ? 1-0.9*(0.87-lam)**2 : lam <= 1 ? 1-0.3*(lam-0.87) : 0.961/lam;
  const eta = 0.90*(1 - Math.pow(c.cr, -0.28));
  const mbt = 12 + 18*Math.min(1, rpm/4500) + (c.bore-86)*0.15 - 4*boostP;
  const adv = c.adv*(0.4 + 0.6*Math.min(1, rpm/4500));
  const leanF = lam > 0.88 ? 1+(lam-0.88)*1.5 : 1-(0.88-lam)*0.5;
  const kload = c.cr*Math.pow(Math.max(pr,0.05), 0.75)*iat*leanF/d.fuel.res;
  const klim = 64 - 3.0*kload + 4*Math.min(1, rpm/7000) - (c.bore-86)*0.18;
  const advUsed = Math.max(0, Math.min(adv, klim));
  const effT = Math.max(0.3, 1 - 0.0016*(advUsed-mbt)**2);
  const W = air*d.fuel.lhv/d.fuel.stoich*powerF*eta*effT;
  const imep = W*10/d.disp;
  const fmep = 0.55 + 0.075*k + (k <= 10 ? 0.011*k*k : 1.1 + 0.14*(k-10)) + 0.02*d.n + (c.turbo ? 0.25*boostP : 0);
  const pmep = Math.max(0, 1-pr);
  const bmep = imep - fmep - pmep;
  const tq = bmep*100*d.disp/(4*Math.PI);
  const egt = 820 + 14*Math.max(0, mbt-advUsed) + (lam > 0.9 ? (lam-0.9)*900 : 0) - (lam < 0.85 ? (0.85-lam)*700 : 0) + 60*boostP;
  return {tq, imep, fmep, pmep, bmep, adv, advUsed, mbt, klim, knockOver:adv-klim, ve:vb.ve, tbF:vb.tbF, ps:vb.ps, egt};
}

function curve(c) {
  const d = derive(c);
  const pts = [];
  for (let rpm = 800; rpm <= c.redline + 1; rpm += 50) {
    const b = boostSS(c, d, rpm);
    const p = point(c, d, rpm, b.pr);
    p.rpm = rpm; p.pr = b.pr; p.choked = b.choked;
    p.kw = p.tq*rpm*2*Math.PI/60/1000; p.hp = p.kw*1.35962;
    pts.push(p);
  }
  const m = {d, pts};
  let best = pts[0], bestT = pts[0];
  for (const p of pts) { if (p.hp > best.hp) best = p; if (p.tq > bestT.tq) bestT = p; }
  m.peakPS = best.hp; m.peakPSRpm = best.rpm; m.peakTq = bestT.tq; m.peakTqRpm = bestT.rpm;
  m.psRed = 2*c.stroke/1000*c.redline/60;
  m.psPerL = m.peakPS/d.disp;
  const kn = pts.filter(p => p.rpm >= 1500 && p.knockOver > 0.5);
  m.knockLimited = kn.length > 0;
  m.maxRetard = kn.reduce((a, p) => Math.max(a, Math.min(p.knockOver, p.adv)), 0);
  m.knockHopeless = kn.some(p => p.klim < 2);
  m.knockFrom = kn.length ? kn[0].rpm : null;
  m.maxBmep = pts.reduce((a, p) => Math.max(a, p.bmep), 0);
  m.maxEgt = pts.reduce((a, p) => Math.max(a, p.egt), 0);
  m.tbAtRed = pts[pts.length-1].tbF;
  const ch = pts.find(p => p.choked); m.chokeFrom = ch ? ch.rpm : null;
  if (c.turbo) {
    const tgt = 1 + c.boost/1.013;
    const full = pts.find(p => p.pr >= 1 + 0.9*(tgt-1));
    m.boostFrom = full ? full.rpm : null;
    m.maxBoost = pts.reduce((a, p) => Math.max(a, p.pr-1), 0)*1.013;
  }
  // Leistungsverlust durch Drosselklappe bei Spitzenleistung
  const big = Object.assign({}, c, {tb:400, tbAuto:false});
  const dBig = derive(big);
  const bp = point(big, dBig, best.rpm, boostSS(big, dBig, best.rpm).pr);
  const bigHp = bp.tq*best.rpm*2*Math.PI/60/1000*1.35962;
  m.tbLoss = Math.max(0, 1 - best.hp/bigHp);
  m.idleRough = Math.max(0, d.overlap)/60 + Math.max(0, c.dur-250)/120;
  m.warnings = warnings(c, m);
  return m;
}

function bestNoKnockPS(c) {
  let best = 0;
  for (let a = 10; a <= 50; a++) {
    const m = curve(Object.assign({}, c, {adv:a}));
    if (!m.knockLimited && m.peakPS > best) best = m.peakPS;
  }
  return best;
}

function warnings(c, m) {
  const w = [], d = m.d, f = (x, n=1) => x.toFixed(n);
  if (m.psRed > 26) w.push({sev:'crit', t:'Kolbengeschwindigkeit zu hoch', d:`${f(m.psRed)} m/s bei ${c.redline} rpm. Über ~26 m/s flattern die Ventile und Pleuel können reissen. Hub kürzer oder Drehzahlgrenze runter.`});
  else if (m.psRed > 23) w.push({sev:'warn', t:'Kolbengeschwindigkeit hoch', d:`${f(m.psRed)} m/s bei der Drehzahlgrenze, das ist Rennmotor-Niveau. Geht, belastet aber Pleuel und Ventiltrieb.`});
  if (m.knockHopeless) w.push({sev:'crit', t:'Klopft sogar ohne Frühzündung', d:'Verdichtung, Ladedruck oder Sprit passen gar nicht zusammen: Selbst wenn die Kerze erst ganz oben zündet, klopft er. Verdichtung oder Ladedruck deutlich runter, oder E85/Methanol.'});
  else if (m.knockLimited) w.push({sev: m.maxRetard > 6 ? 'crit' : 'warn', t:'Motor klopft', d:`Ab ${m.knockFrom} rpm würde er klopfen. Der Klopfsensor nimmt bis zu ${f(m.maxRetard)}° Zündung zurück, das kostet Leistung${m.maxRetard > 6 ? ' und macht das Abgas sehr heiss' : ''}. Weniger Zündung, Verdichtung oder Ladedruck – oder klopffesterer Sprit.`});
  if (c.lambda > 1.0) w.push({sev:'crit', t:'Zu mager unter Volllast', d:`λ ${f(c.lambda,2)}: zu wenig Sprit. Die Verbrennung wird sehr heiss, Kolben und Ventile können schmelzen. Unter Volllast λ 0.80–0.90 fahren.`});
  else if (c.lambda > 0.93) w.push({sev:'warn', t:'Gemisch eher mager', d:`λ ${f(c.lambda,2)} unter Volllast ist grenzwertig${c.turbo ? ', mit Turbo gefährlich' : ''}. Etwas fetter (0.85–0.88) bringt mehr Leistung und kühlt.`});
  if (c.lambda < 0.78) w.push({sev:'info', t:'Sehr fett', d:'Viel Sprit verpufft unverbrannt, Leistung sinkt leicht, Zündkerzen verrussen.'});
  if (m.maxBmep > 30) w.push({sev:'crit', t:'Zylinderdruck extrem', d:`Mitteldruck ${f(m.maxBmep)} bar. Pleuel, Kolben und Kopfdichtung halten das nicht lange.`});
  else if (m.maxBmep > 23) w.push({sev:'warn', t:'Zylinderdruck sehr hoch', d:`Mitteldruck ${f(m.maxBmep)} bar. Serienteile sind meist für unter 20 bar gebaut.`});
  if (m.maxEgt > 1000) w.push({sev:'warn', t:'Abgas sehr heiss', d:`Bis ${Math.round(m.maxEgt)} °C. Ursache: zu wenig Zündung, mageres Gemisch oder viel Ladedruck.`});
  if (m.tbAtRed < 0.9) w.push({sev:'warn', t:'Ansaugung zu klein', d:`Bei ${c.redline} rpm verliert der Motor ${Math.round((1-m.tbAtRed)*100)}% Luft an der Drosselklappe. Er erstickt oben raus.`});
  if (c.redline > m.peakPSRpm + 1200) w.push({sev:'info', t:'Dreht über die Leistungsspitze hinaus', d:`Die meiste Leistung hat er bei ${m.peakPSRpm} rpm. Darüber wird er nur lauter, nicht schneller. Nocke schärfer oder Hub kürzer, wenn er oben mehr können soll.`});
  if (c.turbo) {
    if (m.chokeFrom) w.push({sev:'warn', t:'Turbo zu klein', d:`Ab ${m.chokeFrom} rpm schafft der Lader nicht mehr genug Luft, der Ladedruck bricht ein.`});
    if (m.boostFrom && m.boostFrom > 0.7*c.redline) w.push({sev:'warn', t:'Turbo zu gross', d:`Voller Ladedruck erst ab ${m.boostFrom} rpm. Darunter fühlt er sich schwach an (Turboloch).`});
    if (!m.boostFrom) w.push({sev:'warn', t:'Ladedruck kommt nie ganz', d:'Der Lader erreicht den Zieldruck im ganzen Drehzahlband nicht.'});
    if (c.cr > 10.5) w.push({sev:'warn', t:'Verdichtung hoch für Turbo', d:`${f(c.cr)}:1 mit Ladedruck gibt schnell Klopfen. Turbomotoren fahren meist 8.5–9.5:1.`});
    if (!c.ic && c.boost > 0.5) w.push({sev:'info', t:'Ohne Ladeluftkühler', d:'Die verdichtete Luft ist heiss: weniger Sauerstoff, mehr Klopfgefahr.'});
  }
  if (c.redline > 15000) w.push({sev:'info', t:'Ventile am Limit', d:'Über ca. 15\'000 rpm schaffen normale Ventilfedern es nicht mehr, die Ventile rechtzeitig zu schliessen. F1-Motoren schliessen sie darum mit Druckluft statt mit Federn (pneumatische Ventile).'});
  if (d.overlap > 70) w.push({sev:'info', t:'Sehr unruhiger Leerlauf', d:`${Math.round(d.overlap)}° Ventilüberschneidung. Klingt böse, läuft aber im Leerlauf schlecht.`});
  return w;
}

if (typeof module !== 'undefined') module.exports = {effTb, LAYOUTS, FUELS, MUFFLERS, TURBOS, LIMITS, clampCfg, derive, veBase, boostSS, point, curve, bestNoKnockPS};

// ===== Fahrphysik: Standardauto (1350 kg, Allrad, 7 Gänge, Sportreifen) =====
const CAR = {mass:1350, rw:0.33, eff:0.88, mu:1.2, cda:0.8, crr:0.012, ratios:[3.2, 2.25, 1.7, 1.36, 1.12, 0.93, 0.78], shiftTime:0.18};
const resist = v => 0.5*1.2*CAR.cda*v*v + CAR.crr*CAR.mass*9.81;
function carSetup(c, m) {
  const d = m.d, R = CAR.ratios, g = 9.81;
  const tqAt = (rpm, bf) => { const r = Math.max(800, rpm); const pr = 1 + (boostSS(c, d, r).pr - 1)*bf; return point(c, d, r, pr); };
  const P = m.peakPS/1.35962*1000*CAR.eff;
  let lo = 1, hi = 250;
  for (let i = 0; i < 50; i++) { const mid = (lo + hi)/2; if (resist(mid)*mid > P) hi = mid; else lo = mid; }
  const vA = lo;
  const fd = m.peakPSRpm*2*Math.PI*CAR.rw/(60*R[R.length-1]*vA);
  const rpmOf = (v, gi) => v/CAR.rw*R[gi]*fd*60/(2*Math.PI);
  const force = (rpm, gi) => tqAt(rpm, 1).tq*R[gi]*fd*CAR.eff/CAR.rw;
  const shift = R.slice(0, -1).map((r, gi) => {
    for (let rpm = 2000; rpm <= c.redline; rpm += 50) if (force(rpm*R[gi+1]/R[gi], gi+1) >= force(rpm, gi)) return rpm;
    return c.redline;
  });
  const grip = CAR.mu*CAR.mass*g;
  let vTop = 0;
  for (let v = 5; v < 160; v += 0.5) {
    let best = 0;
    for (let gi = 0; gi < R.length; gi++) { const r = rpmOf(v, gi); if (r > c.redline || r < 1500) continue; best = Math.max(best, Math.min(grip, force(r, gi))); }
    if (best >= resist(v)) vTop = v; else if (vTop > 0) break;
  }
  return {R, fd, rpmOf, tqAt, shift, vTop, grip, launch:Math.min(c.redline*0.75, Math.max(2500, m.peakTqRpm*0.9))};
}
function raceInit(c, m) { const cs = carSetup(c, m); return {cs, t:0, x:0, v:0, gi:0, shiftT:0, bf:c.turbo ? 0.35 : 1, cut:false, rpm:cs.launch, spin:false, sp:{}, p:null, vmax:0}; }
function raceTick(st, c, dt) {
  const cs = st.cs, R = cs.R, tur = c.turbo ? TURBOS[c.tsize] : null;
  let F = 0; st.spin = false; st.p = null;
  const wheel = cs.rpmOf(st.v, st.gi);
  if (st.shiftT > 0) {
    st.shiftT -= dt; st.rpm += (Math.max(wheel, 1000) - st.rpm)*Math.min(1, dt*30);
    if (tur) st.bf *= Math.exp(-dt/0.8);
  } else {
    st.rpm = Math.max(wheel, st.gi === 0 ? cs.launch : 1000);
    if (st.rpm >= c.redline) st.cut = true; else if (st.rpm < c.redline - 150) st.cut = false;
    if (tur) st.bf += (1 - st.bf)*Math.min(1, dt/tur.tau);
    const p = cs.tqAt(Math.min(st.rpm, c.redline), st.bf); st.p = p;
    if (!st.cut) { F = p.tq*R[st.gi]*cs.fd*CAR.eff/CAR.rw; if (F > cs.grip) { st.spin = true; F = cs.grip; } }
  }
  st.v = Math.max(0, st.v + (F - resist(st.v))/(CAR.mass*1.05)*dt); st.x += st.v*dt; st.t += dt;
  const kmh = st.v*3.6, sp = st.sp; st.vmax = Math.max(st.vmax, kmh);
  if (!sp.t100 && kmh >= 100) sp.t100 = st.t;
  if (!sp.t200 && kmh >= 200) sp.t200 = st.t;
  if (!sp.t300 && kmh >= 300) sp.t300 = st.t;
  if (!sp.qm && st.x >= 402.34) sp.qm = {t:st.t, v:kmh};
  if (!sp.km && st.x >= 1000) sp.km = st.t;
}
function raceShift(st) { if (st.gi < st.cs.R.length - 1 && st.shiftT <= 0) { st.gi++; st.shiftT = CAR.shiftTime; st.cut = false; return true; } return false; }
function raceDone(st) { const last = st.gi >= st.cs.R.length - 1; return st.t > 90 || (st.x >= 402.34 && (st.v >= st.cs.vTop*0.985 || (last && st.cut && st.t > 12) || st.x >= 12000)); }
// Automatisch perfekt geschaltet (für Kennzahlen)
function accel(c, m) {
  const st = raceInit(c, m);
  while (!raceDone(st)) { raceTick(st, c, 0.01); if (st.shiftT <= 0 && st.gi < st.cs.R.length - 1 && st.rpm >= st.cs.shift[st.gi]) raceShift(st); }
  return {t100:st.sp.t100 || null, t200:st.sp.t200 || null, t300:st.sp.t300 || null, qm:st.sp.qm || null, vTop:st.cs.vTop*3.6};
}
if (typeof module !== 'undefined') Object.assign(module.exports, {accel, carSetup, raceInit, raceTick, raceShift, raceDone, CAR});
