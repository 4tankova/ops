/* РІНО: Операція — зруйновані міста й села.
   Панельні та цегляні багатоповерхівки з обваленими під'їздами й дірами від снарядів, приватні будинки
   (цілі, без даху, згорілі, зруйновані), паркани, завали, згорілі авто, асфальтовані вулиці з вирвами.
   Уся геометрія міста зливається в кілька сіток за матеріалами — мало викликів малювання. */
(function(){
'use strict';
const THREE = window.THREE, V3 = THREE.Vector3;

function rng(seed){ let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R0 = rng(777);

/* ---------- текстури ---------- */
const TX = {};
function ctex(w, h, draw, color){
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (color !== false) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function grain(g, w, h, n, a){ for (let i = 0; i < n; i++) { const v = R0() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${a * R0()})`; g.fillRect(R0() * w, R0() * h, 1 + R0() * 2, 1 + R0() * 2); } }
function soot(g, x, y, w, h){ const gr = g.createLinearGradient(0, y + h, 0, y - h * 1.6); gr.addColorStop(0, 'rgba(10,8,6,0.85)'); gr.addColorStop(1, 'rgba(10,8,6,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x - 4, y + h); g.lineTo(x + w + 4, y + h); g.lineTo(x + w * 0.8, y - h * 1.6); g.lineTo(x + w * 0.2, y - h * 1.6); g.closePath(); g.fill(); }
/* фасад: атлас 4 прольоти × 4 поверхи (комірка 128 px = 3.2 × 2.8 м) */
function facade(kind, burnt, lit){
  return ctex(512, 512, (g, W, H) => {
    const cs = 128, brick = kind === 'brick';
    if (lit) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }
    else {
      g.fillStyle = brick ? '#8a5a44' : '#b9b3a7'; g.fillRect(0, 0, W, H);
      if (brick) { for (let y = 0; y < H; y += 8) for (let x = (y / 8 % 2) * 8; x < W; x += 16) { const v = (R0() - 0.5) * 30; g.fillStyle = `rgb(${138 + v},${88 + v * 0.7},${66 + v * 0.5})`; g.fillRect(x, y, 15, 7); } }
      else { grain(g, W, H, 9000, 0.08); g.strokeStyle = 'rgba(60,58,52,0.55)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * cs); g.lineTo(W, i * cs); g.stroke(); g.beginPath(); g.moveTo(i * cs, 0); g.lineTo(i * cs, H); g.stroke(); } }
    }
    for (let fy = 0; fy < 4; fy++) for (let fx = 0; fx < 4; fx++) {
      const x0 = fx * cs, y0 = fy * cs, wx = x0 + (brick ? 34 : 30), wy = y0 + (brick ? 26 : 30), ww = brick ? 60 : 68, wh = brick ? 76 : 64;
      const r = R0(), state = burnt ? (r < 0.55 ? 'burnt' : r < 0.7 ? 'board' : r < 0.85 ? 'broken' : 'glass') : (r < 0.18 ? 'broken' : r < 0.25 ? 'board' : 'glass');
      const balcony = !brick && fx % 2 === 1 && fy < 3;
      if (lit) { if (!burnt && R0() < 0.09) { g.fillStyle = R0() < 0.5 ? '#ffcf7a' : '#e8b45a'; g.fillRect(wx + 4, wy + 4, ww - 8, wh - 8); } continue; }
      g.fillStyle = '#ece8dc'; g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8); // рама
      if (state === 'glass') { const gr = g.createLinearGradient(wx, wy, wx + ww, wy + wh); gr.addColorStop(0, '#5d6d78'); gr.addColorStop(0.5, '#2b3640'); gr.addColorStop(1, '#46525c'); g.fillStyle = gr; g.fillRect(wx, wy, ww, wh); g.fillStyle = '#ece8dc'; g.fillRect(wx + ww / 2 - 2, wy, 4, wh); }
      else if (state === 'broken') { g.fillStyle = '#15171a'; g.fillRect(wx, wy, ww, wh); g.fillStyle = 'rgba(90,110,120,0.6)'; g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + ww * 0.6, wy); g.lineTo(wx, wy + wh * 0.5); g.fill(); }
      else if (state === 'board') { g.fillStyle = '#8b7049'; g.fillRect(wx, wy, ww, wh); g.strokeStyle = 'rgba(60,45,25,0.7)'; for (let k = 8; k < ww; k += 12) { g.beginPath(); g.moveTo(wx + k, wy); g.lineTo(wx + k, wy + wh); g.stroke(); } }
      else { g.fillStyle = '#0b0a09'; g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8); soot(g, wx, wy, ww, wh * 0.5); }
      if (balcony) { g.fillStyle = state === 'burnt' ? '#2a2622' : '#a9a397'; g.fillRect(x0 + 14, y0 + 92, 100, 34); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x0 + 14, y0 + 92, 100, 4); }
    }
    if (!lit) {
      for (let i = 0; i < 26; i++) { const x = R0() * W, y = R0() * H, l = 20 + R0() * 80; const gr = g.createLinearGradient(x, y, x, y + l); gr.addColorStop(0, 'rgba(40,35,28,0.25)'); gr.addColorStop(1, 'rgba(40,35,28,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + R0() * 3, l); }
      if (burnt) for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(70,66,60,${0.3 + R0() * 0.4})`; g.beginPath(); g.arc(R0() * W, R0() * H, 2 + R0() * 7, 0, 7); g.fill(); } // вибоїни від уламків
    }
  });
}
/* стіна сільської хати: 3.2 м × 3 м з вікном і лиштвами */
function houseWall(kind, burnt){
  return ctex(256, 256, (g, W, H) => {
    const brick = kind === 'brick';
    if (brick) { g.fillStyle = '#7d4f3c'; g.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 8) for (let x = (y / 8 % 2) * 8; x < W; x += 16) { const v = (R0() - 0.5) * 30; g.fillStyle = `rgb(${130 + v},${82 + v * 0.7},${62 + v * 0.5})`; g.fillRect(x, y, 15, 7); } }
    else { g.fillStyle = '#e8e3d6'; g.fillRect(0, 0, W, H); grain(g, W, H, 5000, 0.07); for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(160,140,110,0.25)'; g.beginPath(); g.ellipse(R0() * W, R0() * H, 4 + R0() * 18, 3 + R0() * 10, R0() * 3, 0, 7); g.fill(); } }
    g.fillStyle = brick ? '#5a3a2a' : '#6b5a48'; g.fillRect(0, H - 34, W, 34); // цоколь
    const wx = 78, wy = 70, ww = 100, wh = 100;
    if (burnt) { g.fillStyle = '#0d0b09'; g.fillRect(wx - 6, wy - 6, ww + 12, wh + 12); soot(g, wx, wy, ww, wh * 0.6); }
    else {
      g.fillStyle = '#2f6fa8'; g.fillRect(wx - 10, wy - 10, ww + 20, wh + 20); // блакитні лиштви
      const gr = g.createLinearGradient(wx, wy, wx + ww, wy + wh); gr.addColorStop(0, '#61717c'); gr.addColorStop(1, '#2a333b'); g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
      g.fillStyle = '#f2efe6'; g.fillRect(wx + ww / 2 - 3, wy, 6, wh); g.fillRect(wx, wy + 34, ww, 5);
    }
    if (burnt) { for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(15,12,10,0.35)'; g.beginPath(); g.ellipse(R0() * W, R0() * H * 0.6, 10 + R0() * 30, 10 + R0() * 25, 0, 0, 7); g.fill(); } }
  });
}
function textures(){
  if (TX.panel) return TX;
  TX.panel = facade('panel', false); TX.panelB = facade('panel', true); TX.brick = facade('brick', false); TX.brickB = facade('brick', true);
  TX.panelLit = facade('panel', false, true); TX.brickLit = facade('brick', false, true);
  TX.wall = houseWall('plaster', false); TX.wallB = houseWall('plaster', true); TX.hbrick = houseWall('brick', false); TX.hbrickB = houseWall('brick', true);
  TX.concrete = ctex(256, 256, (g, W, H) => { g.fillStyle = '#8f8b84'; g.fillRect(0, 0, W, H); grain(g, W, H, 7000, 0.12); for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(50,48,44,0.4)'; g.beginPath(); let x = R0() * W, y = R0() * H; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (R0() - 0.5) * 40; y += (R0() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); } });
  TX.interior = ctex(256, 256, (g, W, H) => { g.fillStyle = '#4a4640'; g.fillRect(0, 0, W, H); grain(g, W, H, 6000, 0.15); for (let y = 0; y < H; y += 64) { g.fillStyle = 'rgba(20,18,16,0.6)'; g.fillRect(0, y, W, 10); } for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(${120 + R0() * 60},${100 + R0() * 40},${70 + R0() * 30},0.35)`; g.fillRect(R0() * W, R0() * H, 20 + R0() * 50, 30 + R0() * 30); } });
  TX.roof = ctex(256, 256, (g, W, H) => { g.fillStyle = '#3a3835'; g.fillRect(0, 0, W, H); grain(g, W, H, 6000, 0.12); for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(80,76,70,0.4)'; g.fillRect(R0() * W, R0() * H, 30 + R0() * 60, 20 + R0() * 40); } });
  TX.slate = ctex(256, 256, (g, W, H) => { for (let x = 0; x < W; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#8c8d88'); gr.addColorStop(0.5, '#b4b5ae'); gr.addColorStop(1, '#7a7b76'); g.fillStyle = gr; g.fillRect(x, 0, 16, H); } for (let y = 0; y < H; y += 64) { g.fillStyle = 'rgba(40,40,36,0.35)'; g.fillRect(0, y, W, 3); } for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(70,90,50,0.25)'; g.beginPath(); g.arc(R0() * W, R0() * H, 3 + R0() * 10, 0, 7); g.fill(); } });
  TX.tin = ctex(256, 256, (g, W, H) => { for (let x = 0; x < W; x += 12) { const gr = g.createLinearGradient(x, 0, x + 12, 0); gr.addColorStop(0, '#6d7f6a'); gr.addColorStop(0.5, '#93a58e'); gr.addColorStop(1, '#5d6e5a'); g.fillStyle = gr; g.fillRect(x, 0, 12, H); } for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(120,70,35,0.35)'; g.beginPath(); g.arc(R0() * W, R0() * H, 2 + R0() * 9, 0, 7); g.fill(); } });
  TX.fence = ctex(256, 128, (g, W, H) => { for (let x = 0; x < W; x += 10) { const gr = g.createLinearGradient(x, 0, x + 10, 0); gr.addColorStop(0, '#5a6e7c'); gr.addColorStop(0.5, '#7f95a3'); gr.addColorStop(1, '#4d606c'); g.fillStyle = gr; g.fillRect(x, 0, 10, H); } for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(15,15,15,0.9)'; g.beginPath(); g.arc(R0() * W, R0() * H, 1 + R0() * 2.5, 0, 7); g.fill(); } }); // профнастил з дірками від осколків
  TX.wood = ctex(128, 128, (g, W, H) => { g.fillStyle = '#5b4632'; g.fillRect(0, 0, W, H); for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(30,22,14,${0.2 + R0() * 0.3})`; g.beginPath(); g.moveTo(0, R0() * H); g.lineTo(W, R0() * H); g.stroke(); } });
  TX.asphalt = ctex(512, 512, (g, W, H) => {
    g.fillStyle = '#4b4b49'; g.fillRect(0, 0, W, H); grain(g, W, H, 26000, 0.14);
    for (let i = 0; i < 18; i++) { g.strokeStyle = 'rgba(20,20,18,0.6)'; g.lineWidth = 1.5; g.beginPath(); let x = R0() * W, y = R0() * H; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (R0() - 0.5) * 50; y += (R0() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(25,24,22,0.7)'; g.beginPath(); g.ellipse(R0() * W, R0() * H, 6 + R0() * 18, 5 + R0() * 12, R0() * 3, 0, 7); g.fill(); } // вибоїни
    g.fillStyle = 'rgba(220,215,200,0.55)'; for (let y = 0; y < H; y += 64) g.fillRect(W / 2 - 3, y, 6, 30); // розмітка
  });
  TX.burnt = window.Vehicles ? window.Vehicles.tex().burnt : TX.roof;
  return TX;
}

/* ---------- матеріали ---------- */
let MATS = null;
function mats(env){
  const T = textures(), night = env && env.night;
  const lam = (o) => new THREE.MeshLambertMaterial(o);
  const fac = (map, lit) => { const m = lam({ map, emissive: night ? 0xffffff : 0x000000, emissiveMap: night ? lit : null, emissiveIntensity: night ? 0.9 : 0 }); m.userData.night = !!night; return m; };
  return {
    panel: { m: fac(T.panel, T.panelLit), tw: 12.8, th: 11.2 }, panelB: { m: lam({ map: T.panelB }), tw: 12.8, th: 11.2 },
    brick: { m: fac(T.brick, T.brickLit), tw: 12.8, th: 11.2 }, brickB: { m: lam({ map: T.brickB }), tw: 12.8, th: 11.2 },
    end: { m: lam({ map: T.concrete, color: 0xc8c2b6 }), tw: 3, th: 3 },
    interior: { m: lam({ map: T.interior }), tw: 3.2, th: 2.8 },
    concrete: { m: lam({ map: T.concrete }), tw: 3, th: 3 },
    rubble: { m: lam({ map: T.concrete, color: 0xa29a8e }), tw: 2, th: 2 },
    roof: { m: lam({ map: T.roof }), tw: 6, th: 6 },
    wall: { m: lam({ map: T.wall, color: 0xffffff }), tw: 3.2, th: 3 }, wallY: { m: lam({ map: T.wall, color: 0xf3e2b0 }), tw: 3.2, th: 3 }, wallC: { m: lam({ map: T.wall, color: 0xc9dbe6 }), tw: 3.2, th: 3 },
    wallB: { m: lam({ map: T.wallB }), tw: 3.2, th: 3 }, hbrick: { m: lam({ map: T.hbrick }), tw: 3.2, th: 3 }, hbrickB: { m: lam({ map: T.hbrickB }), tw: 3.2, th: 3 },
    slate: { m: lam({ map: T.slate, side: THREE.DoubleSide }), tw: 2.4, th: 2.4 }, tin: { m: lam({ map: T.tin, side: THREE.DoubleSide }), tw: 2.4, th: 2.4 },
    fence: { m: lam({ map: T.fence, side: THREE.DoubleSide }), tw: 4, th: 2 }, wood: { m: lam({ map: T.wood }), tw: 2, th: 2 },
    rebar: { m: lam({ color: 0x3a2e26 }), tw: 1, th: 1 }, burnt: { m: lam({ map: T.burnt, color: 0xbbbbbb }), tw: 3, th: 3 },
    asphalt: { m: lam({ map: T.asphalt, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), tw: 10, th: 10 }
  };
}

/* ---------- збирач геометрії ---------- */
class Builder {
  constructor(M){ this.M = M; this.parts = {}; }
  /* коробка в локальних координатах споруди (frame), UV — від фасадної сітки споруди */
  box(key, frame, x, y, z, sx, sy, sz, rx, ry, rz){
    const g = new THREE.BoxGeometry(sx, sy, sz), K = this.M[key];
    const loc = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new V3(1, 1, 1));
    g.applyMatrix4(loc);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, o = frame.uvo || [0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i) + o[0], py = p.getY(i) + o[1], pz = p.getZ(i) + o[2], nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
      if (ny > 0.7) uv.setXY(i, px / K.tw, pz / K.th); else if (nx > nz) uv.setXY(i, pz / K.tw, py / K.th); else uv.setXY(i, px / K.tw, py / K.th);
    }
    g.applyMatrix4(frame.m);
    (this.parts[key] = this.parts[key] || []).push(g);
  }
  geo(key, frame, g){ g.applyMatrix4(frame.m); (this.parts[key] = this.parts[key] || []).push(g); }
  finish(group){
    for (const key of Object.keys(this.parts)) {
      const list = this.parts[key]; let nv = 0, ni = 0;
      list.forEach(g => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni); let v = 0, k = 0;
      list.forEach(g => {
        P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, v * 2);
        if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) I[k++] = a[i] + v; } else for (let i = 0; i < g.attributes.position.count; i++) I[k++] = v + i;
        v += g.attributes.position.count; g.dispose();
      });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setIndex(new THREE.BufferAttribute(I, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.M[key].m); mesh.castShadow = key !== 'asphalt'; mesh.receiveShadow = true; group.add(mesh);
    }
    this.parts = {};
  }
}
const frameOf = (x, y, z, ry, uvo) => ({ m: new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), ry), new V3(1, 1, 1)), uvo, x, y, z, ry });
/* осьовий прямокутник для зіткнень */
function aabb(fr, lx0, lx1, lz0, lz1, top){
  const c = Math.cos(fr.ry), s = Math.sin(fr.ry), xs = [], zs = [];
  for (const [lx, lz] of [[lx0, lz0], [lx1, lz0], [lx0, lz1], [lx1, lz1]]) { xs.push(fr.x + lx * c + lz * s); zs.push(fr.z - lx * s + lz * c); }
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), y1: fr.y + top };
}
/* орієнтована коробка зіткнення (стіна під кутом): для розбитих будинків, куди можна залетіти */
function obb(fr, lx0, lx1, lz0, lz1, top){ const b = aabb(fr, lx0, lx1, lz0, lz1, top); b.o = 1; b.x = fr.x; b.z = fr.z; b.c = Math.cos(fr.ry); b.s = Math.sin(fr.ry); b.lx0 = lx0; b.lx1 = lx1; b.lz0 = lz0; b.lz1 = lz1; return b; }
/* купа уламків */
function rubble(B, fr, r, cx, cz, rad, hmax, n, boxes){
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, k = 1 - d / rad;
    const s = 0.5 + r() * 1.6;
    B.box(r() < 0.75 ? 'rubble' : 'interior', fr, x, k * hmax * 0.6 + s * 0.2, z, s * (1 + r()), s * 0.6, s, r() * 0.8, r() * 3, r() * 0.8);
    if (r() < 0.15) B.box('rebar', fr, x, k * hmax * 0.6 + 0.6, z, 0.05, 1.6 + r() * 1.5, 0.05, r() - 0.5, r() * 3, r() - 0.5);
  }
  if (boxes) boxes.push(aabb(fr, cx - rad * 0.6, cx + rad * 0.6, cz - rad * 0.6, cz + rad * 0.6, hmax * 0.5));
}

