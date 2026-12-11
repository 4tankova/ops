(function(){
'use strict';
/* РІНО: Операція — ландшафт «як на Донбасі»:
   поля-прямокутники з лісосмугами, польові дороги, балки з байрачним лісом, терикони, ставки;
   сліди війни: поля вирв, посічені лісосмуги, згорілі поля й техніка, протидронові сітки над дорогами;
   наші FPV-екіпажі на старті; ворожі FPV-перехоплювачі. */
const THREE = window.THREE, V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
function hash2(x, y, s){ let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function rng(seed){ let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function segT(px, pz, ax, az, bx, bz){
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const t = l ? clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1) : 0;
  const x = ax + dx * t - px, z = az + dz * t - pz; return Math.sqrt(x * x + z * z);
}
const col = h => new THREE.Color().setHex(h);
function canvasTex(size, draw){ const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
let TX = null;
function tex(){
  if (TX) return TX;
  const R = rng(77);
  TX = {
    /* колія польової дороги: дві темні колії на прозорому */
    track: canvasTex(128, (g, s) => {
      g.clearRect(0, 0, s, s);
      const band = (x0, w, a) => { const gr = g.createLinearGradient(x0, 0, x0 + w, 0); gr.addColorStop(0, 'rgba(70,55,40,0)'); gr.addColorStop(0.5, `rgba(70,55,40,${a})`); gr.addColorStop(1, 'rgba(70,55,40,0)'); g.fillStyle = gr; g.fillRect(x0, 0, w, s); };
      band(0, s, 0.35); band(s * 0.12, s * 0.26, 0.85); band(s * 0.62, s * 0.26, 0.85);
      for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(40,30,20,${R() * 0.25})`; g.fillRect(R() * s, R() * s, 1 + R() * 3, 1 + R() * 3); }
    }),
    /* протидронова сітка */
    net: canvasTex(128, (g, s) => {
      g.fillStyle = 'rgba(34,36,30,0.28)'; g.fillRect(0, 0, s, s); g.strokeStyle = 'rgba(26,28,24,1)'; g.lineWidth = 2.5;
      for (let i = -s; i <= 2 * s; i += 10) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i - s * 0.25, s); g.stroke(); g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s * 0.25, s); g.stroke(); }
    }),
    /* маскувальна сітка */
    camo: canvasTex(128, (g, s) => {
      g.clearRect(0, 0, s, s);
      for (let i = 0; i < 160; i++) { const c = ['rgba(70,82,48,.95)', 'rgba(96,92,60,.95)', 'rgba(48,56,36,.95)'][i % 3]; g.fillStyle = c; g.beginPath(); g.ellipse(R() * s, R() * s, 4 + R() * 9, 3 + R() * 6, R() * 3, 0, 7); g.fill(); }
    })
  };
  return TX;
}

class Donbas {
  constructor(W){
    this.W = W; const m = W.m, seed = m.seed, r = rng(seed * 131 + 17);
    this.r = r;
    /* сітка полів: основні лісосмуги (u) часто, поперечні (v) рідше */
    this.ang = (m.fieldAng != null ? m.fieldAng : r() * Math.PI);
    this.ca = Math.cos(this.ang); this.sa = Math.sin(this.ang);
    this.cu = []; for (let u = -760 + r() * 120; u < 760; u += 150 + r() * 120) this.cu.push(u);
    this.cv = []; for (let v = -760 + r() * 200; v < 760; v += 280 + r() * 260) this.cv.push(v);
    const flats = W.flat;
    const farFrom = (x, z, R) => flats.every(f => Math.hypot(x - f.x, z - f.z) > f.r + R) && W.roadDist(x, z) > R && (!W.rivers.length || W.bank(x, z) > R) && (!W.rails.length || W.polyDist(W.rails, x, z) > R);
    /* балки — звивисті яри з байрачним лісом */
    this.balkas = [];
    const nb = m.balkas != null ? m.balkas : 1 + (r() < 0.6 ? 1 : 0);
    for (let b = 0; b < nb; b++) {
      let a = r() * Math.PI * 2, x = Math.cos(a) * 620, z = Math.sin(a) * 620, h = a + Math.PI + (r() - 0.5) * 0.9;
      const pts = [[x, z]], n = 22 + (r() * 14 | 0);
      for (let i = 0; i < n; i++) { h += (r() - 0.5) * 0.6; x += Math.cos(h) * 26; z += Math.sin(h) * 26; pts.push([x, z]); if (Math.abs(x) > 700 || Math.abs(z) > 700) break; }
      const w = 26 + r() * 18, d = 6 + r() * 5;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; pts.forEach(([px, pz]) => { x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz); });
      this.balkas.push({ p: pts, w, d, bb: [x0 - w, x1 + w, z0 - w, z1 + w] });
    }
    /* терикони */
    this.heaps = [];
    const nh = m.heaps != null ? m.heaps : (r() < 0.65 ? 1 : 0) + (r() < 0.25 ? 1 : 0);
    for (let i = 0, tries = 0; i < nh && tries < 60; tries++) {
      const x = (r() - 0.5) * 1000, z = (r() - 0.5) * 1000, R = 60 + r() * 35;
      if (!farFrom(x, z, R + 25) || Math.hypot(x - m.start.x, z - m.start.z) < R + 80) continue;
      if ((m.targets || []).some(t => Math.hypot(t.x - x, t.z - z) < R + 30)) continue;
      if (this.heaps.some(h => Math.hypot(h.x - x, h.z - z) < h.R + R + 40)) continue;
      this.heaps.push({ x, z, R, H: 30 + r() * 24, ph: r() * 6, burn: r() < 0.5 }); i++;
    }
    /* ставки */
    this.ponds = [];
    const np = m.ponds != null ? m.ponds : 1 + (r() < 0.5 ? 1 : 0);
    const cands = []; for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 1000, z = (r() - 0.5) * 1000; cands.push([x, z, W.lowH(x, z)]); }
    cands.sort((a, b) => a[2] - b[2]);
    for (const [x, z] of cands) {
      if (this.ponds.length >= np) break;
      const a = 22 + r() * 22, b = a * (0.55 + r() * 0.35);
      if (!farFrom(x, z, a + 25) || this.heaps.some(h => Math.hypot(h.x - x, h.z - z) < h.R + a + 20) || Math.hypot(x - m.start.x, z - m.start.z) < a + 40) continue;
      if ((m.targets || []).some(t => Math.hypot(t.x - x, t.z - z) < a + 25)) continue;
      this.ponds.push({ x, z, a, b, rot: r() * Math.PI, wy: W.lowH(x, z) - 1.0 });
    }
    /* поля вирв (сліди обстрілів біля лісосмуг і позицій) */
    const war = m.war != null ? m.war : 1;
    const nc = Math.round((m.n && m.n < 3 ? 3 : 7) * war);
    for (let c = 0; c < nc; c++) {
      const ui = this.cu[(r() * this.cu.length) | 0] || 0, v = (r() - 0.5) * 900, cx = ui * this.ca - v * this.sa, cz = ui * this.sa + v * this.ca;
      if (Math.hypot(cx - m.start.x, cz - m.start.z) < 70) continue;
      const k = 10 + (r() * 16 | 0);
      for (let i = 0; i < k; i++) { const a = r() * 6.28, d = Math.pow(r(), 0.7) * 55; W.craters.push({ x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d, rad: 1.8 + r() * 3.6 }); }
    }
    this.war = war;
    /* маскувальні навіси над технікою: під них треба залітати збоку (лише для FPV-місій) */
    this.canopies = [];
    const COVER = ['gun', 'msta', 'mlrs', 'tank', 'sam', 'bmp', 'truck', 'btr'];
    const DF = W.m.diff != null ? W.m.diff : 1, CAN_P = [0.25, 0.4, 0.6][DF], CAN_MAX = [2, 3, 4][DF];
    if (m.drone === 'fpv' && m.mode === 'kamikaze' && ((m.n || 0) >= (DF >= 2 ? 3 : 4) || m.canopyAll) && m.canopy !== 0) {
      const el = (m.targets || []).filter(t => COVER.includes(t.t) && !t.route && !(m.convoy && m.convoy.path && t.conv));
      el.forEach((t, i) => {
        const must = (t.t === 'gun' && (m.n || 0) >= 6) || m.canopyAll || t.cover;
        if (!must && r() > CAN_P) return;
        if (this.canopies.length >= (m.canopyAll ? 5 : CAN_MAX)) return;
        const big = ['msta', 'mlrs', 'sam', 'tank'].includes(t.t);
        const sx = W.m.start ? W.m.start.x : 0, sz = W.m.start ? W.m.start.z : 0, toS = t.open != null ? t.open : Math.atan2(sz - t.z, sx - t.x);
        this.canopies.push({ x: t.x, z: t.z, ry: (t.rot || 0), hw: big ? 7 : 5.5, hd: big ? 5 : 4.5, h: big ? 4.4 : 3.6, openA: toS + (r() - 0.5) * 1.2 });
      });
    }
    /* «сітки» над дорогами (не на дорозі колони) */
    this.nets = [];
    const conv = m.convoy && m.convoy.path;
    (m.netList || []).forEach(([A, B]) => this.nets.push({ a: A, b: B, hw: 4.2, h: 4.6 }));
    const nn = m.netList ? 0 : m.nets != null ? m.nets : (m.n && m.n < 3 ? 0 : 2);
    const roads = (W.roads || []).filter(p => p !== conv && p.length > 1 && !(W.cityPlans || []).some(P => P.streets && P.streets.includes(p)));
    for (let i = 0, tries = 0; i < nn && roads.length && tries < 30; tries++) {
      const p = roads[(r() * roads.length) | 0], k = (r() * (p.length - 1)) | 0, [ax, az] = p[k], [bx, bz] = p[k + 1], L = Math.hypot(bx - ax, bz - az);
      if (L < 70) continue;
      const len = Math.min(L - 20, 70 + r() * 70), t0 = (r() * (L - len - 10) + 5) / L, t1 = t0 + len / L;
      const A = [lerp(ax, bx, t0), lerp(az, bz, t0)], B = [lerp(ax, bx, t1), lerp(az, bz, t1)];
      if (Math.min(Math.hypot(A[0] - m.start.x, A[1] - m.start.z), Math.hypot(B[0] - m.start.x, B[1] - m.start.z)) < 60) continue;
      if ((m.targets || []).some(t => segT(t.x, t.z, A[0], A[1], B[0], B[1]) < 18)) continue;
      this.nets.push({ a: A, b: B, hw: 4.2, h: 4.6 }); i++;
    }
  }
  /* координати в системі полів */
  uv(x, z){ return [x * this.ca + z * this.sa, -x * this.sa + z * this.ca]; }
  nearCut(list, u){ let best = 1e9, idx = -1; for (let i = 0; i < list.length; i++) { const d = u - list[i]; if (Math.abs(d) < Math.abs(best)) { best = d; idx = i; } } return [best, idx]; }
  cell(x, z){
    const [u, v] = this.uv(x, z);
    let iu = 0; while (iu < this.cu.length && this.cu[iu] < u) iu++;
    let iv = 0; while (iv < this.cv.length && this.cv[iv] < v) iv++;
    const [du] = this.nearCut(this.cu, u), [dv] = this.nearCut(this.cv, v);
    return { u, v, iu, iv, du, dv };
  }
  /* чи є відрізок поперечної лісосмуги між двома основними (не всі є) */
  vLine(iu, iv){ return hash2(iu, iv, this.W.seed + 71) < 0.62; }
  fieldType(iu, iv){
    const h = hash2(iu, iv, this.W.seed + 41);
    if (h < 0.08 * this.war) return 5;            // згоріле
    return [0, 0, 1, 1, 2, 2, 3, 4][(hash2(iu, iv, this.W.seed + 43) * 8) | 0]; // рілля, стерня, озимина, соняшник, пар
  }
  /* рельєф */
  carve(x, z, h){
    for (const b of this.balkas) {
      if (x < b.bb[0] || x > b.bb[1] || z < b.bb[2] || z > b.bb[3]) continue;
      let d = 1e9; const P = b.p; for (let i = 0; i < P.length - 1; i++) d = Math.min(d, segT(x, z, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]));
      if (d < b.w) { const k = 1 - d / b.w; h -= b.d * (k * k * (3 - 2 * k)); }
    }
    for (const t of this.heaps) {
      const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz);
      if (d < t.R) {
        const k = 1 - d / t.R, a = Math.atan2(dz, dx);
        const groove = 1 - 0.1 * Math.pow(Math.abs(Math.sin(a * 7 + t.ph + Math.sin(a * 3) * 0.6)), 3) * smooth(0, 0.5, k) * smooth(1, 0.7, k);
        const prof = k < 0.22 ? k / 0.22 * 0.16 : 0.16 + (Math.min(k, 0.9) - 0.22) / 0.68 * 0.84;
        h += t.H * prof * groove;
      }
    }
    for (const p of this.ponds) {
      const dx = x - p.x, dz = z - p.z, c = Math.cos(p.rot), s = Math.sin(p.rot), lx = dx * c - dz * s, lz = dx * s + dz * c;
      const e = Math.sqrt((lx / p.a) ** 2 + (lz / p.b) ** 2);
      if (e < 1.6) { h = lerp(h, p.wy + 0.9, smooth(1.6, 1.05, e)); if (e < 1.05) h = p.wy - 2.4 * smooth(1.05, 0.4, e) + 0.9 * smooth(0.8, 1.05, e); }
    }
    return h;
  }
  inPond(x, z, pad){ for (const p of this.ponds) { const dx = x - p.x, dz = z - p.z, c = Math.cos(p.rot), s = Math.sin(p.rot), lx = dx * c - dz * s, lz = dx * s + dz * c; if ((lx / (p.a + pad)) ** 2 + (lz / (p.b + pad)) ** 2 < 1) return true; } return false; }
  onHeap(x, z, f){ for (const t of this.heaps) if (Math.hypot(x - t.x, z - t.z) < t.R * f) return t; return null; }
  balkaDist(x, z){ let best = 1e9; for (const b of this.balkas) { if (x < b.bb[0] || x > b.bb[1] || z < b.bb[2] || z > b.bb[3]) continue; const P = b.p; for (let i = 0; i < P.length - 1; i++) best = Math.min(best, segT(x, z, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]) / b.w); } return best; }
  /* колір землі */
  paint(x, z, tmp, E){
    const g = E.g, snow = !!E.snow, W = this.W;
    const C = this.C || (this.C = {
      plow: snow ? col(g.a).lerp(col(g.dirt), 0.3) : col(g.dirt).multiplyScalar(0.78),
      stub: col(g.f1), green: snow ? col(g.b) : col(g.a).lerp(col(0x5f8a2e), E.night ? 0 : 0.35),
      sun: snow ? col(g.b).lerp(col(g.dirt), 0.2) : col(g.f2).multiplyScalar(0.62).lerp(col(g.dirt), 0.3),
      fallow: col(g.b).lerp(col(g.f1), 0.3), burnt: col(g.crater).multiplyScalar(snow ? 1.4 : 0.85),
      litter: snow ? col(g.b).lerp(col(g.dirt), 0.15) : col(g.a).lerp(col(g.dirt), 0.45).multiplyScalar(0.85),
      slag: col(snow ? 0x8d8a86 : 0x3b3936), slagR: col(snow ? 0x9b8a80 : 0x6a4a3a), mud: col(g.dirt).multiplyScalar(0.9)
    });
    const c = this.cell(x, z);
    if (Math.abs(c.du) < 9 || (Math.abs(c.dv) < 7 && this.vLine(c.iu, c.iv))) {
      tmp.lerp(C.litter, 0.75);
    } else {
      const ty = this.fieldType(c.iu, c.iv), base = [C.plow, C.stub, C.green, C.sun, C.fallow, C.burnt][ty];
      const edge = smooth(9, 20, Math.min(Math.abs(c.du), Math.abs(c.dv) + (this.vLine(c.iu, c.iv) ? 0 : 30)));
      tmp.lerp(base, 0.85 * edge + 0.1);
      const stripe = Math.sin(c.u * 0.29 + hash2(c.iu, c.iv, 5) * 6) * (ty === 0 ? 0.05 : 0.025);
      tmp.offsetHSL(0, 0, stripe * (snow ? (ty === 0 ? 2.2 : 0.4) : 1));
      if (ty === 5) tmp.lerp(C.burnt, 0.35 * (0.5 + Math.sin(c.v * 0.05) * 0.5));
    }
    const bd = this.balkaDist(x, z); if (bd < 1) tmp.lerp(snow ? col(g.b) : col(g.a).multiplyScalar(0.8), smooth(1, 0.3, bd) * 0.6);
    for (const t of this.heaps) { const d = Math.hypot(x - t.x, z - t.z); if (d < t.R * 1.08) { const k = smooth(t.R * 1.08, t.R * 0.85, d); tmp.lerp(C.slag, k * 0.95); if (t.burn) tmp.lerp(C.slagR, k * 0.35 * (0.5 + 0.5 * Math.sin(Math.atan2(z - t.z, x - t.x) * 5 + t.ph))); } }
    for (const p of this.ponds) { const dx = x - p.x, dz = z - p.z, cc = Math.cos(p.rot), s = Math.sin(p.rot), lx = dx * cc - dz * s, lz = dx * s + dz * cc, e = Math.sqrt((lx / p.a) ** 2 + (lz / p.b) ** 2); if (e < 1.35) tmp.lerp(snow ? col(0xe9eef2) : C.mud, smooth(1.35, 1.0, e) * 0.7); }
  }
  /* дерева лісосмуг: повертає [x, z, kind] (kind 0 — живе, 1 — посічене) */
  lineTrees(limit, okFn){
    const W = this.W, out = [], seed = W.seed, low = W.m.quality !== 'high';
    const rows = low ? [0] : [-2.6, 0, 2.6];
    const push = (u, v, ia, ib, k) => {
      const segId = Math.floor(v / 30), h = hash2(ia, segId, seed + 7 + ib);
      if (h < 0.1) return;                                    // розрив у смузі
      const dead = hash2(ia, segId, seed + 9 + ib) < 0.22 * this.war;
      for (const o of rows) {
        const jx = u + o + (hash2(ia * 31 + k, v * 7, seed) - 0.5) * 1.6, jv = v + (hash2(v * 3, ia + k, seed + 2) - 0.5) * 2.2;
        const x = jx * this.ca - jv * this.sa, z = jx * this.sa + jv * this.ca;
        if (Math.abs(x) > 600 || Math.abs(z) > 600) continue;
        if (!okFn(x, z)) continue;
        if (dead && hash2(x * 5, z * 5, seed) < 0.7) out.push([x, z, 1]); else if (!dead || hash2(x, z, seed + 3) < 0.4) out.push([x, z, 0]);
      }
    };
    const step = low ? 5.5 : 4.4;
    for (let i = 0; i < this.cu.length && out.length < limit; i++) for (let v = -760; v < 760 && out.length < limit; v += step) push(this.cu[i], v, i, 0, 0);
    /* поперечні — одним-двома рядами, лише між основними, де є */
    for (let j = 0; j < this.cv.length && out.length < limit; j++) for (let u = -760; u < 760 && out.length < limit; u += step + 1) {
      let iu = 0; while (iu < this.cu.length && this.cu[iu] < u) iu++;
      if (!this.vLine(iu, j)) continue;
      const v = this.cv[j], segId = Math.floor(u / 30);
      if (hash2(j, segId, seed + 13) < 0.12) continue;
      for (const o of (low ? [0] : [-1.6, 1.6])) {
        const jv = v + o + (hash2(u * 3, j, seed + 5) - 0.5) * 1.4, ju = u + (hash2(j, u * 7, seed + 6) - 0.5) * 2;
        const x = ju * this.ca - jv * this.sa, z = ju * this.sa + jv * this.ca;
        if (Math.abs(x) > 600 || Math.abs(z) > 600 || !okFn(x, z)) continue;
        out.push([x, z, hash2(j, segId, seed + 19) < 0.18 * this.war ? 1 : 0]);
      }
    }
    return out;
  }
  /* декор: польові дороги, ставки, сітки, наші позиції, техніка в полях */
  decor(){
    const W = this.W, m = W.m, E = W.env, T = tex(), grp = W.group, r = this.r;
    const ribbon = (pts, w, mat, lift) => {
      const pos = [], uv = [], idx = []; let acc = 0;
      for (let i = 0; i < pts.length; i++) {
        const [x, z] = pts[i], [px, pz] = pts[Math.max(0, i - 1)], [nx, nz] = pts[Math.min(pts.length - 1, i + 1)];
        let dx = nx - px, dz = nz - pz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        if (i) acc += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
        for (const s of [-1, 1]) { const xx = x - dz * w / 2 * s, zz = z + dx * w / 2 * s; pos.push(xx, W.height(xx, zz) + lift, zz); }
        uv.push(0, acc / w / 2.5, 1, acc / w / 2.5);
        if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.renderOrder = 1; grp.add(mesh); return mesh;
    };
    /* польові дороги вздовж лісосмуг */
    const trackMat = new THREE.MeshLambertMaterial({ map: T.track, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, color: E.snow ? 0xcfc6bc : E.night ? 0x6a6050 : 0xffffff, opacity: E.snow ? 0.8 : 0.95 });
    this.cu.forEach((u, i) => {
      if (hash2(i, 3, W.seed + 51) < 0.35) return;
      const side = hash2(i, 4, W.seed) < 0.5 ? -1 : 1, uu = u + side * 8.5;
      let run = [];
      const flush = () => { if (run.length > 4) ribbon(run, 3.4, trackMat, 0.07); run = []; };
      for (let v = -620; v <= 620; v += 4) {
        const x = uu * this.ca - v * this.sa, z = uu * this.sa + v * this.ca;
        const bad = Math.abs(x) > 640 || Math.abs(z) > 640 || this.inPond(x, z, 6) || this.onHeap(x, z, 1.05) || W.flat.some(f => Math.hypot(x - f.x, z - f.z) < f.r * 0.9) || (W.rivers.length && W.bank(x, z) < 3) || W.boxes.some(b => x > b.x0 - 2 && x < b.x1 + 2 && z > b.z0 - 2 && z < b.z1 + 2);
        if (bad) flush(); else run.push([x, z]);
      }
      flush();
    });
    /* ставки */
    for (const p of this.ponds) {
      const g = new THREE.CircleGeometry(1, 40); g.rotateX(-Math.PI / 2); g.scale(p.a * 1.06, 1, p.b * 1.06); g.rotateY(-p.rot);
      const tx = window.Look.tex.water.clone(); tx.needsUpdate = true; tx.repeat.set(3, 3);
      const ice = E.snow;
      const mat = new THREE.MeshStandardMaterial({ color: ice ? 0xc5d6e0 : E.night ? 0x18222b : 0x3d5a5e, map: tx, roughness: ice ? 0.3 : 0.06, metalness: ice ? 0.1 : 0.5, transparent: !ice, opacity: 0.92 });
      const w = new THREE.Mesh(g, mat); w.position.set(p.x, p.wy, p.z); w.receiveShadow = true; grp.add(w);
      if (!ice) W.water.push({ tx, ice: false });
      /* очерет по берегах */
      if (!ice && window.Look.geo && window.Look.geo.tuft) {
        const n = 90, im = new THREE.InstancedMesh(window.Look.geo.tuft, new THREE.MeshLambertMaterial({ map: window.Look.tex.grass, alphaTest: 0.4, color: E.night ? 0x3a4030 : 0x8a8a4a }), n);
        const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new V3(), P = new V3();
        for (let i = 0; i < n; i++) { const a = r() * 6.28, e = 0.95 + r() * 0.15, lx = Math.cos(a) * p.a * e, lz = Math.sin(a) * p.b * e, c = Math.cos(-p.rot), s = Math.sin(-p.rot), x = p.x + lx * c - lz * s, z = p.z + lx * s + lz * c; Q.setFromAxisAngle(new V3(0, 1, 0), r() * 6); const k = 1.6 + r() * 1.4; S.set(k, k * 1.8, k); P.set(x, Math.max(p.wy, W.height(x, z)) - 0.1, z); M.compose(P, Q, S); im.setMatrixAt(i, M); }
        grp.add(im);
      }
    }
    /* сітки над дорогами */
    const netMat = new THREE.MeshLambertMaterial({ map: T.net, transparent: true, alphaTest: 0.1, depthWrite: false, side: THREE.DoubleSide, color: E.snow ? 0x4a4a46 : 0x2e302a });
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x4f4030 });
    this.netSegs = [];
    for (const N of this.nets) {
      const [ax, az] = N.a, [bx, bz] = N.b, L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, nx = -dz, nz = dx, n = Math.ceil(L / 7);
      const roof = [], sideL = [], sideR = [];
      for (let i = 0; i <= n; i++) {
        const x = ax + dx * L * i / n, z = az + dz * L * i / n;
        for (const s of [-1, 1]) {
          const px = x + nx * N.hw * s, pz = z + nz * N.hw * s, y = W.height(px, pz);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, N.h, 5), poleMat); pole.position.set(px, y + N.h / 2, pz); pole.castShadow = true; grp.add(pole);
          (s < 0 ? sideL : sideR).push([px, pz, y]);
        }
        roof.push([x, z]);
      }
      /* дах і боки сітки */
      const pos = [], uv = [], idx = [];
      const addStrip = (A, B, uScale) => {
        const base = pos.length / 3;
        for (let i = 0; i < A.length; i++) { pos.push(...A[i], ...B[i]); uv.push(i * uScale, 0, i * uScale, 1); if (i) { const a = base + (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      };
      const topL = sideL.map(([x, z, y]) => [x, y + N.h, z]), topR = sideR.map(([x, z, y]) => [x, y + N.h, z]);
      addStrip(topL, topR, 3);
      addStrip(sideL.map(([x, z, y]) => [x, y + 0.6, z]), topL, 3);
      addStrip(sideR.map(([x, z, y]) => [x, y + 0.6, z]), topR, 3);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, netMat); mesh.castShadow = true; grp.add(mesh);
      this.netSegs.push({ ax, az, bx, bz, hw: N.hw, h: N.h });
    }
    const camoTex = T.camo.clone(); camoTex.repeat.set(4, 4); camoTex.needsUpdate = true;
    const camoMat = new THREE.MeshLambertMaterial({ map: camoTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, color: E.snow ? 0xdfe3e2 : 0xffffff });
    for (const C of this.canopies) {
      const gy = W.height(C.x, C.z), c = Math.cos(C.ry), sn = Math.sin(C.ry);
      const wpt = (lx, lz) => [C.x + lx * c + lz * sn, C.z - lx * sn + lz * c];
      /* яка сторона відкрита: та, що найближче дивиться на напрям openA */
      const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      let best = -2; sides.forEach((d, i) => { const wx = d[0] * c + d[1] * sn, wz = -d[0] * sn + d[1] * c, dot = wx * Math.cos(C.openA) + wz * Math.sin(C.openA); if (dot > best) { best = dot; C.open = i; } });
      for (const [lx, lz] of [[-C.hw, -C.hd], [C.hw, -C.hd], [-C.hw, C.hd], [C.hw, C.hd], [0, -C.hd], [0, C.hd]]) { const [x, z] = wpt(lx, lz); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, C.h + 0.2, 5), poleMat); pole.position.set(x, W.height(x, z) + C.h / 2, z); pole.castShadow = true; grp.add(pole); }
      const g = new THREE.Group(); g.position.set(C.x, gy, C.z); g.rotation.y = C.ry;
      const roof = new THREE.Mesh(new THREE.PlaneGeometry(C.hw * 2 + 1, C.hd * 2 + 1, 8, 6), camoMat); roof.rotation.x = -Math.PI / 2; roof.position.y = C.h;
      const rp = roof.geometry.attributes.position; for (let i = 0; i < rp.count; i++) rp.setZ(i, -Math.pow(Math.abs(rp.getX(i)) / C.hw, 2) * 0.35 + Math.sin(rp.getX(i) * 1.3 + rp.getY(i)) * 0.12); roof.geometry.computeVertexNormals();
      roof.castShadow = true; roof.receiveShadow = true; g.add(roof); C.g = g; C.roof = roof; C.hits = 0;
      sides.forEach((d, i) => {
        if (i === C.open) return;
        const len = d[0] ? C.hd * 2 + 1 : C.hw * 2 + 1, sideP = new THREE.Mesh(new THREE.PlaneGeometry(len, C.h, 6, 3), camoMat);
        const pp = sideP.geometry.attributes.position; for (let k = 0; k < pp.count; k++) pp.setZ(k, (pp.getY(k) < 0 ? 0.6 : 0) + Math.sin(pp.getX(k) * 2.1) * 0.1); sideP.geometry.computeVertexNormals();
        sideP.position.set(d[0] * (C.hw + 0.3), C.h / 2, d[1] * (C.hd + 0.3)); sideP.rotation.y = d[0] ? Math.PI / 2 * d[0] : (d[1] > 0 ? 0 : Math.PI); sideP.castShadow = true; g.add(sideP);
      });
      grp.add(g);
    }
    /* рулони сіна на стерні */
    if (window.Props && window.Props.has('hay')) {
      const hp = window.Props.parts('hay'), pts = [];
      for (let t = 0; t < 400 && pts.length < 70; t++) {
        const x = (r() - 0.5) * 1000, z = (r() - 0.5) * 1000, c = this.cell(x, z);
        if (this.fieldType(c.iu, c.iv) !== 1 || Math.abs(c.du) < 16 || Math.abs(c.dv) < 14) continue;
        if (W.flat.some(f => Math.hypot(x - f.x, z - f.z) < f.r + 8) || W.roadDist(x, z) < 8 || (m.targets || []).some(q => Math.hypot(q.x - x, q.z - z) < 12) || (W.courseBlock && W.courseBlock(x, z))) continue;
        pts.push([x, z]);
      }
      if (pts.length) {
        const ims = hp.map(p => new THREE.InstancedMesh(p.geometry, p.material, pts.length)), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new V3(1, 1, 1), P = new V3();
        pts.forEach(([x, z], i) => { Q.setFromAxisAngle(new V3(0, 1, 0), r() * 6); P.set(x, W.height(x, z) - 0.1, z); M4.compose(P, Q, S); ims.forEach(im => im.setMatrixAt(i, M4)); W.trees.push({ x, z, r: 1.6, h: P.y + 1.8 }); W.addGrid(W.trees.length - 1); });
        ims.forEach(im => { im.castShadow = im.receiveShadow = true; grp.add(im); });
      }
    }
    /* наші FPV-екіпажі: бліндаж під маскуванням біля старту */
    this.crew(m.start);
    /* згоріла техніка в полях біля лісосмуг */
    const nw = Math.round((m.n && m.n < 3 ? 1 : 4) * this.war);
    for (let i = 0, tries = 0; i < nw && tries < 40; tries++) {
      const ui = this.cu[(r() * this.cu.length) | 0], v = (r() - 0.5) * 900, u = ui + (r() < 0.5 ? -1 : 1) * (14 + r() * 30);
      const x = u * this.ca - v * this.sa, z = u * this.sa + v * this.ca;
      if (Math.abs(x) > 560 || Math.abs(z) > 560 || Math.hypot(x - m.start.x, z - m.start.z) < 90) continue;
      if (W.flat.some(f => Math.hypot(x - f.x, z - f.z) < f.r + 15) || W.roadDist(x, z) < 10 || this.inPond(x, z, 8) || this.onHeap(x, z, 1.1)) continue;
      const v3 = window.Vehicles.make(['tank', 'bmp', 'btr', 'tigr', 'truck', 'mlrs'][(r() * 6) | 0]);
      const gg = v3.g, ry = r() * 6, c = Math.cos(ry), sn = Math.sin(ry), H = (lx, lz) => W.height(x + lx * c + lz * sn, z - lx * sn + lz * c);
      const px = H(3, 0), mx = H(-3, 0), pz = H(0, 1.4), mz = H(0, -1.4);
      gg.rotation.order = 'YXZ'; gg.rotation.set(Math.atan((mz - pz) / 2.8) + (r() - 0.5) * 0.08, ry, Math.atan((px - mx) / 6) + (r() - 0.5) * 0.1);
      gg.position.set(x, Math.max(H(0, 0), (px + mx + pz + mz) / 4) - 0.25, z);
      gg.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.setRGB(0.2, 0.18, 0.17); o.material.roughness = 1; if (o.material.emissive) o.material.emissive.setHex(0); } });
      if (gg.userData.turret && r() < 0.6) { const t = gg.userData.turret; t.position.x += (r() - 0.5) * 6; t.position.z += (r() - 0.5) * 6; t.position.y -= 0.6; t.rotation.set(r() * 1.5, r() * 6, r() * 1.2); }
      grp.add(gg); W.trees.push({ x, z, r: 3.4, h: W.height(x, z) + 2.6 }); W.addGrid(W.trees.length - 1);
      i++;
    }
  }
  crew(st){
    const W = this.W, E = W.env, grp = W.group, T = tex();
    const yaw = st.yaw != null ? st.yaw : 0, fx = Math.cos(yaw), fz = -Math.sin(yaw);
    const x = st.x - fx * 16 + fz * 6, z = st.z - fz * 16 - fx * 6, y = W.height(x, z);
    this.crewPos = new V3(x, y + 1.5, z);
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw;
    const LT = window.Look.tex;
    const logs = new THREE.MeshLambertMaterial({ map: LT.wood, color: 0x8a7a60 }), earth = new THREE.MeshLambertMaterial({ color: E.snow ? 0xdfe4e6 : 0x5d4c38 });
    const mound = new THREE.Mesh(new THREE.SphereGeometry(4.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), earth); mound.scale.set(1.3, 0.42, 1); g.add(mound);
    const entr = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 1.2), logs); entr.position.set(5, 0.6, 0); g.add(entr);
    const net = new THREE.Mesh(new THREE.PlaneGeometry(13, 10, 6, 4), new THREE.MeshLambertMaterial({ map: T.camo, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, color: E.snow ? 0xe8ecee : 0xffffff }));
    net.rotation.x = -Math.PI / 2; net.position.y = 2.3; const p = net.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -Math.abs(p.getX(i)) * 0.12 + Math.random() * 0.25); net.geometry.computeVertexNormals(); g.add(net);
    for (const [px, pz] of [[-6, -4.5], [6, -4.5], [-6, 4.5], [6, 4.5]]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 5), logs); s.position.set(px, 1.15, pz); g.add(s); }
    /* щогла з антенами-«грибами» і ретранслятором */
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 7, 6), new THREE.MeshLambertMaterial({ color: 0x55595c })); mast.position.set(-3, 3.5, 3); g.add(mast);
    for (let i = 0; i < 3; i++) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.05, 0.5, 8), new THREE.MeshLambertMaterial({ color: 0x2a2c2e })); a.position.set(-3 + Math.cos(i * 2.1) * 0.35, 6.6 + i * 0.12, 3 + Math.sin(i * 2.1) * 0.35); g.add(a); }
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, 0.6), new THREE.MeshLambertMaterial({ color: 0x3a3d40 })); panel.position.set(-2.9, 5.6, 3); g.add(panel);
    /* ящики з дронами, генератор */
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.6), new THREE.MeshLambertMaterial({ color: [0x4b5a33, 0x3d4a2c, 0x5a5a48][i] })); b.position.set(-1 + i * 1.1, 0.23, -3.2); b.rotation.y = i * 0.2; g.add(b); }
    const gen = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.6), new THREE.MeshLambertMaterial({ color: 0x8a2a1e })); gen.position.set(3, 0.35, 3.4); g.add(gen);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    grp.add(g);
  }
  /* зіткнення з сітками */
  /* локальні координати сітки-тунелю: l — уздовж (0..L), d — вбік від осі */
  netLocal(s, p){ const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, qx = p.x - s.ax, qz = p.z - s.az; return [qx * ux + qz * uz, Math.abs(-qx * uz + qz * ux), L]; }
  canLocal(C, p){ const dx = p.x - C.x, dz = p.z - C.z, c = Math.cos(C.ry), s = Math.sin(C.ry); return [dx * c - dz * s, dx * s + dz * c]; }
  /* зіткнення лише з «оболонкою» сітки: дах і боки; у тунель і під навіс можна залетіти */
  hitNet(p, rad){
    const t = rad + 0.35; this.lastNet = null;
    for (const s of (this.netSegs || [])) {
      const [l, d, L] = this.netLocal(s, p); if (l < -t || l > L + t || d > s.hw + t) continue;
      const gy = this.W.height(p.x, p.z), top = gy + s.h;
      if (p.y > top + t) continue;
      if (d < s.hw + t && Math.abs(p.y - top) < t) return true;            // дах
      if (Math.abs(d - s.hw) < t && p.y < top && p.y > gy + 0.6) return true; // бокова сітка
    }
    for (const C of (this.canopies || [])) {
      if (C.torn) continue;
      const [lx, lz] = this.canLocal(C, p); if (Math.abs(lx) > C.hw + 1 + t || Math.abs(lz) > C.hd + 1 + t) continue;
      this.lastNet = C;
      const gy = this.W.height(C.x, C.z), top = gy + C.h;
      if (p.y > top + t) continue;
      if (Math.abs(lx) < C.hw + 0.5 && Math.abs(lz) < C.hd + 0.5 && Math.abs(p.y - top) < t) return true;
      const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (let i = 0; i < 4; i++) { if (i === C.open) continue; const d = sides[i]; if (p.y > top) continue;
        if (d[0] && Math.abs(lx - d[0] * (C.hw + 0.3)) < t && Math.abs(lz) < C.hd + 0.5) return true;
        if (d[1] && Math.abs(lz - d[1] * (C.hd + 0.3)) < t && Math.abs(lx) < C.hw + 0.5) return true; }
      this.lastNet = null;
    }
    return false;
  }
  /* дрон зараз під цілою сіткою-навісом? */
  canopyOver(p){
    for (const C of (this.canopies || [])) { if (C.torn) continue; const [lx, lz] = this.canLocal(C, p); if (Math.abs(lx) < C.hw + 0.3 && Math.abs(lz) < C.hd + 0.3 && p.y < this.W.height(C.x, C.z) + C.h - 0.2) return C; }
    return null;
  }
  /* чи стоїть точка під навісом C */
  underCanopy(C, p){ const [lx, lz] = this.canLocal(C, p); return Math.abs(lx) < C.hw + 1 && Math.abs(lz) < C.hd + 1; }
  /* влучання по сітці: 1-е — дірка й обвисання, 2-е (або all) — сітку зірвано */
  tearNet(C, all, need){
    need = need || 2; const was = C.torn; C.hits = all ? Math.max(need, C.hits || 0) : (C.hits || 0) + 1;
    if (C.hits >= need) C.torn = true;
    if (!C.g || was) return C.hits;
    if (C.torn) {
      C.g.children.forEach(o => { o.visible = false; });
      const rag = C.roof.clone(); rag.material = C.roof.material.clone(); rag.material.color.setHex(0x2a2620); rag.scale.set(0.45, 0.35, 1); rag.position.set((Math.random() - 0.5) * C.hw, 0.25, (Math.random() - 0.5) * C.hd); rag.rotation.z = Math.random() * 3; rag.visible = true; C.g.add(rag);
    } else {
      C.roof.material = C.roof.material.clone(); C.roof.material.color.multiplyScalar(0.55);
      const rp = C.roof.geometry.attributes.position; for (let i = 0; i < rp.count; i++) { const d = Math.hypot(rp.getX(i), rp.getY(i)); rp.setZ(i, rp.getZ(i) - Math.max(0, 1.4 - d * 0.35)); } rp.needsUpdate = true; C.roof.geometry.computeVertexNormals();
    }
    return C.hits;
  }
  /* скид упав на сітку? */
  netBlock(p){
    this.lastNet = null;
    for (const s of (this.netSegs || [])) { const [l, d, L] = this.netLocal(s, p); if (l < 0 || l > L || d > s.hw) continue; const top = this.W.height(p.x, p.z) + s.h; if (p.y < top + 0.3 && p.y > top - 0.9) return true; }
    for (const C of (this.canopies || [])) { if (C.torn) continue; const [lx, lz] = this.canLocal(C, p); if (Math.abs(lx) > C.hw + 0.5 || Math.abs(lz) > C.hd + 0.5) continue; const top = this.W.height(C.x, C.z) + C.h; if (p.y < top + 0.3 && p.y > top - 0.9) { this.lastNet = C; return true; } }
    return false;
  }
  /* сховки для рідкісного бонусу: під сітками й у розбитих хатах */
  hideSpots(){
    const out = [];
    for (const s of (this.netSegs || [])) { const k = 0.3 + Math.random() * 0.4, x = s.ax + (s.bx - s.ax) * k, z = s.az + (s.bz - s.az) * k; out.push({ x, z, y: this.W.height(x, z) + 1.6, where: 'під сіткою' }); }
    for (const C of (this.canopies || [])) { const [ox, oz] = [C.hw * 0.6, C.hd * 0.6].map(v => (Math.random() < 0.5 ? -1 : 1) * v); const c = Math.cos(C.ry), sn = Math.sin(C.ry), x = C.x + ox * c + oz * sn, z = C.z - ox * sn + oz * c; out.push({ x, z, y: this.W.height(x, z) + 1.4, where: 'під навісом' }); }
    for (const h of (this.W.enterable || [])) out.push({ x: h.x, z: h.z, y: h.y + 1.3, where: 'у розбитій хаті' });
    return out;
  }
}

/* ============ ворожі FPV-перехоплювачі ============ */
class EnemyFPV {
  constructor(game){
    this.G = game; const m = game.m;
    const on = m.efpv != null ? m.efpv : (!!m.n && m.n >= 5 && m.mode !== 'rings') || !!m.hunt;
    this.on = !!on;
    const diff = game.settings && game.settings.diff != null ? game.settings.diff : 1;
    this.every = (typeof on === 'number' ? on : 42) * [1.5, 1, 0.75][diff];
    this.maxN = diff >= 2 ? 2 : 1;
    this.next = this.every * 0.75 + 8; this.list = []; this.blip = 0;
  }
  mesh(){
    if (window.Props && window.Props.has('efpv')) {
      const g = window.Props.make('efpv'); g.scale.setScalar(2.6);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: EnemyFPV.ringTex(), color: 0xff3b30, depthTest: false, sizeAttenuation: false, transparent: true }));
      sp.scale.set(0.045 / 2.6 * 2.6, 0.045, 1); sp.renderOrder = 20; g.add(sp); return g;
    }
    const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.6, metalness: 0.3 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.22), dark); g.add(body);
    const war = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x5a5f3a })); war.rotation.z = Math.PI / 2; war.position.set(0.22, -0.06, 0); g.add(war);
    for (const [x, z] of [[0.18, 0.18], [0.18, -0.18], [-0.18, 0.18], [-0.18, -0.18]]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.03), dark); arm.position.set(x / 2, 0, z / 2); arm.rotation.y = Math.atan2(z, x); g.add(arm);
      const pr = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), new THREE.MeshBasicMaterial({ color: 0x777777, transparent: true, opacity: 0.35, side: THREE.DoubleSide })); pr.rotation.x = -Math.PI / 2; pr.position.set(x, 0.05, z); g.add(pr);
    }
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff2a1a })); led.position.set(-0.17, 0.03, 0); g.add(led);
    g.scale.setScalar(1.8);
    /* помітний маркер для гравця */
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: EnemyFPV.ringTex(), color: 0xff3b30, depthTest: false, sizeAttenuation: false, transparent: true }));
    sp.scale.set(0.045, 0.045, 1); sp.renderOrder = 20; g.add(sp);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  static ringTex(){ if (!EnemyFPV._t) EnemyFPV._t = canvasTex(64, (g, s) => { g.clearRect(0, 0, s, s); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(32, 32, 24, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 5, 0, 7); g.fill(); }); return EnemyFPV._t; }
  spawn(){
    const G = this.G, D = G.drone, W = G.world;
    const src = G.targets.filter(t => t.alive && !t.fly && t.pos.distanceTo(D.pos) > 140);
    let p;
    if (src.length) { const t = src[(Math.random() * src.length) | 0]; p = t.pos.clone().add(new V3((Math.random() - 0.5) * 30, 6, (Math.random() - 0.5) * 30)); }
    else { const a = D.yaw + (Math.random() - 0.5) * 1.2, d = 260; p = new V3(D.pos.x + Math.cos(a) * d, 0, D.pos.z - Math.sin(a) * d); p.y = W.height(p.x, p.z) + 8; }
    const mesh = heat(G, this.mesh()); mesh.position.copy(p); G.scene.add(mesh);
    const dir = D.pos.clone().sub(p).normalize();
    this.list.push({ mesh, v: dir.multiplyScalar(14), life: 17 + Math.random() * 4, beep: 0, dead: false });
    G.ui.message('⚠ ВОРОЖИЙ FPV ЙДЕ НА ПЕРЕХОПЛЕННЯ — МАНЕВРУЙ!', 2.2, 'bad'); G.sfx.warn();
  }
  update(dt){
    if (!this.on) return;
    const G = this.G, D = G.drone, W = G.world;
    if (D.alive && !G.over) { this.next -= dt; if (this.next <= 0 && this.list.length < this.maxN) { this.spawn(); this.next = this.every * (0.7 + Math.random() * 0.6); } }
    for (const e of this.list) {
      const p = e.mesh.position;
      e.life -= dt;
      if (e.life <= 0 || !D.alive || G.over) { e.dead = true; G.fx.small(p.clone(), 1); continue; }
      /* наведення з упередженням, обмежена швидкість повороту */
      const tgt = D.pos.clone().addScaledVector(D.vel, clamp(p.distanceTo(D.pos) / 30, 0, 1.2));
      const want = tgt.sub(p).normalize().multiplyScalar(29 * (G.k ? G.k.speed : 1));
      const turn = 1 - Math.exp(-dt * 1.6);
      e.v.lerp(want, turn);
      const gy = W.height(p.x, p.z);
      p.addScaledVector(e.v, dt);
      if (p.y < gy + 2) p.y = gy + 2;
      if (p.y > gy + 140) p.y = gy + 140;
      e.mesh.lookAt(p.clone().add(e.v)); e.mesh.rotateY(-Math.PI / 2);
      const d = p.distanceTo(D.pos);
      e.beep -= dt; if (d < 140 && e.beep <= 0) { G.sfx.beep(900 + (140 - d) * 8, 0.05, 'square', 0.08); e.beep = clamp(d / 140, 0.12, 1) * 0.7; }
      if (d < 2.2) { e.dead = true; G.fx.explosion(D.pos.clone(), false); G.crash('ворожий FPV'); }
      else if (W.collide(p, 0.3)) { e.dead = true; G.fx.explosion(p.clone(), false); }
    }
    this.list = this.list.filter(e => { if (e.dead) { G.scene.remove(e.mesh); e.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } return !e.dead; });
  }
  dispose(){ for (const e of this.list) this.G.scene.remove(e.mesh); this.list = []; }
}

/* ============ наші FPV: пролітають у бік ворога (атмосфера) ============ */
class FriendlyFPV {
  constructor(game){
    this.G = game; const m = game.m; this.on = !!m.n && m.n >= 3 && m.mode !== 'rings' && !m.train; this.next = 12 + Math.random() * 10; this.list = [];
  }
  update(dt){
    if (!this.on) return;
    const G = this.G, D = G.drone, W = G.world;
    this.next -= dt;
    if (this.next <= 0 && D.alive && !G.over) {
      this.next = 22 + Math.random() * 18;
      const ts = G.targets.filter(t => t.alive && !t.fly);
      const a = D.yaw + Math.PI + (Math.random() - 0.5) * 0.8, p = new V3(D.pos.x + Math.cos(a) * 90, 0, D.pos.z - Math.sin(a) * 90); p.y = W.height(p.x, p.z) + 25 + Math.random() * 15;
      let goal;
      if (ts.length) { const t = ts[(Math.random() * ts.length) | 0]; const b = Math.random() * 6.28; goal = new V3(t.pos.x + Math.cos(b) * (45 + Math.random() * 40), 0, t.pos.z + Math.sin(b) * (45 + Math.random() * 40)); }
      else goal = new V3(D.pos.x + Math.cos(D.yaw) * 400, 0, D.pos.z - Math.sin(D.yaw) * 400);
      goal.y = W.height(goal.x, goal.z);
      const mesh = new EnemyFPV(G).mesh(); mesh.children[mesh.children.length - 1].material.color.setHex(0x30c0ff); mesh.children[mesh.children.length - 1].scale.set(0.03, 0.03, 1);
      mesh.position.copy(p); G.scene.add(mesh); this.list.push({ mesh, goal, t: 0 });
    }
    for (const f of this.list) {
      const p = f.mesh.position, to = f.goal.clone().sub(p), d = to.length(); f.t += dt;
      if (d < 3 || f.t > 30) { f.dead = true; G.fx.explosion(p.clone(), false); G.sfx.boom(p.distanceTo(D.pos)); continue; }
      const v = to.normalize().multiplyScalar(30); if (d > 60) v.y = (W.height(p.x, p.z) + 18 - p.y) * 1.2;
      p.addScaledVector(v, dt); f.mesh.lookAt(p.clone().add(v)); f.mesh.rotateY(-Math.PI / 2);
    }
    this.list = this.list.filter(f => { if (f.dead) G.scene.remove(f.mesh); return !f.dead; });
  }
  dispose(){ for (const f of this.list) this.G.scene.remove(f.mesh); this.list = []; }
}


/* ============ ворожі розвідники й баражуючі боєприпаси: «Орлан-10», «Зала», «Ланцет» ============ */
function reconMesh(kind){
  if (window.Props && window.Props.has(kind)) {
    /* готова модель з Sketchfab + помітний маркер */
    const g = window.Props.make(kind); g.scale.setScalar(kind === 'lancet' ? 1.5 : kind === 'zala' ? 2.6 : 1.4);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: EnemyFPV.ringTex(), color: kind === 'lancet' ? 0xff3b30 : 0xffa020, depthTest: false, sizeAttenuation: false, transparent: true }));
    sp.scale.set(0.04, 0.04, 1); sp.renderOrder = 20; g.add(sp); return g;
  }
  const g = new THREE.Group(), grey = new THREE.MeshStandardMaterial({ color: kind === 'lancet' ? 0x6b6f63 : 0x9aa0a4, roughness: 0.6, metalness: 0.15 }), dark = new THREE.MeshStandardMaterial({ color: 0x2b2d2f, roughness: 0.7 });
  const add = (geo, mat, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); m.castShadow = true; g.add(m); return m; };
  const disc = (r, x) => { const d = add(new THREE.CircleGeometry(r, 16), new THREE.MeshBasicMaterial({ color: 0x555555, transparent: true, opacity: 0.3, side: THREE.DoubleSide }), x, 0, 0, 0, Math.PI / 2, 0); return d; };
  if (kind === 'orlan') {
    add(new THREE.CapsuleGeometry(0.13, 1.3, 4, 10), grey, 0, 0, 0, 0, 0, Math.PI / 2);
    add(new THREE.BoxGeometry(0.32, 0.03, 3.1), grey, 0.15, 0.14, 0);              // високоплан
    add(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), grey, -1.05, 0.02, 0, 0, 0, Math.PI / 2);
    add(new THREE.BoxGeometry(0.22, 0.02, 0.8), grey, -1.55, 0.03, 0); add(new THREE.BoxGeometry(0.22, 0.28, 0.02), grey, -1.55, 0.16, 0);
    add(new THREE.SphereGeometry(0.09, 8, 6), dark, 0.3, -0.13, 0);                // гіростабілізована камера
    disc(0.32, 0.85);
  } else if (kind === 'zala') {
    const sh = new THREE.Shape(); sh.moveTo(0.55, 0); sh.lineTo(-0.35, 1.25); sh.lineTo(-0.55, 1.25); sh.lineTo(-0.4, 0); sh.lineTo(-0.55, -1.25); sh.lineTo(-0.35, -1.25); sh.lineTo(0.55, 0);
    const w = add(new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false }), grey, 0, 0, 0, -Math.PI / 2, 0, 0);
    add(new THREE.CapsuleGeometry(0.1, 0.6, 4, 8), grey, 0.1, 0.02, 0, 0, 0, Math.PI / 2);
    for (const z of [-1.24, 1.24]) add(new THREE.BoxGeometry(0.2, 0.22, 0.02), grey, -0.45, 0.1, z);
    add(new THREE.SphereGeometry(0.07, 8, 6), dark, 0.25, -0.1, 0); disc(0.28, -0.6);
  } else {
    add(new THREE.CylinderGeometry(0.1, 0.1, 1.5, 10), grey, 0, 0, 0, 0, 0, Math.PI / 2);
    add(new THREE.ConeGeometry(0.1, 0.25, 10), dark, 0.87, 0, 0, 0, 0, -Math.PI / 2);
    for (const [x, sp] of [[0.25, 1.0], [-0.55, 0.8]]) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; add(new THREE.BoxGeometry(0.22, 0.015, sp), grey, x, 0, 0, a, 0, 0); }
    disc(0.22, -0.8);
  }
  g.scale.setScalar(kind === 'lancet' ? 2.0 : 1.7);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: EnemyFPV.ringTex(), color: kind === 'lancet' ? 0xff3b30 : 0xffa020, depthTest: false, sizeAttenuation: false, transparent: true }));
  sp.scale.set(0.04, 0.04, 1); sp.renderOrder = 20; g.add(sp);
  return g;
}
function heat(G, g){ if (!G.thermal) return g; g.traverse(o => { if (o.isMesh && o.material && o.material.emissive) { o.material = o.material.clone(); o.material.emissive.setHex(0xffffff); o.material.emissiveIntensity = 0.75; } }); return g; }
const RNAME = { orlan: '«Орлан-10»', zala: '«Зала»', lancet: '«Ланцет»' };
class Recon {
  constructor(game){
    this.G = game; const m = game.m, W = game.world;
    this.list = []; this.on = m.recon != null ? !!m.recon : (!!m.n && m.n >= 4 && m.mode !== 'rings') || !!m.hunt;
    this.fpv = m.drone === 'fpv';
    this.lancetOn = this.on && this.fpv && m.mode === 'kamikaze' && (m.lancet != null ? !!m.lancet : (!!m.n && m.n >= 7) || !!m.hunt);
    this.nextRecon = 6 + Math.random() * 10; this.nextLancet = 45 + Math.random() * 25;
    this.crew = W.dz && W.dz.crewPos ? W.dz.crewPos.clone() : new V3(m.start.x, W.height(m.start.x, m.start.z) + 1.5, m.start.z);
  }
  enemyCenter(){
    const ts = this.G.targets.filter(t => t.alive && !t.fly);
    if (!ts.length) { const D = this.G.drone; return new V3(D.pos.x + Math.cos(D.yaw) * 250, 0, D.pos.z - Math.sin(D.yaw) * 250); }
    const c = new V3(); ts.forEach(t => c.add(t.pos)); return c.multiplyScalar(1 / ts.length);
  }
  spawnRecon(){
    const G = this.G, W = G.world, kind = Math.random() < 0.55 ? 'orlan' : 'zala', c = this.enemyCenter();
    const R = 160 + Math.random() * 120, a = Math.random() * 6.28, alt = 110 + Math.random() * 70;
    const mesh = heat(G, reconMesh(kind)); G.scene.add(mesh);
    const e = { kind, mesh, c, R, a, alt, w: (Math.random() < 0.5 ? -1 : 1) * (kind === 'orlan' ? 24 : 20) / R, spot: 0, hp: 1 };
    this.place(e, 0); this.list.push(e);
    G.ui.message('👁 У НЕБІ ВОРОЖИЙ РОЗВІДНИК ' + RNAME[kind] + (this.fpv ? ' — МОЖНА ЗБИТИ ТАРАНОМ' : ''), 2.2, 'warn');
  }
  spawnLancet(){
    const G = this.G, W = G.world, c = this.enemyCenter(), mesh = heat(G, reconMesh('lancet'));
    const dir = c.clone().sub(this.crew).setY(0).normalize(), p = this.crew.clone().addScaledVector(dir, 900); p.y = W.height(p.x, p.z) + 90;
    mesh.position.copy(p); G.scene.add(mesh);
    this.list.push({ kind: 'lancet', mesh, v: this.crew.clone().sub(p).normalize().multiplyScalar(42) });
    G.ui.message('⚠ «ЛАНЦЕТ» ЛЕТИТЬ НА НАШ ЕКІПАЖ — ПЕРЕХОПИ!', 2.6, 'bad'); G.sfx.warn();
  }
  place(e, dt){
    const W = this.G.world; e.a += e.w * dt;
    const x = e.c.x + Math.cos(e.a) * e.R, z = e.c.z + Math.sin(e.a) * e.R, y = Math.max(W.height(x, z) + 60, W.height(e.c.x, e.c.z) + e.alt);
    const p = e.mesh.position, prev = p.clone(); p.set(x, y, z);
    if (dt > 0) { const v = p.clone().sub(prev); if (v.lengthSq() > 1e-6) { e.mesh.lookAt(p.clone().add(v)); e.mesh.rotateY(-Math.PI / 2); e.mesh.rotateX(-Math.sign(e.w) * 0.25); } }
  }
  kill(e, rammed){
    const G = this.G, p = e.mesh.position.clone();
    e.dead = true; G.fx.explosion(p, false); G.sfx.boom(p.distanceTo(G.drone.pos));
    if (G.m.hunt) G.points += e.kind === 'lancet' ? 300 : 250;
    if (rammed) {
      const D = G.drone; D.alive = false; G.sfx.motorStop();
      if (e.kind === 'lancet' && G.dronesLeft != null) G.dronesLeft += 1;
      G.ui.lost(RNAME[e.kind] + ' ЗБИТО', e.kind === 'lancet' ? 'Екіпаж урятовано: +1 дрон' : 'Ворог втратив очі в небі');
      G.afterDroneLost('Дрони закінчилися — не всі цілі знищено');
    }
  }
  update(dt){
    if (!this.on) return;
    const G = this.G, D = G.drone, W = G.world;
    if (!G.over) {
      this.nextRecon -= dt;
      if (this.nextRecon <= 0) { if (this.list.filter(e => e.kind !== 'lancet').length < 1) this.spawnRecon(); this.nextRecon = 55 + Math.random() * 35; }
      if (this.lancetOn) { this.nextLancet -= dt; if (this.nextLancet <= 0) { this.spawnLancet(); this.nextLancet = 70 + Math.random() * 40; } }
    }
    for (const e of this.list) {
      const p = e.mesh.position;
      if (e.kind === 'lancet') {
        const to = this.crew.clone().sub(p), d = to.length();
        const want = to.normalize().multiplyScalar(d < 220 ? 55 : 42); if (d > 220) want.y = (W.height(p.x, p.z) + 70 - p.y) * 0.8;
        e.v.lerp(want, 1 - Math.exp(-dt * 2)); p.addScaledVector(e.v, dt);
        e.mesh.lookAt(p.clone().add(e.v)); e.mesh.rotateY(-Math.PI / 2);
        if (d < 4 || p.y < W.height(p.x, p.z) + 0.5) {
          e.dead = true; G.fx.explosion(p.clone(), true); G.sfx.boom(p.distanceTo(D.pos));
          if (!G.over) { if (G.dronesLeft > 0) { G.dronesLeft -= 1; G.ui.message('💥 «ЛАНЦЕТ» УРАЗИВ ПОЗИЦІЮ: −1 ДРОН', 2.2, 'bad'); } else G.ui.message('💥 «ЛАНЦЕТ» УРАЗИВ ПОЗИЦІЮ', 2, 'bad'); }
          continue;
        }
      } else {
        this.place(e, dt);
        /* помітив наш дрон — наводить FPV-перехоплювачі */
        if (D.alive && !G.over && Math.hypot(D.pos.x - p.x, D.pos.z - p.z) < 320) {
          e.spot += dt;
          if (e.spot > 7 && !e.told) { e.told = true; G.ui.message(RNAME[e.kind] + ' ВАС ПОМІТИВ — ЧЕКАЙ ВОРОЖИЙ FPV!', 2.2, 'bad'); if (G.efpv && G.efpv.on) G.efpv.next = Math.min(G.efpv.next, 3); }
        }
      }
      /* таран нашим FPV */
      if (this.fpv && D.alive && !G.over && p.distanceTo(D.pos) < (e.kind === 'lancet' ? 4.2 : 4.8)) this.kill(e, true);
    }
    this.list = this.list.filter(e => { if (e.dead) G.scene.remove(e.mesh); return !e.dead; });
  }
}

/* ============ рідкісний бонус «Відьми на мітлах» ============
   Схований під сіткою, під навісом або в розбитій хаті. Підібрав (пролетів крізь) → кнопка 🧹 → три відьми
   пролітають над ворогом і скидають бомби на найближчі цілі. */
function witchMesh(){
  const g = new THREE.Group(), M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, o || {}));
  const add = (geo, mat, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); m.castShadow = true; g.add(m); return m; };
  add(new THREE.CylinderGeometry(0.035, 0.04, 2.1, 6), M(0x6b4a2a), 0.1, 0, 0, 0, 0, Math.PI / 2);          // держак
  add(new THREE.ConeGeometry(0.24, 0.7, 10, 1, true), M(0xd8b25a, { side: THREE.DoubleSide }), -1.15, 0, 0, 0, 0, Math.PI / 2); // мітла
  add(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 8), M(0x8a2a1a), -0.8, 0, 0, 0, 0, Math.PI / 2);
  add(new THREE.ConeGeometry(0.34, 0.75, 10), M(0x2a1f3a), 0.05, 0.28, 0, 0, 0, 0.25);                     // сукня
  add(new THREE.CylinderGeometry(0.13, 0.17, 0.42, 8), M(0x3a2a4a), 0.12, 0.72, 0);                         // тулуб
  add(new THREE.SphereGeometry(0.14, 10, 8), M(0xf0c8a2), 0.16, 1.03, 0);                                   // голова
  add(new THREE.BoxGeometry(0.1, 0.38, 0.26), M(0xf2d24a), 0.04, 0.9, 0, 0, 0, 0.2);                         // коса
  add(new THREE.CylinderGeometry(0.34, 0.34, 0.025, 14), M(0x141414), 0.14, 1.12, 0, 0, 0, 0.18);          // криси капелюха
  add(new THREE.ConeGeometry(0.17, 0.5, 10), M(0x141414), 0.1, 1.36, 0, 0, 0, 0.35);                        // капелюх
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.42, 0.07, 0.07), M(0x3a2a4a), 0.36, 0.55, s * 0.12, 0, 0, -0.5); // руки
  const rib = []; [0x1f5fd6, 0xffd400].forEach((c, i) => { const r = add(new THREE.PlaneGeometry(0.7, 0.1), M(c, { side: THREE.DoubleSide }), -0.2, 0.86 - i * 0.1, 0, 0, 0, 0); rib.push(r); });
  g.userData.rib = rib; g.scale.setScalar(1.7);
  return g;
}
class Bonus {
  constructor(G){
    this.G = G; this.item = null; this.held = false; this.witches = []; this.bombs = [];
    const m = G.m, W = G.world, chance = m.bonusChance != null ? m.bonusChance : (m.mode === 'rings' ? 0 : m.hunt ? 0.5 : (m.n || 0) >= 3 ? 0.3 : 0) * (G.k && G.k.bonusK || 1);
    const spots = W.dz ? W.dz.hideSpots() : [];
    if (spots.length && Math.random() < chance) this.place(spots[(Math.random() * spots.length) | 0]);
    this.btn = null;
  }
  place(sp){
    const G = this.G, g = new THREE.Group(), K = window.RinoKit;
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.5), new THREE.MeshStandardMaterial({ color: 0x4a3a22, emissive: 0x6a4a10, emissiveIntensity: 0.6, roughness: 0.7 }));
    g.add(crate);
    for (const [c, y] of [[0x1f5fd6, 0.08], [0xffd400, -0.08]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.52), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.5 })); b.position.y = y; g.add(b); }
    const br = witchMesh(); br.scale.setScalar(0.35); br.position.set(0, 0.45, 0); g.add(br);
    K.texInit();
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.TEX.glow, color: 0xffd76a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.setScalar(3); g.add(glow);
    g.position.set(sp.x, sp.y, sp.z); G.scene.add(g); this.item = { g, glow, sp, t: 0 };
  }
  ui(){
    if (this.btn) return;
    const b = this.btn = document.createElement('button');
    b.id = 'witchBtn'; b.innerHTML = '🧹<small>ВІДЬМИ</small>';
    b.style.cssText = 'position:fixed;right:max(16px,env(safe-area-inset-right));top:38%;z-index:12;width:74px;height:74px;border-radius:50%;border:2px solid #ffd76a;background:radial-gradient(circle,#4a2a6a,#1a0f2a);color:#fff;font:800 28px/1 system-ui;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;box-shadow:0 0 22px rgba(255,215,106,.7);animation:wpulse 1.2s ease-in-out infinite;pointer-events:auto;cursor:pointer';
    b.querySelector('small').style.cssText = 'font-size:9px;letter-spacing:.05em';
    if (!document.getElementById('wpulseCss')) { const st = document.createElement('style'); st.id = 'wpulseCss'; st.textContent = '@keyframes wpulse{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}'; document.head.appendChild(st); }
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.activate(); });
    document.body.appendChild(b);
  }
  activate(){
    if (!this.held || this.G.over) return;
    this.held = false; if (this.btn) { this.btn.remove(); this.btn = null; }
    const G = this.G, D = G.drone, W = G.world;
    const ts = G.targets.filter(t => t.alive && !t.fly).sort((a, b) => a.pos.distanceTo(D.pos) - b.pos.distanceTo(D.pos)).slice(0, (G.k && G.k.witches) || 3);
    if (!ts.length) { G.ui.message('🧹 ЦІЛЕЙ ДЛЯ ВІДЬОМ НЕМАЄ', 1.5, 'warn'); this.held = true; this.ui(); return; }
    G.ui.message('🧹 ВІДЬМИ ЗАХОДЯТЬ НА ЦІЛЬ!', 2.2, 'good'); G.sfx.warn && G.sfx.warn();
    ts.forEach((t, i) => {
      const back = new V3(-Math.cos(D.yaw), 0, Math.sin(D.yaw)), side = new V3(back.z, 0, -back.x);
      const p = D.pos.clone().addScaledVector(back, 70 + i * 12).addScaledVector(side, (i - 1) * 14); p.y = W.height(p.x, p.z) + 40 + i * 3;
      const w = witchMesh(); w.position.copy(p); if (G.thermal) w.traverse(o => { if (o.isMesh) { o.material.emissive = new THREE.Color(0xffffff); o.material.emissiveIntensity = 0.6; } });
      G.scene.add(w); this.witches.push({ g: w, t, delay: i * 0.6, dropped: false, life: 14 });
    });
  }
  update(dt){
    const G = this.G, D = G.drone, W = G.world;
    if (this.item) {
      const it = this.item; it.t += dt; it.g.rotation.y += dt * 1.4; it.g.position.y = it.sp.y + Math.sin(it.t * 2.2) * 0.15; it.glow.material.opacity = 0.55 + Math.sin(it.t * 4) * 0.3;
      if (D.alive && D.pos.distanceTo(it.g.position) < 2.6) {
        G.scene.remove(it.g); this.item = null; this.held = true; this.ui();
        G.ui.message('🧹 ЗНАХІДКА ' + it.sp.where.toUpperCase() + ': ПІДТРИМКА «ВІДЬМИ»! Тисни 🧹 або B', 3, 'good');
        if (G.sfx.beep) { G.sfx.beep(880, 0.08, 'triangle', 0.12); setTimeout(() => G.sfx.beep(1320, 0.12, 'triangle', 0.12), 110); }
      }
    }
    for (const w of this.witches) {
      if (w.delay > 0) { w.delay -= dt; continue; }
      w.life -= dt; const p = w.g.position, tp = w.t.pos;
      const goal = w.dropped ? p.clone().add(w.dir.clone().multiplyScalar(50)).setY(p.y + 8) : new V3(tp.x, tp.y + 30, tp.z);
      const v = goal.sub(p); v.y *= 0.6; const d = Math.hypot(tp.x - p.x, tp.z - p.z);
      const spd = 26; v.normalize().multiplyScalar(spd); if (!w.dropped) w.dir = v.clone().setY(0).normalize();
      p.addScaledVector(v, dt); w.g.lookAt(p.clone().add(v)); w.g.rotateY(-Math.PI / 2); w.g.rotation.z += Math.sin(G.t * 3 + w.life) * 0.002;
      w.g.userData.rib.forEach((r, i) => { r.rotation.y = Math.sin(G.t * 14 + i) * 0.5; });
      if (Math.random() < dt * 25) G.fx.sprite(window.RinoKit.TEX.spark, p.clone().add(new V3((Math.random() - 0.5) * 0.6, 0.6, (Math.random() - 0.5) * 0.6)), { size: 0.5, life: 0.7, add: true, color: Math.random() < 0.5 ? 0x5aa0ff : 0xffe066, v: new V3(0, -0.5, 0), must: true });
      if (!w.dropped && d < 7) { w.dropped = true; for (let k = 0; k < 2; k++) { const b = G.bombMake(); b.position.copy(p).add(new V3(k * 0.8, -1, 0)); G.scene.add(b); this.bombs.push({ g: b, v: new V3(v.x * 0.5, -2, v.z * 0.5), t: w.t, k }); } }
      if (w.life <= 0) { w.dead = true; }
    }
    this.witches = this.witches.filter(w => { if (w.dead) G.scene.remove(w.g); return !w.dead; });
    for (const b of this.bombs) {
      b.v.y -= 9.8 * dt; b.g.position.addScaledVector(b.v, dt); b.g.quaternion.setFromUnitVectors(new V3(0, 1, 0), b.v.clone().normalize().negate());
      const p = b.g.position; if (p.y <= W.height(p.x, p.z) + 0.3 || (b.t.alive && p.distanceTo(b.t.pos) < 2.5)) {
        b.dead = true; G.scene.remove(b.g);
        const at = b.t.alive && b.k === 0 ? b.t.pos.clone().add(new V3(0, 0.5, 0)) : p.clone();
        G.explodeAt(at, true);
      }
    }
    this.bombs = this.bombs.filter(b => !b.dead);
  }
  dispose(){ if (this.btn) this.btn.remove(); this.btn = null; }
}

window.Donbas = { Land: Donbas, EnemyFPV, FriendlyFPV, Recon, reconMesh, Bonus, witchMesh, tex };
})();
