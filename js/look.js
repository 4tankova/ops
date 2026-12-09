/* Зовнішній вигляд: процедурні текстури, дерева, хмари, сніг, налаштування рендера. Без зовнішніх файлів. */
(function(){
'use strict';
const THREE = window.THREE;
const R = (() => { let a = 1234567; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function ctex(size, draw, rep, color){
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (rep) t.repeat.set(rep, rep);
  if (color !== false) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; return t;
}
/* малювання з повтором через край (безшовна текстура) */
function wrap(s, x, y, m, f){ for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) { const X = x + dx, Y = y + dy; if (X > -m && X < s + m && Y > -m && Y < s + m) f(X, Y); } }
function blob(g, s, x, y, r, col){ wrap(s, x, y, r, (X, Y) => { const gr = g.createRadialGradient(X, Y, 0, X, Y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(X - r, Y - r, r * 2, r * 2); }); }

const tex = {};
function make(){
  if (tex.ground) return tex;
  /* земля: сіра деталь (колір дають вершини), трава, плями, камінці */
  tex.ground = ctex(512, (g, s) => {
    g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 160; i++) { const v = 170 + R() * 85 | 0; blob(g, s, R() * s, R() * s, 12 + R() * 46, `rgba(${v},${v},${v},.45)`); }
    g.lineCap = 'round';
    for (let i = 0; i < 9000; i++) {
      const x = R() * s, y = R() * s, l = 3 + R() * 7, a = -Math.PI / 2 + (R() - 0.5) * 1.1, v = 140 + R() * 115 | 0;
      g.strokeStyle = `rgba(${v},${v},${v},${0.35 + R() * 0.4})`; g.lineWidth = 0.6 + R() * 1.1;
      wrap(s, x, y, 12, (X, Y) => { g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); g.stroke(); });
    }
    for (let i = 0; i < 1400; i++) { const v = 60 + R() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(R() * s, R() * s, 1 + R() * 2, 1 + R() * 2); }
  }, 1, false);
  /* штукатурка */
  tex.plaster = ctex(256, (g, s) => {
    g.fillStyle = '#e9e5dc'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) { const v = 200 + R() * 55 | 0; blob(g, s, R() * s, R() * s, 8 + R() * 30, `rgba(${v},${v - 6},${v - 14},.5)`); }
    for (let i = 0; i < 3000; i++) { const v = 150 + R() * 100 | 0; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(R() * s, R() * s, 1, 1); }
    g.strokeStyle = 'rgba(90,80,70,.35)'; g.lineWidth = 1;
    for (let i = 0; i < 6; i++) { let x = R() * s, y = R() * s; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (R() - 0.5) * 22; y += R() * 16; g.lineTo(x, y); } g.stroke(); }
  });
  /* черепиця / шифер */
  tex.roof = ctex(256, (g, s) => {
    g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y, s, 3); const off = (y / 16) % 2 ? 16 : 0; for (let x = off; x < s; x += 32) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, y, 2, 16); } }
    for (let i = 0; i < 2000; i++) { const v = 150 + R() * 105 | 0; g.fillStyle = `rgba(${v},${v},${v},.3)`; g.fillRect(R() * s, R() * s, 2, 1); }
  });
  /* кора */
  tex.bark = ctex(128, (g, s) => { g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, s, s); for (let i = 0; i < 260; i++) { const v = 90 + R() * 120 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(R() * s, R() * s, 1 + R() * 2, 8 + R() * 24); } });
  /* камуфляж ворожої техніки */
  tex.camo = ctex(256, (g, s) => {
    g.fillStyle = '#5b6641'; g.fillRect(0, 0, s, s);
    const cols = ['rgba(64,71,46,.9)', 'rgba(112,116,82,.85)', 'rgba(72,62,44,.85)', 'rgba(88,98,62,.9)'];
    for (let i = 0; i < 46; i++) { const c = cols[i % 4], x = R() * s, y = R() * s, rx = 14 + R() * 34, ry = 8 + R() * 18, a = R() * 3;
      wrap(s, x, y, 50, (X, Y) => { g.fillStyle = c; g.beginPath(); g.ellipse(X, Y, rx, ry, a, 0, 7); g.fill(); }); }
    for (let i = 0; i < 2500; i++) { const v = R() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},.05)`; g.fillRect(R() * s, R() * s, 2, 2); }
  });
  /* мішки з піском */
  tex.bags = ctex(256, (g, s) => {
    g.fillStyle = '#7e6c47'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) { const off = (y / 32) % 2 ? 32 : 0; for (let x = -32 + off; x < s; x += 64) { g.fillStyle = `rgb(${150 + R() * 30 | 0},${132 + R() * 25 | 0},${92 + R() * 20 | 0})`; g.beginPath(); g.roundRect ? g.roundRect(x + 2, y + 2, 60, 28, 12) : g.rect(x + 2, y + 2, 60, 28); g.fill(); g.strokeStyle = 'rgba(60,45,25,.5)'; g.lineWidth = 2; g.stroke(); } }
    for (let i = 0; i < 1500; i++) { g.fillStyle = 'rgba(40,30,15,.15)'; g.fillRect(R() * s, R() * s, 1, 1); }
  });
  /* дошки (ящики) */
  tex.wood = ctex(128, (g, s) => { g.fillStyle = '#8a6a3c'; g.fillRect(0, 0, s, s); for (let y = 0; y < s; y += 32) { g.fillStyle = 'rgba(40,25,10,.5)'; g.fillRect(0, y, s, 2); } for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(50,30,10,${R() * 0.25})`; g.fillRect(R() * s, R() * s, 10 + R() * 30, 1); } g.strokeStyle = 'rgba(30,20,10,.6)'; g.lineWidth = 3; g.strokeRect(1, 1, s - 2, s - 2); });
  /* літера Z */
  tex.z = ctex(128, (g, s) => { g.clearRect(0, 0, s, s); g.fillStyle = 'rgba(245,245,240,.92)'; g.font = 'bold 110px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Z', s / 2, s / 2 + 6); });
  /* опік від вибуху */
  tex.scorch = ctex(128, (g, s) => { g.clearRect(0, 0, s, s); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(15,12,10,.95)'); gr.addColorStop(0.5, 'rgba(25,20,15,.7)'); gr.addColorStop(1, 'rgba(30,25,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); for (let i = 0; i < 40; i++) { const a = R() * 6.28, r = 30 + R() * 34; g.fillStyle = 'rgba(20,15,10,.5)'; g.beginPath(); g.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 2 + R() * 5, 0, 7); g.fill(); } });
  /* хмара */
  tex.cloud = ctex(256, (g, s) => {
    g.clearRect(0, 0, s, s);
    for (let i = 0; i < 26; i++) { const x = s / 2 + (R() - 0.5) * s * 0.55, y = s / 2 + (R() - 0.5) * s * 0.22, r = 30 + R() * 55; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    const d = g.getImageData(0, 0, s, s); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const i = (y * s + x) * 4, sh = clamp((y / s - 0.35) * 1.4, 0, 0.45); d.data[i] = d.data[i + 1] = 255 * (1 - sh); d.data[i + 2] = 255 * (1 - sh * 0.8); } g.putImageData(d, 0, 0);
  });
  tex.cloud.wrapS = tex.cloud.wrapT = THREE.ClampToEdgeWrapping;
  /* сніжинка */
  tex.flake = ctex(32, (g) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
  tex.flake.wrapS = tex.flake.wrapT = THREE.ClampToEdgeWrapping;
  /* кущ трави (з прозорістю) */
  tex.grass = ctex(128, (g, s) => {
    g.clearRect(0, 0, s, s); g.fillStyle = 'rgba(190,190,190,0.04)'; g.fillRect(0, 0, s, s); g.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const x = 10 + R() * (s - 20), h = 40 + R() * 80, bend = (R() - 0.5) * 30, v = 150 + R() * 105 | 0;
      g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 1.5 + R() * 2.5;
      g.beginPath(); g.moveTo(x, s); g.quadraticCurveTo(x + bend * 0.3, s - h * 0.6, x + bend, s - h); g.stroke();
    }
  });
  tex.grass.wrapS = tex.grass.wrapT = THREE.ClampToEdgeWrapping;
  /* брижі на воді */
  tex.water = ctex(256, (g, s) => {
    g.fillStyle = '#c8d4d8'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 500; i++) { const x = R() * s, y = R() * s, w = 6 + R() * 26, v = R() < 0.5 ? 255 : 140; g.strokeStyle = `rgba(${v},${v},${v},${0.15 + R() * 0.3})`; g.lineWidth = 1 + R() * 2;
      wrap(s, x, y, 30, (X, Y) => { g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + w / 2, Y - 2, X + w, Y); g.stroke(); }); }
  }, 1);
  /* метал (рейки, корпуси) */
  tex.rust = ctex(128, (g, s) => { g.fillStyle = '#8a8a86'; g.fillRect(0, 0, s, s); for (let i = 0; i < 90; i++) blob(g, s, R() * s, R() * s, 4 + R() * 14, `rgba(${110 + R() * 40 | 0},${70 + R() * 20 | 0},${40},.45)`); for (let i = 0; i < 800; i++) { g.fillStyle = `rgba(30,30,30,${R() * 0.2})`; g.fillRect(R() * s, R() * s, 1, 1); } });
  return tex;
}