/* ---------- багатоповерхівка ---------- */
function block(B, r, fr, bays, floors, D, dmg, style, boxes){
  const BW = 3.2, FH = 2.8, L = bays * BW, nc = Math.ceil(bays / 2), cw = 2 * BW;
  const burnt = r() < dmg * 1.1, fk = style === 'brick' ? (burnt ? 'brickB' : 'brick') : (burnt ? 'panelB' : 'panel');
  fr.uvo = [L / 2, 0, D / 2];
  /* висота кожної секції після руйнувань */
  const Hc = new Array(nc).fill(floors);
  if (r() < dmg * 0.9) { // обвал з одного торця
    const k = 1 + Math.floor(r() * Math.min(nc - 1, 1 + nc * 0.45)), left = r() < 0.5;
    for (let i = 0; i < k; i++) { const c = left ? i : nc - 1 - i; Hc[c] = Math.max(0, Math.min(floors, Math.floor(floors * (0.1 + 0.75 * i / k + r() * 0.2)))); }
  }
  if (nc > 3 && r() < dmg * 0.6) { const c = 1 + Math.floor(r() * (nc - 2)); Hc[c] = Math.floor(r() * floors * 0.4); if (r() < 0.5 && c + 1 < nc - 1) Hc[c + 1] = Math.min(Hc[c + 1], Math.floor(floors * (0.3 + r() * 0.4))); } // влучання в середину
  const holes = new Set(), nh = Math.round(dmg * nc * floors * 0.12);
  for (let i = 0; i < nh; i++) { const c = Math.floor(r() * nc), f = Math.floor(r() * floors), s = r() < 0.5 ? 1 : -1; holes.add(c + ',' + f + ',' + s); if (r() < 0.5 && f + 1 < floors) holes.add(c + ',' + (f + 1) + ',' + s); }
  for (let c = 0; c < nc; c++) {
    const x0 = -L / 2 + c * cw, w = Math.min(cw, L - c * cw), xm = x0 + w / 2, h = Hc[c] * FH;
    if (Hc[c] > 0) {
      B.box('interior', fr, xm, h / 2, 0, w - 0.04, h, D - 0.6);
      for (const s of [-1, 1]) { // фасадні панелі смугами без дір
        let f0 = 0;
        for (let f = 0; f <= Hc[c]; f++) {
          const hole = f < Hc[c] && holes.has(c + ',' + f + ',' + s);
          if (f === Hc[c] || hole) { if (f > f0) B.box(fk, fr, xm, (f0 + f) * FH / 2, s * (D / 2 - 0.15), w, (f - f0) * FH, 0.3); f0 = f + 1;
            if (hole) { B.box('concrete', fr, xm, f * FH + 0.1, s * (D / 2 - 0.3), w * 0.9, 0.2, 0.6); if (r() < 0.6) B.box('rebar', fr, xm + (r() - 0.5) * w * 0.6, f * FH + 1.2, s * (D / 2 - 0.1), 0.05, 1.8, 0.05, 0, 0, r() - 0.5); } }
        }
      }
      if (c === 0) B.box('end', fr, -L / 2 + 0.15, h / 2, 0, 0.3, h, D);
      if (c === nc - 1) B.box('end', fr, L / 2 - 0.15, h / 2, 0, 0.3, h, D);
      if (Hc[c] === floors) { B.box('roof', fr, xm, h + 0.15, 0, w, 0.3, D); B.box('concrete', fr, xm, h + 0.6, D / 2 - 0.1, w, 0.6, 0.2); B.box('concrete', fr, xm, h + 0.6, -D / 2 + 0.1, w, 0.6, 0.2); }
      else { // обламаний верх: перекриття, що звисає
        B.box('concrete', fr, xm + (r() - 0.5), h + 0.2, (r() - 0.5) * 2, w * (0.6 + r() * 0.3), 0.22, D * (0.5 + r() * 0.4), (r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.5);
        for (let i = 0; i < 4; i++) B.box('rubble', fr, xm + (r() - 0.5) * w, h + 0.4, (r() - 0.5) * D * 0.7, 0.6 + r(), 0.5 + r() * 0.6, 0.6 + r(), r(), r() * 3, r());
      }
      boxes.push(aabb(fr, x0, x0 + w, -D / 2, D / 2, h + (Hc[c] === floors ? 0.9 : 0.6)));
    }
    /* оголені перекриття на межі обвалу й купа уламків */
    for (const nb of [c - 1, c + 1]) {
      if (nb < 0 || nb >= nc || Hc[nb] <= Hc[c]) continue;
      const bx = nb < c ? x0 : x0 + w, dir = nb < c ? 1 : -1;
      for (let f = Hc[c] + 1; f <= Hc[nb]; f++) if (r() < 0.75) B.box('concrete', fr, bx + dir * (0.4 + r() * 0.8), f * FH - 0.1, (r() - 0.5) * 1.5, 0.8 + r() * 1.6, 0.22, D - 0.8 - r() * 2, 0, 0, dir * (0.05 + r() * 0.35));
      if (r() < 0.6) B.box('rebar', fr, bx + dir * 0.3, Hc[c] * FH + 2, 0, 0.05, 2.5, 0.05, 0, 0, dir * 0.6);
    }
    const lost = floors - Hc[c];
    if (lost > 0) rubble(B, fr, r, xm, (r() < 0.5 ? 1 : -1) * D * 0.25, Math.min(9, 3 + lost * 0.9), Math.min(5, 1 + lost * 0.6), 10 + lost * 3, boxes);
  }
  /* козирки під'їздів */
  for (let c = 0; c < nc; c += 2) if (Hc[c] > 1) { const xm = -L / 2 + c * cw + cw / 2; B.box('concrete', fr, xm, 2.6, D / 2 + 0.7, 2.2, 0.18, 1.4); B.box('wood', fr, xm, 1.0, D / 2 + 0.02, 1.2, 2.0, 0.08); }
}

/* ---------- приватний будинок ---------- */
function house(B, r, fr, W, Lh, dmg, boxes, style){
  const H = 3, WALL = style === 'brick' ? 'hbrick' : ['wall', 'wallY', 'wallC'][Math.floor(r() * 3)];
  const state = dmg < 0.15 ? 0 : r() < 0.35 ? 1 : r() < 0.6 ? 2 : 3; // 0 цілий, 1 пробитий дах, 2 згорілий без даху, 3 зруйнований
  const open = state === 2;   // згоріла хата без даху: всередину можна залетіти згори або крізь пролом
  const gapW = 2.6, gapWall = r() < 0.5 ? 0 : 1, gapAt = (r() - 0.5) * (W - gapW - 1.2);
  const wk = state >= 2 || (state === 1 && r() < 0.5) ? (style === 'brick' ? 'hbrickB' : 'wallB') : WALL;
  fr.uvo = [W / 2, 0, Lh / 2];
  const walls = [[0, Lh / 2, W, 0.3], [0, -Lh / 2, W, 0.3], [W / 2, 0, 0.3, Lh], [-W / 2, 0, 0.3, Lh]];
  let top = H;
  walls.forEach(([x, z, sx, sz], i) => {
    if (state === 3) { // уламки стін різної висоти
      const n = 3; for (let k = 0; k < n; k++) { const hh = 0.4 + r() * 2.4; if (r() < 0.25) continue; const t = (k + 0.5) / n - 0.5; B.box(wk, fr, x + (sx > 1 ? t * sx : 0), hh / 2, z + (sz > 1 ? t * sz : 0), sx > 1 ? sx / n : sx, hh, sz > 1 ? sz / n : sz); }
    } else if (open && i === gapWall) { // пролом у стіні
      const l0 = -W / 2, l1 = gapAt - gapW / 2, r0 = gapAt + gapW / 2, r1 = W / 2;
      B.box(wk, fr, (l0 + l1) / 2, H / 2, z, l1 - l0, H, sz); B.box(wk, fr, (r0 + r1) / 2, H / 2, z, r1 - r0, H, sz);
      B.box(wk, fr, gapAt, 0.25, z, gapW, 0.5, sz);
      boxes.push(obb(fr, l0, l1, z - 0.25, z + 0.25, H)); boxes.push(obb(fr, r0, r1, z - 0.25, z + 0.25, H)); boxes.push(obb(fr, gapAt - gapW / 2, gapAt + gapW / 2, z - 0.25, z + 0.25, 0.5));
    } else { B.box(wk, fr, x, H / 2, z, sx, H, sz); if (open) boxes.push(obb(fr, x - sx / 2 - 0.1, x + sx / 2 + 0.1, z - sz / 2 - 0.1, z + sz / 2 + 0.1, H)); }
  });
  if (state < 2) B.box('interior', fr, 0, H / 2, 0, W - 0.5, H - 0.1, Lh - 0.5);
  if (open) { B.box('rubble', fr, 0, 0.05, 0, W - 0.6, 0.1, Lh - 0.6); if (CW) (CW.enterable = CW.enterable || []).push({ x: fr.x, z: fr.z, y: fr.y }); }
  /* двосхилий дах */
  const roofK = r() < 0.5 ? 'slate' : 'tin', rise = 2.2, half = Lh / 2 + 0.4, slope = Math.atan2(rise, Lh / 2), sl = Math.hypot(rise, Lh / 2) + 0.4;
  if (state <= 1) {
    for (const s of [-1, 1]) {
      const broken = state === 1 && s === (r() < 0.5 ? 1 : -1);
      if (!broken) B.box(roofK, fr, 0, H + rise / 2, s * Lh / 4, W + 0.8, 0.08, sl, s * slope, 0, 0);
      else for (let k = 0; k < 5; k++) B.box('wood', fr, -W / 2 + 0.3 + k * (W - 0.6) / 4, H + rise / 2, s * Lh / 4, 0.12, 0.14, sl, s * slope, 0, 0); // крокви
    }
    for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(-Lh / 2, 0); sh.lineTo(Lh / 2, 0); sh.lineTo(0, rise); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(s * W / 2 - 0.12, H, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3.2, uv.getY(i) / 3 + 0.5); B.geo(wk, fr, g); }
    top = H + rise;
  } else if (state === 2) { for (let k = 0; k < 3; k++) if (r() < 0.6) B.box('burnt', fr, -W / 2 + 1 + k * (W - 2) / 2, H + 0.3, (r() - 0.5) * Lh * 0.5, 0.15, 0.18, Lh * (0.5 + r() * 0.5), (r() - 0.5) * 0.6, 0, (r() - 0.5) * 0.3); }
  if (state >= 2) rubble(B, fr, r, 0, 0, Math.min(W, Lh) * 0.45, state === 3 ? 1.8 : 0.8, state === 3 ? 14 : 6);
  /* комин стоїть навіть у зруйнованій хаті */
  B.box('hbrick', fr, W * 0.2, (H + rise + 0.6) / 2, -Lh * 0.15, 0.6, H + rise + 0.6, 0.6);
  /* сарай */
  if (r() < 0.6) { const sx = -W / 2 - 3.2, sz = (r() - 0.5) * Lh; B.box(r() < 0.5 ? 'wood' : 'hbrick', fr, sx, 1.1, sz, 2.6, 2.2, 3.0); if (r() < 0.7) B.box('tin', fr, sx, 2.35, sz, 3.0, 0.06, 3.4, 0, 0, 0.12); boxes.push(aabb(fr, sx - 1.3, sx + 1.3, sz - 1.5, sz + 1.5, 2.4)); }
  if (!open) boxes.push(aabb(fr, -W / 2, W / 2, -Lh / 2, Lh / 2, state === 3 ? 2.6 : top));
}
/* паркан уздовж вулиці (локальна вісь X) */
function fence(B, r, fr, len, z){
  const n = Math.ceil(len / 2.5);
  for (let i = 0; i < n; i++) {
    if (r() < 0.12) continue; // вирваний пролiт
    const x = -len / 2 + (i + 0.5) * len / n, tilt = r() < 0.15 ? (r() - 0.5) * 0.8 : 0;
    B.box(r() < 0.75 ? 'fence' : 'wood', fr, x, 0.85, z, len / n - 0.05, 1.7, 0.05, tilt, 0, 0);
    B.box('rebar', fr, x - len / n / 2, 0.95, z, 0.06, 1.9, 0.06);
  }
}
/* згоріле авто */
/* ---------- готові моделі (js/props.js) ---------- */
let CW = null;
function propAt(name, x, z, ry, opt){
  const PR = window.Props; if (!CW || !PR || !PR.has(name)) return null;
  const g = PR.make(name), o = opt || {}, s = o.s || 1;
  const y = (o.y != null ? o.y : CW.height(x, z)) - (o.sink || 0.05);
  g.position.set(x, y, z); g.rotation.set(o.rx || 0, ry, o.rz || 0); g.scale.set(o.sx || s, o.sy || s, o.sz || s);
  /* авто й уламки — по рельєфу (без «висіння» над схилом і провалів у землю) */
  if (/^(vaz|dana|car_)/.test(name) && o.y == null) {
    const b = PR.size(name), hx = Math.max(0.8, (b.max.x - b.min.x) / 2 * 0.85), hz = Math.max(0.6, (b.max.z - b.min.z) / 2 * 0.85), c = Math.cos(ry), sn = Math.sin(ry);
    const H = (lx, lz) => CW.height(x + lx * c + lz * sn, z - lx * sn + lz * c), px = H(hx, 0), mx = H(-hx, 0), pz = H(0, hz), mz = H(0, -hz);
    g.rotation.order = 'YXZ'; g.rotation.set(Math.atan((mz - pz) / (2 * hz)), ry, Math.atan((px - mx) / (2 * hx)));
    g.position.y = Math.max(CW.height(x, z), (px + mx + pz + mz) / 4) - (o.sink || 0.05);
  }
  if (o.burnt) g.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.multiplyScalar(0.28); m.material.roughness = 1; } });
  CW.group.add(g);
  if (o.box !== false) {
    const b = PR.size(name), c = Math.abs(Math.cos(ry)), sn = Math.abs(Math.sin(ry)), hx = (b.max.x - b.min.x) / 2 * (o.sx || s), hz = (b.max.z - b.min.z) / 2 * (o.sz || s);
    const ex = hx * c + hz * sn, ez = hx * sn + hz * c;
    CW.boxes.push({ x0: x - ex, x1: x + ex, z0: z - ez, z1: z + ez, y1: y + b.max.y * (o.sy || s) });
  }
  return g;
}
const CIVIL = ['vaz', 'dana', 'car_sedan', 'car_pickup', 'vaz', 'dana'];
function car(B, r, fr, x, z, ry){
  if (CW && window.Props && window.Props.has('car_wreck') && r() < 0.75) { propAt('car_wreck', x, z, ry, { burnt: r() < 0.7, sink: 0.12 }); return; }
  B.box('burnt', fr, x, 0.55, z, 4.2, 0.7, 1.75, 0, ry, 0); B.box('burnt', fr, x - 0.2 * Math.cos(ry), 1.15, z + 0.2 * Math.sin(ry), 2.2, 0.55, 1.6, 0, ry, 0);
  for (const [dx, dz] of [[1.3, 0.8], [1.3, -0.8], [-1.3, 0.8], [-1.3, -0.8]]) { const c = Math.cos(ry), s = Math.sin(ry); B.box('rebar', fr, x + dx * c + dz * s, 0.25, z - dx * s + dz * c, 0.5, 0.5, 0.2, 0, ry, 0); }
}

