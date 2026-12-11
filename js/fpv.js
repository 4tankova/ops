(function(){
'use strict';
const THREE = window.THREE;
/* РІНО: Операція — режим «Небо» (FPV). Світ, дрон, цілі, РЕБ, ефекти, OSD. */

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

/* ---------- шум і випадковість ---------- */
/* посадити техніку на рельєф: висота за 5 точками + нахил по поздовжній і поперечній осях */
function seatOn(W, g, hx, hz, sink, k){
  const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y), x = g.position.x, z = g.position.z;
  const H = (lx, lz) => W.height(x + lx * c + lz * s, z - lx * s + lz * c);
  const px = H(hx, 0), mx = H(-hx, 0), pz = H(0, hz), mz = H(0, -hz), c0 = H(0, 0);
  const y = Math.max(c0, (px + mx + pz + mz) / 4) - (sink || 0), rz = Math.atan((px - mx) / (2 * hx)), rx = Math.atan((mz - pz) / (2 * hz));
  g.rotation.order = 'YXZ';
  if (k == null || k >= 1) { g.position.y = y; g.rotation.z = rz; g.rotation.x = rx; }
  else { g.position.y = y; g.rotation.z += (rz - g.rotation.z) * k; g.rotation.x += (rx - g.rotation.x) * k; }
}
const SEAT = { tank: [3.4, 1.6], bmp: [3, 1.5], btr: [3.5, 1.4], tigr: [2.4, 1.1], truck: [3.4, 1.2], mlrs: [3.6, 1.2], msta: [3.8, 1.6], sam: [3.4, 1.5], rebst: [3, 1.2], gun: [2.6, 2.2], hq: [3.5, 1.5], loco: [4.5, 1.2], wagon: [4.5, 1.2], fuel: [4.5, 1.2] };
function hash2(x, y, s){ let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, y, s){
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, o){ let t = 0, amp = 0.5, f = 1, n = 0; for (let i = 0; i < (o || 4); i++) { t += amp * vnoise(x * f, y * f, s + i * 17); n += amp; f *= 2.03; amp *= 0.5; } return t / n; }
function rng(seed){ let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function segDist(px, pz, ax, az, bx, bz){
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const t = l ? clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1) : 0;
  const x = ax + dx * t - px, z = az + dz * t - pz; return Math.sqrt(x * x + z * z);
}

/* ---------- оточення ---------- */
const ENVS = {
  summer: { top: 0x4a8fdd, hor: 0xd2e7f4, fog: 0xc6dbe9, fogD: 0.0015, hemi: [0xeaf5ff, 0x4f6a30, 1.8], sun: [0xfff4dc, 2.5], sunDir: [0.35, 0.85, 0.35],
    g: { a: 0x5c9634, b: 0x7aa842, f1: 0xd8c26a, f2: 0x6c8f2f, dirt: 0x8a6e4e, crater: 0x3d3429 }, t: { pine: 0x2b5027, leaf: 0x4c862d, leaf2: 0x3b7429, trunk: 0x4a3626 }, house: [0xe6dfcf, 0xcfc6b2], roof: [0x8a3b2e, 0x4f5560] },
  dawn: { top: 0x5b78b6, hor: 0xf6c3a2, fog: 0xe0c3b6, fogD: 0.0022, hemi: [0xffe2d2, 0x4a4a40, 1.45], sun: [0xffc58e, 2.2], sunDir: [0.95, 0.17, -0.3],
    g: { a: 0x66884a, b: 0x8a9a58, f1: 0xc7a865, f2: 0x7c6640, dirt: 0x7a624a, crater: 0x3a322a }, t: { pine: 0x2b4630, leaf: 0x8a7a38, leaf2: 0x5f8238, trunk: 0x463427 }, house: [0xe3d6c6, 0xc6b8a6], roof: [0x7e3a30, 0x50555e] },
  overcast: { top: 0x8a949e, hor: 0xc6cbce, fog: 0xb7bdc1, fogD: 0.0025, hemi: [0xe2e8ec, 0x59604f, 2.1], sun: [0xdfe3e8, 0.55], sunDir: [0.2, 0.9, 0.3], overcast: true,
    g: { a: 0x5d773e, b: 0x72804a, f1: 0xa79466, f2: 0x6a5a40, dirt: 0x6e5c48, crater: 0x36302a }, t: { pine: 0x2a432c, leaf: 0x6e6a32, leaf2: 0x4c6630, trunk: 0x3f3025 }, house: [0xd4ccbe, 0xb7ae9f], roof: [0x6b3a31, 0x4a4f57] },
  autumn: { top: 0x5d9bd6, hor: 0xd6e6ef, fog: 0xc4d6e1, fogD: 0.0017, hemi: [0xe6f2ff, 0x56663a, 1.7], sun: [0xfff0d0, 2.3], sunDir: [0.5, 0.8, 0.3],
    g: { a: 0x6a8a3c, b: 0x8f9b4c, f1: 0xbf9d57, f2: 0x86663b, dirt: 0x7d6549, crater: 0x3b352b }, t: { pine: 0x2e4b2a, leaf: 0xa47a2a, leaf2: 0x6f8a2e, trunk: 0x4a3626 }, house: [0xd9d2c2, 0xb9b09c], roof: [0x8a3b2e, 0x5a5f66] },
  winter: { top: 0x8ea8bf, hor: 0xe8eef3, fog: 0xdfe6ed, fogD: 0.0021, hemi: [0xffffff, 0x9aa4ad, 1.9], sun: [0xffffff, 1.5], sunDir: [-0.4, 0.6, 0.5],
    g: { a: 0xe8eef3, b: 0xcfd9e1, f1: 0xf4f7fa, f2: 0xdde5eb, dirt: 0x8b8175, crater: 0x4e4943 }, t: { pine: 0x2a3d31, leaf: 0x6a645a, leaf2: 0x55524b, trunk: 0x3a2e25 }, house: [0xcfc8bb, 0xb3ab9d], roof: [0xe9eef2, 0xdfe5ea], snow: true },
  dusk: { top: 0x27365f, hor: 0xf3955a, fog: 0xa77363, fogD: 0.0024, hemi: [0xffcaa0, 0x2f2a36, 1.25], sun: [0xff9a55, 2.2], sunDir: [-0.9, 0.22, 0.2],
    g: { a: 0x51653a, b: 0x6e6c3d, f1: 0x8f6c40, f2: 0x5c4730, dirt: 0x5c4838, crater: 0x2b2723 }, t: { pine: 0x22351f, leaf: 0x6e4f24, leaf2: 0x4d5a22, trunk: 0x35271c }, house: [0xbfa58e, 0x9c8673], roof: [0x5e2f26, 0x40424a] },
  night: { top: 0x03050b, hor: 0x0f1a2c, fog: 0x0a101b, fogD: 0.0026, hemi: [0x5a7ab0, 0x1a1a1a, 0.95], sun: [0x8fa2d6, 0.45], sunDir: [0.3, 0.7, -0.4],
    g: { a: 0x34452a, b: 0x46502e, f1: 0x5a4c34, f2: 0x3c3226, dirt: 0x3e3429, crater: 0x1c1915 }, t: { pine: 0x1b2a1a, leaf: 0x3d3420, leaf2: 0x2c3a1c, trunk: 0x241b14 }, house: [0x8c8578, 0x6f695e], roof: [0x3c2420, 0x2c2e33], night: true }
};
const col = h => new THREE.Color().setHex(h);

/* ---------- текстури для частинок ---------- */
function radialTex(stops, size){
  const c = document.createElement('canvas'); c.width = c.height = size || 64;
  const g = c.getContext('2d'), r = c.width / 2, gr = g.createRadialGradient(r, r, 0, r, r, r);
  stops.forEach(([o, s]) => gr.addColorStop(o, s)); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.width);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const TEX = {};
/* клубчасті текстури вогню/диму на шумі (замість гладких кружечків) */
function puffTex(seed, palette, size){
  const S = size || 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data;
  const R = rng(seed), grid = []; for (let i = 0; i < 4; i++) { const n = 4 << i, a = []; for (let k = 0; k < (n + 1) * (n + 1); k++) a.push(R()); grid.push([n, a]); }
  const noise = (u, v) => { let t = 0, amp = 0.5, n2 = 0; for (const [n, a] of grid) { const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, q = (i, j) => a[Math.min(n, yi + j) * (n + 1) + Math.min(n, xi + i)]; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); t += amp * ((q(0, 0) * (1 - sx) + q(1, 0) * sx) * (1 - sy) + (q(0, 1) * (1 - sx) + q(1, 1) * sx) * sy); n2 += amp; amp *= 0.55; } return t / n2; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, dx = u - 0.5, dy = v - 0.5, r = Math.sqrt(dx * dx + dy * dy) * 2;
    const n = noise(u, v), edge = Math.max(0, 1 - r * (0.75 + n * 0.6)), a = Math.pow(edge, 0.9) * (0.55 + n * 0.75);
    const col = palette(n, r, a), i = (y * S + x) * 4;
    d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = Math.max(0, Math.min(255, a * col[3]));
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function texInit(){
  if (TEX.fire) return;
  TEX.fireV = [1, 2, 3].map(k => puffTex(k * 17, (n, r) => [255, 120 + 135 * Math.max(0, 1 - r * 1.2) * (0.6 + n * 0.4), 40 + 180 * Math.max(0, 0.6 - r) * n, 255]));
  TEX.smokeV = [4, 5, 6].map(k => puffTex(k * 23, (n) => { const v = 70 + n * 70; return [v, v * 0.97, v * 0.93, 235]; }));
  TEX.dustV = [7, 8].map(k => puffTex(k * 29, (n) => [150 + n * 40, 125 + n * 35, 95 + n * 25, 215]));
  TEX.fire = radialTex([[0, 'rgba(255,255,220,1)'], [0.25, 'rgba(255,200,80,1)'], [0.55, 'rgba(255,90,20,.7)'], [1, 'rgba(120,20,0,0)']]);
  TEX.smoke = radialTex([[0, 'rgba(90,90,90,.85)'], [0.5, 'rgba(70,70,70,.45)'], [1, 'rgba(60,60,60,0)']]);
  TEX.dust = radialTex([[0, 'rgba(150,130,100,.8)'], [0.6, 'rgba(130,115,90,.35)'], [1, 'rgba(120,100,80,0)']]);
  TEX.spark = radialTex([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,220,120,.9)'], [1, 'rgba(255,150,40,0)']], 32);
  TEX.glow = radialTex([[0, 'rgba(255,240,200,.9)'], [0.4, 'rgba(255,200,120,.25)'], [1, 'rgba(255,180,100,0)']]);
}
const loader = new THREE.TextureLoader();
const imgCache = {};
function imgTex(src){ if (!imgCache[src]) { const t = loader.load((window.RINO_SPRITES && window.RINO_SPRITES[src]) || src); t.colorSpace = THREE.SRGBColorSpace; imgCache[src] = t; } return imgCache[src]; }

/* ---------- світ ---------- */
class World {
  constructor(scene, m, env){
    this.scene = scene; this.m = m; this.env = env; this.seed = m.seed;
    this.group = new THREE.Group(); scene.add(this.group);
    this.r = rng(m.seed * 7919 + 3);
    this.roads = (m.roads || []).slice();
    this.rivers = (m.rivers || []).map(r => ({ p: r.path, w: r.w || 22 }));
    this.rails = m.rail ? [m.rail] : [];
    this.trenches = m.trenches || [];
    if (m.convoy && !m.convoy.water && !m.convoy.rail) this.roads.push(m.convoy.path);
    this.flat = [];
    this.bridges = (m.targets || []).filter(t => t.t === 'bridge').map(t => ({ x: t.x, z: t.z, c: Math.cos(t.rot || 0), s: Math.sin(t.rot || 0), top: this.lowH(t.x, t.z) - 1.8 + 4.82 }));
    (m.targets || []).forEach(t => { if (t.t !== 'bridge') this.flat.push({ x: t.x, z: t.z, r: 14 }); });
    (m.villages || []).forEach(v => this.flat.push({ x: v.x, z: v.z, r: v.r * 0.8 }));
    /* міста й села нового типу: вулиці потрібні ще до рельєфу */
    this.cityPlans = [];
    if (window.City) (m.cities || []).forEach(c => { const P = window.City.plan(c, m.seed); this.cityPlans.push(P); P.streets.forEach(st => this.roads.push(st)); this.flat.push({ x: c.x, z: c.z, r: Math.max(P.w, P.h) * (P.kind === 'city' ? 0.62 : 0.5) }); });
    this.flat.push({ x: m.start.x, z: m.start.z, r: 20 });
    (m.flats || []).forEach(f => this.flat.push({ x: f[0], z: f[1], r: f[2] }));
    this.coursePath = m.course ? [[m.start.x, m.start.z]].concat(m.course.filter(c => c.x != null).map(c => [c.x, c.z])) : null;
    this.flat.forEach(f => f.h = this.lowH(f.x, f.z));
    const r = this.r;
    this.craters = [];
    for (let i = 0; i < (m.craters || 70); i++) this.craters.push({ x: (r() - 0.5) * 1000, z: (r() - 0.5) * 1000, rad: 2.5 + r() * 4.5 });
    this.cityPlans.forEach(P => P.craters.forEach(c => this.craters.push(c)));
    this.trees = []; this.grid = new Map(); this.boxes = []; this.wires = [];
    /* ландшафт «як на Донбасі»: поля з лісосмугами, балки, терикони, ставки, сліди війни */
    this.dz = (window.Donbas && !m.noDonbas) ? new window.Donbas.Land(this) : null;
    this.fields = [];
    if (!this.dz) for (let i = 0; i < (m.noFields ? 0 : m.fieldsN != null ? m.fieldsN : 16); i++) this.fields.push({ x: (r() - 0.5) * 900, z: (r() - 0.5) * 900, w: 60 + r() * 120, h: 50 + r() * 110, a: r() * Math.PI, c: r() < 0.5 });
    this.build();
  }
  lowH(x, z){ return (fbm(x / 260, z / 260, this.seed) - 0.5) * 46 * (this.m.hilly || 1); }
  roadDist(x, z){
    let d = 1e9;
    for (const p of this.roads) for (let i = 0; i < p.length - 1; i++) d = Math.min(d, segDist(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]));
    return d;
  }
  /* тренування: дерева не ростуть на трасі, біля етапів і на просіках */
  courseBlock(x, z){
    const m = this.m;
    if ((m.trails || []).some(p => this.polyDist([p], x, z) < 3.8)) return true;
    if (!this.coursePath) return false;
    if (!m.keepTrees && this.polyDist([this.coursePath], x, z) < 8) return true;
    return m.course.some(c => c.x != null && Math.hypot(x - c.x, z - c.z) < (c.r || c.w || 4) + 4) || (m.obst || []).some(o => o.x != null && Math.hypot(x - o.x, z - o.z) < (o.k === 'crane' ? 10 + (o.jib || 0) : (o.w || o.d || 6) / 2 + 4));
  }
  polyDist(list, x, z){ let d = 1e9; for (const p of list) for (let i = 0; i < p.length - 1; i++) d = Math.min(d, segDist(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1])); return d; }
  /* відстань до краю води (від'ємна — у воді) */
  bank(x, z){ let d = 1e9; for (const r of this.rivers) d = Math.min(d, this.polyDist([r.p], x, z) - r.w / 2); return d; }
  waterY(x, z){ return this.lowH(x, z) - 1.3; }
  height(x, z){
    let h = this.lowH(x, z) + (fbm(x / 70, z / 70, this.seed + 5) - 0.5) * 7 * Math.min(1.3, (this.m.hilly || 1) + 0.3);
    if (this.dz) h = this.dz.carve(x, z, h);
    const rd = this.roadDist(x, z);
    if (rd < 16) h = lerp(h, this.lowH(x, z), smooth(16, 6, rd));
    if (this.rails.length) { const d = this.polyDist(this.rails, x, z); if (d < 14) h = lerp(h, this.lowH(x, z) + 0.6, smooth(14, 4, d)); }
    for (const f of this.flat) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + 30) h = lerp(h, f.h, smooth(f.r + 30, f.r, d)); }
    if (this.rivers.length) { const b = this.bank(x, z); if (b < 20) { h = lerp(h, this.lowH(x, z), smooth(20, 2, b)); if (b < 3) h -= 3.8 * smooth(3, -5, b); } }
    /* насип-підʼїзд до мосту: плавний пандус від устою до рівня дороги */
    for (const B of (this.bridges || [])) {
      const dx = x - B.x, dz = z - B.z, lx = Math.abs(dx * B.c - dz * B.s), lz = Math.abs(dx * B.s + dz * B.c);
      if (lx < 25.5 || lx > 75 || lz > 16) continue;
      const f = smooth(72, 31.5, lx), wl = smooth(16, 6.5, lz);
      h = lerp(h, lerp(h, B.top, f), wl);
    }
    if (this.trenches.length) { const d = this.polyDist(this.trenches, x, z); if (d < 3.4) h += d < 1.5 ? -1.5 * smooth(1.5, 0.6, d) : 0.55 * Math.sin((d - 1.5) / 1.9 * Math.PI); }
    for (const c of this.craters) { const dx = x - c.x, dz = z - c.z; const d2 = dx * dx + dz * dz; if (d2 < c.rad * c.rad) { const k = 1 - Math.sqrt(d2) / c.rad; h -= k * k * c.rad * 0.35; } }
    return h;
  }
  inField(x, z){
    for (const f of this.fields) {
      const ca = Math.cos(f.a), sa = Math.sin(f.a), lx = (x - f.x) * ca - (z - f.z) * sa, lz = (x - f.x) * sa + (z - f.z) * ca;
      if (Math.abs(lx) < f.w / 2 && Math.abs(lz) < f.h / 2) return { f, lx, lz };
    }
    return null;
  }
  build(){
    const E = this.env, g = E.g, seed = this.seed;
    /* земля */
    const S = 1400, N = this.dz ? 250 : 210, geo = new THREE.PlaneGeometry(S, S, N, N); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3);
    const cA = col(g.a), cB = col(g.b), cF1 = col(g.f1), cF2 = col(g.f2), cD = col(g.dirt), cC = col(g.crater), tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), h = this.height(x, z);
      pos.setY(i, h);
      tmp.copy(cA).lerp(cB, fbm(x / 90, z / 90, seed + 9));
      const fi = this.dz ? (this.dz.paint(x, z, tmp, E), null) : this.inField(x, z);
      if (fi) { tmp.copy(fi.f.c ? cF1 : cF2); tmp.offsetHSL(0, 0, Math.sin(fi.lz * 0.9) * 0.025); }
      const rd = this.roadDist(x, z);
      const RW = this.m.roadW || 5.5; if (rd < RW) tmp.lerp(cD, smooth(RW, RW * 0.45, rd));
      if (this.rivers.length) { const b = this.bank(x, z); if (b < 7) tmp.lerp(E.snow ? col(0xdfe6ea) : col(0xa89a72), smooth(7, 0, b) * 0.85); if (b < 0) tmp.lerp(col(0x3f4a3a), 0.6); }
      if (this.rails.length) { const d = this.polyDist(this.rails, x, z); if (d < 3.2) tmp.lerp(col(0x6f6a62), smooth(3.2, 1.6, d)); }
      if (this.trenches.length) { const d = this.polyDist(this.trenches, x, z); if (d < 3.4) tmp.lerp(col(E.snow ? 0x8b8378 : 0x5a4836), smooth(3.4, 1, d) * 0.9); }
      for (const c of (this.m.cities || [])) { const P = c._plan; if (!P) continue; const ex = Math.abs(x - c.x) - P.w / 2, ez = Math.abs(z - c.z) - P.h / 2, e = Math.max(ex, ez); if (e < 25) tmp.lerp(P.kind === 'city' ? col(E.snow ? 0xb9bcbd : 0x77705f) : col(E.snow ? 0xd3d6d4 : 0x6f6a48), smooth(25, -10, e) * (P.kind === 'city' ? 0.75 : 0.35) * (0.75 + fbm(x / 9, z / 9, seed + 31) * 0.5)); }
      for (const c of this.craters) { const d = Math.hypot(x - c.x, z - c.z); if (d < c.rad * 1.3) tmp.lerp(cC, smooth(c.rad * 1.3, c.rad * 0.4, d) * 0.85); }
      tmp.offsetHSL(0, 0, (hash2(i, 7, seed) - 0.5) * 0.04);
      tmp.multiplyScalar(1.17);
      colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const LT = window.Look.tex; LT.ground.repeat.set(S / 7, S / 7);
    this.ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, map: LT.ground }));
    this.ground.receiveShadow = true;
    this.group.add(this.ground);

    /* будинки */
    const houseMat = [new THREE.MeshLambertMaterial({ color: E.house[0], map: LT.plaster }), new THREE.MeshLambertMaterial({ color: E.house[1], map: LT.plaster })];
    const roofMat = [new THREE.MeshLambertMaterial({ color: E.roof[0], map: LT.roof }), new THREE.MeshLambertMaterial({ color: E.roof[1], map: LT.roof })];
    const ruinMat = new THREE.MeshLambertMaterial({ color: 0x8a837a, map: LT.plaster }), winMat = new THREE.MeshLambertMaterial({ color: E.night ? 0x2a2418 : 0x1b2026 }), frameMat = new THREE.MeshLambertMaterial({ color: 0xe8e4da });
    const rubbleMat = new THREE.MeshLambertMaterial({ color: 0x77706a, map: LT.plaster });
    const addS = m => { m.castShadow = true; m.receiveShadow = true; this.group.add(m); return m; };
    const r = this.r;
    for (const v of (this.m.villages || [])) {
      let placed = 0, tries = 0;
      while (placed < v.n && tries++ < 200) {
        const a = r() * Math.PI * 2, d = r() * v.r, x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d;
        const w = 7 + r() * 4, l = 8 + r() * 5, hh = 4 + r() * 1.5, rot = r() < 0.5;
        const sx = rot ? l : w, sz = rot ? w : l;
        if (this.boxes.some(b => x + sx / 2 + 4 > b.x0 && x - sx / 2 - 4 < b.x1 && z + sz / 2 + 4 > b.z0 && z - sz / 2 - 4 < b.z1)) continue;
        if (this.roadDist(x, z) < Math.max(sx, sz) / 2 + 5) continue;
        if ((this.m.targets || []).some(t => Math.hypot(t.x - x, t.z - z) < 22)) continue;
        const y = this.height(x, z), ruined = r() < 0.35;
        if (window.City) { window.City.villageHouse(this, E, x, y - 0.25, z, sx, sz, r() < 0.5 ? 0 : Math.PI, ruined || r() < (this.m.ruin || 0)); placed++; continue; }
        const body = new THREE.Mesh(new THREE.BoxGeometry(sx, ruined ? hh * (0.4 + r() * 0.4) : hh, sz), ruined ? ruinMat : houseMat[placed % 2]);
        body.position.set(x, y + body.geometry.parameters.height / 2 - 0.3, z); addS(body);
        let top = body.geometry.parameters.height;
        // вікна і двері на довгих стінах
        const bh = body.geometry.parameters.height, nw = Math.floor(Math.max(sx, sz) / 3.2);
        for (const side of [-1, 1]) for (let k = 0; k < nw; k++) {
          const off = (k - (nw - 1) / 2) * 3.2, wy = y + Math.min(bh - 1.2, 2.2);
          if (ruined && wy > y + bh - 0.6) continue;
          const door = side > 0 && k === 0 && !ruined;
          const wg = new THREE.BoxGeometry(sx >= sz ? 1.1 : 0.12, door ? 2 : 1.1, sx >= sz ? 0.12 : 1.1);
          const wm = new THREE.Mesh(wg, door ? frameMat : winMat);
          if (sx >= sz) wm.position.set(x + off, door ? y + 0.8 : wy, z + side * (sz / 2 + 0.03)); else wm.position.set(x + side * (sx / 2 + 0.03), door ? y + 0.8 : wy, z + off);
          if (door) wm.material = new THREE.MeshLambertMaterial({ color: 0x5a3c26 });
          this.group.add(wm);
        }
        if (!ruined) {
          const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(sx, sz) * 0.72, 3.2, 4, 1), roofMat[(placed >> 1) % 2]);
          roof.rotation.y = Math.PI / 4; roof.scale.set(sx / Math.max(sx, sz), 1, sz / Math.max(sx, sz));
          roof.position.set(x, y + hh + 1.3, z); addS(roof); top += 3;
          const ch = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.6, 0.7), ruinMat); ch.position.set(x + sx * 0.2, y + hh + 2, z - sz * 0.15); addS(ch);
        } else {
          for (let k = 0; k < 7; k++) { const rb = new THREE.Mesh(new THREE.BoxGeometry(0.6 + r() * 1.4, 0.4 + r() * 0.8, 0.6 + r() * 1.2), rubbleMat); rb.position.set(x + (r() - 0.5) * (sx + 4), y + 0.2, z + (r() - 0.5) * (sz + 4)); rb.rotation.set(r(), r() * 3, r()); addS(rb); }
        }
        this.boxes.push({ x0: x - sx / 2, x1: x + sx / 2, z0: z - sz / 2, z1: z + sz / 2, y1: y + top - 0.3 });
        placed++;
      }
    }

    if (window.City) { window.City.flushVillages(this); (this.m.cities || []).forEach(c => window.City.build(this, c, E)); }

    /* лінії електропередач */
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x5a4a3a });
    const wireMat = new THREE.LineBasicMaterial({ color: E.night ? 0x6b7a8f : 0x1d1d1d });
    for (const L of (this.m.lines || [])) {
      const [x1, z1, x2, z2] = L, len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(2, Math.round(len / 48));
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const x = lerp(x1, x2, i / n), z = lerp(z1, z2, i / n), y = this.height(x, z);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 11, 5), poleMat); pole.position.set(x, y + 5.5, z); this.group.add(pole);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 3), poleMat); bar.position.set(x, y + 10.3, z);
        bar.rotation.y = -Math.atan2(z2 - z1, x2 - x1); this.group.add(bar);
        const tops = [-1.3, 1.3].map(o => { const a = Math.atan2(z2 - z1, x2 - x1) + Math.PI / 2; return new V3(x + Math.cos(a) * o, y + 10.4, z + Math.sin(a) * o); });
        if (prev) tops.forEach((p, k) => {
          const a = prev[k], pts = [];
          for (let s = 0; s <= 8; s++) { const t = s / 8, sag = Math.sin(Math.PI * t) * 1.2; pts.push(new V3(lerp(a.x, p.x, t), lerp(a.y, p.y, t) - sag, lerp(a.z, p.z, t))); }
          this.group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
          this.wires.push({ a: a.clone().setY(a.y - 0.6), b: p.clone().setY(p.y - 0.6) });
        });
        prev = tops;
        this.trees.push({ x, z, r: 0.6, h: y + 11 }); this.addGrid(this.trees.length - 1);
      }
    }

    /* дерева */
    const forced = this.m.forests || [];
    const cand = [];
    for (let x = -560; x < 560; x += 8) for (let z = -560; z < 560; z += 8) {
      const jx = x + (hash2(x, z, seed + 1) - 0.5) * 7, jz = z + (hash2(x, z, seed + 2) - 0.5) * 7;
      const fo = this.m.forest || 1; const dzT = this.dz ? 0.06 : 0;
      let p = fbm(jx / 170, jz / 170, seed + 3) > 0.57 + dzT - (fo - 1) * 0.06 ? Math.min(0.85, 0.55 * fo) : (this.dz ? 0.004 : 0.018) * fo;
      if (this.dz) { const bd = this.dz.balkaDist(jx, jz); if (bd < 0.75) p = Math.max(p, 0.5 * (1 - bd)); if (this.dz.onHeap(jx, jz, 0.85) || this.dz.inPond(jx, jz, 3)) continue; }
      for (const f of forced) if (Math.hypot(jx - f[0], jz - f[1]) < f[2]) p = 0.6;
      if (hash2(x, z, seed + 4) > p) continue;
      if (this.roadDist(jx, jz) < 8 || this.inField(jx, jz)) continue;
      if (this.rivers.length && this.bank(jx, jz) < 6) continue;
      if (this.rails.length && this.polyDist(this.rails, jx, jz) < 8) continue;
      if (this.trenches.length && this.polyDist(this.trenches, jx, jz) < 5) continue;
      if (this.flat.some(f => Math.hypot(jx - f.x, jz - f.z) < f.r + 5)) continue;
      if ((this.m.gates || []).some(g => g.x != null && Math.hypot(jx - g.x, jz - g.z) < (g.r || 4) + 1.2)) continue;
      if (this.courseBlock(jx, jz)) continue;
      if (this.boxes.some(b => jx > b.x0 - 3 && jx < b.x1 + 3 && jz > b.z0 - 3 && jz < b.z1 + 3)) continue;
      cand.push([jx, jz]);
      if (cand.length > (this.dz ? 1600 : 3400) * (this.m.treesK || 1)) break;
    }
    /* лісосмуги (живі та посічені) */
    let deadList = [];
    if (this.dz) {
      const ok = (x, z) => !(this.roadDist(x, z) < 7 || (this.rivers.length && this.bank(x, z) < 6) || (this.rails.length && this.polyDist(this.rails, x, z) < 8) || (this.trenches.length && this.polyDist(this.trenches, x, z) < 4) || this.flat.some(f => Math.hypot(x - f.x, z - f.z) < f.r + 4) || this.boxes.some(b => x > b.x0 - 3 && x < b.x1 + 3 && z > b.z0 - 3 && z < b.z1 + 3) || this.dz.onHeap(x, z, 0.85) || this.dz.inPond(x, z, 3));
      const lt = this.dz.lineTrees(Math.round(4600 * (this.m.treesK || (this.m.quality === 'high' ? 1 : 0.55))), (x, z) => ok(x, z) && !this.courseBlock(x, z));
      lt.forEach(t => (t[2] ? deadList : cand).push([t[0], t[1], 1]));
    }
    const L = window.Look;
    if (!L.geo) L.geo = { trunk: L.trunkGeo(), pine: L.pineGeo(), leaf: L.leafGeo() };
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), SC = new V3(), P = new V3(), C = new THREE.Color();
    if (window.Props && window.Props.has('tree_birch') && !this.m.oldTrees) {
      /* справжні моделі дерев: сосни (ліси), листяні й тополі (лісосмуги), голі дерева взимку й посічені */
      const PR = window.Props, snow = !!E.snow, autumn = (this.m.env === 'autumn' || this.m.env === 'dusk');
      const pick = (line, h) => {
        if (line) return snow ? (h < 0.6 ? 'wtree3' : h < 0.8 ? 'wtree1' : 'wtree2') : (h < 0.62 ? 'tree_birch' : h < 0.82 ? 'poplar' : h < 0.92 ? 'bush1' : 'tree_card2');
        return h < 0.22 ? 'tree_card1' : h < 0.42 ? 'tree_card3' : h < 0.56 ? 'tree_oak' : h < 0.68 ? 'tree_wide' : h < 0.78 ? 'tree_small' : snow ? 'wtree3' : 'tree_birch';
      };
      const lists = {};
      cand.forEach(([x, z, line], i) => { const t = pick(line, hash2(i, 5, seed)); (lists[t] = lists[t] || []).push([x, z, i]); });
      deadList.forEach(([x, z], i) => (lists.__dead = lists.__dead || []).push([x, z, i]));
      const leafCol = (i) => { C.setHex(snow ? 0x8a8a80 : hash2(i, 19, seed) < 0.5 ? E.t.leaf : E.t.leaf2).multiplyScalar(snow ? 1 : 1.9).offsetHSL(0, 0, (hash2(i, 13, seed) - 0.5) * 0.08); if (autumn && hash2(i, 21, seed) < 0.35) C.offsetHSL(-0.03, 0.1, 0.03); return C; };
      for (const [type, list] of Object.entries(lists)) {
        const name = type === '__dead' ? 'wtree3' : type, parts = PR.parts(name); if (!parts) continue;
        const box = PR.size(name), hgt = box.max.y, rad = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 0.32;
        const meshes = parts.map(p => { const im = new THREE.InstancedMesh(p.geometry, p.material, list.length); im.castShadow = true; im.receiveShadow = true; return im; });
        list.forEach(([x, z, i], k) => {
          const dead = type === '__dead', y = this.height(x, z);
          const s = dead ? 0.45 + hash2(i, 23, seed) * 0.4 : (type === 'poplar' ? 0.75 : 0.8) + hash2(i, 3, seed) * 0.45;
          Q.setFromAxisAngle(new V3(0, 1, 0), hash2(i, 9, seed) * 6.28); SC.set(s, s * (0.9 + hash2(i, 11, seed) * 0.25), s); P.set(x, y - 0.15, z);
          M.compose(P, Q, SC);
          meshes.forEach((im, pi) => { im.setMatrixAt(k, M); if (parts[pi].material.userData.leaf) im.setColorAt(k, dead ? C.setHex(0x3a332c) : leafCol(i)); else if (dead) im.setColorAt(k, C.setHex(0x4a4038)); });
          this.trees.push({ x, z, r: Math.max(0.5, rad * s), h: y + hgt * s * 0.95 }); this.addGrid(this.trees.length - 1);
        });
        meshes.forEach(im => { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; this.group.add(im); });
      }
      /* повалені стовбури біля посічених смуг */
      if (deadList.length && PR.has('log')) {
        const lp = PR.parts('log'), n = Math.min(160, Math.floor(deadList.length / 3)), ims = lp.map(p => new THREE.InstancedMesh(p.geometry, p.material, n));
        for (let k = 0; k < n; k++) { const [x, z] = deadList[(k * 3) % deadList.length]; const s = 0.5 + hash2(k, 51, seed) * 0.5; Q.setFromAxisAngle(new V3(0, 1, 0), hash2(k, 53, seed) * 6.28); SC.set(s, s, s); P.set(x + 2, this.height(x + 2, z) - 0.1, z); M.compose(P, Q, SC); ims.forEach(im => im.setMatrixAt(k, M)); }
        ims.forEach(im => { im.castShadow = im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; this.group.add(im); });
      }
      this.details();
      return;
    }
    const nT = cand.length;
    const trunks = new THREE.InstancedMesh(L.geo.trunk, new THREE.MeshLambertMaterial({ color: E.t.trunk, map: LT.bark }), nT);
    const pines = new THREE.InstancedMesh(L.geo.pine, new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }), nT);
    const leafs = new THREE.InstancedMesh(L.geo.leaf, new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }), nT);
    let np = 0, nl = 0;
    cand.forEach(([x, z, line], i) => {
      const y = this.height(x, z), s = (line ? 0.85 : 0.8) + hash2(i, 3, seed) * 0.7, pine = hash2(i, 5, seed) < (line ? 0.1 : E.snow ? 0.8 : 0.55);
      Q.setFromAxisAngle(new V3(0, 1, 0), hash2(i, 9, seed) * 6.28); SC.set(s, s * (0.9 + hash2(i, 11, seed) * 0.3), s); P.set(x, y - 0.2, z);
      M.compose(P, Q, SC); trunks.setMatrixAt(i, M);
      if (pine) { pines.setMatrixAt(np, M); C.setHex(E.t.pine).offsetHSL(0, 0, (hash2(i, 13, seed) - 0.5) * 0.06); if (E.snow) C.lerp(col(0xe4ebf0), 0.06 + hash2(i, 17, seed) * 0.12); pines.setColorAt(np++, C); }
      else { leafs.setMatrixAt(nl, M); C.setHex(hash2(i, 19, seed) < 0.5 ? E.t.leaf : E.t.leaf2).offsetHSL(0, 0, (hash2(i, 13, seed) - 0.5) * 0.08); leafs.setColorAt(nl++, C); }
      this.trees.push({ x, z, r: 1.3 * s, h: y + 7.5 * s }); this.addGrid(this.trees.length - 1);
    });
    pines.count = np; leafs.count = nl;
    if (deadList.length) {
      /* посічені обстрілами дерева: голі стовбури-обрубки */
      const dead = new THREE.InstancedMesh(L.geo.trunk, new THREE.MeshLambertMaterial({ color: E.snow ? 0x3a3530 : 0x2e2924, map: LT.bark }), deadList.length);
      deadList.forEach(([x, z], i) => {
        const y = this.height(x, z), s = 0.7 + hash2(i, 23, seed) * 0.5, hgt = 0.35 + hash2(i, 29, seed) * 0.9;
        Q.setFromEuler(new THREE.Euler((hash2(i, 31, seed) - 0.5) * 0.5, hash2(i, 37, seed) * 6.28, (hash2(i, 41, seed) - 0.5) * 0.5)); SC.set(s, s * hgt, s); P.set(x, y - 0.2, z);
        M.compose(P, Q, SC); dead.setMatrixAt(i, M);
        this.trees.push({ x, z, r: 0.5 * s, h: y + 5 * s * hgt }); this.addGrid(this.trees.length - 1);
      });
      dead.instanceMatrix.needsUpdate = true; dead.castShadow = dead.receiveShadow = true; this.group.add(dead);
    }
    [trunks, pines, leafs].forEach(m => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.castShadow = true; m.receiveShadow = true; this.group.add(m); });
    this.details();
  }
  /* вода, рейки, їжаки, згоріла техніка, трава */
  details(){
    const E = this.env, L = window.Look, LT = L.tex, r = this.r, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), SC = new V3(1, 1, 1), P = new V3();
    this.water = [];
    for (const rv of this.rivers) {
      const pts = [], P0 = rv.p;
      for (let i = 0; i < P0.length - 1; i++) { const [ax, az] = P0[i], [bx, bz] = P0[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 5); for (let k = 0; k < n; k++) pts.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n, -(bz - az) / l, (bx - ax) / l]); }
      const last = P0[P0.length - 1], pl = P0[P0.length - 2], ll = Math.hypot(last[0] - pl[0], last[1] - pl[1]); pts.push([last[0], last[1], -(last[1] - pl[1]) / ll, (last[0] - pl[0]) / ll]);
      const pos = [], uv = [], idx = [], hw = rv.w / 2 + 4;
      pts.forEach(([x, z, nx, nz], i) => { const y = this.waterY(x, z); pos.push(x + nx * hw, y, z + nz * hw, x - nx * hw, y, z - nz * hw); uv.push(0, i * 0.25, 1.5, i * 0.25); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const tx = LT.water.clone(); tx.needsUpdate = true; tx.repeat.set(1, 1);
      const ice = E.snow;
      const mat = new THREE.MeshStandardMaterial({ color: ice ? 0xbfd2de : E.night ? 0x1a2630 : E.sunDir[1] < 0.3 ? 0x5a5e6a : 0x3f6272, map: tx, roughness: ice ? 0.35 : 0.08, metalness: ice ? 0.1 : 0.45, transparent: !ice, opacity: 0.9, side: THREE.DoubleSide });
      const w = new THREE.Mesh(g, mat); w.receiveShadow = true; this.group.add(w); this.water.push({ tx, ice });
    }
    /* залізниця */
    for (const rl of this.rails) {
      const sl = []; const railMat = new THREE.MeshStandardMaterial({ color: 0x5a5550, map: LT.rust, roughness: 0.5, metalness: 0.6 });
      for (let i = 0; i < rl.length - 1; i++) {
        const [ax, az] = rl[i], [bx, bz] = rl[i + 1], l = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax), nx = -(bz - az) / l, nz = (bx - ax) / l;
        for (let k = 0; k < l; k += 1.3) sl.push([ax + (bx - ax) * k / l, az + (bz - az) * k / l, ang]);
        const n = Math.ceil(l / 12);
        for (let k = 0; k < n; k++) for (const o of [-0.75, 0.75]) {
          const x1 = ax + (bx - ax) * k / n, z1 = az + (bz - az) * k / n, x2 = ax + (bx - ax) * (k + 1) / n, z2 = az + (bz - az) * (k + 1) / n;
          const y1 = this.height(x1, z1), y2 = this.height(x2, z2), len = Math.hypot(x2 - x1, z2 - z1);
          const rail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.05, 0.16, 0.09), railMat);
          rail.position.set((x1 + x2) / 2 + nx * o, (y1 + y2) / 2 + 0.42, (z1 + z2) / 2 + nz * o); rail.rotation.y = -ang; rail.rotation.z = Math.atan2(y2 - y1, len); this.group.add(rail);
        }
      }
      const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.16, 2.5), new THREE.MeshLambertMaterial({ color: 0x4a3a2c, map: LT.wood }), sl.length);
      sl.forEach(([x, z, a], i) => { Q.setFromAxisAngle(new V3(0, 1, 0), -a); P.set(x, this.height(x, z) + 0.3, z); M.compose(P, Q, SC); sleepers.setMatrixAt(i, M); });
      sleepers.receiveShadow = true; this.group.add(sleepers);
    }
    /* протитанкові «їжаки» вздовж окопів */
    if (this.trenches.length) {
      if (!L.geo.hedge) L.geo.hedge = L.hedgehogGeo();
      const list = [];
      for (const tr of this.trenches) for (let i = 0; i < tr.length - 1; i++) { const [ax, az] = tr[i], [bx, bz] = tr[i + 1], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l; for (let k = 6; k < l; k += 9) list.push([ax + (bx - ax) * k / l + nx * 9, az + (bz - az) * k / l + nz * 9]); }
      const HP = window.Props && window.Props.has('hedgehog') ? window.Props.parts('hedgehog') : null;
      const hhs = HP ? HP.map(p => new THREE.InstancedMesh(p.geometry, p.material, list.length)) : [new THREE.InstancedMesh(L.geo.hedge, new THREE.MeshStandardMaterial({ color: 0x6d6a64, map: LT.rust, roughness: 0.6, metalness: 0.5, vertexColors: true }), list.length)];
      list.forEach(([x, z], i) => { Q.setFromAxisAngle(new V3(0, 1, 0), r() * 6); P.set(x, this.height(x, z) - 0.1, z); M.compose(P, Q, SC); hhs.forEach(hh => hh.setMatrixAt(i, M)); this.trees.push({ x, z, r: 1.3, h: P.y + 1.8 }); this.addGrid(this.trees.length - 1); });
      hhs.forEach(hh => { hh.castShadow = hh.receiveShadow = true; this.group.add(hh); });
    }
    /* згоріла техніка на дорогах */
    const nw = this.m.wrecks != null ? this.m.wrecks : 5;
    for (let i = 0; i < nw && this.roads.length; i++) {
      const rp = this.roads[i % this.roads.length], k = Math.floor(r() * (rp.length - 1)), t = r(), x = rp[k][0] + (rp[k + 1][0] - rp[k][0]) * t + (r() - 0.5) * 8, z = rp[k][1] + (rp[k + 1][1] - rp[k][1]) * t + (r() - 0.5) * 8;
      if (Math.hypot(x - this.m.start.x, z - this.m.start.z) < 60) continue;
      const v = makeVehicle(['tank', 'bmp', 'truck'][i % 3]); v.g.position.set(x, this.height(x, z) - 0.15, z); v.g.rotation.set((r() - 0.5) * 0.15, r() * 6, (r() - 0.5) * 0.2);
      v.g.traverse(o => { if (o.material && o.material.color) { o.material.color.setHex(0x3a3530); o.material.map = null; o.material.roughness = 1; } });
      if (v.g.userData.turret) { v.g.userData.turret.position.x += 2; v.g.userData.turret.rotation.z = 0.4; }
      this.group.add(v.g); this.trees.push({ x, z, r: 3.2, h: this.height(x, z) + 2.5 }); this.addGrid(this.trees.length - 1);
    }
    /* кущі трави (висока якість, не взимку) */
    if ((this.m.grass != null ? this.m.grass : this.m.quality === 'high') && !E.snow) {
      if (!L.geo.tuft) L.geo.tuft = L.tuftGeo();
      const n = 7000, tu = new THREE.InstancedMesh(L.geo.tuft, new THREE.MeshLambertMaterial({ map: LT.grass, alphaTest: 0.4, vertexColors: true }), n);
      const C = new THREE.Color(); let c = 0;
      for (let i = 0; i < n * 2 && c < n; i++) {
        const x = (r() - 0.5) * 900, z = (r() - 0.5) * 900;
        if (this.roadDist(x, z) < 5 || (this.rivers.length && this.bank(x, z) < 2)) continue;
        const s = 0.8 + r() * 1.2; Q.setFromAxisAngle(new V3(0, 1, 0), r() * 6); P.set(x, this.height(x, z) - 0.05, z); SC.set(s, s * (0.7 + r() * 0.6), s); M.compose(P, Q, SC); tu.setMatrixAt(c, M);
        C.setHex(r() < 0.5 ? E.g.a : E.g.b).multiplyScalar(0.9 + r() * 0.4); tu.setColorAt(c++, C);
      }
      tu.count = c; tu.instanceMatrix.needsUpdate = true; tu.instanceColor.needsUpdate = true; this.group.add(tu);
      SC.set(1, 1, 1);
    }
    if (this.dz) this.dz.decor();
  }
  tick(dt){ for (const w of (this.water || [])) if (!w.ice) { w.tx.offset.y -= dt * 0.04; w.tx.offset.x = Math.sin(performance.now() / 3000) * 0.02; } }
  addGrid(i){ const t = this.trees[i], k = Math.floor(t.x / 16) + ',' + Math.floor(t.z / 16); if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(i); }
  /* перевірка зіткнення: повертає опис перешкоди або null */
  collide(p, rad){
    const h = this.height(p.x, p.z);
    if (p.y < h + 0.6) return 'земля';
    const cx = Math.floor(p.x / 16), cz = Math.floor(p.z / 16);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const L = this.grid.get((cx + i) + ',' + (cz + j)); if (!L) continue;
      for (const k of L) { const t = this.trees[k]; if (p.y < t.h && Math.hypot(p.x - t.x, p.z - t.z) < t.r + rad) return 'дерево'; }
    }
    for (const b of this.boxes) if (p.x > b.x0 - rad && p.x < b.x1 + rad && p.z > b.z0 - rad && p.z < b.z1 + rad && p.y < b.y1 + (b.y0 != null ? rad : 0) && (b.y0 == null || p.y > b.y0 - rad)) {
      if (!b.o) return b.what || 'будинок';
      const dx = p.x - b.x, dz = p.z - b.z, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;   // орієнтована стіна
      if (lx > b.lx0 - rad && lx < b.lx1 + rad && lz > b.lz0 - rad && lz < b.lz1 + rad) return 'будинок';
    }
    for (const w of this.wires) if (distPointSeg(p, w.a, w.b) < 0.7 + rad * 0.5) return 'дроти';
    if (this.dz && this.dz.hitNet(p, rad)) return 'сітка';
    return null;
  }
  dispose(){
    this.scene.remove(this.group);
    const keep = new Set(Object.values(window.Look.geo || {}));
    this.group.traverse(o => { if (o.geometry && !keep.has(o.geometry) && !o.geometry.userData.keep) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); });
  }
}
const _ab = new V3(), _ap = new V3();
function distPointSeg(p, a, b){ _ab.subVectors(b, a); _ap.subVectors(p, a); const t = clamp(_ap.dot(_ab) / _ab.lengthSq(), 0, 1); return _ap.sub(_ab.multiplyScalar(t)).length(); }