/* ---------- геометрія дерев (з градієнтом кольору знизу догори) ---------- */
function merge(geos){
  const parts = geos.map(g => g.index ? g.toNonIndexed() : g);
  let n = 0; parts.forEach(p => n += p.attributes.position.count);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  parts.forEach(p => {
    const c = p.attributes.position.count;
    pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3);
    if (p.attributes.color) col.set(p.attributes.color.array, o * 3); else col.fill(1, o * 3, (o + c) * 3);
    o += c;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function jitter(geo, k){
  const p = geo.attributes.position, map = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = p.getX(i).toFixed(2) + ',' + p.getY(i).toFixed(2) + ',' + p.getZ(i).toFixed(2);
    if (!map.has(key)) map.set(key, [(R() - 0.5) * k, (R() - 0.5) * k * 0.6, (R() - 0.5) * k]);
    const j = map.get(key); p.setXYZ(i, p.getX(i) + j[0], p.getY(i) + j[1], p.getZ(i) + j[2]);
  }
  geo.computeVertexNormals(); return geo;
}
function shade(geo, y0, y1, a, b){
  const p = geo.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const t = clamp((p.getY(i) - y0) / (y1 - y0), 0, 1), v = a + (b - a) * t + (R() - 0.5) * 0.08; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo;
}
function pineGeo(){
  const tiers = [[2.5, 3.4, 2.7], [2.0, 3.0, 4.4], [1.45, 2.6, 5.9], [0.8, 2.0, 7.2]].map(([r, h, y]) => { const g = new THREE.ConeGeometry(r, h, 9, 1, true); g.translate(0, y, 0); return jitter(g.toNonIndexed(), 0.35); });
  const g = merge(tiers); return shade(g, 1.2, 8.2, 0.5, 1.15);
}
function leafGeo(){
  const parts = [[0, 4.6, 0, 2.3], [1.3, 4.0, 0.4, 1.6], [-1.2, 4.2, -0.5, 1.7], [0.3, 5.6, -0.8, 1.5], [-0.4, 3.6, 1.2, 1.5], [0.6, 5.2, 1.0, 1.4]].map(([x, y, z, r]) => { const g = new THREE.IcosahedronGeometry(r, 1); g.translate(x, y, z); return jitter(g.toNonIndexed(), 0.45); });
  const g = merge(parts); return shade(g, 2.4, 6.8, 0.55, 1.12);
}
function trunkGeo(){ const g = new THREE.CylinderGeometry(0.18, 0.32, 3.2, 6); g.translate(0, 1.6, 0); return g; }

/* ---------- рендер ---------- */
function setupRenderer(r, quality){
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.08;
  r.shadowMap.enabled = quality === 'high'; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const an = r.capabilities.getMaxAnisotropy ? r.capabilities.getMaxAnisotropy() : 4;
  Object.values(make()).forEach(t => t.anisotropy = Math.min(8, an));
}
function sunShadow(sun, size, res){
  sun.castShadow = true; sun.shadow.mapSize.set(res || 2048, res || 2048);
  const c = sun.shadow.camera; c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 1; c.far = size * 6;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.5;
}
function clouds(scene, E, center, spread){
  if (E.night) return null;
  make();
  const g = new THREE.Group(), tint = E.overcast ? 0x9ea6ae : E.snow ? 0xeef2f6 : E.sunDir[1] < 0.3 ? 0xffc6a4 : 0xffffff;
  for (let i = 0; i < (E.overcast ? 70 : 34); i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.cloud, color: tint, transparent: true, opacity: 0.55 + R() * 0.35, fog: false, depthWrite: false }));
    const a = R() * 6.28, d = 200 + R() * (spread || 900);
    s.position.set(center.x + Math.cos(a) * d, 260 + R() * 220, center.z + Math.sin(a) * d);
    const w = 220 + R() * 320; s.scale.set(w, w * 0.45, 1); g.add(s);
  }
  scene.add(g); return g;
}
class Snow {
  constructor(scene, n, box, size){
    make(); this.n = n || 2600; this.box = box || 140; this.hh = this.box / 2;
    const p = new Float32Array(this.n * 3); for (let i = 0; i < this.n; i++) { p[i * 3] = (R() - 0.5) * this.box; p[i * 3 + 1] = (R() - 0.5) * this.hh; p[i * 3 + 2] = (R() - 0.5) * this.box; }
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.pts = new THREE.Points(this.geo, new THREE.PointsMaterial({ map: tex.flake, size: size || 0.5, transparent: true, depthWrite: false, opacity: 0.95, color: 0xffffff }));
    this.pts.frustumCulled = false; scene.add(this.pts); this.t = 0;
  }
  update(dt, cam){
    this.t += dt;
    const p = this.geo.attributes.position, a = p.array, B = this.box;
    for (let i = 0; i < this.n; i++) {
      a[i * 3 + 1] -= dt * (2.2 + (i % 5) * 0.3); a[i * 3] += Math.sin(this.t + i) * dt * 0.6;
      if (a[i * 3 + 1] < -this.hh / 2) a[i * 3 + 1] += this.hh;
    }
    p.needsUpdate = true;
    this.pts.position.set(Math.round(cam.x / B) * B, cam.y, Math.round(cam.z / B) * B);
  }
}