/* ---------- план міста: вулиці (потрібні світу ще до побудови рельєфу) ---------- */
function plan(spec, seed){
  if (spec._plan) return spec._plan;
  const r = rng((seed || 1) * 131 + (spec.x | 0) * 7 + (spec.z | 0)), streets = [], craters = [];
  const kind = spec.kind || 'city', w = spec.w || 260, h = spec.h || 220;
  if (kind === 'city') {
    const bs = spec.block || 72;
    const nx = Math.max(2, Math.round(w / bs)), nz = Math.max(2, Math.round(h / bs));
    for (let i = 0; i <= nx; i++) { const x = spec.x - w / 2 + i * w / nx; streets.push([[x, spec.z - h / 2 - 50], [x, spec.z + h / 2 + 50]]); }
    for (let j = 0; j <= nz; j++) { const z = spec.z - h / 2 + j * h / nz; streets.push([[spec.x - w / 2 - 50, z], [spec.x + w / 2 + 50, z]]); }
    for (let i = 0; i < Math.round(w * h / 2200 * (spec.ruin || 0.6)); i++) craters.push({ x: spec.x + (r() - 0.5) * w, z: spec.z + (r() - 0.5) * h, rad: 2 + r() * 3.5 });
    spec._plan = { kind, streets, craters, nx, nz, w, h };
  } else {
    const mid = [];
    for (let i = 0; i <= 6; i++) mid.push([spec.x - w / 2 - 40 + i * (w + 80) / 6, spec.z + Math.sin(i * 1.3 + (seed || 1)) * 14]);
    streets.push(mid);
    if (h > 120) { const xc = spec.x + (r() - 0.5) * w * 0.4; streets.push([[xc, spec.z - h / 2 - 30], [xc + 10, spec.z], [xc - 6, spec.z + h / 2 + 30]]); }
    for (let i = 0; i < Math.round(w * h / 3000 * (spec.ruin || 0.5)); i++) craters.push({ x: spec.x + (r() - 0.5) * w, z: spec.z + (r() - 0.5) * h, rad: 2 + r() * 3 });
    spec._plan = { kind, streets, craters, w, h };
  }
  return spec._plan;
}