/* ---------- ворожа техніка ---------- */
const ENEMY = 0x4c5a38, ENEMY2 = 0x3c4630, DARK = 0x23261f;
const LT = () => window.Look.tex;
function smat(c, o){ return new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0.12 }, o || {})); }
function sh(m){ m.castShadow = true; m.receiveShadow = true; return m; }
function box(w, h, d, c, x, y, z, map){ const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), smat(map ? 0xffffff : c, map ? { map } : null))); if (map) m.material.color.setHex(c); m.position.set(x || 0, y || 0, z || 0); return m; }
function cyl(r1, r2, h, c, seg, map){ const m = sh(new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg || 8), smat(c, map ? { map } : null))); return m; }
function wheel(r, w, x, y, z){ const m = cyl(r, r, w, 0x1d1e1a, 12); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); m.material.roughness = 0.95; return m; }
function profile(pts, depth, c, map){
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => s.lineTo(p[0], p[1])); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.25, uv.getY(i) * 0.25);
  return sh(new THREE.Mesh(g, smat(0xffffff, { map })));
}
function zmark(x, y, z, s, ry){ const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshStandardMaterial({ map: LT().z, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, y, z); m.rotation.y = ry || 0; return m; }
function makeVehicle(type){
  if (window.Vehicles && window.Vehicles.has(type)) return window.Vehicles.make(type);
  const g = new THREE.Group(), T = LT(); let hot = [];
  if (type === 'tank' || type === 'bmp') {
    const big = type === 'tank', W = big ? 3.3 : 3.0;
    const hull = profile(big ? [[-3.5, 0.55], [3.0, 0.55], [3.75, 1.15], [3.2, 1.75], [-3.4, 1.75], [-3.65, 1.25]] : [[-3.1, 0.6], [2.3, 0.6], [3.2, 1.15], [2.0, 1.9], [-3.0, 1.9], [-3.2, 1.4]], W - 0.5, 0xffffff, T.camo);
    g.add(hull); hot.push(hull);
    for (const s of [-1, 1]) {
      g.add(box(big ? 7.1 : 6.3, 0.75, 0.62, 0x22231e, big ? 0 : -0.3, 0.5, s * (W / 2 - 0.3)));
      for (let i = 0; i < 6; i++) g.add(wheel(0.4, 0.66, (big ? -2.7 : -2.8) + i * (big ? 1.08 : 0.95), 0.45, s * (W / 2 - 0.3)));
      g.add(box(big ? 7.0 : 6.1, 0.08, 0.75, 0x3f4a2e, big ? 0 : -0.3, 0.98, s * (W / 2 - 0.3)));
      g.add(zmark(big ? -0.6 : -0.4, 1.25, s * (W / 2 - 0.24), 1.05, s > 0 ? 0 : Math.PI));
    }
    const tur = new THREE.Group(); tur.position.set(big ? -0.4 : 0.4, big ? 1.75 : 1.9, 0);
    const dome = sh(new THREE.Mesh(new THREE.SphereGeometry(big ? 1.55 : 0.85, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), smat(0xffffff, { map: T.camo })));
    dome.scale.set(1.15, big ? 0.55 : 0.7, 1); tur.add(dome);
    const gun = cyl(0.1, 0.13, big ? 5.4 : 2.6, 0x2b2d27, 8); gun.rotation.z = Math.PI / 2; gun.position.set(big ? 3.6 : 1.9, big ? 0.45 : 0.35, 0); tur.add(gun);
    if (big) { const mz = cyl(0.17, 0.17, 0.55, 0x222, 8); mz.rotation.z = Math.PI / 2; mz.position.set(6.2, 0.45, 0); tur.add(mz); for (let i = 0; i < 6; i++) tur.add(box(0.5, 0.25, 0.55, 0x4a5236, 1.25, 0.45, -1.4 + i * 0.56)); }
    const hatch = cyl(0.3, 0.3, 0.25, 0x3b4430, 10); hatch.position.set(-0.4, big ? 0.85 : 0.65, 0.5); tur.add(hatch);
    g.add(tur); g.userData.turret = tur;
    const eng = box(1.6, 0.08, W - 0.9, 0x2c2c28, -2.4, (big ? 1.75 : 1.9) + 0.03, 0); g.add(eng); hot.push(eng);
  } else if (type === 'truck' || type === 'mlrs') {
    for (const x of [-2.3, -1.1, 2.2]) for (const z of [-1.05, 1.05]) g.add(wheel(0.55, 0.42, x, 0.55, z));
    g.add(box(6.8, 0.35, 1.6, 0x24251f, 0, 0.95, 0));
    const cab = box(1.9, 1.7, 2.4, 0xffffff, 2.45, 2.0, 0, T.camo); g.add(cab); hot.push(cab);
    g.add(box(1.0, 0.9, 2.3, 0xffffff, 3.75, 1.45, 0, T.camo));
    const glass = box(0.08, 0.7, 2.1, 0x1a2228, 3.42, 2.4, 0); glass.material.roughness = 0.15; glass.material.metalness = 0.6; g.add(glass);
    for (const s of [-1, 1]) g.add(zmark(2.4, 2.0, s * 1.21, 0.9, s > 0 ? 0 : Math.PI));
    if (type === 'truck') {
      g.add(box(4.3, 0.3, 2.5, 0x4c5638, -0.9, 1.3, 0));
      const tg = new THREE.Group(); const t2 = sh(new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 4.2, 14, 1, false, -Math.PI / 2, Math.PI), smat(0x6b7150, { roughness: 1, side: THREE.DoubleSide })));
      t2.rotation.z = Math.PI / 2; tg.add(t2); tg.position.set(-0.9, 1.45, 0); g.add(tg);
      g.add(box(4.2, 1.0, 2.5, 0x5e6646, -0.9, 1.95, 0));
    } else {
      const rack = new THREE.Group(); rack.position.set(-1.2, 1.7, 0); rack.rotation.z = 0.36;
      rack.add(box(4.4, 1.3, 2.2, 0xffffff, 0, 0.65, 0, T.camo));
      const tubes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 8), smat(0x0d0d0d), 20);
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), Math.PI / 2);
      let k = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { M.compose(new V3(2.22, 0.2 + i * 0.3, -0.9 + j * 0.45), Q, new V3(1, 1, 1)); tubes.setMatrixAt(k++, M); }
      rack.add(tubes); g.add(rack);
    }
  } else if (type === 'shahed') {
    const c = 0x9a9b92;
    const body = cyl(0.3, 0.24, 3.4, c, 10); body.rotation.z = Math.PI / 2; g.add(body);
    const nose = sh(new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), smat(c))); nose.rotation.z = -Math.PI / 2; nose.position.x = 1.7; g.add(nose);
    const s2 = new THREE.Shape(); s2.moveTo(1.1, 0); s2.lineTo(-1.6, 1.95); s2.lineTo(-1.75, 1.95); s2.lineTo(-1.7, -1.95); s2.lineTo(-1.6, -1.95); s2.lineTo(1.1, 0);
    const wing = sh(new THREE.Mesh(new THREE.ExtrudeGeometry(s2, { depth: 0.06, bevelEnabled: false }), smat(0x8d8e86))); wing.rotation.x = -Math.PI / 2; wing.position.y = 0.05; g.add(wing);
    for (const z of [-1.85, 1.85]) g.add(box(0.55, 0.75, 0.05, 0x7b7c75, -1.55, 0.3, z));
    const eng = cyl(0.2, 0.22, 0.5, 0x2e2e2e, 10); eng.rotation.z = Math.PI / 2; eng.position.x = -1.95; g.add(eng); hot.push(eng);
    const prop = box(0.05, 1.2, 0.12, 0x111111, -2.25, 0, 0); g.add(prop); g.userData.prop = prop;
  } else if (type === 'hq') {
    g.add(box(9, 1.6, 7, 0x6f6548, 0, 0.8, 0, T.bags));
    for (let i = 0; i < 9; i++) { const l = cyl(0.32, 0.32, 7.6, 0x5a4330, 8, T.bark); l.rotation.x = Math.PI / 2; l.position.set(-4 + i, 1.9, 0); g.add(l); }
    const net = box(10, 0.15, 8, 0x55613c, 0, 2.3, 0, T.camo); g.add(net); hot.push(net);
    const ant = cyl(0.06, 0.09, 7, 0x777777, 5); ant.position.set(3.5, 5.5, 2.5); g.add(ant);
    for (let i = 0; i < 4; i++) g.add(box(1.2, 0.8, 0.9, 0xb0956a, -5.6, 0.4, -2.5 + i * 1.5, T.wood));
  } else if (type === 'boat') {
    const hull = profile([[-3.2, 0], [2.4, 0], [3.6, 0.9], [-3.3, 0.9]], 2.2, 0xffffff, T.camo); g.add(hull); hot.push(hull);
    g.add(box(1.6, 1.0, 1.7, 0xffffff, -0.6, 1.4, 0, T.camo));
    const gl = box(0.06, 0.45, 1.5, 0x1a2228, 0.22, 1.55, 0); gl.material.roughness = 0.15; gl.material.metalness = 0.6; g.add(gl);
    const mot = box(0.5, 0.9, 0.5, 0x222222, -3.4, 0.6, 0); g.add(mot); hot.push(mot);
    const mg = cyl(0.05, 0.05, 1.4, 0x222222, 5); mg.rotation.z = Math.PI / 2; mg.position.set(1.6, 1.3, 0); g.add(mg);
    for (const s of [-1, 1]) g.add(zmark(-0.5, 0.5, s * 1.12, 0.6, s > 0 ? 0 : Math.PI));
  } else if (type === 'bridge') {
    /* залізобетонний балковий міст: 3 прольоти на опорах, балки під настилом, тротуари, огорожі, ліхтарі */
    const L = 54, Wd = 9, SP = [-27, -9, 9, 27], conc = 0x9a978f, dark = 0x6d6a63;
    const spans = [];
    for (let k = 0; k < 3; k++) {
      const sp = new THREE.Group(), x0 = SP[k], x1 = SP[k + 1], cx = (x0 + x1) / 2, ln = x1 - x0 - 0.2;
      sp.position.set(cx, 0, 0); sp.userData.span = k;
      const deck = box(ln, 0.35, Wd, conc, 0, 4.55, 0, T.plaster); sp.add(deck); if (k === 1) hot.push(deck);
      sp.add(box(ln, 0.08, Wd - 3.2, 0x3a3a38, 0, 4.76, 0));                                           // асфальт
      for (let d = -ln / 2 + 1; d < ln / 2 - 1; d += 3.2) sp.add(box(1.6, 0.02, 0.14, 0xeeeeee, d + 0.8, 4.81, 0)); // розмітка
      for (const sd of [-1, 1]) {
        sp.add(box(ln, 0.3, 1.5, conc, 0, 4.88, sd * (Wd / 2 - 0.75), T.plaster));                    // тротуар
        sp.add(box(ln, 0.12, 0.08, 0x8b8f92, 0, 5.85, sd * (Wd / 2 - 0.05)));                          // поручень
        sp.add(box(ln, 0.32, 0.06, 0x7d8184, 0, 5.25, sd * (Wd / 2 - 1.55)));                          // відбійник
        for (let d = -ln / 2 + 0.6; d < ln / 2; d += 1.5) { sp.add(box(0.08, 0.85, 0.08, 0x6c7073, d, 5.45, sd * (Wd / 2 - 0.05))); sp.add(box(0.12, 0.5, 0.12, 0x6c7073, d, 5.2, sd * (Wd / 2 - 1.55))); }
        const lamp = cyl(0.07, 0.1, 5.5, 0x5a5e60, 6); lamp.position.set(0, 7.8, sd * (Wd / 2 - 0.35)); sp.add(lamp);
        sp.add(box(0.9, 0.12, 0.25, 0x5a5e60, 0, 10.5, sd * (Wd / 2 - 0.8)));
      }
      for (let b = -3; b <= 3; b++) sp.add(box(ln, 0.95, 0.35, dark, 0, 3.92, b * 1.25, T.plaster));    // двотаврові балки
      g.add(sp); spans.push(sp);
    }
    /* проміжні опори в річці й береглові устої */
    for (const x of [-9, 9]) {
      for (const z of [-3, 0, 3]) { const p = cyl(0.55, 0.65, 8.5, 0x85827a, 12, T.plaster); p.position.set(x, -0.9, z); g.add(p); }
      g.add(box(1.5, 0.8, Wd + 0.6, dark, x, 3.1, 0, T.plaster));                                       // ригель
      g.add(box(2.6, 1.2, Wd + 1.2, 0x6b6962, x, -4.6, 0));                                             // ростверк
    }
    for (const x of [-27.5, 27.5]) { g.add(box(2.4, 8, Wd + 1, 0x8a877f, x, 0.6, 0, T.plaster)); g.add(box(4, 0.4, Wd + 1, 0x7a776f, x + Math.sign(x) * 2, 4.6, 0)); }
    g.userData.spans = spans;
  } else if (type === 'loco' || type === 'wagon' || type === 'fuel') {
    for (const x of [-4.2, -3, 3, 4.2]) for (const z of [-0.75, 0.75]) g.add(wheel(0.45, 0.2, x, 0.85, z));
    g.add(box(11, 0.5, 2.6, 0x232320, 0, 1.4, 0));
    if (type === 'loco') {
      const body = box(8.5, 2.8, 2.9, 0x3f5a3f, -0.6, 3.05, 0, T.rust); body.material.color.setHex(0x5f7a4a); g.add(body); hot.push(body);
      g.add(box(2.4, 3.4, 3.1, 0x4a6242, 4.3, 3.35, 0));
      const w1 = box(0.06, 0.8, 2.4, 0x1a2228, 5.52, 4.1, 0); w1.material.metalness = 0.6; w1.material.roughness = 0.2; g.add(w1);
      g.add(box(1.2, 0.2, 2.9, 0xc8b04a, 5.5, 2.0, 0));
    } else if (type === 'wagon') {
      const b = box(10.5, 3.2, 3, 0x6a4a34, 0, 3.25, 0, T.wood); b.material.color.setHex(0x8a5e40); g.add(b); hot.push(b);
      g.add(box(10.6, 0.25, 3.1, 0x3e3a36, 0, 4.95, 0));
    } else {
      const tk = cyl(1.45, 1.45, 10, 0x2e2f2c, 16, T.rust); tk.rotation.z = Math.PI / 2; tk.position.y = 3.15; g.add(tk); hot.push(tk);
      const dome = cyl(0.5, 0.5, 0.6, 0x2e2f2c, 10); dome.position.set(0, 4.7, 0); g.add(dome);
    }
  } else if (type === 'gun') {
    /* 122-мм гаубиця Д-30 на бойовій позиції: три станини на 120°, колеса підняті, щит, накатники над стволом */
    const OL = 0xffffff, oc = (b) => { b.material.map = T.camo; b.material.needsUpdate = true; return b; };
    const ped = cyl(0.55, 0.75, 0.5, 0x3f4930, 12); ped.position.set(0, 0.25, 0); g.add(ped);            // опорна тумба
    const plate = cyl(0.9, 0.9, 0.08, 0x2e3324, 16); plate.position.y = 0.04; g.add(plate);
    for (let i = 0; i < 3; i++) {                                                                       // станини
      const a = Math.PI + i * Math.PI * 2 / 3, leg = new THREE.Group(); leg.rotation.y = a; leg.position.y = 0.32;
      const beam = oc(box(3.4, 0.26, 0.3, OL, 1.85, 0, 0)); beam.rotation.z = -0.07; leg.add(beam);
      leg.add(box(0.5, 0.42, 0.55, 0x2f3527, 3.55, -0.15, 0));                                          // сошник
      leg.add(box(0.12, 0.3, 0.12, 0x22251c, 3.2, 0.2, 0)); g.add(leg);
    }
    for (const sd of [-1, 1]) { const wl = wheel(0.62, 0.32, -0.2, 0.95, sd * 1.05); g.add(wl); g.add(box(0.5, 0.2, 0.12, 0x30362a, -0.2, 0.95, sd * 0.85)); }
    const up = new THREE.Group(); up.position.set(0, 0.75, 0); g.add(up);
    up.add(oc(box(1.3, 0.55, 1.1, OL, -0.1, 0.35, 0)));                                                 // верхній станок
    for (const sd of [-1, 1]) up.add(oc(box(1.1, 0.75, 0.12, OL, 0, 0.7, sd * 0.42)));                  // щоки люльки
    const cr = new THREE.Group(); cr.position.set(0.1, 1.05, 0); cr.rotation.z = 0.32; up.add(cr); g.userData.barrel = cr;
    cr.add(oc(box(2.2, 0.36, 0.42, OL, 0.1, 0, 0)));                                                    // люлька
    for (const sd of [-1, 1]) { const rc = cyl(0.1, 0.1, 2.6, 0x3a4230, 10); rc.rotation.z = Math.PI / 2; rc.position.set(0.25, 0.3, sd * 0.13); cr.add(rc); } // накатники
    const br = cyl(0.085, 0.11, 4.7, 0x2c3026, 12); br.rotation.z = Math.PI / 2; br.position.set(2.9, 0.02, 0); cr.add(br); hot.push(br);
    const mb = cyl(0.16, 0.16, 0.55, 0x23261f, 12); mb.rotation.z = Math.PI / 2; mb.position.set(5.4, 0.02, 0); cr.add(mb);   // дульне гальмо
    for (const k of [-0.12, 0.05, 0.2]) for (const sd of [-1, 1]) cr.add(box(0.07, 0.12, 0.05, 0x111111, 5.4 + k, 0.02, sd * 0.165));
    cr.add(box(0.6, 0.5, 0.5, 0x2f3527, -1.0, -0.05, 0));                                               // казенник
    /* щит із вирізом під ствол */
    for (const sd of [-1, 1]) { const shd = oc(box(0.07, 1.25, 0.95, OL, 0.75, 1.05, sd * 0.62)); shd.rotation.y = sd * 0.18; shd.rotation.z = 0.08; up.add(shd); }
    up.add(oc(box(0.07, 0.45, 0.4, OL, 0.75, 0.55, 0)));
    up.add(box(0.4, 0.35, 0.2, 0x22251c, -0.3, 1.0, 0.6));                                              // приціл
    g.add(zmark(-0.1, 1.15, 0.65, 0.5, 0)); g.add(zmark(-0.1, 1.15, -0.65, 0.5, Math.PI));
    /* ящики й постріли поруч */
    for (let i = 0; i < 5; i++) { const c = box(0.95, 0.32, 0.42, 0x6d6a3a, -2.6 + (i % 2) * 0.15, 0.16 + Math.floor(i / 2) * 0.33, 2.2 + (i % 2) * 0.5, T.wood); c.rotation.y = 0.2; g.add(c); }
    for (let i = 0; i < 6; i++) { const sl = cyl(0.06, 0.06, 0.9, 0xb08a3a, 8); sl.rotation.z = Math.PI / 2; sl.position.set(-1.6, 0.07, 2.7 + i * 0.14); g.add(sl); }
    g.add(box(1.4, 0.06, 1.2, 0x3d3a2c, -3.0, 0.03, -1.8));                                             // гільзи/плита
  } else if (type === 'heli') {
    const body = sh(new THREE.Mesh(new THREE.SphereGeometry(1.3, 14, 10), smat(0xffffff, { map: T.camo }))); body.scale.set(2.2, 1, 1); body.position.y = 0.2; g.add(body); hot.push(body);
    const tail = cyl(0.25, 0.45, 6.5, 0x55603f, 8); tail.rotation.z = Math.PI / 2; tail.position.set(-5, 0.6, 0); g.add(tail);
    g.add(box(0.15, 1.6, 0.9, 0x55603f, -8.1, 1.2, 0));
    const gl = sh(new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), smat(0x1a2228, { roughness: 0.1, metalness: 0.7 }))); gl.scale.set(1.2, 0.8, 0.9); gl.position.set(2.2, 0.45, 0); g.add(gl);
    for (const s of [-1, 1]) { g.add(box(2.6, 0.08, 0.08, 0x222222, 0, -1.25, s * 0.9)); g.add(box(1.8, 0.3, 0.5, 0x3c4430, 0.3, -0.2, s * 1.6)); }
    const eng = box(1.6, 0.6, 1.0, 0x333333, -0.3, 1.25, 0); g.add(eng); hot.push(eng);
    const rot = new THREE.Group(); rot.position.set(-0.2, 1.75, 0);
    const blades = new THREE.Mesh(new THREE.CircleGeometry(7, 28), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })); blades.rotation.x = -Math.PI / 2; rot.add(blades);
    for (let i = 0; i < 4; i++) { const b = box(7, 0.05, 0.35, 0x151515, 3.5, 0, 0); const h = new THREE.Group(); h.rotation.y = i * Math.PI / 2; h.add(b); rot.add(h); }
    g.add(rot); g.userData.rotor = rot;
    const tr = new THREE.Group(); tr.position.set(-8.1, 1.4, 0.5); tr.add(box(0.05, 1.8, 0.2, 0x151515, 0, 0, 0)); g.add(tr); g.userData.trotor = tr;
    for (const s of [-1, 1]) g.add(zmark(0.5, 0.4, s * 1.32, 0.8, s > 0 ? 0 : Math.PI));
  } else if (type === 'sam') {
    for (const s of [-1, 1]) { g.add(box(6.8, 0.75, 0.6, 0x22231e, 0, 0.45, s * 1.35)); for (let i = 0; i < 6; i++) g.add(wheel(0.38, 0.62, -2.6 + i * 1.04, 0.42, s * 1.35)); }
    const hull = profile([[-3.3, 0.55], [2.9, 0.55], [3.5, 1.1], [3.0, 1.7], [-3.2, 1.7]], 2.6, 0xffffff, T.camo); g.add(hull); hot.push(hull);
    const tur = new THREE.Group(); tur.position.set(-0.5, 1.7, 0);
    tur.add(box(2.6, 1.3, 2.2, 0xffffff, 0, 0.65, 0, T.camo));
    for (const s of [-1, 1]) { const pod = box(2.4, 0.9, 0.7, 0x4a5536, 0.3, 1.0, s * 1.5); pod.rotation.z = 0.35; tur.add(pod); }
    const radar = box(0.15, 1.6, 2.2, 0x6a7260, -0.8, 2.3, 0); tur.add(radar); g.userData.radar = radar;
    g.add(tur); g.userData.turret = tur;
    for (const s of [-1, 1]) g.add(zmark(0.6, 1.15, s * 1.31, 0.9, s > 0 ? 0 : Math.PI));
  } else if (type === 'rebst') {
    g.add(box(5.5, 2.4, 2.4, 0xffffff, 0, 1.6, 0, T.camo)); for (const x of [-1.8, 1.8]) for (const z of [-1.1, 1.1]) g.add(wheel(0.5, 0.35, x, 0.5, z));
    const mast = cyl(0.18, 0.25, 9, 0x6e737a, 6); mast.position.set(-1.5, 7.3, 0); g.add(mast);
    for (let i = 0; i < 4; i++) { const b = box(3 - i * 0.5, 0.12, 0.12, 0x8a9099, -1.5, 8.5 + i * 0.7, 0); b.rotation.y = i * 0.8; g.add(b); }
    const gen = box(1.4, 1, 1.2, 0x333333, 2.2, 3.2, 0); g.add(gen); hot.push(gen);
  } else if (type === 'dugout' || type === 'mortar' || type === 'crates') {
    const ringG = new THREE.TorusGeometry(3.2, 0.75, 8, 22), uv = ringG.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i));
    const ring = sh(new THREE.Mesh(ringG, smat(0xffffff, { map: T.bags, roughness: 1 }))); ring.rotation.x = Math.PI / 2; ring.position.y = 0.45; ring.scale.z = 0.8; g.add(ring);
    if (type === 'dugout') { const tent = sh(new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.2, 4), smat(0xffffff, { map: T.camo }))); tent.position.y = 1.1; tent.rotation.y = Math.PI / 4; g.add(tent); hot.push(tent); }
    if (type === 'mortar') { const t = cyl(0.18, 0.22, 2.2, 0x2b2d27, 10); t.rotation.z = 0.7; t.position.set(0, 1.1, 0); g.add(t); g.add(box(1, 0.2, 1, 0x2b2d27, 0.2, 0.15, 0)); hot.push(t); }
    const nc = type === 'crates' ? 8 : 3;
    for (let i = 0; i < nc; i++) { const c = box(1.2, 0.7, 0.8, 0xc9a877, Math.cos(i) * 1.4, 0.35 + (i > 3 ? 0.7 : 0), Math.sin(i * 1.7) * 1.2, T.wood); c.rotation.y = i; g.add(c); hot.push(c); }
  }
  if (type !== 'bridge') g.userData.vehicle = type; // руйнування через Vehicles.wreck
  return { g, hot };
}

