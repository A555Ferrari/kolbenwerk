// ===== App =====
window.__kwBoot = true;
const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('kw_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('kw_' + k, JSON.stringify(v)); if (k !== 't' && !window.__kwBoot) localStorage.setItem('kw_t', String(Date.now())); } catch (e) {} if (!window.__kwBoot && k !== 't') cloudDirty(); },
};
const ST = {
  cfg: clampCfg(store.get('cfg', DEFAULT_CFG), DEFAULT_CFG),
  done: new Set(store.get('done', [])),
  unlocked: store.get('unlocked', 1),
  view: 0, focus: 'stroke', log: [], m: null, ghost: null, committed: null,
  flags: {}, garage: store.get('garage', []), primRange: null, hover: null, ref: store.get('ref', null),
  runs: store.get('runs', []), nick: store.get('nick', ''),
  mode: store.get('mode', 'learn'), les: store.get('les', {s:1, i:0}), stepsDone: new Set(store.get('steps', [])), afterMap: store.get('after', {}), sf: {}, stepStart: null,
};
const fmt = (v, d = 0) => Number(v).toLocaleString('de-CH', {minimumFractionDigits:d, maximumFractionDigits:d});
const ctlOf = k => CONTROLS.find(c => c.k === k);
function fmtVal(ctl, v) {
  if (ctl.type === 'select') { const o = ctl.opts.find(o => String(o[0]) === String(v)); return o ? o[1] : v; }
  if (ctl.type === 'toggle') return v ? 'an' : 'aus';
  return fmt(v, ctl.dec) + (ctl.unit ? ' ' + ctl.unit : '');
}
function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
let COL = {};
function readColors() { for (const k of ['ink','muted','line','panel','panel2','accent','tq','pw','boost','crit','ghost','ok']) COL[k] = cssVar('--' + k); }

// ---------- Modus ----------
function setMode(m) {
  ST.mode = m; store.set('mode', m);
  document.body.dataset.mode = m;
  document.querySelectorAll('.mode').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  if (m === 'shop') renderControls();
  setTimeout(() => { drawDynoBase(); }, 0);
}
document.querySelector('.modes').addEventListener('click', e => { const b = e.target.closest('.mode'); if (b) setMode(b.dataset.mode); });