/* ---------- побудова міста в світі ---------- */
function build(world, spec, env){
  const P = plan(spec, world.seed), M = mats(env), B = new Builder(M), r = rng(world.seed * 977 + (spec.x | 0) + 3 * (spec.z | 0));
  CW = world;
  const boxes = world.boxes, targets = world.m.targets || [], ruin = spec.ruin != null ? spec.ruin : 0.6;
  const blocked = (fr, lx0, lx1, lz0, lz1, pad) => {
    const b = aabb(fr, lx0 - pad, lx1 + pad, lz0 - pad, lz1 + pad, 0);
    if (targets.some(t => t.x > b.x0 - 6 && t.x < b.x1 + 6 && t.z > b.z0 - 6 && t.z < b.z1 + 6)) return true;
    if (Math.hypot((b.x0 + b.x1) / 2 - world.m.start.x, (b.z0 + b.z1) / 2 - world.m.start.z) < 40) return true;
    if (boxes.some(o => b.x0 < o.x1 && b.x1 > o.x0 && b.z0 < o.z1 && b.z1 > o.z0)) return true;
    for (const s of P.streets) for (let i = 0; i < s.length - 1; i++) {
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, hw = (b.x1 - b.x0) / 2, hd = (b.z1 - b.z0) / 2;
      const d = segDistLocal(cx, cz, s[i][0], s[i][1], s[i + 1][0], s[i + 1][1]); if (d < Math.min(hw, hd) + 6) return true;
    }
    return false;
  };
  const Hh = (x, z) => world.height(x, z);
  if (P.kind === 'city') {
    const cw = P.w / P.nx, ch = P.h / P.nz;
    for (let i = 0; i < P.nx; i++) for (let j = 0; j < P.nz; j++) {
      const bx = spec.x - P.w / 2 + (i + 0.5) * cw, bz = spec.z - P.h / 2 + (j + 0.5) * ch, inner = Math.min(cw, ch) - 16;
      const lay = r();
      const items = lay < 0.45 ? [[0, -inner / 2 + 7, 0, true], [0, inner / 2 - 7, 0, true]] : lay < 0.8 ? [[0, -inner / 2 + 7, 0, true], [-inner / 2 + 7, 6, Math.PI / 2, false]] : [[0, 0, 0, true]];
      for (const [ox, oz, ry, along] of items) {
        const nine = r() < 0.3, style = !nine && r() < 0.3 ? 'brick' : 'panel', floors = nine ? 9 : style === 'brick' ? 3 + Math.floor(r() * 2) : 5;
        const bays = Math.max(6, Math.floor((along ? inner - 4 : inner * 0.55) / 3.2)), D = style === 'brick' ? 13 : 12, L = bays * 3.2;
        const x = bx + ox, z = bz + oz, y = Math.min(Hh(x - L / 2, z), Hh(x + L / 2, z), Hh(x, z)) - 0.3;
        const fr = frameOf(x, y, z, ry);
        if (blocked(fr, -L / 2, L / 2, -D / 2, D / 2, 2)) continue;
        const dmg = ruin * (0.6 + r() * 0.7);
        /* ціла «хрущовка» — готова модель */
        if (floors === 5 && dmg < 0.45 && window.Props && window.Props.has('khrush') && r() < 0.6) { const k = L / 33.5; propAt('khrush', x, z, ry, { sx: k, sy: Math.max(0.85, Math.min(1.1, k)), sz: Math.min(k, D / 14), y: y + 0.3 }); continue; }
        block(B, r, fr, bays, floors, D, dmg, style, boxes);
      }
      /* у дворах: згорілі авто, гаражі, дитячий майданчик — частково */
      for (let k = 0; k < 2; k++) if (r() < 0.6) { const x = bx + (r() - 0.5) * inner * 0.6, z = bz + (r() - 0.5) * inner * 0.4; if (!targets.some(t => Math.hypot(t.x - x, t.z - z) < 8)) { const fr = frameOf(0, Hh(x, z), 0, 0); car(B, r, fr, x, z, r() * 6); } }
    }
    /* згорілі авто й бетонні блоки на вулицях */
    for (const s of P.streets) {
      const [a, b] = s, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      for (let d = 20; d < L - 20; d += 28) {
        const q = r(); if (q > 0.35) continue;
        const side = r() < 0.5 ? 1 : -1, x = a[0] + ux * d - uz * side * 5.5, z = a[1] + uz * d + ux * side * 5.5;
        if (targets.some(t => Math.hypot(t.x - x, t.z - z) < 9)) continue;
        const fr = frameOf(0, Hh(x, z) - 0.05, 0, 0);
        if (q < 0.25) car(B, r, fr, x, z, Math.atan2(-uz, ux) + (r() - 0.5) * 0.6); else B.box('concrete', fr, x, 0.5, z, 1.8, 1.0, 0.8, 0, r() * 3, 0);
      }
    }
  } else {
    /* село: хати з обох боків вулиці, паркани */
    const main = P.streets[0];
    for (let k = 0; k < main.length - 1; k++) {
      const [a, b] = [main[k], main[k + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ang = Math.atan2(-uz, ux);
      for (let d = 8; d < L - 6; d += 18 + r() * 6) for (const side of [-1, 1]) {
        if (r() < 0.08) continue;
        const off = 16 + r() * 3, x = a[0] + ux * d - uz * side * off, z = a[1] + uz * d + ux * side * off;
        if (Math.abs(x - spec.x) > P.w / 2 + 20) continue;
        const W = 7 + r() * 3, Lh = 8 + r() * 3, y = Hh(x, z) - 0.25;
        const fr = frameOf(x, y, z, ang + (side < 0 ? Math.PI : 0));
        if (blocked(fr, -W / 2 - 4, W / 2, -Lh / 2, Lh / 2, 1)) continue;
        const hd = ruin * (0.5 + r());
        house(B, r, fr, W, Lh, hd, boxes, r() < 0.3 ? 'brick' : 'plaster');
        /* машина біля двору (ціла — у вцілілих, згоріла — біля зруйнованих) */
        if (r() < 0.22) { const cx = a[0] + ux * (d + 6) - uz * side * 7.5, cz = a[1] + uz * (d + 6) + ux * side * 7.5; if (!targets.some(t => Math.hypot(t.x - cx, t.z - cz) < 8)) { if (hd < 0.5) propAt(CIVIL[(r() * CIVIL.length) | 0], cx, cz, ang + (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.3); else propAt('car_wreck', cx, cz, ang + r() * 6, { burnt: true, sink: 0.12 }); } }
        const fr2 = frameOf(a[0] + ux * d - uz * side * 9.5, Hh(a[0] + ux * d - uz * side * 9.5, a[1] + uz * d + ux * side * 9.5) - 0.1, a[1] + uz * d + ux * side * 9.5, ang);
        fence(B, r, fr2, 18, 0);
      }
    }
    for (let i = 0; i < 3; i++) if (r() < 0.7) { const x = spec.x + (r() - 0.5) * P.w * 0.8, z = spec.z + (r() - 0.5) * 10; if (!targets.some(t => Math.hypot(t.x - x, t.z - z) < 9)) car(B, r, frameOf(0, Hh(x, z), 0, 0), x, z, r() * 6); }
    /* центр села: церква й магазин */
    const spot = (dx, dz, R) => { const x = spec.x + dx, z = spec.z + dz; const fr = frameOf(x, Hh(x, z), z, 0); return blocked(fr, -R, R, -R, R, 2) ? null : [x, z]; };
    if (P.w >= 140) for (let t = 0; t < 6; t++) { const p = spot((r() - 0.5) * P.w * 0.5, (r() < 0.5 ? -1 : 1) * (32 + r() * 8), 9); if (p) { propAt('church', p[0], p[1], r() * 6, { s: 0.9 }); break; } }
    if (r() < 0.6) for (let t = 0; t < 6; t++) { const p = spot((r() - 0.5) * P.w * 0.5, (r() < 0.5 ? -1 : 1) * (30 + r() * 10), 7); if (p) { propAt('panel', p[0], p[1], r() < 0.5 ? 0 : Math.PI / 2, { s: 0.9 }); break; } }
    /* скирти й рулони сіна за городами */
    for (let t = 0; t < 4; t++) if (r() < 0.6) { const x = spec.x + (r() - 0.5) * P.w, z = spec.z + (r() < 0.5 ? -1 : 1) * (48 + r() * 30); if (!targets.some(q => Math.hypot(q.x - x, q.z - z) < 10) && !boxes.some(o => x > o.x0 - 3 && x < o.x1 + 3 && z > o.z0 - 3 && z < o.z1 + 3)) propAt('hay', x, z, r() * 6, { box: true }); }
  }
  /* асфальт вулиць (лише в місті) */
  if (P.kind === 'city') for (const s of P.streets) {
    const [a, b] = s, L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 6), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, hw = 5;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; for (const s2 of [-1, 1]) { const px = x - uz * s2 * hw, pz = z + ux * s2 * hw; pos.push(px, world.height(px, pz) + 0.08, pz); uv.push((s2 + 1) / 2, t * L / 10); } if (i) { const q = (i - 1) * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    B.geo('asphalt', { m: new THREE.Matrix4() }, g);
  }
  const group = new THREE.Group(); B.finish(group); world.group.add(group);
  return group;
}
function segDistLocal(px, pz, ax, az, bx, bz){ const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)) : 0, x = ax + dx * t - px, z = az + dz * t - pz; return Math.sqrt(x * x + z * z); }

/* окрема хата для старих «villages» (та сама площа й колізія) */
function villageHouse(world, env, x, y, z, w, l, rotY, ruined){
  if (!world._vb) world._vb = new Builder(mats(env));
  CW = world;
  const r = rng((x * 31 + z * 17) | 0), fr = frameOf(x, y, z, rotY);
  house(world._vb, r, fr, w, l, ruined ? 0.7 + r() * 0.3 : r() < 0.3 ? 0.3 : 0.05, world.boxes, r() < 0.3 ? 'brick' : 'plaster');
}
function flushVillages(world){ if (world._vb) { const g = new THREE.Group(); world._vb.finish(g); world.group.add(g); world._vb = null; } }

window.City = { plan, build, villageHouse, flushVillages, textures };
})();
