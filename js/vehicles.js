/* Детальні моделі ворожої техніки. Кожна модель будується один раз (прототип), деталі об'єднуються
   по матеріалах (мало викликів малювання), а для кожної машини копіюються лише матеріали. */
(function(){
'use strict';
const THREE = window.THREE, V3 = THREE.Vector3;
const R = (() => { let a = 99; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

/* ---------- текстури ---------- */
function ctex(size, draw, color){
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (color !== false) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const TX = {};
function tex(){
  if (TX.track) return TX;
  TX.track = ctex(128, (g, s) => {
    g.fillStyle = '#2b2a27'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) { g.fillStyle = '#4a4741'; g.fillRect(4, y + 2, s - 8, 10); g.fillStyle = '#1a1917'; g.fillRect(0, y + 12, s, 4); g.fillStyle = '#5c5850'; g.fillRect(s / 2 - 10, y + 3, 20, 8); }
    for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(90,70,45,${R() * 0.35})`; g.fillRect(R() * s, R() * s, 3, 2); }
  });
  TX.tire = ctex(128, (g, s) => { g.fillStyle = '#1d1d1c'; g.fillRect(0, 0, s, s); for (let x = 0; x < s; x += 12) { g.fillStyle = '#2f2e2c'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 8, s / 2); g.lineTo(x, s); g.lineTo(x + 5, s); g.lineTo(x + 13, s / 2); g.lineTo(x + 5, 0); g.fill(); } });
  TX.grille = ctex(64, (g, s) => { g.fillStyle = '#20211d'; g.fillRect(0, 0, s, s); for (let y = 2; y < s; y += 6) { g.fillStyle = '#4b4d44'; g.fillRect(0, y, s, 2); } });
  /* мапа нерівностей: панелі, зварні шви, вм'ятини */
  TX.normal = (() => {
    const s = 256, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 400; i++) { const v = 110 + R() * 40 | 0; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.beginPath(); g.arc(R() * s, R() * s, 2 + R() * 10, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(40,40,40,.9)'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { const x = R() * s, y = R() * s; g.strokeRect(x, y, 40 + R() * 90, 30 + R() * 70); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(200,200,200,.8)'; g.beginPath(); g.arc(R() * s, R() * s, 1.6, 0, 7); g.fill(); }
    const h = g.getImageData(0, 0, s, s).data, out = g.createImageData(s, s), o = out.data, H = (x, y) => h[(((y + s) % s) * s + ((x + s) % s)) * 4] / 255;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * 2.5, dy = (H(x, y + 1) - H(x, y - 1)) * 2.5, l = Math.hypot(dx, dy, 1), i = (y * s + x) * 4; o[i] = (-dx / l * 0.5 + 0.5) * 255; o[i + 1] = (-dy / l * 0.5 + 0.5) * 255; o[i + 2] = (1 / l * 0.5 + 0.5) * 255; o[i + 3] = 255; }
    g.putImageData(out, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  })();
  /* --- реалістичні текстури: шум, камуфляж, фарба, згоріле --- */
  const vh = (x, y, k) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(k | 0, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y, k, P) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = q => ((q % P) + P) % P;
    const a = vh(w(xi), w(yi), k), b = vh(w(xi + 1), w(yi), k), c = vh(w(xi), w(yi + 1), k), d = vh(w(xi + 1), w(yi + 1), k); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  /* безшовний fbm: період P клітинок на базовій частоті */
  const fbm = (x, y, k, P, oct) => { let t = 0, amp = 0.5, n = 0, f = 1; for (let i = 0; i < (oct || 4); i++) { t += amp * vn(x * f, y * f, k + i * 31, P * f); n += amp; f *= 2; amp *= 0.5; } return t / n; };
  const sm = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const pix = (size, fn) => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), im = g.createImageData(size, size), d = im.data;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const o = fn(x / size, y / size, x, y), i = (y * size + x) * 4; d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = o[3] == null ? 255 : o[3]; }
    g.putImageData(im, 0, 0); return { c, g }; };
  const fin = (c, color) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (color !== false) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  /* потертості, патьоки дощу, сколи до ґрунтовки */
  const wear = (g, s, k) => {
    for (let i = 0; i < 70 * k; i++) { const x = R() * s, y = R() * s, l = 10 + R() * 60; const gr = g.createLinearGradient(x, y, x, y + l); gr.addColorStop(0, 'rgba(25,22,15,0.16)'); gr.addColorStop(1, 'rgba(25,22,15,0)'); g.fillStyle = gr; g.fillRect(x, y, 1 + R() * 2, l); }
    for (let i = 0; i < 90 * k; i++) { g.fillStyle = R() < 0.6 ? `rgba(140,132,112,${0.12 + R() * 0.2})` : `rgba(38,34,26,${0.15 + R() * 0.2})`; const r = 0.5 + R() * 1.2; g.beginPath(); g.ellipse(R() * s, R() * s, r * (1 + R()), r, R() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 30 * k; i++) { g.fillStyle = `rgba(105,62,32,${0.15 + R() * 0.2})`; g.beginPath(); g.arc(R() * s, R() * s, 1 + R() * 3, 0, 7); g.fill(); }
  };
  /* трикольоровий камуфляж: зелений / пісок / темно-коричневий */
  { const s = 512, P = 5;
    const { c, g } = pix(s, (u, v) => {
      const n1 = fbm(u * P, v * P, 11, P, 4), n2 = fbm(u * P + 7.3, v * P + 2.1, 23, P, 4), gr = fbm(u * 64, v * 64, 5, 64, 2);
      let col = [72, 80, 52];
      const sand = sm(0.555, 0.575, n2), dark = sm(0.565, 0.585, n1);
      col = col.map((q, i) => q + ([132, 120, 84][i] - q) * sand);
      col = col.map((q, i) => q + ([46, 41, 31][i] - q) * dark);
      const k = 0.86 + gr * 0.28 + (R() - 0.5) * 0.06;
      return col.map(q => Math.min(255, q * k));
    });
    wear(g, s, 2); TX.camo = fin(c); }
  /* однотонна фарба з брудом і сколами (множиться на колір матеріалу) */
  { const s = 256, P = 4;
    const { c, g } = pix(s, (u, v) => { const n = fbm(u * P, v * P, 41, P, 5), k = 170 + n * 60 + (R() - 0.5) * 8; return [k, k, k * 0.96]; });
    wear(g, s, 0.6); TX.paint = fin(c); }
  /* згоріла техніка: іржа, кіптява, попіл */
  { const s = 512, P = 6;
    const { c } = pix(s, (u, v) => {
      const n = fbm(u * P, v * P, 71, P, 5), m = fbm(u * P * 2 + 3, v * P * 2, 83, P * 2, 3), gr = (R() - 0.5) * 14;
      let col = [24, 21, 19];
      col = col.map((q, i) => q + ([112, 58, 30][i] - q) * sm(0.5, 0.62, n));
      col = col.map((q, i) => q + ([74, 42, 26][i] - q) * sm(0.58, 0.7, m) * 0.8);
      col = col.map((q, i) => q + ([118, 112, 104][i] - q) * sm(0.66, 0.74, n) * 0.7);
      return col.map(q => Math.max(0, Math.min(255, q + gr)));
    });
    TX.burnt = fin(c); }
  /* жар, що тліє (emissiveMap) */
  { const s = 256, P = 6;
    const { c } = pix(s, (u, v) => { const n = fbm(u * P, v * P, 97, P, 4), h = sm(0.68, 0.82, n); return [255 * h, 110 * h * h, 25 * h * h * h]; });
    TX.embers = fin(c); }
  /* сітка «мангала» (прозорість через alphaTest) */
  { const s = 128, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
    g.strokeStyle = '#fff'; g.lineWidth = 3; for (let i = 0; i <= s; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(s, i); g.stroke(); }
    g.lineWidth = 1.2; for (let i = 16; i < s; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(s, i); g.stroke(); }
    TX.cage = fin(c); }
  /* колода */
  { const s = 128; const { c } = pix(s, (u, v) => { const n = fbm(u * 2, v * 16, 131, 16, 3), k = 0.75 + n * 0.5; return [104 * k, 78 * k, 52 * k]; }); TX.wood = fin(c); }
  return TX;
}

/* ---------- матеріали (набір на одну машину) ---------- */
function mats(){
  const T = tex();
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.78, metalness: 0.22, vertexColors: true }, o));
  const ns = k => new THREE.Vector2(k, k);
  const M = {
    camo: std({ color: 0xffffff, map: T.camo, normalMap: T.normal, normalScale: ns(0.7), roughness: 0.82 }),
    olive: std({ color: 0x66744b, map: T.paint, normalMap: T.normal, normalScale: ns(0.5) }),
    dark: std({ color: 0x3c3e36, map: T.paint, roughness: 0.7, metalness: 0.4 }),
    metal: std({ color: 0x6a6d66, map: T.paint, roughness: 0.42, metalness: 0.75 }),
    rubber: std({ color: 0x232321, map: T.paint, roughness: 0.95, metalness: 0 }),
    track: std({ color: 0xffffff, map: T.track, roughness: 0.85, metalness: 0.45 }),
    tire: std({ color: 0xffffff, map: T.tire, roughness: 0.95, metalness: 0 }),
    glass: std({ color: 0x1b2530, roughness: 0.08, metalness: 0.8 }),
    light: std({ color: 0xe8e2c8, roughness: 0.2, metalness: 0.3, emissive: 0x222018 }),
    grille: std({ color: 0xffffff, map: T.grille, roughness: 0.8 }),
    rust: std({ color: 0x9a6a48, map: T.paint, roughness: 0.9, metalness: 0.3 }),
    tarp: std({ color: 0x8e9068, map: T.paint, roughness: 1, metalness: 0 }),
    era: std({ color: 0x5c6942, map: T.paint, normalMap: T.normal, roughness: 0.8 }),
    engine: std({ color: 0x2d2e2a, roughness: 0.8 }),
    cage: std({ color: 0x4a4a40, map: T.cage, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.6 }),
    grey: std({ color: 0x9c9d96, map: T.paint, roughness: 0.55, metalness: 0.3 }),
    blackp: std({ color: 0x2a2b2a, map: T.paint, roughness: 0.6, metalness: 0.2 }),
    heli: std({ color: 0x6a7458, map: T.paint, normalMap: T.normal, normalScale: ns(0.4), roughness: 0.7 }),
    blur: new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    wood: std({ color: 0x9a8f80, map: T.wood, roughness: 0.95, metalness: 0 }),
    white: new THREE.MeshStandardMaterial({ map: window.Look.tex.z, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexColors: true })
  };
  for (const k of Object.keys(M)) M[k].name = k;
  return M;
}

/* ---------- примітиви ---------- */
function uvScale(g, su, sv){ const uv = g.attributes.uv; if (uv) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return g; }
function B(p, w, h, d, m, x, y, z, rx, ry, rz){ const o = new THREE.Mesh(uvScale(new THREE.BoxGeometry(w, h, d), Math.max(w, d) / 3, h / 3 + 0.2), m); o.position.set(x || 0, y || 0, z || 0); o.rotation.set(rx || 0, ry || 0, rz || 0); p.add(o); return o; }
function C(p, rt, rb, h, m, seg, x, y, z, axis, rot){ const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 10), m); o.position.set(x || 0, y || 0, z || 0); if (axis === 'x') o.rotation.z = Math.PI / 2; if (axis === 'z') o.rotation.x = Math.PI / 2; if (rot) o.rotation.y = rot; p.add(o); return o; }
function E(p, pts, depth, m, x, y, z){
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(q => s.lineTo(q[0], q[1])); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 }); g.translate(0, 0, -depth / 2); uvScale(g, 0.3, 0.3);
  const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); p.add(o); return o;
}
function lathe(p, prof, m, seg, sx, sz, x, y, z){ if (prof[0][1] > prof[prof.length - 1][1]) prof = prof.slice().reverse(); /* профіль знизу вгору — інакше поверхня вивернута */ const g = new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(q[0], q[1])), seg || 20); const o = new THREE.Mesh(g, m); o.scale.set(sx || 1, 1, sz || 1); o.position.set(x || 0, y || 0, z || 0); p.add(o); return o; }
function Z(p, M, x, y, z, s, side){ const o = new THREE.Mesh(new THREE.PlaneGeometry(s, s), M.white); o.position.set(x, y, z); o.rotation.y = side > 0 ? 0 : Math.PI; p.add(o); }
/* протидроновий «мангал»: стійки + сітка зверху (+ козирок спереду) */
function cage(p, M, x, y, z, w, d, h, visor){
  for (const [dx, dz] of [[w / 2 - 0.1, d / 2 - 0.1], [w / 2 - 0.1, -d / 2 + 0.1], [-w / 2 + 0.1, d / 2 - 0.1], [-w / 2 + 0.1, -d / 2 + 0.1]]) C(p, 0.03, 0.03, h, M.dark, 6, x + dx, y + h / 2, z + dz);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.cage); roof.rotation.x = -Math.PI / 2; roof.position.set(x, y + h, z); p.add(roof); uvScale(roof.geometry, w * 1.2, d * 1.2);
  for (const s of [-1, 1]) { B(p, w, 0.04, 0.04, M.dark, x, y + h, z + s * d / 2); B(p, 0.04, 0.04, d, M.dark, x + s * w / 2, y + h, z); }
  if (visor) { const v = new THREE.Mesh(new THREE.PlaneGeometry(d, h * 0.8), M.cage); v.position.set(x + w / 2 + h * 0.2, y + h * 0.62, z); v.rotation.set(0, Math.PI / 2, 0); v.rotateOnWorldAxis(new V3(0, 0, 1), -0.5); p.add(v); uvScale(v.geometry, d * 1.2, h); }
}
/* ящики, колоди, скатки брезенту — «обвіс» польової техніки */
function crate(p, M, x, y, z, w, h, d, ry){ const o = B(p, w, h, d, M.olive, x, y + h / 2, z, 0, ry || 0, 0); B(p, w + 0.02, 0.04, d + 0.02, M.dark, x, y + h * 0.75, z, 0, ry || 0, 0); return o; }
function roll(p, M, x, y, z, len, r, axis){ C(p, r, r, len, M.tarp, 10, x, y, z, axis || 'z'); for (const k of [-0.3, 0.3]) { const q = C(p, r + 0.015, r + 0.015, 0.05, M.dark, 10, x, y, z, axis || 'z'); if ((axis || 'z') === 'z') q.position.z += k * len; else q.position.x += k * len; } }
/* колесо з диском */
function wheel(p, M, r, w, x, y, z, tyre){
  const t = C(p, r, r, w, tyre ? M.tire : M.rubber, 18, x, y, z, 'z'); uvScale(t.geometry, 3, 1);
  C(p, r * 0.62, r * 0.62, w + 0.04, M.dark, 12, x, y, z, 'z'); C(p, r * 0.22, r * 0.22, w + 0.1, M.metal, 8, x, y, z, 'z');
}
/* гусениця з окремих траків, що огинають ведуче колесо, лінивець і катки */
function tracks(p, M, len, zc, tw, nW, rW, y0, opts){
  opts = opts || {};
  const x0 = -len / 2, x1 = len / 2, top = opts.top || 1.05, r = rW;
  const sx = x0 + 0.42, sy = top - 0.36, ix = x1 - 0.42, iy = top - 0.36, rs = 0.4, ri = 0.38;
  const step = (len - 1.6) / (nW - 1), wx0 = x0 + 0.8, wx1 = wx0 + (nW - 1) * step, yb = y0 + 0.045;
  const P2 = [];
  for (let i = 0; i < nW; i++) P2.push([wx0 + i * step, yb]);
  P2.push([wx1 + r * 0.95, yb + 0.16]);
  for (const a of [-35, 10, 55, 95]) P2.push([ix + Math.cos(a * Math.PI / 180) * ri, iy + Math.sin(a * Math.PI / 180) * ri]);
  const sag = opts.rollers ? 0.0 : 0.05;
  P2.push([ix - 0.7, top + 0.01], [(ix + sx) / 2, top - sag], [sx + 0.7, top + 0.01]);
  for (const a of [85, 130, 175, 220]) P2.push([sx + Math.cos(a * Math.PI / 180) * rs, sy + Math.sin(a * Math.PI / 180) * rs]);
  P2.push([wx0 - r * 0.95, yb + 0.16]);
  const curve = new THREE.CatmullRomCurve3(P2.map(q => new V3(q[0], q[1], 0)), true, 'centripetal');
  const n = Math.round(curve.getLength() / 0.16), pts = curve.getSpacedPoints(n);
  let cx = 0, cy = 0; P2.forEach(q => { cx += q[0]; cy += q[1]; }); cx /= P2.length; cy /= P2.length;
  for (const s of [-1, 1]) {
    const z = s * zc;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ang = Math.atan2(b.y - a.y, b.x - a.x), L = Math.hypot(b.x - a.x, b.y - a.y);
      let nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L; if ((cx - mx) * nx + (cy - my) * ny < 0) { nx = -nx; ny = -ny; }
      B(p, L * 0.9, 0.065, tw, M.track, mx, my, z, 0, 0, ang);
      B(p, L * 0.5, 0.03, tw * 1.02, M.metal, mx - nx * 0.04, my - ny * 0.04, z, 0, 0, ang);
      if (i % 2 === 0) B(p, 0.07, 0.1, 0.07, M.metal, mx + nx * 0.07, my + ny * 0.07, z, 0, 0, ang);
    }
    for (let i = 0; i < nW; i++) wheel(p, M, r, tw * 0.8, wx0 + i * step, y0 + r + 0.06, z, false);
    C(p, 0.34, 0.34, tw + 0.06, M.dark, 14, sx, sy, z, 'z'); C(p, 0.14, 0.14, tw + 0.16, M.metal, 8, sx, sy, z, 'z');
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; B(p, 0.09, 0.09, tw * 0.35, M.metal, sx + Math.cos(a) * 0.35, sy + Math.sin(a) * 0.35, z, 0, 0, a); }
    C(p, 0.33, 0.33, tw * 0.8, M.dark, 16, ix, iy, z, 'z'); C(p, 0.12, 0.12, tw * 0.9, M.metal, 8, ix, iy, z, 'z');
    if (opts.rollers) for (let i = 0; i < 3; i++) C(p, 0.1, 0.1, tw * 0.6, M.dark, 8, -len / 4 + i * len / 4, top - 0.1, z, 'z');
  }
}

/* ---------- об'єднання деталей за матеріалом ---------- */
function merge(root, yOff){
  yOff = yOff || 0;
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), buckets = new Map();
  root.traverse(o => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!buckets.has(o.material)) buckets.set(o.material, []);
    buckets.get(o.material).push(g);
  });
  const out = new THREE.Group();
  for (const [mat, list] of buckets) {
    let n = 0; list.forEach(g => n += g.attributes.position.count);
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let k = 0;
    list.forEach(g => { P.set(g.attributes.position.array, k * 3); N.set(g.attributes.normal.array, k * 3); U.set(g.attributes.uv.array, k * 2); k += g.attributes.position.count; });
    /* бруд знизу, пил зверху, затінення біля землі — у кольорах вершин */
    const Cc = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const y = P[i * 3 + 1] + yOff, ny = N[i * 3 + 1], px = P[i * 3], pz = P[i * 3 + 2];
      const wob = Math.sin(px * 3.1 + pz * 1.7) * 0.12 + Math.sin(px * 7.3 - pz * 4.1) * 0.06;
      const mud = Math.max(0, Math.min(1, (1.3 + wob - y) / 1.1)) * 0.75, ao = 1 - Math.max(0, Math.min(1, (0.45 - y) / 0.45)) * 0.3, dust = Math.max(0, ny - 0.6) * 0.35;
      let r = 1 + (0.62 - 1) * mud, gg = 1 + (0.52 - 1) * mud, b = 1 + (0.38 - 1) * mud;
      r = (r + (1.1 - r) * dust) * ao; gg = (gg + (1.05 - gg) * dust) * ao; b = (b + (0.92 - b) * dust) * ao;
      Cc[i * 3] = r; Cc[i * 3 + 1] = gg; Cc[i * 3 + 2] = b;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.BufferAttribute(Cc, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    geo.computeBoundingSphere(); geo.userData.keep = true;
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = mat !== root.userData.noShadow && !mat.transparent; mesh.receiveShadow = true; out.add(mesh);
  }
  return out;
}

/* ================= МОДЕЛІ ================= */
const BUILD = {};

/* Т-72Б3 */
BUILD.tank = M => {
  const H = new THREE.Group(), T = new THREE.Group(); T.position.set(-0.25, 1.78, 0);
  E(H, [[-3.45, 0.55], [2.8, 0.55], [3.55, 1.02], [2.15, 1.78], [-3.3, 1.78], [-3.5, 1.45]], 2.2, M.camo);
  for (const s of [-1, 1]) {
    B(H, 6.9, 0.06, 0.72, M.olive, 0.05, 1.15, s * 1.46); // надгусеничні полиці
    for (let i = 0; i < 8; i++) { const x = -3.05 + i * 0.87; B(H, 0.84, 0.5, 0.04, M.rubber, x, 0.9, s * 1.84, (i % 3 - 1) * 0.03 * s); if (x > 1.2) B(H, 0.78, 0.42, 0.1, M.era, x, 0.92, s * 1.9); } // гумові екрани + ДЗ
    for (let i = 0; i < 4; i++) B(H, 0.95, 0.5, 0.25, M.olive, -2.4 + i * 1.05, 1.42, s * 1.55); // ящики ЗІП
    C(H, 0.07, 0.07, 0.1, M.light, 10, 3.2, 1.55, s * 1.05, 'x');
    Z(H, M, -0.2, 1.4, s * 1.122, 0.9, s);
  }
  tracks(H, M, 6.7, 1.42, 0.58, 6, 0.38, 0.0, { top: 1.08 });
  // динамічний захист на лобі
  const ang = Math.atan2(1.78 - 1.02, 2.15 - 3.55);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const t = 0.15 + j * 0.3, x = 3.55 + (2.15 - 3.55) * t, y = 1.02 + (1.78 - 1.02) * t; B(H, 0.32, 0.1, 0.4, M.era, x, y + 0.05, -0.9 + i * 0.45, 0, 0, ang - Math.PI); }
  C(H, 0.3, 0.3, 0.95, M.rust, 14, -3.6, 1.45, 0.55, 'z'); C(H, 0.3, 0.3, 0.95, M.rust, 14, -3.6, 1.45, -0.55, 'z'); // бочки
  B(H, 1.6, 0.06, 1.8, M.grille, -2.4, 1.8, 0);
  C(H, 0.14, 0.14, 3.1, M.wood, 10, -3.55, 1.9, 0, 'z'); for (const z of [-1.2, 1.2]) B(H, 0.05, 0.32, 0.05, M.dark, -3.55, 1.85, z); // колода самовитягування
  B(H, 1.4, 0.06, 0.06, M.dark, 1.6, 1.82, 0.9); // буксирний трос
  // башта
  lathe(T, [[0, 0.88], [0.85, 0.86], [1.35, 0.68], [1.58, 0.35], [1.62, 0.05], [1.5, 0]], M.camo, 22, 1.25, 1.0);
  for (const s of [-1, 1]) { const k = B(T, 1.1, 0.6, 0.95, M.era, 1.35, 0.45, s * 0.72, 0, s * 0.45, 0); k.rotation.z = -0.25; for (let i = 0; i < 4; i++) C(T, 0.06, 0.06, 0.32, M.dark, 6, 0.2 + i * 0.12, 0.62, s * 1.45, 'x', 0).rotation.y = s * 0.5; }
  B(T, 0.75, 0.5, 1.9, M.olive, -1.85, 0.45, 0); // кошик ззаду
  C(T, 0.1, 0.1, 1.7, M.metal, 8, -1.55, 0.95, 0, 'z'); // ОПВТ
  C(T, 0.36, 0.38, 0.28, M.olive, 14, -0.15, 0.98, 0.55); C(T, 0.3, 0.3, 0.06, M.dark, 12, -0.15, 1.14, 0.55);
  B(T, 0.4, 0.35, 0.3, M.dark, 0.35, 1.02, -0.5); B(T, 0.06, 0.2, 0.24, M.glass, 0.56, 1.06, -0.5);
  const mg = C(T, 0.03, 0.03, 1.1, M.dark, 6, 0.45, 1.25, 0.55, 'x'); B(T, 0.3, 0.15, 0.12, M.dark, 0.0, 1.22, 0.55);
  C(T, 0.012, 0.015, 3, M.dark, 4, -1.0, 2.3, -0.7);
  // «мангал» — протидроновий козирок над баштою
  for (const [x, z] of [[1.0, 1.15], [1.0, -1.15], [-1.5, 1.15], [-1.5, -1.15]]) C(T, 0.035, 0.035, 1.05, M.dark, 6, x, 1.25, z);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.0), M.cage); roof.rotation.x = -Math.PI / 2; roof.position.set(-0.25, 1.78, 0); T.add(roof); uvScale(roof.geometry, 4, 3.5);
  for (const z of [-1.5, 1.5]) B(T, 3.4, 0.05, 0.05, M.dark, -0.25, 1.78, z);
  for (const x of [-1.95, 1.45]) B(T, 0.05, 0.05, 3.0, M.dark, x, 1.78, 0);
  const visor = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.9), M.cage); visor.position.set(1.75, 1.45, 0); visor.rotation.set(0, Math.PI / 2, 0); visor.rotateOnWorldAxis(new V3(0, 0, 1), -0.6); T.add(visor); uvScale(visor.geometry, 3.5, 1);
  for (const s of [-1, 1]) { const sd = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.7), M.cage); sd.position.set(-0.3, 1.45, s * 1.5); sd.rotation.x = s * 0.25; T.add(sd); uvScale(sd.geometry, 3, 0.9); }
  // гармата
  B(T, 0.55, 0.55, 0.75, M.olive, 1.75, 0.45, 0);
  C(T, 0.1, 0.12, 5.8, M.dark, 12, 4.75, 0.48, 0, 'x');
  for (const x of [2.7, 3.7, 5.6]) C(T, 0.15, 0.15, 0.85, M.olive, 12, x, 0.48, 0, 'x');
  C(T, 0.19, 0.19, 0.55, M.olive, 12, 4.6, 0.48, 0, 'x');
  return { H, T };
};

/* БМП-2 */
BUILD.bmp = M => {
  const H = new THREE.Group(), T = new THREE.Group(); T.position.set(0.25, 1.85, 0);
  E(H, [[-3.3, 0.48], [1.9, 0.48], [3.35, 0.95], [1.4, 1.88], [-3.25, 1.88], [-3.4, 1.2]], 2.85, M.camo);
  for (let i = 0; i < 6; i++) B(H, 0.08, 0.04, 2.6, M.olive, 2.0 + i * 0.22, 1.55 - i * 0.1, 0, 0, 0, 0.45); // ребра лоба
  for (const s of [-1, 1]) { B(H, 6.4, 0.05, 0.5, M.olive, -0.1, 1.12, s * 1.43); Z(H, M, -0.8, 1.3, s * 1.45, 0.85, s); for (let i = 0; i < 3; i++) C(H, 0.08, 0.08, 0.08, M.dark, 8, -1.8 + i * 0.9, 1.45, s * 1.45, 'z'); }
  tracks(H, M, 6.5, 1.32, 0.5, 6, 0.36, 0.0, { top: 1.08, rollers: true });
  for (let i = 0; i < 4; i++) B(H, 0.6, 0.08, 0.6, M.olive, -2.6 + i * 0.75, 1.93, i % 2 ? 0.5 : -0.5); // люки десанту
  for (const s of [-1, 1]) B(H, 0.08, 0.95, 0.9, M.olive, -3.32, 1.2, s * 0.6); // кормові двері
  C(H, 0.07, 0.07, 0.1, M.light, 10, 2.9, 1.3, 0.9, 'x');
  lathe(T, [[0, 0.58], [0.55, 0.56], [0.92, 0.38], [1.0, 0.05], [0.95, 0]], M.camo, 18, 1.1, 1.0);
  C(T, 0.05, 0.055, 2.9, M.dark, 8, 2.15, 0.35, 0.12, 'x'); C(T, 0.08, 0.08, 0.3, M.dark, 8, 3.5, 0.35, 0.12, 'x'); C(T, 0.11, 0.11, 0.45, M.olive, 10, 0.95, 0.35, 0.12, 'x');
  C(T, 0.1, 0.1, 1.2, M.olive, 10, 0.3, 0.95, -0.35, 'x'); B(T, 0.25, 0.25, 0.15, M.dark, 0.1, 0.72, -0.35); // ПТРК «Конкурс»
  C(T, 0.012, 0.015, 2.6, M.dark, 4, -0.7, 1.8, 0.55);
  cage(T, M, -0.1, 0.55, 0, 2.6, 2.4, 0.95, true);
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) B(H, 1.02, 0.42, 0.035, M.rubber, -2.7 + i * 1.07, 0.88, s * 1.67, (i % 2 ? 0.03 : -0.03) * s); } // гумові фартухи
  B(H, 0.06, 0.55, 2.7, M.olive, 3.2, 1.05, 0, 0, 0, -0.55); // хвилевідбивний щит
  roll(H, M, -2.95, 2.05, 0, 2.2, 0.17); crate(H, M, -1.9, 1.88, 0.85, 0.8, 0.35, 0.5); crate(H, M, -1.0, 1.88, -0.9, 0.7, 0.3, 0.45, 0.2);
  C(H, 0.11, 0.11, 2.3, M.wood, 10, -3.35, 1.75, 0, 'z');
  return { H, T };
};

/* БТР-82А */
BUILD.btr = M => {
  const H = new THREE.Group(), T = new THREE.Group(); T.position.set(0.9, 2.12, 0);
  E(H, [[-3.75, 0.85], [3.0, 0.85], [3.8, 1.35], [2.7, 2.1], [-3.5, 2.1], [-3.85, 1.45]], 2.55, M.camo);
  for (const s of [-1, 1]) {
    const sk = B(H, 7.2, 0.6, 0.1, M.camo, -0.3, 1.55, s * 1.36, s * 0.25); sk.rotation.x = s * 0.25;
    for (const x of [-2.55, -1.3, 0.75, 2.0]) { wheel(H, M, 0.56, 0.42, x, 0.56, s * 1.28, true); B(H, 1.25, 0.08, 0.5, M.dark, x, 1.18, s * 1.3); }
    B(H, 0.75, 0.6, 0.06, M.olive, -0.3, 1.35, s * 1.42); // бічні двері
    Z(H, M, 1.4, 1.65, s * 1.42, 0.8, s);
    C(H, 0.08, 0.08, 0.1, M.light, 10, 3.35, 1.7, s * 0.9, 'x');
  }
  B(H, 0.08, 0.5, 2.2, M.olive, 3.75, 1.15, 0, 0, 0, -0.4); // хвилевідбивний щит
  for (let i = 0; i < 3; i++) B(H, 0.5, 0.06, 0.5, M.olive, -2.5 + i * 1.1, 2.14, i % 2 ? 0.55 : -0.55);
  B(H, 1.2, 0.06, 1.6, M.grille, -2.9, 2.12, 0);
  lathe(T, [[0, 0.55], [0.5, 0.52], [0.78, 0.32], [0.82, 0.04], [0.75, 0]], M.camo, 16, 1.15, 1.0);
  C(T, 0.05, 0.055, 2.6, M.dark, 8, 2.0, 0.32, 0, 'x'); C(T, 0.08, 0.08, 0.3, M.dark, 8, 3.25, 0.32, 0, 'x'); C(T, 0.025, 0.025, 1.0, M.dark, 6, 1.2, 0.32, 0.25, 'x');
  B(T, 0.35, 0.3, 0.3, M.dark, -0.1, 0.7, -0.35); B(T, 0.04, 0.2, 0.2, M.glass, 0.08, 0.72, -0.35);
  C(T, 0.012, 0.015, 2.4, M.dark, 4, -0.6, 1.6, -0.5);
  cage(T, M, 0, 0.5, 0, 2.2, 2.2, 0.9, true);
  for (let i = 0; i < 5; i++) { const x = -3.2 + i * 1.4; B(H, 0.05, 0.05, 2.4, M.dark, x, 2.35, 0); } // поручні
  crate(H, M, -3.0, 2.12, 0.6, 0.8, 0.35, 0.5); crate(H, M, -3.0, 2.12, -0.6, 0.8, 0.35, 0.5); roll(H, M, -1.9, 2.3, 0, 2.0, 0.16);
  for (const s of [-1, 1]) { B(H, 6.5, 0.05, 0.05, M.dark, -0.4, 1.95, s * 1.45); for (const x of [-2.55, -1.3, 0.75, 2.0]) C(H, 0.2, 0.2, 0.08, M.metal, 8, x, 0.56, s * 1.5, 'z'); } // буксирний трос, маточини
  return { H, T };
};

/* «Тигр» */
BUILD.tigr = M => {
  const H = new THREE.Group();
  E(H, [[-2.85, 0.75], [2.55, 0.75], [2.85, 1.15], [2.75, 1.45], [1.1, 1.6], [0.55, 2.35], [-2.6, 2.4], [-2.85, 1.45]], 2.2, M.camo);
  for (const s of [-1, 1]) {
    for (const x of [-1.75, 1.85]) { wheel(H, M, 0.58, 0.42, x, 0.58, s * 1.0, true); const f = B(H, 1.35, 0.12, 0.5, M.olive, x, 1.32, s * 1.02); }
    B(H, 1.0, 0.45, 0.05, M.glass, -0.35, 1.95, s * 1.115); B(H, 0.9, 0.45, 0.05, M.glass, -1.65, 1.95, s * 1.115);
    B(H, 0.04, 0.5, 0.12, M.dark, 0.85, 1.85, s * 1.25); B(H, 0.06, 0.18, 0.12, M.glass, 0.86, 2.05, s * 1.27); // дзеркала
    Z(H, M, -1.0, 1.25, s * 1.12, 0.7, s);
  }
  const ws = B(H, 0.06, 0.62, 1.9, M.glass, 0.82, 1.95, 0, 0, 0, -0.6);
  B(H, 0.08, 0.45, 1.6, M.grille, 2.84, 1.0, 0); for (const s of [-1, 1]) C(H, 0.09, 0.09, 0.08, M.light, 12, 2.8, 1.35, s * 0.85, 'x');
  B(H, 0.3, 0.12, 2.3, M.dark, 2.95, 0.75, 0); // бампер
  C(H, 0.55, 0.55, 0.3, M.tire, 16, -2.95, 1.55, 0, 'x');
  C(H, 0.35, 0.35, 0.25, M.olive, 12, -0.9, 2.5, 0); C(H, 0.025, 0.025, 1.0, M.dark, 6, -0.4, 2.75, 0, 'x');
  cage(H, M, -1.0, 2.4, 0, 3.4, 2.4, 0.85, true);
  for (const s of [-1, 1]) { C(H, 0.012, 0.015, 2.2, M.dark, 4, -2.4, 3.4, s * 0.8); B(H, 0.6, 0.35, 0.05, M.rubber, -2.0, 0.45, s * 1.0); B(H, 0.6, 0.35, 0.05, M.rubber, 1.4, 0.45, s * 1.0); } // антени, бризковики
  B(H, 0.05, 0.6, 1.8, M.dark, 3.05, 1.3, 0, 0, 0, 0.15); // кенгурятник
  for (const s of [-1, 1]) B(H, 0.05, 0.7, 0.05, M.dark, 3.0, 1.25, s * 0.95, 0, 0, 0.15);
  return { H };
};

/* «Урал-4320» — кабіна й шасі (спільне для вантажівки й «Граду») */
function ural(H, M, longBed){
  B(H, 7.2, 0.25, 0.9, M.dark, -0.2, 1.05, 0);
  for (const s of [-1, 1]) { for (const x of [3.1, -1.3, -2.65]) wheel(H, M, 0.62, 0.45, x, 0.62, s * 1.0, true); }
  // капот і кабіна
  E(H, [[2.6, 1.15], [4.15, 1.15], [4.2, 1.95], [2.6, 2.05]], 1.55, M.camo);
  E(H, [[1.3, 1.15], [2.65, 1.15], [2.7, 2.05], [2.55, 2.95], [1.3, 3.0]], 2.4, M.camo);
  B(H, 0.06, 0.65, 1.4, M.grille, 4.2, 1.55, 0); B(H, 0.25, 0.2, 2.5, M.dark, 4.3, 1.05, 0);
  for (const s of [-1, 1]) {
    B(H, 1.4, 0.08, 0.55, M.olive, 3.1, 1.32, s * 1.02); B(H, 0.08, 0.35, 0.55, M.olive, 3.78, 1.15, s * 1.02, 0, 0, 0.5); B(H, 0.08, 0.3, 0.55, M.olive, 2.42, 1.18, s * 1.02, 0, 0, -0.4); // крила
    B(H, 0.05, 0.6, 0.95, M.glass, 2.62, 2.5, s * 0.58, 0, 0, -0.18);
    B(H, 0.9, 0.5, 0.05, M.glass, 2.05, 2.5, s * 1.21);
    B(H, 0.04, 0.45, 0.1, M.dark, 2.75, 2.45, s * 1.4); B(H, 0.05, 0.25, 0.15, M.glass, 2.76, 2.65, s * 1.42);
    C(H, 0.11, 0.11, 0.1, M.light, 12, 4.15, 1.75, s * 0.95, 'x');
    C(H, 0.28, 0.28, 1.0, M.olive, 12, 0.6, 1.4, s * 0.75, 'x'); // паливний бак
    Z(H, M, 2.0, 1.75, s * 1.22, 0.75, s);
  }
  C(H, 0.62, 0.62, 0.45, M.tire, 16, 1.05, 1.85, 0, 'x'); // запаска
  cage(H, M, 2.4, 2.95, 0, 3.6, 2.7, 0.75, true); // сітка над кабіною
  for (const s of [-1, 1]) { for (const x of [2.45, -3.35]) B(H, 0.04, 0.45, 0.55, M.rubber, x, 0.55, s * 1.02); B(H, 0.8, 0.35, 0.35, M.olive, 0.0, 1.0, s * 1.05); } // бризковики, ящик АКБ
  C(H, 0.04, 0.05, 0.9, M.dark, 6, 1.4, 3.4, 1.0); // вихлоп
}
BUILD.truck = M => {
  const H = new THREE.Group(); ural(H, M);
  B(H, 4.5, 0.15, 2.45, M.olive, -1.45, 1.38, 0);
  for (const s of [-1, 1]) B(H, 4.5, 0.6, 0.06, M.olive, -1.45, 1.75, s * 1.2);
  const tp = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 4.4, 18, 1, true, -Math.PI / 2, Math.PI), M.tarp); tp.rotation.z = Math.PI / 2; tp.scale.set(1, 1, 0.75); tp.position.set(-1.45, 2.05, 0); H.add(tp);
  B(H, 4.4, 0.95, 2.44, M.tarp, -1.45, 1.95, 0);
  for (let i = 0; i < 5; i++) { const rb = new THREE.Mesh(new THREE.TorusGeometry(1.23, 0.03, 4, 12, Math.PI), M.dark); rb.rotation.y = Math.PI / 2; rb.scale.set(1, 0.75, 1); rb.position.set(-3.5 + i * 1.02, 2.43, 0); H.add(rb); }
  return { H };
};
/* БМ-21 «Град» */
BUILD.mlrs = M => {
  const H = new THREE.Group(), T = new THREE.Group(); T.position.set(-1.6, 1.6, 0); ural(H, M);
  C(H, 0.7, 0.8, 0.3, M.dark, 14, -1.6, 1.4, 0);
  const pack = new THREE.Group(); pack.position.set(0, 0.4, 0); pack.rotation.z = 0.32; T.add(pack);
  B(pack, 3.2, 0.12, 2.0, M.olive, 0, -0.08, 0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 10; j++) C(pack, 0.085, 0.085, 3.1, M.olive, 8, 0, 0.1 + i * 0.19, -0.86 + j * 0.19, 'x');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 10; j++) C(pack, 0.06, 0.06, 0.02, M.rubber, 8, 1.56, 0.1 + i * 0.19, -0.86 + j * 0.19, 'x');
  B(pack, 0.1, 0.85, 2.05, M.olive, -1.0, 0.4, 0); B(pack, 0.1, 0.85, 2.05, M.olive, 0.9, 0.4, 0);
  B(T, 0.5, 0.5, 0.3, M.dark, -0.2, 0.25, 1.0);
  for (const s of [-1, 1]) B(H, 2.2, 0.06, 0.4, M.olive, -1.6, 1.3, s * 1.15); // площадки обслуги
  crate(H, M, -3.4, 1.15, 0.7, 0.7, 0.4, 0.5); crate(H, M, -3.4, 1.15, -0.7, 0.7, 0.4, 0.5);
  return { H, T };
};
/* 2С19 «Мста-С» */
BUILD.msta = M => {
  const H = new THREE.Group(), T = new THREE.Group(); T.position.set(-0.6, 1.85, 0);
  E(H, [[-3.7, 0.55], [3.0, 0.55], [3.75, 1.1], [2.6, 1.85], [-3.6, 1.85], [-3.8, 1.4]], 2.5, M.camo);
  for (const s of [-1, 1]) { B(H, 7.4, 0.06, 0.72, M.olive, 0, 1.15, s * 1.62); Z(H, M, 1.3, 1.45, s * 1.26, 0.85, s); }
  tracks(H, M, 7.3, 1.6, 0.6, 7, 0.38, 0.0, { top: 1.08 });
  B(H, 1.3, 0.06, 1.8, M.grille, -2.6, 1.88, 0);
  E(T, [[-2.2, 0], [1.6, 0], [2.0, 0.6], [1.6, 1.55], [-2.2, 1.6]], 3.1, M.camo);
  for (const s of [-1, 1]) { B(T, 2.4, 0.9, 0.35, M.olive, -0.6, 0.8, s * 1.72); for (let i = 0; i < 3; i++) C(T, 0.07, 0.07, 0.3, M.dark, 6, 1.0 + i * 0.13, 1.25, s * 1.55, 'x').rotation.y = s * 0.4; }
  C(T, 0.38, 0.4, 0.3, M.olive, 14, -0.4, 1.7, 0.75); const mg = C(T, 0.03, 0.03, 1.2, M.dark, 6, 0.3, 1.95, 0.75, 'x');
  B(T, 0.8, 0.7, 0.8, M.olive, 2.05, 0.75, 0);
  C(T, 0.13, 0.15, 7.2, M.dark, 12, 5.9, 0.78, 0, 'x'); C(T, 0.22, 0.22, 0.8, M.olive, 12, 4.4, 0.78, 0, 'x');
  B(T, 0.55, 0.36, 0.42, M.dark, 9.6, 0.78, 0);
  C(T, 0.012, 0.015, 2.6, M.dark, 4, -1.6, 2.9, -1.0);
  cage(T, M, -0.2, 1.6, 0, 4.4, 3.6, 0.9, true);
  for (const s of [-1, 1]) { for (let i = 0; i < 8; i++) B(H, 0.88, 0.5, 0.04, M.rubber, -3.2 + i * 0.92, 0.9, s * 1.98, (i % 3 - 1) * 0.03 * s); for (let i = 0; i < 3; i++) crate(H, M, -3.0 + i * 1.0, 1.18, s * 1.62, 0.85, 0.45, 0.5); }
  for (let i = 0; i < 4; i++) crate(T, M, -2.45, 0.2 + (i > 1 ? 0.5 : 0), -0.6 + (i % 2) * 1.2, 0.4, 0.5, 1.1); // заряди ззаду
  C(H, 0.14, 0.14, 3.0, M.wood, 10, -3.85, 1.6, 0, 'z');
  return { H, T };
};
/* ЗРК «Тор» */
BUILD.sam = M => {
  const H = new THREE.Group(), T = new THREE.Group(), RD = new THREE.Group(); T.position.set(-0.4, 1.8, 0);
  E(H, [[-3.4, 0.55], [2.9, 0.55], [3.5, 1.05], [2.5, 1.8], [-3.3, 1.8], [-3.5, 1.35]], 2.4, M.camo);
  for (const s of [-1, 1]) { B(H, 6.8, 0.06, 0.65, M.olive, 0, 1.12, s * 1.45); Z(H, M, 1.6, 1.4, s * 1.21, 0.8, s); }
  tracks(H, M, 6.7, 1.42, 0.55, 6, 0.36, 0.0, { top: 1.06, rollers: true });
  B(T, 3.2, 2.2, 2.6, M.camo, 0, 1.1, 0);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) B(T, 0.55, 0.06, 0.55, M.dark, -0.4 + i * 0.65, 2.22, -0.95 + j * 0.62); // люки ракет
  const dish = C(T, 0.6, 0.6, 0.18, M.metal, 20, 1.72, 1.3, 0, 'x'); C(T, 0.45, 0.45, 0.2, M.dark, 16, 1.8, 1.3, 0, 'x');
  RD.position.set(-0.7, 2.25, 0); B(RD, 0.2, 0.25, 0.3, M.dark, 0, 0.1, 0); B(RD, 0.15, 1.1, 2.3, M.olive, 0, 0.8, 0); for (let i = 0; i < 6; i++) B(RD, 0.17, 0.05, 2.2, M.dark, 0, 0.35 + i * 0.18, 0);
  T.add(RD);
  for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) B(H, 0.92, 0.45, 0.04, M.rubber, -2.8 + i * 0.95, 0.9, s * 1.79, (i % 2 ? 0.03 : -0.03) * s); crate(H, M, -2.4, 1.15, s * 1.45, 1.1, 0.4, 0.5); }
  for (let i = 0; i < 3; i++) B(T, 0.05, 1.6, 0.05, M.dark, -1.55, 1.1, -0.9 + i * 0.9); B(T, 0.06, 0.06, 2.0, M.dark, -1.55, 1.9, 0); // поручні
  roll(H, M, -3.2, 1.95, 0, 2.2, 0.17);
  return { H, T, RD };
};

/* «Шахед-136» / «Герань-2»: фюзеляж, два півкрила, двигун і штовхальний гвинт — окремі частини для розвалу */
BUILD.shahed = M => {
  const H = new THREE.Group(), P = {};
  const fus = new THREE.Group(); fus.rotation.z = -Math.PI / 2; H.add(fus);
  lathe(fus, [[0, 1.85], [0.1, 1.78], [0.22, 1.55], [0.29, 1.2], [0.3, 0.6], [0.3, -1.3], [0.25, -1.62], [0.19, -1.78], [0, -1.8]], M.grey, 16);
  lathe(fus, [[0, 1.86], [0.1, 1.78], [0.2, 1.6], [0.21, 1.5], [0, 1.5]], M.blackp, 14); // бойова частина
  B(H, 0.6, 0.05, 0.05, M.dark, 0.2, 0.32, 0); C(H, 0.01, 0.01, 0.5, M.dark, 4, -0.6, 0.55, 0); // антена GNSS
  B(H, 1.4, 0.03, 0.62, M.grey, 0.1, 0.3, 0); // кришка відсіку
  for (const [nm, s] of [['wingL', 1], ['wingR', -1]]) {
    const W = new THREE.Group(); P[nm] = W;
    const sh = new THREE.Shape(); sh.moveTo(0.95, 0); sh.lineTo(-1.5, 1.3); sh.lineTo(-1.78, 1.3); sh.lineTo(-1.72, 0); sh.lineTo(0.95, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 }); uvScale(g, 0.4, 0.4);
    const w = new THREE.Mesh(g, M.grey); w.rotation.x = s > 0 ? Math.PI / 2 : -Math.PI / 2; w.position.y = s > 0 ? 0.04 : 0.02; W.add(w);
    B(W, 0.55, 0.75, 0.04, M.grey, -1.55, 0.3, s * 1.3); B(W, 0.18, 0.035, 0.55, M.dark, -1.66, 0.065, s * 0.75); // кінцева шайба, елерон
    W.position.set(0, 0, s * 0.27);
  }
  const E = new THREE.Group(); P.engine = E; E.position.set(-1.95, 0, 0);
  C(E, 0.2, 0.23, 0.45, M.blackp, 12, 0, 0, 0, 'x'); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; B(E, 0.3, 0.06, 0.04, M.dark, 0.05, Math.cos(a) * 0.22, Math.sin(a) * 0.22, a, 0, 0); }
  const PR = new THREE.Group(); P.prop = PR; PR.position.set(-2.24, 0, 0);
  C(PR, 0.06, 0.06, 0.12, M.dark, 8, 0, 0, 0, 'x'); B(PR, 0.04, 1.25, 0.12, M.blackp, -0.02, 0, 0, 0.25, 0, 0);
  return { H, P };
};
/* Мі-8: фюзеляж, хвостова балка, рульовий гвинт і несучий гвинт — окремі частини */
BUILD.heli = M => {
  const H = new THREE.Group(), P = {};
  const fus = new THREE.Group(); fus.rotation.z = -Math.PI / 2; fus.scale.set(1, 1, 0.92); H.add(fus);
  lathe(fus, [[0, 3.6], [0.7, 3.4], [1.15, 2.7], [1.3, 1.6], [1.32, -1.6], [1.15, -2.6], [0.7, -3.4], [0.45, -3.8], [0, -3.8]], M.heli, 18);
  const gl = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.glass); gl.rotation.z = -Math.PI / 2; gl.scale.set(1.0, 0.95, 1.05); gl.position.set(2.85, 0.35, 0); H.add(gl);
  B(H, 3.6, 0.8, 1.5, M.heli, -0.3, 1.45, 0, 0, 0, 0); C(H, 0.42, 0.45, 0.9, M.dark, 12, 1.65, 1.45, 0.42, 'x'); C(H, 0.42, 0.45, 0.9, M.dark, 12, 1.65, 1.45, -0.42, 'x'); // двигуни
  for (const s of [-1, 1]) { C(H, 0.28, 0.28, 0.9, M.dark, 10, -1.9, 1.5, s * 0.75, 'x'); B(H, 2.4, 0.6, 0.55, M.heli, -0.4, -0.75, s * 1.3); B(H, 0.6, 0.3, 0.06, M.glass, 0.6, 0.35, s * 1.22); B(H, 0.6, 0.3, 0.06, M.glass, -0.6, 0.35, s * 1.22); B(H, 0.6, 0.3, 0.06, M.glass, -1.8, 0.35, s * 1.22); } // вихлопи, баки, ілюмінатори
  for (const s of [-1, 1]) { B(H, 0.06, 0.9, 0.06, M.dark, 1.9, -1.2, s * 1.1); C(H, 0.28, 0.28, 0.2, M.rubber, 12, 1.9, -1.65, s * 1.1, 'z'); B(H, 0.06, 1.0, 0.06, M.dark, -1.5, -1.25, s * 1.55); C(H, 0.32, 0.32, 0.22, M.rubber, 12, -1.5, -1.7, s * 1.65, 'z'); } // шасі
  for (const s of [-1, 1]) { B(H, 1.6, 0.06, 0.9, M.heli, -0.2, -0.2, s * 1.55); for (let i = 0; i < 3; i++) C(H, 0.2, 0.2, 1.1, M.dark, 8, -0.2, -0.45, s * (1.3 + i * 0.25), 'x'); } // пілони з блоками НАР
  const T = new THREE.Group(); P.tail = T; T.position.set(-3.6, 0.55, 0);
  C(T, 0.32, 0.55, 5.8, M.heli, 12, -2.9, 0.15, 0, 'x'); const fin = E(T, [[-6.3, 0], [-5.5, 0], [-5.9, 1.9], [-6.5, 2.0]], 0.15, M.heli); fin.position.y = 0.1;
  B(T, 0.9, 0.06, 2.0, M.heli, -5.2, 0.15, 0);
  const TR = new THREE.Group(); P.trotor = TR; TR.position.set(-10.0, 2.4, 0.35);
  C(TR, 0.1, 0.1, 0.25, M.dark, 8, 0, 0, 0, 'z'); for (let i = 0; i < 3; i++) B(TR, 0.12, 1.6, 0.03, M.blackp, 0, 0.8, 0, 0, 0, 0).rotation.z = i * Math.PI * 2 / 3;
  const RO = new THREE.Group(); P.rotor = RO; RO.position.set(-0.2, 2.05, 0);
  C(RO, 0.25, 0.3, 0.45, M.dark, 10, 0, 0, 0); C(RO, 0.08, 0.08, 0.5, M.metal, 8, 0, -0.35, 0);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; B(RO, 7.2, 0.06, 0.42, M.blackp, Math.cos(a) * 3.8, 0.1, -Math.sin(a) * 3.8, 0, a, 0); }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(7.4, 32), M.blur); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.12; RO.add(disc);
  for (const s of [-1, 1]) Z(H, M, 0.4, 0.6, s * 1.34, 1.0, s);
  return { H, P };
};

/* залізниця: візки, рама — спільне */
function bogies(H, M){
  for (const bx of [-3.6, 3.6]) {
    B(H, 2.6, 0.45, 2.2, M.dark, bx, 0.95, 0); B(H, 2.4, 0.08, 0.1, M.metal, bx, 1.05, 1.15); B(H, 2.4, 0.08, 0.1, M.metal, bx, 1.05, -1.15);
    for (const dx of [-0.75, 0.75]) for (const z of [-0.75, 0.75]) { C(H, 0.45, 0.45, 0.14, M.metal, 14, bx + dx, 0.85, z, 'z'); C(H, 0.2, 0.2, 0.18, M.dark, 8, bx + dx, 0.85, z * 1.15, 'z'); }
    for (const z of [-1.0, 1.0]) for (const dx of [-0.35, 0.35]) C(H, 0.08, 0.08, 0.4, M.metal, 6, bx + dx, 1.0, z); // пружини
  }
  B(H, 11.2, 0.35, 2.7, M.dark, 0, 1.4, 0);
  for (const x of [-5.75, 5.75]) { B(H, 0.3, 0.25, 0.4, M.metal, x, 1.25, 0); for (const z of [-0.8, 0.8]) C(H, 0.14, 0.14, 0.3, M.metal, 8, x, 1.3, z, 'x'); } // автозчеплення, буфери
}
BUILD.loco = M => {
  const H = new THREE.Group(); bogies(H, M);
  const g2 = M.olive.clone(); g2.color.setHex(0x4f6b45);
  E(H, [[-5.4, 1.6], [3.2, 1.6], [3.2, 4.0], [-5.2, 4.0], [-5.4, 3.8]], 2.6, g2);
  E(H, [[3.2, 1.6], [5.6, 1.6], [5.6, 3.3], [5.2, 4.6], [3.2, 4.7]], 3.0, g2); // кабіна
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) B(H, 0.9, 0.9, 0.04, M.grille, -4.4 + i * 1.3, 3.0, s * 1.31); B(H, 1.0, 0.7, 0.05, M.glass, 4.3, 3.9, s * 1.51); B(H, 8.4, 0.12, 0.06, M.zhovt || M.light, -0.9, 2.0, s * 1.31); }
  B(H, 0.06, 0.8, 2.4, M.glass, 5.45, 3.85, 0, 0, 0, -0.35);
  B(H, 0.2, 0.25, 3.0, M.light, 5.62, 2.0, 0); C(H, 0.18, 0.18, 0.1, M.light, 12, 5.6, 4.35, 0, 'x');
  B(H, 7.8, 0.35, 1.8, M.grille, -1.0, 4.15, 0); for (const x of [-3.5, -0.5]) C(H, 0.35, 0.35, 0.5, M.dark, 12, x, 4.4, 0); // вентилятори
  for (const s of [-1, 1]) C(H, 0.03, 0.03, 2.4, M.metal, 6, 0, 2.55, s * 1.45, 'x'); // поручні
  B(H, 3.4, 0.9, 1.2, M.dark, -1.0, 1.0, 0); // паливний бак
  return { H };
};
BUILD.wagon = M => {
  const H = new THREE.Group(); bogies(H, M);
  const br = M.rust.clone(); br.color.setHex(0x7d4a33);
  B(H, 11.0, 3.0, 2.9, br, 0, 3.1, 0);
  for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) B(H, 0.1, 3.0, 0.06, M.dark, -5.0 + i * 1.25, 3.1, s * 1.47); B(H, 2.2, 2.6, 0.08, br, 0, 3.0, s * 1.5); B(H, 2.4, 0.08, 0.12, M.metal, 0, 4.4, s * 1.5); }
  B(H, 11.1, 0.2, 3.0, M.dark, 0, 4.68, 0); B(H, 11.1, 0.12, 1.8, M.dark, 0, 4.82, 0); B(H, 11.1, 0.08, 0.8, M.dark, 0, 4.92, 0);
  return { H };
};
BUILD.fuel = M => {
  const H = new THREE.Group(); bogies(H, M);
  const bl = M.blackp.clone(); bl.color.setHex(0x3b3d40); bl.metalness = 0.35; bl.roughness = 0.5;
  lathe(H, [[0, 5.4], [0.9, 5.35], [1.35, 5.1], [1.5, 4.6], [1.5, -4.6], [1.35, -5.1], [0.9, -5.35], [0, -5.4]], bl, 22, 1, 1).rotation.z = Math.PI / 2;
  H.children[H.children.length - 1].position.set(0, 3.15, 0);
  C(H, 0.55, 0.55, 0.6, bl, 14, 0, 4.75, 0); C(H, 0.6, 0.6, 0.08, M.metal, 14, 0, 5.08, 0);
  for (const s of [-1, 1]) { B(H, 0.06, 1.2, 0.5, M.metal, 0, 4.2, s * 0.9); for (const x of [-3.5, 3.5]) B(H, 0.12, 0.12, 3.1, M.dark, x, 3.15, 0, 0, 0, 0); }
  for (const x of [-3.5, 3.5]) { const band = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.04, 6, 24), M.dark); band.rotation.y = Math.PI / 2; band.position.set(x, 3.15, 0); H.add(band); }
  B(H, 10.5, 0.15, 0.6, M.dark, 0, 1.72, 1.2); B(H, 10.5, 0.15, 0.6, M.dark, 0, 1.72, -1.2); // площадки
  return { H };
};

/* ---------- кеш прототипів і копії ---------- */
const PROTO = {};
/* ================= КАРТИ ОСВІТЛЕННЯ (UV1) =================
   Детермінована розгортка всієї машини в один атлас: кожна плоска грань (пара трикутників) або трикутник —
   окремий острів, упакований полицями. Той самий код працює і в грі, і при експорті в Blender, тому
   запечені в Blender текстури (AO + кривизна) лягають точно, а важкі моделі завантажувати не треба. */
function lightmapUV(root, A){
  A = A || 1024; const PAD = 3;
  const charts = [], tmp = new V3(), n = new V3(), e1 = new V3(), e2 = new V3();
  const meshes = []; root.traverse(o => { if (o.isMesh) meshes.push(o); });
  for (const m of meshes) {
    const g = m.geometry, P = g.attributes.position, cnt = P.count, uv1 = new Float32Array(cnt * 2);
    g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2)); g.userData.lm = true;
    const sc = new V3(); m.getWorldScale(sc); const k = Math.max(sc.x, sc.y, sc.z) || 1;
    const V = i => new V3(P.getX(i), P.getY(i), P.getZ(i));
    for (let t = 0; t < cnt / 3; t++) {
      const a = V(t * 3), b = V(t * 3 + 1), c = V(t * 3 + 2);
      n.copy(e1.subVectors(b, a)).cross(e2.subVectors(c, a)); const area = n.length(); if (area < 1e-9) { charts.push({ m, ids: [t * 3, t * 3 + 1, t * 3 + 2], u: [0, 0, 0], v: [0, 0, 0], w: 0.001, h: 0.001, uv1 }); continue; }
      n.divideScalar(area);
      let ids = [t * 3, t * 3 + 1, t * 3 + 2];
      if (t + 1 < cnt / 3) { // пара копланарних трикутників зі спільним ребром — квад
        const a2 = V(t * 3 + 3), b2 = V(t * 3 + 4), c2 = V(t * 3 + 5), n2 = new V3().subVectors(b2, a2).cross(new V3().subVectors(c2, a2));
        const l2 = n2.length();
        if (l2 > 1e-9 && n2.divideScalar(l2).dot(n) > 0.999) {
          let shared = 0; for (const p of [a2, b2, c2]) if (p.distanceToSquared(a) < 1e-10 || p.distanceToSquared(b) < 1e-10 || p.distanceToSquared(c) < 1e-10) shared++;
          if (shared === 2) { ids = ids.concat([t * 3 + 3, t * 3 + 4, t * 3 + 5]); t++; }
        }
      }
      const U = e1.clone().normalize(), Vv = new V3().crossVectors(n, U);
      const us = ids.map(i => V(i).dot(U) * k), vs = ids.map(i => V(i).dot(Vv) * k);
      const u0 = Math.min(...us), v0 = Math.min(...vs);
      charts.push({ ids, u: us.map(x => x - u0), v: vs.map(x => x - v0), w: Math.max(...us) - u0, h: Math.max(...vs) - v0, uv1 });
    }
  }
  /* щільність текселів: підбираємо, щоб усе влізло */
  let area = 0; charts.forEach(c => { area += (c.w + 0.02) * (c.h + 0.02); });
  let d = Math.sqrt(A * A * 0.55 / Math.max(area, 1e-6));
  const order = charts.map((c, i) => i).sort((i, j) => (charts[j].h - charts[i].h) || (charts[j].w - charts[i].w) || (i - j));
  for (let tries = 0; tries < 40; tries++) {
    let x = 0, y = 0, rowH = 0, ok = true;
    for (const i of order) {
      const c = charts[i], w = Math.max(1, Math.ceil(c.w * d)) + PAD * 2, h = Math.max(1, Math.ceil(c.h * d)) + PAD * 2;
      if (x + w > A) { x = 0; y += rowH; rowH = 0; }
      if (y + h > A) { ok = false; break; }
      c.px = x; c.py = y; x += w; rowH = Math.max(rowH, h);
    }
    if (ok) break; d *= 0.93;
  }
  for (const c of charts) c.ids.forEach((id, j) => { c.uv1[id * 2] = (c.px + PAD + c.u[j] * d) / A; c.uv1[id * 2 + 1] = (c.py + PAD + c.v[j] * d) / A; });
  return { density: d, charts: charts.length };
}
/* запечені в Blender карти: R — затінення (AO), G — кривизна ребер (злам фарби) */
const AO_TEX = {};
function bakedTex(type){
  const src = window.RINO_AO && window.RINO_AO[type]; if (!src) return null;
  if (AO_TEX[type]) return AO_TEX[type];
  const img = new Image(), t = new THREE.Texture(img); t.flipY = false; t.channel = 1; t.colorSpace = THREE.NoColorSpace;
  img.onload = () => { t.needsUpdate = true; }; img.src = src; AO_TEX[type] = t; return t;
}
function applyBaked(mat, tex){
  if (!tex || !mat.isMeshStandardMaterial || mat.transparent && !mat.alphaTest) return;
  mat.aoMap = tex; mat.aoMapIntensity = 1;
  mat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_AOMAP
  vec4 bk = texture2D( aoMap, vAoMapUv );
  float edgeW = smoothstep( 0.18, 0.75, bk.g );
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.55 + vec3( 0.30, 0.28, 0.24 ), edgeW * 0.55 );
  diffuseColor.rgb *= mix( 0.62, 1.0, bk.r );
#endif`);
  };
  mat.customProgramCacheKey = () => 'baked1';
  mat.needsUpdate = true;
}
/* ===== готові моделі (Sketchfab → Blender → js/vehicles_models.js) ===== */
const GLB_MAT = {}; let ZMAT = null;
function glbMaterial(type, src){
  if (GLB_MAT[type]) return GLB_MAT[type];
  const img = new Image(), t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4;
  img.onload = () => { t.needsUpdate = true; }; img.src = src.img;
  const m = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.82, metalness: 0.12, side: THREE.DoubleSide });
  m.name = 'hot'; m.userData.glb = true; m.shadowSide = THREE.BackSide; // без «смугастих» самотіней (shadow acne)
  return GLB_MAT[type] = m;
}
function glbProto(type){
  const src = window.RINO_MODELS[type];
  if (!src._buf) { const b = atob(src.bin), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); src._buf = u.buffer; }
  const buf = src._buf, mat = glbMaterial(type, src), byName = {};
  const air = type === 'shahed' || type === 'heli';
  const ord = src.nodes.slice().sort((a, b) => (a.par ? 1 : 0) - (b.par ? 1 : 0));
  for (const n of ord) {
    const q = new Int16Array(buf, n.p, n.vc * 3), nn = new Int8Array(buf, n.n, n.vc * 4), uu = new Uint16Array(buf, n.u, n.vc * 2);
    const P = new Float32Array(n.vc * 3), N = new Float32Array(n.vc * 3), U = new Float32Array(n.vc * 2), C = new Float32Array(n.vc * 3);
    const yOff = n.t[1] + (n.par ? byName[n.par].position.y : 0);
    for (let i = 0; i < n.vc; i++) {
      for (let k = 0; k < 3; k++) { P[i * 3 + k] = n.mn[k] + (q[i * 3 + k] + 32768) / 65535 * n.sz[k]; N[i * 3 + k] = nn[i * 4 + k] / 127; }
      U[i * 2] = uu[i * 2] / 65535; U[i * 2 + 1] = uu[i * 2 + 1] / 65535;
      /* бруд знизу і пил зверху — як у процедурної техніки */
      const y = P[i * 3 + 1] + yOff, px = P[i * 3] + n.t[0], pz = P[i * 3 + 2] + n.t[2], ny = N[i * 3 + 1];
      const wob = Math.sin(px * 3.1 + pz * 1.7) * 0.12 + Math.sin(px * 7.3 - pz * 4.1) * 0.06;
      const mud = air ? 0 : Math.max(0, Math.min(1, (1.1 + wob - y) / 1.0)) * 0.6, dust = air ? 0 : Math.max(0, ny - 0.6) * 0.25;
      let r = 1 + (0.66 - 1) * mud, g = 1 + (0.56 - 1) * mud, b = 1 + (0.42 - 1) * mud;
      C[i * 3] = r + (1.12 - r) * dust; C[i * 3 + 1] = g + (1.06 - g) * dust; C[i * 3 + 2] = b + (0.92 - b) * dust;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
    geo.setIndex(new THREE.BufferAttribute(n.i32 ? new Uint32Array(buf, n.i, n.ic).slice() : new Uint16Array(buf, n.i, n.ic).slice(), 1));
    geo.computeBoundingSphere(); geo.userData.keep = true;
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true;
    const grp = new THREE.Group(); grp.add(mesh); grp.position.fromArray(n.t); grp.name = n.name;
    byName[n.name] = grp;
  }
  const g = new THREE.Group(), M = mats();
  /* розпізнавальні «Z» на бортах ворожої техніки */
  const ZS = { tank: [0.1, 0.55, 1.0], bmp: [0.0, 0.6, 0.9], btr: [-0.15, 0.62, 1.0], tigr: [-0.25, 0.55, 0.75], truck: [0.25, 0.52, 0.8], mlrs: [0.28, 0.5, 0.8], msta: [-0.05, 0.6, 1.0], sam: [0.15, 0.58, 0.95] };
  if (ZS[type] && byName.H) {
    const zm = ZMAT || (ZMAT = new THREE.MeshStandardMaterial({ map: window.Look.tex.z, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    const mesh = byName.H.children[0], pa = mesh.geometry.attributes.position.array;
    let x0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < pa.length; i += 3) { x0 = Math.min(x0, pa[i]); x1 = Math.max(x1, pa[i]); y1 = Math.max(y1, pa[i + 1]); }
    const [fx, fy, sz] = ZS[type], cx = (x0 + x1) / 2 + fx * (x1 - x0), cy = Math.min(fy * y1, 2.2);
    for (const side of [-1, 1]) {
      let zz = 0; for (let i = 0; i < pa.length; i += 3) if (Math.abs(pa[i] - cx) < sz * 0.5 && Math.abs(pa[i + 1] - cy) < sz * 0.5 && pa[i + 2] * side > zz) zz = pa[i + 2] * side;
      if (zz < 0.5) continue;
      const o = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), zm); o.position.set(cx, cy, side * (zz + 0.03)); o.rotation.y = side > 0 ? 0 : Math.PI; byName.H.add(o);
    }
  }
  g.add(byName.H || new THREE.Group());
  let tur = null, rd = null, extra = [];
  if (byName.T) { tur = byName.T; g.add(tur); if (byName.RD) { rd = byName.RD; tur.add(rd); } }
  for (const nm of ['wingL', 'wingR', 'engine', 'prop', 'tail', 'trotor', 'rotor']) if (byName[nm]) { g.add(byName[nm]); extra.push([nm, g.children.length - 1]); }
  return PROTO[type] = { g, M, tur, rd, extra, glb: true };
}
function proto(type){
  if (PROTO[type]) return PROTO[type];
  if (window.RINO_MODELS && window.RINO_MODELS[type] && !window.RINO_EXPORT) return glbProto(type);
  const M = mats(), parts = BUILD[type](M);
  const g = new THREE.Group(), hull = merge(parts.H); g.add(hull);
  let tur = null, rd = null;
  if (parts.T) {
    if (parts.RD) { parts.T.remove(parts.RD); }
    const tp = parts.T.position.clone(); parts.T.position.set(0, 0, 0);
    tur = merge(parts.T, tp.y); tur.position.copy(tp); g.add(tur);
    if (parts.RD) { const rp = parts.RD.position.clone(); parts.RD.position.set(0, 0, 0); rd = merge(parts.RD, tp.y + rp.y); rd.position.copy(rp); tur.add(rd); }
  }
  const extra = [];
  for (const nm of Object.keys(parts.P || {})) {
    const grp = parts.P[nm], pp = grp.position.clone(), rr = grp.rotation.clone(); grp.position.set(0, 0, 0); grp.rotation.set(0, 0, 0);
    const mg = merge(grp, pp.y); mg.position.copy(pp); mg.rotation.copy(rr); g.add(mg); extra.push([nm, g.children.length - 1]);
  }
  PROTO[type] = { g, M, tur, rd, extra };
  if (window.RINO_AO && window.RINO_AO[type] || window.RINO_EXPORT) { g.updateMatrixWorld(true); lightmapUV(g, 1024); }
  return PROTO[type];
}
function make(type){
  const P = proto(type), g = P.g.clone(true), map = new Map(), hot = [];
  const warm = type === 'shahed' || type === 'heli' || type === 'loco' || type === 'fuel';
  g.traverse(o => { if (!o.isMesh) return; if (!map.has(o.material)) map.set(o.material, o.material.clone()); o.material = map.get(o.material); if (!o.material.emissive) return; if (warm || o.material.map === P.M.camo.map || o.material === map.get(P.M.engine) || o.material.name === 'hot') hot.push(o); });
  const kids = g.children;
  g.userData.vehicle = type;
  if (P.extra) P.extra.forEach(([nm, i]) => { g.userData[nm] = g.children[i]; g.children[i].userData.part = nm; });
  const bt = bakedTex(type); if (bt) g.traverse(o => { if (o.isMesh && o.geometry.attributes.uv1) applyBaked(o.material, bt); });
  if (P.tur) g.userData.turret = kids[1];
  if (P.rd) g.userData.radar = kids[1].children[kids[1].children.length - 1];
  return { g, hot };
}
/* ================= РУЙНУВАННЯ =================
   Vehicles.wreck(t, ctx) — після ураження: зрив башти (детонація БК), уламки, катки й траки,
   обгорілий корпус із жаром, що тліє; «Град» — розліт власних ракет; легкі машини перекидає.
   ctx: { scene, height(x,z), smoke(p,size), fire(p,size,vy), pop(p,loud), burn(p,life), thermal, low } */
const DEB = {};
/* рваний уламок: вершини зміщуються за хешем позиції (без розривів на швах), лист броні гнеться */
function shard(g, amp, seed){
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = k => { const v = Math.sin((Math.round(x * 97) * 12.9898 + Math.round(y * 97) * 78.233 + Math.round(z * 97) * 37.719 + seed * 11 + k * 5.1)) * 43758.5453; return v - Math.floor(v) - 0.5; };
    p.setXYZ(i, x + h(1) * amp, y + h(2) * amp + Math.sin(x * 4 + seed) * amp * 0.8, z + h(3) * amp);
  }
  g.computeVertexNormals(); return g;
}
function debrisKit(){
  if (DEB.g) return DEB;
  const col = g => { const n = g.attributes.position.count, a = new Float32Array(n * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.userData.keep = true; return g; };
  DEB.g = {
    plate: col(shard(new THREE.BoxGeometry(0.7, 0.06, 0.55, 4, 1, 3), 0.09, 1)), chunk: col(shard(new THREE.IcosahedronGeometry(0.26, 0), 0.1, 2)), panel: col(shard(new THREE.BoxGeometry(1.1, 0.05, 0.42, 5, 1, 2), 0.12, 3)),
    wheel: col(new THREE.CylinderGeometry(0.38, 0.38, 0.22, 14).rotateX(Math.PI / 2)), tire: col(new THREE.CylinderGeometry(0.58, 0.58, 0.42, 16).rotateX(Math.PI / 2)),
    link: col(new THREE.BoxGeometry(0.17, 0.07, 0.56)), rocket: col(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6).rotateZ(Math.PI / 2)),
    hatch: col(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 12))
  };
  return DEB;
}
/* обгорілі матеріали: іржа + кіптява + жар */
function charMaterial(m, thermal){
  const T = tex();
  if (m.transparent && !m.alphaTest) { m.opacity *= 0.25; m.color.setRGB(0.2, 0.18, 0.16); return; }
  if (m.userData.glb) { m.color.setRGB(0.3, 0.27, 0.25); m.roughness = 1; m.metalness = 0.1;
    m.emissive.setHex(thermal ? 0xffffff : 0xff4410); m.emissiveMap = T.embers; m.emissiveIntensity = thermal ? 1.2 : 0.9; m.needsUpdate = true; return; }
  const painted = m.map === T.camo || m.map === T.paint;
  if (painted) { m.map = T.burnt; m.color.setRGB(0.95, 0.92, 0.9); }
  else m.color.multiplyScalar(0.22);
  m.roughness = 1; m.metalness = 0.15;
  m.emissive.setHex(thermal ? 0xffffff : 0xff4410); m.emissiveMap = T.embers; m.emissiveIntensity = thermal ? 1.2 : 1.1;
  m.needsUpdate = true;
}
const UP = new V3(0, 1, 0); const BX = new THREE.Box3();
class Wreck {
  constructor(t, ctx){
    this.t = t; this.ctx = ctx; this.time = 0; this.bodies = []; this.events = []; this.mats = new Set();
    const type = t.type, g = t.g, low = !!ctx.low;
    const K = debrisKit();
    if (type === 'shahed' || type === 'heli') { this.air(t, ctx, K); return; }
    /* 1. корпус обгорає */
    g.traverse(o => { if (o.isMesh && o.material && !this.mats.has(o.material)) { charMaterial(o.material, ctx.thermal); this.mats.add(o.material); } });
    this.charMat = new THREE.MeshStandardMaterial({ map: tex().burnt, color: 0xeeeeee, roughness: 1, metalness: 0.2, vertexColors: true, emissive: ctx.thermal ? 0xffffff : 0xff4410, emissiveMap: tex().embers, emissiveIntensity: 1.1 });
    this.darkMat = new THREE.MeshStandardMaterial({ color: 0x1c1b19, roughness: 0.9, metalness: 0.4, vertexColors: true, emissive: ctx.thermal ? 0xffffff : 0xff3a08, emissiveMap: tex().embers, emissiveIntensity: 0.8 });
    this.mats.add(this.charMat); this.mats.add(this.darkMat);
    const heavy = ['tank', 'msta', 'sam', 'bmp', 'btr'].includes(type), tracked = ['tank', 'msta', 'sam', 'bmp'].includes(type);
    const yaw = g.rotation.y, fwd = new V3(Math.cos(yaw), 0, -Math.sin(yaw)), side = new V3(Math.sin(yaw), 0, Math.cos(yaw));
    const base = g.position.clone();
    /* 2. легкі машини підкидає й перекидає, важкі — осідають з нахилом */
    if (type === 'tigr' || type === 'truck') {
      const s = Math.random() < 0.5 ? -1 : 1;
      this.addBody(g, new V3(0, type === 'tigr' ? 7.5 : 4.5, 0).addScaledVector(side, s * (type === 'tigr' ? 2.5 : 1.2)), fwd.clone().multiplyScalar(s * (type === 'tigr' ? 3.2 : 1.4)), 0, { hull: true, box: true });
    } else {
      g.rotation.z = (Math.random() - 0.5) * 0.12; g.rotation.x = (Math.random() - 0.5) * 0.1; g.position.y -= 0.12;
    }
    /* 3. башта: зрив від детонації боєкомплекту */
    const tur = g.userData.turret;
    if (tur && type !== 'mlrs') {
      const pow = { tank: [15, 21], msta: [9, 12], sam: [4, 6], bmp: [6, 9], btr: [5, 8] }[type] || [5, 8];
      const delay = type === 'tank' ? 0.18 : type === 'msta' ? 0.35 : 0.1;
      this.at(delay, () => {
        const w = this.detach(tur);
        const vy = pow[0] + Math.random() * (pow[1] - pow[0]);
        const v = new V3(0, vy, 0).addScaledVector(fwd, (Math.random() - 0.5) * 6).addScaledVector(side, (Math.random() - 0.5) * 6);
        const spin = new V3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4).multiplyScalar(type === 'tank' ? 1 : 0.6);
        this.addBody(tur, v, spin, 0, { trail: true, box: true });
        if (type === 'tank' || type === 'msta') { this.jet = { p: w.clone(), t: 0, life: 1.6 }; ctx.pop(w.clone().add(UP), true); }
      });
    }
    /* 4. «Град»: пакет розвертає, ракети розлітаються */
    if (type === 'mlrs' && tur) {
      tur.rotation.z += 0.35; tur.rotation.y += (Math.random() - 0.5) * 0.6;
      const n = low ? 5 : 9;
      for (let i = 0; i < n; i++) this.at(0.3 + i * 0.32 + Math.random() * 0.2, () => {
        tur.updateWorldMatrix(true, false);
        const p = new V3((Math.random() - 0.5) * 2.5, 0.7, (Math.random() - 0.5) * 1.6).applyMatrix4(tur.matrixWorld);
        const dir = new V3(-Math.random() * 0.6 - 0.2, 0.25 + Math.random() * 0.8, (Math.random() - 0.5) * 1.4).applyQuaternion(g.quaternion).normalize();
        const m = new THREE.Mesh(K.g.rocket, this.darkMat); m.position.copy(p); ctx.scene.add(m);
        this.addBody(m, dir.multiplyScalar(22 + Math.random() * 18), new V3(), 0.1, { rocket: true, life: 3.2, loud: i < 3 });
      });
    }
    /* 5. уламки: листи броні, ящики, люки, катки, траки, колеса */
    const box = new THREE.Box3().setFromObject(g), size = box.getSize(new V3());
    const N = (heavy ? 16 : 10) * (low ? 0.5 : 1) | 0;
    const kinds = tracked ? ['plate', 'chunk', 'panel', 'hatch', 'plate', 'wheel', 'link', 'link', 'panel'] : type === 'mlrs' || type === 'truck' || type === 'btr' || type === 'tigr' ? ['plate', 'chunk', 'panel', 'tire', 'plate', 'chunk'] : ['plate', 'chunk', 'panel'];
    for (let i = 0; i < N; i++) {
      const k = kinds[i % kinds.length];
      const m = new THREE.Mesh(K.g[k], k === 'wheel' || k === 'link' || k === 'tire' || k === 'hatch' ? this.darkMat : this.charMat);
      m.position.set(box.min.x + Math.random() * size.x, box.min.y + size.y * (0.4 + Math.random() * 0.5), box.min.z + Math.random() * size.z);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      const sc = k === 'tire' || k === 'wheel' ? 1 : 0.6 + Math.random() * 0.9; m.scale.setScalar(sc);
      m.castShadow = true; ctx.scene.add(m);
      const out = m.position.clone().sub(base).setY(0).normalize();
      const v = out.multiplyScalar(2 + Math.random() * (heavy ? 6 : 4)).add(new V3(0, 5 + Math.random() * (heavy ? 11 : 7), 0));
      const w = new V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14);
      this.addBody(m, v, w, k === 'tire' ? 0.4 : k === 'wheel' ? 0.3 : 0.08 * sc, { trail: i < 3, roll: k === 'wheel' || k === 'tire' });
    }
    /* 6. вторинні вибухи боєкомплекту / пального */
    const pops = type === 'tank' ? 3 : type === 'msta' ? 4 : type === 'truck' || type === 'mlrs' ? 2 : 1;
    for (let i = 0; i < pops; i++) this.at(1.4 + i * (0.9 + Math.random() * 1.4), () => {
      const p = new V3((Math.random() - 0.5) * size.x * 0.5, size.y * 0.6, (Math.random() - 0.5) * size.z * 0.5).add(base);
      ctx.pop(p, true);
      for (let j = 0; j < 3; j++) { const m = new THREE.Mesh(K.g.chunk, this.charMat); m.position.copy(p); m.scale.setScalar(0.4 + Math.random() * 0.4); ctx.scene.add(m);
        this.addBody(m, new V3((Math.random() - 0.5) * 10, 6 + Math.random() * 8, (Math.random() - 0.5) * 10), new V3(5, 7, 3), 0.05, {}); }
    });
  }
  /* збиття в повітрі: відривання крил / хвостової балки / гвинтів, падіння з вогняним слідом, вибух на землі */
  air(t, ctx, K){
    const g = t.g, type = t.type, U = g.userData;
    g.traverse(o => { if (o.isMesh && o.material && !this.mats.has(o.material) && !o.material.transparent) { charMaterial(o.material, ctx.thermal); o.material.emissiveIntensity *= 0.6; this.mats.add(o.material); } });
    this.charMat = new THREE.MeshStandardMaterial({ map: tex().burnt, color: 0xdddddd, roughness: 1, vertexColors: true, emissive: 0xff4410, emissiveMap: tex().embers, emissiveIntensity: 0.8 });
    this.mats.add(this.charMat);
    const yaw = g.rotation.y, fwd = new V3(Math.cos(yaw), 0, -Math.sin(yaw)), side = new V3(Math.sin(yaw), 0, Math.cos(yaw)), sp = t.speed || 15;
    const v = fwd.clone().multiplyScalar(sp * 0.75).add(new V3(0, type === 'heli' ? 1 : 3, 0));
    const w = type === 'heli' ? new V3(0, 3.5 + Math.random() * 2, 0).addScaledVector(fwd, (Math.random() - 0.5) * 1.2) : fwd.clone().multiplyScalar((Math.random() < 0.5 ? -1 : 1) * (2.5 + Math.random() * 2)).add(new V3(0, (Math.random() - 0.5) * 1.5, 0));
    this.addBody(g, v, w, 0, { hull: true, box: true, trail: true, air: true, big: type === 'heli' });
    const part = (nm, dv, dw, delay) => { const o = U[nm]; if (!o) return; this.at(delay || 0, () => { this.detach(o); const b = { trail: nm !== 'prop', box: true }; this.addBody(o, v.clone().add(dv), dw, 0, b); }); };
    if (type === 'shahed') {
      const s = Math.random() < 0.5 ? 1 : -1, nm = s > 0 ? 'wingL' : 'wingR';
      part(nm, side.clone().multiplyScalar(s * 4).add(new V3(0, 4, 0)), new V3(Math.random() * 8, Math.random() * 8, 6), 0.05);
      part('prop', fwd.clone().multiplyScalar(-6).add(new V3(0, 3, 0)), new V3(25, 3, 0), 0.02);
      if (Math.random() < 0.5) part(s > 0 ? 'wingR' : 'wingL', side.clone().multiplyScalar(-s * 3).add(new V3(0, 2, 0)), new V3(5, 4, 7), 0.6);
    } else {
      part('rotor', new V3(0, 8, 0).addScaledVector(side, 3), new V3(1.5, 22, 0.8), 0.15);
      part('tail', fwd.clone().multiplyScalar(-4).add(new V3(0, 1, 0)), new V3(0, -2, 3), 0.5);
      part('trotor', fwd.clone().multiplyScalar(-6).addScaledVector(side, 3).add(new V3(0, 3, 0)), new V3(0, 0, 30), 0.5);
    }
    for (let i = 0; i < (type === 'heli' ? 10 : 5); i++) {
      const m = new THREE.Mesh(K.g[i % 2 ? 'plate' : 'panel'], this.charMat); m.position.copy(g.position); m.scale.setScalar(type === 'heli' ? 0.9 : 0.5); ctx.scene.add(m);
      this.addBody(m, v.clone().add(new V3((Math.random() - 0.5) * 10, Math.random() * 6, (Math.random() - 0.5) * 10)), new V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14), 0.05, {});
    }
    ctx.pop(g.position.clone(), false);
  }
  at(time, fn){ this.events.push({ time, fn }); }
  /* переносимо частину машини у світ, зберігаючи положення */
  detach(o){
    o.updateWorldMatrix(true, false);
    const m = o.matrixWorld.clone(); o.parent.remove(o); this.ctx.scene.add(o);
    m.decompose(o.position, o.quaternion, o.scale);
    return o.position.clone();
  }
  addBody(o, v, w, r, opt){
    this.bodies.push(Object.assign({ o, v, w, r, rest: false, age: 0, trailT: 0 }, opt || {}));
  }
  update(dt){
    const ctx = this.ctx; this.time += dt;
    for (let i = this.events.length - 1; i >= 0; i--) if (this.time >= this.events[i].time) { const e = this.events[i]; this.events.splice(i, 1); e.fn(); }
    /* струмінь полум'я з погону башти */
    if (this.jet) { const J = this.jet; J.t += dt; for (let k = 0; k < 3; k++) ctx.fire(J.p.clone().add(new V3((Math.random() - 0.5) * 0.8, 0.5 + Math.random(), (Math.random() - 0.5) * 0.8)), 2.2 + Math.random() * 2.5 * (1 - J.t / J.life), 9 + Math.random() * 10); if (Math.random() < 0.5) ctx.smoke(J.p.clone().add(new V3(0, 3, 0)), 3.5); if (J.t > J.life) this.jet = null; }
    const dq = new THREE.Quaternion();
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i], o = b.o; b.age += dt;
      if (b.rest) continue;
      b.v.y -= 9.81 * dt;
      o.position.addScaledVector(b.v, dt);
      const wl = b.w.length(); if (wl > 1e-4) { dq.setFromAxisAngle(b.w.clone().divideScalar(wl), wl * dt); o.quaternion.premultiply(dq); }
      if (b.rocket) {
        o.quaternion.setFromUnitVectors(new V3(1, 0, 0), b.v.clone().normalize());
        if (Math.random() < 0.8) ctx.smoke(o.position.clone(), 1.0, 0xbfbfbf);
        ctx.fire(o.position.clone(), 0.9, 0);
      } else if (b.trail && b.age < 3) { b.trailT -= dt; if (b.trailT <= 0) { b.trailT = 0.04; ctx.smoke(o.position.clone(), 1.6 + Math.random()); if (Math.random() < 0.6) ctx.fire(o.position.clone(), 1.2, 0); } }
      let gy = ctx.height(o.position.x, o.position.z) + b.r, low = o.position.y;
      if (b.box) { o.updateMatrixWorld(true); BX.setFromObject(o); low = BX.min.y; gy = ctx.height(o.position.x, o.position.z); }
      if (low <= gy && (b.v.y <= 0 || b.rocket)) {
        if (b.box) o.position.y += gy - low;
        if (b.air) { b.air = false; b.v.multiplyScalar(0.25); b.v.y = Math.abs(b.v.y) * 0.1; b.w.multiplyScalar(0.3); b.trail = false; (ctx.boom || ctx.pop)(o.position.clone(), b.big); if (ctx.burn) ctx.burn(o.position.clone(), 40); }
        if (b.rocket || (b.life && b.age > b.life)) { ctx.pop(o.position.clone(), b.loud); ctx.scene.remove(o); this.bodies.splice(i, 1); continue; }
        else o.position.y = gy;
        if (b.v.y < -2.5) {
          b.v.y = -b.v.y * (b.hull ? 0.15 : 0.3); b.v.x *= 0.55; b.v.z *= 0.55; b.w.multiplyScalar(b.roll ? 0.8 : 0.45);
          if (b.trail || b.hull) { ctx.smoke(o.position.clone(), 3); }
        } else {
          b.v.set(0, 0, 0);
          /* лягти на бік / дах / колеса — до найближчої стійкої пози */
          const up = UP.clone().applyQuaternion(o.quaternion), target = new THREE.Quaternion();
          const want = Math.abs(up.y) > 0.5 || !b.hull ? new V3(0, Math.sign(up.y) || 1, 0) : new V3(up.x, 0, up.z).normalize();
          target.setFromUnitVectors(up, want).multiply(o.quaternion);
          b.settle = { from: o.quaternion.clone(), to: target, t: 0 };
          b.rest = true; b.w.set(0, 0, 0);
          if (b.hull || b.trail) ctx.burn && ctx.burn(o.position.clone(), b.hull ? 0 : 20);
        }
      }
    }
    for (const b of this.bodies) if (b.settle && b.settle.t < 1) {
      b.settle.t = Math.min(1, b.settle.t + dt * 3); b.o.quaternion.slerpQuaternions(b.settle.from, b.settle.to, b.settle.t);
      if (b.box) { b.o.updateMatrixWorld(true); BX.setFromObject(b.o); b.o.position.y += ctx.height(b.o.position.x, b.o.position.z) - BX.min.y - 0.05; }
    }
    /* жар поступово згасає, але тліє довго */
    const k = Math.max(0.18, Math.exp(-this.time / 10)) * (0.85 + Math.random() * 0.3);
    for (const m of this.mats) if (m.emissiveMap) m.emissiveIntensity = (ctx.thermal ? 1.2 : 1.1) * k;
    return this.time < 90;
  }
}
function wreck(t, ctx){ return new Wreck(t, ctx); }
window.Vehicles = { make, wreck, has: t => !!BUILD[t], types: Object.keys(BUILD), tex, proto, lightmapUV };
})();
