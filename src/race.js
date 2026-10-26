// ===== Rennen: Beschleunigungsrennen, selbst schalten, Rangliste =====
var RACE = {phase:'idle', st:null, countT:0, opp:null, oppX:0, oppV:0, limT:0, shifts:[], flashT:0, lastP:null, result:null};
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));

// Echte Autos (Werksangaben / Tests, gerundet). Verlauf wird aus 0–100, 0–200 und Vmax angenähert.
const OPPONENTS = [
  {id:'gti', name:'VW Golf GTI', ps:245, t100:6.2, t200:24.5, vmax:250},
  {id:'yaris', name:'Toyota GR Yaris', ps:280, t100:5.5, t200:20.5, vmax:230},
  {id:'911', name:'Porsche 911 Carrera S', ps:450, t100:3.5, t200:12.4, vmax:308},
  {id:'gtr', name:'Nissan GT-R', ps:570, t100:2.8, t200:10.8, vmax:315},
  {id:'svj', name:'Lamborghini Aventador SVJ', ps:770, t100:2.8, t200:8.6, vmax:350},
  {id:'sf90', name:'Ferrari SF90 Stradale', ps:1000, t100:2.5, t200:6.7, vmax:340},
  {id:'plaid', name:'Tesla Model S Plaid', ps:1020, t100:2.1, t200:6.4, vmax:322},
  {id:'chiron', name:'Bugatti Chiron', ps:1500, t100:2.4, t200:6.1, vmax:420},
  {id:'f1', name:'Formel-1-Auto', ps:1000, t100:2.6, t200:4.8, vmax:350},
];
function buildOpp(o) {
  const V = o.vmax/3.6, a = -Math.log(1 - 100/o.vmax), b = -Math.log(1 - 200/o.vmax);
  o.p = Math.log(b/a)/Math.log(o.t200/o.t100); o.tau = o.t100/Math.pow(a, 1/o.p); o.V = V;
  let x = 0, t = 0; o.stats = {t100:o.t100, t200:o.t200, t300:null, qm:null, vTop:o.vmax};
  while (t < 60) { const v = oppSpeed(o, t); x += v*0.01; t += 0.01; if (!o.stats.t300 && v*3.6 >= 300) o.stats.t300 = t; if (!o.stats.qm && x >= 402.34) o.stats.qm = {t, v:v*3.6}; if (o.stats.qm && (o.stats.t300 || t > 40)) break; }
  return o;
}
for (const o of OPPONENTS) buildOpp(o);
function oppSpeed(o, t) { return t <= 0 ? 0 : o.V*(1 - Math.exp(-Math.pow(t/o.tau, o.p))); }

$('opp').innerHTML = OPPONENTS.map(o => `<option value="${o.id}">${o.name} (${o.ps} PS)</option>`).join('');
function pickOpp() { const ps = ST.m ? ST.m.peakPS : 200; const o = OPPONENTS.slice().sort((a, b) => a.ps - b.ps).find(o => o.ps >= ps*0.9) || OPPONENTS[OPPONENTS.length - 2]; $('opp').value = o.id; }
pickOpp();
var CUSTOM = null, selKey = '';
const oppOf = id => (id === 'custom' && CUSTOM) ? CUSTOM : OPPONENTS.find(o => o.id === id) || OPPONENTS[0];

// ---------- Ablauf ----------
const shiftBtn = $('shiftBtn');
function setFlash(t, bad, dur) { const f = $('flash'); f.textContent = t; f.className = 'flash' + (bad ? ' bad' : ''); f.hidden = false; RACE.flashT = dur || 0.7; }
function raceStart() {
  ensureAudio();
  if (S.blown) { $('raceMsg').textContent = 'Der Motor ist kaputt. Repariere ihn zuerst (Werkstatt oder Drehzahlmesser).'; $('raceMsg').className = 'msg err'; return; }
  ensureAcc(true);
  RACE.st = raceInit(ST.cfg, ST.m); RACE.opp = oppOf($('opp').value); RACE.oppX = 0; RACE.oppV = 0; RACE.limT = 0; RACE.shifts = []; RACE.result = null; RACE.vmax = 0;
  RACE.phase = 'count'; RACE.countT = 0;
  S.running = true; S.starting = 0; S.gas = false; updStart();
  clearTimeout(RACE.offT); $('raceStart').disabled = false; $('raceStart').textContent = 'Neu starten'; shiftBtn.disabled = true; shiftBtn.textContent = 'HOCHSCHALTEN ▲'; $('lights').hidden = false; $('lights').className = 'lights';
  $('lights').querySelectorAll('i').forEach(i => i.classList.remove('on'));
  $('raceMsg').textContent = ''; $('flash').hidden = true;
  renderSplits();
}
$('raceStart').onclick = raceStart;
shiftBtn.addEventListener('pointerdown', e => { e.preventDefault(); raceShiftUser(); });

