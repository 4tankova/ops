(function(){
'use strict';
/* РІНО: живе кінематографічне тло меню — справжній рушій гри:
   донбаський пейзаж у сутінках, ворожа колона на дорозі, догоряють уламки, «Орлан» кружляє,
   наші FPV час від часу накривають колону. Камера повільно облітає сцену. */
const THREE = window.THREE, V3 = THREE.Vector3;
class MenuScene {
  constructor(canvas){ this.cv = canvas; this.on = false; this.ready = false; this.t = 0; this.loop = this.loop.bind(this); }
  build(){
    const K = window.RinoKit, E = K.ENVS.dusk;
    const G = window.RINO_GFX || { res: 1, shadows: 2, aa: true, trees: 1, clouds: true };
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.cv, antialias: G.aa !== false, powerPreference: 'high-performance' });
    const lowEnd = G.shadows === 0;
    r.setPixelRatio(Math.max(0.4, Math.min(window.devicePixelRatio || 1, 1.5) * Math.min(1, G.res || 1)));
    window.Look.setupRenderer(r, G.shadows > 0 ? 'high' : 'low');
    r.toneMappingExposure = 1.15;
    const sc = this.scene = new THREE.Scene();
    sc.fog = new THREE.FogExp2(E.fog, E.fogD * 1.05);
    sc.add(new THREE.HemisphereLight(E.hemi[0], E.hemi[1], E.hemi[2] * 1.05));
    const sun = this.sun = new THREE.DirectionalLight(E.sun[0], E.sun[1] * 1.1); sun.position.set(...E.sunDir).multiplyScalar(100); sc.add(sun); sc.add(sun.target);
    if (G.shadows > 0) window.Look.sunShadow(sun, 120, G.shadows > 1 ? 2048 : 1024);
    const sg = new THREE.SphereGeometry(1500, 24, 12), sp = sg.attributes.position, cols = new Float32Array(sp.count * 3), top = new THREE.Color(E.top), hor = new THREE.Color(E.hor), c = new THREE.Color();
    for (let i = 0; i < sp.count; i++) { const y = sp.getY(i) / 1500; c.copy(hor).lerp(top, Math.min(1, Math.pow(Math.max(0, y), 0.55))); if (y < 0) c.copy(hor).multiplyScalar(0.8); cols.set([c.r, c.g, c.b], i * 3); }
    sg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    this.sky = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); sc.add(this.sky);
    K.texInit();
    const sunS = this.sunS = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.TEX.glow, color: 0xffd2a0, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending })); sunS.scale.setScalar(320); sc.add(sunS);
    this.road = [[-700, 30], [-380, 12], [-140, -8], [80, -22], [320, -10], [700, 18]];
    const m = {
      seed: 4243, env: 'dusk', n: 20, mode: 'menu', quality: lowEnd ? 'low' : 'high', treesK: Math.min(1, G.trees || 1), grass: !!G.grass,
      roads: [this.road, [[60, -700], [70, -300], [90, -22], [120, 300], [140, 700]]],
      cities: [{ x: 240, z: 170, kind: 'village', w: 190, h: 90, ruin: 0.45 }],
      lines: [[-600, -160, 600, -120]], start: { x: -60, z: 90, alt: 30, yaw: -0.3 }, targets: [],
      craters: 50, heaps: 1, ponds: 1, nets: 1, war: 1.2, balkas: 1, wrecks: 2
    };
    this.world = new K.World(sc, m, E);
    this.clouds = G.clouds !== false ? window.Look.clouds(sc, E, new V3(0, 0, 0), 900) : null;
    this.fx = new K.Fx(sc); this.fx.world = this.world;
    /* колона */
    const pts = this.road, segs = []; let total = 0;
    for (let i = 0; i < pts.length - 1; i++) { const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); segs.push({ a: pts[i], b: pts[i + 1], L, s0: total }); total += L; }
    this.segs = segs; this.total = total;
    this.convoy = ['tigr', 'tank', 'bmp', 'truck', 'mlrs', 'btr', 'truck'].map((t, i) => { const v = window.Vehicles.make(t); sc.add(v.g); return { g: v.g, s: 520 - i * 24 }; });
    /* догоряють уламки біля дороги */
    [[-210, 30, 'tank'], [150, -45, 'bmp']].forEach(([x, z, t]) => {
      const v = window.Vehicles.make(t); v.g.position.set(x, this.world.height(x, z) - 0.15, z); v.g.rotation.set(0.05, Math.random() * 6, -0.08);
      v.g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.25); } });
      if (v.g.userData.turret) { v.g.userData.turret.position.x += 3; v.g.userData.turret.position.y -= 0.8; v.g.userData.turret.rotation.set(0.6, 1, 0.3); }
      sc.add(v.g); this.fx.burn(v.g.position.clone(), 1e9);
    });
    /* «Орлан» у небі */
    if (window.Donbas && window.Donbas.reconMesh) { this.orlan = window.Donbas.reconMesh('orlan'); const spr = this.orlan.children[this.orlan.children.length - 1]; if (spr && spr.isSprite) spr.visible = false; sc.add(this.orlan); }
    this.cam = new THREE.PerspectiveCamera(42, 1, 0.5, 2500);
    this.nextHit = 6; this.ffpv = [];
    this.resize(); window.addEventListener('resize', () => this.resize());
    this.ready = true;
  }
  applyGfx(g){ if (!g.bg3d) { if (this.ready) this.dispose(); } else if (this.ready) { this.renderer.setPixelRatio(Math.max(0.4, Math.min(window.devicePixelRatio || 1, 1.5) * Math.min(1, g.res || 1))); this.resize(); } }
  resize(){ if (!this.renderer) return; const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  at(s){
    s = ((s % this.total) + this.total) % this.total;
    for (const g of this.segs) if (s <= g.s0 + g.L) { const k = (s - g.s0) / g.L; return [g.a[0] + (g.b[0] - g.a[0]) * k, g.a[1] + (g.b[1] - g.a[1]) * k, Math.atan2(-(g.b[1] - g.a[1]), g.b[0] - g.a[0])]; }
    const g = this.segs[this.segs.length - 1]; return [g.b[0], g.b[1], 0];
  }
  start(){
    if (this.on) return;
    try { if (!this.ready) this.build(); } catch (e) { console.warn('menu scene', e); return; }
    this.on = true; this.last = performance.now(); requestAnimationFrame(this.loop);
    document.body.classList.add('live3d');
  }
  stop(){ this.on = false; document.body.classList.remove('live3d'); }
  dispose(){
    this.stop(); if (!this.ready) return;
    this.world.dispose(); this.fx.dispose();
    this.scene.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); });
    this.renderer.dispose(); this.renderer.forceContextLoss && this.renderer.forceContextLoss();
    this.ready = false; this.renderer = null;
    const nc = this.cv.cloneNode(false); this.cv.replaceWith(nc); this.cv = nc;
  }
  loop(now){
    if (!this.on) return;
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000); if (dt < 1 / 40) return; this.last = now;
    if (document.hidden) return;
    this.t += dt; const W = this.world;
    /* колона рухається */
    for (const v of this.convoy) {
      v.s += dt * 7.5; const [x, z, a] = this.at(v.s); const g = v.g;
      g.position.set(x, W.height(x, z), z); let d = a - g.rotation.y; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; g.rotation.y += Math.max(-dt * 0.8, Math.min(dt * 0.8, d)); if (this.t < 0.1) g.rotation.y = a;
      if (v.s > 1700) v.s -= 1100;
    }
    const lead = this.convoy[3].g.position;
    /* камера: повільний обліт колони, легке погойдування */
    const ang = this.t * 0.035 + 0.6, R = 105 + Math.sin(this.t * 0.07) * 20, h = 44 + Math.sin(this.t * 0.11) * 10;
    const cp = new V3(lead.x + Math.cos(ang) * R, 0, lead.z + Math.sin(ang) * R); cp.y = Math.max(W.height(cp.x, cp.z) + 10, W.height(lead.x, lead.z) + h);
    this.cam.position.lerp(cp, this.t < 0.2 ? 1 : Math.min(1, dt * 1.5));
    const look = lead.clone().add(new V3(Math.sin(this.t * 0.2) * 4, 3, 0));
    this.cam.lookAt(look); this.cam.rotation.z += Math.sin(this.t * 0.6) * 0.004;
    this.sky.position.copy(this.cam.position);
    this.sunS.position.copy(this.cam.position).add(new V3(...window.RinoKit.ENVS.dusk.sunDir).normalize().multiplyScalar(1300));
    if (this.sun.castShadow) { this.sun.target.position.copy(lead); this.sun.position.copy(lead).add(new V3(...window.RinoKit.ENVS.dusk.sunDir).normalize().multiplyScalar(250)); }
    if (this.orlan) { const a = this.t * 0.12, o = this.orlan; const p0 = o.position.clone(); o.position.set(lead.x + Math.cos(a) * 160, W.height(lead.x, lead.z) + 120, lead.z + Math.sin(a) * 160); o.lookAt(o.position.clone().multiplyScalar(2).sub(p0)); o.rotateY(-Math.PI / 2); o.rotateX(0.25); }
    /* наш FPV накриває колону */
    this.nextHit -= dt;
    if (this.nextHit <= 0) {
      this.nextHit = 7 + Math.random() * 6;
      const tgt = this.convoy[(Math.random() * this.convoy.length) | 0].g.position;
      const mesh = window.Donbas && window.Donbas.reconMesh ? new window.Donbas.EnemyFPV({ m: {}, settings: {} }).mesh() : null;
      if (mesh) { const spr = mesh.children[mesh.children.length - 1]; if (spr && spr.isSprite) spr.visible = false; mesh.position.copy(this.cam.position).add(new V3((Math.random() - 0.5) * 40, 10, (Math.random() - 0.5) * 40)); this.scene.add(mesh); this.ffpv.push({ mesh, tgt, off: new V3((Math.random() - 0.5) * 10, 0, (Math.random() - 0.5) * 10) }); }
    }
    for (const f of this.ffpv) {
      const goal = f.tgt.clone().add(f.off), to = goal.sub(f.mesh.position), d = to.length();
      if (d < 2) { f.dead = true; this.fx.explosion(f.mesh.position.clone().setY(W.height(f.mesh.position.x, f.mesh.position.z)), Math.random() < 0.4); continue; }
      const v = to.normalize().multiplyScalar(34); f.mesh.position.addScaledVector(v, dt); f.mesh.lookAt(f.mesh.position.clone().add(v)); f.mesh.rotateY(-Math.PI / 2);
    }
    this.ffpv = this.ffpv.filter(f => { if (f.dead) this.scene.remove(f.mesh); return !f.dead; });
    this.fx.update(dt, W); W.tick(dt);
    if (this.clouds && this.clouds.update) this.clouds.update(dt, this.cam.position);
    this.renderer.render(this.scene, this.cam);
  }
}
/* керування: показуємо, коли відкрито меню / місії / брифінг; знищуємо, коли починається гра */
function init(){
  const cv = document.getElementById('bg3d'); if (!cv || !window.RinoKit) return;
  const ms = window.__menuScene = new MenuScene(cv);
  const ids = ['missions', 'brief'];  // головне меню лишається з картинкою
  const check = () => {
    const vis = ids.some(id => { const e = document.getElementById(id); return e && !e.hidden; });
    const game = window.__game && window.__game.running;
    const allow = !window.RINO_GFX || window.RINO_GFX.bg3d !== false;
    if (vis && !game && allow) { if (!ms.on) setTimeout(() => { const v2 = ids.some(id => !document.getElementById(id).hidden); if (v2 && !(window.__game && window.__game.running)) ms.start(); }, ms.ready ? 0 : 350); }
    else if (ms.ready) ms.dispose();
  };
  const mo = new MutationObserver(check); ids.forEach(id => { const e = document.getElementById(id); if (e) mo.observe(e, { attributes: true, attributeFilter: ['hidden'] }); });
  setInterval(check, 1500); check();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 200)); else setTimeout(init, 200);
window.MenuScene = MenuScene;
})();
