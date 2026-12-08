/* РІНО: Операція — режим «Рубіж» (оборона позицій). */
(function(){
'use strict';
const THREE = window.THREE, K = window.RinoKit, V3 = THREE.Vector3;
const { World, Fx, makeVehicle, ENVS, TEX, texInit, imgTex, box, cyl, clamp, lerp, col } = K;
const $ = id => document.getElementById(id);
const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function segDist(px, pz, ax, az, bx, bz){ const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz; const t = l ? clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1) : 0; return Math.hypot(ax + dx * t - px, az + dz * t - pz); }

/* ---------- наші споруди ---------- */
const TOWERS = {
  mg:     { name: 'Кулемет', icon: '🔫', cost: 60,  range: 34, rate: 6,    dmg: 8,   pierce: 0.1,  ground: 1, air: 0.4, desc: 'Швидкий вогонь по піхоті' },
  mortar: { name: 'Міномет', icon: '💥', cost: 110, range: 60, rate: 0.5,  dmg: 55,  pierce: 0.45, splash: 10, ground: 1, air: 0, desc: 'Б\'є по групах, не по дронах' },
  atgm:   { name: 'ПТРК «Стугна»', icon: '🚀', cost: 170, range: 64, rate: 0.42, dmg: 240, pierce: 1, ground: 1, air: 0, desc: 'Пробиває броню танків' },
  aa:     { name: 'ППО «Гепард»', icon: '🎯', cost: 160, range: 62, rate: 7,    dmg: 15,  pierce: 0.6, ground: 0, air: 1, desc: 'Збиває дрони в небі' },
  reb:    { name: 'РЕБ', icon: '📡', cost: 140, range: 34, aura: 1, slow: 0.35, airDps: 28, desc: 'Сповільнює ворогів, глушить дрони' },
  fpv:    { name: 'FPV-точка', icon: '🛩', cost: 230, range: 100, rate: 0.32, dmg: 300, pierce: 0.9, splash: 5, ground: 1, air: 1, desc: 'Далекі удари дронами по будь-кому' }
};
const lvlMul = l => ({ dmg: Math.pow(1.55, l - 1), range: 1 + (l - 1) * 0.12, rate: 1 + (l - 1) * 0.18, slow: 1 + (l - 1) * 0.25 });
const upCost = (T, l) => Math.round(T.cost * (0.75 + 0.35 * l));

/* ---------- вороги ---------- */
const ENEMIES = {
  pig:   { name: 'Свин', hp: 45,  speed: 6.5, armor: 0,    reward: 5,   sprite: 'img/orc1.webp', size: 4.4 },
  orc:   { name: 'Орк', hp: 85,  speed: 5.5, armor: 0.1,  reward: 8,   sprite: 'img/orc2.webp', size: 4.8 },
  fast:  { name: 'Шустрий', hp: 38, speed: 10, armor: 0,  reward: 6,   sprite: 'img/pig-mad.webp', size: 4.2 },
  truck: { name: 'Вантажівка', hp: 190, speed: 7, armor: 0.2, reward: 14, mesh: 'truck' },
  bmp:   { name: 'БМП', hp: 340, speed: 5.2, armor: 0.45, reward: 22, mesh: 'bmp' },
  tank:  { name: 'Танк', hp: 760, speed: 3.6, armor: 0.65, reward: 45, mesh: 'tank', dmg: 2 },
  drone: { name: 'Шахед', hp: 60,  speed: 12, armor: 0, reward: 12, mesh: 'shahed', air: 1, scale: 0.85 },
  boss:  { name: 'Бос', hp: 3200, speed: 2.6, armor: 0.45, reward: 250, sprite: 'img/boss-0.webp', size: 12, dmg: 5 },
  boss2: { name: 'Головний бос', hp: 4800, speed: 2.4, armor: 0.5, reward: 350, sprite: 'img/boss-2.webp', size: 13, dmg: 6 }
};

/* ---------- модель споруди ---------- */
function makeTower(type){
  const g = new THREE.Group(), head = new THREE.Group(); g.add(head);
  const bags = () => { const tg = new THREE.TorusGeometry(2.5, 0.8, 8, 20), uv = tg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i)); const r = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: window.Look.tex.bags, roughness: 1 })); r.castShadow = r.receiveShadow = true; r.rotation.x = Math.PI / 2; r.position.y = 0.5; r.scale.z = 0.8; g.add(r); };
  const OL = 0x4f5d37, DK = 0x2a2d25;
  if (type === 'mg') { bags(); head.position.y = 1.3; const gun = box(2.6, 0.3, 0.3, DK, 0.8, 0, 0); head.add(gun, box(0.8, 0.5, 0.6, OL, -0.3, 0, 0)); const st = cyl(0.12, 0.12, 1.2, DK, 5); st.position.y = 0.6; g.add(st); }
  if (type === 'mortar') { bags(); head.position.y = 0.8; const t = cyl(0.3, 0.36, 2.6, DK, 8); t.rotation.z = -0.8; t.position.set(0.5, 0.6, 0); head.add(t, box(1.2, 0.2, 1.2, DK, 0, 0, 0)); }
  if (type === 'atgm') { bags(); head.position.y = 1.6; for (let i = 0; i < 3; i++) { const l = cyl(0.06, 0.06, 1.8, DK, 4); l.position.set(Math.cos(i * 2.1) * 0.5, 0.8, Math.sin(i * 2.1) * 0.5); l.rotation.z = Math.cos(i * 2.1) * 0.3; l.rotation.x = -Math.sin(i * 2.1) * 0.3; g.add(l); } const tube = cyl(0.22, 0.22, 2.2, OL, 8); tube.rotation.z = Math.PI / 2; head.add(tube, box(0.5, 0.5, 0.5, DK, -0.4, -0.3, 0.3)); }
  if (type === 'aa') { g.add(box(6, 1.4, 3, OL, 0, 1.1, 0), box(6, 0.8, 0.7, DK, 0, 0.4, 1.2), box(6, 0.8, 0.7, DK, 0, 0.4, -1.2)); head.position.y = 2.4; head.add(box(2.6, 1.3, 2.4, 0x5d6b42, 0, 0, 0)); for (const z of [-1.4, 1.4]) { const b = cyl(0.09, 0.09, 3.6, DK, 5); b.rotation.z = Math.PI / 2 - 0.25; b.position.set(1.6, 0.6, z); head.add(b); } const rad = box(0.1, 1, 1.4, DK, -1, 1, 0); head.add(rad); }
  if (type === 'reb') { const m = cyl(0.25, 0.35, 10, 0x707780, 6); m.position.y = 5; g.add(m, box(2.4, 1.6, 2, OL, 1.8, 0.8, 0)); head.position.y = 8.5; for (let i = 0; i < 3; i++) { const b = box(3.4 - i * 0.8, 0.14, 0.14, 0x8a9099, 0, i * 1.2, 0); b.rotation.y = i * 1.1; head.add(b); } }
  if (type === 'fpv') { const tent = new THREE.Mesh(new THREE.ConeGeometry(3, 2.6, 4), new THREE.MeshStandardMaterial({ color: 0x9aa880, map: window.Look.tex.camo, roughness: 1 })); tent.castShadow = true; tent.position.y = 1.3; tent.rotation.y = Math.PI / 4; g.add(tent); const a = cyl(0.06, 0.08, 6, 0x777777, 4); a.position.set(2.4, 3, 1.5); g.add(a); head.position.set(-2.6, 0.9, 0); head.add(box(1.4, 0.15, 1.4, DK, 0, 0, 0)); }
  const lvl = new THREE.Group(); lvl.position.y = type === 'reb' ? 11 : 4; g.add(lvl);
  return { g, head, lvl };
}