function raceShiftUser() {
  if (RACE.phase !== 'run') return;
  const st = RACE.st; if (st.gi >= st.cs.R.length - 1 || st.shiftT > 0) return;
  const opt = st.cs.shift[st.gi], red = ST.cfg.redline;
  let q = 'perfekt';
  if (RACE.limT > 0.12) q = 'spät';
  else if (st.rpm < opt - 0.07*red) q = 'früh';
  RACE.shifts.push({gear:st.gi + 1, rpm:Math.round(st.rpm), opt, q});
  setFlash(q === 'perfekt' ? 'PERFEKT' : q === 'früh' ? 'ZU FRÜH' : 'ZU SPÄT', q !== 'perfekt', 0.6);
  raceShift(st); RACE.limT = 0;
}

function raceStep(dt) {
  const c = ST.cfg, st = RACE.st, d = ST.m.d;
  if (RACE.flashT > 0) { RACE.flashT -= dt; if (RACE.flashT <= 0) $('flash').hidden = true; }
  if (RACE.phase === 'count') {
    RACE.countT += dt;
    const n = Math.min(3, Math.floor(RACE.countT/0.8));
    $('lights').querySelectorAll('i').forEach((el, i) => el.classList.toggle('on', i < n));
    S.rpm += (st.cs.launch - S.rpm)*Math.min(1, dt*6); S.cut = false; S.thr = 0.55; S.idleV = 0;
    const p = st.cs.tqAt(S.rpm, st.bf*0.5); S.live = {tq:p.tq*0.4, p, man:0.6, fuelCut:false}; S.turboPR = 1;
    if (RACE.countT >= 3.0) { RACE.phase = 'run'; $('lights').className = 'lights go'; setTimeout(() => { if (RACE.phase !== 'count') $('lights').hidden = true; }, 600); shiftBtn.disabled = false; shiftBtn.textContent = 'HOCHSCHALTEN ▲'; setFlash('LOS!', false, 0.5); }
    return;
  }
  if (st.x > 402.34 && st.v > 83) dt *= 3;
  raceTick(st, c, dt); RACE.vmax = Math.max(RACE.vmax || 0, st.v);
  if (st.cut) RACE.limT += dt;
  RACE.oppV = oppSpeed(RACE.opp, st.t); RACE.oppX += RACE.oppV*dt;
  const p = st.p || RACE.lastP; if (st.p) RACE.lastP = st.p;
  const pr = c.turbo ? 1 + (boostSS(c, d, Math.min(st.rpm, c.redline)).pr - 1)*st.bf : 1;
  S.rpm = st.rpm; S.cut = st.cut; S.running = true; S.thr = st.shiftT > 0 ? 0 : 1; S.idleV = 0; S.turboPR = pr;
  S.live = {tq:p ? p.tq : 0, p, man:pr, fuelCut:st.shiftT > 0};
  if (p && st.shiftT <= 0 && !st.cut) {
    S.knock = p.knockOver > 0.5 ? Math.min(1, (p.knockOver - 0.5)/5) : 0;
    if (p.knockOver > 3) damage(dt*(p.knockOver - 3)*2.5, 'Starkes Klopfen hat die Kolben beschädigt. Nimm Zündung, Verdichtung oder Ladedruck zurück.');
    if (p.ps > 26) damage(dt*(p.ps - 26)*10, `Bei ${fmt(p.ps, 1)} m/s Kolbengeschwindigkeit ist ein Pleuel gerissen.`);
    if (c.lambda > 1.0) damage(dt*(c.lambda - 1)*90, 'Zu mager unter Last: Ein Kolben ist geschmolzen.');
    if (p.bmep > 30) damage(dt*(p.bmep - 30)*3, 'Der Zylinderdruck war zu hoch, die Kopfdichtung ist durchgebrannt.');
  }
  if (st.spin && RACE.flashT <= 0) setFlash('RÄDER DREHEN DURCH', true, 0.25);
  if (st.cut && st.gi < st.cs.R.length - 1 && RACE.limT > 0.15 && RACE.flashT <= 0) setFlash('BEGRENZER – SCHALTEN!', true, 0.3);
  if (S.blown) return raceFinish(true);
  if (RACE.limT > 4 && st.gi < st.cs.R.length - 1) { setFlash('IM BEGRENZER STECKEN GEBLIEBEN', true, 2); return raceFinish(false); }
  if (raceDone(st)) raceFinish(false);
}