/* ---------- ефекти ---------- */
class Fx {
  constructor(scene){
    texInit(); this.scene = scene; this.list = []; this.emit = [];
    this.light = new THREE.PointLight(0xffaa55, 0, 160, 1.4); scene.add(this.light);
    this.debrisG = new THREE.BoxGeometry(0.4, 0.4, 0.4); this.debrisM = new THREE.MeshLambertMaterial({ color: 0x2a2620 });
  }
  sprite(tex, pos, o){
    if (this.q < 1 && !o.must && Math.random() > this.q) return null;
    if (this.list.length > 320) { const old = this.list.shift(); this.scene.remove(old.s || old.mesh); if (old.s) old.s.material.dispose(); }
    if (tex === TEX.fire && TEX.fireV) tex = TEX.fireV[(Math.random() * 3) | 0];
    else if (tex === TEX.smoke && TEX.smokeV) tex = TEX.smokeV[(Math.random() * 3) | 0];
    else if (tex === TEX.dust && TEX.dustV) tex = TEX.dustV[(Math.random() * 2) | 0];
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: o.op == null ? 1 : o.op, color: o.color || 0xffffff, fog: !o.add });
    const s = new THREE.Sprite(mat); s.position.copy(pos); s.scale.setScalar(o.size); s.material.rotation = Math.random() * 6.28;
    this.scene.add(s);
    const p = { s, v: o.v || new V3(), life: o.life, age: 0, grow: o.grow || 0, op: mat.opacity, g: o.g || 0, drag: o.drag || 0, c1: o.c2 != null ? new THREE.Color(o.color || 0xffffff) : null, c2: o.c2 != null ? new THREE.Color(o.c2) : null, delay: o.delay || 0, spin: (Math.random() - 0.5) * (o.spin || 0.6) };
    if (p.delay) s.visible = false;
    this.list.push(p); return p;
  }
  explosion(pos, big){
    const k = big ? 1.6 : 1, up = new V3(0, 1, 0), P0 = pos.clone().add(new V3(0, 0.8, 0));
    /* 1. спалах */
    this.sprite(TEX.glow, P0, { size: 16 * k, life: 0.16, add: true, grow: 30 });
    /* 2. вогняна куля: розширюється й темніє */
    for (let i = 0; i < 12 * k; i++) {
      const v = new V3(Math.random() - 0.5, Math.random() * 0.8 + 0.25, Math.random() - 0.5).normalize().multiplyScalar(3 + Math.random() * 6 * k);
      this.sprite(TEX.fire, P0.clone().addScaledVector(v, 0.15), { size: 2.5 + Math.random() * 2.5 * k, v, life: 0.55 + Math.random() * 0.45, grow: 7 * k, add: true, drag: 3.2, color: 0xfff1c8, c2: 0xb3280a, spin: 2 });
    }
    /* 3. чорний дим, що здіймається грибом */
    for (let i = 0; i < 14 * k; i++) {
      const v = new V3((Math.random() - 0.5) * 3, 3 + Math.random() * 5 * k, (Math.random() - 0.5) * 3);
      this.sprite(TEX.smoke, P0.clone().add(new V3((Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2)), { size: 3 + Math.random() * 2.5 * k, v, life: 3.5 + Math.random() * 3, grow: 2.6 + k, op: 0.9, drag: 0.7, color: 0x1e1b18, c2: 0x6e6a64, delay: 0.08 + Math.random() * 0.25 });
    }
    /* 4. стовп землі й пилове кільце біля землі */
    for (let i = 0; i < 16 * k; i++) this.sprite(TEX.dust, pos.clone().add(new V3(0, 0.5, 0)), { size: 1.2 + Math.random() * 1.6, v: new V3((Math.random() - 0.5) * 9, 9 + Math.random() * 14 * k, (Math.random() - 0.5) * 9), life: 1.5 + Math.random() * 0.6, grow: 1.6, op: 0.95, g: 15, color: 0x4a3a2a, c2: 0x8a7a64 });
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; this.sprite(TEX.dust, pos.clone().add(new V3(0, 0.5, 0)), { size: 3, v: new V3(Math.cos(a), 0.05, Math.sin(a)).multiplyScalar(11 + Math.random() * 7 * k), life: 1.8 + Math.random(), grow: 5, op: 0.6, drag: 2.2 }); }
    /* 5. іскри й розпечені осколки */
    for (let i = 0; i < 18 * k; i++) this.sprite(TEX.spark, P0.clone(), { size: 0.45 + Math.random() * 0.4, v: new V3(Math.random() - 0.5, Math.random() * 0.9 + 0.2, Math.random() - 0.5).normalize().multiplyScalar(18 + Math.random() * 22), life: 0.5 + Math.random() * 0.6, add: true, g: 18, drag: 0.6 });
    /* 6. грудки землі й рвані уламки (не кубики) */
    if (!this.clods) {
      const mk = (r, a, s) => { const g = new THREE.IcosahedronGeometry(r, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = Math.sin(Math.round(x * 90) * 12.9 + Math.round(y * 90) * 78.2 + Math.round(z * 90) * 37.7 + s) * 43758.5; const f = 1 + (h - Math.floor(h) - 0.5) * a; p.setXYZ(i, x * f, y * f * 0.7, z * f); } g.computeVertexNormals(); return g; };
      this.clods = [mk(0.16, 0.9, 1), mk(0.22, 1.1, 2), mk(0.12, 0.8, 3)];
      this.clodM = new THREE.MeshLambertMaterial({ color: 0x3a2e22 }); this.shardM = new THREE.MeshStandardMaterial({ color: 0x232120, roughness: 0.8, metalness: 0.4 });
    }
    for (let i = 0; i < 14 * k; i++) {
      const metal = big && i % 3 === 0, m = new THREE.Mesh(this.clods[i % 3], metal ? this.shardM : this.clodM); m.position.copy(P0); m.scale.setScalar(0.6 + Math.random() * (metal ? 1.4 : 0.9)); if (metal) m.scale.y *= 0.3; m.castShadow = true; this.scene.add(m);
      if (this.list.length > 320) { const old = this.list.shift(); this.scene.remove(old.s || old.mesh); if (old.s) old.s.material.dispose(); }
      this.list.push({ mesh: m, v: new V3(Math.random() - 0.5, Math.random() * 1.1 + 0.5, Math.random() - 0.5).multiplyScalar(10 + Math.random() * 8 * k), life: 3, age: 0, g: 20, spin: new V3(Math.random(), Math.random(), Math.random()).multiplyScalar(10) });
    }
    this.light.position.copy(pos).add(new V3(0, 4, 0)); this.light.intensity = big ? 1100 : 600; this.flashT = 0.5;
    this.shock(pos, big ? 26 : 16); this.scorch(pos, big ? 7 : 4.5);
  }
  burn(pos, life){ this.emit.push({ pos: pos.clone(), t: 0, life: life || 40 }); }
  small(pos, k){
    k = k || 1;
    for (let i = 0; i < 6 * k; i++) this.sprite(TEX.fire, pos.clone().add(new V3(0, 0.8, 0)), { size: 2 + Math.random() * 2 * k, v: new V3(Math.random() - 0.5, Math.random() * 0.8 + 0.2, Math.random() - 0.5).multiplyScalar(5 * k), life: 0.35 + Math.random() * 0.3, grow: 4 * k, add: true, drag: 3 });
    for (let i = 0; i < 5 * k; i++) this.sprite(TEX.smoke, pos.clone().add(new V3(0, 1, 0)), { size: 2.5 * k, v: new V3(Math.random() - 0.5, Math.random() * 0.6 + 0.4, Math.random() - 0.5).multiplyScalar(3 * k), life: 1.4, grow: 3 * k, op: 0.7, drag: 1, color: 0x666666 });
    for (let i = 0; i < 4 * k; i++) this.sprite(TEX.dust, pos.clone(), { size: 3 * k, v: new V3(Math.random() - 0.5, 0.1, Math.random() - 0.5).multiplyScalar(8 * k), life: 1, grow: 4, op: 0.6, drag: 2 });
  }
  spark(pos){ this.sprite(TEX.spark, pos, { size: 1.2, v: new V3(0, 1.5, 0), life: 0.15, add: true }); }
  shock(pos, r){
    const m = new THREE.Mesh(new THREE.RingGeometry(0.6, 1, 40), new THREE.MeshBasicMaterial({ color: 0xd8cfc0, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.copy(pos).add(new V3(0, 0.6, 0)); this.scene.add(m);
    (this.rings = this.rings || []).push({ m, t: 0, r });
  }
  dirt(pos, n){
    for (let i = 0; i < n; i++) this.sprite(TEX.dust, pos.clone().add(new V3(0, 0.6, 0)), { size: 1 + Math.random() * 1.5, v: new V3((Math.random() - 0.5) * 12, 8 + Math.random() * 12, (Math.random() - 0.5) * 12), life: 1.6, grow: 0.8, op: 0.95, g: 16, color: 0x5a4632 });
  }
  scorch(pos, r){
    if (!window.Look || !this.world) return;
    const y = this.world.height(pos.x, pos.z);
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshLambertMaterial({ map: window.Look.tex.scorch, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * 6; m.position.set(pos.x, y + 0.25, pos.z); m.receiveShadow = true; this.scene.add(m);
    (this.scorches = this.scorches || []).push(m);
    if (this.scorches.length > 40) { const o = this.scorches.shift(); this.scene.remove(o); o.geometry.dispose(); o.material.dispose(); }
  }
  update(dt, world){
    this.world = world;
    if (this.rings) for (let i = this.rings.length - 1; i >= 0; i--) { const R = this.rings[i]; R.t += dt; R.m.scale.setScalar(1 + R.t * R.r * 2.2); R.m.material.opacity = Math.max(0, 0.22 - R.t * 0.5); if (R.t > 0.45) { this.scene.remove(R.m); R.m.geometry.dispose(); R.m.material.dispose(); this.rings.splice(i, 1); } }
    if (this.flashT > 0) { this.flashT -= dt; this.light.intensity *= Math.pow(0.02, dt); if (this.flashT <= 0) this.light.intensity = 0; }
    for (const e of this.emit) {
      e.t += dt; e.life -= dt;
      if (Math.random() < dt * 9) this.sprite(TEX.smoke, e.pos.clone().add(new V3((Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2)), { size: 2.5, v: new V3(0.8, 3 + Math.random() * 2, 0.3), life: 4.5, grow: 3.2, op: 0.7, color: 0x3d3d3d });
      if (Math.random() < dt * 12) this.sprite(TEX.fire, e.pos.clone().add(new V3((Math.random() - 0.5) * 2, 1 + Math.random(), (Math.random() - 0.5) * 2)), { size: 1.6 + Math.random() * 1.5, v: new V3(0, 2.5, 0), life: 0.45, grow: 1, add: true });
    }
    this.emit = this.emit.filter(e => e.life > 0);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      if (p.delay > 0) { p.delay -= dt; if (p.delay <= 0) p.s.visible = true; else continue; }
      p.age += dt;
      const o = p.s || p.mesh;
      if (p.drag) p.v.multiplyScalar(Math.max(0, 1 - p.drag * dt));
      p.v.y -= (p.g || 0) * dt;
      o.position.addScaledVector(p.v, dt);
      if (p.mesh) {
        o.rotation.x += p.spin.x * dt; o.rotation.y += p.spin.y * dt;
        const h = world.height(o.position.x, o.position.z); if (o.position.y < h + 0.2) { o.position.y = h + 0.2; p.v.set(0, 0, 0); p.spin.set(0, 0, 0); }
      } else {
        const t = p.age / p.life; o.scale.setScalar(o.scale.x + p.grow * dt * (1 - t * 0.6)); o.material.opacity = p.op * Math.pow(1 - t, 1.3) * (t < 0.08 ? t * 12.5 : 1); o.material.rotation += p.spin * dt; if (p.c2) o.material.color.copy(p.c1).lerp(p.c2, Math.min(1, t * 1.6));
      }
      if (p.age >= p.life) {
        this.scene.remove(o); if (p.s) p.s.material.dispose();
        this.list.splice(i, 1);
      }
    }
  }
  dispose(){ this.list.forEach(p => { this.scene.remove(p.s || p.mesh); if (p.s) p.s.material.dispose(); }); this.list = []; this.emit = []; this.scene.remove(this.light); (this.rings || []).forEach(r => this.scene.remove(r.m)); (this.scorches || []).forEach(m => this.scene.remove(m)); this.rings = []; this.scorches = []; }
}

/* =================== ГРА =================== */
class Game {
  constructor(canvas, ui, sfx){
    this.canvas = canvas; this.ui = ui; this.sfx = sfx;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !window.RINO_GFX || window.RINO_GFX.aa !== false, powerPreference: 'high-performance' });
    this.gfx = window.RINO_GFX || { res: 1, shadows: 2, dist: 1, trees: 1, grass: true, fx: 2, fps: 60, clouds: true };
    this.fpsN = 0; this.fpsT = 0;
    this.renderer.setClearColor(0x000000);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(80, 1, 0.3, 2400);
    this.camera.rotation.order = 'YXZ';
    this.droneView = window.RinoDroneView ? new window.RinoDroneView() : null; /* рама й пропелери в кадрі (модель з Blender) */
    this.input = { x: 0, y: 0, boost: false, up: 0, drop: false, keys: {} };
    this.running = false; this.paused = false;
    this.settings = { sens: 1, invert: false, quality: 'high' };
    addEventListener('resize', () => this.resize());
    this.bindKeys();
    this.loop = this.loop.bind(this);
    window.__game = this;
  }
  resize(){
    const w = innerWidth, h = innerHeight;
    const g = this.gfx || {}, pr = Math.max(0.35, Math.min(2.5, Math.min(devicePixelRatio || 1, 2) * (g.res || 1)));
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const hfov = this.drone && this.drone.kind === 'bomber' ? 92 : 108;
    this.baseFov = clamp(2 * Math.atan(Math.tan(hfov * Math.PI / 360) / this.camera.aspect) * 180 / Math.PI, 52, 100);
    this.camera.fov = this.baseFov; this.camera.updateProjectionMatrix();
  }
  /* застосувати налаштування графіки без перезапуску (роздільна здатність, FPS, лічильник) */
  applyGfx(g){ this.gfx = Object.assign({}, this.gfx, g); this.resize(); const fm = document.getElementById('fpsMeter'); if (fm) fm.hidden = !g.fpsMeter || !this.running; if (this.fx) this.fx.q = [0.45, 0.75, 1][g.fx != null ? g.fx : 2]; }
  bindKeys(){
    const map = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ShiftLeft: 'boost', ShiftRight: 'boost', KeyQ: 'up', KeyR: 'up', KeyE: 'dn', KeyF: 'dn', Space: 'drop' };
    addEventListener('keydown', e => {
      if (!this.running) return;
      const k = map[e.code];
      if (k) { this.input.keys[k] = true; e.preventDefault(); }
      if (e.code === 'Space' && !e.repeat) this.dropPressed();
      if (e.code === 'KeyC') this.toggleCam();
      if (e.code === 'KeyB' && this.bonus) this.bonus.activate();
      if (e.code === 'KeyT') this.toggleThermal();
      if (e.code === 'KeyX' && !e.repeat) this.toggleHover();
      if (e.code === 'KeyZ' && !e.repeat) this.cycleZoom();
      if (e.code === 'KeyH' && !e.repeat) this.toggleRth();
      if (e.code === 'Escape' || e.code === 'KeyP') this.ui.pause();
    });
    addEventListener('keyup', e => { const k = map[e.code]; if (k) this.input.keys[k] = false; });
  }

  /* ---------- старт місії ---------- */
  start(m, settings){
    this.stop(true);
    Object.assign(this.settings, settings || {});
    this.m = m; const E = this.env = ENVS[m.env];
    const DIFF = [
      { bat: 0.7, expo: 0.5, reb: 0.7, wind: 0.5, time: 1.4, ammo: 2, speed: 0.8, blast: 1.2, drones: 1, netHits: 1, jewelPts: 400, kits: 2, apas: 1, hover: 0.15, witches: 3, bonusK: 1.5 },
      { bat: 1, expo: 1, reb: 1, wind: 1, time: 1, ammo: 0, speed: 1, blast: 0, drones: 0, netHits: 2, jewelPts: 500, kits: 1, apas: 1, hover: 0.25, witches: 3, bonusK: 1 },
      { bat: 1.25, expo: 1.6, reb: 1.2, wind: 1.45, time: 0.85, ammo: -1, speed: 1.2, blast: -0.6, drones: 0, netHits: 3, jewelPts: 700, kits: 0, apas: 0, hover: 0.4, witches: 2, bonusK: 0.6 }];
    if (settings && settings.gfx) this.gfx = settings.gfx;
    const G = this.gfx;
    const k = this.k = Object.assign({}, DIFF[(settings && settings.diff != null) ? settings.diff : 1]);
    const up = this.up = (settings && settings.up) || {};
    k.bat *= Math.pow(0.88, up.bat || 0); k.reb *= Math.pow(0.85, up.ant || 0); k.blast += 0.7 * (up.boom || 0); k.ammo += up.ammo || 0; k.spd = 1 + 0.07 * (up.eng || 0);
    this.points = 0; this.kc = null; this.missiles = []; this.cable = null;
    this.timeLimit = Math.round(m.time * k.time);
    const sc = this.scene;
    const wx = m.weather || 'clear';
    sc.fog = new THREE.FogExp2(E.fog, E.fogD * (wx === 'fog' ? 3.6 : wx === 'rain' ? 2 : 1) / (G.dist || 1));
    this.hemi = new THREE.HemisphereLight(E.hemi[0], E.hemi[1], E.hemi[2]); sc.add(this.hemi);
    this.sun = new THREE.DirectionalLight(E.sun[0], E.sun[1]); this.sun.position.set(...E.sunDir).multiplyScalar(100); sc.add(this.sun); sc.add(this.sun.target);
    window.Look.setupRenderer(this.renderer, G.shadows > 0 ? 'high' : 'low');
    if (wx === 'rain' || wx === 'fog') { this.sun.intensity *= wx === 'rain' ? 0.35 : 0.6; this.hemi.intensity *= 0.85; }
    if (G.shadows > 0 && !E.night && !E.overcast && wx !== 'rain') window.Look.sunShadow(this.sun, [0, 80, 110, 150][G.shadows], [0, 1024, 2048, 4096][G.shadows]);
    /* небо */
    const sg = new THREE.SphereGeometry(1500, 24, 12), sp = sg.attributes.position, sc2 = new Float32Array(sp.count * 3), top = col(E.top), hor = col(E.hor), c = new THREE.Color();
    for (let i = 0; i < sp.count; i++) { const y = sp.getY(i) / 1500; c.copy(hor).lerp(top, clamp(Math.pow(Math.max(0, y), 0.55), 0, 1)); if (y < 0) c.copy(hor).multiplyScalar(0.8); sc2.set([c.r, c.g, c.b], i * 3); }
    sg.setAttribute('color', new THREE.BufferAttribute(sc2, 3));
    this.sky = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); sc.add(this.sky);
    texInit();
    const sunS = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: E.night ? 0xbcd0ff : 0xfff2d0, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    sunS.scale.setScalar(E.night ? 90 : 260); this.sunSprite = sunS; sc.add(sunS);
    if (E.night) { // зорі
      const pts = []; const r = rng(5); for (let i = 0; i < 600; i++) { const a = r() * 6.28, b = r() * 1.2 + 0.15; pts.push(Math.cos(a) * Math.cos(b) * 1400, Math.sin(b) * 1400, Math.sin(a) * Math.cos(b) * 1400); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false })); sc.add(this.stars);
    }
    this.world = new World(sc, Object.assign(Object.create(m), { quality: this.settings.quality, treesK: G.trees, grass: !!G.grass, diff: (settings && settings.diff != null) ? settings.diff : 1 }), E);
    this.clouds = G.clouds !== false ? window.Look.clouds(sc, E, new V3(0, 0, 0), 900) : null;
    this.snow = wx === 'snow' || (E.snow && !m.weather) ? new window.Look.Snow(sc, Math.round(3000 * [0.35, 0.65, 1][G.fx != null ? G.fx : 2])) : null;
    this.rain = wx === 'rain' ? new window.Look.Rain(sc, Math.round(2600 * [0.4, 0.7, 1][G.fx != null ? G.fx : 2])) : null;
    this.ui.weather && this.ui.weather(wx);
    this.fx = new Fx(sc); this.fx.q = [0.45, 0.75, 1][G.fx != null ? G.fx : 2];

    /* цілі */
    this.targets = [];
    const addT = (d, convoy) => {
      const v = makeVehicle(d.t); const y = d.t === 'bridge' ? this.world.lowH(d.x, d.z) - 1.8 : d.t === 'boat' ? this.world.waterY(d.x, d.z) + 0.1 : this.world.height(d.x, d.z);
      v.g.position.set(d.x, y, d.z); v.g.rotation.y = d.rot != null ? d.rot : hash2(d.x | 0, d.z | 0, 3) * 6.28; sc.add(v.g);
      const seat = SEAT[d.t]; if (seat && !convoy) seatOn(this.world, v.g, seat[0], seat[1], 0.04);
      const RAD = { btr: 4.6, tigr: 3.6, msta: 4.8, shahed: 4.6, hq: 6, bridge: 16, loco: 6.5, wagon: 6.5, fuel: 6.5, heli: 6.5, sam: 4.6, rebst: 4.5, gun: 3.8, boat: 4.2, tank: 4.2, bmp: 4.2, truck: 4.2, mlrs: 4.2 };
      const TOP = { bridge: 6, loco: 5.5, wagon: 5.5, fuel: 5, heli: 3, rebst: 4, hq: 3.5 };
      const t = { d, type: d.t, g: v.g, hot: v.hot, alive: true, main: !!d.main, shoots: !!d.sh, rad: RAD[d.t] || 3.6, top: TOP[d.t] || 3.5, y0: d.t === 'bridge' ? 2.5 : -1, hp: d.hp || 1, maxHp: d.hp || 1, pos: v.g.position, convoy };
      if (d.t === 'gun') t.fireT = 2 + Math.random() * 4;
      // ворог-свин поруч (мультяшний маркер)
      if (!convoy && !['bridge', 'boat'].includes(d.t)) {
        const pigs = ['img/orc1.webp', 'img/orc2.webp', 'img/pig-smug.webp', 'img/pig-mad.webp'];
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: imgTex(pigs[this.targets.length % pigs.length]), transparent: true }));
        s.scale.setScalar(2.6); s.position.set(d.x + 4.5, y + 1.4, d.z + 2); sc.add(s); t.pig = s;
      }
      this.targets.push(t); return t;
    };
    (m.targets || []).forEach(d => addT(d));
    this.addT = addT; this.hev = { next: 28 + Math.random() * 12, combo: 1, lastKill: -99, n: 0 };
    this.convoy = null;
    if (m.convoy) {
      const P = m.convoy.path, segs = []; let total = 0;
      for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); segs.push({ a: P[i], b: P[i + 1], l, s: total }); total += l; }
      this.convoy = { segs, total, escaped: 0, water: !!m.convoy.water, rail: !!m.convoy.rail, gap: m.convoy.gap };
      const sp = m.convoy.speed * k.speed;
      m.convoy.types.forEach((ty, i) => { const t = addT({ t: ty, x: P[0][0], z: P[0][1] }, true); t.route = this.convoy; t.dist = -i * m.convoy.gap - m.convoy.delay * sp; t.speed = sp; t.shoots = !['truck', 'loco', 'wagon', 'fuel'].includes(ty); if (m.convoy.main === i) t.main = true; });
    }
    /* Шахеди: летять своїми маршрутами */
    if (m.flyers) {
      if (!this.convoy) this.convoy = { escaped: 0 };
      m.flyers.list.forEach(f => {
        const P = f.path, segs = []; let total = 0;
        for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); segs.push({ a: P[i], b: P[i + 1], l, s: total }); total += l; }
        const t = addT({ t: f.t || m.flyers.t || 'shahed', x: P[0][0], z: P[0][1] }, true);
        t.route = { segs, total }; t.fly = true; t.speed = (f.speed || m.flyers.speed) * k.speed; t.dist = -(f.delay || 0) * t.speed;
      });
    }
    /* кільця */
    this.rings = (m.rings || []).map((r, i, arr) => {
      const y = this.world.height(r[0], r[1]) + r[2];
      const next = arr[i + 1] || arr[i - 1], ang = Math.atan2((next ? next[1] : r[1] + 1) - r[1], (next ? next[0] : r[0]) - r[0]) * (arr[i + 1] ? 1 : 1);
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.38, 10, 40), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.35, fog: false }));
      mesh.position.set(r[0], y, r[1]);
      const prev = arr[i - 1] ? arr[i - 1] : [m.start.x, m.start.z];
      const dir = Math.atan2(r[1] - prev[1], r[0] - prev[0]);
      mesh.rotation.y = -dir + Math.PI / 2; sc.add(mesh);
      return { mesh, pos: mesh.position, normal: new V3(Math.cos(dir), 0, Math.sin(dir)), done: false, lastSide: null };
    });
    this.ringIdx = 0;
    /* ворота-завдання (між деревами, під сіткою): у будь-якому порядку */
    this.gates = (m.gates || []).map((G, i, arr) => {
      let x = G.x, z = G.z, y, r = G.r || 4, dir;
      const N = G.net != null && this.world.dz && this.world.dz.nets[G.net];
      if (N) { x = (N.a[0] + N.b[0]) / 2; z = (N.a[1] + N.b[1]) / 2; r = 1.9; y = this.world.height(x, z) + 2.3; dir = Math.atan2(N.b[1] - N.a[1], N.b[0] - N.a[0]); }
      else { y = this.world.height(x, z) + (G.y || 4); const prev = i ? arr[i - 1] : m.start; const px = prev.x != null ? prev.x : m.start.x, pz = prev.z != null ? prev.z : m.start.z; dir = G.dir != null ? G.dir : Math.atan2(z - pz, x - px); }
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, 0.22, 8, 36), new THREE.MeshBasicMaterial({ color: 0x5fd7ff, transparent: true, opacity: 0.9, fog: false }));
      mesh.position.set(x, y, z); mesh.rotation.y = -dir + Math.PI / 2; sc.add(mesh);
      return { mesh, pos: mesh.position, r, normal: new V3(Math.cos(dir), 0, Math.sin(dir)), done: false, lastSide: null, net: !!N };
    });
    this.firstKill = null; this.boostUsed = false; this.taskT = 0;
    this.buildObst(); this.buildCourse();
    /* РЕБ */
    const mkReb = (x, z, R, bare) => {
      const y = this.world.height(x, z), gr = new THREE.Group(); gr.position.set(x, y, z);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xb05cff, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      const wire = new THREE.Mesh(new THREE.SphereGeometry(R * 1.002, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xd08cff, wireframe: true, transparent: true, opacity: 0.18, depthWrite: false, fog: false }));
      gr.add(dome, wire);
      if (!bare) {
        const mast = cyl(0.25, 0.35, 14, 0x555a60, 6); mast.position.y = 7; gr.add(mast);
        for (let i = 0; i < 3; i++) { const b = box(3.2 - i * 0.7, 0.15, 0.15, 0x777c84, 0, 10 + i * 1.5, 0); b.rotation.y = i; gr.add(b); }
        gr.add(box(2.4, 1.6, 2, 0xffffff, 2, 0.8, 0, window.Look.tex.camo));
      }
      sc.add(gr); return { x, z, R, gr, wire };
    };
    this.reb = (m.reb || []).map(([x, z, R]) => mkReb(x, z, R));
    this.targets.forEach(t => { if (t.d.reb) { t.rebZone = mkReb(t.d.x, t.d.z, t.d.reb, true); this.reb.push(t.rebZone); } });
    /* оптоволокно: кабель від старту до дрона */
    if (m.fiber) { this.cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 16 }, () => new V3())), new THREE.LineBasicMaterial({ color: 0xd8e4ff, transparent: true, opacity: 0.7 })); this.cable.frustumCulled = false; sc.add(this.cable); }

    /* дрон: початковий курс — на перше кільце / головну ціль / центр цілей */
    const kind = m.drone;
    let aimX, aimZ;
    if (m.course) { const c0 = m.course.find(c => c.x != null) || { x: m.start.x + 10, z: m.start.z }; aimX = c0.x; aimZ = c0.z; }
    else if (m.rings) [aimX, aimZ] = m.rings[0];
    else if (m.convoy) [aimX, aimZ] = m.convoy.path[Math.floor(m.convoy.path.length / 2)];
    else if (m.flyers) [aimX, aimZ] = m.flyers.list[0].path[m.flyers.list[0].path.length - 2];
    else { const ts = (m.targets || []).filter(t => t.main); const L = ts.length ? ts : m.targets; aimX = L.reduce((a, t) => a + t.x, 0) / L.length; aimZ = L.reduce((a, t) => a + t.z, 0) / L.length; }
    m.start.yaw = Math.atan2(-(aimZ - m.start.z), aimX - m.start.x);
    this.drone = {
      kind, pos: new V3(m.start.x, this.world.height(m.start.x, m.start.z) + m.start.alt, m.start.z),
      yaw: m.start.yaw, roll: 0, camPitch: kind === 'bomber' ? -1.0 : -0.06, speed: 0, vel: new V3(), alt0: m.start.alt,
      battery: m.battery, ammo: m.ammo ? Math.max(1, m.ammo + k.ammo) : 0, used: 0, alive: true, signal: 100, lost: 0, expo: 0, steer: 0, climb: 0
    };
    this.camMode = m.cam != null ? m.cam : kind === 'bomber' ? 1 : 0;
    if (window.RinoInput) { window.RinoInput.kindHint = kind; window.RinoInput.sendPhone({ t: 'mode', kind }); }
    this.drone.hover = false; this.drone.ammo0 = this.drone.ammo; this.drone.kits = m.kits != null ? m.kits + (this.k.kits > 1 ? 1 : 0) : this.k.kits; this.zoom = 1; this.rth = null; this.jewel = 0; this.kitMsg = false; this.apasT = 0;
    if (this.droneView) this.droneView.setEnv(E);
    this.bombs = []; this.wrecks = []; this.bridgeFall = null; this.wind = new V3(...(m.wind ? [m.wind[0], 0, m.wind[1]] : [0, 0, 0])).multiplyScalar(k.wind);
    this.dronesLeft = m.drones ? m.drones - 1 + k.drones : 0; this.dronesUsed = 1;
    this.t = 0; this.destroyed = 0; this.hits = 0; this.over = false; this.shake = 0; this.msgT = 0; this.tracers = [];
    this.nv = m.thermal ? 1 : 0; this.thermal = !!m.thermal; this.applyThermal();
    /* приціл скиду */
    this.aim = new THREE.Mesh(new THREE.RingGeometry(4.2, 5, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthTest: false, fog: false, side: THREE.DoubleSide }));
    this.aim.rotation.x = -Math.PI / 2; this.aim.renderOrder = 10; this.aim.visible = kind === 'bomber'; sc.add(this.aim);
    this.aimDot = new THREE.Mesh(new THREE.CircleGeometry(0.6, 12), this.aim.material); this.aimDot.rotation.x = -Math.PI / 2; this.aimDot.renderOrder = 10; this.aimDot.visible = this.aim.visible; sc.add(this.aimDot);
    /* скидний боєприпас (ВОГ/граната) з 3D-друкованим хвостовиком-стабілізатором; вісь — +Y до хвоста */
    this.bombMake = () => {
      const g = new THREE.Group(), olive = new THREE.MeshStandardMaterial({ color: 0x4d5a36, roughness: 0.7, metalness: 0.2 }), steel = new THREE.MeshStandardMaterial({ color: 0x55585a, roughness: 0.45, metalness: 0.7 });
      const tail = new THREE.MeshStandardMaterial({ color: [0xe08a1e, 0x2a2b2c, 0xc9b27c][(Math.random() * 3) | 0], roughness: 0.85 });
      const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; g.add(m); return m; };
      add(new THREE.ConeGeometry(0.075, 0.12, 14).rotateX(Math.PI), steel, -0.2);        // підривник
      add(new THREE.CylinderGeometry(0.08, 0.08, 0.26, 14), olive, -0.02);              // корпус
      add(new THREE.CylinderGeometry(0.082, 0.082, 0.025, 14), steel, 0.06);             // поясок
      add(new THREE.CylinderGeometry(0.04, 0.08, 0.09, 12), tail, 0.155);                // перехідник
      add(new THREE.CylinderGeometry(0.032, 0.032, 0.17, 10), tail, 0.28);               // хвостовик
      for (let i = 0; i < 4; i++) { const f = add(new THREE.BoxGeometry(0.008, 0.15, 0.11), tail, 0.31); f.rotation.y = i * Math.PI / 2; f.position.x = Math.cos(i * Math.PI / 2) * 0.06; f.position.z = -Math.sin(i * Math.PI / 2) * 0.06; f.rotation.y = i * Math.PI / 2 + Math.PI / 2; }
      add(new THREE.TorusGeometry(0.085, 0.008, 6, 20).rotateX(Math.PI / 2), tail, 0.37); // кільце стабілізатора
      g.scale.setScalar(1.7);
      return g;
    };
    this.bombM = new THREE.MeshLambertMaterial({ color: 0x3a3f2c, emissive: 0x000000 });

    /* ворожі FPV-перехоплювачі й наші FPV, що летять на ворога */
    if (window.Donbas) { this.efpv = new window.Donbas.EnemyFPV(this); this.ffpv = new window.Donbas.FriendlyFPV(this); this.recon = new window.Donbas.Recon(this); this.bonus = new window.Donbas.Bonus(this); } else { this.efpv = this.ffpv = this.recon = this.bonus = null; }
    this.ui.setup(this);
    this.resize();
    this.sfx.unlock(); this.sfx.motorStart(); if (this.reb.length) this.sfx.staticStart();
    this.running = true; this.paused = false; this.last = performance.now();
    this.ui.message(m.drone === 'bomber' ? 'ЗЛІТ · ВИСОТА ' + m.start.alt + ' м' : 'ЗЛІТ!', 1.6);
    requestAnimationFrame(this.loop);
  }
  stop(silent){
    { const e = document.getElementById('tasksOsd'); if (e) e.remove(); } this.winRes = false;
    this.running = false;
    { const fm = document.getElementById('fpsMeter'); if (fm) fm.hidden = true; }
    if (!this.world) return;
    if (this.bonus) this.bonus.dispose();
    this.efpv = this.ffpv = this.recon = this.bonus = null;
    this.sfx.motorStop(); this.sfx.staticStop();
    this.world.dispose(); this.fx.dispose(); this.world = null;
    const keep = [];
    this.scene.traverse(o => { if (o.geometry && !o.geometry.userData.keep && !(window.Look.geo && Object.values(window.Look.geo).includes(o.geometry))) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(mm => { if (!mm.map || !Object.values(imgCache).includes(mm.map)) mm.dispose(); }); });
    while (this.scene.children.length) this.scene.remove(this.scene.children[0]);
    this.canvas.style.filter = '';
    if (!silent) this.renderer.render(this.scene, this.camera);
  }
  pause(v){ this.paused = v; if (!v) this.last = performance.now(); if (v) this.sfx.motorSet(0, false); }

  toggleCam(){ if (!this.drone) return; this.camMode = (this.camMode + 1) % 2; this.ui.message(this.camMode ? 'КАМЕРА ВНИЗ' : 'КАМЕРА ВПЕРЕД', 0.8); }
  toggleThermal(){
    if (!this.m || !this.env.night) return;
    this.nv = (this.nv + 1) % 4; this.thermal = this.nv === 1 || this.nv === 2; this.applyThermal();
    this.ui.message(['КАМЕРА: ЗВИЧАЙНА', 'ТЕПЛОВІЗОР: БІЛЕ — ГАРЯЧЕ', 'ТЕПЛОВІЗОР: ЧОРНЕ — ГАРЯЧЕ', 'ПРИЛАД НІЧНОГО БАЧЕННЯ'][this.nv], 0.9);
  }
  applyThermal(){
    const on = this.thermal, nv = this.nv || 0;
    this.canvas.style.filter = nv === 1 ? 'grayscale(1) contrast(1.45) brightness(1.15)' : nv === 2 ? 'grayscale(1) contrast(1.45) brightness(1.15) invert(1)' : nv === 3 ? 'grayscale(1) sepia(1) hue-rotate(58deg) saturate(3.2) brightness(1.55) contrast(1.2)' : '';
    if (this.hemi) this.hemi.intensity = on ? 1.6 : nv === 3 ? 3.2 : this.env.hemi[2];
    this.renderer.toneMappingExposure = nv === 3 ? 3.4 : 1.08;
    if (this.scene.fog) this.scene.fog.color.setHex(on ? 0x262626 : nv === 3 ? 0x2a3a2a : this.env.fog);
    // «температура» предметів: земля тепла, дерева холодніші, техніка — біла
    if (this.world) this.world.group.traverse(o => {
      if (!o.material || !o.material.emissive) return;
      const em = o === this.world.ground ? 0x4a4a4a : o.isInstancedMesh ? 0x161616 : 0x3a3a3a;
      o.material.emissive.setHex(on ? em : o.material.userData.night ? 0xffffff : 0x000000);
    });
    (this.targets || []).forEach(t => t.alive && t.hot.forEach(h => h.material.emissive.setHex(on ? 0xffffff : 0x000000)));
    this.ui.thermal(nv);
  }

  /* ---------- скид ---------- */
  dropPressed(){
    const D = this.drone; if (!D || !this.running || this.paused || this.over) return;
    if (D.kind !== 'bomber') return;
    if (D.ammo <= 0) { this.ui.message('НЕМАЄ БОЄПРИПАСІВ', 1); this.sfx.warn(); return; }
    D.ammo--; D.used++;
    const b = this.bombMake(); b.position.copy(D.pos).add(new V3(0, -0.6, 0));
    if (this.thermal) b.traverse(o => { if (o.isMesh) o.material.emissive.setHex(0x555555); });
    this.scene.add(b);
    this.bombs.push({ mesh: b, v: D.vel.clone().add(new V3(0, -1, 0)), t: 0, spin: (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 4), wob: Math.random() * 6 });
    this.sfx.drop(); this.ui.ammo();
  }
  predict(){
    const D = this.drone, p = D.pos.clone().add(new V3(0, -0.6, 0)), v = D.vel.clone().add(new V3(0, -1, 0)), dt = 0.05;
    for (let i = 0; i < 260; i++) {
      v.y -= 9.8 * dt; v.x += (this.wind.x - v.x) * 0.12 * dt; v.z += (this.wind.z - v.z) * 0.12 * dt;
      p.addScaledVector(v, dt);
      if (p.y <= this.world.height(p.x, p.z)) return p;
    }
    return null;
  }
  tickBridge(dt){
    if (this.bridgeFall) { /* обвал середнього прольоту у воду, крайні прогинаються */
      const B = this.bridgeFall; B.t += dt; const k = Math.min(1, B.t / 1.6), e = k * k;
      const mid = B.spans[1]; mid.position.y = -6.5 * e; mid.rotation.z = 0.32 * e; mid.rotation.x = 0.08 * e;
      B.spans[0].rotation.z = -0.06 * e; B.spans[0].position.y = -0.6 * e; B.spans[2].rotation.z = 0.07 * e; B.spans[2].position.y = -0.7 * e;
      if (k >= 1) this.bridgeFall = null;
    }
  }
  explodeAt(p, big){
    this.fx.explosion(p, big);
    const dist = p.distanceTo(this.drone.pos);
    this.sfx.boom(dist); this.shake = Math.max(this.shake, clamp(1.4 - dist / 120, 0.15, 1.4));
    if (window.RinoInput) window.RinoInput.rumble(clamp(1.2 - dist / 100, 0.15, 1), big ? 380 : 220);
    let hit = false;
    for (const t of this.targets) {
      if (!t.alive) continue;
      const d = Math.hypot(t.pos.x - p.x, t.pos.z - p.z);
      if (d < t.rad + (big ? 5 + this.k.blast * 0.6 : 3.2 + this.k.blast) && p.y - t.pos.y < (t.top || 3.5) + 6 && p.y - t.pos.y > -5) { if (t.hp > 1) { t.hp--; this.damage(t); } else this.kill(t); hit = true; }
    }
    if (hit) this.hits++;
    return hit;
  }
  /* звʼязка з ефектами для руйнування техніки */
  wctx(){
    const fx = this.fx, G = this;
    return { scene: this.scene, thermal: this.thermal, low: this.settings.quality === 'low',
      height: (x, z) => G.world ? G.world.height(x, z) : 0,
      smoke: (p, s, c) => fx.sprite(TEX.smoke, p, { size: s || 2, v: new V3((Math.random() - 0.5) * 0.6, 1.5 + Math.random(), (Math.random() - 0.5) * 0.6), life: 2.2, grow: 2.5, op: 0.75, drag: 0.6, color: c || 0x2e2e2e }),
      fire: (p, s, vy) => fx.sprite(TEX.fire, p, { size: s || 1.5, v: new V3((Math.random() - 0.5) * 1.5, vy == null ? 3 : vy, (Math.random() - 0.5) * 1.5), life: 0.4 + Math.random() * 0.3, grow: 2, add: true, drag: 1 }),
      pop: (p, loud) => { fx.small(p, 1.2); if (loud !== false && G.drone) G.sfx.boom(p.distanceTo(G.drone.pos) * 1.4 + 30); },
      boom: (p, big) => { fx.explosion(p, !!big); if (G.drone) G.sfx.boom(p.distanceTo(G.drone.pos)); },
      burn: (p, life) => fx.burn(p, life || 25) };
  }
  kill(t){
    t.alive = false; this.destroyed++; if (!this.firstKill) this.firstKill = t;
    if (t.fly) {
      if (t.g.userData.vehicle && window.Vehicles && window.Vehicles.wreck) { try { this.wrecks.push(window.Vehicles.wreck(t, this.wctx())); } catch (e) { console.warn('wreck', e); t.falling = true; } }
      else t.falling = true; t.fv = new V3(Math.cos(-t.g.rotation.y) * t.speed * 0.6, 2, Math.sin(-t.g.rotation.y) * t.speed * 0.6);
      if (t.falling) t.hot.forEach(h => h.material.emissive && h.material.emissive.setHex(0x000000));
      this.ui.kill(t);
      const left = this.need() - this.destroyedCount();
      const nm = t.type === 'heli' ? 'ГЕЛІКОПТЕР ЗБИТО!' : 'ШАХЕД ЗБИТО!';
      if (this.m.hunt) this.huntScore(t);
      this.ui.message(this.m.hunt ? nm : left > 0 ? nm + ' Ще: ' + left : nm, 1.4, 'good');
      return;
    }
    if (t.route && this.convoy) this.convoy.alarm = true;
    if (this.m.hunt) { this.huntScore(t); if (!t.ev) setTimeout(() => this.running && !this.over && this.huntSpawn(), 1800); }
    if (t.rebZone) { this.scene.remove(t.rebZone.gr); this.reb = this.reb.filter(z => z !== t.rebZone); this.ui.message('РЕБ ЗНИЩЕНО — ЗВ\'ЯЗОК ЧИСТИЙ!', 1.8, 'good'); }
    if (t.type === 'fuel') { setTimeout(() => this.fx.explosion(t.pos.clone().add(new V3(3, 3, 0)), true), 250); setTimeout(() => this.fx.explosion(t.pos.clone().add(new V3(-3, 4, 1)), true), 600); }
    if (t.type === 'bridge') {
      const sp = t.g.userData.spans;
      if (sp) { this.bridgeFall = { spans: sp, t: 0 }; for (let i = 0; i < 4; i++) setTimeout(() => this.running && this.fx.explosion(t.pos.clone().add(new V3((Math.random() - 0.5) * 16, 4, (Math.random() - 0.5) * 6)), i === 0), i * 220); }
      else t.g.children.forEach(c => { if (c.position.y > 3) { c.position.y -= 3; c.rotation.z += c.position.x > 0 ? -0.22 : 0.22; c.position.x *= 1.05; } });
    }
    if (t.g.userData.vehicle && window.Vehicles && window.Vehicles.wreck) {
      /* реалістичне руйнування: зрив башти, уламки, обгоряння (js/vehicles.js) */
      try { this.wrecks.push(window.Vehicles.wreck(t, this.wctx())); } catch (e) { console.warn('wreck', e); }
    } else {
      t.g.traverse(o => { if (o.material && o.material.color) { o.material.color.multiplyScalar(0.25); if (o.material.emissive) o.material.emissive.setHex(this.thermal ? 0x666666 : 0x110500); } });
      t.g.rotation.z = (Math.random() - 0.5) * 0.25; t.g.rotation.x = (Math.random() - 0.5) * 0.2;
      if (t.g.userData.turret && t.type === 'tank') { t.g.userData.turret.position.y += 1.2; t.g.userData.turret.rotation.z = 0.5; t.g.userData.turret.rotation.y = 0.8; }
    }
    this.fx.burn(t.pos.clone());
    if (t.pig) { t.pig.material.map = imgTex('img/pig-ko.webp'); t.fall = 0; }
    this.ui.kill(t);
    const left = this.need() - this.destroyedCount();
    this.ui.message(this.m.hunt ? 'ЦІЛЬ УРАЖЕНО!' : left > 0 ? 'ЦІЛЬ УРАЖЕНО! Ще: ' + left : 'ЦІЛЬ УРАЖЕНО!', 1.4, 'good');
  }
  damage(t){
    this.fx.burn(t.pos.clone().add(new V3((Math.random() - 0.5) * 6, t.type === 'bridge' ? 4.5 : 1, 0)), 12);
    this.ui.message((t.type === 'bridge' ? 'МІСТ ПОШКОДЖЕНО' : 'ЦІЛЬ ПОШКОДЖЕНО') + ' · ' + (t.maxHp - t.hp) + '/' + t.maxHp, 1.6, 'warn'); this.ui.kill(t);
  }
  /* ---------- ТРЕНУВАННЯ: перешкоди полігону ---------- */
  obBox(x0, x1, z0, z1, y0, y1, col, map, solid){
    const W = this.world, m = box(x1 - x0, y1 - y0, z1 - z0, col, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, map);
    m.receiveShadow = true; W.group.add(m);
    if (solid !== false) W.boxes.push({ x0, x1, z0, z1, y0, y1, what: 'конструкція' });
    return m;
  }
  obRod(a, b, r, col){ const d = b.clone().sub(a), L = d.length(), c = cyl(r, r, L, col, 5); c.position.copy(a).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); this.world.group.add(c); return c; }
  buildObst(){
    const W = this.world, m = this.m, LT = window.Look.tex;
    for (const o of (m.obst || [])) {
      const gy = W.height(o.x, o.z);
      if (o.k === 'crane') {
        /* баштовий кран: ґратчаста башта 4×4 (крізь грані й усередині можна пролетіти), стріла, противага, гак */
        const h = o.h || 36, J = o.jib || 28, Y = '#e8b21a', yc = 0xe8b21a, x = o.x, z = o.z, a = 2;
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.obBox(x + sx * a - 0.18, x + sx * a + 0.18, z + sz * a - 0.18, z + sz * a + 0.18, gy, gy + h, yc);
        for (let L = 4; L <= h; L += 4) {
          const y = gy + L;
          this.obBox(x - a, x + a, z - a - 0.13, z - a + 0.13, y - 0.13, y + 0.13, yc); this.obBox(x - a, x + a, z + a - 0.13, z + a + 0.13, y - 0.13, y + 0.13, yc);
          this.obBox(x - a - 0.13, x - a + 0.13, z - a, z + a, y - 0.13, y + 0.13, yc); this.obBox(x + a - 0.13, x + a + 0.13, z - a, z + a, y - 0.13, y + 0.13, yc);
          for (const [p, q] of [[[-a, -a], [a, -a]], [[a, -a], [a, a]], [[a, a], [-a, a]], [[-a, a], [-a, -a]]]) this.obRod(new V3(x + p[0], y - 4, z + p[1]), new V3(x + q[0], y, z + q[1]), 0.06, yc);
        }
        this.obBox(x - 3, x + 3, z - 3, z + 3, gy, gy + 0.8, 0x8a877f, LT.plaster);           // фундамент
        /* стріла: трикутна ферма вздовж +x, всередину можна залетіти з кінця */
        const top = gy + h, jw = 1.7, jh = 3.4, x0 = x + a, x1 = x + a + J;
        this.obBox(x0, x1, z - jw - 0.14, z - jw + 0.14, top - 0.14, top + 0.14, yc); this.obBox(x0, x1, z + jw - 0.14, z + jw + 0.14, top - 0.14, top + 0.14, yc);
        this.obBox(x0, x1, z - 0.14, z + 0.14, top + jh - 0.14, top + jh + 0.14, yc);
        for (let d = 0; d < J; d += 3) { const px = x0 + d; for (const s of [-1, 1]) { this.obRod(new V3(px, top, z + s * jw), new V3(px + 1.5, top + jh, z), 0.05, yc); this.obRod(new V3(px + 1.5, top + jh, z), new V3(px + 3, top, z + s * jw), 0.05, yc); } this.obRod(new V3(px, top, z - jw), new V3(px, top, z + jw), 0.05, yc); }
        /* оголовок, противага, кабіна, тяги */
        const apex = new V3(x, top + 8, z);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.obRod(new V3(x + sx * a, top, z + sz * a), apex, 0.12, yc);
        this.obBox(x - a - 11, x - a, z - 1.2, z + 1.2, top - 0.2, top + 0.4, yc);
        this.obBox(x - a - 9, x - a - 6, z - 1.1, z + 1.1, top + 0.4, top + 2.6, 0x8a877f, LT.plaster);
        this.obBox(x - a, x + 0.5, z + a, z + a + 1.8, top - 2.6, top, 0xf2f2f0);
        for (const [p, q] of [[apex, new V3(x1 - 2, top + jh, z)], [apex, new V3(x - a - 10, top + 0.4, z)]]) { const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([p, q]), new THREE.LineBasicMaterial({ color: 0x333333 })); W.group.add(ln); W.wires.push({ a: p.clone(), b: q.clone() }); }
        /* гак із вантажем */
        if (o.hook !== false) { const hx = x0 + J * 0.62, hy = top - (o.hookDrop || 16); const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(hx, top, z), new V3(hx, hy, z)]), new THREE.LineBasicMaterial({ color: 0x222222 })); W.group.add(ln); W.wires.push({ a: new V3(hx, top, z), b: new V3(hx, hy + 1, z) }); this.obBox(hx - 1.2, hx + 1.2, z - 1.2, z + 1.2, hy - 2, hy, 0x9a978f, LT.plaster); }
      } else if (o.k === 'wall') {
        /* стіна з вікнами-прорізами; axis — уздовж якої осі стіна */
        const w = o.w || 20, h = o.h || 8, t = (o.t || 0.4) / 2, holes = o.holes || [], X = o.axis !== 'z';
        const cuts = [-w / 2, w / 2]; holes.forEach(H => cuts.push(H[0] - H[2] / 2, H[0] + H[2] / 2)); cuts.sort((p, q) => p - q);
        for (let i = 0; i < cuts.length - 1; i++) {
          const a0 = cuts[i], a1 = cuts[i + 1]; if (a1 - a0 < 0.01) continue;
          const mid = (a0 + a1) / 2, H = holes.find(q => mid > q[0] - q[2] / 2 && mid < q[0] + q[2] / 2);
          const seg = (y0, y1) => { if (y1 - y0 < 0.05) return; if (X) this.obBox(o.x + a0, o.x + a1, o.z - t, o.z + t, gy + y0, gy + y1, o.c || 0xb9b2a5, LT.plaster); else this.obBox(o.x - t, o.x + t, o.z + a0, o.z + a1, gy + y0, gy + y1, o.c || 0xb9b2a5, LT.plaster); };
          if (!H) seg(-1, h); else { seg(-1, H[1]); seg(H[1] + H[3], h); }
        }
        holes.forEach(H => { /* рамка прорізу для видимості */ const c = 0xff8a1a, y0 = gy + H[1], y1 = y0 + H[3], p0 = H[0] - H[2] / 2, p1 = H[0] + H[2] / 2, e = t + 0.05;
          if (X) { this.obBox(o.x + p0, o.x + p1, o.z - e, o.z + e, y0 - 0.12, y0, c, null, false); this.obBox(o.x + p0, o.x + p1, o.z - e, o.z + e, y1, y1 + 0.12, c, null, false); }
          else { this.obBox(o.x - e, o.x + e, o.z + p0, o.z + p1, y0 - 0.12, y0, c, null, false); this.obBox(o.x - e, o.x + e, o.z + p0, o.z + p1, y1, y1 + 0.12, c, null, false); } });
      } else if (o.k === 'poles') {
        /* слаломні стовпи: червоно-білі */
        for (const [px, pz] of o.pts) { const py = W.height(px, pz), hh = o.h || 10; for (let k = 0; k < hh; k += 1.25) { const c = cyl(0.25, 0.25, 1.25, (k / 1.25) % 2 ? 0xffffff : 0xd8262b, 8); c.position.set(px, py + k + 0.62, pz); W.group.add(c); } W.trees.push({ x: px, z: pz, r: 0.3, h: py + hh }); W.addGrid(W.trees.length - 1); }
      } else if (o.k === 'box') {
        const w = o.w || 6, d = o.d || 6, y0 = o.y0 || 0, hh = o.h || 3;
        this.obBox(o.x - w / 2, o.x + w / 2, o.z - d / 2, o.z + d / 2, gy + (y0 ? y0 : -1), gy + y0 + hh, o.c || 0x8a877f, o.tex === false ? null : LT.plaster);
      } else if (o.k === 'containers') {
        /* ряд контейнерів (коридор): уздовж x */
        const n = o.n || 4, cols = [0x2f5d8a, 0xa63a2a, 0x3d6b3a, 0xc08a2a];
        for (let i = 0; i < n; i++) { const cx = o.x + (i - (n - 1) / 2) * 6.2; for (let lv = 0; lv < (o.lv || 1); lv++) this.obBox(cx - 3, cx + 3, o.z - 1.25, o.z + 1.25, gy + lv * 2.6 - (lv ? 0 : 1), gy + lv * 2.6 + 2.6, cols[(i + lv) % 4]); }
      }
    }
  }
  /* ---------- ТРЕНУВАННЯ: етапи траси ---------- */
  buildCourse(){
    const m = this.m, W = this.world, sc = this.scene;
    this.course = []; this.cIdx = 0;
    if (!m.course) return;
    let prev = [m.start.x, m.start.z];
    m.course.forEach((c, i) => {
      const C = Object.assign({ done: false, hold: 0 }, c);
      const N = c.net != null && W.dz && W.dz.nets[c.net];
      if (N) { C.x = (N.a[0] + N.b[0]) / 2; C.z = (N.a[1] + N.b[1]) / 2; C.y = 2.3; C.r = 1.9; C.dir = Math.atan2(N.b[1] - N.a[1], N.b[0] - N.a[0]); }
      const gy = W.height(C.x, C.z), dir = C.dir != null ? C.dir : Math.atan2(C.z - prev[1], C.x - prev[0]);
      C.normal = new V3(Math.cos(dir), 0, Math.sin(dir)); C.lastSide = null;
      const k = C.k || 'ring';
      if (k === 'ring') {
        C.r = C.r || 4; C.pos = new V3(C.x, gy + (C.y || 4), C.z);
        C.mesh = new THREE.Mesh(new THREE.TorusGeometry(C.r, 0.26, 10, 40), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.35, fog: false }));
        C.mesh.position.copy(C.pos); C.mesh.rotation.y = -dir + Math.PI / 2; sc.add(C.mesh);
      } else if (k === 'frame') {
        /* прямокутні ворота з труб (стійки мають колізію) */
        const w = C.w || 5, h = C.h || 3.5, y0 = C.y || 0.5, px = -Math.sin(dir), pz = Math.cos(dir);
        C.pos = new V3(C.x, gy + y0 + h / 2, C.z); C.w = w; C.h = h;
        const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xff8a1a, transparent: true, opacity: 0.55, fog: false });
        const post = (s) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, y0 + h, 0.3), mat); b.position.set(C.x + px * s * (w / 2 + 0.15), gy + (y0 + h) / 2, C.z + pz * s * (w / 2 + 0.15)); g.add(b); const X = b.position.x, Z = b.position.z; W.boxes.push({ x0: X - 0.15, x1: X + 0.15, z0: Z - 0.15, z1: Z + 0.15, y1: gy + y0 + h, what: 'конструкція' }); };
        post(-1); post(1);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.3, 0.3), mat); bar.position.set(C.x, gy + y0 + h + 0.15, C.z); bar.rotation.y = -dir + Math.PI / 2; g.add(bar);
        if (y0 > 0.4) { const b2 = bar.clone(); b2.position.y = gy + y0 - 0.15; g.add(b2); }
        sc.add(g); C.mesh = g; C.mat = mat;
      } else if (k === 'hover') {
        C.r = C.r || 3; C.s = C.s || 3; C.pos = new V3(C.x, gy + (C.y || 5), C.z);
        C.mesh = new THREE.Mesh(new THREE.SphereGeometry(C.r, 18, 12), new THREE.MeshBasicMaterial({ color: 0x5fd7ff, transparent: true, opacity: 0.12, depthWrite: false, fog: false, wireframe: true }));
        C.mesh.position.copy(C.pos); sc.add(C.mesh);
      } else if (k === 'drop' || k === 'land') {
        C.r = C.r || (k === 'land' ? 2.5 : 3); C.pos = new V3(C.x, gy + 0.08, C.z);
        const g = new THREE.Group();
        const rings = k === 'drop' ? [[C.r, 0xd8262b], [C.r * 0.66, 0xffffff], [C.r * 0.33, 0xd8262b]] : [[C.r, 0x2a2b2c], [C.r * 0.85, 0xffd166]];
        rings.forEach(([rr, cc], j) => { const d = new THREE.Mesh(new THREE.CircleGeometry(rr, 32), new THREE.MeshBasicMaterial({ color: cc, fog: false, polygonOffset: true, polygonOffsetFactor: -2 - j })); d.rotation.x = -Math.PI / 2; d.position.y = j * 0.02; g.add(d); });
        if (k === 'land') { const hb = (w, d, x, z) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: 0x2a2b2c, polygonOffset: true, polygonOffsetFactor: -6 })); b.rotation.x = -Math.PI / 2; b.position.set(x, 0.06, z); g.add(b); }; hb(0.35, 2.2, -0.6, 0); hb(0.35, 2.2, 0.6, 0); hb(1.2, 0.3, 0, 0); }
        g.position.copy(C.pos); sc.add(g); C.mesh = g;
      } else if (k === 'hit') {
        /* мішень: дерев'яний щит із колами на стовпі */
        const y = C.y || 1.6; C.pos = new V3(C.x, gy + y, C.z); C.r = C.r || 1.4;
        const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x2 = cv.getContext('2d');
        [[64, '#f4efe2'], [52, '#d8262b'], [38, '#f4efe2'], [24, '#d8262b'], [10, '#f4efe2']].forEach(([rr, cc]) => { x2.fillStyle = cc; x2.beginPath(); x2.arc(64, 64, rr, 0, 7); x2.fill(); });
        const g = new THREE.Group(), face = new THREE.Mesh(new THREE.CircleGeometry(C.r, 32), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.DoubleSide }));
        face.position.y = y; g.add(face); const p = cyl(0.08, 0.1, y, 0x6a4a2a, 6); p.position.y = y / 2; g.add(p);
        g.position.set(C.x, gy, C.z); g.rotation.y = -dir - Math.PI / 2; sc.add(g); C.mesh = g;
      }
      C.k = k; this.course.push(C); prev = [C.x, C.z];
    });
    this.courseHi();
  }
  courseHi(){
    this.course.forEach((C, i) => {
      const cur = i === this.cIdx, mats = []; C.mesh.traverse(o => { if (o.material && o.material.transparent) mats.push(o.material); });
      if (C.done) { mats.forEach(mt => { mt.opacity = 0.18; mt.color && C.k !== 'hit' && mt.color.setHex(0x7fd14a); }); return; }
      mats.forEach(mt => mt.opacity = C.k === 'hover' ? (cur ? 0.32 : 0.08) : cur ? 0.95 : 0.3);
    });
  }
  courseDone(C, txt){
    C.done = true; this.cIdx++; this.sfx.ring(); this.courseHi();
    const n = this.course.length;
    if (this.cIdx >= n) { this.ui.message('ТРАСУ ПРОЙДЕНО!', 1.6, 'good'); this.finish(true, '', 1.4); }
    else this.ui.message((txt || 'ЕТАП') + ' ' + this.cIdx + '/' + n, 0.9, 'good');
  }
  courseStep(dt){
    const D = this.drone, W = this.world, m = this.m;
    /* пориви вітру (зносять і FPV, і «Мавік») */
    if (m.gust && D.alive && !this.over) { const t = this.t, g = m.gust * (0.55 + 0.45 * Math.sin(t * 0.9 + Math.sin(t * 2.3))); D.pos.x += Math.sin(t * 0.31) * g * dt; D.pos.z += Math.cos(t * 0.23 + 1) * g * dt; }
    if (!D.alive || this.over) return;
    const C = this.course[this.cIdx]; if (!C) return;
    const pulse = 1 + Math.sin(this.t * 6) * 0.05;
    if (C.k === 'ring' || C.k === 'frame') C.mesh.scale.setScalar(C.k === 'ring' ? pulse : 1);
    /* мішень, у яку врізались не за чергою */
    for (const H of this.course) if (H.k === 'hit' && !H.done && D.pos.distanceTo(H.pos) < H.r + 0.3) {
      if (H !== C) { this.fx.explosion(D.pos.clone(), false); this.crash('мішень'); return; }
      D.alive = false; this.sfx.motorStop(); this.explodeAt(H.pos.clone(), true); H.mesh.visible = false; this.courseDone(H, 'ВЛУЧАННЯ'); return;
    }
    const rel = D.pos.clone().sub(C.pos);
    if (C.k === 'ring' || C.k === 'frame') {
      const side = Math.sign(rel.dot(C.normal));
      if (C.lastSide != null && side !== C.lastSide && rel.length() < 40) {
        let ok;
        if (C.k === 'ring') ok = rel.clone().sub(C.normal.clone().multiplyScalar(rel.dot(C.normal))).length() < C.r + 0.2;
        else { const lat = rel.x * -C.normal.z + rel.z * C.normal.x; ok = Math.abs(lat) < C.w / 2 && Math.abs(rel.y) < C.h / 2; }
        if (ok) this.courseDone(C, C.k === 'frame' ? 'ВОРОТА' : 'КІЛЬЦЕ');
        else if (rel.length() < 12) this.ui.message('ПОВЗ — ТРЕБА КРІЗЬ', 0.8, 'warn');
      }
      C.lastSide = side;
    } else if (C.k === 'hover') {
      const inside = rel.length() < C.r;
      C.hold = inside ? C.hold + dt : Math.max(0, C.hold - dt * 2);
      C.mesh.material.color.setHex(inside ? 0x7fd14a : 0x5fd7ff);
      if (C.hold >= C.s) this.courseDone(C, 'ЗАВИСАННЯ');
    } else if (C.k === 'land') {
      const hd = Math.hypot(rel.x, rel.z), agl = D.pos.y - W.height(D.pos.x, D.pos.z), sp = D.vel.length();
      const ok = hd < C.r && agl < 1.9 && sp < 1.6;
      C.hold = ok ? C.hold + dt : 0;
      if (C.hold > 1) this.courseDone(C, 'ПОСАДКА');
    }
    if (C.k === 'drop' && D.ammo <= 0 && !this.bombs.length && !this.over) this.finish(false, 'Скиди закінчилися', 1.2);
  }
  courseDrop(p){
    const C = this.course[this.cIdx]; if (!C || C.k !== 'drop') return;
    const d = Math.hypot(p.x - C.pos.x, p.z - C.pos.z);
    if (d < C.r) this.courseDone(C, d < C.r * 0.33 ? 'ЯБЛУЧКО!' : 'ВЛУЧАННЯ');
    else this.ui.message('ПОВЗ — ' + d.toFixed(1) + ' м', 1, 'warn');
  }
  courseInfo(){
    const C = this.course && this.course[this.cIdx]; if (!C) return 'ТРАСУ ПРОЙДЕНО';
    const T = { ring: 'КІЛЬЦЕ', frame: 'ВОРОТА', hover: 'ЗАВИСНИ ' + C.hold.toFixed(1) + '/' + C.s + 'с', drop: 'СКИД У КОЛО', land: 'ПОСАДКА НА МАЙДАНЧИК', hit: 'УРАЗИ МІШЕНЬ' };
    return 'ЕТАП ' + (this.cIdx + 1) + '/' + this.course.length + ' · ' + T[C.k];
  }
  /* ---------- додаткові завдання місії: кожне виконане = +1 зірка ---------- */
  tasksEval(win){
    const m = this.m, D = this.drone, done = this.over;
    return (m.tasks || []).map(T => {
      let ok = false, fail = false, txt = T.txt;
      if (T.t === 'time') { ok = done && win && this.t <= T.s; fail = this.t > T.s || (done && !win); txt = txt || 'Швидше за ' + Math.floor(T.s / 60) + ':' + String(T.s % 60).padStart(2, '0'); if (!done && !fail) txt += ' · ' + Math.max(0, Math.ceil(T.s - this.t)) + 'с'; }
      else if (T.t === 'gates') { const n = this.gates.filter(g => g.done).length; ok = n >= this.gates.length && this.gates.length > 0; fail = done && !ok; txt = (txt || 'Пролетіти всі ворота') + ' ' + n + '/' + this.gates.length; }
      else if (T.t === 'jewel') { const n = T.n || 1; ok = (this.jewel || 0) >= n; fail = done && !ok; txt = (txt || 'Удар під сітку') + (n > 1 ? ' ' + (this.jewel || 0) + '/' + n : ''); }
      else if (T.t === 'bat') { ok = done && win && D.battery >= T.v; fail = done && !ok; txt = (txt || 'Фініш із зарядом ≥ ' + T.v + '%') + (done ? '' : ' · зараз ' + Math.max(0, Math.round(D.battery)) + '%'); }
      else if (T.t === 'drones') { ok = done && win && this.dronesUsed <= T.v; fail = this.dronesUsed > T.v || (done && !win); txt = txt || (T.v === 1 ? 'Одним дроном' : 'Не більше ' + T.v + ' дронів'); }
      else if (T.t === 'first') { const f = this.firstKill; ok = !!f && f.type === T.type; fail = !!f && !ok; txt = txt || 'Першою знищити головну ціль'; }
      else if (T.t === 'all') { const left = this.targets.filter(t => t.alive && !t.escaped).length; ok = left === 0 && this.targets.length > 0; fail = done && !ok; txt = (txt || 'Знищити все') + ' ' + this.destroyed + '/' + this.targets.length; }
      else if (T.t === 'noboost') { ok = done && win && !this.boostUsed; fail = this.boostUsed; txt = txt || 'Без бусту'; }
      else if (T.t === 'ammo') { ok = done && win && D.used <= T.v; fail = D.used > T.v; txt = txt || 'Не більше ' + T.v + ' скидів'; }
      return { txt, ok, fail };
    });
  }
  tasksDraw(){
    let e = document.getElementById('tasksOsd');
    if (!this.m || !this.m.tasks || !this.running) { if (e) e.remove(); return; }
    if (!e) { e = document.createElement('div'); e.id = 'tasksOsd'; e.className = 'osd'; e.style.cssText = 'position:fixed;left:max(12px,env(safe-area-inset-left));top:62px;z-index:6;font-size:11px;line-height:1.55;pointer-events:none;text-shadow:0 0 3px #000;background:rgba(0,0,0,.25);padding:4px 8px;border-radius:6px'; document.body.appendChild(e); }
    const hud = document.getElementById('hud'); e.hidden = !hud || hud.hidden || hud.classList.contains('cine');
    e.innerHTML = this.tasksEval(!!this.winRes).map(s => '<div style="color:' + (s.ok ? '#8be36a' : s.fail ? '#ff7a6a' : '#fff') + '">' + (s.ok ? '★' : s.fail ? '✗' : '☆') + ' ' + s.txt + '</div>').join('');
  }
  /* ---------- функції справжніх дронів ---------- */
  modeOsd(){
    const e = document.getElementById('modeTxt'), D = this.drone; if (!e || !D) return;
    e.textContent = D.kind === 'bomber' ? 'MAVIC' + (this.zoom > 1 ? ' · ZOOM ' + this.zoom + '×' : ' · СКИД') + (this.rth ? ' · RTH' : '') : 'FPV 7"' + (D.hover ? ' · ANGLE · ЗАВИС' : '');
    document.querySelectorAll('.hovb').forEach(b => b.classList.toggle('on', !!D.hover));
    document.querySelectorAll('.rthb').forEach(b => b.classList.toggle('on', !!this.rth));
    document.querySelectorAll('.zoomb').forEach(b => { b.textContent = '🔍 ' + (this.zoom || 1) + '×'; b.classList.toggle('on', this.zoom > 1); });
  }
  toggleHover(){
    const D = this.drone; if (!D || D.kind !== 'fpv' || !D.alive || this.over) return;
    D.hover = !D.hover; this.ui.message(D.hover ? 'РЕЖИМ ANGLE · ЗАВИСАННЯ' : 'РЕЖИМ ACRO · ПОЛІТ', 1.1); this.modeOsd();
  }
  cycleZoom(){
    const D = this.drone; if (!D || D.kind !== 'bomber' || this.over) return;
    const Z = [1, 2, 4, 8]; this.zoom = Z[(Z.indexOf(this.zoom) + 1) % Z.length]; this.ui.message('ZOOM ' + this.zoom + '×', 0.8); this.modeOsd();
  }
  toggleRth(){
    const D = this.drone; if (!D || D.kind !== 'bomber' || !D.alive || this.over) return;
    if (this.rth) { if (this.rth.ph === 'reload') return; this.rth = null; this.ui.message('RTH СКАСОВАНО', 1); }
    else { this.rth = { ph: 'fly', t: 0 }; this.ui.message('🏠 ПОВЕРНЕННЯ ДОДОМУ', 1.4); }
    this.modeOsd();
  }
  rthStep(dt, inp){
    const D = this.drone, W = this.world, m = this.m, R = this.rth;
    const manual = Math.abs(inp.x) + Math.abs(inp.y) + Math.abs(inp.up) > 0.35;
    if (manual && (R.ph === 'fly' || R.ph === 'land')) { this.rth = null; this.ui.message('RTH СКАСОВАНО — РУЧНЕ КЕРУВАННЯ', 1.2); this.modeOsd(); return; }
    const hx = m.start.x, hz = m.start.z, dx = hx - D.pos.x, dz = hz - D.pos.z, dist = Math.hypot(dx, dz), gy = W.height(D.pos.x, D.pos.z);
    inp.x = 0; inp.y = 0; inp.up = 0; inp.boost = false;
    if (R.ph === 'fly') {
      const want = Math.atan2(-dz, dx); let da = want - D.yaw; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      D.yaw += clamp(da, -dt * 1.8, dt * 1.8);
      inp.y = Math.abs(da) < 0.6 ? clamp(dist / 14, 0.15, 1) : 0; inp.boost = dist > 60;
      inp.up = clamp((gy + 25 - D.pos.y) / 6, 0, 1);
      if (dist < 3.5) R.ph = 'land';
    } else if (R.ph === 'land') {
      D.vel.x *= 0.9; D.vel.z *= 0.9; inp.up = clamp(-(D.pos.y - gy - 1.3) / 4, -1.4, 0);
      if (D.pos.y < gy + 1.4) { R.ph = 'reload'; R.t = 0; D.vel.set(0, 0, 0); this.ui.message('ПОСАДКА · МІНЯЄМО БАТАРЕЮ' + (D.ammo < D.ammo0 && D.kits > 0 ? ' Й ЧІПЛЯЄМО СКИДИ' : ''), 3.5, 'good'); }
    } else if (R.ph === 'reload') {
      R.t += dt; D.vel.set(0, 0, 0); D.pos.y = Math.max(D.pos.y, gy + 1.2);
      if (R.t > 4) {
        D.battery = m.battery; this.lowBat = false;
        if (D.ammo < D.ammo0 && D.kits > 0) { D.kits--; D.ammo = D.ammo0; this.kitMsg = false; this.ui.ammo(); this.ui.message('ЗАРЯДЖЕНО · ' + D.ammo + ' СКИДІВ · ЗЛІТ', 1.8, 'good'); }
        else this.ui.message(D.kits > 0 ? 'БАТАРЕЮ ЗАМІНЕНО · ЗЛІТ' : 'БАТАРЕЮ ЗАМІНЕНО · ЗАПАСНИХ СКИДІВ БІЛЬШЕ НЕМАЄ', 1.8, 'good');
        R.ph = 'up';
      }
    } else if (R.ph === 'up') {
      inp.up = 1; if (D.pos.y > gy + Math.max(20, m.start.alt * 0.8)) { this.rth = null; this.modeOsd(); }
    }
  }
  apasWarn(t){ if (this.t - this.apasT > 1.6) { this.apasT = this.t; this.ui.message('⚠ ' + t, 0.9, 'warn'); this.sfx.warn(); } }
  /* удар під сітку — ювелірна робота */
  jewelHit(C){
    this.jewel = (this.jewel || 0) + 1; this.dronesLeft++;
    if (this.world.dz) this.world.dz.tearNet(C, true);
    const jp = this.k.jewelPts; if (this.m.hunt) { this.points += jp; this.ui.points(jp, 1, true); }
    setTimeout(() => this.running && this.ui.message('💎 ЮВЕЛІРНО! УДАР ПІД СІТКУ · +1 ДРОН · +' + jp + ' ОЧОК', 2.6, 'good'), 350);
  }
  /* влучання в маскувальну сітку: 2 влучання по одній сітці добивають техніку під нею */
  netStrike(C, p, small){
    const dz = this.world.dz;
    this.fx.explosion(p, !small); this.sfx.boom(p.distanceTo(this.drone.pos)); this.shake = Math.max(this.shake, 0.5);
    const need = this.k.netHits, n = dz.tearNet(C, false, need);
    const under = this.targets.filter(t => t.alive && !t.fly && dz.underCanopy(C, t.pos));
    if (n >= need) { if (under.length) this.hits++; under.forEach(t => this.kill(t)); }
    else { under.forEach(t => this.fx.burn(t.pos.clone().add(new V3(0, 1, 0)), 14)); this.ui.message('ВЛУЧАННЯ ПО СІТЦІ ' + n + '/' + need + ' — ЩЕ ' + (need - n) + ' ДОБʼЄ ТЕХНІКУ', 2.2, 'warn'); }
    return n;
  }
  need(){ return this.m.hunt ? Infinity : this.m.need || 0; }
  destroyedCount(){ return this.m.mainOnly ? this.targets.filter(t => t.main && !t.alive).length : this.destroyed; }

  /* ---------- кінець ---------- */
  finish(win, reason, delay){
    if (this.over) return; this.over = true;
    const D = this.drone;
    const res = { win, reason, time: Math.round(this.t * 10) / 10, battery: Math.max(0, Math.round(D.battery)), used: D.used, ammo: this.m.ammo || 0, destroyed: this.destroyed, hits: this.hits, rings: this.rings.filter(r => r.done).length, drones: this.dronesUsed, escaped: this.convoy ? this.convoy.escaped : 0 };
    res.points = this.points;
    if (this.m.tasks) { this.winRes = win; const st = this.tasksEval(win); res.tasks = st; res.stars = win ? 1 + Math.min(2, st.filter(x => x.ok).length) : 0; this.tasksDraw(); }
    else res.stars = win ? this.m.stars(res) : 0;
    res.jewel = this.jewel || 0;
    res.score = this.m.hunt ? this.points : Math.round((this.jewel || 0) * this.k.jewelPts + (win ? 1000 : 0) + this.destroyed * 500 + res.rings * 150 + res.battery * 10 + Math.max(0, this.timeLimit - this.t) * 8 + (this.dronesLeft || 0) * 300);
    setTimeout(() => { this.running = false; this.sfx.motorStop(); this.sfx.staticStop(); this.ui.end(res); }, (delay || 1.6) * 1000);
  }
  crash(what){
    const D = this.drone; if (!D.alive) return;
    D.alive = false; this.sfx.motorStop(); if (window.RinoInput) window.RinoInput.rumble(1, 450);
    const why = what === 'ворожий FPV' ? 'Дрон збито ворожим FPV' : what === 'сітка' ? 'Дрон заплутався в протидроновій сітці' : what === 'РЕБ' ? 'Сигнал заглушено РЕБом' : what === 'батарея' ? 'Сіла батарея' : what === 'ЗРК' ? 'Дрон збито ракетою ЗРК' : what === 'кабель' ? 'Обірвався оптоволоконний кабель' : what === 'конструкція' ? 'Дрон врізався в конструкцію' : what === 'мішень' ? 'Мішень — останній етап, спершу пройди решту' : 'Дрон розбито';
    if (this.m.mode === 'kamikaze' && (this.dronesLeft > 0 || this.m.hunt)) {
      this.ui.lost('ВТРАТА СИГНАЛУ', why);
      return this.afterDroneLost(why);
    }
    if (what === 'ЗРК' || what === 'кабель') { this.ui.lost('ВТРАТА СИГНАЛУ', why); return this.finish(false, why, 1.8); }
    this.ui.lost('ВТРАТА СИГНАЛУ', what === 'земля' ? 'Дрон врізався в землю' : what === 'дерево' ? 'Дрон зачепив дерево' : what === 'дроти' ? 'Дрон заплутався в дротах' : what === 'будинок' ? 'Дрон врізався в будинок' : what === 'конструкція' ? 'Дрон врізався в конструкцію' : what === 'мішень' ? 'Мішень — останній етап' : what === 'сітка' ? 'Дрон заплутався в протидроновій сітці' : what === 'ворожий FPV' ? 'Дрон збито ворожим FPV' : what || '');
    this.finish(false, what === 'ворожий FPV' ? 'Дрон збито ворожим FPV' : what === 'сітка' ? 'Дрон заплутався в протидроновій сітці' : what === 'РЕБ' ? 'Сигнал заглушено РЕБом' : what === 'збито' ? 'Дрон збито ворогом' : what === 'батарея' ? 'Сіла батарея' : what === 'конструкція' ? 'Дрон врізався в конструкцію' : what === 'мішень' ? 'Мішень — останній етап, спершу пройди решту' : 'Дрон розбито: ' + what, 1.8);
  }

  afterDroneLost(failReason){
    if (this.over) return;
    if (this.m.hunt && this.dronesLeft <= 0) return this.finish(this.points > 0, this.points > 0 ? '' : 'Жодної цілі не знищено', 2.2);
    if (this.destroyedCount() >= this.need()) return this.finish(true, '', 2.2);
    if (this.dronesLeft > 0) { clearTimeout(this.rsT); this.rsT = setTimeout(() => { if (!this.over && this.running) this.respawn(); }, 1700); return; }
    this.finish(false, failReason || 'Дрони закінчилися', 2.2);
  }
  respawn(){
    const D = this.drone, m = this.m;
    this.dronesLeft--; this.dronesUsed++;
    D.pos.set(m.start.x, this.world.height(m.start.x, m.start.z) + m.start.alt, m.start.z);
    D.yaw = m.start.yaw; D.speed = 0; D.vel.set(0, 0, 0); D.battery = m.battery; D.alive = true; D.lost = 0; D.signal = 100; D.steer = 0; D.climb = 0; D.roll = 0; D.hover = false;
    this.lowBat = false; this.modeOsd(); this.sfx.motorStart();
    this.ui.respawn(this.dronesUsed, this.dronesLeft);
  }

  startKillcam(p, yaw, cb){
    this.kc = { p: p.clone(), t: 0, yaw, cb }; this.ui.cine(true);
  }
  /* Полювання: нова ціль далеко від дрона */
  huntScore(t){
    const H = this.hev, VAL = { tank: 300, mlrs: 400, bmp: 220, btr: 220, tigr: 150, truck: 120, gun: 250, msta: 450, sam: 450, rebst: 250, heli: 500, shahed: 250, hq: 500 };
    H.combo = this.t - H.lastKill < 20 ? Math.min(3, H.combo + 0.5) : 1; H.lastKill = this.t;
    const v = Math.round((VAL[t.type] || 150) * H.combo * (t.hvt ? 2.5 : 1));
    this.points += v; this.ui.points(v, H.combo, !!t.hvt);
  }
  freeSpot(minR, maxR){
    const D = this.drone, W = this.world;
    for (let i = 0; i < 50; i++) {
      const a = Math.random() * 6.28, r = minR + Math.random() * (maxR - minR), x = clamp(D.pos.x + Math.cos(a) * r, -430, 430), z = clamp(D.pos.z + Math.sin(a) * r, -430, 430);
      if (W.rivers.length && W.bank(x, z) < 4) continue;
      if (W.collide({ x, y: W.height(x, z) + 2, z }, 3.5)) continue;
      return [x, z];
    }
    return null;
  }
  huntSpawn(){
    const early = ['tank', 'bmp', 'btr', 'truck', 'tigr', 'mlrs', 'gun'], late = ['msta', 'sam', 'tank', 'btr'];
    const pool = this.t > 90 ? early.concat(late) : early, ty = pool[Math.floor(Math.random() * pool.length)];
    const p = this.freeSpot(160, 380); if (!p) return;
    const t = this.addT({ t: ty, x: p[0], z: p[1] });
    if (this.thermal) t.hot.forEach(h => h.material.emissive.setHex(0xffffff));
    this.ui.message('НОВА ЦІЛЬ: ' + this.tname(ty), 1.2, 'warn');
  }
  tname(ty){ return ({ tank: 'ТАНК Т-72', bmp: 'БМП-2', btr: 'БТР-82', tigr: '«ТИГР»', truck: '«УРАЛ»', mlrs: '«ГРАД»', gun: 'ГАУБИЦЯ', msta: '«МСТА-С»', sam: 'ЗРК «ТОР»', heli: 'ГЕЛІКОПТЕР', shahed: 'ШАХЕД' })[ty] || ty.toUpperCase(); }
  mkRoute(P){ const segs = []; let total = 0; for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); segs.push({ a: P[i], b: P[i + 1], l, s: total }); total += l; } return { segs, total }; }
  /* події «Полювання» */
  huntEvent(){
    const H = this.hev, W = this.world, kinds = ['convoy', 'raid', 'hvt', 'heli'];
    const k = kinds[H.n++ === 0 ? Math.floor(Math.random() * 3) : Math.floor(Math.random() * kinds.length)];
    if (!this.convoy) this.convoy = { escaped: 0 };
    if (k === 'convoy' && W.roads.length) {
      const road = W.roads[Math.floor(Math.random() * W.roads.length)].slice(); if (Math.random() < 0.5) road.reverse();
      const R = this.mkRoute(road), types = ['btr', 'truck', 'tank', 'mlrs', 'tigr', 'bmp', 'truck'];
      const n = 3 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) { const t = this.addT({ t: types[Math.floor(Math.random() * types.length)], x: road[0][0], z: road[0][1] }, true); t.route = R; t.dist = -i * 18; t.speed = 6.5; t.ev = true; t.shoots = false; if (this.thermal) t.hot.forEach(h => h.material.emissive.setHex(0xffffff)); }
      this.ui.message('📡 РОЗВІДКА: КОЛОНА НА ДОРОЗІ!', 2.2, 'warn');
    } else if (k === 'raid' || k === 'heli') {
      const n = k === 'raid' ? 3 : 1, side = Math.random() < 0.5 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const z0 = (Math.random() - 0.5) * 700, z1 = (Math.random() - 0.5) * 700, alt = k === 'heli' ? 28 : 55 + Math.random() * 25;
        const t = this.addT({ t: k === 'heli' ? 'heli' : 'shahed', x: side * 470, z: z0 }, true);
        t.route = this.mkRoute([[side * 470, z0, alt], [0, (z0 + z1) / 2, alt], [-side * 470, z1, alt]]); t.fly = true; t.speed = k === 'heli' ? 14 : 17; t.dist = -i * 9 * t.speed; t.ev = true;
        if (this.thermal) t.hot.forEach(h => h.material.emissive.setHex(0xffffff));
      }
      this.ui.message(k === 'raid' ? '🚨 ПОВІТРЯНА ТРИВОГА: ШАХЕДИ!' : '🚁 ГЕЛІКОПТЕР НАД ПОЛЕМ!', 2.2, 'warn');
    } else {
      const ty = ['msta', 'sam', 'mlrs', 'msta'][Math.floor(Math.random() * 4)], p = this.freeSpot(220, 420); if (!p) return;
      const t = this.addT({ t: ty, x: p[0], z: p[1] }); t.hvt = 60; t.ev = true;
      if (this.thermal) t.hot.forEach(h => h.material.emissive.setHex(0xffffff));
      this.ui.message('★ ЦІННА ЦІЛЬ: ' + this.tname(ty) + ' · 60 с · ×2.5 ОЧОК', 2.6, 'good');
    }
  }
  launchMissile(src){
    const m = new THREE.Group(); const b = cyl(0.12, 0.12, 2, 0xdddddd, 6); b.rotation.z = Math.PI / 2; m.add(b);
    m.position.copy(src.pos).add(new V3(0, 3.5, 0)); this.scene.add(m);
    this.missiles.push({ m, v: new V3(0, 30, 0), t: 0 }); this.sfx.noise(0.8, 1200, 0.5, 1); this.ui.message('⚠ ПУСК РАКЕТИ! ВНИЗ, ДО ЗЕМЛІ!', 1.6, 'bad');
  }

  /* ---------- головний цикл ---------- */
  loop(now){
    if (!this.running) return;
    requestAnimationFrame(this.loop);
    const cap = this.gfx && this.gfx.fps; if (cap && now - this.last < 1000 / cap - 2) return;
    let dt = (now - this.last) / 1000; this.last = now;
    this.fpsN++; this.fpsT += dt;
    if (this.fpsT > 0.5) { const fm = document.getElementById('fpsMeter'); if (fm) { fm.hidden = !(this.gfx && this.gfx.fpsMeter); if (!fm.hidden) fm.textContent = Math.round(this.fpsN / this.fpsT) + ' FPS · ' + this.renderer.info.render.calls + ' викликів'; } this.fpsN = 0; this.fpsT = 0; }
    if (this.paused || document.hidden) { if (this.paused && window.RinoInput && !document.hidden) { const r = window.RinoInput.read(this.drone ? this.drone.kind : 'fpv'); if (r.ev.includes('pause')) { const pm = document.getElementById('pauseM'); if (pm) pm.hidden = true; this.pause(false); } } return; }
    dt = Math.min(dt, 0.05);
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    if (this.droneView) { this.droneView.update(dt, this); this.droneView.render(this.renderer); }
  }
  readInput(){
    const I = this.input, K = I.keys;
    let x = I.x + (K.r ? 1 : 0) - (K.l ? 1 : 0), y = I.y + (K.f ? 1 : 0) - (K.b ? 1 : 0);
    let up = I.up + (K.up ? 1 : 0) - (K.dn ? 1 : 0), boost = I.boost || !!K.boost;
    let sx = 0, thr = null;
    /* геймпад, справжній пульт RC, телефон (js/input.js) */
    if (window.RinoInput) {
      const R = window.RinoInput.read(this.drone ? this.drone.kind : 'fpv');
      x += R.x; y += R.y; up += R.up; sx += R.sx; boost = boost || R.boost; if (R.thr != null) thr = R.thr;
      for (const e of R.ev) {
        if (e === 'drop') this.dropPressed(); else if (e === 'hover') this.toggleHover(); else if (e === 'cam') this.toggleCam();
        else if (e === 'thermal') this.toggleThermal(); else if (e === 'zoom') this.cycleZoom(); else if (e === 'rth') this.toggleRth();
        else if (e === 'bonus') { if (this.bonus) this.bonus.activate(); } else if (e === 'pause') this.ui.pause();
      }
      if (R.src && R.src !== this.padSrc) { this.padSrc = R.src; this.ui.message({ gamepad: '🎮 ГЕЙМПАД', rc: '🕹 ПУЛЬТ RC', phone: '📱 ТЕЛЕФОН' }[R.src] + ' АКТИВНИЙ', 1.2); }
    }
    return { x: clamp(x, -1, 1), y: clamp(y, -1, 1), up: clamp(up, -1, 1), sx: clamp(sx, -1, 1), boost, thr };
  }
  update(dt){
    this.tickBridge(dt);
    const D = this.drone, W = this.world, m = this.m;
    W.tick(dt);
    if (this.kc) {
      const K = this.kc; K.t += dt;
      this.fx.update(dt * 0.4, W);
      if (this.wrecks && this.wrecks.length) this.wrecks = this.wrecks.filter(w => w.update(dt * 0.4));
      const a = K.yaw + Math.PI * 0.8 + K.t * 0.45, r = 20 + K.t * 4;
      this.camera.position.set(K.p.x + Math.cos(a) * r, K.p.y + 7 + K.t * 2.5, K.p.z - Math.sin(a) * r);
      this.camera.lookAt(K.p.x, K.p.y + 2, K.p.z);
      if (Math.abs(this.camera.fov - 55) > 0.1) { this.camera.fov = 55; this.camera.updateProjectionMatrix(); }
      this.sky.position.copy(this.camera.position);
      if (K.t > 2.3) { this.kc = null; this.ui.cine(false); this.camera.fov = this.baseFov; this.camera.updateProjectionMatrix(); K.cb(); }
      return;
    }
    if (!this.over) this.t += dt;
    let inp = this.readInput();
    const S = this.settings.sens;

    /* РЕБ */
    let reb = 0;
    const agl = D.pos.y - W.height(D.pos.x, D.pos.z);
    for (const z of this.reb) {
      const d = Math.hypot(D.pos.x - z.x, D.pos.z - z.z, (D.pos.y - z.gr.position.y) * 0.6);
      if (d < z.R) reb = Math.max(reb, (1 - d / z.R) * 1.15 * clamp((agl - 6) / 26, 0.12, 1));
      z.wire.rotation.y += dt * 0.15;
    }
    reb = clamp(reb * this.k.reb, 0, 1);
    if (m.fiber) {
      reb = 0; D.cable = m.fiber - Math.hypot(D.pos.x - m.start.x, D.pos.z - m.start.z);
      if (D.alive && !this.over && D.cable <= 0) this.crash('кабель');
      if (this.cable) {
        const p = this.cable.geometry.attributes.position, sx = m.start.x, sz = m.start.z, sy = W.height(sx, sz) + 1;
        for (let i = 0; i < 16; i++) { const k = i / 15, x = lerp(sx, D.pos.x, k), z = lerp(sz, D.pos.z, k); p.setXYZ(i, x, Math.max(W.height(x, z) + 0.3, lerp(sy, D.pos.y - 0.3, k) - Math.sin(Math.PI * k) * 6), z); }
        p.needsUpdate = true;
      }
    }
    D.signal = lerp(D.signal, 100 * (1 - reb), dt * 4);
    if (D.alive && !this.over) {
      if (D.signal < 8) { D.lost += dt; if (D.lost > 2.2) { this.crash('РЕБ'); } } else D.lost = Math.max(0, D.lost - dt);
      if (reb > 0.05) { inp.x += (Math.sin(this.t * 13) + Math.sin(this.t * 7.7)) * reb * 0.55; inp.y += Math.sin(this.t * 9.3) * reb * 0.45; }
    }
    this.sfx.staticSet(D.alive ? reb : 0);

    if (D.alive) {
      if (D.kind === 'fpv') {
        const inv = this.settings.invert ? -1 : 1;
        D.steer = lerp(D.steer, inp.x, dt * (reb > 0.1 ? 3 : 7));
        D.climb = lerp(D.climb, inp.y * inv, dt * 6);
        D.yaw -= D.steer * 1.75 * S * dt;
        if (D.hover && inp.boost) { D.hover = false; this.modeOsd(); }
        const thrOn = inp.thr != null;   /* справжній пульт: газ задає швидкість, низький газ — зависання */
        const target = thrOn ? (D.battery > 3 ? inp.thr : Math.min(inp.thr, 0.6)) * 40 * this.k.spd : D.hover ? 0 : (inp.boost && D.battery > 3 ? 40 : 24) * this.k.spd;
        D.speed = lerp(D.speed, target, dt * (D.hover || thrOn ? 2.4 : 1.6));
        const pitch = D.climb * 0.55;
        D.vel.set(Math.cos(D.yaw) * Math.cos(pitch), Math.sin(pitch), -Math.sin(D.yaw) * Math.cos(pitch)).multiplyScalar(D.speed);
        /* режим ANGLE / зависання: на малій швидкості стік вгору-вниз керує газом */
        if (D.hover || thrOn) { D.vel.y += D.climb * 5 * clamp(1 - D.speed / 12, 0, 1); if (D.hover || D.speed < 6) D.battery -= dt * this.k.hover * this.k.bat; }
        if (thrOn && inp.thr > 0.62) D.battery -= dt * (inp.thr - 0.6) * 1.8 * this.k.bat;
        D.roll = lerp(D.roll, D.steer * 0.55, dt * 6);
        D.battery -= dt * (0.62 + (inp.boost && !thrOn ? 0.75 : 0)) * this.k.bat;
        D.camPitchT = (this.camMode ? -0.6 : -0.05) + pitch * 0.85;
      } else {
        if (this.rth) this.rthStep(dt, inp);
        D.steer = lerp(D.steer, inp.x, dt * 6);
        D.yaw -= D.steer * 1.2 * S * dt;
        const fwd = new V3(Math.cos(D.yaw), 0, -Math.sin(D.yaw));
        const vmax = (inp.boost ? 19 : 13) * this.k.spd;
        const tv = fwd.clone().multiplyScalar(inp.y * vmax).add(new V3(-fwd.z, 0, fwd.x).multiplyScalar((inp.sx || 0) * vmax * 0.8));
        D.vel.x = lerp(D.vel.x, tv.x, dt * 1.8); D.vel.z = lerp(D.vel.z, tv.z, dt * 1.8);
        D.vel.y = lerp(D.vel.y, inp.up * 7, dt * 3);
        D.roll = lerp(D.roll, D.steer * 0.18, dt * 5);
        D.battery -= dt * (0.33 + (inp.boost ? 0.25 : 0)) * this.k.bat;
        D.camPitchT = this.camMode ? -(Math.PI / 2 - this.baseFov * Math.PI / 180 * 0.32) : -0.12;
        if (D.pos.y + D.vel.y * dt > W.height(D.pos.x, D.pos.z) + 160) D.vel.y = Math.min(0, D.vel.y);
        /* датчики перешкод (APAS): гальмують перед деревом, будинком, дротами й землею */
        if (!this.rth || this.rth.ph === 'fly') {
          const hv = Math.hypot(D.vel.x, D.vel.z);
          if (hv > 1.5) { const pr = D.pos.clone(); pr.x += D.vel.x * 0.8; pr.z += D.vel.z * 0.8; const ob = W.collide(pr, 0.7); if (ob) { if (this.k.apas) { D.vel.x *= -0.15; D.vel.z *= -0.15; this.apasWarn('ПЕРЕШКОДА — ГАЛЬМУЮ'); } else this.apasWarn('ПЕРЕШКОДА ПОПЕРЕДУ!'); } }
          const gy = W.height(D.pos.x + D.vel.x * 0.5, D.pos.z + D.vel.z * 0.5);
          if (D.vel.y < 0 && D.pos.y + D.vel.y * 0.6 < gy + 1.6 && !(this.rth && this.rth.ph !== 'fly')) { if (this.k.apas) { D.vel.y = 0; this.apasWarn('ДАТЧИК: ЗЕМЛЯ ПОРУЧ'); } else this.apasWarn('НИЗЬКО НАД ЗЕМЛЕЮ!'); }
        }
      }
      D.pos.addScaledVector(D.vel, dt);
      // межа зони
      const lim = 470;
      if (Math.abs(D.pos.x) > lim || Math.abs(D.pos.z) > lim) {
        D.pos.x = clamp(D.pos.x, -lim, lim); D.pos.z = clamp(D.pos.z, -lim, lim);
        if (D.kind === 'fpv') D.yaw += Math.PI * dt * 1.4;
        if (!this.edgeMsg || this.t - this.edgeMsg > 2) { this.ui.message('МЕЖА ЗОНИ ПОЛЬОТУ', 1.2, 'warn'); this.edgeMsg = this.t; }
      }
      if (D.kind === 'fpv') D.pos.y = Math.min(D.pos.y, W.height(D.pos.x, D.pos.z) + 220);
      if (D.battery <= 0 && !this.over) { D.battery = 0; this.crash('батарея'); }
      else if (D.battery < 15 && !this.lowBat && !this.over) { this.lowBat = true; this.ui.message('НИЗЬКИЙ ЗАРЯД!', 1.5, 'warn'); this.sfx.warn(); }

      // зіткнення
      if (!this.over) {
        for (const t of this.targets) {
          if (!t.alive) continue;
          const d = Math.hypot(D.pos.x - t.pos.x, D.pos.z - t.pos.z), dy = D.pos.y - t.pos.y;
          if (t.fly ? (t.g.visible && D.pos.distanceTo(t.pos) < t.rad) : (d < t.rad && dy < t.top + 1 && dy > t.y0)) {
            if (m.mode === 'kamikaze') {
              const jc = !t.fly && W.dz && W.dz.canopyOver && W.dz.canopyOver(D.pos);
              if (jc) this.jewelHit(jc);
              D.alive = false; this.sfx.motorStop();
              const hp = t.fly ? t.pos.clone() : t.pos.clone().setY(Math.max(t.pos.y + 1, Math.min(D.pos.y, t.pos.y + t.top)));
              this.explodeAt(hp, true);
              const after = () => {
                this.ui.lost('ЦІЛЬ УРАЖЕНО', (this.dronesLeft > 0 || m.hunt) && this.destroyedCount() < this.need() ? 'Готуємо наступний дрон…' : 'Сигнал зник у момент удару');
                this.afterDroneLost(m.mainOnly ? 'Уражено не ту ціль — головна ціль ціла' : 'Дрони закінчилися — не всі цілі знищено');
              };
              if (this.settings.killcam !== false) this.startKillcam(hp, D.yaw, after); else after();
              return;
            } else { this.crash('ворожа техніка'); break; }
          }
        }
        const hit = W.collide(D.pos, 0.35);
        if (hit === 'сітка' && D.alive && m.mode === 'kamikaze' && W.dz && W.dz.lastNet) {
          const C = W.dz.lastNet; D.alive = false; this.sfx.motorStop();
          const n = this.netStrike(C, D.pos.clone()), need = this.k.netHits;
          this.ui.lost(n >= need ? 'СІТКУ ЗІРВАНО' : 'ВЛУЧАННЯ ПО СІТЦІ · ' + n + '/' + need, n >= need ? 'Техніку під навісом уражено' : 'Ще ' + (need - n) + ' влучання по цій сітці — і техніці кінець');
          this.afterDroneLost('Дрони закінчилися — не всі цілі знищено');
        } else if (hit && D.alive) {
          this.fx.explosion(D.pos.clone(), false); this.sfx.boom(0);
          if (m.mode === 'kamikaze') { this.ui.lost('ВТРАТА СИГНАЛУ', 'Дрон зачепив ' + (hit === 'земля' ? 'землю' : hit === 'дерево' ? 'дерево' : hit === 'дроти' ? 'дроти' : 'будинок')); D.alive = false; this.sfx.motorStop(); this.afterDroneLost('Дрон розбився, не долетівши до цілі'); }
          else this.crash(hit);
        }
      }
      this.sfx.motorSet(D.kind === 'fpv' ? clamp(D.speed / 40 + D.climb * 0.2, 0, 1) : clamp(D.vel.length() / 19 + 0.2, 0, 1), inp.boost);
    }

    /* ворожий вогонь по «Мавіку», що завис низько */
    if (D.kind === 'bomber' && D.alive && !this.over) {
      let danger = 0, shooter = null;
      for (const t of this.targets) if (t.alive && t.shoots) {
        const d = Math.hypot(D.pos.x - t.pos.x, D.pos.z - t.pos.z), h = D.pos.y - t.pos.y;
        if (d < 110 && h < 42) { const k = (1 - d / 110) * (1 - h / 42); if (k > danger) { danger = k; shooter = t; } }
      }
      D.expo = clamp(D.expo + (danger > 0 ? danger * dt * 0.75 * this.k.expo : -dt * 0.25), 0, 1);
      if (danger > 0 && Math.random() < dt * 6 * danger) this.tracer(shooter.pos.clone().setY(shooter.pos.y + 2.5), D.pos);
      if (D.expo >= 1) { this.fx.explosion(D.pos.clone(), false); this.crash('збито'); }
    }
    this.ui.danger(D.kind === 'bomber' ? D.expo : 0);

    /* колона і Шахеди */
    if (this.convoy) {
      const C = this.convoy;
      for (const t of this.targets) {
        if (t.falling) {
          t.fv.y -= 9.8 * dt; t.pos.addScaledVector(t.fv, dt); t.g.rotation.x += dt * 3; t.g.rotation.z -= dt * 1.5;
          if (Math.random() < dt * 20) this.fx.sprite(TEX.smoke, t.pos.clone(), { size: 2, v: new V3(0, 1, 0), life: 2.5, grow: 2, op: 0.7, color: 0x333333 });
          if (t.pos.y <= W.height(t.pos.x, t.pos.z)) { t.falling = false; t.g.visible = false; this.fx.explosion(t.pos.clone(), false); this.sfx.boom(t.pos.distanceTo(D.pos)); }
          continue;
        }
        if (!t.route || !t.alive || t.escaped) continue;
        const R = t.route;
        let v = t.speed * (C.alarm && !t.fly ? 1.15 : 1), offT = 0;
        /* рух колони: дистанція, затори біля підбитих машин, об'їзд по узбіччю */
        if (!t.fly && !R.water && t.dist > -5) {
          const sp = Math.min(14, (C.gap || 18) * 0.8);
          let gap = 1e9, ahead = null;
          for (const o of this.targets) {
            if (o === t || o.route !== R || o.escaped) continue;
            const dd = o.dist - t.dist;
            if (!o.alive && dd > -9 && dd < 30 && !R.rail) offT = (t.side || (t.side = Math.random() < 0.5 ? -1 : 1)) * 5.5;
            if (dd > 0 && dd < gap) { gap = dd; ahead = o; }
          }
          if (ahead && !ahead.alive) {
            if (R.rail) v = Math.min(v, Math.max(0, (gap - sp) * 0.7));
            else if (gap < 30) {
              if (t.stuck == null) t.stuck = Math.random() < (['truck', 'mlrs', 'tigr', 'fuel'].includes(t.type) ? 0.45 : 0.15);
              if (t.stuck) {
                offT = 0; v = Math.min(v, Math.max(0, (gap - 13) * 0.6)); t.waitT = (t.waitT || 0) + (v < 0.2 ? dt : 0);
                if (t.waitT > 7 + (t.d.x % 4)) t.stuck = false; // постояв і пішов в обхід
                if (v < 0.2 && !C.jamMsg) { C.jamMsg = true; this.ui.message('🚧 ЗАТОР У КОЛОНІ — ДОБИВАЙ!', 1.8, 'good'); }
              } else v = Math.min(v, 3.5);
            }
          } else if (ahead && gap < sp + 6) v = Math.min(v, (ahead.curV != null ? ahead.curV : v) * clamp((gap - sp) / 6, 0, 1.2));
          if (Math.abs((t.off || 0) - offT) > 0.3) v = Math.min(v, 4);
        }
        t.curV = v;
        t.dist += v * dt;
        const prevOff = t.off || 0; t.off = lerp(prevOff, offT, clamp(dt * 0.9, 0, 1));
        const d = clamp(t.dist, 0, R.total);
        const s = R.segs.find(s => d <= s.s + s.l) || R.segs[R.segs.length - 1];
        const nx = -(s.b[1] - s.a[1]) / s.l, nz = (s.b[0] - s.a[0]) / s.l;
        const k = (d - s.s) / s.l, x = lerp(s.a[0], s.b[0], k) + nx * t.off, z = lerp(s.a[1], s.b[1], k) + nz * t.off;
        const y = t.fly ? W.height(x, z) + lerp(s.a[2] || 60, s.b[2] || 60, k) : R.water ? W.waterY(x, z) + 0.1 + Math.sin(this.t * 2 + t.dist) * 0.08 : R.rail ? W.height(x, z) + 0.3 : W.height(x, z);
        t.pos.set(x, y, z); t.g.rotation.y = -Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]) - (v > 0.3 ? Math.atan2((t.off - prevOff) / Math.max(dt, 1e-3), v) : 0);
        if (t.fly) t.g.rotation.z = Math.sin(this.t * 2 + t.dist * 0.01) * 0.05;
        else if (!R.water && t.g.visible) { const se = SEAT[t.type] || [3, 1.3]; seatOn(W, t.g, se[0], se[1], R.rail ? -0.3 : 0.04, clamp(dt * 6, 0, 1)); }
        t.g.visible = t.dist > 0;
        if (t.dist >= R.total) {
          t.escaped = true; t.alive = false; t.g.visible = false; C.escaped++; this.ui.kill(t);
          this.ui.message(t.fly ? 'ШАХЕД ПРОРВАВСЯ!' : 'МАШИНА ВТЕКЛА!', 1.3, 'warn'); this.sfx.warn();
        }
      }
      const canStill = this.targets.filter(t => t.alive).length + this.destroyed;
      if (!this.over && !m.hunt && canStill < m.need) this.finish(false, m.flyers ? 'Шахеди прорвалися до міста' : 'Колона втекла — замало знищено', 1.2);
    }

    /* бомби */
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i]; b.t += dt;
      b.v.y -= 9.8 * dt; b.v.x += (this.wind.x - b.v.x) * 0.12 * dt; b.v.z += (this.wind.z - b.v.z) * 0.12 * dt;
      b.mesh.position.addScaledVector(b.v, dt);
      { /* хвостовик тримає ніс по траєкторії; легке хитання на старті й обертання */
        const dir = b.v.clone().normalize().negate(), wob = Math.max(0, 1 - b.t * 1.5) * 0.35;
        dir.x += Math.sin(b.t * 13 + b.wob) * wob; dir.z += Math.cos(b.t * 11 + b.wob) * wob; dir.normalize();
        b.mesh.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir); b.mesh.rotateY(b.t * b.spin);
      }
      const p = b.mesh.position;
      let boom = p.y <= W.height(p.x, p.z);
      if (W.dz && W.dz.netBlock(p) && W.dz.lastNet) { this.scene.remove(b.mesh); b.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); }); this.bombs.splice(i, 1); this.netStrike(W.dz.lastNet, p.clone(), true); continue; }
      if (W.dz && W.dz.netBlock(p)) { this.scene.remove(b.mesh); b.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); }); this.bombs.splice(i, 1); this.fx.small(p.clone(), 1.2); this.ui.message('СКИД ЗАСТРЯГ У СІТЦІ — ТРЕБА FPV ПІД НЕЇ', 1.6, 'warn'); continue; }
      for (const t of this.targets) if (t.alive && Math.hypot(p.x - t.pos.x, p.z - t.pos.z) < t.rad && p.y < t.pos.y + (t.top || 3.5) && p.y > t.pos.y + (t.y0 > 0 ? t.y0 : -3)) boom = true;
      if (boom || b.t > 15) {
        this.scene.remove(b.mesh); b.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); }); this.bombs.splice(i, 1);
        const hit = this.explodeAt(p.clone(), false);
        if (this.course && this.course.length) this.courseDrop(p);
        else if (!hit) this.ui.message('ПРОМАХ', 0.9, 'warn');
      }
    }
    if (!this.over && m.mode === 'drop') {
      if (this.destroyedCount() >= this.need()) { this.ui.message('ЗАВДАННЯ ВИКОНАНО!', 2, 'good'); this.finish(true, '', 2.4); }
      else if (D.ammo <= 0 && !this.bombs.length && !this.over && D.kits > 0 && !this.rth) {
        if (!this.kitMsg) { this.kitMsg = true; this.ui.message('СКИДИ СКІНЧИЛИСЯ · H / 🏠 — ДОДОМУ ПО ЗАПАСНИЙ КОМПЛЕКТ', 3.5, 'warn'); this.sfx.warn(); }
      }
      else if (D.ammo <= 0 && !this.bombs.length && !this.over && D.kits <= 0) {
        const conv = this.convoy ? 0 : 1;
        if (conv || this.targets.filter(t => t.alive).length) this.finish(false, 'Закінчилися боєприпаси', 1.5);
      }
    }

    /* кільця */
    if (this.rings.length && !this.over && D.alive) {
      const r = this.rings[this.ringIdx];
      if (r) {
        const rel = D.pos.clone().sub(r.pos), side = Math.sign(rel.dot(r.normal));
        if (r.lastSide != null && side !== r.lastSide) {
          const radial = rel.clone().sub(r.normal.clone().multiplyScalar(rel.dot(r.normal))).length();
          if (radial < 5.6) {
            r.done = true; r.mesh.material.color.setHex(0x7fd14a); r.mesh.material.opacity = 0.25; this.ringIdx++; this.sfx.ring();
            this.ui.message(this.ringIdx >= this.rings.length ? 'ФІНІШ!' : 'КІЛЬЦЕ ' + this.ringIdx + '/' + this.rings.length, 0.9, 'good');
            if (this.ringIdx >= this.rings.length) this.finish(true, '', 1.2);
          }
        }
        r.lastSide = side;
      }
      this.rings.forEach((rr, i) => { if (!rr.done) { rr.mesh.material.opacity = i === this.ringIdx ? 0.95 : 0.3; rr.mesh.scale.setScalar(i === this.ringIdx ? 1 + Math.sin(this.t * 6) * 0.04 : 1); } });
    }

    if (this.course && this.course.length) this.courseStep(dt);
    /* ворота-завдання */
    if (this.gates && this.gates.length && !this.over && D.alive) {
      for (const gt of this.gates) {
        if (gt.done) { continue; }
        const rel = D.pos.clone().sub(gt.pos); if (rel.lengthSq() > 900) { gt.lastSide = null; continue; }
        const side = Math.sign(rel.dot(gt.normal));
        if (gt.lastSide != null && side !== gt.lastSide && rel.clone().sub(gt.normal.clone().multiplyScalar(rel.dot(gt.normal))).length() < gt.r + 0.3) {
          gt.done = true; gt.mesh.material.color.setHex(0x7fd14a); gt.mesh.material.opacity = 0.3; this.sfx.ring();
          const n = this.gates.filter(g => g.done).length; this.ui.message((gt.net ? 'ПІД СІТКОЮ! ' : 'ВОРОТА ') + n + '/' + this.gates.length, 1, 'good');
        }
        gt.lastSide = side;
      }
      this.gates.forEach(g => { if (!g.done) g.mesh.scale.setScalar(1 + Math.sin(this.t * 5) * 0.05); });
    }
    if (inp.boost && D.alive) this.boostUsed = true;
    this.taskT -= dt; if (this.taskT <= 0) { this.taskT = 0.3; this.tasksDraw(); }

    /* ЗРК: захоплення і ракети */
    let lockMax = 0;
    for (const t of this.targets) {
      if (!t.alive) continue;
      if (t.g.userData.rotor) { t.g.userData.rotor.rotation.y += dt * 25; t.g.userData.trotor.rotation.z += dt * 40; }
      if (t.g.userData.prop) t.g.userData.prop.rotation.x += dt * 50;
      if (t.type === 'gun') {
        t.fireT -= dt;
        if (t.fireT <= 0) {
          t.fireT = 5 + Math.random() * 4;
          const a = -t.g.rotation.y, tip = t.pos.clone().add(new V3(Math.cos(a) * 4.6, 3.5, Math.sin(a) * 4.6));
          this.fx.sprite(TEX.fire, tip, { size: 4, life: 0.18, add: true, grow: 6 });
          for (let i = 0; i < 6; i++) this.fx.sprite(TEX.smoke, tip.clone(), { size: 2, v: new V3(Math.cos(a) * 6 + (Math.random() - 0.5) * 2, 2 + Math.random() * 2, Math.sin(a) * 6), life: 2.5, grow: 3, op: 0.7, drag: 1, color: 0x888888 });
          this.sfx.boom(t.pos.distanceTo(D.pos) * 2.2 + 60);
          if (t.g.userData.barrel) { t.g.userData.barrel.position.x -= 0.5; setTimeout(() => t.g.userData.barrel && (t.g.userData.barrel.position.x += 0.5), 250); }
        }
      }
      if (t.type === 'sam') {
        if (t.g.userData.radar) t.g.userData.radar.rotation.y += dt * 5;
        const seen = D.alive && !this.over && t.pos.distanceTo(D.pos) < 230 && agl > 9;
        t.lock = clamp((t.lock || 0) + (seen ? dt : -dt * 1.5), 0, 3); t.cool = (t.cool || 0) - dt;
        if (seen && t.g.userData.turret) t.g.userData.turret.rotation.y = -Math.atan2(D.pos.z - t.pos.z, D.pos.x - t.pos.x) - t.g.rotation.y;
        if (t.lock >= 2.2 && t.cool <= 0 && !this.missiles.length) { this.launchMissile(t); t.cool = 7; }
        lockMax = Math.max(lockMax, t.lock / 2.2);
      }
    }
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const M = this.missiles[i]; M.t += dt;
      const masked = agl < 8 || !D.alive;
      if (!masked && M.t > 0.4) { const want = D.pos.clone().sub(M.m.position).normalize().multiplyScalar(62); M.v.lerp(want, Math.min(1, dt * 2.2)); }
      M.m.position.addScaledVector(M.v, dt); M.m.lookAt(M.m.position.clone().add(M.v)); M.m.rotateY(Math.PI / 2);
      if (Math.random() < 0.8) this.fx.sprite(TEX.smoke, M.m.position.clone(), { size: 1.4, life: 1.6, grow: 2, op: 0.7, color: 0xcccccc });
      this.fx.sprite(TEX.fire, M.m.position.clone(), { size: 1.1, life: 0.06, add: true });
      const hitD = D.alive && M.m.position.distanceTo(D.pos) < 4;
      if (hitD || M.t > 8 || M.m.position.y < W.height(M.m.position.x, M.m.position.z)) {
        this.fx.explosion(M.m.position.clone(), false); this.sfx.boom(M.m.position.distanceTo(D.pos));
        this.scene.remove(M.m); this.missiles.splice(i, 1);
        if (hitD) this.crash('ЗРК');
      }
    }
    if (lockMax > 0 && D.alive) { this.lockBeep = (this.lockBeep || 0) - dt; if (this.lockBeep <= 0) { this.sfx.beep(900 + lockMax * 600, 0.05, 'square', 0.08); this.lockBeep = 0.45 - lockMax * 0.33; } }
    this.ui.sam(D.alive ? lockMax : 0, this.missiles.length > 0);

    if (m.hunt && !this.over) {
      if (this.t > this.hev.next) { this.hev.next = this.t + 35 + Math.random() * 25; this.huntEvent(); }
      for (const t of this.targets) if (t.alive && t.hvt) { t.hvt -= dt; if (t.hvt <= 0) { t.alive = false; t.g.visible = false; if (t.pig) t.pig.visible = false; this.ui.message('Цінна ціль відійшла в укриття', 1.4, 'warn'); this.ui.kill(t); } }
    }
    if (!this.over && this.t > this.timeLimit) { if (m.hunt) this.finish(this.points > 0, 'Час вийшов', 0.5); else this.finish(false, 'Час вийшов', 0.5); }

    /* свині падають */
    for (const t of this.targets) if (t.pig && t.fall != null && t.fall < 1) { t.fall += dt * 2; t.pig.material.rotation = -t.fall * 1.4; t.pig.position.y -= dt * 0.8; }

    /* камера */
    D.camPitch = lerp(D.camPitch, D.camPitchT, dt * 4);
    this.camera.position.copy(D.pos);
    this.shake = Math.max(0, this.shake - dt * 1.8);
    const sh = this.shake * 0.05, wob = D.kind === 'fpv' ? Math.sin(this.t * 31) * 0.002 + Math.sin(this.t * 17) * 0.002 : Math.sin(this.t * 2.1) * 0.003;
    this.camera.rotation.set(D.camPitch + (Math.random() - 0.5) * sh + wob, D.yaw - Math.PI / 2 + (Math.random() - 0.5) * sh, -D.roll + (Math.random() - 0.5) * sh * 0.5);
    const fovT = D.kind === 'fpv' ? this.baseFov + clamp((D.speed - 24) / 16, 0, 1) * 12 : 2 * Math.atan(Math.tan(this.baseFov * Math.PI / 360) / (this.zoom || 1)) * 180 / Math.PI;
    if (Math.abs(this.camera.fov - fovT) > 0.05) { this.camera.fov = lerp(this.camera.fov, fovT, dt * 4); this.camera.updateProjectionMatrix(); }
    this.sky.position.copy(D.pos);
    if (this.stars) this.stars.position.copy(D.pos);
    this.sunSprite.position.copy(D.pos).add(new V3(...this.env.sunDir).normalize().multiplyScalar(1300));
    if (this.sun.castShadow) {
      const ahead = new V3(Math.cos(D.yaw), 0, -Math.sin(D.yaw)).multiplyScalar(D.kind === 'bomber' ? 20 : 60);
      const c = D.pos.clone().add(ahead); c.y = W.height(c.x, c.z);
      this.sun.target.position.copy(c); this.sun.position.copy(c).add(new V3(...this.env.sunDir).normalize().multiplyScalar(250));
    }
    if (this.snow) this.snow.update(dt, D.pos);
    if (this.rain) this.rain.update(dt, D.pos);

    /* приціл скиду */
    if (D.kind === 'bomber') {
      const p = D.alive ? this.predict() : null;
      this.aim.visible = this.aimDot.visible = !!p && D.ammo > 0;
      if (p) {
        this.aim.position.set(p.x, p.y + 0.4, p.z); this.aimDot.position.copy(this.aim.position);
        const on = this.targets.some(t => t.alive && Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < t.rad + 2.5 + this.k.blast);
        this.aim.material.color.setHex(on ? 0xff3b30 : 0xffffff);
        this.aim.scale.setScalar(clamp(agl / 60, 0.6, 2));
        this.aimOn = on;
      }
    }

    /* трасери */
    for (let i = this.tracers.length - 1; i >= 0; i--) { const tr = this.tracers[i]; tr.t -= dt; tr.l.material.opacity = tr.t * 4; if (tr.t <= 0) { this.scene.remove(tr.l); tr.l.geometry.dispose(); tr.l.material.dispose(); this.tracers.splice(i, 1); } }

    this.fx.update(dt, W);
    if (this.wrecks && this.wrecks.length) this.wrecks = this.wrecks.filter(w => w.update(dt));
    if (this.efpv) this.efpv.update(dt);
    if (this.ffpv) this.ffpv.update(dt);
    if (this.recon) this.recon.update(dt);
    if (this.bonus) this.bonus.update(dt);
    this.ui.frame(dt, { agl, reb });
  }
  tracer(a, b){
    const miss = new V3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 8);
    const g = new THREE.BufferGeometry().setFromPoints([a, b.clone().add(miss)]);
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffb04a, transparent: true, fog: false }));
    this.scene.add(l); this.tracers.push({ l, t: 0.25 });
  }
  /* для маркерів OSD */
  project(p){ const v = p.clone().project(this.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, behind: v.z > 1 }; }
}

window.Game = Game;
window.RinoKit = { World, Fx, makeVehicle, ENVS, TEX, texInit, imgTex, box, cyl, rng, hash2, clamp, lerp, col, smooth };
})();