function hedgehogGeo(){
  const parts = [0, 1, 2].map(i => { const g = new THREE.BoxGeometry(2.6, 0.22, 0.22); const m = new THREE.Matrix4(); const e = new THREE.Euler(i === 0 ? 0 : 0.95, i * 2.09, i === 0 ? 0.95 : 0); m.makeRotationFromEuler(e); g.applyMatrix4(m); g.translate(0, 0.9, 0); return g; });
  return merge(parts);
}
function tuftGeo(){
  const a = new THREE.PlaneGeometry(1.4, 1, 1, 1); a.translate(0, 0.5, 0);
  const parts = [0, Math.PI / 2, Math.PI / 4, Math.PI, Math.PI * 1.5, Math.PI * 1.25].map(r => { const p = a.clone(); p.rotateY(r); return p; });
  const g = merge(parts);
  const uv = new Float32Array(g.attributes.position.count * 2);
  parts.forEach((p, k) => { const nn = p.toNonIndexed(); uv.set(nn.attributes.uv.array, k * nn.attributes.uv.count * 2); });
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}
class Rain {
  constructor(scene, n){
    this.n = n || 2000; this.box = 120;
    const p = new Float32Array(this.n * 6);
    for (let i = 0; i < this.n; i++) { const x = (R() - 0.5) * this.box, y = (R() - 0.5) * 60, z = (R() - 0.5) * this.box; p.set([x, y, z, x + 0.15, y + 1.1, z + 0.08], i * 6); }
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.l = new THREE.LineSegments(this.geo, new THREE.LineBasicMaterial({ color: 0xb6c2ce, transparent: true, opacity: 0.45, depthWrite: false }));
    this.l.frustumCulled = false; scene.add(this.l);
  }
  update(dt, cam){
    const a = this.geo.attributes.position.array, v = dt * 24;
    for (let i = 0; i < this.n; i++) { const k = i * 6; a[k + 1] -= v; a[k + 4] -= v; a[k] -= v * 0.12; a[k + 3] -= v * 0.12; if (a[k + 1] < -30) { a[k + 1] += 60; a[k + 4] += 60; } }
    this.geo.attributes.position.needsUpdate = true;
    const B = this.box; this.l.position.set(Math.round(cam.x / B) * B, cam.y, Math.round(cam.z / B) * B);
  }
}
window.Look = { Rain, tex: make(), make, merge, pineGeo, leafGeo, trunkGeo, hedgehogGeo, tuftGeo, setupRenderer, sunShadow, clouds, Snow };
})();