function raceFinish(dnf) {
  const st = RACE.st, o = RACE.opp, c = ST.cfg;
  RACE.phase = 'done'; shiftBtn.disabled = true; shiftBtn.textContent = dnf ? 'MOTORSCHADEN' : 'ZIEL – RENNEN VORBEI'; $('raceStart').disabled = false; $('raceStart').textContent = 'Nochmal fahren';
  $('lights').hidden = true;
  S.thr = 0; S.gas = false; S.cut = false;
  clearTimeout(RACE.offT); RACE.offT = setTimeout(() => { if (RACE.phase === 'done') { S.running = false; updStart(); } }, 1000);
  const perfect = RACE.shifts.filter(s => s.q === 'perfekt').length;
  const run = {id:Date.now().toString(36), name:c.name, ps:Math.round(ST.m.peakPS), layout:c.layout, turbo:c.turbo,
    t100:st.sp.t100 || null, t200:st.sp.t200 || null, t300:st.sp.t300 || null, qm:st.sp.qm ? +st.sp.qm.t.toFixed(3) : null, qmv:st.sp.qm ? Math.round(st.sp.qm.v) : null,
    vTop:Math.round(!dnf && RACE.vmax ? RACE.vmax*3.6 : st.cs.vTop*3.6), shifts:`${perfect}/${RACE.shifts.length}`, opp:o.id, dnf:!!dnf, at:Date.now(), cfg:Object.assign({}, c)};
  const win = !dnf && run.qm && o.stats.qm && run.qm < o.stats.qm.t;
  RACE.result = {run, win};
  if (!dnf && run.qm) { ST.runs.unshift(run); ST.runs = ST.runs.slice(0, 50); store.set('runs', ST.runs); RACE.newId = run.id; }
  renderSplits(); renderRanking();
  setFlash(dnf ? 'MOTORSCHADEN' : win ? 'GEWONNEN!' : 'VERLOREN', dnf || !win, 2.5);
}