// ---------- Regler (gemeinsam für Lektion und Werkstatt) ----------
function rowHTML(c, pre) {
  const v = ST.cfg[c.k], id = pre + c.k;
  let inp = '';
  if (c.type === 'select') inp = `<select id="${id}" data-k="${c.k}">${c.opts.map(o => `<option value="${o[0]}" ${String(o[0]) === String(v) ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>`;
  else if (!c.type) inp = `<input type="range" id="${id}" data-k="${c.k}" min="${c.min}" max="${c.max}" step="${c.step}" value="${v}">`;
  const lab = c.type === 'toggle' ? `<label class="tog" for="${id}"><input type="checkbox" id="${id}" data-k="${c.k}" ${v ? 'checked' : ''}> ${c.label}</label>` : `<label for="${id}">${c.label}</label>`;
  return `<div class="row" data-row="${c.k}">${lab}<output data-out="${c.k}">${c.type === 'toggle' ? '' : fmtVal(c, v)}</output><button class="q" data-q="${c.k}" aria-label="${c.label} erklären" aria-expanded="false">?</button>${inp}<div class="exin" data-ex="${c.k}" hidden></div></div>`;
}
function renderControls() {
  if (ST.unlocked >= 4 && ST.cfg.tbAuto) { ST.cfg.tb = effTb(ST.cfg, derive(ST.cfg)); ST.cfg.tbAuto = false; }
  let h = '';
  for (const s of STAGES) {
    if (s.n > ST.unlocked) break;
    const cs = CONTROLS.filter(c => c.st === s.n);
    if (!cs.length) continue;
    h += `<div class="grp"><h3><b>${s.n}</b> · ${s.title}</h3>${cs.map(c => rowHTML(c, 'ctl-')).join('')}</div>`;
  }
  if (ST.unlocked < 6) h += `<p class="locked">Weitere Regler kommen mit <b>Stufe ${ST.unlocked+1}: ${STAGES[ST.unlocked].title}</b>. Die schaltest du im Lernmodus frei.</p>`;
  $('controls').innerHTML = h;
  syncDisabled(); markFocus(); renderTaskCard();
  $('valveCard').hidden = ST.unlocked < 2;
  document.querySelectorAll('.adv-only').forEach(el => el.classList.toggle('hide-l', ST.unlocked < 2));
}
function syncDisabled() {
  for (const c of CONTROLS) if (c.needs) document.querySelectorAll(`[data-row="${c.k}"]`).forEach(row => {
    row.classList.toggle('dis', !ST.cfg[c.needs]); const i = row.querySelector('[data-k]'); if (i) i.disabled = !ST.cfg[c.needs];
  });
}
function syncInputs(k, src) {
  const v = ST.cfg[k], c = ctlOf(k);
  document.querySelectorAll(`[data-k="${k}"]`).forEach(el => { if (el === src) return; if (el.type === 'checkbox') el.checked = !!v; else el.value = v; });
  document.querySelectorAll(`[data-out="${k}"]`).forEach(o => o.textContent = c.type === 'toggle' ? '' : fmtVal(c, v));
}
function markFocus() { document.querySelectorAll('#controls .row').forEach(r => r.classList.toggle('sel', r.dataset.row === ST.focus)); }
function setFocus(k) { if (ST.focus !== k) { ST.focus = k; markFocus(); } renderExplain(); }
function inlineEx(k) {
  const e = EXPLAIN[k], c = ctlOf(k), numeric = !c.type;
  return `<p class="now">Bei dir: ${fmtVal(c, ST.cfg[k])}. ${dynamicInfo(k)}</p><p>${e.was}</p><p>${numeric ? '<b>Mehr:</b> ' : ''}${e.mehr}</p><p>${numeric ? '<b>Weniger:</b> ' : ''}${e.weniger}</p>`;
}
function refreshInlineEx() { document.querySelectorAll('.exin:not([hidden])').forEach(el => el.innerHTML = inlineEx(el.dataset.ex)); }

document.addEventListener('pointerdown', e => { const r = e.target.closest('#controls .row'); if (r) setFocus(r.dataset.row); });
document.addEventListener('focusin', e => { const r = e.target.closest('#controls .row'); if (r) setFocus(r.dataset.row); });
document.addEventListener('click', e => {
  const q = e.target.closest('.q'); if (!q) return;
  const k = q.dataset.q;
  if (ST.mode === 'shop') { setFocus(k); if (innerWidth < 1240) $('explain').scrollIntoView({behavior:'smooth', block:'start'}); return; }
  const ex = q.parentElement.querySelector('.exin');
  ex.hidden = !ex.hidden; q.setAttribute('aria-expanded', String(!ex.hidden));
  if (!ex.hidden) ex.innerHTML = inlineEx(k);
});
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.k, c = k && ctlOf(k); if (!c) return;
  ST.fromPreset = false;
  ST.cfg[k] = c.type === 'toggle' ? e.target.checked : c.type === 'select' ? (typeof DEFAULT_CFG[k] === 'number' ? +e.target.value : e.target.value) : +e.target.value;
  syncInputs(k, e.target);
  scheduleRecompute();
});
document.addEventListener('change', e => {
  const k = e.target.dataset && e.target.dataset.k; if (!k || !ctlOf(k)) return;
  recompute(); commit(k);
  if (ctlOf(k).type === 'toggle') syncDisabled();
});

// ---------- Aufgaben-Karte (Werkstatt) ----------
const stageDone = s => TASKS[s].filter(t => ST.done.has(t.id)).length;
function tasksHTML(s) { return `<ul class="tasks">${TASKS[s].map(t => `<li class="${ST.done.has(t.id) ? 'done' : ''}"><i>${ST.done.has(t.id) ? '✓' : ''}</i><span>${t.t}</span></li>`).join('')}</ul>`; }
function renderTaskCard() {
  let h = '<h2>Aufgaben</h2><div class="tasks2">';
  for (let s = 1; s <= ST.unlocked; s++) h += `<h3>${s} · ${STAGES[s-1].title} (${stageDone(s)}/3)</h3>${tasksHTML(s)}`;
  $('taskCard').innerHTML = h + '</div>';
}

// ---------- Lektion ----------
const lessonOf = s => LESSONS[s] || [];
function stageComplete(s) { const L = lessonOf(s); return L.length > 0 && L.every((_, i) => ST.stepsDone.has(s + '-' + i)); }
function enterStep(s, i) {
  ST.les = {s, i}; store.set('les', ST.les);
  ST.stepStart = {cfg:Object.assign({}, ST.cfg), m:ST.m}; ST.sf = {};
  renderLesson(); lessonTick();
  if (innerWidth < 900) $('lesson').scrollIntoView({behavior:'smooth', block:'start'});
}
function renderLesson() {
  const {s, i} = ST.les, L = lessonOf(s), st = STAGES[s-1];
  let h = `<div class="lstages">${STAGES.map(x => `<button class="lst ${stageComplete(x.n) ? 'done' : ''}" data-ls="${x.n}" ${x.n > ST.unlocked ? 'disabled' : ''} aria-current="${x.n === s}" title="Stufe ${x.n}: ${x.title}">${x.n}</button>`).join('')}</div>`;
  h += `<div class="eyebrow">Stufe ${s} · ${st.title}${i < L.length ? ` · Schritt ${i+1} von ${L.length}` : ''}</div>`;
  if (L.length) h += `<div class="lprog">${L.map((_, j) => `<i class="${ST.stepsDone.has(s + '-' + j) ? 'on' : j === i ? 'cur' : ''}"></i>`).join('')}<i class="${i === L.length ? 'cur' : ''}"></i></div>`;
  if (i < L.length) {
    const step = L[i], done = ST.stepsDone.has(s + '-' + i);
    h += `<h2>${step.t}</h2><p class="ltext">${step.text}</p>
      <div class="try"><div class="eyebrow">Probier's aus</div><p>${step.try}</p>${step.ctl.map(k => rowHTML(ctlOf(k), 'l-')).join('')}
      <div class="status ${done ? 'ok' : ''}" id="lStatus"><i></i><span>${done ? 'Geschafft' : 'Noch nicht geschafft'}</span></div></div>
      <div class="after" id="lAfter" ${done ? '' : 'hidden'}><div class="eyebrow">Was ist passiert?</div><p id="lAfterT">${ST.afterMap[s + '-' + i] || ''}</p></div>
      <div class="lbtns">${i > 0 ? '<button class="btn" id="lBack">Zurück</button>' : ''}<span class="grow"></span>${done ? '' : '<button class="btn" id="lSkip">Überspringen</button>'}<button class="btn pri big" id="lNext" ${done ? '' : 'disabled'}>Weiter</button></div>`;
  } else {
    const last = s === 6;
    h += last ? `<h2>Meister</h2><p class="ltext">Du kennst jetzt alle Einstellungen. Ab hier gibt es keine Anleitung mehr: Bau in der <b>Werkstatt</b>, was du willst, und vergleich es mit den Vorlagen in der <b>Garage</b>.</p>`
      : `<h2>Stufe ${s} geschafft</h2><p class="ltext">${st.intro}</p>`;
    h += `<h3 class="eyebrow" style="margin:14px 0 6px">Bonus-Aufgaben</h3><p class="hint" style="margin:0 0 8px">Freiwillig. Probier sie in der Werkstatt, dort hast du alle Regler.</p>${tasksHTML(s)}
      <div class="lbtns">${L.length ? '<button class="btn" id="lBack">Zurück</button>' : ''}<span class="grow"></span><button class="btn" data-go="shop">Zur Werkstatt</button>${!last && s < ST.unlocked ? `<button class="btn pri big" id="lNextStage">Weiter zu Stufe ${s+1}</button>` : ''}</div>`;
  }
  $('lesson').innerHTML = h;
  syncDisabled();
}
function lessonTick() {
  if (!ST.les || !ST.m) return;
  const {s, i} = ST.les, L = lessonOf(s);
  if (i >= L.length) return;
  const key = s + '-' + i, step = L[i];
  if (ST.stepsDone.has(key)) return;
  let ok = false, sw = null;
  if (step.sweep) {
    const k = step.sweep.k, v = ST.cfg[k], F = ST.sf;
    F.lo = Math.min(F.lo ?? ST.stepStart.cfg[k], v); F.hi = Math.max(F.hi ?? ST.stepStart.cfg[k], v);
    ok = F.hi - F.lo >= step.sweep.span - 1e-9;
    if (ok) { const at = x => { const c = Object.assign({}, ST.cfg, {[k]:x}); const m = curve(c); return {v:x, m}; }; sw = [at(F.lo), at(F.hi)]; }
  } else { try { ok = step.check(ST.cfg, ST.m, ST.sf, ST.stepStart.cfg); } catch (e) {} }
  if (!ok) return;
  ST.stepsDone.add(key); store.set('steps', [...ST.stepsDone]);
  ST.afterMap[key] = sw ? step.afterSweep(sw[0], sw[1]) : step.after(ST.cfg, ST.m, ST.stepStart.cfg, ST.stepStart.m, ST.sf); store.set('after', ST.afterMap);
  $('lStatus').className = 'status ok'; $('lStatus').querySelector('span').textContent = 'Geschafft';
  $('lAfterT').innerHTML = ST.afterMap[key]; $('lAfter').hidden = false;
  $('lNext').disabled = false; const sk = $('lSkip'); if (sk) sk.remove();
  if (stageComplete(s)) unlockTo(s + 1);
  document.querySelectorAll('.lst').forEach(b => b.classList.toggle('done', stageComplete(+b.dataset.ls)));
  document.querySelectorAll('.lprog i')[i].className = 'on';
}
function unlockTo(n) {
  if (n <= ST.unlocked || n > 6) return;
  ST.unlocked = n; store.set('unlocked', n);
  renderControls();
  setTimeout(() => toast(`Stufe ${n} offen: ${STAGES[n-1].title}`), 900);
}
$('lesson').addEventListener('click', e => {
  const t = e.target, {s, i} = ST.les;
  if (t.closest('.lst')) { const n = +t.closest('.lst').dataset.ls; const L = lessonOf(n); const j = L.findIndex((_, k) => !ST.stepsDone.has(n + '-' + k)); enterStep(n, j < 0 ? L.length : j); }
  else if (t.id === 'lNext') enterStep(s, i + 1);
  else if (t.id === 'lBack') enterStep(s, Math.max(0, i - 1));
  else if (t.id === 'lSkip') { const key = s + '-' + i; ST.stepsDone.add(key); store.set('steps', [...ST.stepsDone]); ST.afterMap[key] = 'Übersprungen. Du kannst jederzeit zurück und es nachholen.'; store.set('after', ST.afterMap); if (stageComplete(s)) unlockTo(s + 1); enterStep(s, i + 1); }
  else if (t.id === 'lNextStage') enterStep(s + 1, 0);
  else if (t.dataset.go) setMode(t.dataset.go);
});

// ---------- Rückmeldung im Lernmodus ----------
function renderFeed() {
  const e = ST.log[0], w = ST.m.warnings.filter(x => x.sev !== 'info');
  let h = '<h2>Was hat sich verändert?</h2>';
  h += e ? `<p style="margin:0 0 4px;font-weight:600">${e.head}</p><div class="big">${e.lines.slice(0, 4).join('')}</div>${e.why ? `<p class="why">${e.why}</p>` : ''}`
    : '<p class="hint" style="margin:0">Sobald du einen Regler verschiebst, steht hier, was sich verändert hat. Im Diagramm bleibt die alte Kurve gestrichelt stehen.</p>';
  if (w.length) h += `<ul class="warns">${w.slice(0, 2).map(x => `<li class="${x.sev}"><b>${x.t}</b>${x.d}</li>`).join('')}</ul>`;
  $('feed').innerHTML = h;
}

// ---------- Rechnen ----------
let rcPending = false;
function scheduleRecompute() { if (!rcPending) { rcPending = true; requestAnimationFrame(() => { rcPending = false; recompute(); }); } }
function recompute() {
  ST.m = curve(ST.cfg); ensureAcc(false);
  renderSummary(); renderWarns(); drawDynoBase(); renderExplain(); refreshInlineEx(); renderFeed(); pushAudioCfg();
  $('valveCard').hidden = ST.unlocked < 2; valveText();
  if (document.activeElement !== $('code')) $('code').value = JSON.stringify(Object.assign({name:ST.cfg.name}, ST.cfg), null, 2);
  checkTasks(); lessonTick();
  store.set('cfg', ST.cfg);
}
let accTimer = null;
function ensureAcc(now) {
  const m = ST.m; if (!m || m.acc) return;
  const run = () => { if (ST.m === m && !m.acc) { m.acc = accel(ST.cfg, m); renderSummary(); } };
  clearTimeout(accTimer);
  if (now) run(); else accTimer = setTimeout(run, 180);
}
function commit(k) {
  ensureAcc(true); if (ST.committed && !ST.committed.m.acc) ST.committed.m.acc = accel(ST.committed.cfg, ST.committed.m);
  const old = ST.committed;
  if (old && JSON.stringify(old.cfg) !== JSON.stringify(ST.cfg)) {
    const e = impact(k, old.cfg, old.m, ST.cfg, ST.m);
    if (e) { ST.log.unshift(e); ST.log.length = Math.min(ST.log.length, 8); renderLog(); renderFeed(); }
    ST.ghost = old.m.pts;
    if (k === 'prim') {
      if (!ST.primRange) ST.primRange = [old.m.peakTqRpm, old.m.peakTqRpm];
      ST.primRange = [Math.min(ST.primRange[0], ST.m.peakTqRpm), Math.max(ST.primRange[1], ST.m.peakTqRpm)];
      if (ST.primRange[1] - ST.primRange[0] >= 500) setFlag('primShift');
    } else ST.primRange = null;
    drawDynoBase();
  }
  ST.committed = {cfg:Object.assign({}, ST.cfg), m:ST.m};
}

function impact(k, oc, om, nc, nm) {
  const c = ctlOf(k), lines = [];
  const dl = (label, a, b, dec, unit, inv) => {
    const d = b - a; if (Math.abs(d) < Math.pow(10, -dec)/2) return;
    const good = inv ? d < 0 : d > 0;
    lines.push(`<span class="${good ? 'pos' : 'neg'}">${label} ${d > 0 ? '+' : '−'}${fmt(Math.abs(d), dec)} ${unit}</span><span>(${fmt(a, dec)} → ${fmt(b, dec)})</span>`);
  };
  dl('Leistung', om.peakPS, nm.peakPS, 0, 'PS');
  dl('Drehmoment', om.peakTq, nm.peakTq, 0, 'Nm');
  if (om.acc && nm.acc && om.acc.t100 && nm.acc.t100) dl('0–100', om.acc.t100, nm.acc.t100, 1, 's', true);
  if (Math.abs(nm.peakPSRpm - om.peakPSRpm) >= 100) lines.push(`<span>Leistungsspitze ${fmt(om.peakPSRpm)} → ${fmt(nm.peakPSRpm)} rpm</span>`);
  if (Math.abs(nm.peakTqRpm - om.peakTqRpm) >= 150) lines.push(`<span>Drehmomentspitze ${fmt(om.peakTqRpm)} → ${fmt(nm.peakTqRpm)} rpm</span>`);
  if (Math.abs(nm.d.disp - om.d.disp) >= 0.005) lines.push(`<span>Hubraum ${fmt(om.d.disp, 2)} → ${fmt(nm.d.disp, 2)} L</span>`);
  if (Math.abs(nm.psRed - om.psRed) >= 0.2) dl('Kolbengeschw.', om.psRed, nm.psRed, 1, 'm/s', true);
  if (Math.round(nm.d.overlap) !== Math.round(om.d.overlap)) lines.push(`<span>Überschneidung ${fmt(om.d.overlap)}° → ${fmt(nm.d.overlap)}°</span>`);
  if (nm.knockLimited && !om.knockLimited) lines.push(`<span class="neg">Klopft jetzt ab ${fmt(nm.knockFrom)} rpm</span>`);
  else if (!nm.knockLimited && om.knockLimited) lines.push(`<span class="pos">Klopfen ist weg</span>`);
  else if (nm.knockLimited && Math.abs(nm.maxRetard - om.maxRetard) > 0.3) lines.push(`<span class="${nm.maxRetard > om.maxRetard ? 'neg' : 'pos'}">Klopfsensor nimmt ${fmt(nm.maxRetard, 1)}° zurück (vorher ${fmt(om.maxRetard, 1)}°)</span>`);
  if (nc.turbo && nm.boostFrom !== om.boostFrom && nm.boostFrom) lines.push(`<span>Voller Ladedruck ab ${fmt(nm.boostFrom)} rpm${om.boostFrom && oc.turbo ? ` (vorher ${fmt(om.boostFrom)})` : ''}</span>`);
  const ot = new Set(om.warnings.map(w => w.t));
  const nt = new Set(nm.warnings.map(w => w.t));
  for (const w of nm.warnings) if (!ot.has(w.t) && w.sev !== 'info') lines.push(`<span class="neg">Neue Warnung: ${w.t}</span>`);
  for (const w of om.warnings) if (!nt.has(w.t) && w.sev !== 'info') lines.push(`<span class="pos">Behoben: ${w.t}</span>`);
  let why = EXPLAIN[k] ? EXPLAIN[k].was : '';
  if (c && !c.type && EXPLAIN[k]) why = (nc[k] > oc[k] ? EXPLAIN[k].mehr : EXPLAIN[k].weniger);
  if (c && c.type === 'toggle' && EXPLAIN[k]) why = nc[k] ? EXPLAIN[k].mehr : EXPLAIN[k].weniger;
  why = why.split(/(?<=\.)\s/)[0];
  const head = c ? `${c.label}: ${fmtVal(c, oc[k])} → ${fmtVal(c, nc[k])}` : 'Neuer Motor geladen';
  if (!lines.length) lines.push('<span>Kaum Unterschied bei Leistung und Drehmoment.</span>');
  return {head, lines, why: c ? why : ''};
}
function renderLog() {
  $('log').innerHTML = ST.log.length ? ST.log.map(e => `<li><div class="h">${e.head}</div><div class="d">${e.lines.join('')}</div>${e.why ? `<div class="why">${e.why}</div>` : ''}</li>`).join('')
    : '<p class="empty">Verschieb einen Regler. Hier siehst du dann, was die Änderung gebracht hat. Im Diagramm bleibt die alte Kurve gestrichelt stehen.</p>';
}

function renderSummary() {
  const m = ST.m, A = v => m.acc ? (v ? fmt(v, 1) : '–') : '…';
  $('sum').innerHTML = [
    ['Hubraum', fmt(m.d.disp, 2), 'L'], ['Max. Leistung', fmt(m.peakPS), `PS @ ${fmt(m.peakPSRpm)}`],
    ['Max. Drehmoment', fmt(m.peakTq), `Nm @ ${fmt(m.peakTqRpm)}`], ['Literleistung', fmt(m.psPerL), 'PS/L', 1],
    ['Kolben @ Grenze', fmt(m.psRed, 1), 'm/s'], ['0–100 km/h', A(m.acc && m.acc.t100), 's'], ['0–200 km/h', A(m.acc && m.acc.t200), 's', 1], ['0–300 km/h', A(m.acc && m.acc.t300), 's', 1], ['Top Speed', m.acc ? fmt(m.acc.vTop) : '…', 'km/h', 1],
  ].map(x => `<div class="${x[3] ? 'shop-only' : ''}"><small>${x[0]}</small><b>${x[1]}<em>${x[2]}</em></b></div>`).join('');
  $('lgBoost').hidden = !ST.cfg.turbo; $('lgKnock').hidden = !m.knockLimited; $('lgSpark').hidden = ST.unlocked < 3;
  const hide = (id, h) => { const el = $(id).closest('.rd') || $(id); el.classList.toggle('hide-l', h); };
  hide('rBoost', !ST.cfg.turbo); hide('rAdv', ST.unlocked < 3); hide('refBtn', ST.unlocked < 2); $('dyn').closest('label').classList.toggle('hide-l', ST.unlocked < 5);
}
function renderWarns() {
  const w = ST.m.warnings;
  $('warns').innerHTML = w.length ? `<ul class="warns">${w.map(x => `<li class="${x.sev}"><b>${x.t}</b>${x.d}</li>`).join('')}</ul>` : '<p class="okmsg">Keine Warnungen. Der Motor ist gesund abgestimmt.</p>';
}

function dynamicInfo(k) {
  const c = ST.cfg, m = ST.m, d = m.d;
  switch (k) {
    case 'layout': return `${d.n} Zylinder · ${fmt(d.n/2, 1)} Zündungen pro Umdrehung · ${fmt(d.cc)} cm³ pro Zylinder`;
    case 'bore': case 'stroke': { const r = c.bore/c.stroke; return `Hubraum ${fmt(d.disp, 2)} L · Bohrung/Hub ${fmt(r, 2)} (${r > 1.02 ? 'Kurzhuber' : r < 0.98 ? 'Langhuber' : 'quadratisch'}) · ${fmt(m.psRed, 1)} m/s bei ${fmt(c.redline)} rpm`; }
    case 'redline': return `Leistungsspitze bei ${fmt(m.peakPSRpm)} rpm · Kolbengeschwindigkeit an der Grenze ${fmt(m.psRed, 1)} m/s`;
    case 'cr': return m.knockLimited ? `Klopft ab ${fmt(m.knockFrom)} rpm, bis ${fmt(m.maxRetard, 1)}° Zündung werden zurückgenommen` : 'Kein Klopfen bei dieser Verdichtung';
    case 'dur': case 'lsa': return `Überschneidung ${fmt(d.overlap)}° · Drehmomentspitze bei ${fmt(m.peakTqRpm)} rpm · Leerlauf ${m.idleRough > 1.1 ? 'sehr unruhig' : m.idleRough > 0.6 ? 'unruhig' : 'ruhig'}`;
    case 'adv': { const b = bestNoKnockCached(c); return `Bestmöglich ohne Klopfen: ca. ${fmt(b)} PS · Du: ${fmt(m.peakPS)} PS${m.knockLimited ? ' (mit Klopfen)' : ''}`; }
    case 'fuel': case 'lambda': return `Luft/Sprit-Verhältnis ${fmt(c.lambda*d.fuel.stoich, 1)} : 1 mit ${d.fuel.name}`;
    case 'tb': return `Verlust an der Drosselklappe bei Spitzenleistung: ${fmt(m.tbLoss*100)} %`;
    case 'prim': return `Die Druckwelle im Krümmer hilft am meisten bei ca. ${fmt(Math.round(d.tune/100)*100)} rpm`;
    case 'muffler': return `${d.muff.name}: ${fmt((1-d.muff.f)*100)} % Leistungsverlust durch Gegendruck`;
    case 'turbo': case 'boost': case 'tsize': case 'ic':
      return c.turbo ? `Voller Ladedruck ${m.boostFrom ? 'ab ' + fmt(m.boostFrom) + ' rpm' : 'wird nie erreicht'}${m.chokeFrom ? ', ab ' + fmt(m.chokeFrom) + ' rpm bricht er ein' : ''}` : 'Turbo ist aus. Schalte ihn oben ein.';
  }
  return '';
}
function renderExplain() {
  const k = ST.focus, c = ctlOf(k), e = EXPLAIN[k];
  if (!c || !e || !ST.m) return;
  const numeric = !c.type;
  $('explain').innerHTML = `<div class="eyebrow">Erklärung</div><h2>${c.label}</h2>
  <dl>
    <dd class="now"><b>Bei dir: ${fmtVal(c, ST.cfg[k])}</b><br>${dynamicInfo(k)}</dd>
    <dt>Was ist das?</dt><dd>${e.was}</dd>
    <dt>${numeric ? 'Mehr' : 'Option A'}</dt><dd class="${numeric ? 'up' : ''}">${e.mehr}</dd>
    <dt>${numeric ? 'Weniger' : 'Option B'}</dt><dd class="${numeric ? 'dn' : ''}">${e.weniger}</dd>
    <dt>Im echten Auto</dt><dd>${e.echt}</dd>
  </dl>`;
}

// ---------- Aufgaben ----------
function setFlag(f) { if (!ST.sf[f]) { ST.sf[f] = true; lessonTick(); } if (!ST.flags[f]) { ST.flags[f] = true; checkTasks(); } }
let toastT;
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 3200); }
function checkTasks() {
  if (!ST.m) return;
  let changed = false;
  for (let s = 1; s <= ST.unlocked; s++) for (const t of TASKS[s]) {
    if (ST.fromPreset && t.f.length < 3) continue;
    if (!ST.done.has(t.id) && t.f(ST.cfg, ST.m, ST.flags)) { ST.done.add(t.id); changed = true; toast('Aufgabe geschafft: ' + t.t); }
  }
  if (!changed) return;
  store.set('done', [...ST.done]);
  if (stageDone(ST.unlocked) >= 2) unlockTo(ST.unlocked + 1);
  renderTaskCard();
  if (ST.les && ST.les.i >= lessonOf(ST.les.s).length) renderLesson();
}

// ---------- Motor-Code, Vorlagen, Garage ----------
function loadCfg(raw, msg) {
  raw = Object.assign({}, raw); if (raw.tb != null && raw.tbAuto === undefined) raw.tbAuto = false;
  ST.cfg = clampCfg(raw, DEFAULT_CFG);
  recompute(); renderControls(); CONTROLS.forEach(c => syncInputs(c.k));
  const old = ST.committed;
  if (old) { ST.ghost = old.m.pts; ST.log.unshift(Object.assign(impact('__', old.cfg, old.m, ST.cfg, ST.m), {head:'Geladen: ' + ST.cfg.name})); renderLog(); drawDynoBase(); }
  ST.committed = {cfg:Object.assign({}, ST.cfg), m:ST.m};
  setStatus(msg || 'Geladen.', 'ok');
}
function setStatus(t, cls) { const m = $('codeMsg'); m.textContent = t; m.className = 'msg ' + (cls || ''); }
$('copy').onclick = () => {
  const ta = $('code');
  const done = () => { setStatus('Code kopiert.', 'ok'); setFlag('exported'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(done, () => { ta.select(); setStatus('Text ist markiert, kopier ihn mit Cmd+C.', 'ok'); setFlag('exported'); });
  else { ta.select(); setStatus('Text ist markiert, kopier ihn mit Cmd+C.', 'ok'); setFlag('exported'); }
};
$('load').onclick = () => {
  let o;
  try { o = JSON.parse($('code').value); } catch (e) { setStatus('Das ist kein gültiger Code. Prüf Klammern, Kommas und Anführungszeichen. (' + e.message + ')', 'err'); return; }
  if (!o || typeof o !== 'object') { setStatus('Der Code muss ein Objekt in { } sein.', 'err'); return; }
  const unknown = Object.keys(o).filter(k => !(k in DEFAULT_CFG));
  loadCfg(o, unknown.length ? `Geladen. Unbekannte Felder ignoriert: ${unknown.join(', ')}` : 'Motor geladen. Werte ausserhalb des Bereichs wurden angepasst.');
};
$('presets').innerHTML = PRESETS.map((p, i) => p.f1 ? '' : (() => { const m = curve(Object.assign({}, p.cfg, {tbAuto:false})); return `<button class="preset" data-p="${i}"><b>${p.name}</b><span>${fmt(m.peakPS)} PS · ${LAYOUTS[p.cfg.layout].name}${p.cfg.turbo ? ' · Turbo' : ''}</span></button>`; })()).join('');
$('f1list').innerHTML = PRESETS.map((p, i) => { if (!p.f1) return ''; const m = curve(Object.assign({}, p.cfg, {tbAuto:false})); const c = p.cfg;
  return `<div class="f1card"><div class="top2"><h3>${p.name.replace(/ \(.*\)/, '')}</h3><span class="era">${p.era}</span></div>
  <div class="specs">${fmt(m.d.disp, 1)} L · ${LAYOUTS[c.layout].name}${c.turbo ? ' Turbo' : ''} · ${fmt(c.redline)} rpm · ${fmt(m.peakPS)} PS</div><p>${p.info}</p>
  <div><button class="btn small pri" data-p="${i}">Laden und anhören</button></div></div>`; }).join('');
$('f1list').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; const p = PRESETS[+b.dataset.p]; ST.fromPreset = true; loadCfg(Object.assign({}, p.cfg, {name:p.name}), 'Geladen: ' + p.name); $('f1Msg').textContent = 'Geladen: ' + p.name + '. Drück START und halte Gas.'; $('f1Msg').className = 'msg ok'; if (innerWidth < 900) $('tach').scrollIntoView({behavior:'smooth', block:'center'}); };
$('presets').onclick = e => { const b = e.target.closest('.preset'); if (!b) return; const p = PRESETS[+b.dataset.p]; ST.fromPreset = true; loadCfg(Object.assign({}, p.cfg, {name:p.name}), 'Geladen. Drück START und hör ihn dir an. Aufgaben zählen erst, wenn du selbst etwas änderst.'); $('presetMsg').textContent = 'Geladen: ' + p.name + '. Drück START.'; $('presetMsg').className = 'msg ok'; };
function renderGarage() {
  $('garage').innerHTML = ST.garage.length ? ST.garage.map((g, i) => `<li><span>${g.cfg.name.replace(/[<>&]/g, '')}</span><button class="btn small" data-gl="${i}">Laden</button><button class="btn small" data-gd="${i}" aria-label="Löschen">✕</button></li>`).join('') : '<li class="empty">Noch leer. Gib deinem Motor einen Namen und speichere ihn.</li>';
}
$('gSave').onclick = () => {
  const n = $('gName').value.trim() || ST.cfg.name;
  ST.cfg.name = n;
  ST.garage = ST.garage.filter(g => g.cfg.name !== n); ST.garage.unshift({cfg:Object.assign({}, ST.cfg)});
  store.set('garage', ST.garage); renderGarage(); recompute(); setStatus('In der Garage gespeichert: ' + n, 'ok');
};
$('garage').onclick = e => {
  const l = e.target.dataset.gl, d = e.target.dataset.gd;
  if (l != null) { ST.fromPreset = false; } if (l != null) loadCfg(ST.garage[+l].cfg, 'Aus der Garage geladen.');
  if (d != null) { ST.garage.splice(+d, 1); store.set('garage', ST.garage); renderGarage(); }
};
$('unlockAll').onclick = () => { ST.unlocked = 6; store.set('unlocked', 6); renderControls(); renderLesson(); toast('Alle Stufen sind offen.'); };
let resetArm = false;
$('reset').onclick = () => {
  if (!resetArm) { resetArm = true; $('reset').textContent = 'Wirklich? Nochmal klicken'; setTimeout(() => { resetArm = false; $('reset').textContent = 'Fortschritt zurücksetzen'; }, 3000); return; }
  ST.done.clear(); ST.unlocked = 1; ST.flags = {}; ST.stepsDone.clear(); ST.afterMap = {}; store.set('done', []); store.set('unlocked', 1); store.set('steps', []); store.set('after', {});
  resetArm = false; $('reset').textContent = 'Fortschritt zurücksetzen';
  renderControls(); enterStep(1, 0); toast('Fortschritt zurückgesetzt.');
};

// ---------- Diagramm ----------
const dyno = $('dyno'), dctx = dyno.getContext('2d');
let dynoImg = null, dynoGeo = null;
function drawDynoBase() {
  if (!ST.m) return;
  readColors();
  const dpr = devicePixelRatio || 1, W = dyno.clientWidth || 600, H = dyno.clientHeight || 280;
  dyno.width = W*dpr; dyno.height = H*dpr;
  const off = document.createElement('canvas'); off.width = W*dpr; off.height = H*dpr;
  const g = off.getContext('2d'); g.scale(dpr, dpr);
  const pts = ST.m.pts, gh = ST.ghost;
  const pl = 44, pr = 46, pt = 10, pb = 26, w = W-pl-pr, h = H-pt-pb;
  const rMin = 800, rMax = Math.max(ST.cfg.redline, gh ? gh[gh.length-1].rpm : 0, ST.ref ? ST.ref.pts[ST.ref.pts.length-1].rpm : 0);
  const all = pts.concat(gh || [], ST.ref ? ST.ref.pts : []);
  const nice = v => { const p = Math.pow(10, Math.floor(Math.log10(v))); for (const s of [1, 2, 2.5, 5, 10]) if (s*p >= v) return s*p; return 10*p; };
  const tqMax = nice(Math.max(50, ...all.map(p => p.tq))*1.12/4)*4, hpMax = nice(Math.max(50, ...all.map(p => p.hp))*1.12/4)*4;
  const X = r => pl + (r-rMin)/(rMax-rMin)*w, Yt = v => pt + h - Math.max(0, v)/tqMax*h, Yp = v => pt + h - Math.max(0, v)/hpMax*h;
  dynoGeo = {X, Yt, Yp, pt, h, pl, w, rMin, rMax};
  g.font = '11px "IBM Plex Mono", monospace'; g.lineWidth = 1;
  // Raster
  const step = rMax - rMin > 7000 ? 2000 : 1000;
  g.strokeStyle = COL.line; g.fillStyle = COL.muted; g.textAlign = 'center';
  for (let r = Math.ceil(rMin/step)*step; r <= rMax; r += step) { g.beginPath(); g.moveTo(X(r)+.5, pt); g.lineTo(X(r)+.5, pt+h); g.stroke(); g.fillText(fmt(r), X(r), H-8); }
  for (let i = 0; i <= 4; i++) {
    const y = pt + h - i/4*h; g.beginPath(); g.moveTo(pl, Math.round(y)+.5); g.lineTo(pl+w, Math.round(y)+.5); g.stroke();
    g.fillStyle = COL.tq; g.textAlign = 'right'; g.fillText(fmt(tqMax*i/4), pl-6, y+4);
    g.fillStyle = COL.pw; g.textAlign = 'left'; g.fillText(fmt(hpMax*i/4), pl+w+6, y+4);
  }
  // Klopfzone
  g.fillStyle = COL.crit; g.globalAlpha = 0.18;
  for (const p of pts) if (p.knockOver > 0.5 && p.rpm >= 1500) g.fillRect(X(p.rpm)-w/(pts.length)*0.6, pt, w/pts.length*1.25, h);
  g.globalAlpha = 1;
  // Ladedruck
  if (ST.cfg.turbo) {
    const bMax = Math.max(0.5, ST.cfg.boost)*1.25;
    g.strokeStyle = COL.boost; g.lineWidth = 1.5; g.beginPath();
    pts.forEach((p, i) => { const y = pt + h - (p.pr-1)*1.013/bMax*h*0.4; i ? g.lineTo(X(p.rpm), y) : g.moveTo(X(p.rpm), y); }); g.stroke();
    g.fillStyle = COL.boost; g.textAlign = 'left'; g.fillText(fmt(ST.cfg.boost, 2) + ' bar', X(pts[pts.length-1].rpm) - 60, pt + h - ST.cfg.boost/bMax*h*0.4 - 6);
  }
  const line = (arr, key, Y, col, dash, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash); g.beginPath(); arr.forEach((p, i) => i ? g.lineTo(X(p.rpm), Y(p[key])) : g.moveTo(X(p.rpm), Y(p[key]))); g.stroke(); g.setLineDash([]); };
  if (gh) { line(gh, 'tq', Yt, COL.ghost, [4, 3], 1.4); line(gh, 'hp', Yp, COL.ghost, [4, 3], 1.4); }
  if (ST.ref) { g.globalAlpha = 0.6; g.lineCap = 'round'; line(ST.ref.pts, 'tq', Yt, COL.ink, [1, 4], 2); line(ST.ref.pts, 'hp', Yp, COL.ink, [1, 4], 2); g.globalAlpha = 1; g.lineCap = 'butt'; }
  line(pts, 'tq', Yt, COL.tq, [], 2.4); line(pts, 'hp', Yp, COL.pw, [], 2.4);
  // Spitzen markieren
  const m = ST.m;
  g.fillStyle = COL.pw; g.beginPath(); g.arc(X(m.peakPSRpm), Yp(m.peakPS), 3.5, 0, 7); g.fill();
  g.fillStyle = COL.tq; g.beginPath(); g.arc(X(m.peakTqRpm), Yt(m.peakTq), 3.5, 0, 7); g.fill();
  // Drehzahlgrenze
  g.strokeStyle = COL.crit; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(X(ST.cfg.redline)+.5, pt); g.lineTo(X(ST.cfg.redline)+.5, pt+h); g.stroke(); g.setLineDash([]);
  dynoImg = off;
}
function drawDyno(rpm) {
  if (!dynoImg) return;
  const dpr = devicePixelRatio || 1;
  dctx.setTransform(1, 0, 0, 1, 0, 0); dctx.clearRect(0, 0, dyno.width, dyno.height); dctx.drawImage(dynoImg, 0, 0);
  dctx.scale(dpr, dpr);
  const G = dynoGeo;
  if (S.running && rpm >= 800) {
    const x = G.X(Math.min(rpm, G.rMax));
    dctx.strokeStyle = COL.ink; dctx.globalAlpha = 0.5; dctx.beginPath(); dctx.moveTo(x+.5, G.pt); dctx.lineTo(x+.5, G.pt+G.h); dctx.stroke(); dctx.globalAlpha = 1;
  }
  if (ST.hover != null) {
    const pts = ST.m.pts; let p = pts[0];
    for (const q of pts) if (Math.abs(q.rpm - ST.hover) < Math.abs(p.rpm - ST.hover)) p = q;
    const x = G.X(p.rpm);
    dctx.strokeStyle = COL.muted; dctx.setLineDash([3, 3]); dctx.beginPath(); dctx.moveTo(x+.5, G.pt); dctx.lineTo(x+.5, G.pt+G.h); dctx.stroke(); dctx.setLineDash([]);
    dctx.fillStyle = COL.pw; dctx.beginPath(); dctx.arc(x, G.Yp(p.hp), 4, 0, 7); dctx.fill();
    dctx.fillStyle = COL.tq; dctx.beginPath(); dctx.arc(x, G.Yt(p.tq), 4, 0, 7); dctx.fill();
    const lines = [`${fmt(p.rpm)} rpm`, `${fmt(p.hp)} PS`, `${fmt(p.tq)} Nm`];
    if (ST.cfg.turbo) lines.push(`${fmt((p.pr-1)*1.013, 2)} bar`);
    if (ST.unlocked >= 3) lines.push(p.knockOver > 0.5 ? `Zündung ${fmt(p.advUsed, 1)}° (klopft, −${fmt(p.knockOver, 1)}°)` : `Zündung ${fmt(p.advUsed, 1)}°`);
    dctx.font = '12px "IBM Plex Mono", monospace';
    const bw = Math.max(...lines.map(l => dctx.measureText(l).width)) + 16, bh = lines.length*16 + 10;
    const W = dyno.clientWidth, bx = x + 12 + bw > W - 4 ? x - 12 - bw : x + 12, by = G.pt + 6;
    dctx.fillStyle = COL.panel; dctx.strokeStyle = COL.line; dctx.globalAlpha = 0.95; dctx.fillRect(bx, by, bw, bh); dctx.globalAlpha = 1; dctx.strokeRect(bx+.5, by+.5, bw, bh);
    dctx.textAlign = 'left'; dctx.textBaseline = 'alphabetic';
    lines.forEach((l, i) => { dctx.fillStyle = i === 1 ? COL.pw : i === 2 ? COL.tq : COL.ink; dctx.fillText(l, bx + 8, by + 19 + i*16); });
  }
}
dyno.addEventListener('pointermove', e => { if (!dynoGeo) return; const r = dyno.getBoundingClientRect(), G = dynoGeo; const x = e.clientX - r.left; ST.hover = x < G.pl || x > G.pl + G.w ? null : G.rMin + (x - G.pl)/G.w*(G.rMax - G.rMin); if (ST.hover != null) setFlag('hovered'); });
dyno.addEventListener('pointerdown', e => dyno.dispatchEvent(new PointerEvent('pointermove', {clientX:e.clientX, clientY:e.clientY})));
dyno.addEventListener('pointerleave', () => { ST.hover = null; });
function refStore() { store.set('ref', ST.ref); }
function renderRef() { $('lgRef').hidden = !ST.ref; $('refBtn').textContent = ST.ref ? 'Referenz löschen' : 'Als Referenz merken'; if (ST.ref) $('lgRefT').textContent = 'Referenz: ' + ST.ref.name; }
$('refBtn').onclick = () => {
  ST.ref = ST.ref ? null : {name:ST.cfg.name + ` (${fmt(ST.m.peakPS)} PS)`, pts:ST.m.pts.filter((p, i) => i % 2 === 0).map(p => ({rpm:p.rpm, tq:p.tq, hp:p.hp}))};
  refStore(); renderRef(); drawDynoBase();
};
addEventListener('resize', () => drawDynoBase());

// ---------- Drehzahlmesser ----------
const tach = $('tach'), tctx = tach.getContext('2d');
function drawTach(rpm) {
  const dpr = devicePixelRatio || 1, W = tach.clientWidth || 300;
  if (tach.width !== Math.round(W*dpr)) { tach.width = tach.height = Math.round(W*dpr); }
  const g = tctx; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, W);
  const cx = W/2, cy = W/2, R = W*0.44, red = ST.cfg.redline, max = Math.ceil((red + 1000)/1000)*1000;
  const a0 = Math.PI*0.75, span = Math.PI*1.5, A = r => a0 + Math.min(1.02, r/max)*span;
  g.lineCap = 'butt';
  g.strokeStyle = COL.line; g.lineWidth = W*0.012; g.beginPath(); g.arc(cx, cy, R, a0, a0+span); g.stroke();
  g.strokeStyle = COL.crit; g.lineWidth = W*0.03; g.beginPath(); g.arc(cx, cy, R - W*0.01, A(red), a0+span); g.stroke();
  if (ST.m) { g.strokeStyle = COL.pw; g.globalAlpha = .55; g.lineWidth = W*0.03; const p = ST.m.peakPSRpm; g.beginPath(); g.arc(cx, cy, R - W*0.01, A(p-150), A(p+150)); g.stroke(); g.globalAlpha = 1; }
  g.fillStyle = COL.ink; g.strokeStyle = COL.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  const step = max > 10000 ? 2000 : 1000;
  for (let r = 0; r <= max; r += 500) {
    const a = A(r), big = r % step === 0, l = big ? W*0.06 : W*0.03;
    g.lineWidth = big ? 2 : 1; g.beginPath(); g.moveTo(cx + Math.cos(a)*(R-W*0.02), cy + Math.sin(a)*(R-W*0.02)); g.lineTo(cx + Math.cos(a)*(R-W*0.02-l), cy + Math.sin(a)*(R-W*0.02-l)); g.stroke();
    if (big) { g.font = `600 ${W*0.065}px "Big Shoulders Display", sans-serif`; g.fillText(r/1000, cx + Math.cos(a)*(R-W*0.15), cy + Math.sin(a)*(R-W*0.15)); }
  }
  g.font = `500 ${W*0.035}px "IBM Plex Sans", sans-serif`; g.fillStyle = COL.muted; g.fillText('× 1000 U/min', cx, cy + W*0.17);
  g.font = `800 ${W*0.15}px "Big Shoulders Display", sans-serif`; g.fillStyle = S.cut ? COL.crit : COL.ink; g.fillText(fmt(Math.round(rpm/10)*10), cx, cy + W*0.29);
  const a = A(rpm);
  g.strokeStyle = COL.accent; g.lineWidth = W*0.014; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx - Math.cos(a)*W*0.05, cy - Math.sin(a)*W*0.05); g.lineTo(cx + Math.cos(a)*(R-W*0.04), cy + Math.sin(a)*(R-W*0.04)); g.stroke();
  g.fillStyle = COL.ink; g.beginPath(); g.arc(cx, cy, W*0.03, 0, 7); g.fill();
  if (S.knockVis > 0.05) { g.fillStyle = COL.crit; g.globalAlpha = Math.min(1, S.knockVis*2); g.font = `800 ${W*0.05}px "Big Shoulders Display", sans-serif`; g.fillText('KLOPFEN', cx, cy - W*0.16); g.globalAlpha = 1; }
}

// ---------- Ventilsteuerzeiten ----------
const valve = $('valve'), vctx = valve.getContext('2d');
let crankVis = 0;
function drawValve(dt) {
  if ($('valveCard').hidden) return;
  const c = ST.cfg, dpr = devicePixelRatio || 1, W = valve.clientWidth || 600, H = valve.clientHeight || 150;
  if (valve.width !== Math.round(W*dpr) || valve.height !== Math.round(H*dpr)) { valve.width = Math.round(W*dpr); valve.height = Math.round(H*dpr); }
  const g = vctx; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const pl = 8, pr = 8, top = 22, base = H - 26, w = W - pl - pr, X = a => pl + a/720*w, hh = base - top;
  const evo = 360 - c.lsa - c.dur/2, evc = evo + c.dur, ivo = 360 + c.lsa - c.dur/2, ivc = ivo + c.dur;
  // Takte
  g.font = '11px "IBM Plex Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  ['Arbeiten', 'Ausstossen', 'Ansaugen', 'Verdichten'].forEach((t, i) => { g.fillStyle = i % 2 ? COL.panel2 : COL.panel; g.fillRect(X(i*180), top, w/4, hh); g.fillStyle = COL.muted; g.fillText(t, X(i*180 + 90), 14); });
  // Überschneidung
  if (evc > ivo) { g.fillStyle = COL.boost; g.globalAlpha = 0.28; g.fillRect(X(ivo), top, X(evc) - X(ivo), hh); g.globalAlpha = 1; }
  const lift = (a0, col) => { g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(X(a0), base); for (let a = 0; a <= c.dur; a += 4) { const y = Math.sin(Math.PI*a/c.dur); g.lineTo(X(a0 + a), base - y*y*hh*0.9); } g.lineTo(X(a0 + c.dur), base); g.globalAlpha = 0.15; g.fill(); g.globalAlpha = 1; g.stroke(); };
  lift(evo, COL.tq); lift(ivo, COL.pw);
  // OT/UT
  g.strokeStyle = COL.line; g.lineWidth = 1; g.fillStyle = COL.muted;
  for (let a = 0; a <= 720; a += 180) { g.beginPath(); g.moveTo(Math.round(X(a))+.5, top); g.lineTo(Math.round(X(a))+.5, base + 4); g.stroke(); g.fillText(a === 360 ? 'OT (Wechsel)' : a % 720 === 0 ? 'OT (Zünd.)' : 'UT', Math.min(W - 30, Math.max(30, X(a))), H - 8); }
  // Zündfunke
  if (ST.unlocked >= 3) { const sa = 720 - c.adv; g.strokeStyle = COL.crit; g.lineWidth = 2; g.beginPath(); g.moveTo(X(sa), top); g.lineTo(X(sa), base); g.stroke(); g.fillStyle = COL.crit; g.beginPath(); g.arc(X(sa), top + 6, 4, 0, 7); g.fill(); }
  // Kurbelstellung in Zeitlupe
  if (S.running) { crankVis = (crankVis + dt*Math.min(240, S.rpm/30)) % 720; g.fillStyle = COL.ink; g.beginPath(); g.moveTo(X(crankVis), base + 2); g.lineTo(X(crankVis) - 5, base + 10); g.lineTo(X(crankVis) + 5, base + 10); g.fill(); }
}
function valveText() {
  const c = ST.cfg, evo = 360 - c.lsa - c.dur/2, evc = evo + c.dur - 360, ivo = 360 - (360 + c.lsa - c.dur/2), ivc = 360 + c.lsa + c.dur/2 - 540;
  const ov = Math.round(evc + ivo);
  $('valveTxt').innerHTML = `Auslass öffnet ${fmt(180 - evo)}° vor UT und schliesst ${fmt(evc)}° nach OT. Einlass öffnet ${fmt(ivo)}° vor OT und schliesst ${fmt(ivc)}° nach UT. ` +
    (ov > 0 ? `<b>${ov}° Überschneidung:</b> Beide Ventile sind kurz gleichzeitig offen. Das Abgas saugt frische Luft nach, aber nur bei hoher Drehzahl richtig.` : 'Keine Überschneidung: sehr ruhiger Leerlauf, oben wenig Atmung.') +
    ' Das Dreieck zeigt die Kurbelstellung in Zeitlupe.';
}

// ---------- Simulation ----------
const S = {running:false, starting:0, rpm:0, thr:0, idleV:0.05, turboPR:1, cut:false, health:100, blown:null, knockVis:0, prevThr:0, lopeT:0, gas:false, live:{}};
function startStop() {
  ensureAudio();
  if (S.blown) return;
  if (S.running || S.starting > 0) { S.running = false; S.starting = 0; updStart(); return; }
  S.starting = 0.9; updStart();
}
function updStart() { const b = $('start'); const on = S.running || S.starting > 0; b.textContent = on ? 'STOPP' : 'START'; b.classList.toggle('run', on); }
$('start').onclick = startStop;
$('repair').onclick = () => { S.health = 100; S.blown = null; $('blown').hidden = true; updStart(); };
const gasBtn = $('gas');
const gasOn = e => { e.preventDefault(); ensureAudio(); S.gas = true; gasBtn.classList.add('on'); try { gasBtn.setPointerCapture(e.pointerId); } catch (x) {} };
const gasOff = () => { S.gas = false; gasBtn.classList.remove('on'); };
gasBtn.addEventListener('pointerdown', gasOn); gasBtn.addEventListener('pointerup', gasOff); gasBtn.addEventListener('pointercancel', gasOff); gasBtn.addEventListener('lostpointercapture', gasOff);
gasBtn.addEventListener('contextmenu', e => e.preventDefault());
$('thr').addEventListener('input', e => { $('thrv').textContent = Math.round(e.target.value*100) + '%'; ensureAudio(); });
const typing = () => { const t = document.activeElement; return t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type === 'text')); };
addEventListener('keydown', e => {
  if (typing() || e.metaKey || e.ctrlKey || e.altKey) return;
  if (RACE.phase === 'run' && (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyE')) { e.preventDefault(); if (!e.repeat) raceShiftUser(); return; }
  if (RACE.phase === 'count' && e.code === 'Space') { e.preventDefault(); return; }
  if (e.code === 'Space') { e.preventDefault(); if (!S.gas) { ensureAudio(); S.gas = true; gasBtn.classList.add('on'); } }
  else if (e.code === 'KeyS' && !e.repeat) startStop();
  else if (e.code === 'KeyD' && !e.repeat) { $('dyn').checked = !$('dyn').checked; }
});
addEventListener('keyup', e => { if (e.code === 'Space') gasOff(); });
addEventListener('blur', gasOff);

function damage(amount, why) { S.health -= amount; if (S.health <= 0 && !S.blown) { S.health = 0; S.blown = why; S.running = false; S.starting = 0; $('blownWhy').textContent = why; $('blown').hidden = false; updStart(); } }
function step(dt) {
  const c = ST.cfg, m = ST.m, d = m.d;
  const input = Math.max(+$('thr').value, S.gas ? 1 : 0);
  S.thr += (input - S.thr)*Math.min(1, dt*14);
  const dynoOn = $('dyn').checked;
  const L = S.live = {tq:0, p:null, man:0, fuelCut:false};
  if (S.starting > 0) {
    S.starting -= dt; S.rpm += (260 - S.rpm)*Math.min(1, dt*5);
    if (S.starting <= 0) { S.running = true; S.idleV = 0.04; S.rpm = Math.max(S.rpm, 700); S.lastRpm = S.rpm; updStart(); }
  }
  if (!S.running) {
    if (S.starting <= 0) S.rpm = Math.max(0, S.rpm - dt*(S.rpm*1.6 + 150));
    S.turboPR += (1 - S.turboPR)*Math.min(1, dt*2); S.cut = false;
    return;
  }
  const idleT = 850 + Math.max(0, d.overlap)*4;
  if (input < 0.02) S.idleV = Math.min(0.3, Math.max(0, S.idleV + dt*0.0001*(idleT - S.rpm) - 0.00008*(S.rpm - (S.lastRpm || S.rpm))));
  S.lastRpm = S.rpm;
  const thrEff = Math.max(S.thr, S.idleV);
  if (c.turbo) {
    const ss = boostSS(c, d, S.rpm).pr;
    const thrF = Math.min(1, Math.max(0, (S.thr - 0.15)/0.6));
    const tgt = 1 + (ss - 1)*thrF*(dynoOn ? 1 : 0.45);
    const tau = tgt > S.turboPR ? d.tur.tau : 0.25;
    S.turboPR += (tgt - S.turboPR)*Math.min(1, dt/tau);
    if (S.prevThr > 0.5 && S.thr < 0.3 && S.turboPR > 1.2) { AU.bov = Math.min(1, (S.turboPR - 1)*0.9); }
    if (dynoOn && S.thr > 0.9 && ss > 1.15 && S.turboPR - 1 >= 0.85*(ss - 1)) setFlag('fullBoost');
  } else S.turboPR = 1;
  S.prevThr = S.thr;
  const man = (0.08 + 0.92*Math.pow(thrEff, 0.6))*S.turboPR;
  if (S.rpm >= c.redline) { S.cut = true; ST.flags.limiter || setFlag('limiter'); if (c.muffler === 3) setFlag('straightLimiter'); }
  else if (S.rpm < c.redline - 180) S.cut = false;
  const fuelCut = input < 0.02 && S.rpm > idleT + 400;
  const p = point(c, d, Math.max(300, S.rpm), man);
  let tq = (S.cut || fuelCut) ? -(p.fmep + p.pmep)*100*d.disp/(4*Math.PI) : p.tq;
  let tload = 0;
  if (dynoOn) { const pk = m.pts.find(q => q.rpm >= m.peakPSRpm) || m.pts[m.pts.length-1]; tload = Math.max(5, pk.tq)/(m.peakPSRpm*m.peakPSRpm)*S.rpm*S.rpm; }
  const J = 0.06 + 0.06*d.disp;
  S.rpm += (tq - tload)/J*dt*60/(2*Math.PI);
  if (S.rpm < 300) { S.running = false; updStart(); toast('Abgewürgt. Drück START.'); }
  // Schaden & Klopfen
  const firing = !S.cut && !fuelCut;
  const over = firing && man > 0.7 ? p.knockOver : -1;
  S.knock = over > 0.5 ? Math.min(1, (over - 0.5)/5) : 0;
  S.knockVis += (S.knock - S.knockVis)*Math.min(1, dt*6);
  if (over > 3) damage(dt*(over - 3)*2.5, 'Starkes Klopfen hat die Kolben beschädigt. Nimm Zündung, Verdichtung oder Ladedruck zurück.');
  if (p.ps > 26) damage(dt*(p.ps - 26)*10, `Bei ${fmt(p.ps, 1)} m/s Kolbengeschwindigkeit ist ein Pleuel gerissen. Hub kürzer oder Drehzahlgrenze runter.`);
  if (firing && c.lambda > 1.0 && man > 0.8) damage(dt*(c.lambda - 1)*90*man, 'Zu mager unter Last: Ein Kolben ist geschmolzen. Gemisch fetter stellen (λ 0.80–0.90).');
  if (firing && p.bmep > 30) damage(dt*(p.bmep - 30)*3, 'Der Zylinderdruck war zu hoch, die Kopfdichtung ist durchgebrannt.');
  if (d.overlap > 60 && S.rpm < 1400) { S.lopeT += dt; if (S.lopeT > 2) setFlag('lopeIdle'); } else S.lopeT = 0;
  L.tq = firing ? p.tq : tq; L.p = p; L.man = man; L.fuelCut = fuelCut;
}

let lastT = performance.now(), uiT = 0;
function frame(t) {
  let dt = Math.min(0.05, (t - lastT)/1000); lastT = t;
  if (ST.m) {
    const n = Math.ceil(dt/0.004);
    for (let i = 0; i < n; i++) (RACE.phase === 'count' || RACE.phase === 'run') ? raceStep(dt/n) : step(dt/n);
    if (ST.mode === 'race') drawRace();
    drawTach(S.rpm); drawDyno(S.rpm); drawValve(dt); sendAudio();
    uiT += dt;
    if (uiT > 0.08) { uiT = 0; updReads(); }
  }
  requestAnimationFrame(frame);
}
function updReads() {
  const L = S.live, run = S.running && L.p;
  const tq = run ? Math.max(0, L.tq) : 0;
  $('rPS').innerHTML = fmt(tq*S.rpm*2*Math.PI/60/1000*1.35962) + '<em>PS</em>';
  $('rNm').innerHTML = fmt(tq) + '<em>Nm</em>';
  { const b = Math.max(-1, (run ? L.man : 1) - 1)*1.013; $('rBoost').innerHTML = (ST.cfg.turbo ? fmt(b, 2) : '–') + `<em>${ST.cfg.turbo && b < -0.02 ? 'bar Unterdruck' : 'bar'}</em>`; }
  $('rPs').innerHTML = fmt(2*ST.cfg.stroke/1000*S.rpm/60, 1) + '<em>m/s</em>';
  $('rAdv').innerHTML = (run ? fmt(L.p.advUsed, 1) : '–') + '<em>°</em>';
  $("rHealth").innerHTML = fmt(Math.max(0, S.health)) + '<em>%</em>';
  const hb = $('hBar'); hb.style.width = S.health + '%'; hb.style.background = S.health > 60 ? 'var(--ok)' : S.health > 25 ? 'var(--warn)' : 'var(--crit)';
}

// ---------- Ton ----------
const AU = {ctx:null, node:null, dsp:null, port:null, gain:null, bov:0, ok:false};
// iPhone: Ton auch bei Stummschalter (Audio-Sitzung auf «Wiedergabe» stellen)
function unlockIOSAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  if (AU.keep) { AU.keep.play().catch(() => {}); return; }
  try {
    const n = 4000, buf = new ArrayBuffer(44 + n*2), v = new DataView(buf), w = (o, s) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n*2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n*2, true);
    const a = new Audio(URL.createObjectURL(new Blob([buf], {type:'audio/wav'})));
    a.loop = true; a.setAttribute('playsinline', ''); a.play().catch(() => {}); AU.keep = a;
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (!AU.ctx) return;
  if (document.hidden) { AU.ctx.suspend().catch(() => {}); if (AU.keep) AU.keep.pause(); }
  else { AU.ctx.resume().catch(() => {}); if (AU.keep) AU.keep.play().catch(() => {}); }
});
function ensureAudio() {
  unlockIOSAudio();
  if (AU.ctx) { if (AU.ctx.state !== 'running') AU.ctx.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const ctx = AU.ctx = new AC();
  const gain = AU.gain = ctx.createGain(); gain.gain.value = $('snd').checked ? 1 : 0;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.15;
  const conv = ctx.createConvolver(), wet = ctx.createGain(); wet.gain.value = 0.22;
  const len = Math.round(ctx.sampleRate*1.1), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const b = ir.getChannelData(ch); for (let i = 0; i < len; i++) b[i] = (Math.random()*2-1)*Math.pow(1 - i/len, 3.2)*(i < 200 ? i/200 : 1); }
  conv.buffer = ir;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 28;
  const pre = ctx.createGain(); pre.gain.value = 2;
  const connect = src => { src.connect(pre); pre.connect(hp); hp.connect(comp); hp.connect(conv); conv.connect(wet); wet.connect(comp); comp.connect(gain); gain.connect(ctx.destination); AU.node = src; AU.ok = true; pushAudioCfg(); };
  const fallback = () => {
    AU.dsp = new (new Function(DSP_SRC + ';return EngineDSP')())(ctx.sampleRate);
    const sp = ctx.createScriptProcessor(1024, 0, 2);
    sp.onaudioprocess = e => AU.dsp.render(e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1), e.outputBuffer.length);
    connect(sp);
  };
  try {
    const src = DSP_SRC + `\nclass P extends AudioWorkletProcessor{constructor(){super();this.d=new EngineDSP(sampleRate);this.port.onmessage=e=>{if(e.data.cfg)this.d.setCfg(e.data.cfg);if(e.data.p){const b=e.data.p.bov;Object.assign(this.d.p,e.data.p);if(!b)this.d.p.bov=0;}};}process(i,o){const out=o[0];this.d.render(out[0],out[1]||out[0],out[0].length);return true;}}\nregisterProcessor('engine',P);`;
    const url = URL.createObjectURL(new Blob([src], {type:'application/javascript'}));
    ctx.audioWorklet.addModule(url).then(() => { const n = new AudioWorkletNode(ctx, 'engine', {numberOfInputs:0, outputChannelCount:[2]}); AU.port = n.port; connect(n); }).catch(fallback);
  } catch (e) { fallback(); }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  setTimeout(() => { if (ctx.state !== 'running') toast('Kein Ton? Tipp nochmal auf START. Am iPhone: Stummschalter aus.'); }, 1500);
}
function audioCfg() {
  const c = ST.cfg, d = ST.m.d, lay = LAYOUTS[c.layout];
  return {events:lay.ev, uneq:!!lay.uneq, primCm:c.prim, dur:c.dur, lsa:c.lsa, lp:d.muff.lp, mufGain:[0.9, 0.75, 0.5, 0.25][c.muffler], turbo:c.turbo,
    ccScale:Math.sqrt(d.cc/500), intakeLoud:Math.min(1.4, c.tb/90), tailM:2.4,
    knockHz:Math.max(4500, Math.min(9000, 1.84*900/(Math.PI*c.bore/1000))), width:lay.ev.some(e => e[1]) ? 0.2 : 0.5};
}
function pushAudioCfg() { if (!AU.ok || !ST.m) return; const cfg = audioCfg(); if (AU.port) AU.port.postMessage({cfg}); else if (AU.dsp) AU.dsp.setCfg(cfg); }
function sendAudio() {
  if (!AU.ok) return;
  const c = ST.cfg, L = S.live, d = ST.m.d;
  const load = S.running && L.p && !S.cut && !L.fuelCut ? Math.min(1.3, Math.max(0, L.p.imep/14)) : 0;
  const p = {rpm:S.rpm, load, cut:S.cut, fuelCut:!!L.fuelCut, pop:S.rpm > 2200 ? d.muff.pop : 0,
    lope:Math.min(1.2, Math.max(0, d.overlap)/70)*Math.min(1, Math.max(0, 1 - (S.rpm - 900)/2500))*(1 - 0.5*Math.min(1, load)),
    knock:S.knock*0.6, spool:c.turbo ? Math.min(1, Math.max(0, (S.turboPR - 1)/1.4)) : 0, flow:S.running ? S.rpm/c.redline*Math.max(S.thr, 0.05) : 0,
    starter:S.starting > 0, running:S.running, thr:S.running ? Math.max(S.thr, S.idleV) : 0, vol:+$('vol').value, bov:AU.bov};
  AU.bov = 0;
  if (AU.port) AU.port.postMessage({p}); else if (AU.dsp) { const b = p.bov; Object.assign(AU.dsp.p, p); if (!b) AU.dsp.p.bov = 0; }
}
$('snd').addEventListener('change', e => { ensureAudio(); if (AU.gain) AU.gain.gain.value = e.target.checked ? 1 : 0; });

// ---------- Start ----------
readColors();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readColors(); drawDynoBase(); });
new MutationObserver(() => { readColors(); drawDynoBase(); }).observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
renderControls(); recompute(); renderLog(); renderGarage(); renderRef();
if (!LESSONS[ST.les.s] || ST.les.s > ST.unlocked) ST.les = {s:1, i:0};
setMode(ST.mode); enterStep(ST.les.s, Math.min(ST.les.i, lessonOf(ST.les.s).length));
ST.committed = {cfg:Object.assign({}, ST.cfg), m:ST.m};
window.__kwBoot = false;

// ---------- Speichern im Claude-Konto (privat pro Person, über Geräte hinweg) ----------
var CLOUD = {ref:null, timer:null, busy:false, again:false, ready:false};
function bundle() {
  return {v:1, t:Date.now(), cfg:ST.cfg, done:[...ST.done], unlocked:ST.unlocked, steps:[...ST.stepsDone], after:ST.afterMap,
    garage:ST.garage, ref:ST.ref, mode:ST.mode, les:ST.les, runs:ST.runs, nick:ST.nick};
}
function setSaveState(t, ok) { const el = $('saveState'); el.textContent = t; el.classList.toggle('ok', !!ok); }
function cloudDirty() {
  if (!CLOUD || !CLOUD.ready) return;
  clearTimeout(CLOUD.timer); CLOUD.timer = setTimeout(cloudSave, 1200);
}
async function cloudSave() {
  if (!CLOUD.ref) return;
  if (CLOUD.busy) { CLOUD.again = true; return; }
  CLOUD.busy = true;
  try { await CLOUD.ref.set(bundle()); setSaveState('✓ In deinem Konto gespeichert', true); }
  catch (e) { setSaveState('Speichern im Konto fehlgeschlagen, nur auf diesem Gerät gespeichert'); }
  CLOUD.busy = false;
  if (CLOUD.again) { CLOUD.again = false; cloudSave(); }
}
function applyBundle(b) {
  ST.cfg = clampCfg(b.cfg || ST.cfg, DEFAULT_CFG);
  ST.done = new Set(b.done || []); ST.unlocked = Math.min(6, Math.max(1, b.unlocked || 1));
  ST.stepsDone = new Set(b.steps || []); ST.afterMap = b.after || {};
  ST.garage = Array.isArray(b.garage) ? b.garage : []; ST.ref = b.ref || null;
  ST.runs = Array.isArray(b.runs) ? b.runs : []; ST.nick = b.nick || ''; try { localStorage.setItem('kw_runs', JSON.stringify(ST.runs)); localStorage.setItem('kw_nick', JSON.stringify(ST.nick)); } catch (e) {} if (typeof renderRanking === 'function') renderRanking();
  try { for (const [k, v] of Object.entries({cfg:ST.cfg, done:[...ST.done], unlocked:ST.unlocked, steps:[...ST.stepsDone], after:ST.afterMap, garage:ST.garage, ref:ST.ref})) localStorage.setItem('kw_' + k, JSON.stringify(v)); } catch (e) {}
  ST.log = []; ST.ghost = null;
  renderControls(); recompute(); CONTROLS.forEach(c => syncInputs(c.k)); renderLog(); renderGarage(); renderRef(); renderTaskCard();
  ST.committed = {cfg:Object.assign({}, ST.cfg), m:ST.m};
  const L = b.les && LESSONS[b.les.s] && b.les.s <= ST.unlocked ? b.les : {s:1, i:0};
  setMode(['learn', 'shop', 'garage', 'f1', 'race'].includes(b.mode) ? b.mode : ST.mode); enterStep(L.s, Math.min(L.i, lessonOf(L.s).length));
}
(async () => {
  if (!window.claude || !window.claude.use) return;
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (!db || !user) return;
    const id = await user.id(); if (!id) return;
    CLOUD.ref = db.doc('data/users/' + id + '/kolbenwerk');
    const snap = await CLOUD.ref.get();
    const localT = Number(store.get('t', 0)) || 0;
    if (snap.exists) {
      const b = snap.data();
      if (b && (Number(b.t) || 0) > localT) { window.__kwBoot = true; applyBundle(b); window.__kwBoot = false; try { localStorage.setItem('kw_t', String(b.t)); } catch (e) {} }
    }
    CLOUD.ready = true;
    setSaveState('✓ In deinem Konto gespeichert', true);
    if (!snap.exists || (Number(snap.data().t) || 0) < localT) cloudSave();
  } catch (e) { setSaveState('Speichert nur auf diesem Gerät'); }
})();
if (document.fonts) document.fonts.ready.then(() => drawDynoBase());
requestAnimationFrame(frame);
