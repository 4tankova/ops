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
  return TX;
}

/* ---------- матеріали (набір на одну машину) ---------- */
function mats(){
  const T = tex(), L = window.Look.tex;
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.78, metalness: 0.22 }, o));
  return {
    camo: std({ color: 0xffffff, map: L.camo, normalMap: T.normal, normalScale: new THREE.Vector2(0.7, 0.7) }),
    olive: std({ color: 0x55603e, normalMap: T.normal, normalScale: new THREE.Vector2(0.5, 0.5) }),
    dark: std({ color: 0x2a2c27, roughness: 0.7, metalness: 0.4 }),
    metal: std({ color: 0x5c5f5a, roughness: 0.45, metalness: 0.7 }),
    rubber: std({ color: 0x1b1b1a, roughness: 0.95, metalness: 0 }),
    track: std({ color: 0xffffff, map: T.track, roughness: 0.9, metalness: 0.35 }),
    tire: std({ color: 0xffffff, map: T.tire, roughness: 0.95, metalness: 0 }),
    glass: std({ color: 0x1b2530, roughness: 0.08, metalness: 0.8 }),
    light: std({ color: 0xe8e2c8, roughness: 0.2, metalness: 0.3, emissive: 0x222018 }),
    grille: std({ color: 0xffffff, map: T.grille, roughness: 0.8 }),
    rust: std({ color: 0x6f4b32, roughness: 0.9, metalness: 0.3 }),
    tarp: std({ color: 0x6d6f52, roughness: 1, metalness: 0 }),
    era: std({ color: 0x4f5a3a, normalMap: T.normal, roughness: 0.8 }),
    engine: std({ color: 0x2d2e2a, roughness: 0.8 }),
    white: new THREE.MeshStandardMaterial({ map: L.z, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  };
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
function lathe(p, prof, m, seg, sx, sz, x, y, z){ const g = new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(q[0], q[1])), seg || 20); const o = new THREE.Mesh(g, m); o.scale.set(sx || 1, 1, sz || 1); o.position.set(x || 0, y || 0, z || 0); p.add(o); return o; }
function Z(p, M, x, y, z, s, side){ const o = new THREE.Mesh(new THREE.PlaneGeometry(s, s), M.white); o.position.set(x, y, z); o.rotation.y = side > 0 ? 0 : Math.PI; p.add(o); }
/* колесо з диском */
function wheel(p, M, r, w, x, y, z, tyre){
  const t = C(p, r, r, w, tyre ? M.tire : M.rubber, 18, x, y, z, 'z'); uvScale(t.geometry, 3, 1);
  C(p, r * 0.62, r * 0.62, w + 0.04, M.dark, 12, x, y, z, 'z'); C(p, r * 0.22, r * 0.22, w + 0.1, M.metal, 8, x, y, z, 'z');
}
/* гусениця з катками, лінивцем і провідним колесом */
function tracks(p, M, len, zc, tw, nW, rW, y0, opts){
  opts = opts || {};
  const x0 = -len / 2, x1 = len / 2, top = opts.top || 1.05, r = rW;
  for (const s of [-1, 1]) {
    const z = s * zc;
    const bot = B(p, len - 0.9, 0.08, tw, M.track, 0, y0 + 0.04, z); uvScale(bot.geometry, 1, (len - 0.9) / 0.6);
    const tp = B(p, len - 0.6, 0.08, tw, M.track, 0, top, z); uvScale(tp.geometry, 1, (len - 0.6) / 0.6);
    for (const ex of [x0 + 0.42, x1 - 0.42]) { const c = C(p, 0.44, 0.44, tw, M.track, 16, ex, (top + y0) / 2 + 0.05, z, 'z'); c.scale.y = (top - y0) / 0.88; }
    const step = (len - 1.6) / (nW - 1);
    for (let i = 0; i < nW; i++) wheel(p, M, r, tw * 0.8, x0 + 0.8 + i * step, y0 + r + 0.06, z, false);
    // провідне колесо із зубцями
    const sx = x0 + 0.42; C(p, 0.36, 0.36, tw + 0.06, M.dark, 12, sx, top - 0.35, z, 'z');
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; B(p, 0.1, 0.1, tw * 0.4, M.metal, sx + Math.cos(a) * 0.38, top - 0.35 + Math.sin(a) * 0.38, z, 0, 0, a); }
    C(p, 0.33, 0.33, tw * 0.8, M.rubber, 14, x1 - 0.42, top - 0.38, z, 'z');
    if (opts.rollers) for (let i = 0; i < 3; i++) C(p, 0.12, 0.12, tw * 0.6, M.dark, 8, -len / 4 + i * len / 4, top - 0.12, z, 'z');
  }
}

/* ---------- об'єднання деталей за матеріалом ---------- */
function merge(root){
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
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    geo.computeBoundingSphere(); geo.userData.keep = true;
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = mat !== root.userData.noShadow; mesh.receiveShadow = true; out.add(mesh);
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
    B(H, 2.5, 0.55, 0.05, M.rubber, 2.1, 0.88, s * 1.83); // гумові екрани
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
  return { H, T, RD };
};

/* ---------- кеш прототипів і копії ---------- */
const PROTO = {};
function proto(type){
  if (PROTO[type]) return PROTO[type];
  const M = mats(), parts = BUILD[type](M);
  const g = new THREE.Group(), hull = merge(parts.H); g.add(hull);
  let tur = null, rd = null;
  if (parts.T) {
    if (parts.RD) { parts.T.remove(parts.RD); }
    const tp = parts.T.position.clone(); parts.T.position.set(0, 0, 0);
    tur = merge(parts.T); tur.position.copy(tp); g.add(tur);
    if (parts.RD) { const rp = parts.RD.position.clone(); parts.RD.position.set(0, 0, 0); rd = merge(parts.RD); rd.position.copy(rp); tur.add(rd); }
  }
  PROTO[type] = { g, M, tur, rd };
  return PROTO[type];
}
function make(type){
  const P = proto(type), g = P.g.clone(true), map = new Map(), hot = [];
  g.traverse(o => { if (!o.isMesh) return; if (!map.has(o.material)) map.set(o.material, o.material.clone()); o.material = map.get(o.material); if (o.material.map === P.M.camo.map || o.material === map.get(P.M.engine) || o.material.name === 'hot') hot.push(o); });
  const kids = g.children;
  if (P.tur) g.userData.turret = kids[1];
  if (P.rd) g.userData.radar = kids[1].children[kids[1].children.length - 1];
  return { g, hot };
}
window.Vehicles = { make, has: t => !!BUILD[t], types: Object.keys(BUILD), tex };
})();