// ---------- Anzeige ----------
function splitRow(label, mine, theirs, unit, lowerBetter = true, dec = 2) {
  let delta = '';
  if (mine != null && theirs != null) { const dd = mine - theirs; const good = lowerBetter ? dd < 0 : dd > 0; delta = `<em class="${good ? 'pos' : 'neg'}">${dd > 0 ? '+' : '−'}${fmt(Math.abs(dd), dec)}</em>`; }
  return `<div class="split"><small>${label}</small><b>${mine != null ? fmt(mine, dec) + ' ' + unit : '–'}</b>${delta}<small>${esc(RACE.opp ? RACE.opp.name : '')}: ${theirs != null ? fmt(theirs, dec) + ' ' + unit : '–'}</small></div>`;
}
function renderSplits() {
  const st = RACE.st, o = RACE.opp || oppOf($('opp').value), sp = st ? st.sp : {};
  let h = splitRow('0–100 km/h', sp.t100, o.stats.t100, 's') + splitRow('0–200 km/h', sp.t200, o.stats.t200, 's') + splitRow('0–300 km/h', sp.t300, o.stats.t300, 's') +
    splitRow('¼ Meile', sp.qm ? sp.qm.t : null, o.stats.qm ? o.stats.qm.t : null, 's') + splitRow(RACE.phase === 'done' ? 'Top Speed (erreicht)' : 'Top Speed (berechnet)', st ? (RACE.phase === 'done' && RACE.vmax ? RACE.vmax*3.6 : st.cs.vTop*3.6) : null, o.vmax, 'km/h', false, 0);
  $('splits').innerHTML = h;
  const r = RACE.result;
  if (r) {
    const run = r.run, sh = RACE.shifts;
    const tips = [];
    if (sh.some(s => s.q === 'früh')) tips.push('Du hast teils zu früh geschaltet. Warte, bis die Schaltlichter blau blinken.');
    if (sh.some(s => s.q === 'spät')) tips.push('Du bist im Begrenzer hängen geblieben. Dort beschleunigt das Auto nicht.');
    if (RACE.st.sp.t100 && RACE.st.sp.t100 < 2.7) tips.push('Bis 100 km/h drehen die Räder durch: Mehr PS bringen da nichts mehr, erst ab 200 km/h zählt die Leistung.');
    $('raceHint').innerHTML = run.dnf ? '<b>Motorschaden.</b> Der Motor hat das Rennen nicht überlebt. Schau in der Werkstatt bei den Warnungen nach und repariere ihn.'
      : `<b>${r.win ? 'Gewonnen' : 'Verloren'} gegen ${esc(RACE.opp.name)}</b> (über die ¼ Meile). Schaltpunkte: ${run.shifts} perfekt. ${tips.join(' ')}`;
  } else $('raceHint').innerHTML = 'Das Auto gibt selbst Vollgas. Du schaltest: <b>Leertaste</b>, <b>Pfeil hoch</b> oder der Knopf. Am besten, wenn die Lichter blau blinken.';
}
function updHud() {
  const st = RACE.st, c = ST.cfg;
  const kmh = st && RACE.phase !== 'idle' ? st.v*3.6 : 0, rpm = S.rpm;
  $('hSpeed').textContent = fmt(kmh); $('hGear').textContent = st ? st.gi + 1 : 1; $('hRpm').textContent = fmt(Math.round(rpm/10)*10);
  $('hTime').textContent = st ? st.t.toFixed(2) : '0.00';
  $('hRpmBar').style.width = Math.min(100, rpm/c.redline*100) + '%';
  const opt = st && st.gi < st.cs.R.length - 1 ? st.cs.shift[st.gi] : c.redline;
  const start = opt*0.7, f = Math.max(0, Math.min(1, (rpm - start)/(opt - start)));
  const leds = $('leds'), n = Math.round(f*10);
  if (leds.children.length !== 10) leds.innerHTML = '<i></i>'.repeat(10);
  const blink = RACE.phase === 'run' && rpm >= opt - 30 && st.gi < st.cs.R.length - 1;
  leds.classList.toggle('blink', blink && (performance.now() % 200 < 110));
  [...leds.children].forEach((el, i) => el.className = i < n ? (i < 5 ? 'g' : i < 8 ? 'y' : 'r') : '');
  if (RACE.phase === 'run' || RACE.phase === 'done') renderSplitsLive();
}
let lastSplitKey = '';
function renderSplitsLive() { const sp = RACE.st.sp, k = [sp.t100, sp.t200, sp.t300, sp.qm && sp.qm.t, RACE.phase].join('|'); if (k !== lastSplitKey) { lastSplitKey = k; renderSplits(); } }