class Defense {
  constructor(canvas, ui, sfx){
    this.canvas = canvas; this.ui = ui; this.sfx = sfx;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 1, 3000);
    this.ray = new THREE.Raycaster();
    this.running = false; this.paused = false; this.speed = 1;
    this.loop = this.loop.bind(this);
    addEventListener('resize', () => this.resize());
    this.bindInput(); this.bindUI();
    window.__def = this;
  }
  resize(){
    if (!this.running) return;
    const pr = Math.min(devicePixelRatio || 1, this.quality === 'high' ? 1.75 : 1.25);
    this.renderer.setPixelRatio(pr); this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
  }

  /* ---------- старт ---------- */
  start(m, settings){
    this.stop(true);
    this.m = m; this.quality = settings.quality;
    const diff = settings.diff != null ? settings.diff : 1;
    this.k = [{ hp: 0.72, money: 1.3, lives: 25, prep: 1.3 }, { hp: 1, money: 1, lives: 20, prep: 1 }, { hp: 1.35, money: 0.9, lives: 15, prep: 0.8 }][diff];
    const E = this.env = ENVS[m.env], sc = this.scene;
    sc.fog = new THREE.Fog(E.fog, 500, 1300);
    this.hemi = new THREE.HemisphereLight(E.night ? 0x9fb8e6 : E.hemi[0], E.hemi[1], E.night ? 3.4 : E.hemi[2] * 1.05); sc.add(this.hemi);
    const sun = new THREE.DirectionalLight(E.sun[0], E.night ? 1.6 : E.sun[1]); sc.add(sun); sc.add(sun.target); this.sun = sun;
    window.Look.setupRenderer(this.renderer, settings.quality);
    sc.background = col(E.night ? 0x0c1424 : E.hor);
    texInit();

    /* дороги й точки під будівництво */
    this.routes = m.paths.map(P => { const segs = []; let total = 0; for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); segs.push({ a: P[i], b: P[i + 1], l, s: total }); total += l; } return { segs, total }; });
    const segs = []; m.paths.forEach(P => { for (let i = 0; i < P.length - 1; i++) segs.push([P[i], P[i + 1]]); });
    const dPath = (x, z) => Math.min(...segs.map(s => segDist(x, z, s[0][0], s[0][1], s[1][0], s[1][1])));
    const base = m.paths[0][m.paths[0].length - 1];
    this.base = { x: base[0], z: base[1] };
    const pads = [];
    m.paths.forEach(P => {
      for (let i = 0; i < P.length - 1; i++) {
        const [ax, az] = P[i], [bx, bz] = P[i + 1], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
        for (let d = 12; d < l - 6; d += 26) {
          const x0 = ax + (bx - ax) * d / l, z0 = az + (bz - az) * d / l;
          for (const side of [-1, 1]) {
            const x = x0 + nx * side * 15, z = z0 + nz * side * 15;
            if (dPath(x, z) < 11.5 || Math.abs(x) > 232 || Math.abs(z) > 200) continue;
            if (pads.some(p => Math.hypot(p.x - x, p.z - z) < 19)) continue;
            if (Math.hypot(x - this.base.x, z - this.base.z) < 20) continue;
            if (Math.hypot(x - P[0][0], z - P[0][1]) < 30) continue;
            pads.push({ x, z });
          }
        }
      }
    });
    this.world = new World(sc, { seed: m.seed, noFields: true, roadW: 8, roads: m.paths, targets: pads.concat([this.base]), villages: m.villages, start: { x: this.base.x, z: this.base.z }, lines: [] }, E);
    this.fx = new Fx(sc);
    const W = this.world;
    const padMat = new THREE.MeshLambertMaterial({ color: 0xc9b28a, map: window.Look.tex.bags }), ringMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85, fog: false });
    this.pads = pads.map(p => {
      const y = W.height(p.x, p.z);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6, 0.6, 20), padMat); mesh.receiveShadow = true; mesh.position.set(p.x, y + 0.2, p.z); sc.add(mesh);
      const ring = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.5, 32), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, y + 0.55, p.z); sc.add(ring);
      const plus = new THREE.Group(); plus.add(box(4.4, 0.15, 1, 0xffd166, 0, 0, 0), box(1, 0.15, 4.4, 0xffd166, 0, 0, 0)); plus.position.set(p.x, y + 0.6, p.z); sc.add(plus);
      plus.children.forEach(c => { c.material = ringMat; });
      const pad = { x: p.x, z: p.z, y, mesh, ring, plus, tower: null }; mesh.userData.pad = pad; return pad;
    });
    /* наш бліндаж і прапор */
    const by = W.height(this.base.x, this.base.z), bg = new THREE.Group(); bg.position.set(this.base.x, by, this.base.z);
    bg.add(box(10, 2.4, 8, 0x6b5f45, 0, 1.2, 0), box(10.6, 0.6, 8.6, 0x4f5d37, 0, 2.7, 0));
    const pole = cyl(0.12, 0.12, 9, 0xdddddd, 5); pole.position.set(3.5, 7.2, 2.5); bg.add(pole);
    const fb = box(3.2, 1, 0.05, 0x0057b7, 5.2, 11.2, 2.5), fy = box(3.2, 1, 0.05, 0xffd700, 5.2, 10.2, 2.5); bg.add(fb, fy); this.flag = [fb, fy];
    sc.add(bg); this.baseG = bg;
    /* стрілки старту доріг */
    m.paths.forEach(P => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: imgTex('img/pig-smug.webp'), transparent: true })); s.scale.setScalar(7); s.position.set(P[0][0], W.height(P[0][0], P[0][1]) + 6, P[0][1]); sc.add(s); });

    /* стан гри */
    this.money = Math.round(m.money * this.k.money); this.livesMax = this.k.lives; this.lives = this.livesMax;
    this.waveIdx = 0; this.state = 'prep'; this.prepT = 30 * this.k.prep; this.queue = []; this.waveT = 0;
    this.enemies = []; this.towers = []; this.shots = []; this.tracers = []; this.kills = 0; this.t = 0; this.over = false; this.speed = 1;
    this.sel = null; this.rangeRing = null; this.diff = diff;
    /* камера */
    const xs = m.paths.flat().map(p => p[0]), zs = m.paths.flat().map(p => p[1]);
    this.bounds = { x0: Math.min(...xs) - 20, x1: Math.max(...xs) + 20, z0: Math.min(...zs) - 20, z1: Math.max(...zs) + 20 };
    this.cam = { x: (this.bounds.x0 + this.bounds.x1) / 2, z: (this.bounds.z0 + this.bounds.z1) / 2 + 20, dist: innerWidth < 700 ? 280 : 215, yaw: 0, pitch: 1.0 };
    this.updateCam();
    /* сонце й тіні на всю карту */
    const cx = (this.bounds.x0 + this.bounds.x1) / 2, cz = (this.bounds.z0 + this.bounds.z1) / 2, ch = W.height(cx, cz);
    sun.target.position.set(cx, ch, cz); sun.position.set(cx, ch, cz).add(new V3(...E.sunDir).normalize().multiplyScalar(450));
    if (settings.quality === 'high') window.Look.sunShadow(sun, 270, innerWidth > 900 ? 4096 : 2048);
    this.snow = E.snow ? new window.Look.Snow(sc, settings.quality === 'high' ? 4000 : 2000, 420, 1.6) : null;

    $('dhud').hidden = false; $('pauseBtn').hidden = false; this.canvas.hidden = false;
    this.closePanel(); this.hud(); this.msg('Ставте оборону! Натисніть на жовте коло «+»', 3);
    $('dSpeed').textContent = 'x1';
    this.running = true; this.paused = false; this.last = performance.now();
    this.resize(); this.updateCam();
    this.sfx.unlock();
    requestAnimationFrame(this.loop);
  }
  stop(silent){
    this.running = false;
    if (!this.world) return;
    this.world.dispose(); this.fx.dispose(); this.world = null;
    this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    while (this.scene.children.length) this.scene.remove(this.scene.children[0]);
    $('dhud').hidden = true; this.canvas.hidden = true;
  }
  pause(v){ this.paused = v; if (!v) this.last = performance.now(); }

  /* ---------- камера і керування ---------- */
  updateCam(){
    const c = this.cam, b = this.bounds;
    c.x = clamp(c.x, b.x0, b.x1); c.z = clamp(c.z, b.z0, b.z1); c.dist = clamp(c.dist, 70, 400);
    const h = this.world ? this.world.height(c.x, c.z) : 0;
    this.camera.position.set(c.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, h + Math.sin(c.pitch) * c.dist, c.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
    this.camera.lookAt(c.x, h, c.z);
  }
  bindInput(){
    const cv = this.canvas, P = new Map();
    let pinch = 0, moved = 0, downT = 0;
    cv.addEventListener('pointerdown', e => { P.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; downT = performance.now(); try { cv.setPointerCapture(e.pointerId); } catch (er) {} if (P.size === 2) { const [a, b] = [...P.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
    cv.addEventListener('pointermove', e => {
      const p = P.get(e.pointerId); if (!p || !this.running) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (P.size === 1) { const s = this.cam.dist / innerHeight * 1.25; this.cam.x -= dx * s; this.cam.z -= dy * s / Math.sin(this.cam.pitch); this.updateCam(); }
      else if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) { this.cam.dist *= pinch / d; this.updateCam(); } pinch = d; }
    });
    const up = e => {
      if (!P.has(e.pointerId)) return;
      const wasSingle = P.size === 1; P.delete(e.pointerId); pinch = 0;
      if (wasSingle && moved < 10 && performance.now() - downT < 500 && this.running) this.pick(e.clientX, e.clientY);
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => P.delete(e.pointerId));
    cv.addEventListener('wheel', e => { e.preventDefault(); this.cam.dist *= e.deltaY > 0 ? 1.12 : 0.89; this.updateCam(); }, { passive: false });
    addEventListener('keydown', e => {
      if (!this.running || this.paused) return;
      const s = this.cam.dist * 0.05;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { this.cam.x -= s; this.updateCam(); }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') { this.cam.x += s; this.updateCam(); }
      if (e.code === 'ArrowUp' || e.code === 'KeyW') { this.cam.z -= s; this.updateCam(); }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') { this.cam.z += s; this.updateCam(); }
      if (e.code === 'Space') { e.preventDefault(); this.callWave(); }
      if (e.code === 'Escape' || e.code === 'KeyP') this.ui.pause();
    });
  }
  pick(x, y){
    this.ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1), this.camera);
    const objs = this.pads.map(p => p.mesh).concat(this.towers.map(t => t.g));
    const hit = this.ray.intersectObjects(objs, true)[0];
    if (!hit) return this.closePanel();
    let o = hit.object; while (o && !o.userData.pad && !o.userData.tower) o = o.parent;
    if (!o) return this.closePanel();
    if (o.userData.tower) return this.openTower(o.userData.tower);
    const pad = o.userData.pad;
    if (pad.tower) this.openTower(pad.tower); else this.openBuild(pad);
    this.sfx.beep(660, 0.05, 'sine', 0.08);
  }

  /* ---------- панелі ---------- */
  bindUI(){
    $('dNext').onclick = () => this.callWave();
    $('dSpeed').onclick = () => { this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 3 : 1; $('dSpeed').textContent = 'x' + this.speed; };
  }
  closePanel(){ $('dpanel').hidden = true; this.sel = null; this.showRange(null); }
  showRange(t){
    if (this.rangeRing) { this.scene.remove(this.rangeRing); this.rangeRing.geometry.dispose(); this.rangeRing = null; }
    if (!t) return;
    const r = t.range();
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(r - 0.8, r, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthTest: false, fog: false }));
    this.rangeRing.rotation.x = -Math.PI / 2; this.rangeRing.position.set(t.pad.x, t.pad.y + 1, t.pad.z); this.rangeRing.renderOrder = 5; this.scene.add(this.rangeRing);
  }
  openBuild(pad){
    this.sel = pad; this.showRange(null);
    const P = $('dpanel'); P.hidden = false; P.textContent = '';
    const head = el('div', 'dph'); head.append(el('b', '', 'Побудувати'), el('span', 'grow'));
    const x = el('button', 'dx', '✕'); x.onclick = () => this.closePanel(); head.appendChild(x); P.appendChild(head);
    const grid = el('div', 'dgrid');
    Object.keys(TOWERS).forEach(k => {
      const T = TOWERS[k], open = this.m.towers.includes(k);
      const b = el('button', 'dtw' + (open ? '' : ' lock') + (open && this.money < T.cost ? ' poor' : ''));
      b.append(el('span', 'ic', open ? T.icon : '🔒'), el('b', '', T.name), el('span', 'c', open ? '💰 ' + T.cost : 'ще не доступно'), el('small', '', T.desc));
      b.onclick = () => {
        if (!open) return this.msg('Цю зброю відкриють у наступних місіях', 1.5);
        if (this.money < T.cost) { this.sfx.warn(); return this.msg('Не вистачає гривень', 1.2); }
        this.build(pad, k);
      };
      grid.appendChild(b);
    });
    P.appendChild(grid);
  }
  openTower(t){
    this.sel = t; this.showRange(t);
    const T = t.T, P = $('dpanel'); P.hidden = false; P.textContent = '';
    const head = el('div', 'dph'); head.append(el('b', '', T.icon + ' ' + T.name + '  ' + '★'.repeat(t.level)), el('span', 'grow'));
    const x = el('button', 'dx', '✕'); x.onclick = () => this.closePanel(); head.appendChild(x); P.appendChild(head);
    const L = lvlMul(t.level), st = el('div', 'dstats');
    if (T.aura) st.append(el('span', '', 'Сповільнення ' + Math.round(T.slow * L.slow * 100) + '%'), el('span', '', 'По дронах ' + Math.round(T.airDps * L.dmg) + '/с'));
    else st.append(el('span', '', 'Шкода ' + Math.round(T.dmg * L.dmg)), el('span', '', 'Темп ' + (T.rate * L.rate).toFixed(1) + '/с'));
    st.append(el('span', '', 'Дальність ' + Math.round(t.range()) + 'м'), el('span', '', 'Знищено ' + t.kills));
    P.appendChild(st);
    const row = el('div', 'drow');
    if (t.level < 3) {
      const c = upCost(T, t.level), u = el('button', 'btn primary small' + (this.money < c ? ' poor' : ''), '⬆ Покращити · 💰 ' + c);
      u.onclick = () => { if (this.money < c) { this.sfx.warn(); return this.msg('Не вистачає гривень', 1.2); } this.money -= c; t.spent += c; t.level++; this.paintLevel(t); this.sfx.ring(); this.hud(); this.openTower(t); };
      row.appendChild(u);
    } else row.appendChild(el('span', 'muted', 'Максимальний рівень'));
    const refund = Math.round(t.spent * 0.7), sell = el('button', 'btn small', '💰 Продати +' + refund);
    sell.onclick = () => { this.money += refund; this.scene.remove(t.g); this.towers = this.towers.filter(x => x !== t); t.pad.tower = null; t.pad.ring.visible = t.pad.plus.visible = true; this.hud(); this.closePanel(); };
    row.appendChild(sell); P.appendChild(row);
  }
  build(pad, type){
    const T = TOWERS[type]; this.money -= T.cost;
    const v = makeTower(type); v.g.position.set(pad.x, pad.y + 0.4, pad.z); v.g.scale.setScalar(1.6); this.scene.add(v.g);
    const t = { type, T, pad, g: v.g, head: v.head, lvlG: v.lvl, level: 1, cd: 0.3, spent: T.cost, kills: 0, range(){ return T.range * lvlMul(this.level).range; } };
    v.g.userData.tower = t; pad.tower = t; pad.ring.visible = pad.plus.visible = false;
    if (T.aura) { const a = new THREE.Mesh(new THREE.RingGeometry(1, 1.6, 48), new THREE.MeshBasicMaterial({ color: 0xc07cff, transparent: true, opacity: 0.5, fog: false, depthWrite: false })); a.rotation.x = -Math.PI / 2; a.position.y = 0.8; v.g.add(a); t.aura = a; }
    this.towers.push(t); this.paintLevel(t);
    this.fx.small(new V3(pad.x, pad.y, pad.z), 0.5); this.sfx.beep(440, 0.08, 'square', 0.12);
    this.hud(); this.openTower(t);
  }
  paintLevel(t){
    while (t.lvlG.children.length) t.lvlG.remove(t.lvlG.children[0]);
    for (let i = 0; i < t.level; i++) t.lvlG.add(box(0.9, 0.3, 0.3, t.level === 3 ? 0xffd166 : 0xdfe6ea, (i - (t.level - 1) / 2) * 1.2, 0, 0));
    t.head.scale.setScalar(1 + (t.level - 1) * 0.15);
  }
  msg(t, d){ const m = $('dmsg'); m.textContent = t; m.style.opacity = 1; clearTimeout(this.mt); this.mt = setTimeout(() => m.style.opacity = 0, (d || 2) * 1000); }
  hud(){
    $('dMoney').textContent = this.money; $('dLives').textContent = this.lives + '/' + this.livesMax;
    $('dWave').textContent = Math.min(this.waveIdx + (this.state === 'wave' ? 1 : 0), this.m.waves.length) + '/' + this.m.waves.length;
    $('dTime').textContent = fmt(this.t);
    const n = $('dNext');
    if (this.state === 'prep' && this.waveIdx < this.m.waves.length) { n.hidden = false; n.textContent = '▶ Хвиля ' + (this.waveIdx + 1) + ' · ' + Math.ceil(this.prepT) + 'с'; }
    else n.hidden = true;
    if (!$('dpanel').hidden && this.sel && !this.sel.T) this.refreshBuild();
  }
  refreshBuild(){ $('dpanel').querySelectorAll('.dtw').forEach((b, i) => { const k = Object.keys(TOWERS)[i]; b.classList.toggle('poor', this.m.towers.includes(k) && this.money < TOWERS[k].cost); }); }

  /* ---------- хвилі ---------- */
  callWave(){
    if (this.state !== 'prep' || this.over || this.waveIdx >= this.m.waves.length) return;
    const bonus = Math.ceil(this.prepT) * 2;
    if (bonus > 0 && this.waveIdx > 0) { this.money += bonus; this.msg('Раніше в бій! +' + bonus + ' ₴', 1.5); }
    this.startWave();
  }
  startWave(){
    const w = this.m.waves[this.waveIdx];
    this.queue = [];
    w.forEach((g, gi) => { for (let i = 0; i < g.n; i++) this.queue.push({ at: gi * 2.5 + i * g.gap, t: g.t, path: Math.min(g.path, this.routes.length - 1) }); });
    if (this.routes.length > 1) this.queue.forEach((q, i) => { if (!w.some(g => g.path)) q.path = i % this.routes.length; });
    this.queue.sort((a, b) => a.at - b.at);
    this.state = 'wave'; this.waveT = 0;
    this.msg('Хвиля ' + (this.waveIdx + 1) + (this.waveIdx === this.m.waves.length - 1 ? ' — ОСТАННЯ!' : ''), 2);
    this.sfx.warn(); this.hud();
  }
  spawn(q){
    const D = ENEMIES[q.t], route = this.routes[q.path];
    let obj, bar;
    if (D.sprite) {
      obj = new THREE.Sprite(new THREE.SpriteMaterial({ map: imgTex(D.sprite), transparent: true }));
      obj.center.set(0.5, 0); obj.scale.setScalar(D.size * 1.35);
    } else { obj = makeVehicle(D.mesh).g; obj.scale.setScalar((D.scale || 1) * 1.5); }
    this.scene.add(obj);
    const mk = (c, o) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, fog: false })); s.center.set(0, 0.5); s.renderOrder = 3; this.scene.add(s); s.visible = false; return s; };
    bar = { bg: mk(0x1a0000, 0.75), fg: mk(0x7fe05a, 1) };
    const hp = Math.round(D.hp * this.k.hp * (1 + this.waveIdx * 0.04));
    this.enemies.push({ q, D, route, obj, bar, hp, max: hp, dist: 0, pos: new V3(), alive: true, slow: 0, w: D.size ? D.size * 0.75 : 8, h: D.size ? D.size * 1.35 + 1 : D.air ? 4 : 7, ph: Math.random() * 6 });
  }
  hurt(e, dmg, pierce, tw){
    if (!e.alive) return;
    e.hp -= dmg * (1 - e.D.armor * (1 - (pierce || 0)));
    if (e.hp <= 0) this.die(e, tw);
  }
  die(e, tw){
    e.alive = false; this.kills++; if (tw) tw.kills++;
    this.money += e.D.reward; this.hud();
    e.bar.bg.visible = e.bar.fg.visible = false;
    if (e.D.sprite) { e.obj.material.map = imgTex(e.D.size > 8 ? 'img/pig-cry.webp' : 'img/pig-ko.webp'); e.fade = 0; if (e.D.size > 8) { this.fx.explosion(e.pos.clone(), true); this.sfx.boom(200); this.msg('БОСА ЗНИЩЕНО! +' + e.D.reward + ' ₴', 2); } }
    else if (e.D.air) { e.fall = new V3(0, 0, 0); }
    else { e.obj.traverse(o => { if (o.material && o.material.color) o.material.color.multiplyScalar(0.25); }); this.fx.small(e.pos.clone(), 1.2); this.fx.burn(e.pos.clone(), 3); e.fade = -2.5; this.sfx.boom(this.camera.position.distanceTo(e.pos)); }
  }
  leak(e){
    e.alive = false; this.scene.remove(e.obj); e.bar.bg.visible = e.bar.fg.visible = false; e.gone = true;
    this.lives = Math.max(0, this.lives - (e.D.dmg || 1)); this.hud();
    this.fx.small(new V3(this.base.x, this.world.height(this.base.x, this.base.z) + 2, this.base.z), 0.8);
    $('dflash').style.opacity = 0.6; setTimeout(() => $('dflash').style.opacity = 0, 180);
    this.sfx.warn();
    if (this.lives <= 0) this.finish(false, 'Ворог прорвав рубіж');
  }
  finish(win, reason){
    if (this.over) return; this.over = true;
    const r = this.lives / this.livesMax;
    const res = { mode: 'rubizh', win, reason, time: Math.round(this.t), lives: this.lives, livesMax: this.livesMax, waves: win ? this.m.waves.length : this.waveIdx, wavesTotal: this.m.waves.length, kills: this.kills, money: this.money };
    res.stars = win ? (r >= 0.9 ? 3 : r >= 0.5 ? 2 : 1) : 0;
    res.score = Math.round((win ? 2000 : 0) + this.kills * 10 + this.lives * 100 + this.money + res.waves * 150);
    this.msg(win ? 'РУБІЖ УТРИМАНО!' : 'РУБІЖ ВТРАЧЕНО', 3);
    if (win) { this.sfx.ring(); for (let i = 0; i < 5; i++) setTimeout(() => this.fx.small(new V3(this.base.x + (Math.random() - 0.5) * 40, this.world.height(this.base.x, this.base.z) + 25, this.base.z + (Math.random() - 0.5) * 40), 1.4), i * 300); }
    setTimeout(() => { this.running = false; this.closePanel(); $('dhud').hidden = true; this.ui.end(res); }, 2600);
  }

  /* ---------- цикл ---------- */
  loop(now){
    if (!this.running) return;
    requestAnimationFrame(this.loop);
    let dt = Math.min((now - this.last) / 1000, 0.05); this.last = now;
    if (this.paused || document.hidden) return;
    for (let i = 0; i < this.speed; i++) this.update(dt);
    this.fx.update(dt * this.speed, this.world);
    if (this.snow) this.snow.update(dt, new V3(this.cam.x, this.world.height(this.cam.x, this.cam.z) + 60, this.cam.z));
    this.render(dt);
  }
  routePos(route, dist, out){
    const d = clamp(dist, 0, route.total), s = route.segs.find(s => d <= s.s + s.l) || route.segs[route.segs.length - 1];
    const k = (d - s.s) / s.l, x = lerp(s.a[0], s.b[0], k), z = lerp(s.a[1], s.b[1], k);
    out.set(x, this.world.height(x, z), z); return Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
  }
  update(dt){
    if (this.over) return;
    this.t += dt;
    /* хвилі */
    if (this.state === 'prep') { if (this.waveIdx < this.m.waves.length) { this.prepT -= dt; if (this.prepT <= 0) this.startWave(); } }
    else {
      this.waveT += dt;
      while (this.queue.length && this.queue[0].at <= this.waveT) this.spawn(this.queue.shift());
      if (!this.queue.length && !this.enemies.some(e => e.alive)) {
        this.waveIdx++;
        const bonus = 40 + this.waveIdx * 10; this.money += bonus;
        if (this.waveIdx >= this.m.waves.length) return this.finish(true, '');
        this.state = 'prep'; this.prepT = 14 * this.k.prep; this.msg('Хвилю відбито! +' + bonus + ' ₴', 2);
      }
    }
    /* РЕБ: сповільнення і глушіння */
    const rebs = this.towers.filter(t => t.T.aura);
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.slow = 0;
      for (const r of rebs) {
        if (Math.hypot(e.pos.x - r.pad.x, e.pos.z - r.pad.z) < r.range()) {
          const L = lvlMul(r.level);
          if (e.D.air) this.hurt(e, r.T.airDps * L.dmg * dt, 1, r);
          e.slow = Math.max(e.slow, r.T.slow * L.slow * (e.D.size > 8 ? 0.5 : 1));
        }
      }
      e.dist += e.D.speed * (1 - Math.min(0.7, e.slow)) * dt;
      const ang = this.routePos(e.route, e.dist, e.pos);
      if (e.D.air) e.pos.y += 24 + Math.sin(this.t * 2 + e.ph) * 1.5;
      if (e.dist >= e.route.total) { this.leak(e); continue; }
    }
    /* стрільба */
    for (const t of this.towers) {
      const T = t.T, L = lvlMul(t.level), R = t.range();
      if (T.aura) { if (t.aura) { t.aura.scale.setScalar(R * (0.3 + ((this.t * 0.6) % 1) * 0.7)); t.aura.material.opacity = 0.5 * (1 - ((this.t * 0.6) % 1)); } t.head.rotation.y += dt * 1.5; continue; }
      t.cd -= dt;
      let best = null, bd = -1;
      for (const e of this.enemies) {
        if (!e.alive || (e.D.air ? !T.air : !T.ground)) continue;
        const d = Math.hypot(e.pos.x - t.pad.x, e.pos.z - t.pad.z);
        if (d < R && e.dist > bd) { bd = e.dist; best = e; }
      }
      if (!best) continue;
      const dx = best.pos.x - t.pad.x, dz = best.pos.z - t.pad.z;
      t.head.rotation.y = -Math.atan2(dz, dx);
      if (t.cd > 0) continue;
      t.cd = 1 / (T.rate * L.rate);
      const from = new V3(t.pad.x, t.pad.y + 2.2, t.pad.z), dmg = T.dmg * L.dmg * (best.D.air ? (T.air === 1 ? 1 : T.air) : 1);
      if (t.type === 'mg' || t.type === 'aa') {
        this.hurt(best, dmg, T.pierce, t); this.tracer(from, best.pos.clone().add(new V3(0, best.D.air ? 0 : 1.5, 0)), t.type === 'aa' ? 0xff9a3a : 0xffe08a);
        this.fx.spark(best.pos.clone().add(new V3((Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2)));
        this.snd('mg', () => this.sfx.noise(0.05, t.type === 'aa' ? 2600 : 1800, 0.12, 2), 0.07);
      } else if (t.type === 'mortar') {
        const tgt = new V3(); this.routePos(best.route, best.dist + best.D.speed * 1.3 * (1 - Math.min(0.7, best.slow)), tgt);
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.4, 6, 5), new THREE.MeshLambertMaterial({ color: 0x222222 }));
        s.position.copy(from); this.scene.add(s);
        this.shots.push({ kind: 'shell', mesh: s, a: from, b: tgt, t: 0, T: 1.3, dmg, tw: t });
        this.snd('mortar', () => this.sfx.noise(0.25, 300, 0.35, 1), 0.15);
      } else {
        const mesh = t.type === 'fpv' ? (() => { const g = new THREE.Group(); g.add(box(0.8, 0.25, 0.8, 0x222222, 0, 0, 0)); for (const [a, b] of [[0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]]) g.add(box(0.5, 0.05, 0.5, 0x999999, a, 0.15, b)); return g; })() : (() => { const c = cyl(0.15, 0.15, 1.4, 0x55633b, 6); c.rotation.z = Math.PI / 2; const g = new THREE.Group(); g.add(c); return g; })();
        mesh.position.copy(from).add(new V3(0, t.type === 'fpv' ? 1 : 0, 0)); this.scene.add(mesh);
        this.shots.push({ kind: t.type, mesh, target: best, v: new V3(0, t.type === 'fpv' ? 14 : 4, 0), speed: t.type === 'fpv' ? 38 : 75, dmg, tw: t, t: 0 });
        this.snd(t.type, () => this.sfx.noise(0.35, 900, 0.25, 1), 0.2);
      }
    }
    /* снаряди */
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.t += dt;
      if (s.kind === 'shell') {
        const k = Math.min(1, s.t / s.T); s.mesh.position.lerpVectors(s.a, s.b, k); s.mesh.position.y += Math.sin(Math.PI * k) * 30;
        if (k >= 1) { this.boom(s.b, TOWERS.mortar.splash, s.dmg, TOWERS.mortar.pierce, s.tw, false); this.scene.remove(s.mesh); this.shots.splice(i, 1); }
        continue;
      }
      const tg = s.target, aim = tg.alive ? tg.pos.clone().add(new V3(0, tg.D.air ? 0 : 1.5, 0)) : s.last || tg.pos.clone();
      s.last = aim;
      const dir = aim.clone().sub(s.mesh.position), d = dir.length();
      dir.normalize();
      s.v.lerp(dir.multiplyScalar(s.speed), Math.min(1, dt * (s.kind === 'fpv' ? 2.5 : 6)));
      s.mesh.position.addScaledVector(s.v, dt); s.mesh.lookAt(s.mesh.position.clone().add(s.v));
      if (Math.random() < 0.6) this.fx.sprite(TEX.smoke, s.mesh.position.clone(), { size: 0.9, life: 0.5, grow: 1.5, op: 0.5, color: 0xaaaaaa });
      if (d < 2 || s.t > 6) {
        this.scene.remove(s.mesh); this.shots.splice(i, 1);
        if (tg.alive) this.hurt(tg, s.dmg, s.kind === 'fpv' ? TOWERS.fpv.pierce : 1, s.tw);
        if (s.kind === 'fpv') this.boom(aim, TOWERS.fpv.splash, s.dmg * 0.3, 0.5, s.tw, true); else { this.fx.small(aim, 0.9); this.sfx.boom(this.camera.position.distanceTo(aim) * 1.5); }
      }
    }
    /* знищені */
    for (const e of this.enemies) {
      if (e.alive || e.gone) continue;
      if (e.fall) { e.fall.y -= 9.8 * dt; e.pos.addScaledVector(e.fall, dt); e.obj.rotation.x += dt * 4; if (e.pos.y <= this.world.height(e.pos.x, e.pos.z)) { this.fx.small(e.pos.clone(), 1); e.gone = true; this.scene.remove(e.obj); } continue; }
      e.fade += dt;
      if (e.fade > 1.4) { e.gone = true; this.scene.remove(e.obj); }
      else if (e.fade > 0 && e.D.sprite) { e.obj.material.opacity = 1 - e.fade / 1.4; }
    }
    if (this.enemies.length > 80) this.enemies = this.enemies.filter(e => !e.gone);
  }
  boom(p, r, dmg, pierce, tw, big){
    this.fx.small(p, big ? 1.3 : 1);
    this.snd('boom', () => this.sfx.boom(this.camera.position.distanceTo(p) * 1.4), 0.1);
    for (const e of this.enemies) if (e.alive && !e.D.air && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < r) this.hurt(e, dmg, pierce, tw);
  }
  snd(k, f, gap){ this.sndT = this.sndT || {}; const n = performance.now() / 1000; if ((this.sndT[k] || 0) + gap > n) return; this.sndT[k] = n; f(); }
  tracer(a, b, c){
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: c, transparent: true, fog: false }));
    this.scene.add(l); this.tracers.push({ l, t: 0.07 });
  }
  render(dt){
    /* вороги: положення, анімація, смужки здоров'я */
    const right = new V3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    for (const e of this.enemies) {
      if (e.gone) continue;
      if (e.alive) {
        e.obj.position.copy(e.pos);
        if (e.D.sprite) e.obj.position.y += Math.abs(Math.sin(this.t * 8 + e.ph)) * 0.5;
        else { const a = Math.atan2(...(() => { const s = e.route.segs.find(s => e.dist <= s.s + s.l) || e.route.segs[e.route.segs.length - 1]; return [s.b[1] - s.a[1], s.b[0] - s.a[0]]; })()); e.obj.rotation.y = -a; }
        const show = e.hp < e.max;
        e.bar.bg.visible = e.bar.fg.visible = show;
        if (show) {
          const w = e.w, top = e.pos.clone().add(new V3(0, e.h + (e.D.air ? 2 : 0), 0)).addScaledVector(right, -w / 2), f = Math.max(0, e.hp / e.max);
          e.bar.bg.position.copy(top); e.bar.bg.scale.set(w, 0.55, 1);
          e.bar.fg.position.copy(top); e.bar.fg.scale.set(w * f, 0.55, 1); e.bar.fg.material.color.setHex(f > 0.5 ? 0x7fe05a : f > 0.25 ? 0xffc83d : 0xff4b3a);
        }
      } else if (e.fall) e.obj.position.copy(e.pos);
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) { const tr = this.tracers[i]; tr.t -= dt; if (tr.t <= 0) { this.scene.remove(tr.l); tr.l.geometry.dispose(); tr.l.material.dispose(); this.tracers.splice(i, 1); } }
    this.flag.forEach((f, i) => { f.rotation.y = Math.sin(this.t * 3 + i) * 0.15; });
    this.hudT = (this.hudT || 0) - dt; if (this.hudT <= 0) { this.hudT = 0.25; this.hud(); }
    this.renderer.render(this.scene, this.camera);
  }
}
window.Defense = Defense;
window.TOWERS = TOWERS;
})();
