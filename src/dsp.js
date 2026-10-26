// Klang-Modell: Auslass-Druckpulse pro Zylinder -> Krümmerrohre (Wellenleiter) -> Sammler -> Dämpfer -> offenes Endrohr
class EngineDSP {
  constructor(sr) {
    this.sr = sr;
    this.p = {rpm:0, load:0, cut:false, fuelCut:false, pop:0, lope:0, knock:0, spool:0, flow:0, thr:0, starter:false, running:false, vol:0.8, bov:0};
    this.cfg = {events:[[0,0],[180,0],[360,0],[540,0]], primCm:60, uneq:false, dur:250, lsa:112, lp:900, mufGain:0.8, turbo:false, knockHz:6000, ccScale:1, intakeLoud:0.5, tailM:2.4, width:0.5};
    this.rpmS = 0; this.loadS = 0; this.thrS = 0; this.phase = 0; this.seed = 22695477;
    this.banks = [0, 1].map(() => ({dn:new Float32Array(4096), up:new Float32Array(4096), lp1:0, lp2:0, tlp:0, olp:0, dc1:0, dc2:0, out:0, rad:0}));
    this.bw = 0;
    this.blockE = 0; this.b1 = [0,0,0,0]; this.b2 = [0,0,0,0]; this.click = 0; this.clickLp = 0;
    this.inAcc = 0; this.inq = [0,0,0,0]; this.inLp = 0;
    this.ping = 0; this.pingPh = 0; this.thud = 0; this.thudLp = [0,0]; this.nzLp = 0; this.popLp = [0,0]; this.bassLp = [0,0]; this.whPh = 0; this.stPh = 0; this.bovE = 0; this.bovLp = [0,0]; this.hissLp = 0;
    this.cyl = [];
    this.setCfg({});
  }
  rnd() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed/4294967296; }
  bpCoef(f, q) { const w = 2*Math.PI*f/this.sr, a = Math.sin(w)/(2*q), a0 = 1+a; return [a/a0, -2*Math.cos(w)/a0, (1-a)/a0]; }
  setCfg(c) {
    Object.assign(this.cfg, c);
    const C = this.cfg, sr = this.sr, cs = 560; // Schallgeschwindigkeit im heissen Abgas (m/s)
    const old = this.cyl;
    this.cyl = C.events.map((e, i) => {
      const o = old[i] || {dn:new Float32Array(512), up:new Float32Array(512), w:0, amp:0, prevR:719, popE:0, ret:0};
      o.a = e[0]; o.b = e[1];
      let len = C.primCm/100*(1 + 0.035*Math.sin(i*2.3));
      if (C.uneq && e[1] === 1) len *= 1.55;
      o.D = Math.min(500, len/cs*sr);
      return o;
    });
    this.gN = Math.pow(C.events.length/4, 0.75)*(C.turbo ? 1.6 : 1);
    this.nb = [0, 0]; for (const k of this.cyl) this.nb[k.b]++;
    this.Dt = Math.min(4000, C.tailM/cs*sr);
    this.evo = (360 - C.lsa) - C.dur/2; this.ivo = (360 + C.lsa) - C.dur/2;
    this.lpK = 1 - Math.exp(-2*Math.PI*(C.turbo ? C.lp*0.55 : C.lp)/sr);
    this.oK = 1 - Math.exp(-2*Math.PI*140/sr); this.bK = 1 - Math.exp(-2*Math.PI*170/sr);
    this.tK = 1 - Math.exp(-2*Math.PI*1300/sr);
    this.bc1 = this.bpCoef(380, 2.5); this.bc2 = this.bpCoef(820, 3);
    const pf = Math.max(120, Math.min(420, 260*Math.sqrt(4/Math.max(1, C.events.length))*(C.ccScale > 1.2 ? 0.8 : 1)));
    this.ic = this.bpCoef(pf, 1.6);
    this.dPop = Math.exp(-1/(sr*0.009)); this.dBlock = Math.exp(-1/(sr*0.0025)); this.dClick = Math.exp(-1/(sr*0.0006));
  }
  rd(buf, w, D) { const f = w - D, i = Math.floor(f), fr = f - i, m = buf.length - 1; return buf[i & m]*(1-fr) + buf[(i+1) & m]*fr; }
  fire(k) {
    const p = this.p, r = () => this.rnd();
    let a;
    if (!p.running) a = p.starter ? 0.12 : 0;
    else if (p.fuelCut) { a = 0.06; if (r() < p.pop) k.popE += 0.8 + 0.6*r(); }
    else if (p.cut && r() < 0.85) { a = 0.06; if (r() < 0.1) k.popE += 0.6 + 0.4*r(); }
    else {
      a = 0.4 + 0.6*this.loadS;
      a *= 1 + 0.07*(r() + r() - 1) + p.lope*(r() - 0.5)*1.5;
      if (p.lope > 0.3 && r() < p.lope*0.07) a *= 0.2;
      if (p.knock > 0 && r() < p.knock) { this.ping = Math.max(this.ping, 0.5 + 0.5*r()); this.thud = Math.max(this.thud, 0.8 + 0.4*r()); }
      this.blockE += a;
    }
    k.amp = a*this.cfg.ccScale;
  }
  render(L, R, n) {
    const p = this.p, C = this.cfg, sr = this.sr, cyl = this.cyl, B = this.banks, nb = this.nb;
    const exhDur = C.dur, wbd = Math.min(90, 0.3*C.dur), evo = this.evo, ivo = this.ivo, intDur = C.dur;
    const mask = 511, tmask = 4095, Dt = this.Dt, lpK = this.lpK, oK = this.oK, tK = this.tK;
    for (let s = 0; s < n; s++) {
      const tgt = p.starter && !p.running ? 230 : p.rpm;
      this.rpmS += (tgt - this.rpmS)*0.0025;
      this.loadS += (p.load - this.loadS)*0.004;
      this.thrS += (p.thr - this.thrS)*0.003;
      let ph = this.phase + this.rpmS*6/sr; if (ph >= 720) ph -= 720; this.phase = ph;
      const nz = this.rnd()*2 - 1;
      this.nzLp += (nz - this.nzLp)*0.18;
      this.popLp[0] += (nz - this.popLp[0])*0.09; this.popLp[1] += (this.popLp[0] - this.popLp[1])*0.09;
      const pn = this.popLp[1]*3.2;
      const sum = [0, 0];
      let inSrc = 0;
      this.bw = (this.bw + 1) & tmask;
      for (let i = 0; i < cyl.length; i++) {
        const k = cyl[i];
        let r = ph - k.a; if (r < 0) r += 720;
        const pr = k.prevR;
        if (r < pr && this.rpmS > 15) this.fire(k);
        k.prevR = r;
        const evc = evo + exhDur; if (pr < evc && r >= evc) this.click += 0.15;
        // Auslass-Quelle (Vorauslass-Stoss + Ausschieben)
        let src = 0, open = false;
        const re = r - evo;
        if (re >= 0 && re < exhDur) {
          open = true;
          const x = re/wbd;
          const bd = x < 1 ? Math.sin(Math.PI*Math.pow(x, 0.55)) : 0;
          src = k.amp*(bd*bd*(1 + 0.6*this.nzLp) + 0.25*Math.sin(Math.PI*re/exhDur));
        }
        if (k.popE > 0.001) { src += k.popE*(pn*1.4 + 0.9); k.popE *= this.dPop; }
        // Ansaug-Quelle
        const ri = r - ivo < 0 ? r - ivo + 720 : r - ivo;
        if (ri < intDur) { const si = Math.sin(Math.PI*ri/intDur); inSrc -= si*si*(0.15 + 0.85*this.thrS); }
        // Krümmerrohr
        k.w = (k.w + 1) & mask;
        const ret = this.rd(k.up, k.w, k.D);
        k.ret += (ret - k.ret)*0.55;
        k.dn[k.w] = src + (open ? 0.3 : 0.88)*k.ret;
        k.arr = this.rd(k.dn, k.w, k.D);
        sum[k.b] += k.arr;
      }
      // Sammler pro Bank
      const out = [0, 0];
      for (let b = 0; b < 2; b++) {
        const N = nb[b]; if (!N) continue;
        const bk = B[b];
        const kc = N*0.7, cArr = this.rd(bk.up, this.bw, Dt)*(C.turbo ? 0.45 : 1);
        const Pj = 2*(sum[b] + kc*cArr)/(N + kc);
        for (const k of cyl) if (k.b === b) k.up[k.w] = (Pj - k.arr)*0.96;
        let tin = Pj - cArr;
        if (C.turbo) { bk.tlp += (tin - bk.tlp)*tK; tin = bk.tlp*0.65; }
        bk.dn[this.bw] = tin*0.97;
        // Endrohr mit Schalldämpfer
        const inc = this.rd(bk.dn, this.bw, Dt);
        bk.lp1 += (inc - bk.lp1)*lpK; bk.lp2 += (bk.lp1 - bk.lp2)*lpK;
        const m = bk.lp2*C.mufGain + inc*(1 - C.mufGain)*0.35;
        bk.olp += (m - bk.olp)*oK;
        const refl = -0.7*bk.olp;
        bk.up[this.bw] = refl;
        bk.bl = (bk.bl || 0) + (m - (bk.bl || 0))*this.bK; bk.bl2 = (bk.bl2 || 0) + (bk.bl - (bk.bl2 || 0))*this.bK;
        const rad = m + refl + bk.bl2*0.55;
        const y = rad - bk.dc1 + 0.996*bk.dc2; bk.dc1 = rad; bk.dc2 = y;
        out[b] = y;
      }
      if (!nb[1]) out[1] = out[0];
      // Ansaugen (Sammelbehälter-Resonanz)
      const ic = this.ic, iq = this.inq;
      const iy = ic[0]*inSrc - ic[0]*iq[1] - ic[1]*iq[2] - ic[2]*iq[3];
      iq[1] = iq[0]; iq[0] = inSrc; iq[3] = iq[2]; iq[2] = iy;
      let extra = iy*C.intakeLoud*(0.25 + 0.9*p.flow)/Math.sqrt(cyl.length);
      // Motorblock: Verbrennungsgeräusch + Ventiltrieb
      const be = this.blockE*nz; this.blockE *= this.dBlock;
      const q1 = this.b1, c1 = this.bc1; const y1 = c1[0]*be - c1[0]*q1[1] - c1[1]*q1[2] - c1[2]*q1[3]; q1[1] = q1[0]; q1[0] = be; q1[3] = q1[2]; q1[2] = y1;
      const q2 = this.b2, c2 = this.bc2; const y2 = c2[0]*be - c2[0]*q2[1] - c2[1]*q2[2] - c2[2]*q2[3]; q2[1] = q2[0]; q2[0] = be; q2[3] = q2[2]; q2[2] = y2;
      extra += (y1*0.03 + y2*0.02)/Math.sqrt(cyl.length);
      this.clickLp += (nz - this.clickLp)*0.5; extra += (nz - this.clickLp)*this.click*0.005; this.click *= this.dClick;
      // Klopfen
      if (this.ping > 0.001) { extra += Math.sin(this.pingPh)*this.ping*0.035; this.pingPh += 2*Math.PI*C.knockHz*0.45/sr; if (this.pingPh > 6.2832) this.pingPh -= 6.2832; this.ping *= 0.9975; }
      if (this.thud > 0.001) { this.thudLp[0] += (nz - this.thudLp[0])*0.03; this.thudLp[1] += (this.thudLp[0] - this.thudLp[1])*0.03; extra += (this.thudLp[1]*9 + Math.sin(this.pingPh*0.11)*0.6)*this.thud*0.22; this.thud *= 0.9988; }
      // Turbo
      if (C.turbo) {
        const sp = p.spool;
        extra += Math.sin(this.whPh)*0.012*sp*sp; this.whPh += 2*Math.PI*(1500 + 9000*sp)/sr; if (this.whPh > 6.2832) this.whPh -= 6.2832;
        this.hissLp += (nz - this.hissLp)*0.3; extra += (nz - this.hissLp)*0.012*sp*p.flow;
        if (p.bov > 0) { this.bovE = Math.max(this.bovE, p.bov); p.bov = 0; }
        if (this.bovE > 0.001) {
          this.bovLp[0] += (nz - this.bovLp[0])*0.35; this.bovLp[1] += (this.bovLp[0] - this.bovLp[1])*0.07;
          extra += (this.bovLp[0] - this.bovLp[1])*this.bovE*0.7; this.bovE *= 0.99993;
        }
      }
      if (p.starter && !p.running) { extra += Math.sin(this.stPh)*0.035 + Math.sin(this.stPh*9.7)*0.012; this.stPh += 2*Math.PI*85/sr; if (this.stPh > 628.3) this.stPh -= 628.3; }
      const w = C.width, g = p.vol*2.2*this.gN;
      const l = out[0]*(1-w) + out[1]*w + extra, rr = out[1]*(1-w) + out[0]*w + extra;
      L[s] = Math.tanh(l*g)*0.92;
      R[s] = Math.tanh(rr*g)*0.92;
    }
  }
}