const track = $('track'), tk = track.getContext('2d');
function drawRace() {
  const dpr = devicePixelRatio || 1, W = track.clientWidth || 600, H = track.clientHeight || 230;
  if (track.width !== Math.round(W*dpr) || track.height !== Math.round(H*dpr)) { track.width = Math.round(W*dpr); track.height = Math.round(H*dpr); }
  const g = tk; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const st = RACE.st, px = st ? st.x : 0, ox = RACE.oppX;
  const span = Math.max(45, Math.min(80, W/11)), ppm = W/span, cam = px - span*0.3, X = m => (m - cam)*ppm;
  g.fillStyle = '#5d7a4a'; g.fillRect(0, 0, W, H);
  const rt = H*0.14, rb = H*0.86, mid = (rt + rb)/2;
  g.fillStyle = '#30353c'; g.fillRect(0, rt, W, rb - rt);
  g.fillStyle = '#e8e8e8'; g.fillRect(0, rt, W, 3); g.fillRect(0, rb - 3, W, 3);
  g.fillStyle = '#d9d9d9';
  for (let m = Math.floor(cam/8)*8; m < cam + span + 8; m += 8) g.fillRect(X(m), mid - 1.5, 4*ppm, 3);
  g.font = '600 12px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let m = Math.max(0, Math.floor(cam/50)*50); m < cam + span + 50; m += 50) {
    g.fillStyle = '#fff'; g.fillRect(X(m) - 1, rt - 10, 2, 10); g.fillRect(X(m) - 1, rb, 2, 10);
    if (m % 100 === 0 && m > 0) { g.fillStyle = '#fff'; g.fillText(m + ' m', X(m), rt - 18 < 6 ? 8 : rt - 18); }
  }
  const finish = (m, label) => {
    const x = X(m); if (x < -30 || x > W + 30) return;
    const sq = Math.max(4, (rb - rt)/12);
    for (let i = 0; i*sq < rb - rt; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(x + j*sq, rt + i*sq, sq, sq); }
    g.fillStyle = '#fff'; g.fillText(label, x + sq, rb + 18 > H - 6 ? H - 8 : rb + 18);
  };
  g.fillStyle = '#fff'; if (X(0) > -10) g.fillRect(X(0), rt, 3, rb - rt);
  finish(402.34, '¼ Meile'); finish(1000, '1 km');
  const car = (x, y, col, label) => {
    const L = 4.6*ppm, Wd = Math.min((rb - rt)*0.32, 2.0*ppm), cx = X(x) - L, cy = y - Wd/2;
    g.fillStyle = '#111'; [[0.15, -0.12], [0.7, -0.12], [0.15, 0.92], [0.7, 0.92]].forEach(([a, b]) => g.fillRect(cx + a*L, cy + b*Wd, L*0.17, Wd*0.2));
    g.fillStyle = col; g.beginPath(); g.roundRect ? g.roundRect(cx, cy, L, Wd, Wd*0.35) : g.rect(cx, cy, L, Wd); g.fill();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(cx + L*0.35, cy + Wd*0.18, L*0.32, Wd*0.64);
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '600 11px "IBM Plex Sans", sans-serif'; g.fillText(label, Math.max(4, Math.min(W - 120, cx)), cy - 9); g.textAlign = 'center';
  };
  const yOpp = rt + (mid - rt)/2, yMe = mid + (rb - mid)/2;
  const oxPix = X(ox);
  if (RACE.opp && (RACE.phase !== 'idle')) {
    if (oxPix > W + 4) { g.fillStyle = '#fff'; g.textAlign = 'right'; g.fillText(`${RACE.opp.name} ▶ +${fmt(ox - px)} m`, W - 8, yOpp); g.textAlign = 'center'; }
    else if (oxPix < 4.6*ppm*0) { g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(`◀ ${RACE.opp.name} −${fmt(px - ox)} m`, 8, yOpp); g.textAlign = 'center'; }
    else car(ox, yOpp, '#9aa4ae', RACE.opp.name);
  }
  car(px, yMe, COL.accent || '#e09a00', ST.cfg.name || 'Du');
  if (ST.mode === 'race') updHud();
}

// ---------- Rangliste ----------
const METRICS = [['t100', '0–100'], ['t200', '0–200'], ['t300', '0–300'], ['qm', '¼ Meile'], ['vTop', 'Top Speed']];
var RANKROWS = [];
let rankMetric = 'qm', rankTab = 'me', board = null, boardErr = '';
$('rankMetric').innerHTML = METRICS.map(([k, l]) => `<button data-k="${k}" aria-pressed="${k === rankMetric}">${l}</button>`).join('');
$('rankMetric').onclick = e => { const b = e.target.closest('button'); if (!b) return; rankMetric = b.dataset.k; $('rankMetric').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderRanking(); };
$('rankTab').onclick = e => { const b = e.target.closest('button'); if (!b) return; rankTab = b.dataset.t; $('rankTab').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); if (rankTab === 'friends') loadBoard(); renderRanking(); };
const valOf = (r, k) => k === 'qm' ? (typeof r.qm === 'object' && r.qm ? r.qm.t : r.qm) : r[k];
const fmtV = (k, v) => v == null ? '–' : k === 'vTop' ? fmt(v) + ' km/h' : fmt(v, 2) + ' s';
function sortRows(rows, k) { const hi = k === 'vTop'; return rows.filter(r => valOf(r, k) != null).sort((a, b) => hi ? valOf(b, k) - valOf(a, k) : valOf(a, k) - valOf(b, k)); }
function bestPerName(runs, k) { const m = new Map(); for (const r of runs) { const v = valOf(r, k); if (v == null) continue; const cur = m.get(r.name); if (!cur || (k === 'vTop' ? v > valOf(cur, k) : v < valOf(cur, k))) m.set(r.name, r); } return [...m.values()]; }
function realRows() { return OPPONENTS.map(o => ({name:o.name, ps:o.ps, real:true, t100:o.stats.t100, t200:o.stats.t200, t300:o.stats.t300, qm:o.stats.qm ? o.stats.qm.t : null, vTop:o.vmax})); }
const rowKey = r => (r.real ? 'real|' : 'me|') + (r.nick || '') + '|' + r.name;
function table(rows, k, extra) {
  if (!rows.length) return '<p class="hint">Noch keine Einträge.</p>';
  RANKROWS = rows.slice(0, 25);
  return `<table class="rank"><tbody>${RANKROWS.map((r, i) => `<tr data-i="${i}" title="Antippen: gegen diesen Eintrag fahren" class="${r.real ? 'real' : ''} ${r.id && r.id === RACE.newId ? 'new' : ''} ${rowKey(r) === selKey ? 'sel' : ''}"><td class="n">${i + 1}</td><td>${esc(r.name)}${r.nick ? ` <small>${esc(r.nick)}</small>` : ''}<small>${r.real ? 'Echtes Auto · ' : ''}${fmt(r.ps)} PS${r.shifts ? ' · Schaltung ' + esc(r.shifts) : ''}</small></td><td class="v">${fmtV(k, valOf(r, k))}</td></tr>`).join('')}</tbody></table>${extra || ''}`;
}
function renderRanking() {
  const k = rankMetric;
  if (rankTab === 'me') {
    const rows = sortRows(bestPerName(ST.runs, k).concat(realRows()), k);
    $('rankBody').innerHTML = table(rows, k, `<p class="hint">Deine besten Läufe pro Motor, grau die echten Autos. <b>Tippe einen Eintrag an, dann fährst du im Rennen gegen ihn.</b>${k === 'vTop' ? ' Top Speed ist berechnet: Dort reicht die Leistung gerade noch gegen den Luftwiderstand.' : ''}</p>`);
  } else renderFriends();
}

// Freunde: gemeinsame Rangliste (jede Person schreibt nur ihren eigenen Eintrag)
let DB = null, ME = null, UID = null, OWNER = false;
async function initBoard() {
  try {
    if (!window.claude || !claude.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (!db || !user) return;
    DB = db; ME = user; UID = await user.id(); OWNER = await user.isOwner();
  } catch (e) {}
}
async function loadBoard() {
  if (!DB) { board = null; boardErr = 'Die gemeinsame Rangliste gibt es nur, wenn du Kolbenwerk über den Claude-Link öffnest.'; renderRanking(); return; }
  try { const q = await DB.collection('board').get(); board = q.docs.filter(d => d.exists).map(d => ({id:d.id, ...d.data()})); boardErr = ''; }
  catch (e) { board = []; boardErr = 'Rangliste konnte nicht geladen werden.'; }
  renderRanking();
}
function friendRows(k) {
  const rows = [];
  for (const doc of board || []) for (const r of (Array.isArray(doc.runs) ? doc.runs : [])) rows.push({...r, nick:String(doc.nick || 'Ohne Namen').slice(0, 30), name:String(r.name || '?').slice(0, 40), ps:Number(r.ps) || 0, t100:Number(r.t100) || null, t200:Number(r.t200) || null, t300:Number(r.t300) || null, qm:Number(r.qm) || null, vTop:Number(r.vTop) || null, shifts:r.shifts ? String(r.shifts).slice(0, 8) : ''});
  const best = new Map();
  for (const r of rows) { const v = valOf(r, k); if (v == null) continue; const key = r.nick + '|' + r.name, cur = best.get(key); if (!cur || (k === 'vTop' ? v > valOf(cur, k) : v < valOf(cur, k))) best.set(key, r); }
  return sortRows([...best.values()], k);
}
function bestRunsForBoard() {
  const pick = new Map();
  for (const k of ['qm', 't100', 't200', 't300', 'vTop']) for (const r of sortRows(bestPerName(ST.runs, k), k).slice(0, 3)) pick.set(r.id, r);
  return [...pick.values()].slice(0, 10).map(r => ({name:r.name, ps:r.ps, t100:r.t100, t200:r.t200, t300:r.t300, qm:r.qm, vTop:r.vTop, shifts:r.shifts, at:r.at}));
}
function renderFriends() {
  const k = rankMetric;
  let h = `<div class="bar" style="margin:0 0 8px"><input type="text" id="nick" maxlength="30" placeholder="Dein Name in der Rangliste" value="${esc(ST.nick)}" aria-label="Dein Name"><button class="btn small pri" id="postBest">Meine Bestzeiten eintragen</button></div><div class="msg" id="boardMsg">${esc(boardErr)}</div>`;
  h += board ? table(friendRows(k), k) : '<p class="hint">Lade …</p>';
  h += '<p class="hint">Teile Kolbenwerk über «Share» mit deinen Freunden. Damit sie selbst eintragen können, brauchen sie Bearbeiten-Rechte. Sonst können sie ihr Ergebnis als Code schicken.</p>';
  h += `<details><summary class="hint" style="cursor:pointer">Ergebnis als Code (für Freunde ohne Schreibrecht)</summary><textarea id="runCode" readonly style="min-height:70px">${esc(JSON.stringify({nick:ST.nick || '', runs:bestRunsForBoard().slice(0, 3)}))}</textarea>${OWNER ? '<p class="hint">Du bist Besitzer: Füg hier den Code eines Freundes ein und trag ihn ein.</p><textarea id="importRun" style="min-height:70px" placeholder="Code eines Freundes"></textarea><button class="btn small" id="importBtn">Eintragen</button>' : ''}</details>`;
  $('rankBody').innerHTML = h;
  $('nick').onchange = e => { ST.nick = e.target.value.trim().slice(0, 30); store.set('nick', ST.nick); };
  $('postBest').onclick = postBest;
  const ib = $('importBtn'); if (ib) ib.onclick = importRun;
}
async function postBest() {
  const msg = $('boardMsg');
  ST.nick = $('nick').value.trim().slice(0, 30); store.set('nick', ST.nick);
  if (!ST.nick) { msg.textContent = 'Gib zuerst einen Namen ein.'; msg.className = 'msg err'; return; }
  if (!ST.runs.length) { msg.textContent = 'Fahr zuerst ein Rennen.'; msg.className = 'msg err'; return; }
  if (!DB || !UID) { msg.textContent = 'Das geht nur, wenn du Kolbenwerk über den Claude-Link öffnest.'; msg.className = 'msg err'; return; }
  try { await DB.doc('board/' + UID).set({nick:ST.nick, runs:bestRunsForBoard(), at:Date.now()}); msg.textContent = 'Eingetragen.'; msg.className = 'msg ok'; loadBoard(); }
  catch (e) { msg.textContent = 'Du kannst die Rangliste nur ansehen. Kopier unten dein Ergebnis als Code und schick es dem Besitzer der Seite.'; msg.className = 'msg err'; }
}
async function importRun() {
  let o; try { o = JSON.parse($('importRun').value); } catch (e) { $('boardMsg').textContent = 'Das ist kein gültiger Ergebnis-Code.'; $('boardMsg').className = 'msg err'; return; }
  const runs = (Array.isArray(o.runs) ? o.runs : []).slice(0, 3).map(r => ({name:String(r.name || '?').slice(0, 40), ps:Number(r.ps) || 0, t100:Number(r.t100) || null, t200:Number(r.t200) || null, t300:Number(r.t300) || null, qm:Number(r.qm) || null, vTop:Number(r.vTop) || null, shifts:String(r.shifts || '').slice(0, 8), at:Number(r.at) || Date.now()}));
  if (!runs.length) { $('boardMsg').textContent = 'Im Code ist kein Lauf.'; return; }
  try { await DB.doc('board/f_' + Date.now().toString(36)).set({nick:String(o.nick || 'Freund').slice(0, 30), runs, imported:true, at:Date.now()}); $('boardMsg').textContent = 'Eingetragen.'; $('boardMsg').className = 'msg ok'; loadBoard(); }
  catch (e) { $('boardMsg').textContent = 'Eintragen hat nicht geklappt.'; $('boardMsg').className = 'msg err'; }
}

$('raceCar').textContent = 'Standardauto · 1350 kg · Allrad · 7 Gänge';
renderRanking(); renderSplits(); initBoard();
function raceAbort() {
  if (RACE.phase === 'count' || RACE.phase === 'run') { RACE.phase = 'idle'; RACE.st = null; RACE.result = null; S.running = false; S.thr = 0; updStart(); }
  if (RACE.phase === 'done') { S.running = false; updStart(); }
  $('lights').hidden = true; $('flash').hidden = true; shiftBtn.disabled = true; $('raceStart').disabled = false; $('raceStart').textContent = 'Rennen starten';
}
document.querySelector('.modes').addEventListener('click', e => { const b = e.target.closest('.mode'); if (!b) return; if (b.dataset.mode === 'race') { pickOppIfIdle(); renderSplits(); } else raceAbort(); });
function pickOppIfIdle() { if (RACE.phase === 'idle' && !selKey) pickOpp(); }
$('rankBody').addEventListener('click', e => {
  const tr = e.target.closest('tr[data-i]'); if (!tr) return;
  const r = RANKROWS[+tr.dataset.i]; if (!r) return;
  const msg = $('raceMsg');
  if (RACE.phase === 'run' || RACE.phase === 'count') { msg.textContent = 'Erst das Rennen beenden, dann Gegner wählen.'; msg.className = 'msg err'; return; }
  if (r.real) { const o = OPPONENTS.find(o => o.name === r.name); if (o) { $('opp').value = o.id; RACE.opp = o; } }
  else {
    if (!(r.t100 > 0 && r.t200 > r.t100*1.3 && r.vTop > 215)) { msg.textContent = 'Mit diesem Eintrag geht kein Duell: Ihm fehlt eine 0–200-Zeit (zu schwacher Motor).'; msg.className = 'msg err'; return; }
    const o = buildOpp({id:'custom', name:r.name + (r.nick ? ' (' + r.nick + ')' : ''), ps:r.ps, t100:r.t100, t200:r.t200, vmax:r.vTop});
    if (r.t300) o.stats.t300 = r.t300; if (r.qm) o.stats.qm = {t:valOf(r, 'qm'), v:0};
    CUSTOM = o; let op = $('opp').querySelector('option[value="custom"]');
    if (!op) { op = document.createElement('option'); op.value = 'custom'; $('opp').appendChild(op); }
    op.textContent = o.name + ' (' + fmt(o.ps) + ' PS)'; $('opp').value = 'custom'; RACE.opp = o;
  }
  selKey = rowKey(r); msg.textContent = 'Gegner: ' + RACE.opp.name; msg.className = 'msg ok';
  renderSplits(); renderRanking();
});
$('opp').onchange = () => { selKey = ''; if (RACE.phase !== 'run' && RACE.phase !== 'count') { RACE.opp = oppOf($('opp').value); renderSplits(); renderRanking(); } };
