(function(){
const { Fx, makeVehicle, ENVS, TEX, texInit } = window.RinoKit;
const V3 = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const touch = matchMedia('(pointer: coarse)').matches;

const WEAP = {
  ak: { name: 'АК-74', mag: 30, rpm: 650, auto: true, pellets: 1, hip: 0.032, ads: 0.0008, recoil: 0.011, reload: 2.3, range: 420, fov: 40, dmg: 1 },
  sg: { name: 'Дробовик', mag: 7, rpm: 80, auto: false, pellets: 9, hip: 0.06, ads: 0.05, recoil: 0.05, reload: 0.5, perShell: true, pump: 0.62, range: 55, fov: 62, dmg: 1 }
};

const CT = {};
function cvs(w, h, draw){ const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); return c; }
function silhouette(g, w, h, fill){
  g.fillStyle = fill; g.beginPath();
  g.arc(w / 2, h * 0.12, w * 0.13, 0, 7); g.fill();
  g.beginPath(); g.moveTo(w * 0.42, h * 0.2); g.lineTo(w * 0.58, h * 0.2); g.lineTo(w * 0.62, h * 0.24);
  g.quadraticCurveTo(w * 0.9, h * 0.26, w * 0.92, h * 0.36); g.lineTo(w * 0.9, h * 0.62); g.lineTo(w * 0.78, h * 0.62); g.lineTo(w * 0.76, h * 0.45);
  g.lineTo(w * 0.72, h * 0.62); g.lineTo(w * 0.74, h); g.lineTo(w * 0.54, h); g.lineTo(w * 0.5, h * 0.7); g.lineTo(w * 0.46, h); g.lineTo(w * 0.26, h);
  g.lineTo(w * 0.28, h * 0.62); g.lineTo(w * 0.24, h * 0.45); g.lineTo(w * 0.22, h * 0.62); g.lineTo(w * 0.1, h * 0.62); g.lineTo(w * 0.08, h * 0.36);
  g.quadraticCurveTo(w * 0.1, h * 0.26, w * 0.38, h * 0.24); g.closePath(); g.fill();
}
function texInitS(){
  if (CT.ok) return; CT.ok = 1;
  const mk = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const paper = cvs(128, 256, (g, w, h) => { silhouette(g, w, h, '#3b4a2c'); g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(235,230,200,.55)'; g.lineWidth = 2; [0.1, 0.2, 0.3].forEach(r => { g.beginPath(); g.ellipse(w / 2, h * 0.38, w * r * 1.3, h * r * 0.8, 0, 0, 7); g.stroke(); }); g.beginPath(); g.arc(w / 2, h * 0.12, w * 0.06, 0, 7); g.stroke(); });
  const enemy = cvs(128, 256, (g, w, h) => { silhouette(g, w, h, '#4a4f3a'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#2c3022'; g.fillRect(w * 0.3, h * 0.02, w * 0.4, h * 0.08); g.fillStyle = '#d8d0b0'; g.fillRect(w * 0.12, h * 0.4, w * 0.76, h * 0.06); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#151515'; g.save(); g.translate(w * 0.5, h * 0.42); g.rotate(-0.35); g.fillRect(-w * 0.45, -3, w * 0.9, 7); g.fillRect(-w * 0.12, 0, 6, 16); g.restore(); g.fillStyle = '#c8201c'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText('Z', w / 2, h * 0.36); });
  const civil = cvs(128, 256, (g, w, h) => { silhouette(g, w, h, '#4f7fb0'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#d9b48c'; g.beginPath(); g.arc(w / 2, h * 0.12, w * 0.12, 0, 7); g.fill(); g.fillStyle = '#7a5a3a'; g.fillRect(w * 0.3, h * 0.6, w * 0.4, h * 0.4); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#d9b48c'; g.fillRect(w * 0.06, h * 0.05, w * 0.1, h * 0.3); g.fillRect(w * 0.84, h * 0.05, w * 0.1, h * 0.3); });
  const steel = cvs(128, 128, (g, w) => { g.fillStyle = '#f1f1ec'; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.fill(); g.fillStyle = '#e8541c'; g.beginPath(); g.arc(w / 2, w / 2, w * 0.18, 0, 7); g.fill(); });
  const hole = cvs(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(10,8,6,1)'); r.addColorStop(0.45, 'rgba(20,16,12,.9)'); r.addColorStop(1, 'rgba(20,16,12,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
  const flash = cvs(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,250,220,1)'); r.addColorStop(0.25, 'rgba(255,190,80,.9)'); r.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); g.strokeStyle = 'rgba(255,230,150,.8)'; g.lineWidth = 6; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); g.stroke(); } });
  const sign = (t) => cvs(128, 64, (g, w, h) => { g.fillStyle = '#f2e7c4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#333'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); g.fillStyle = '#222'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 + 2); });
  Object.assign(CT, { paper: mk(paper), enemy: mk(enemy), civil: mk(civil), steel: mk(steel), hole: mk(hole), flash: mk(flash), sign: t => mk(sign(t)) });
  CT.mask = { paper: paper.getContext('2d').getImageData(0, 0, 128, 256).data, enemy: enemy.getContext('2d').getImageData(0, 0, 128, 256).data, civil: civil.getContext('2d').getImageData(0, 0, 128, 256).data };
}
const maskHit = (kind, uv) => { const d = CT.mask[kind]; if (!d || !uv) return true; const x = clamp(Math.floor(uv.x * 128), 0, 127), y = clamp(Math.floor((1 - uv.y) * 256), 0, 255); return d[(y * 128 + x) * 4 + 3] > 100; };

class Snd {
  constructor(sfx){ this.s = sfx; }
  get c(){ return this.s && this.s.ctx; }
  out(){ return this.s.master; }
  burst(dur, f0, f1, vol, type){
    const c = this.c; if (!c) return; const t = c.currentTime;
    const n = c.createBufferSource(); n.buffer = this.s.noiseBuf; const f = c.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(f); f.connect(g); g.connect(this.out()); n.start(t, Math.random()); n.stop(t + dur + 0.05);
  }
  tone(fr, dur, vol, type, f2){ const c = this.c; if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(fr, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(this.out()); o.start(t); o.stop(t + dur + 0.05); }
  shot(kind){
    const big = kind === 'sg';
    this.burst(big ? 0.32 : 0.17, big ? 3200 : 4200, 300, big ? 1.05 : 0.8);
    this.tone(big ? 70 : 95, big ? 0.3 : 0.16, big ? 0.9 : 0.6, 'sine', 32);
    setTimeout(() => this.burst(big ? 0.9 : 0.6, 900, 120, big ? 0.16 : 0.1), 90 + Math.random() * 40);
  }
  click(){ this.burst(0.03, 6000, 3000, 0.25, 'highpass'); }
  mag(out){ this.burst(0.05, out ? 2500 : 3500, 1500, 0.3, 'bandpass'); setTimeout(() => this.burst(0.04, 5000, 2500, 0.2, 'highpass'), 60); }
  bolt(){ this.burst(0.05, 4000, 2000, 0.35, 'bandpass'); setTimeout(() => this.burst(0.06, 3000, 1500, 0.35, 'bandpass'), 120); }
  pump(){ this.burst(0.07, 1800, 900, 0.45, 'bandpass'); setTimeout(() => this.burst(0.08, 2400, 1100, 0.45, 'bandpass'), 190); }
  shell(){ this.burst(0.04, 2600, 1800, 0.25, 'bandpass'); }
  ding(d){ const k = clamp(1 - d / 120, 0.2, 1); this.tone(1650, 0.5, 0.22 * k, 'sine'); this.tone(2480, 0.35, 0.12 * k, 'sine'); }
  tick(){ this.tone(1200, 0.05, 0.12, 'square'); }
  hurt(){ this.tone(140, 0.4, 0.5, 'sawtooth', 50); }
  beep(f){ this.tone(f || 1400, 0.06, 0.08, 'square'); }
  buzz(){
    const c = this.c; if (!c) return null;
    const o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null;
    o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = 210; o2.frequency.value = 213; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.8; g.gain.value = 0;
    o.connect(f); o2.connect(f); f.connect(g); if (p) { g.connect(p); p.connect(this.out()); } else g.connect(this.out());
    o.start(); o2.start();
    return { o, o2, g, f, p, stop(){ try { g.gain.setTargetAtTime(0, c.currentTime, 0.03); setTimeout(() => { o.stop(); o2.stop(); }, 200); } catch (e) {} } };
  }
}

const GX = {};
function cv2(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function vnoise(w, h, oct, seed){
  const out = new Float32Array(w * h); let s = seed || 1; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let o = 0; o < oct; o++) { const f = 4 << o, g = []; for (let i = 0; i < (f + 1) * (f + 1); i++) g.push(R());
    const amp = Math.pow(0.55, o);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const fx = x / w * f, fy = y / h * f, ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = g[iy * (f + 1) + ix], b = g[iy * (f + 1) + ix + 1], c = g[(iy + 1) * (f + 1) + ix], d = g[(iy + 1) * (f + 1) + ix + 1];
      out[y * w + x] += ((a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy) * amp; } }
  return out;
}
function normalTex(hgt, w, h, k){
  const [c, g] = cv2(w, h), im = g.createImageData(w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const l = hgt[y * w + ((x - 1 + w) % w)], r = hgt[y * w + (x + 1) % w], u = hgt[((y - 1 + h) % h) * w + x], dn = hgt[((y + 1) % h) * w + x];
    let nx = (l - r) * k, ny = (u - dn) * k, nz = 1; const L = Math.hypot(nx, ny, nz); const i = (y * w + x) * 4; d[i] = (nx / L * 0.5 + 0.5) * 255; d[i + 1] = (ny / L * 0.5 + 0.5) * 255; d[i + 2] = (nz / L * 0.5 + 0.5) * 255; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
GX.init = () => {
  if (GX.ok) return; GX.ok = 1;
  const n = vnoise(256, 256, 5, 7); GX.groundN = normalTex(n, 256, 256, 6);

  { const W = 512, H = 128, [c, g] = cv2(W, H), hh = new Float32Array(W * H), nn = vnoise(W, H, 4, 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = nn[y * W + x], v = Math.sin((y + q * 7) * 0.8) * 0.5 + 0.5, f = Math.pow(Math.sin((y * 0.13 + q * 2.2)) * 0.5 + 0.5, 3); hh[y * W + x] = v * 0.35 + f * 0.4 + q * 0.25; }
    const im = g.createImageData(W, H); for (let i = 0; i < W * H; i++) { const v = hh[i]; im.data[i * 4] = 92 + v * 46; im.data[i * 4 + 1] = 44 + v * 22; im.data[i * 4 + 2] = 22 + v * 12; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0);
    GX.wood = new THREE.CanvasTexture(c); GX.wood.colorSpace = THREE.SRGBColorSpace; GX.wood.wrapS = GX.wood.wrapT = THREE.RepeatWrapping; GX.woodN = normalTex(hh, W, H, 2); }

  { const W = 256, [c, g] = cv2(W, W), nn = vnoise(W, W, 5, 11), [rc, rg] = cv2(W, W);
    const im = g.createImageData(W, W), ri = rg.createImageData(W, W);
    for (let i = 0; i < W * W; i++) { const v = nn[i]; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 40 + v * 26; im.data[i * 4 + 3] = 255; ri.data[i * 4 + 1] = 120 + v * 90; ri.data[i * 4] = ri.data[i * 4 + 2] = 0; ri.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); rg.putImageData(ri, 0, 0);
    g.strokeStyle = 'rgba(160,165,170,.35)'; rg.strokeStyle = 'rgba(0,60,0,.9)'; for (let i = 0; i < 90; i++) { const x = Math.random() * W, y = Math.random() * W, a = Math.random() * 6.28, l = 4 + Math.random() * 22; [g, rg].forEach(q => { q.lineWidth = 0.6; q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); q.stroke(); }); }
    GX.metal = new THREE.CanvasTexture(c); GX.metal.colorSpace = THREE.SRGBColorSpace; GX.metal.wrapS = GX.metal.wrapT = THREE.RepeatWrapping;
    GX.metalR = new THREE.CanvasTexture(rc); GX.metalR.wrapS = GX.metalR.wrapT = THREE.RepeatWrapping; GX.metalN = normalTex(nn, W, W, 1.2); }
  { const W = 256, [c, g] = cv2(W, W), a = vnoise(W, W, 5, 21), b = vnoise(W, W, 4, 33), im = g.createImageData(W, W);
    for (let i = 0; i < W * W; i++) { const d = Math.min(1, Math.max(0, (a[i] - 1.05) * 3)), y = Math.min(1, Math.max(0, (b[i] - 1.0) * 2)); im.data[i * 4] = 150 + d * 40 + y * 35; im.data[i * 4 + 1] = 160 - d * 25 + y * 15; im.data[i * 4 + 2] = 130 - d * 30 - y * 40; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); GX.macro = new THREE.CanvasTexture(c); GX.macro.wrapS = GX.macro.wrapT = THREE.RepeatWrapping; }

  { const [c, g] = cv2(128, 128); for (let i = 0; i < 26; i++) { const x = 10 + Math.random() * 108, h = 60 + Math.random() * 66, b = (Math.random() - 0.5) * 30, gr = g.createLinearGradient(0, 128, 0, 128 - h); gr.addColorStop(0, 'rgb(60,78,30)'); gr.addColorStop(1, Math.random() < 0.2 ? 'rgb(196,180,110)' : 'rgb(140,168,74)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x - 2.2, 128); g.quadraticCurveTo(x + b * 0.5, 128 - h * 0.6, x + b, 128 - h); g.quadraticCurveTo(x + b * 0.5 + 1, 128 - h * 0.6, x + 2.2, 128); g.fill(); }
    GX.grass = new THREE.CanvasTexture(c); GX.grass.colorSpace = THREE.SRGBColorSpace; }
};

GX.skyMat = (E, sd) => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { a: { value: new THREE.Color(E.top).multiplyScalar(0.8) }, b: { value: new THREE.Color(E.hor) }, sd: { value: sd.clone() }, sc: { value: new THREE.Color(E.sun[0]) }, k: { value: E.sun[1] < 1 ? 0.2 : 1 } },
  vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: 'uniform vec3 a; uniform vec3 b; uniform vec3 sd; uniform vec3 sc; uniform float k; varying vec3 p; void main(){ float y = max(p.y, 0.); vec3 c = mix(b, a, pow(y, .5)); c = mix(c, b * .8, smoothstep(0., -.15, p.y)); float s = max(dot(p, sd), 0.); c += sc * (pow(s, 900.) * 18. + pow(s, 14.) * .35 + pow(s, 3.) * .12) * k; gl_FragColor = vec4(c, 1.); }' });
GX.hdri = (r, cb) => {
  if (GX.hdriTex) return cb(GX.hdriTex);
  (GX.hdriWait = GX.hdriWait || []).push(cb); if (GX.hdriWait.length > 1) return;
  new THREE.TextureLoader().load('img/sky_hdri.jpg?v=' + (window.RINO_ASSETS || ''), t => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; GX.hdriTex = t;
    try { const pm = new THREE.PMREMGenerator(r); GX.hdriEnv = pm.fromEquirectangular(t).texture; pm.dispose(); } catch (e) {} GX.hdriWait.forEach(f => f(t)); GX.hdriWait = []; }, undefined, () => { GX.hdriWait = []; });
};
GX.env = (r, E, sd) => {
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), GX.skyMat(E, sd)));
  const gm = new THREE.Mesh(new THREE.CircleGeometry(90, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(E.g.a).multiplyScalar(0.35) })); gm.rotation.x = -Math.PI / 2; gm.position.y = -1; s.add(gm);
  const pm = new THREE.PMREMGenerator(r); const rt = pm.fromScene(s, 0, 0.1, 300); pm.dispose(); return rt.texture;
};

GX.grassField = (count, place, E) => {
  const geo = new THREE.BufferGeometry(), P = [], U = [], N = [], I = [];
  for (let k = 0; k < 2; k++) { const a = k * Math.PI / 2, c = Math.cos(a) * 0.35, s = Math.sin(a) * 0.35, b = P.length / 3;
    P.push(-c, 0, -s, c, 0, s, c, 0.55, s, -c, 0.55, -s); U.push(0, 0, 1, 0, 1, 1, 0, 1); N.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setIndex(I);
  const mat = new THREE.MeshLambertMaterial({ map: GX.grass, alphaTest: 0.45, side: THREE.DoubleSide, color: new THREE.Color(E.g.a).lerp(new THREE.Color(0xc8c090), 0.55) });
  const U2 = { value: 0 }; mat.onBeforeCompile = sh => { sh.uniforms.uT = U2; sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float ph = instanceMatrix[3].x * .21 + instanceMatrix[3].z * .17; transformed.x += sin(uT * 1.6 + ph) * position.y * .22 + sin(uT * 3.7 + ph * 2.) * position.y * .05; transformed.z += cos(uT * 1.3 + ph) * position.y * .12;'); };
  const m = new THREE.InstancedMesh(geo, mat, count), q = new THREE.Object3D(), col = new THREE.Color();
  let n = 0; for (let i = 0; i < count * 3 && n < count; i++) { const p = place(); if (!p) continue; q.position.set(p[0], 0, p[1]); q.rotation.y = Math.random() * 6.28; const s = 0.55 + Math.random() * 0.55; q.scale.set(s, s * (0.6 + Math.random() * 0.7), s); q.updateMatrix(); m.setMatrixAt(n, q.matrix); col.setHSL(0.16 + Math.random() * 0.08, 0.25 + Math.random() * 0.2, 0.55 + Math.random() * 0.2); m.setColorAt(n, col); n++; }
  m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.receiveShadow = true; m.frustumCulled = false; m.userData.U = U2;
  return m;
};

GX.motes = () => {
  const n = 260, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 16; p[i * 3 + 1] = Math.random() * 5; p[i * 3 + 2] = (Math.random() - 0.5) * 16; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const [c, x] = cv2(32, 32), r = x.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,250,230,1)'); r.addColorStop(1, 'rgba(255,250,230,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32);
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.03, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false; return pts;
};

function gunModel(kind){
  GX.init();
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, map: GX.metal, roughnessMap: GX.metalR, normalMap: GX.metalN, metalness: 0.6, roughness: 1 });
  const wood = new THREE.MeshStandardMaterial({ color: 0xffffff, map: GX.wood, normalMap: GX.woodN, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.5, metalness: 0 });
  const plum = new THREE.MeshStandardMaterial({ color: 0x4a2a22, roughness: 0.62, metalness: 0.05 });
  const poly = new THREE.MeshStandardMaterial({ color: 0x2b2a28, roughness: 0.7, metalness: 0.05 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.9 });
  const glove = new THREE.MeshStandardMaterial({ color: 0x46503a, roughness: 0.92 });
  const camo = window.Look && window.Look.tex.camo ? window.Look.tex.camo : null;
  const sleeve = new THREE.MeshStandardMaterial({ color: camo ? 0xffffff : 0x55603f, map: camo, roughness: 0.95 });
  const ext = (pts, th, mat, uvk, bev) => {
    const s = new THREE.Shape(); pts.forEach((p, i) => i ? (p.length > 2 ? s.quadraticCurveTo(p[2], p[3], p[0], p[1]) : s.lineTo(p[0], p[1])) : s.moveTo(p[0], p[1]));
    const geo = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelThickness: bev || 0.003, bevelSize: bev || 0.003, bevelSegments: 2, curveSegments: 10 });
    geo.rotateY(-Math.PI / 2); geo.translate(th / 2, 0, 0);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (uvk || 4), uv.getY(i) * (uvk || 4));
    const m = new THREE.Mesh(geo, mat); g.add(m); return m;
  };
  const B = (w, h, d, m, x, y, z, rx, ry, rz) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.set(rx || 0, ry || 0, rz || 0); g.add(b); return b; };
  const C = (r, l, m, x, y, z, seg) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, seg || 14), m); c.rotation.x = Math.PI / 2; c.position.set(x, y, z); g.add(c); return c; };
  let muzzle, sight, forend = null, mag = [];
  if (kind === 'ak') {
    ext([[-0.17, 0.035], [0.19, 0.035], [0.19, -0.028], [0.06, -0.034], [-0.17, -0.03]], 0.044, metal, 6);
    ext([[-0.15, 0.035], [0.2, 0.035], [0.2, 0.05], [0.18, 0.062], [-0.12, 0.062], [-0.15, 0.05]], 0.04, metal, 6);
    for (let k = 0; k < 6; k++) B(0.041, 0.004, 0.006, metal, 0, 0.061, 0.1 + k * 0.013);
    ext([[0.04, -0.03], [0.1, -0.03], [0.135, -0.145], [0.115, -0.158], [0.082, -0.152], [0.05, -0.07]], 0.03, plum, 6, 0.004);
    ext([[-0.112, -0.03], [-0.044, -0.03], [-0.006, -0.225, -0.02, -0.12], [-0.06, -0.245], [-0.112, -0.03, -0.1, -0.14]], 0.026, plum, 6, 0.003);
    mag = g.children.slice(-1);
    B(0.004, 0.035, 0.06, metal, 0.024, -0.05, 0.03, 0, 0, 0.1);
    ext([[-0.17, 0.03], [-0.4, 0.03], [-0.4, -0.004], [-0.375, -0.03], [-0.19, -0.036], [-0.17, -0.02]], 0.052, wood, 5, 0.004);
    for (let k = 0; k < 3; k++) { B(0.054, 0.004, 0.16, dark, 0, -0.004 - k * 0.009, -0.29); }
    ext([[-0.17, 0.04], [-0.36, 0.04], [-0.36, 0.06], [-0.2, 0.069], [-0.17, 0.064]], 0.036, wood, 5, 0.004);
    C(0.0095, 0.08, metal, 0, 0.05, -0.4); B(0.03, 0.036, 0.026, metal, 0, 0.038, -0.445);
    C(0.0088, 0.27, metal, 0, 0.022, -0.53);
    ext([[-0.6, 0.012], [-0.645, 0.012], [-0.645, 0.05], [-0.625, 0.05], [-0.6, 0.03]], 0.022, metal, 6, 0.002);
    B(0.003, 0.03, 0.004, metal, 0, 0.065, -0.635);
    B(0.026, 0.026, 0.02, metal, 0, 0.068, -0.12); B(0.007, 0.012, 0.022, metal, -0.0095, 0.083, -0.12); B(0.007, 0.012, 0.022, metal, 0.0095, 0.083, -0.12);
    C(0.012, 0.085, metal, 0, 0.022, -0.705, 16); B(0.004, 0.005, 0.03, dark, 0.012, 0.022, -0.71); B(0.004, 0.005, 0.03, dark, -0.012, 0.022, -0.71); C(0.0055, 0.004, dark, 0, 0.022, -0.749);
    ext([[0.19, 0.03], [0.205, 0.026], [0.47, -0.022], [0.5, -0.04], [0.5, -0.15], [0.468, -0.153], [0.29, -0.07], [0.19, -0.034]], 0.04, wood, 4, 0.005);
    B(0.044, 0.112, 0.008, poly, 0, -0.095, 0.502);
    B(0.004, 0.012, 0.09, metal, 0.024, 0.038, 0.06, 0, 0, 0.05); C(0.006, 0.02, metal, 0.03, 0.045, 0.16);
    muzzle = new V3(0, 0.022, -0.75); sight = 0.08;
  } else {
    ext([[-0.12, 0.05], [0.2, 0.05], [0.21, 0.035], [0.21, -0.035], [-0.12, -0.035]], 0.05, metal, 6);
    C(0.0125, 0.6, metal, 0, 0.028, -0.42); C(0.011, 0.47, metal, 0, -0.006, -0.36);
    forend = new THREE.Group(); g.add(forend); forend.position.set(0, -0.008, -0.32);
    const fe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.19, 14), poly); fe.rotation.x = Math.PI / 2; forend.add(fe);
    for (let k = 0; k < 7; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0025, 6, 16), dark); r.position.z = -0.08 + k * 0.026; forend.add(r); }
    B(0.004, 0.006, 0.006, new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0x553311, metalness: 0.8, roughness: 0.3 }), 0, 0.045, -0.715);
    ext([[0.06, -0.035], [0.12, -0.035], [0.155, -0.15], [0.13, -0.162], [0.1, -0.156], [0.075, -0.075]], 0.032, poly, 6, 0.004);
    ext([[0.2, 0.036], [0.46, -0.016], [0.49, -0.04], [0.49, -0.145], [0.46, -0.145], [0.27, -0.065], [0.2, -0.035]], 0.042, wood, 4, 0.005);
    B(0.046, 0.108, 0.01, dark, 0, -0.092, 0.492);
    muzzle = new V3(0, 0.028, -0.72); sight = 0.054;
  }

  const cap = (r, l, m) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10), m);
  const hR = cap(0.03, 0.05, glove); hR.position.set(0.012, -0.085, 0.095); hR.rotation.set(0.35, 0, 0.12); g.add(hR);
  const fR = cap(0.036, 0.26, sleeve); fR.position.set(0.075, -0.16, 0.28); fR.rotation.set(1.15, 0, -0.35); g.add(fR);
  const hL = cap(0.031, 0.06, glove); const fL = cap(0.034, 0.3, sleeve);
  if (forend) { forend.add(hL); hL.position.set(0, -0.032, 0); hL.rotation.set(1.57, 0, 0); g.add(fL); fL.position.set(-0.1, -0.17, -0.12); fL.rotation.set(1.05, 0, 0.9); fL.userData.follow = true; }
  else { g.add(hL); hL.position.set(-0.012, -0.05, -0.3); hL.rotation.set(1.4, 0, -0.3); g.add(fL); fL.position.set(-0.11, -0.17, -0.1); fL.rotation.set(1.05, 0, 0.9); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  g.userData.muzzle = muzzle; g.userData.sight = sight; g.userData.forend = forend; g.userData.mag = mag;
  return g;
}

GX.glb = (buf, onTex) => {
  const dv = new DataView(buf), jl = dv.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), B0 = 20 + jl + 8;
  const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const arr = i => { const a = J.accessors[i], bv = J.bufferViews[a.bufferView], T = CT[a.componentType], n = a.count * NC[a.type]; return new T(buf.slice(B0 + (bv.byteOffset || 0) + (a.byteOffset || 0), B0 + (bv.byteOffset || 0) + (a.byteOffset || 0) + n * T.BYTES_PER_ELEMENT)); };
  const tex = (ti, srgb) => { if (ti == null || !J.textures[ti]) return null; const im = J.images[J.textures[ti].source], bv = J.bufferViews[im.bufferView];
    const t = new THREE.Texture(); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    const img = new Image(), url = URL.createObjectURL(new Blob([new Uint8Array(buf, B0 + (bv.byteOffset || 0), bv.byteLength)], { type: im.mimeType })); img.onload = () => { t.image = img; t.needsUpdate = true; URL.revokeObjectURL(url); onTex && onTex(); }; img.src = url; return t; };
  const tcache = {}, T = (o, s) => o ? (tcache[o.index + '_' + s] || (tcache[o.index + '_' + s] = tex(o.index, s))) : null;
  const mats = J.materials.map(m => { const p = m.pbrMetallicRoughness || {}, orm = T(p.metallicRoughnessTexture, false);
    const M = new THREE.MeshStandardMaterial({ map: T(p.baseColorTexture, true), normalMap: T(m.normalTexture, false), roughnessMap: orm, metalnessMap: orm, aoMap: T(m.occlusionTexture, false), roughness: orm ? 1 : (p.roughnessFactor != null ? p.roughnessFactor : 1), metalness: orm ? 1 : (p.metallicFactor != null ? p.metallicFactor : 1), side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide });
    if (M.aoMap) M.aoMap.channel = 0; M.name = m.name; return M; });
  const joints = new Set(); (J.skins || []).forEach(s => s.joints.forEach(k => joints.add(k)));
  const objs = J.nodes.map((n, i) => { const o = joints.has(i) ? new THREE.Bone() : new THREE.Group(); o.name = n.name || ''; o.userData.ni = i;
    if (n.matrix) { o.matrix.fromArray(n.matrix); o.matrix.decompose(o.position, o.quaternion, o.scale); } else { if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); } return o; });
  J.nodes.forEach((n, i) => (n.children || []).forEach(c => objs[i].add(objs[c])));
  const root = new THREE.Group(); J.scenes[J.scene || 0].nodes.forEach(i => root.add(objs[i])); root.updateMatrixWorld(true);
  const skins = (J.skins || []).map(s => { const ib = arr(s.inverseBindMatrices); return new THREE.Skeleton(s.joints.map(k => objs[k]), s.joints.map((k, q) => new THREE.Matrix4().fromArray(ib, q * 16))); });
  const meshes = [];
  J.nodes.forEach((n, i) => { if (n.mesh == null) return; J.meshes[n.mesh].primitives.forEach(p => {
    const g = new THREE.BufferGeometry(), A = p.attributes;
    g.setAttribute('position', new THREE.BufferAttribute(arr(A.POSITION), 3)); if (A.NORMAL != null) g.setAttribute('normal', new THREE.BufferAttribute(arr(A.NORMAL), 3)); if (A.TEXCOORD_0 != null) g.setAttribute('uv', new THREE.BufferAttribute(arr(A.TEXCOORD_0), 2));
    if (A.JOINTS_0 != null) { g.setAttribute('skinIndex', new THREE.BufferAttribute(arr(A.JOINTS_0), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(arr(A.WEIGHTS_0), 4)); }
    if (p.indices != null) g.setIndex(new THREE.BufferAttribute(arr(p.indices), 1));
    const mt = mats[p.material] || new THREE.MeshStandardMaterial();
    const m = (n.skin != null && A.JOINTS_0 != null) ? new THREE.SkinnedMesh(g, mt) : new THREE.Mesh(g, mt); m.frustumCulled = false; objs[i].add(m); meshes.push(m);
    if (m.isSkinnedMesh) { root.updateMatrixWorld(true); m.bind(skins[n.skin], m.matrixWorld); } }); });
  const clips = {}; (J.animations || []).forEach(a => { const tracks = [];
    a.channels.forEach(c => { const s = a.samplers[c.sampler], o = objs[c.target.node]; if (!o) return; const t = arr(s.input), v = arr(s.output), P = c.target.path;
      if (P === 'rotation') tracks.push(new THREE.QuaternionKeyframeTrack(o.uuid + '.quaternion', t, v)); else if (P === 'translation') tracks.push(new THREE.VectorKeyframeTrack(o.uuid + '.position', t, v)); else if (P === 'scale') tracks.push(new THREE.VectorKeyframeTrack(o.uuid + '.scale', t, v)); });
    clips[a.name] = new THREE.AnimationClip(a.name, -1, tracks); });
  return { root, objs, clips, meshes, find: nm => objs.find(o => o.name.startsWith(nm)) };
};

const RIGS = {
  ak: { v: 'AK_GLB_B64', file: 'js/ak_model.js', cam: 'Camera_', gun: 'Gun_', SC: 0.025, rx: true, RS: [0.034, 0.62, 1.5], FS: [0.034, 0.78, 15.7], MZ: [0.034, -1.2, 19.5], ady: -0.0045, adz: -0.28, fov: [68, 46] },
  sg: { v: 'SG_GLB_B64', file: 'js/sg_model.js', camPos: [10, 24, -5], gun: 'shotgun', SC: 0.01, RS: [0, 13.45, 28], FS: [0, 13.41, 75.5], MZ: [0, 10.3, 82.7], ady: -0.004, adz: -0.34, fov: [62, 44], shellT: 0.8,
    seg: { allanims: { Shot: [0, 1.13], Shell: [1.13, 2.93], Rack: [2.93, 4.23], Idle: [4.23, 5.33], Draw: [5.33, 6] } } }
};
GX.rigBuf = {};
GX.loadRig = (k, cb) => {
  const C = RIGS[k]; if (GX.rigBuf[k]) return cb(GX.rigBuf[k]);
  const W = GX['w' + k] = GX['w' + k] || []; W.push(cb); if (W.length > 1) return;
  const done = () => { const s = window[C.v]; if (!s) { GX['w' + k] = []; return; } const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); GX.rigBuf[k] = u.buffer; window[C.v] = null; GX['w' + k].forEach(f => f(GX.rigBuf[k])); GX['w' + k] = []; };
  if (window[C.v]) return done();
  const sc = document.createElement('script'); sc.src = C.file + '?v=' + (window.RINO_ASSETS || ''); sc.onload = done; sc.onerror = () => { GX['w' + k] = []; }; document.head.appendChild(sc);
};
function rigModel(k, buf){
  const C = RIGS[k], R = GX.glb(buf), w = new THREE.Group(), inner = R.root; inner.matrixAutoUpdate = false; w.add(inner);
  let cam = C.cam ? R.find(C.cam) : null; if (!cam) { cam = new THREE.Object3D(); cam.position.fromArray(C.camPos); cam.rotation.y = Math.PI; inner.add(cam); }
  const gun = R.find(C.gun), mixer = new THREE.AnimationMixer(inner), A = {};
  if (C.seg) { for (const cn in C.seg) { const clip = R.clips[cn]; if (!clip) continue; for (const nm in C.seg[cn]) { const [a, b] = C.seg[cn][nm]; A[nm] = mixer.clipAction(THREE.AnimationUtils.subclip(clip, nm, Math.round(a * 30), Math.round(b * 30), 30)); } } }
  else for (const n in R.clips) A[n] = mixer.clipAction(R.clips[n]);
  A.Idle.play();
  const SC = C.SC, base = new THREE.Matrix4().makeScale(SC, SC, SC); if (C.rx) base.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  const tmp = new THREE.Matrix4(), M = new THREE.Matrix4();
  const RS = new V3(...C.RS), FS = new V3(...C.FS), MZ = new V3(...C.MZ), UP = new V3(0, 1, 0);
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qa = new THREE.Quaternion(), ta = new V3(), sc1 = new V3(1, 1, 1), I = new THREE.Quaternion();
  const toW = (p, out) => out.copy(p).applyMatrix4(gun.matrixWorld).applyMatrix4(tmp.copy(w.matrixWorld).invert());
  const r = new V3(), f = new V3(), u = new V3(), d = new V3();
  w.userData.rig = { R, mixer, A, cam, gun, cur: 'Idle', inner, fov: C.fov, shellT: C.shellT, walkTS: A.Walk ? 1 : 1.7,
    play(name, fade, once, dur){ const a = A[name]; if (!a) return 0; for (const n in A) if (n !== name && A[n].isRunning()) A[n].fadeOut(fade || 0.1);
      const len = a.getClip().duration, ts = dur ? len / dur : 1;
      a.reset(); a.enabled = true; a.setEffectiveTimeScale(ts); a.setEffectiveWeight(1); if (once) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(THREE.LoopRepeat, Infinity); a.fadeIn(fade || 0.1).play(); this.cur = name; return len / ts; },
    update(dt, moving, ads){
      const W = A.Walk ? 'Walk' : 'Idle';
      if (this.cur !== 'Idle' && this.cur !== 'Walk') { const a = A[this.cur]; if (a.time >= a.getClip().duration - 0.001 || !a.isRunning()) this.play(moving ? W : 'Idle', 0.2); }
      else if (A.Walk) { if (moving && this.cur === 'Idle') this.play('Walk', 0.3); else if (!moving && this.cur === 'Walk') this.play('Idle', 0.3); }
      else A.Idle.setEffectiveTimeScale(moving ? 1.8 : 1);
      mixer.update(dt); inner.matrix.identity(); w.updateMatrixWorld(true);
      tmp.copy(inner.matrixWorld).invert().multiply(cam.matrixWorld); M.copy(tmp).invert().premultiply(base); inner.matrix.copy(M); w.updateMatrixWorld(true);
      if (ads > 0.001) {
        toW(RS, r); toW(FS, f); d.subVectors(f, r).normalize(); q.setFromUnitVectors(d, new V3(0, 0, -1));
        u.copy(UP).transformDirection(gun.matrixWorld).transformDirection(tmp.copy(w.matrixWorld).invert()).applyQuaternion(q); q2.setFromAxisAngle(new V3(0, 0, 1), -Math.atan2(-u.x, u.y)); q.premultiply(q2);
        ta.copy(r).applyQuaternion(q).negate().add(new V3(0, C.ady, C.adz));
        qa.slerpQuaternions(I, q, ads); M.compose(ta.multiplyScalar(ads), qa, sc1); inner.matrix.premultiply(M); w.updateMatrixWorld(true);
      }
      toW(MZ, w.userData.muzzle);
    } };
  w.userData.muzzle = new V3(); w.userData.sight = 0; w.userData.forend = null; w.userData.mag = [];
  w.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
  w.userData.rig.update(0, false, 0);
  return w;
}

class Shooter {
  constructor(canvas, ui, sfx){
    this.canvas = canvas; this.ui = ui; this.sfx = sfx; this.snd = new Snd(sfx);
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05; this.r.autoClear = false;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.cam = new THREE.PerspectiveCamera(72, 1, 0.05, 1400);
    this.vmScene = new THREE.Scene(); this.vmCam = new THREE.PerspectiveCamera(58, 1, 0.01, 5);
    this.vmScene.add(new THREE.HemisphereLight(0xffffff, 0x404030, 0.9)); const vl = new THREE.DirectionalLight(0xffffff, 1.6); vl.position.set(0.5, 1, 0.6); this.vmScene.add(vl);
    this.post = window.RinoPost ? new window.RinoPost(this.r, {}) : null;
    this.keys = {}; this.look = { x: 0, y: 0 }; this.ray = new THREE.Raycaster();
    this.running = false; this.paused = false;
    this.bind();
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize(){
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, (window.RINO_GFX && window.RINO_GFX.res) || (touch ? 1.25 : 1.6));
    this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.vmCam.aspect = w / h; this.vmCam.updateProjectionMatrix();
  }

  bind(){
    const K = this.keys;
    addEventListener('keydown', e => {
      if (!this.running) return; K[e.code] = true;
      if (this.paused || this.over) return;
      if (e.code === 'KeyR') this.reload(); if (e.code === 'KeyE') this.jam();
      if (e.code === 'Digit1') this.equip(0); if (e.code === 'Digit2') this.equip(1); if (e.code === 'KeyQ') this.equip(this.wi ? 0 : 1);
      if (e.code === 'KeyC' || e.code === 'ControlLeft') this.crouch = !this.crouch;
      if (e.code === 'Space') { this.jumpQ = true; e.preventDefault(); }
      if (e.code === 'KeyF') this.light && (this.light.visible = !this.light.visible);
    });
    addEventListener('keyup', e => { K[e.code] = false; });
    this.canvas.addEventListener('mousedown', e => {
      if (!this.running || this.paused || this.over || touch) return;
      if (document.pointerLockElement !== this.canvas) { this.lock(); return; }
      if (e.button === 0) this.trigger = true; if (e.button === 2) this.adsHeld = true;
    });
    addEventListener('mouseup', e => { if (e.button === 0) this.trigger = false; if (e.button === 2) this.adsHeld = false; });
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => { if (document.pointerLockElement === this.canvas && this.running && !this.paused) { this.look.x += e.movementX; this.look.y += e.movementY; } });
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== this.canvas && this.running && !this.over && !this.paused && !touch) this.ui.pause(); });
  }
  lock(){ try { const p = this.canvas.requestPointerLock && this.canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => { try { this.canvas.requestPointerLock(); } catch (e) {} }); } catch (e) {} }
  touchUI(){
    let T = document.getElementById('fpsCtl'); if (T) T.remove();
    if (!touch) return;
    T = document.createElement('div'); T.id = 'fpsCtl'; document.body.appendChild(T);
    T.innerHTML = '<div class="fz fl"><div class="fb"><i></i></div></div><div class="fz fr"></div>'
      + '<button class="fbtn ffire" data-a="fire">🔥</button><button class="fbtn fads" data-a="ads">🎯</button><button class="fbtn frel" data-a="rel">⟳</button>'
      + '<button class="fbtn fcr" data-a="cr">⇩</button><button class="fbtn fjump" data-a="jump">⤒</button><button class="fbtn fsw" data-a="sw">⇄</button><button class="fbtn ffire2" data-a="fire">🔥</button>' + (this.m && this.m.scene === 'road' ? '<button class="fbtn few" data-a="ew">📡</button><button class="fbtn fdr" data-a="dr">⟲</button>' : '');
    const L = T.querySelector('.fl'), base = L.querySelector('.fb'), knob = base.firstChild; let lid = null, ox = 0, oy = 0;
    L.addEventListener('pointerdown', e => { lid = e.pointerId; ox = e.clientX; oy = e.clientY; base.style.left = ox + 'px'; base.style.top = oy + 'px'; base.style.opacity = 1; L.setPointerCapture(lid); });
    L.addEventListener('pointermove', e => { if (e.pointerId !== lid) return; let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy); if (l > 55) { dx *= 55 / l; dy *= 55 / l; } knob.style.transform = `translate(${dx}px,${dy}px)`; this.tmove = { x: dx / 55, y: dy / 55 }; });
    const lu = e => { if (e.pointerId !== lid) return; lid = null; knob.style.transform = ''; this.tmove = null; base.style.opacity = 0.35; }; L.addEventListener('pointerup', lu); L.addEventListener('pointercancel', lu);
    const look = new Map();
    const lookStart = (e) => look.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const lookMove = (e) => { const p = look.get(e.pointerId); if (!p) return; this.look.x += (e.clientX - p.x) * 1.6; this.look.y += (e.clientY - p.y) * 1.6; p.x = e.clientX; p.y = e.clientY; };
    const lookEnd = (e) => look.delete(e.pointerId);
    const R = T.querySelector('.fr'); R.addEventListener('pointerdown', e => { lookStart(e); R.setPointerCapture(e.pointerId); }); R.addEventListener('pointermove', lookMove); R.addEventListener('pointerup', lookEnd); R.addEventListener('pointercancel', lookEnd);
    T.querySelectorAll('.fbtn').forEach(b => {
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); const a = b.dataset.a;
        if (a === 'fire') { this.trigger = true; lookStart(e); b.setPointerCapture(e.pointerId); }
        if (a === 'ads') { this.adsToggle = !this.adsToggle; b.classList.toggle('lock', this.adsToggle); }
        if (a === 'rel') this.reload(); if (a === 'cr') this.crouch = !this.crouch; if (a === 'jump') this.jumpQ = true; if (a === 'sw') this.equip(this.wi ? 0 : 1); if (a === 'ew') this.jam(); if (a === 'dr') this.turnNearest(); });
      b.addEventListener('pointermove', e => { if (b.dataset.a === 'fire') lookMove(e); });
      const up = e => { b.classList.remove('on'); if (b.dataset.a === 'fire') { this.trigger = false; lookEnd(e); } }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
  }

  start(m, o){
    this.stop(true);
    texInit(); texInitS(); this.snd.s = this.sfx;
    this.m = m; this.o = o || {}; this.sens = (this.o.sens || 1) * 0.0022; this.inv = this.o.invert ? -1 : 1;
    const E = ENVS[m.env] || ENVS.summer; this.E = E;
    const sc = this.scene = new THREE.Scene();
    sc.background = new THREE.Color(E.hor); sc.fog = new THREE.Fog(E.fog, 60, m.fogFar || 700);
    GX.init(); const hd = (m.env || 'summer') === 'summer' || m.env === 'autumn'; this.sunD = hd ? new V3(0.543, 0.745, 0.388) : new V3(...E.sunDir).normalize(); const sd0 = this.sunD; const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), GX.skyMat(E, sd0)); sky.renderOrder = -1; this.sky = sky;
    sc.add(sky);
    sc.add(new THREE.HemisphereLight(E.hemi[0], E.hemi[1], E.hemi[2] * 0.85));
    const sun = this.sun = new THREE.DirectionalLight(E.sun[0], E.sun[1]); const sd = sd0; sun.position.copy(sd).multiplyScalar(80); sc.add(sun); sc.add(sun.target);
    const gfx = this.o.gfx || {}; this.r.shadowMap.enabled = gfx.shadows !== 0;
    if (this.r.shadowMap.enabled) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = -45; c.right = 45; c.top = 45; c.bottom = -45; c.near = 1; c.far = 260; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; }
    const gq = gfx.fx == null ? 2 : gfx.fx; this.gq = gq;
    if (this.post) { this.post.q.ao = gq >= 2 && !touch; this.post.q.aa = gfx.aa !== false; this.post.w = 0; }
    try { if (this.envTex) this.envTex.dispose(); this.envTex = GX.env(this.r, E, sd0); sc.environment = this.envTex; sc.environmentIntensity = 0.55; this.vmScene.environment = this.envTex; this.vmScene.environmentIntensity = 0.9; } catch (e) {}
    this.fx = new Fx(sc); this.fx.q = 1;
    this.boxes = []; this.targets = []; this.drones = []; this.holes = []; this.tracers = []; this.parts = [];
    this.wave = null; this.truck = null; this.gates = null; this.msgAt = null; this.finishZ = null; this.area = null; this.light = null;

    const gt = (window.Look && window.Look.tex.ground) ? window.Look.tex.ground.clone() : null; if (gt) { gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(220, 220); gt.needsUpdate = true; }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshStandardMaterial({ color: new THREE.Color(E.g.a).lerp(new THREE.Color(0x6e6a44), 0.62), map: gt, roughness: 1, normalMap: (() => { const n = GX.groundN.clone(); n.repeat.set(600, 600); n.needsUpdate = true; return n; })(), normalScale: new THREE.Vector2(0.8, 0.8) })); if (GX.macro) ground.material.onBeforeCompile = sh => { sh.uniforms.macro = { value: GX.macro }; sh.fragmentShader = 'uniform sampler2D macro;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n vec3 mc = texture2D(macro, vMapUv / 37.).rgb; diffuseColor.rgb *= mc * 1.5;'); };
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; sc.add(ground);
    const n0 = sc.children.length;
    if (window.Look && window.Look.clouds) try { window.Look.clouds(sc, E, new V3(0, 0, -200), 700); } catch (e) {}
    this.cloudObjs = sc.children.slice(n0);
    if (hd) GX.hdri(this.r, tex => { if (this.scene !== sc) return; sc.background = tex; sc.backgroundIntensity = 0.85; this.sky.visible = false; this.cloudObjs.forEach(o => o.visible = false); sc.environment = GX.hdriEnv; sc.environmentIntensity = 0.6; this.vmScene.environment = GX.hdriEnv; });

    this.p = { pos: new V3(...(m.spawn || [0, 0, 0])), vel: new V3(), yaw: m.yaw || 0, pitch: 0, h: 1.68, ground: 0, hp: 100 };
    this.crouch = false; this.trigger = false; this.adsHeld = false; this.adsToggle = false; this.ads = 0; this.bob = 0; this.kick = 0; this.recoil = { p: 0, y: 0 };
    this.t = 0; this.shots = 0; this.hits = 0; this.score = 0; this.kills = 0; this.civHits = 0; this.dmgTaken = 0; this.downs = 0; this.need = m.need || 0; this.over = false; this.msgT = 0; this.stage = 0; this.hurtT = 0; this.ew = { cd: 0, on: 0 }; this.coachSeen = {}; this.coachQ = []; this.coachT = 0; this.missRun = 0; this.popMiss = 0; this.burst = 0;

    ({ range: () => this.buildRange(), road: () => this.buildRoad(), house: () => this.buildHouse(), course: () => this.buildCourse() })[m.scene || 'range']();
    (m.trees || []).forEach(([x, z, n]) => this.trees(x, z, n));
    this.grass = null; this.motes = null;
    if (gq > 0 && !m.night) {
      const sc0 = m.scene || 'range', L = m.length || 220, W = 2.5;
      const area = { range: () => [(Math.random() - 0.5) * 80, -2 - Math.pow(Math.random(), 1.6) * 260], road: () => { const x = 6 + Math.random() * 24; return [Math.random() < 0.5 ? -x : x, 40 - Math.pow(Math.random(), 1.3) * 200]; },
        course: () => { const x = W + 0.5 + Math.random() * 22; return [Math.random() < 0.5 ? -x : x, 4 - Math.random() * (L + 10)]; }, house: () => { const p0 = m.spawn || [0, 0, 0]; return [p0[0] + (Math.random() - 0.5) * 80, p0[2] + (Math.random() - 0.5) * 80]; } }[sc0];
      const tg = this.targets.map(t => t.g.position);
      const place = () => { const [x, z] = area(); if (sc0 === 'range' && Math.abs(x) < 17) return null; for (const b of this.boxes) if (x > b.x0 - 0.4 && x < b.x1 + 0.4 && z > b.z0 - 0.4 && z < b.z1 + 0.4) return null; for (const q of tg) if (Math.abs(q.x - x) < 1.3 && Math.abs(q.z - z) < 1.3) return null; return [x, z]; };
      const n = Math.round((gq >= 2 ? 16000 : 6000) * (touch ? 0.5 : 1) * ((window.RINO_GFX && window.RINO_GFX.res > 1.1) ? 1.4 : 1));
      if (area) try { this.grass = GX.grassField(n, place, E); sc.add(this.grass); } catch (e) {}
      if (E.sun[1] >= 1) { this.motes = GX.motes(); sc.add(this.motes); }
    }

    this.weap = (m.weapons || ['ak']).map(k => ({ k, d: WEAP[k], ammo: m.ammo != null ? Math.min(WEAP[k].mag, m.ammo) : WEAP[k].mag, reserve: m.ammo != null ? Math.max(0, m.ammo - WEAP[k].mag) : Infinity, model: gunModel(k), busy: 0, cool: 0, pump: 0 }));
    this.vm = new THREE.Group(); this.vmScene.add(this.vm); this.weap.forEach(w => { w.model.visible = false; this.vm.add(w.model); });
    const vmg = this.vm; ['ak', 'sg'].forEach(k => { if (!this.weap.some(w => w.k === k)) return; GX.loadRig(k, buf => { if (this.vm !== vmg) return; let nm; try { nm = rigModel(k, buf); } catch (e) { console.error(e); return; }
      this.vmScene.environmentIntensity = 0.35; this.weap.forEach(w => { if (w.k !== k || w.model.userData.rig) return; const vis = w.model.visible; vmg.remove(w.model); w.model = nm; nm.visible = vis; vmg.add(nm); }); }); });
    this.flashS = new THREE.Sprite(new THREE.SpriteMaterial({ map: CT.flash, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.flashS.visible = false; this.vmScene.add(this.flashS);
    this.mlight = new THREE.PointLight(0xffb060, 0, 12, 2); sc.add(this.mlight);
    if (m.night) { this.light = new THREE.SpotLight(0xfff2d8, 30, 60, 0.35, 0.5, 1.2); sc.add(this.light); sc.add(this.light.target); }
    this.wi = -1; this.equip(0, true);
    this.hud(); this.touchUI();
    this.canvas.hidden = false; this.running = true; this.paused = false; this.last = performance.now();
    if (!touch) this.lock();
    this.msg(m.startMsg || 'ВПЕРЕД!', 1.6);
    this.lastBeep = 0;
    const loop = (now) => { if (!this.running) return; this.raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; if (this.paused || document.hidden) return; try { this.update(dt); } catch (e) { if (!this.errLog) { this.errLog = 1; console.error(e); } } this.render(); };
    this.raf = requestAnimationFrame(loop);
  }
  stop(silent){
    this.running = false; cancelAnimationFrame(this.raf);
    (this.drones || []).forEach(d => d.snd && d.snd.stop()); this.drones = [];
    if (this.scene) { this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); this.scene = null; }
    if (this.vm) { this.vmScene.remove(this.vm); this.vm = null; } if (this.flashS) { this.vmScene.remove(this.flashS); this.flashS = null; }
    ['fpsHud', 'fpsCtl'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); });
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.canvas.hidden = true;
  }
  pause(v){ this.paused = v; if (!v) { this.last = performance.now(); if (!touch) this.lock(); } else { this.trigger = false; if (document.pointerLockElement === this.canvas) document.exitPointerLock(); } (this.drones || []).forEach(d => d.snd && (d.snd.g.gain.value = 0)); }
  addBox(x0, x1, y0, y1, z0, z1, mat, solid){
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); b.castShadow = true; b.receiveShadow = true; this.scene.add(b);
    if (solid !== false) this.boxes.push({ x0, x1, y0, y1, z0, z1, mesh: b });
    return b;
  }
  mat(kind, w, h){
    const L = window.Look && window.Look.tex, map = L && L[kind] ? L[kind].clone() : null;
    if (map) { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(Math.max(1, w / 2.5), Math.max(1, h / 2.5)); map.needsUpdate = true; }
    const col = { plaster: 0xf2ede2, wood: 0xa07850, bags: 0xb8a77a, ground: 0x8a7556, rust: 0x9a6a46 }[kind] || 0xcccccc;
    return new THREE.MeshStandardMaterial({ map, color: col, roughness: 0.95 });
  }
  trees(x, z, n){
    if (!window.Props) return; const names = ['tree_small', 'tree_wide', 'bush1', 'tree_small'].filter(k => window.Props.has(k));
    for (let i = 0; i < n; i++) { const k = names[i % names.length]; const t = window.Props.make(k); if (!t) continue; t.position.set(x + (Math.random() - 0.5) * 30, 0, z + (Math.random() - 0.5) * 30); t.rotation.y = Math.random() * 6; t.scale.setScalar(0.9 + Math.random() * 0.5); this.scene.add(t); }
  }
  sign(text, x, z, y){ const s = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshBasicMaterial({ map: CT.sign(text) })); s.position.set(x, y || 1.2, z); this.scene.add(s); const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, y || 1.2, 0.06), new THREE.MeshStandardMaterial({ color: 0x5a4a3a })); p.position.set(x, (y || 1.2) / 2, z - 0.03); this.scene.add(p); }

  buildRange(){
    const m = this.m, wood = this.mat('wood', 4, 1), bags = this.mat('bags', 4, 1), earth = new THREE.MeshStandardMaterial({ color: 0x6d5a40, roughness: 1, map: window.Look && window.Look.tex.ground });
    this.addBox(-12, 12, 0, 0.05, -1.2, 1.2, new THREE.MeshStandardMaterial({ color: 0x9a9184, roughness: 1 }), false);
    this.addBox(-12, 12, 0, 0.55, -1.6, -1.3, bags);
    for (let x = -10; x <= 10; x += 4) { this.addBox(x - 0.6, x + 0.6, 0, 0.45, -1.15, -0.75, wood); }
    this.addBox(-14, 14, 0, 4, 1.3, 1.6, wood, false);
    this.addBox(-14, -12.5, 0, 2.4, -2, 2, wood); this.addBox(12.5, 14, 0, 2.4, -2, 2, wood);
    this.addBox(-60, 60, 0, 8, -340, -325, earth, false);
    this.addBox(-62, -55, 0, 3, -330, 0, earth, false); this.addBox(55, 62, 0, 3, -330, 0, earth, false);
    [25, 50, 100, 200, 300].forEach(d => { this.sign(d + ' м', -16, -d); this.sign(d + ' м', 16, -d); });
    this.boxes.push({ x0: -12, x1: 12, y0: 0, y1: 3, z0: -1.25, z1: -1.2, invis: true }, { x0: -12, x1: 12, y0: 0, y1: 3, z0: 1.25, z1: 1.3, invis: true });
    this.p.pos.set(0, 0, 0.3);
    (m.targets || []).forEach(t => this.addTarget(t));
    this.trees(-90, -120, 10); this.trees(90, -150, 10); this.trees(-80, -260, 8); this.trees(85, -280, 8);
  }

  buildRoad(){
    GX.init(); const sc = this.scene, L = window.Look && window.Look.tex;
    if (!GX.asph) { const W = 256, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H);
      for (let i = 0; i < W * H; i++) { const v = 58 + Math.random() * 26; im.data[i * 4] = v; im.data[i * 4 + 1] = v; im.data[i * 4 + 2] = v + 2; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0);
      g.fillStyle = 'rgba(120,118,110,.18)'; [[0.22, 0.12], [0.7, 0.12]].forEach(([x, w]) => g.fillRect(x * W, 0, w * W, H));
      for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(20,20,22,' + (0.1 + Math.random() * 0.15) + ')'; g.beginPath(); g.ellipse(Math.random() * W, Math.random() * H, 15 + Math.random() * 40, 25 + Math.random() * 70, Math.random(), 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(12,12,12,.7)'; for (let i = 0; i < 26; i++) { g.lineWidth = 0.6 + Math.random() * 1.4; g.beginPath(); let x = Math.random() * W, y = Math.random() * H; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.3) * 26; g.lineTo(x, y); } g.stroke(); }
      for (let i = 0; i < 4; i++) { const x = Math.random() * W, y = Math.random() * H, r = 8 + Math.random() * 14, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(10,10,10,.9)'); gr.addColorStop(1, 'rgba(10,10,10,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      GX.asph = new THREE.CanvasTexture(c); GX.asph.colorSpace = THREE.SRGBColorSpace; GX.asph.wrapS = GX.asph.wrapT = THREE.RepeatWrapping; GX.asph.anisotropy = 8; }
    const at = GX.asph.clone(); at.needsUpdate = true; at.repeat.set(1, 1600 / 28); const an = GX.groundN.clone(); an.needsUpdate = true; an.repeat.set(3, 600);
    const asph = new THREE.MeshStandardMaterial({ map: at, normalMap: an, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.92 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(7, 1600), asph); road.rotation.x = -Math.PI / 2; road.position.y = 0.02; road.receiveShadow = true; sc.add(road);
    const grav = new THREE.MeshStandardMaterial({ color: 0x8a7f6a, roughness: 1, map: L && L.ground ? (() => { const t = L.ground.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 500); t.needsUpdate = true; return t; })() : null });
    [-1, 1].forEach(k => { const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1600), grav); sh.rotation.x = -Math.PI / 2; sh.position.set(k * 4.6, 0.012, 0); sh.receiveShadow = true; sc.add(sh);
      const el = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 1600), new THREE.MeshBasicMaterial({ color: 0xcfcbbb })); el.rotation.x = -Math.PI / 2; el.position.set(k * 3.2, 0.03, 0); sc.add(el); });
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 }), wireM = new THREE.LineBasicMaterial({ color: 0x1a1a1a });
    let prev = null; for (let z = -420; z <= 420; z += 42) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 8, 8), wood); pole.position.set(13, 4, z); pole.castShadow = true; sc.add(pole); const cb = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.1), wood); cb.position.set(13, 7.6, z); sc.add(cb);
      if (prev != null) [-0.7, 0, 0.7].forEach(dx => { const pts = []; for (let i = 0; i <= 8; i++) { const f = i / 8; pts.push(new V3(13 + dx, 7.65 - Math.sin(f * Math.PI) * 0.6, prev + (z - prev) * f)); } sc.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireM)); });
      prev = z; }
    if (!GX.net) { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = 'rgba(46,52,34,.3)'; g.fillRect(0, 0, 32, 32); g.strokeStyle = 'rgba(38,42,30,1)'; g.lineWidth = 3; for (let i = 0; i <= 32; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); } GX.net = new THREE.CanvasTexture(c); GX.net.wrapS = GX.net.wrapT = THREE.RepeatWrapping; }
    { const z0 = -48, z1 = -190, len = z0 - z1, mid = (z0 + z1) / 2, nt = GX.net.clone(); nt.needsUpdate = true; nt.repeat.set(len / 0.35, 5.6 / 0.35); const nm = new THREE.MeshLambertMaterial({ map: nt, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
      [-1, 1].forEach(k => { const w = new THREE.Mesh(new THREE.PlaneGeometry(len, 5.6), nm); w.rotation.y = Math.PI / 2; w.position.set(k * 5.4, 2.8, mid); sc.add(w); });
      const nt2 = GX.net.clone(); nt2.needsUpdate = true; nt2.repeat.set(10.8 / 0.35, len / 0.35); const roof = new THREE.Mesh(new THREE.PlaneGeometry(10.8, len), new THREE.MeshLambertMaterial({ map: nt2, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide })); roof.rotation.x = -Math.PI / 2; roof.position.set(0, 5.6, mid); sc.add(roof);
      for (let z = z0; z >= z1; z -= 7) [-1, 1].forEach(k => { const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 5.7, 6), wood); p2.position.set(k * 5.4, 2.85, z); sc.add(p2); }); }
    const P2 = window.Props, put = (n, x, z, ry, len) => { if (!P2 || !P2.has(n)) return; const o = P2.make(n), b = P2.size(n), sz = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) || 1; o.scale.setScalar(len / sz); o.position.set(x, 0, z); o.rotation.y = ry; o.traverse(q => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } }); sc.add(o); return o; };
    put('car_wreck', -9.5, -34, 0.4, 4.3); put('car_wreck', 10.5, 62, 2.6, 4.3); put('vaz', -11, 95, 1.2, 4.1);
    [[-4.6, -14], [4.8, -16], [-5.2, 18], [5, 21]].forEach(([x, z], i) => put('hedgehog', x, z, i, 1.6));
    if (L && L.scorch) [[-14, -20], [16, 8], [-20, 40], [12, -70], [-17, -110], [24, -40]].forEach(([x, z]) => { const r = 2 + Math.random() * 2.5, c = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshLambertMaterial({ map: L.scorch, transparent: true, depthWrite: false })); c.rotation.x = -Math.PI / 2; c.position.set(x, 0.025, z); sc.add(c); });
    { const bags = this.mat('bags', 4, 1); this.addBox(-7.6, -6.4, 0, 0.95, -3, 3, bags); this.addBox(-7.6, -5.2, 0, 0.95, 3, 4, bags); }
    for (let z = -790; z < 800; z += 12) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 5), new THREE.MeshBasicMaterial({ color: 0xd8d4c4 })); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.03, z); this.scene.add(l); }
    for (let k = -1; k <= 1; k += 2) for (let z = -700; z < 700; z += 9) { const t = window.Props && window.Props.make(['tree_small', 'tree_wide', 'tree_small'][Math.abs(z / 9 | 0) % 3]); if (!t) break; t.position.set(k * (22 + Math.random() * 6), 0, z + Math.random() * 4); t.rotation.y = Math.random() * 6; t.scale.setScalar(1 + Math.random() * 0.4); this.scene.add(t); }
    if (this.m.truck && !GX.cross) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.clearRect(0, 0, 128, 128); x.fillStyle = 'rgba(245,245,240,.92)'; x.fillRect(52, 18, 24, 92); x.fillRect(18, 52, 92, 24); GX.cross = new THREE.CanvasTexture(c); GX.cross.colorSpace = THREE.SRGBColorSpace; }
    if (this.m.truck) { const v = makeVehicle('truck'); const g = v.g || v; const zt = window.Look && window.Look.tex.z, cm = new THREE.MeshStandardMaterial({ map: GX.cross, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
      g.traverse(o => { if (o.isMesh && o.material && o.material.map && o.material.map === zt) o.material = cm; }); g.position.set(1.8, 0, -6); g.rotation.y = Math.PI / 2; g.traverse(o => { if (o.isMesh) { o.castShadow = true; } }); this.scene.add(g); this.truck = { pos: new V3(1.8, 1.4, -6), hp: this.m.truckHp || 2, hp0: this.m.truckHp || 2, g }; this.boxes.push({ x0: 0.5, x1: 3.1, y0: 0, y1: 2.8, z0: -9.6, z1: -2.4 }); }
    this.p.pos.set(-1.5, 0, 0); this.area = { x0: -9, x1: 9, z0: -25, z1: 25 };
    this.wave = { left: this.m.drones || 5, live: 0, next: 2.5 };
  }

  buildHouse(){
    const map = this.m.map, H = 2.8, wall = new THREE.MeshStandardMaterial({ color: 0xcfc6b4, roughness: 0.95 }), half = new THREE.MeshStandardMaterial({ color: 0xb8ae9a, roughness: 0.95 });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(map[0].length, map.length), new THREE.MeshStandardMaterial({ color: 0x8b8378, roughness: 1, map: window.Look && window.Look.tex.plaster })); fl.rotation.x = -Math.PI / 2; fl.position.set(map[0].length / 2, 0.03, map.length / 2); fl.receiveShadow = true; this.scene.add(fl);
    map.forEach((row, z) => {
      let x = 0;
      while (x < row.length) {
        const ch = row[x];
        if (ch === '#' || ch === 'W') { let e = x; while (e < row.length && row[e] === ch) e++; if (ch === '#') this.addBox(x, e, 0, H, z, z + 1, wall); else { this.addBox(x, e, 0, 1, z, z + 1, half); this.addBox(x, e, 2.2, H, z, z + 1, half, false); } x = e; continue; }
        if (ch === 'S') this.p.pos.set(x + 0.5, 0, z + 0.5);
        if (ch === 'E' || ch === 'C') this.addTarget({ t: ch === 'E' ? 'enemy' : 'civil', x: x + 0.5, z: z + 0.5, cqb: true });
        x++;
      }
    });
    for (let z = 0; z < map.length; z++) for (let x = 0; x < map[0].length; x++) if (map[z][x] === 'D') { const vert = map[z][x - 1] === '#' || map[z][x + 1] === '#'; const beam = vert ? this.addBox(x, x + 1, 2.1, H, z + 0.35, z + 0.65, wall, false) : this.addBox(x + 0.35, x + 0.65, 2.1, H, z, z + 1, wall, false); }
    this.trees(-20, 10, 6); this.trees(map[0].length + 20, 10, 6);
    if (this.m.yaw != null) this.p.yaw = this.m.yaw;
  }

  buildCourse(){
    const m = this.m, wood = this.mat('wood', 3, 1), tape = new THREE.MeshStandardMaterial({ color: 0xc7a23a }), W = 2.5;
    const len = m.length || 220;
    this.addBox(-W - 0.2, -W, 0, 1.1, -len, 4, tape); this.addBox(W, W + 0.2, 0, 1.1, -len, 4, tape);
    this.boxes.push({ x0: -W - 0.2, x1: -W, y0: 0, y1: 6, z0: -len, z1: 4, invis: true }, { x0: W, x1: W + 0.2, y0: 0, y1: 6, z0: -len, z1: 4, invis: true }, { x0: -W, x1: W, y0: 0, y1: 6, z0: 4, z1: 4.4, invis: true });
    const path = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, len + 4), new THREE.MeshStandardMaterial({ color: 0x8a7556, roughness: 1, map: window.Look && window.Look.tex.ground })); path.rotation.x = -Math.PI / 2; path.position.set(0, 0.02, -len / 2 + 2); path.receiveShadow = true; this.scene.add(path);
    this.gates = [];
    (m.items || []).forEach(it => {
      const z = -it.z;
      if (it.t === 'wall') this.addBox(-W, W, 0, it.h || 0.9, z - 0.2, z + 0.2, wood);
      else if (it.t === 'bar') { const bh = it.h || 1.3; this.addBox(-W, W, bh, bh + 0.25, z - 0.15, z + 0.15, tape); this.addBox(-W, -W + 0.15, 0, bh, z - 0.1, z + 0.1, wood); this.addBox(W - 0.15, W, 0, bh, z - 0.1, z + 0.1, wood); this.msgAt = this.msgAt || []; this.msgAt.push({ z, t: '⇩ ПРИСІДАЙ (C)' }); }
      else if (it.t === 'window') { this.addBox(-W, -0.6, 0, 2.8, z - 0.15, z + 0.15, wood); this.addBox(0.6, W, 0, 2.8, z - 0.15, z + 0.15, wood); this.addBox(-0.6, 0.6, 0, 0.7, z - 0.15, z + 0.15, wood); this.msgAt = this.msgAt || []; this.msgAt.push({ z: z + 4, t: '⤒ СТРИБАЙ У ВІКНО (ПРОБІЛ)' }); }
      else if (it.t === 'zig') { [-1, 1, -1, 1].forEach((s, k) => this.addBox(s < 0 ? -W : -W + 1.6 + 0.0, s < 0 ? W - 1.6 : W, 0, 1.6, z - k * 4 - 0.15, z - k * 4 + 0.15, wood)); }
      else if (it.t === 'station') {
        const gate = this.addBox(-W, W, 0, 2.2, z - 0.15, z + 0.15, new THREE.MeshStandardMaterial({ color: 0xc8302a, transparent: true, opacity: 0.7 }));
        const G = { z, box: this.boxes[this.boxes.length - 1], mesh: gate, targets: [] }; G.box.gate = true;
        (it.targets || []).forEach(t => { const T = this.addTarget(Object.assign({}, t, { z: -(it.z + t.d), station: G })); G.targets.push(T); });
        this.gates.push(G);
        this.sign('ВОГНЕВИЙ РУБІЖ', -W + 0.7, z + 2, 1.5);
      }
      else if (it.t === 'finish') { this.finishZ = z; const f = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, 0.6), new THREE.MeshBasicMaterial({ color: 0xffffff })); f.rotation.x = -Math.PI / 2; f.position.set(0, 0.04, z); this.scene.add(f); this.sign('ФІНІШ', W + 1, z, 2); }
    });
    if (m.drones) this.wave = { left: m.drones, live: 0, next: 1e9 };
    this.p.pos.set(0, 0, 2); this.p.yaw = 0;
    this.trees(-30, -60, 12); this.trees(30, -120, 12); this.trees(-30, -180, 10);
  }

  addTarget(d){
    const sc = this.scene, T = { d, kind: d.t, alive: true, up: d.t === 'steel' || (!d.pop && !d.cqb), upT: 0 };
    const g = new THREE.Group(); g.position.set(d.x || 0, 0, d.z); sc.add(g); T.g = g;
    if (d.t === 'steel') {
      const r = d.r || 0.22, post = new THREE.Mesh(new THREE.BoxGeometry(0.05, (d.y || 1.2), 0.05), new THREE.MeshStandardMaterial({ color: 0x555555 })); post.position.y = (d.y || 1.2) / 2; g.add(post);
      const pl = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshStandardMaterial({ map: CT.steel, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide })); pl.position.y = (d.y || 1.2) + r * 0.9; g.add(pl); pl.castShadow = true;
      T.hit = [pl]; T.plate = pl;
    } else {
      const kind = d.t === 'enemy' ? 'enemy' : d.t === 'civil' ? 'civil' : 'paper', hgt = d.t === 'chest' ? 0.9 : 1.75, wdt = hgt * 0.5;
      const pivot = new THREE.Group(); g.add(pivot); T.pivot = pivot;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(wdt, hgt), new THREE.MeshStandardMaterial({ map: CT[kind], transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }));
      face.position.y = hgt / 2 + (d.t === 'chest' ? 0.3 : 0); face.castShadow = true; pivot.add(face); face.userData.kind = kind; T.hit = [face]; T.face = face; T.h = hgt;
      if (!d.cqb && Math.abs(d.z || 0) >= 90) { const bd = new THREE.Mesh(new THREE.PlaneGeometry(wdt * 1.9, hgt * 1.15), new THREE.MeshStandardMaterial({ color: 0xf2eee2, roughness: 1, emissive: 0x2a2822, side: THREE.DoubleSide })); bd.position.set(0, face.position.y, -0.015); pivot.add(bd); }
      const stand = new THREE.Mesh(new THREE.BoxGeometry(wdt * 0.7, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: 0x6b4a2a })); stand.position.y = 0.04; g.add(stand);
      if (d.move) { T.move = d.move; T.ph = Math.random() * 6; }
      if (!T.up) pivot.rotation.x = -Math.PI / 2;
      g.rotation.y = d.ry != null ? d.ry : 0;
      const ts = this.m.tsize || 1; if (ts > 1 && !d.cqb && Math.abs(d.z || 0) >= 90) { g.scale.setScalar(ts); T.h = hgt * ts; }
    }
    T.hit.forEach(h => h.userData.T = T);
    this.targets.push(T); return T;
  }

  spawnDrone(){
    const m = this.m, P = this.p.pos, sec = m.sector || [-0.6, 0.6], a = this.p.yaw0 != null ? 0 : 0;
    const ang = (m.around ? Math.random() * 6.28 : -Math.PI / 2 + sec[0] + Math.random() * (sec[1] - sec[0])) + a;
    const dist = 140 + Math.random() * 80, pos = new V3(P.x + Math.cos(ang) * dist, 12 + Math.random() * 18, P.z + Math.sin(ang) * dist);
    let g; if (window.Props && window.Props.has('efpv')) { g = window.Props.make('efpv'); const s = window.Props.size('efpv'); const span = Math.max(s.max.x - s.min.x, s.max.z - s.min.z); g.scale.setScalar(0.55 / span); }
    else { g = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.4), new THREE.MeshStandardMaterial({ color: 0x222222 })); }
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2a1a })); const wrap = new THREE.Group(); wrap.add(g); wrap.add(led); led.position.y = 0.08;
    wrap.position.copy(pos); this.scene.add(wrap);
    const tgtTruck = this.truck && this.truck.hp > 0 && Math.random() < (m.truckBias || 0.35);
    const D = { g: wrap, led, pos, vel: new V3(), speed: (m.dspeed || [15, 20])[0] + Math.random() * ((m.dspeed || [15, 20])[1] - (m.dspeed || [15, 20])[0]), ph: Math.random() * 6, alive: true, truck: tgtTruck, snd: this.snd.buzz(), t: 0 };
    this.drones.push(D); this.wave.live++; this.wave.left--;
  }
  droneStep(D, dt){
    if (!D.alive) {
      if (D.gone) return;
      if (!D.landed) {
        D.vel.y -= 9.8 * dt; D.vel.multiplyScalar(1 - Math.min(0.5, dt * 0.6)); D.pos.addScaledVector(D.vel, dt);
        if (D.spin) { D.g.rotation.x += D.spin.x * dt; D.g.rotation.y += D.spin.y * dt; D.g.rotation.z += D.spin.z * dt; }
        D.g.position.copy(D.pos); D.smk = (D.smk || 0) - dt;
        if (D.smk <= 0) { D.smk = 0.045; this.fx.sprite(TEX.smoke, D.pos.clone(), { size: 0.5, v: new V3(0, 0.4, 0), life: 1.3, grow: 2.2, op: 0.55 }); if (Math.random() < 0.35) this.fx.sprite(TEX.spark, D.pos.clone(), { size: 0.18, life: 0.07, add: true }); }
        const gy = 0.06; if (D.pos.y <= gy) { D.pos.y = gy; D.landed = true; D.vel.set(0, 0, 0); D.g.position.copy(D.pos); D.g.rotation.set((Math.random() - 0.5) * 0.25, Math.random() * 6.28, (Math.random() - 0.5) * 0.25); D.led.visible = false;
          for (let i = 0; i < 5; i++) this.fx.sprite(TEX.dust, D.pos.clone(), { size: 1, v: new V3(Math.random() - 0.5, 0.25, Math.random() - 0.5).multiplyScalar(3), life: 0.9, grow: 2, op: 0.6, drag: 2 });
          this.fx.sprite(TEX.spark, D.pos.clone().setY(0.2), { size: 0.5, life: 0.1, add: true }); D.wreckT = 6; }
      } else if (D.wreckT > 0) { D.wreckT -= dt; D.smk = (D.smk || 0) - dt; if (D.smk <= 0) { D.smk = 0.35; this.fx.sprite(TEX.smoke, D.pos.clone().setY(0.15), { size: 0.6, v: new V3(0.15, 0.5, 0), life: 2.2, grow: 2.5, op: 0.35 * Math.min(1, D.wreckT / 3) }); } }
      return;
    }
    D.t += dt;
    const head = D.truck ? this.truck.pos : new V3(this.p.pos.x, this.p.pos.y + this.eyeH() - 0.2, this.p.pos.z);
    const to = head.clone().sub(D.pos), dist = to.length();
    const dive = dist < 38;
    const want = to.clone().normalize();
    if (!dive) { const side = new V3(-want.z, 0, want.x); want.addScaledVector(side, Math.sin(D.t * 1.7 + D.ph) * 0.45); want.y += (Math.max(8, dist * 0.12) - D.pos.y) * 0.04; want.normalize(); }
    const jam = this.ew && this.ew.on > 0 && dist < 200;
    if (jam) { const jp = D.jamPh != null ? D.jamPh : (D.jamPh = D.ph || 0); want.set(Math.sin(this.t * 1.3 + jp), -0.25, Math.cos(this.t * 1.1 + jp)).normalize(); D.led.visible = false; }
    const sp = D.speed * (dive ? 1.25 : 1) * (jam ? 0.3 : 1);
    D.vel.lerp(want.multiplyScalar(sp), Math.min(1, dt * (dive ? 3.5 : 1.6)));
    D.pos.addScaledVector(D.vel, dt); D.g.position.copy(D.pos);
    D.g.lookAt(D.pos.clone().add(D.vel)); D.g.rotateX(-0.5);
    D.led.visible = Math.sin(this.t * 14 + D.ph) > 0;
    if (D.snd) { const k = clamp(1 - dist / 180, 0, 1); D.snd.g.gain.value = 0.02 + k * k * 0.22; const f = 190 + sp * 3 + (dive ? 60 : 0); D.snd.o.frequency.value = f; D.snd.o2.frequency.value = f * 1.015;
      if (D.snd.p) { const rel = D.pos.clone().sub(this.p.pos); const fw = new V3(-Math.sin(this.p.yaw), 0, -Math.cos(this.p.yaw)), rt = new V3(Math.cos(this.p.yaw), 0, -Math.sin(this.p.yaw)); D.snd.p.pan.value = clamp(rel.dot(rt) / Math.max(1, rel.length()), -1, 1); } }
    if (dist < (D.truck ? 2.4 : 1.4)) {
      D.alive = false; D.g.visible = false; D.snd && D.snd.stop(); this.wave.live--;
      this.fx.explosion(D.pos.clone().setY(Math.max(0, D.pos.y - 0.8)), false); this.sfx.boom(dist);
      if (D.truck) { this.truck.hp--; this.msg(this.truck.hp > 0 ? 'ДРОН ВЛУЧИВ У ВАНТАЖІВКУ! Витримає ще ' + this.truck.hp : 'ВАНТАЖІВКУ ЗНИЩЕНО', 2, 'bad'); if (this.truck.hp > 0) this.coach('truckhit', 'Дрони, що летять на вантажівку, цілять у неї, а не в тебе. Стань між ними й машиною або вмикай РЕБ (' + this.K('E', '📡') + ').'); if (this.truck.hp <= 0) { this.fx.burn(this.truck.pos.clone(), 60); if (this.m.protect) this.finish(false, 'Вантажівку знищено'); } }
      else this.hurt(60);
    }
  }

  equip(i, silent){
    if (!this.weap[i] || i === this.wi) return;
    this.weap.forEach((w, k) => w.model.visible = k === i); this.wi = i; const w = this.weap[i]; w.busy = Math.max(w.busy, silent ? 0 : 0.45); w.reloading = false;
    if (!silent) { this.snd.click(); this.msg(w.d.name, 0.8); if (w.model.userData.rig) w.model.userData.rig.play('Draw', 0.05, true); }
    this.drawAmmo();
  }
  get W(){ return this.weap[this.wi]; }
  reload(){
    const w = this.W; if (!w || w.reloading || w.ammo >= w.d.mag || w.reserve <= 0) return;
    w.reloading = true; w.rt = 0; w.shellAnim = false; w.emptyRl = w.ammo === 0;
    if (!w.d.perShell) { this.snd.mag(true); w.busy = w.d.reload; const rg = w.model.userData.rig; if (rg) w.busy = rg.play(w.ammo > 0 ? 'Reload_Fast' : 'Reload_Complete', 0.12, true) * 0.97; }
  }
  fire(){
    const w = this.W, d = w.d;
    if (w.busy > 0 || w.cool > 0 || (d.pump && w.pump > 0)) return;
    if (w.reloading && d.perShell && w.ammo > 0) { w.reloading = false; }
    else if (w.reloading) return;
    if (w.ammo <= 0) { if (!this.dry) { this.snd.click(); this.dry = true; this.msg('ПЕРЕЗАРЯДЖАЙ (' + this.K('R', '⟳') + ')', 0.8, 'warn'); } return; }
    w.ammo--; this.shots++; w.cool = 60 / d.rpm; if (d.pump) w.pump = d.pump;
    this.snd.shot(w.k); if (w.model.userData.rig) w.model.userData.rig.play('Shot', 0.03, true, d.pump ? 60 / d.rpm : 0);
    const ak = this.m.assistK || 0, spread = (1 - 0.5 * (this.focus || 0)) * (lerp(d.hip, d.ads, this.ads) * (this.moving ? 1.6 : 1) * (this.crouch ? 0.8 : 1) + this.recoilBloom) * (1 - 0.35 * ak);
    this.burst = this.t - (this.lastShotT || -9) < 0.16 ? (this.burst || 0) + 1 : 1; this.lastShotT = this.t;
    this.recoilBloom = Math.min(0.03, (this.recoilBloom || 0) + (d.auto ? 0.0035 : 0));
    const org = this.cam.position.clone(); let base = new V3(0, 0, -1).applyQuaternion(this.cam.quaternion);
    if (ak > 0) { const c = this.aimPick(base, 0.002 + 0.009 * ak * lerp(0.6, 1, this.ads)); if (c) base = c.p.clone().sub(org).normalize(); }
    const right = new V3(1, 0, 0).applyQuaternion(this.cam.quaternion), up = new V3(0, 1, 0).applyQuaternion(this.cam.quaternion);
    const muzzleW = this.muzzleWorld();
    let anyHit = false;
    for (let k = 0; k < d.pellets; k++) {
      const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * spread;
      const dir = base.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
      const res = this.trace(org, dir, d.range);
      if (res.target || res.drone) anyHit = true;
      if (k < 3 || d.pellets === 1) this.tracer(muzzleW, res.point, w.k === 'sg');
    }
    if (anyHit) { this.hits++; this.hitMarker(); this.missRun = 0; }
    else {
      this.missRun = (this.missRun || 0) + 1;
      if (this.m.mark && d.pellets === 1) { const c = this.aimPick(base, 0.02); if (c && c.T) { const v = c.p.clone().sub(org).normalize(), dx = v.dot(right), dy = v.dot(up), dist = c.p.distanceTo(org);
        if (dist > 60) { const ax = Math.abs(dx) > Math.abs(dy) * 0.8, txt = ax ? (dx > 0 ? 'бери правіше →' : '← бери лівіше') : (dy > 0 ? '↑ бери вище' : '↓ бери нижче'); this.msg('Спостерігач: ' + txt, 1.1, 'warn'); } } }
      if (this.missRun >= 3 && this.ads < 0.5 && w.k === 'ak' && !this.wave) this.coach('ads', 'Затисни ' + this.K('праву кнопку миші', 'кнопку 🎯') + ' — постріл через мушку набагато точніший, ніж від стегна.');
      else if (this.missRun >= 4 && this.ads > 0.5 && !this.crouch && this.m.scene === 'range') this.coach('crouch', 'Далека ціль? Присядь (' + this.K('C', '⇩') + ') і стріляй одиночними — зброя менше хитається.');
    }
    if (this.burst >= 7 && w.k === 'ak') this.coach('burst', 'Стріляй коротко, по 1–2 постріли. Довга черга задирає автомат угору.');
    this.recoil.p += d.recoil * (0.75 + Math.random() * 0.5) * (this.crouch ? 0.75 : 1) * lerp(1, 0.7, this.ads); this.recoil.y += (Math.random() - 0.5) * d.recoil * 0.6;
    this.kick = 1; this.flashT = 0.05; this.mlight.intensity = 8; this.mlight.position.copy(muzzleW);
    if (w.k === 'sg') { const rgd = !!w.model.userData.rig; setTimeout(() => this.running && this.snd.pump(), rgd ? 400 : 260); setTimeout(() => this.running && this.ejectShell(this.muzzleWorld()), rgd ? 470 : 300); }
    else this.ejectShell(muzzleW);
    this.drawAmmo();
    if (w.ammo === 0) this.coach('reload', 'Магазин порожній — гра перезаряджає сама, але краще натискати ' + this.K('R', '⟳') + ' між мішенями, поки нікого немає.');
    if (w.ammo === 0 && w.reserve > 0) setTimeout(() => this.running && !this.W.reloading && this.W === w && this.reload(), 350);
  }
  muzzleWorld(){ const w = this.W; const mp = w.model.userData.muzzle.clone(); w.model.localToWorld(mp); const ndc = mp.project(this.vmCam); return ndc.unproject(this.cam).sub(this.cam.position).normalize().multiplyScalar(1.2).add(this.cam.position); }
  trace(org, dir, range){
    this.ray.set(org, dir); this.ray.far = range;
    let best = { t: range, point: org.clone().addScaledVector(dir, range) };

    for (const D of this.drones) if (D.alive) { const oc = D.pos.clone().sub(org), tca = oc.dot(dir); if (tca < 0 || tca > best.t) continue; const d2 = oc.lengthSq() - tca * tca, R = 0.55; if (d2 < R * R) { best = { t: tca, point: org.clone().addScaledVector(dir, tca), drone: D }; } }

    const meshes = []; this.targets.forEach(T => { if (T.alive || T.kind === 'steel' || T.kind === 'civil') T.hit.forEach(h => meshes.push(h)); });
    const hits = this.ray.intersectObjects(meshes, false);
    for (const h of hits) { if (h.distance > best.t) break; const T = h.object.userData.T; if (T.pivot && (!T.up || (T.pivot.rotation.x < -0.6))) continue; if (h.object.userData.kind && !maskHit(h.object.userData.kind, h.uv)) continue; best = { t: h.distance, point: h.point, target: T, uv: h.uv, obj: h.object }; break; }

    for (const b of this.boxes) { if (b.invis || b.gate) continue; const t = rayBox(org, dir, b); if (t != null && t < best.t) best = { t, point: org.clone().addScaledVector(dir, t), wall: true }; }
    if (dir.y < 0) { const t = -org.y / dir.y; if (t < best.t) best = { t, point: org.clone().addScaledVector(dir, t), ground: true }; }
    if (best.drone) this.killDrone(best.drone);
    else if (best.target) this.hitTarget(best.target, best);
    else if (best.wall || best.ground) this.impact(best.point, best.ground);
    return best;
  }
  impact(p, ground){ this.fx.sprite(TEX.dust, p, { size: 0.35, v: new V3(0, 0.8, 0), life: 0.45, grow: 1.2, op: 0.8 }); if (Math.random() < 0.5) this.fx.sprite(TEX.spark, p, { size: 0.12, life: 0.08, add: true }); }
  hitTarget(T, h){
    const dist = h.t;
    if (T.kind === 'steel') {
      T.swing = (T.swing || 0) + 0.6; this.snd.ding(dist);
      if (T.alive) { this.killFlag = true; T.alive = false; T.plate.material = T.plate.material.clone(); T.plate.material.color.setHex(0x9aa0a0); this.score += 60; this.countKill(T); }
      return;
    }

    const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), new THREE.MeshBasicMaterial({ map: CT.hole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    const lp = T.face.worldToLocal(h.point.clone()); hole.position.set(lp.x, lp.y, 0.002); T.face.add(hole); const hole2 = hole.clone(); hole2.position.z = -0.002; hole2.rotation.y = Math.PI; T.face.add(hole2);
    this.holes.push(hole, hole2); if (this.holes.length > 400) { const o = this.holes.shift(); o.parent && o.parent.remove(o); }
    this.snd.tick();
    if (T.kind === 'civil') { if (!T.shotCiv) { T.shotCiv = true; this.civHits++; this.coach('civ', 'Синій одяг і підняті руки — це цивільний. Спершу роздивись, потім стріляй.'); this.score -= 300; this.msg('✗ ЦИВІЛЬНИЙ! −300', 1.6, 'bad'); this.hurtFlash(0.6); } return; }
    if (!T.alive) return;
    const v = h.uv ? h.uv.y : 0.5, zone = v > 0.8 ? 'ГОЛОВА' : v > 0.45 ? 'ГРУДИ' : 'НИЖЧЕ';
    const pts = v > 0.8 ? 100 : v > 0.45 ? 80 : 50; this.score += pts;
    this.pop(zone + ' +' + pts);
    T.hp = (T.hp || T.d.hp || 1) - 1;
    if (T.hp <= 0) { T.alive = false; T.down = true; this.killFlag = true; this.countKill(T); }
  }
  killDrone(D, ew){
    D.alive = false; this.killFlag = true; D.snd && D.snd.stop(); this.wave.live--; this.downs++; this.score += 150;
    const dd = D.pos.distanceTo(this.p.pos), boom = !ew && dd > 9 && Math.random() < 0.5;
    if (ew) { this.score -= 70; D.vel.y = -1; D.spin = new V3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 6); this.pop('РЕБ: ДРОН ВТРАТИВ ЗВ’ЯЗОК +80'); this.snd.tick(); if (this.m.need && this.downs >= this.m.need && !this.m.items) this.finish(true); return; }
    if (boom) { D.gone = true; D.g.visible = false; this.fx.small(D.pos.clone().add(new V3(0, -0.8, 0)), 0.8); this.fx.sprite(TEX.glow, D.pos.clone(), { size: 5, life: 0.12, add: true, grow: 12 }); this.sfx.boom(dd * 1.6); this.pop('ДРОН ПІДІРВАНО +150'); }
    else { D.vel.multiplyScalar(0.35); D.vel.y = 1.5 + Math.random() * 2; D.spin = new V3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 14); this.fx.spark(D.pos.clone()); this.fx.sprite(TEX.smoke, D.pos.clone(), { size: 1.2, v: new V3(0, 0.6, 0), life: 1.2, grow: 2, op: 0.7 }); for (let i = 0; i < 6; i++) this.fx.sprite(TEX.spark, D.pos.clone(), { size: 0.12, v: new V3(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(6), life: 0.25, add: true }); this.pop('ДРОН ЗБИТО +150'); }
    this.snd.tick();
    if (this.m.need && this.downs >= this.m.need && !this.m.items) this.finish(true);
  }
  countKill(T){
    this.kills++;
    if (T.d.station) { const G = T.d.station; if (G.targets.every(x => !x.alive)) { G.open = true; this.msg('РУБІЖ ПРОЙДЕНО — ВПЕРЕД!', 1.4, 'good'); } }
    if (this.m.scene !== 'course' && this.needT() <= this.kills) this.finish(true);
  }
  needT(){ return this.m.need || this.targets.filter(t => t.kind !== 'civil').length; }
  tracer(a, b, sg){
    const g = new THREE.BufferGeometry().setFromPoints([a, b]), l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: sg ? 0xffe0a0 : 0xffd27a, transparent: true, opacity: sg ? 0.35 : 0.6, blending: THREE.AdditiveBlending }));
    this.scene.add(l); this.tracers.push({ l, t: 0.06 });
  }
  ejectShell(p){
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.04, 6), new THREE.MeshStandardMaterial({ color: 0xc8a040, metalness: 0.8, roughness: 0.3 }));
    s.position.copy(p).addScaledVector(new V3(0, 0, 1).applyQuaternion(this.cam.quaternion), 0.8); this.scene.add(s);
    const rt = new V3(1, 0, 0).applyQuaternion(this.cam.quaternion);
    this.parts.push({ m: s, v: rt.multiplyScalar(2.5).add(new V3(0, 2, 0)), t: 1.2 });
  }

  eyeH(){ return lerp(1.62, 1.05, this.crouchK || 0); }
  hurt(n, why){
    n = Math.round(n * (this.m.dmgK || 1));
    if (this.m.scene === 'house') this.coach('cqb', 'По тобі стріляють! Ворог відкриває вогонь за пару секунд після появи: виглянув, вистрілив, сховався за ріг.'); else if (this.wave) this.coach('dronehit', 'Дрон долетів. Стріляй раніше: на 20–30 метрах дробовик накриває його дробом.');
    this.p.hp -= n; this.dmgTaken += n; this.snd.hurt(); this.hurtFlash(1); this.shake = 1;
    if (window.RinoInput) window.RinoInput.rumble(1, 400);
    if (this.p.hp <= 0) this.finish(false, why || 'Тебе уразив дрон. Слухай дзижчання й стріляй раніше!');
    else this.msg('ПОРАНЕНО! ' + Math.max(0, this.p.hp | 0) + '% ЗДОРОВ’Я', 1.6, 'bad');
  }
  hurtFlash(k){ this.hurtT = Math.max(this.hurtT, k); }
  collide(pos, h){
    const r = 0.32, feet = pos.y, head = pos.y + h, step = 0.45;
    let ground = 0;
    for (const b of this.boxes) {
      if (pos.x + r <= b.x0 || pos.x - r >= b.x1 || pos.z + r <= b.z0 || pos.z - r >= b.z1) continue;
      if (b.y1 <= feet + step && b.y1 > ground && b.y1 - 0.01 <= feet + step) { ground = Math.max(ground, b.y1); continue; }
      if (b.y0 >= head || b.y1 <= feet) continue;
      const pl = pos.x + r - b.x0, pr = b.x1 - (pos.x - r), pf = pos.z + r - b.z0, pb = b.z1 - (pos.z - r), mn = Math.min(pl, pr, pf, pb);
      if (mn === pl) pos.x -= pl; else if (mn === pr) pos.x += pr; else if (mn === pf) pos.z -= pf; else pos.z += pb;
    }
    return ground;
  }

  update(dt){
    const P = this.p, m = this.m, K = this.keys; this.t += dt;

    let gx = 0, gy = 0, lx = 0, ly = 0, gpFire = false, gpAds = false;
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.connected && g.mapping === 'standard') : null;
    if (gp) {
      const dz = v => Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85, B = i => gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.4);
      gx = dz(gp.axes[0]); gy = dz(gp.axes[1]); lx = dz(gp.axes[2]); ly = dz(gp.axes[3]); gpFire = B(7); gpAds = B(6);
      const e = (i) => { const now = B(i), was = this.gpPrev && this.gpPrev[i]; return now && !was; };
      if (e(2)) this.reload(); if (e(1)) this.crouch = !this.crouch; if (e(0)) this.jumpQ = true; if (e(3)) this.equip(this.wi ? 0 : 1); if (e(4) || e(5)) this.jam(); if (e(9)) this.ui.pause();
      this.gpPrev = gp.buttons.map(b => b.pressed); this.gpSprint = B(10);
    }

    const ak = m.assistK || 0, fr = ak && (this.look.x || this.look.y) ? this.friction(ak) : 1;
    const sens = this.sens * lerp(1, 0.55, this.ads) * fr;
    P.yaw -= this.look.x * sens; P.pitch -= this.look.y * sens * this.inv; this.look.x = 0; this.look.y = 0;
    if (lx || ly) { const s = 2.6 * lerp(1, 0.5, this.ads); P.yaw -= Math.sign(lx) * lx * lx * s * dt; P.pitch -= Math.sign(ly) * ly * ly * s * 0.7 * dt * this.inv; }

    const tw = touch && this.wave;
    if (this.turnTo) { let dy = this.turnTo.yaw - P.yaw; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283; const k = Math.min(1, dt * 9); P.yaw += dy * k; P.pitch += (this.turnTo.pitch - P.pitch) * k; this.turnTo.t -= dt; if (this.turnTo.t <= 0 || (Math.abs(dy) < 0.02)) this.turnTo = null; }
    else if ((gp || touch) && (this.ads > 0.5 || ak >= 1 || tw)) this.assist(dt, tw ? Math.max(ak, 0.6) + 0.6 : ak, tw);
    const rcv = Math.min(1, dt * 7); P.pitch += this.recoil.p * rcv * 1.8; P.yaw += this.recoil.y * rcv * 1.8; this.recoil.p *= 1 - rcv; this.recoil.y *= 1 - rcv;
    this.recoilBloom = Math.max(0, (this.recoilBloom || 0) - dt * 0.05);
    P.pitch = clamp(P.pitch, -1.45, 1.45);

    let mx = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0) + gx, mz = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0) - gy;
    if (this.tmove) { mx += this.tmove.x; mz -= this.tmove.y; }
    const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    this.moving = ml > 0.1;
    const sprint = (K.ShiftLeft || this.gpSprint || (touch && ml > 0.95)) && mz > 0.3 && !this.crouch && this.ads < 0.2;
    const wantF = (K.ShiftLeft || K.ShiftRight || this.gpSprint) && this.ads > 0.7 && mz < 0.3 && this.W.k === 'ak' && (this.breath || 0) < 4;
    this.breath = wantF ? (this.breath || 0) + dt : Math.max(0, (this.breath || 0) - dt * 1.5); this.focus = lerp(this.focus || 0, wantF ? 1 : 0, Math.min(1, dt * 8));
    if (this.ads > 0.9 && this.W.k === 'ak' && m.scene === 'range' && !touch && this.t > 6) this.coach('breath', 'Затримай подих: тримай Shift під час прицілювання — картинка наблизиться, а зброя заспокоїться на кілька секунд.');
    this.crouchK = lerp(this.crouchK || 0, this.crouch ? 1 : 0, Math.min(1, dt * 10));
    const spd = (sprint ? 6.4 : this.crouch ? 2.1 : 4.1) * lerp(1, 0.55, this.ads);
    const fw = new V3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), rt = new V3(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
    const wish = fw.multiplyScalar(mz).add(rt.multiplyScalar(mx)).multiplyScalar(spd);
    const onG = P.pos.y <= P.ground + 0.001;
    const acc = onG ? 12 : 3; P.vel.x = lerp(P.vel.x, wish.x, Math.min(1, dt * acc)); P.vel.z = lerp(P.vel.z, wish.z, Math.min(1, dt * acc));
    if (this.jumpQ && onG && !this.crouch) P.vel.y = 4.7; this.jumpQ = false;
    P.vel.y -= 13 * dt;
    P.pos.addScaledVector(P.vel, dt);
    if (this.area) { P.pos.x = clamp(P.pos.x, this.area.x0, this.area.x1); P.pos.z = clamp(P.pos.z, this.area.z0, this.area.z1); }
    P.ground = this.collide(P.pos, this.eyeH() + 0.12);
    if (P.pos.y < P.ground) { P.pos.y = P.ground; P.vel.y = Math.max(0, P.vel.y); }

    const w = this.W, d = w.d;
    this.ads = lerp(this.ads, (this.adsHeld || this.adsToggle || gpAds) && !sprint && !w.reloading ? 1 : 0, Math.min(1, dt * 12));
    w.busy = Math.max(0, w.busy - dt); w.cool = Math.max(0, w.cool - dt); w.pump = Math.max(0, w.pump - dt);
    if (w.reloading) {
      w.rt += dt;
      const rg2 = w.model.userData.rig, sT = (rg2 && rg2.shellT) || d.reload;
      if (d.perShell && rg2 && !w.shellAnim) { w.shellAnim = true; rg2.play('Shell', 0.08, true, sT); }
      if (d.perShell) { if (w.rt >= sT) { w.rt = 0; w.shellAnim = false; w.ammo++; if (isFinite(w.reserve)) w.reserve--; this.snd.shell(); this.drawAmmo(); if (w.ammo >= d.mag || w.reserve <= 0) { w.reloading = false; this.snd.pump(); w.pump = 0.3; if (rg2) { if (w.emptyRl) { w.pump = 0.8; rg2.play('Rack', 0.1, true, 0.8); } else rg2.play('Idle', 0.2); } w.emptyRl = false; } } }
      else if (w.busy <= 0.6 && !w.magIn) { w.magIn = true; this.snd.mag(false); }
      if (!d.perShell && w.busy <= 0) { const need = d.mag - w.ammo, take = Math.min(need, w.reserve); w.ammo += take; if (isFinite(w.reserve)) w.reserve -= take; w.reloading = false; w.magIn = false; this.snd.bolt(); this.drawAmmo(); }
    }
    const firing = (this.trigger || gpFire) && !sprint;
    if (firing) { if (d.auto || !this.held) this.fire(); this.held = true; } else { this.held = false; this.dry = false; }
    if (tw && !firing && m.dmode !== 2 && !this.over && !sprint && w.busy <= 0 && !w.reloading && w.ammo > 0) { const c = this.aimPick(new V3(0, 0, -1).applyQuaternion(this.cam.quaternion), w.k === 'sg' ? 0.06 : 0.03); if (c && c.D && c.p.distanceTo(this.cam.position) < (w.k === 'sg' ? 34 : 90)) this.fire(); }

    const eye = P.pos.clone(); eye.y += this.eyeH();
    const sp = Math.hypot(P.vel.x, P.vel.z); if (onG && sp > 0.5) this.bob += dt * sp * 1.9; const bobA = clamp(sp / 6, 0, 1) * lerp(1, 0.2, this.ads);
    eye.y += Math.sin(this.bob * 2) * 0.035 * bobA;
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 2); eye.x += (Math.random() - 0.5) * this.shake * 0.08; eye.y += (Math.random() - 0.5) * this.shake * 0.08; }
    this.cam.position.copy(eye); this.cam.rotation.set(P.pitch, P.yaw, 0, 'YXZ');
    const fovT = lerp(72, d.fov, this.ads) * (1 - 0.4 * (this.focus || 0)) + (sprint ? 4 : 0); if (Math.abs(this.cam.fov - fovT) > 0.05) { this.cam.fov = lerp(this.cam.fov, fovT, Math.min(1, dt * 14)); this.cam.updateProjectionMatrix(); }

    this.kick = Math.max(0, this.kick - dt * 9);
    const S = w.model.userData.sight, rig = w.model.userData.rig, hip = rig ? new V3(0, 0, 0) : new V3(0.15, -0.17, -0.42), adsP = rig ? new V3(0, 0, 0) : new V3(0, -S, -0.5);
    if (rig) rig.update(dt, onG && sp > 0.8 && !sprint, this.ads);
    const vp = hip.clone().lerp(adsP, this.ads);
    vp.x += Math.sin(this.bob) * 0.012 * bobA; vp.y += Math.abs(Math.cos(this.bob)) * 0.01 * bobA - (sprint ? 0.05 : 0) - (w.busy > 0 && !w.reloading ? w.busy * 0.4 : 0);
    vp.z += this.kick * 0.05;
    if (w.reloading && !d.perShell && !rig) vp.y -= Math.sin(clamp(w.rt / d.reload, 0, 1) * Math.PI) * 0.12;
    w.model.position.copy(vp); w.model.rotation.set(this.kick * (rig ? 0.03 : 0.08) + (sprint ? 0.25 : 0) + (w.reloading && !d.perShell && !rig ? Math.sin(clamp(w.rt / d.reload, 0, 1) * Math.PI) * 0.6 : 0), (sprint ? 0.5 : 0) + (rig ? 0 : (1 - this.ads) * 0.05), w.reloading && !rig ? Math.sin(clamp(w.rt / (d.reload || 1), 0, 1) * Math.PI) * 0.3 : 0);
    { const dy = this.pyaw == null ? 0 : P.yaw - this.pyaw, dpi = this.ppitch == null ? 0 : P.pitch - this.ppitch; this.pyaw = P.yaw; this.ppitch = P.pitch; const sw = this.sway || (this.sway = { x: 0, y: 0, land: 0 }), k = lerp(1, 0.25, this.ads);
      sw.x = lerp(sw.x, clamp(dy / Math.max(dt, 0.001) * 0.012, -0.06, 0.06), Math.min(1, dt * 10)); sw.y = lerp(sw.y, clamp(dpi / Math.max(dt, 0.001) * 0.012, -0.05, 0.05), Math.min(1, dt * 10));
      if (onG && this.wasAir) sw.land = Math.min(1, Math.abs(this.airV || 0) / 6); this.wasAir = !onG; this.airV = P.vel.y; sw.land = Math.max(0, sw.land - dt * 3.5);
      const br = Math.sin(this.t * 1.7) * 0.004 * (1 - this.ads * 0.7) * (this.crouch ? 0.6 : 1);
      w.model.position.x += sw.x * 0.5 * k; w.model.position.y += sw.y * 0.4 * k + br - sw.land * 0.05; w.model.rotation.y += sw.x * k; w.model.rotation.x += sw.y * k * 0.8 + br * 0.6; w.model.rotation.z += sw.x * 0.8 * k; }
    if (w.model.userData.forend) w.model.userData.forend.position.z = -0.32 + (w.pump > d.pump * 0.3 ? Math.sin((1 - w.pump / d.pump) * Math.PI) * 0.09 : 0);
    if (this.flashT > 0) { this.flashT -= dt; const mp = w.model.userData.muzzle.clone(); w.model.localToWorld(mp); this.flashS.position.copy(mp); this.flashS.scale.setScalar(w.k === 'sg' ? 0.22 : 0.15); this.flashS.material.rotation = Math.random() * 6; this.flashS.visible = true; } else this.flashS.visible = false;
    this.mlight.intensity *= Math.pow(0.0005, dt);
    if (this.light) { this.light.position.copy(eye); this.light.target.position.copy(eye).add(new V3(0, 0, -10).applyQuaternion(this.cam.quaternion)); }

    for (const T of this.targets) {
      if (T.kind === 'steel') { if (T.swing) { T.sw = (T.sw || 0) + dt * 14; T.plate.rotation.x = Math.sin(T.sw) * T.swing * 0.5; T.swing *= Math.pow(0.08, dt); } continue; }
      if (T.d.pop && T.alive) {
        T.upT -= dt;
        if (!T.up && this.t >= T.d.at && !T.shown) { T.up = true; T.shown = true; T.upT = T.d.dur || 3; }
        if (T.up && T.upT <= 0) { T.up = false; T.alive = false; T.missed = true; this.popMiss = (this.popMiss || 0) + 1; this.coach('popmiss', m.mark ? 'Мішень сховалась. Наступну покаже маркер або стрілка біля краю екрана — повертай приціл заздалегідь.' : 'Мішень сховалась. Не чекай ідеального прицілу: навів — стріляй.'); }
      }
      if (T.d.cqb && !T.up && !T.down) {
        const tp = new V3(T.g.position.x, 1.3, T.g.position.z), dd = tp.distanceTo(eye);
        if (dd < 13 && this.los(eye, tp)) { T.trig = (T.trig || 0) + dt; if (T.trig > 0.15) { T.up = true; T.g.rotation.y = Math.atan2(eye.x - tp.x, eye.z - tp.z); } }
      }
      if (T.d.cqb && T.up && !T.down) {
        const want = Math.atan2(eye.x - T.g.position.x, eye.z - T.g.position.z); let dy = want - T.g.rotation.y; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283; T.g.rotation.y += dy * Math.min(1, dt * 6);
        if (T.kind === 'enemy' && T.alive && T.pivot.rotation.x > -0.2) {
          T.fireT = (T.fireT || 0) + dt;
          if (T.fireT > (m.react || 2)) { T.fireT = 0.5; if (T.g.position.distanceTo(new V3(eye.x, 0, eye.z)) < 11 && this.los(eye, new V3(T.g.position.x, 1.4, T.g.position.z))) { this.snd.shot('ak'); this.fx.sprite(TEX.glow, new V3(T.g.position.x, 1.25, T.g.position.z).add(new V3(eye.x - T.g.position.x, 0, eye.z - T.g.position.z).normalize().multiplyScalar(0.3)), { size: 0.9, life: 0.06, add: true }); this.hurt(m.dmg || 20, 'Тебе уразили. Працюй швидше й не стій у дверях!'); } }
        }
      }
      if (T.move && T.alive) { T.ph += dt * (T.move.s || 1.2); T.g.position.x = (T.d.x || 0) + Math.sin(T.ph) * T.move.a; }
      const want = (T.up && !T.down) ? 0 : -Math.PI / 2; if (T.pivot) T.pivot.rotation.x = lerp(T.pivot.rotation.x, want, Math.min(1, dt * (T.down ? 6 : 10)));
    }

    if (this.ew) { this.ew.cd = Math.max(0, this.ew.cd - dt); this.ew.on = Math.max(0, this.ew.on - dt); }
    if (this.wave && !this.over) {
      this.wave.next -= dt;
      if (this.wave.left > 0 && this.wave.live < (m.simul || 1) && this.wave.next <= 0) { this.spawnDrone(); this.wave.next = m.gap || 2.5; }
      for (const D of this.drones) this.droneStep(D, dt);
      if (this.wave.left <= 0 && this.wave.live <= 0 && !m.items) this.finish(this.downs >= (m.need || 0), this.downs >= (m.need || 0) ? '' : 'Збито замало дронів');
      this.detector(dt);
    }

    if (this.gates) {
      for (const G of this.gates) { if (G.open && !G.gone) { G.gone = true; G.mesh.visible = false; this.boxes.splice(this.boxes.indexOf(G.box), 1); } }
      if (this.msgAt) for (const a of this.msgAt) if (!a.done && P.pos.z < a.z + 6) { a.done = true; this.msg(a.t, 1.6); }
      if (m.drones && this.wave && this.wave.next > 1e8 && P.pos.z < -(m.dronesAt || 1e9)) { this.wave.next = 1; this.msg('⚠ ДРОНИ! ДРОБОВИК (Q)', 2, 'bad'); }
      if (this.finishZ != null && P.pos.z < this.finishZ && !this.over) { const left = this.targets.filter(t => t.alive && t.kind !== 'civil').length; if (this.wave && (this.wave.left > 0 || this.wave.live > 0)) this.msg('ЗБИЙ ДРОНИ!', 0.6, 'warn'); else this.finish(true); }
    }
    if (m.scene === 'range' && !this.over && this.targets.length && this.targets.every(t => !t.alive || t.kind === 'civil')) this.finish(this.kills >= this.needT(), this.kills >= this.needT() ? '' : 'Уражено замало мішеней');
    if (this.sun) { this.sun.position.copy(P.pos).add(this.sunD.clone().multiplyScalar(80)); this.sun.target.position.copy(P.pos); }

    if (m.time && this.t > m.time && !this.over) this.finish(false, 'Час вийшов');
    if (m.ammo != null && !this.over && this.weap.every(w => w.ammo <= 0 && w.reserve <= 0) && !this.targets.some(t => t.alive && t.up && t.kind === 'steel')) { const ok = this.kills >= this.needT(); this.finish(ok, ok ? '' : 'Набої скінчилися'); }

    for (let i = this.tracers.length - 1; i >= 0; i--) { const T = this.tracers[i]; T.t -= dt; T.l.material.opacity *= 0.7; if (T.t <= 0) { this.scene.remove(T.l); T.l.geometry.dispose(); this.tracers.splice(i, 1); } }
    for (let i = this.parts.length - 1; i >= 0; i--) { const p = this.parts[i]; p.t -= dt; p.v.y -= 9.8 * dt; p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += dt * 20; if (p.m.position.y < 0.02) { p.m.position.y = 0.02; p.v.multiplyScalar(0.3); p.v.y = Math.abs(p.v.y) * 0.3; } if (p.t <= 0) { this.scene.remove(p.m); this.parts.splice(i, 1); } }
    this.fx.update(dt, { height: () => 0 });
    this.hurtT = Math.max(0, this.hurtT - dt * 0.8);
    if (this.grass) this.grass.userData.U.value = this.t;
    if (this.motes) { const mp = this.motes.geometry.attributes.position, A = mp.array; this.motes.position.set(Math.floor(P.pos.x / 16) * 16, 0, Math.floor(P.pos.z / 16) * 16);
      for (let i = 0; i < A.length; i += 3) { A[i] += Math.sin(this.t * 0.3 + i) * dt * 0.08 + dt * 0.12; A[i + 1] += Math.cos(this.t * 0.5 + i * 0.7) * dt * 0.05; if (A[i] > 16) A[i] -= 32; if (A[i + 1] > 5) A[i + 1] = 0; if (A[i + 1] < 0) A[i + 1] = 5; }
      mp.needsUpdate = true; }
    this.hudFrame(dt);
  }
  aimCands(){
    const out = [];
    for (const t of this.targets) { if (!t.alive || !t.up || t.kind === 'civil' || (t.pivot && t.pivot.rotation.x < -0.6)) continue; out.push({ p: t.kind === 'steel' ? t.plate.getWorldPosition(new V3()) : t.face.getWorldPosition(new V3()).add(new V3(0, (t.h || 1.7) * 0.1, 0)), T: t }); }
    for (const d of this.drones) if (d.alive) out.push({ p: d.pos, D: d });
    return out;
  }
  aimPick(fw, maxA){
    let best = null, bd = maxA; const o = this.cam.position;
    for (const c of this.aimCands()) { const v = c.p.clone().sub(o), L = v.length(); if (L > 260) continue; v.divideScalar(L); const a = Math.acos(clamp(v.dot(fw), -1, 1)); if (a < bd && (!c.T || this.m.scene !== 'house' || this.los(o, c.p))) { bd = a; best = c; best.a = a; } }
    return best;
  }
  friction(ak){
    const fw = new V3(0, 0, -1).applyQuaternion(this.cam.quaternion), c = this.aimPick(fw, 0.04);
    return c ? 1 - 0.5 * ak * (1 - c.a / 0.04) : 1;
  }
  assist(dt, ak, wide){
    const fw = new V3(0, 0, -1).applyQuaternion(this.cam.quaternion), c = this.aimPick(fw, wide ? 0.32 : 0.06 * (1 + (ak || 0)));
    if (wide && c && !c.D) return;
    if (!c) return;
    const best = c.p.clone().sub(this.cam.position).normalize();
    const yaw = Math.atan2(-best.x, -best.z), pitch = Math.asin(clamp(best.y, -1, 1)), k = Math.min(1, dt * 2.2 * (0.5 + (ak || 0)));
    let dy = yaw - this.p.yaw; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283;
    this.p.yaw += dy * k; this.p.pitch += (pitch - this.p.pitch) * k;
  }
  los(a, b){ const dir = b.clone().sub(a), L = dir.length(); dir.normalize(); for (const bx of this.boxes) { if (bx.invis || bx.y1 < 1.2) continue; const t = rayBox(a, dir, bx); if (t != null && t < L - 0.3) return false; } return true; }
  detector(dt){
    let near = 1e9; for (const D of this.drones) if (D.alive) near = Math.min(near, D.pos.distanceTo(this.p.pos));
    const e = document.getElementById('fpsDet'); if (!e) return;
    const lvl = near > 600 ? 0 : Math.ceil((1 - near / 600) * 5);
    e.innerHTML = '📡 ' + '▮'.repeat(lvl) + '<span>' + '▮'.repeat(5 - lvl) + '</span>' + (lvl ? ' ' + Math.round(near) + ' м' : '');
    e.classList.toggle('hot', lvl >= 4);
    if (lvl) { const period = [1, 0.8, 0.55, 0.35, 0.2, 0.12][lvl]; if (this.t - this.lastBeep > period) { this.lastBeep = this.t; this.snd.beep(900 + lvl * 160); } }
  }

  hud(){
    let H = document.getElementById('fpsHud'); if (H) H.remove();
    H = document.createElement('div'); H.id = 'fpsHud'; document.body.appendChild(H); if (touch) H.classList.add('touch');
    H.innerHTML = '<div class="fx-cross"><i></i><i></i><i></i><i></i><u></u></div><div class="fx-hit"><i></i><i></i><i></i><i></i></div><div class="fx-vig"></div><div class="fx-mks" id="fpsMk"></div>'
      + '<div class="fx-top"><b id="fpsTime">0:00</b><span id="fpsGoal"></span><em><i id="fpsProg"></i></em></div><div class="fx-msg" id="fpsMsg"></div><div class="fx-pop" id="fpsPop"></div>'
      + '<div class="fx-ammo"><small id="fpsW"></small><b id="fpsA"></b><em><i id="fpsMag"></i></em></div><div class="fx-hp" id="fpsHp"></div><div class="fx-det" id="fpsDet"></div><div class="fx-ew" id="fpsEw"></div><div class="fx-tasks" id="fpsTasks"></div><div class="fx-arrows" id="fpsArr"></div>'
      + '<div class="fx-coach" id="fpsCoach"><img src="img/rino-think.webp" alt=""><div><b>Інструктор</b><span></span></div></div>'
      + (this.m.dm ? '<div class="fx-mode">' + this.m.dm.icon + ' ' + this.m.dm.name + '</div>' : '')
      + (touch ? '' : '<div class="fx-keys"><kbd>WASD</kbd> рух <kbd>ЛКМ</kbd> вогонь <kbd>ПКМ</kbd> приціл <kbd>R</kbd> перезаряд <kbd>C</kbd> присід <kbd>Пробіл</kbd> стрибок <kbd>Q</kbd> зброя <kbd>Shift</kbd> біг <kbd>Esc</kbd> пауза</div>');
    document.getElementById('fpsDet').hidden = !this.wave;
    document.getElementById('fpsHp').hidden = !this.wave && this.m.scene !== 'house';
    this.drawAmmo();
  }
  drawAmmo(){ const w = this.W, a = document.getElementById('fpsA'); if (!w || !a) return; document.getElementById('fpsW').textContent = w.d.name + (this.weap.length > 1 && !touch ? ' · Q змінити' : ''); a.innerHTML = w.ammo + '<span>/' + (isFinite(w.reserve) ? w.reserve : '∞') + '</span>'; a.classList.toggle('low', w.ammo <= Math.ceil(w.d.mag * 0.2)); const g = document.getElementById('fpsMag'); if (g) { g.style.width = (w.ammo / w.d.mag * 100) + '%'; g.parentNode.classList.toggle('low', w.ammo <= Math.ceil(w.d.mag * 0.2)); } }
  msg(t, dur, cls){ const e = document.getElementById('fpsMsg'); if (!e) return; e.textContent = t; e.className = 'fx-msg on ' + (cls || ''); clearTimeout(this.mt); this.mt = setTimeout(() => e.classList.remove('on'), (dur || 1.2) * 1000); }
  pop(t){ const e = document.getElementById('fpsPop'); if (!e) return; e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  hitMarker(kill){ const e = document.querySelector('#fpsHud .fx-hit'); if (!e) return; e.classList.remove('on', 'kill'); void e.offsetWidth; e.classList.add('on'); if (kill || this.killFlag) e.classList.add('kill'); this.killFlag = false; }
  K(pc, tc){ return touch ? tc : pc; }
  turnNearest(){
    let best = null, bd = 1e9; for (const D of this.drones) { if (!D.alive) continue; const dd = D.pos.distanceTo(this.p.pos); if (dd < bd) { bd = dd; best = D; } }
    if (!best) { this.msg('Дронів поруч немає', 0.8, 'warn'); return; }
    const v = best.pos.clone().sub(this.cam.position).normalize(); this.turnTo = { yaw: Math.atan2(-v.x, -v.z), pitch: Math.asin(clamp(v.y, -1, 1)), t: 0.6 };
  }
  jam(){
    if (!this.wave || this.over || !this.ew) return;
    if (this.ew.cd > 0) { this.msg('РЕБ заряджається: ' + Math.ceil(this.ew.cd) + ' с', 0.9, 'warn'); return; }
    this.ew.on = 6; this.ew.cd = this.m.ewCd || 30; this.msg('📡 РЕБ УВІМКНЕНО — дрони втрачають зв’язок', 1.6, 'good');
    [0, 0.12, 0.24].forEach(d => setTimeout(() => this.running && this.snd.beep(600 + d * 2000), d * 1000));
    for (const D of this.drones) { if (!D.alive || D.pos.distanceTo(this.p.pos) > 170) continue; if (Math.random() < 0.4) { this.killDrone(D, true); } else D.jamPh = Math.random() * 6; }
  }
  coach(id, text){ if (!this.m.coach || this.over || !this.coachSeen || this.coachSeen[id]) return; this.coachSeen[id] = 1; this.coachQ.push(text); }
  coachTick(dt){
    const m = this.m; if (!m.coach || this.over) return;
    if (this.t > 1.2 && m.tip) this.coach('tip', touch ? m.tip.replace(/праву кнопку миші/g, 'кнопку 🎯').replace(/ \((C|Q|E|Пробіл)\)/g, '').replace(/ з Shift/g, '') : m.tip);
    if (this.t > 9 && !this.shots && !this.wave && !m.items) this.coach('idle', 'Наведи хрестик на мішень і натисни ' + this.K('ліву кнопку миші', '🔥') + '. Поспішати не треба — час ще є.');
    if (this.wave) { let near = 1e9; for (const D of this.drones) if (D.alive) near = Math.min(near, D.pos.distanceTo(this.p.pos)); if (touch && near < 160) this.coach('tdr', m.dmode !== 2 ? 'На телефоні легше: наведи хрестик приблизно — приціл сам підтягнеться до дрона, а постріл буде автоматичним, щойно він підлетить. Кнопка ⟲ миттєво розверне до найближчого дрона.' : 'Кнопка ⟲ миттєво розверне тебе до найближчого дрона, а приціл трохи підтягується до цілі.');
      if (near < 120 && this.t > 4) this.coach('ew', 'У тебе є окопний РЕБ: натисни ' + this.K('E', '📡') + ' — дрони поруч втратять зв’язок на 6 секунд, частина впаде сама. Потім він перезаряджається.'); if (near < 90) this.coach('drone', 'Дрон близько! Червона стрілка біля краю екрана показує, звідки він летить. Повернись і стріляй, коли він ближче 30 метрів.'); }
    if (m.items) { const pz = -this.p.pos.z; for (const it of m.items) { const dz = it.z - pz; if (dz > 0 && dz < 7) {
      if (it.t === 'wall') this.coach('c_wall', 'Паркан — розженися й стрибай (' + this.K('Пробіл', '⤒') + ').');
      else if (it.t === 'bar') this.coach('c_bar', 'Поперечина низько — присядь (' + this.K('C', '⇩') + ') і проходь під нею.');
      else if (it.t === 'window') this.coach('c_win', 'Вікно — підбіжи й стрибни (' + this.K('Пробіл', '⤒') + '), щоб пролізти.');
      else if (it.t === 'station') this.coach('c_st', 'Вогневий рубіж: прохід відкриється, коли уразиш усі мішені. Прицілься (' + this.K('ПКМ', '🎯') + ').'); } } }
    if (m.time && m.time - this.t < 15 && m.time > 30) this.coach('time', 'Лишилось 15 секунд — поквапся!');
    this.coachT -= dt; if (this.coachT > 0) return;
    const e = document.getElementById('fpsCoach'); if (!e) return;
    if (!this.coachQ.length) { e.classList.remove('on'); return; }
    e.querySelector('span').textContent = this.coachQ.shift(); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); this.coachT = 5.5;
  }
  markers(){
    const m = this.m, box = document.getElementById('fpsMk'), A = document.getElementById('fpsArr'); if (!box) return;
    const list = [];
    if (m.mark) for (const T of this.targets) { if (!T.alive || T.kind === 'civil' || !T.up) continue; if (!(T.d.pop || m.mark >= 2)) continue; if (T.d.cqb && m.mark < 2) continue;
      const p = T.kind === 'steel' ? T.plate.getWorldPosition(new V3()).add(new V3(0, 0.45, 0)) : T.g.position.clone().add(new V3(0, (T.h || 1.75) + 0.35, 0)); if (p.distanceTo(this.cam.position) > 320) continue; list.push({ T, p }); }
    while (box.children.length < list.length) { const d = document.createElement('div'); d.className = 'tm'; d.innerHTML = '<i></i><b></b>'; box.appendChild(d); }
    const off = [];
    [...box.children].forEach((el, i) => { const L = list[i]; if (!L) { el.style.display = 'none'; return; } const v = L.p.clone().project(this.cam), on = v.z < 1 && Math.abs(v.x) < 0.97 && Math.abs(v.y) < 0.95;
      if (!on) { el.style.display = 'none'; if (L.T.d.pop) off.push(v); return; }
      el.style.display = 'block'; el.style.left = ((v.x + 1) * 50) + '%'; el.style.top = ((1 - v.y) * 50) + '%';
      const pr = L.T.d.pop ? clamp(L.T.upT / (L.T.d.dur || 3), 0, 1) : 1; el.style.setProperty('--p', pr); el.classList.toggle('urg', L.T.d.pop && pr < 0.35); el.classList.toggle('pop', !!L.T.d.pop);
      el.querySelector('b').textContent = Math.round(L.p.distanceTo(this.cam.position)) + ' м'; el._c = v.x * v.x + v.y * v.y; });
    { let bi = null; [...box.children].forEach(el => { if (el.style.display !== 'none' && (!bi || el._c < bi._c)) bi = el; }); [...box.children].forEach(el => el.classList.toggle('near', el === bi)); }
    if (!A) return;
    const live = this.drones.filter(d => d.alive && d.pos.distanceTo(this.p.pos) < 120).map(D => D.pos.clone().project(this.cam)).filter(v => !(v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95)).map(v => ({ v, c: '' })).concat(off.map(v => ({ v, c: 'tg' })));
    while (A.children.length < live.length) A.appendChild(document.createElement('i'));
    [...A.children].forEach((el, i) => { const L = live[i]; if (!L) { el.style.display = 'none'; return; } let x = L.v.x, y = L.v.y; if (L.v.z > 1) { x = -x; y = -y; } const a = Math.atan2(y, x); el.className = L.c; el.style.display = 'block'; el.style.left = (50 + Math.cos(a) * 40) + '%'; el.style.top = (50 - Math.sin(a) * 38) + '%'; el.style.transform = 'translate(-50%,-50%) rotate(' + (-a) + 'rad)'; });
  }
  hudFrame(dt){
    const m = this.m, w = this.W, H = document.getElementById('fpsHud'); if (!H) return;
    const t = m.time ? Math.max(0, m.time - this.t) : this.t; document.getElementById('fpsTime').textContent = Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
    const goal = this.wave ? 'Дронів збито: ' + this.downs + ' / ' + (m.need || m.drones) + (this.truck ? ' · вантажівка ' + (this.truck.hp > 0 ? '■'.repeat(this.truck.hp) + '□'.repeat(Math.max(0, this.truck.hp0 - this.truck.hp)) : '✗') : '') : m.scene === 'course' ? 'Рубежів: ' + (this.gates || []).filter(g => g.open).length + ' / ' + (this.gates || []).length + ' · до фінішу ' + Math.max(0, Math.round(this.p.pos.z - (this.finishZ || 0))) + ' м' : 'Уражено: ' + this.kills + ' / ' + this.needT();
    document.getElementById('fpsGoal').textContent = goal;
    const spread = lerp(w.d.hip, w.d.ads, this.ads) * (this.moving ? 1.6 : 1) + (this.recoilBloom || 0) + this.kick * 0.01;
    const px = Math.tan(spread) / Math.tan(this.cam.fov * Math.PI / 360) * innerHeight / 2;
    const cr = H.querySelector('.fx-cross'); cr.style.setProperty('--g', Math.max(4, px) + 'px'); cr.style.opacity = this.ads > 0.6 ? 0 : 1;
    H.querySelector('.fx-vig').style.opacity = this.hurtT > 0 ? Math.min(1, this.hurtT) : (this.p.hp < 50 ? 0.35 : 0);
    const hp = document.getElementById('fpsHp'); if (hp && !hp.hidden) hp.innerHTML = '❤ <b style="width:' + Math.max(0, this.p.hp) + '%"></b>';

    this.markers(); this.coachTick(dt);
    { const E = document.getElementById('fpsEw'); if (E) { E.hidden = !this.wave; if (this.wave) { const st = this.ew.on > 0 ? 'on' : this.ew.cd > 0 ? 'cd' : 'ok'; E.className = 'fx-ew ' + st; E.innerHTML = '📡 РЕБ ' + (st === 'on' ? 'АКТИВНИЙ ' + Math.ceil(this.ew.on) + ' с' : st === 'cd' ? 'заряд ' + Math.ceil(this.ew.cd) + ' с' : 'готовий' + (touch ? '' : ' <kbd>E</kbd>')); } } }
    const pg = document.getElementById('fpsProg'); if (pg) { const f = this.wave ? this.downs / (m.need || m.drones || 1) : m.scene === 'course' ? clamp(1 - (this.p.pos.z - (this.finishZ || 0)) / ((m.length || 200)), 0, 1) : this.kills / Math.max(1, this.needT()); pg.style.width = clamp(f, 0, 1) * 100 + '%'; }
    this.taskT = (this.taskT || 0) - dt; if (this.taskT <= 0) { this.taskT = 0.3; const T = document.getElementById('fpsTasks'); if (T) T.innerHTML = this.tasks(false).map(s => '<div class="' + (s.ok ? 'ok' : s.fail ? 'no' : '') + '">' + (s.ok ? '★' : s.fail ? '✗' : '☆') + ' ' + s.txt + '</div>').join(''); }
  }
  acc(){ return this.shots ? Math.round(this.hits / this.shots * 100) : 0; }
  tasks(final, win){
    const m = this.m;
    return (m.tasks || []).map(T => {
      let ok = false, fail = false;
      if (T.t === 'time') { ok = final && win && this.t <= T.s; fail = this.t > T.s; }
      else if (T.t === 'acc') { ok = final && win && this.acc() >= T.v; fail = final && !ok; }
      else if (T.t === 'shots') { ok = final && win && this.shots <= T.v; fail = this.shots > T.v; }
      else if (T.t === 'kills') { ok = this.kills >= T.v; fail = final && !ok; }
      else if (T.t === 'nociv') { ok = final && win && !this.civHits; fail = this.civHits > 0; }
      else if (T.t === 'nodmg') { ok = final && win && !this.dmgTaken; fail = this.dmgTaken > 0; }
      else if (T.t === 'truck') { ok = final && win && this.truck && this.truck.hp >= 2; fail = this.truck && this.truck.hp < 2; }
      else if (T.t === 'downs') { ok = this.downs >= T.v; fail = final && !ok; }
      return { txt: T.txt, ok, fail };
    });
  }
  finish(win, reason){
    if (this.over) return; this.over = true; this.trigger = false;
    if (win && this.m.need && this.m.scene === 'range' && this.kills < this.needT()) win = false;
    this.msg(win ? 'ВПРАВУ ВИКОНАНО!' : (reason || 'ВПРАВУ НЕ ЗАРАХОВАНО'), 2, win ? 'good' : 'bad');
    const st = this.tasks(true, win), stars = win ? 1 + Math.min(2, st.filter(x => x.ok).length) : 0;
    const res = { win, reason: reason || '', time: this.t, stars, tasks: st, score: Math.max(0, Math.round(this.score + (win ? Math.max(0, (this.m.time || 120) - this.t) * 10 : 0))), shots: this.shots, hits: this.hits, acc: this.acc(), kills: this.kills, downs: this.downs, civ: this.civHits, hp: Math.max(0, this.p.hp | 0), battery: 0, destroyed: this.kills + this.downs };
    if (!win) res.tip = this.failTip(reason);
    this.drones.forEach(d => d.snd && d.snd.stop());
    setTimeout(() => { if (!this.running) return; if (document.pointerLockElement === this.canvas) document.exitPointerLock(); this.running = false; cancelAnimationFrame(this.raf); ['fpsHud', 'fpsCtl'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); }); this.ui.end(res); }, 1600);
  }
  failTip(reason){
    const m = this.m, K = (a, b) => this.K(a, b), easier = m.dmode > 0 ? ' Або спробуй легший режим — там більше часу й допомога з прицілом.' : '';
    if (m.scene === 'house') return this.civHits ? 'Перед пострілом роздивись мішень: синій одяг і руки вгору — цивільний.' : this.p.hp <= 0 ? 'Не забігай у кімнату. Заглядай по шматочку з-за одвірка, стріляй першим і ховайся.' + easier : 'Рухайся від кімнати до кімнати й перевіряй кожен кут.' + easier;
    if (this.wave) return this.p.hp <= 0 ? 'Дрони долітають. Повертайся на звук і стріляй на 20–30 метрах, не чекай, поки дрон підлетить впритул.' + easier : 'Слухай дзижчання й дивись на червоні стрілки біля країв екрана — вони показують, звідки летить дрон.' + easier;
    if (m.scene === 'course') return 'Не зупиняйся: паркан і вікно стрибай (' + K('Пробіл', '⤒') + '), під поперечиною присідай (' + K('C', '⇩') + '), біжи з ' + K('Shift', 'відхиленим до кінця джойстиком') + '.' + easier;
    if (this.shots && this.acc() < 35) return 'Влучність ' + this.acc() + '%. Прицілюйся (' + K('ПКМ', '🎯') + '), стріляй одиночними й присідай для стійкості (' + K('C', '⇩') + ').' + easier;
    if (this.popMiss) return 'Мішені ховалися, поки ти цілився. Наводься плавно, не чекай ідеального прицілу й пропускай дальні, якщо не встигаєш.' + easier;
    return (m.tip || 'Спробуй ще раз, спокійно й без поспіху.') + easier;
  }
  render(){
    if (this.post && this.gq > 0) {
      this.vmCam.fov = this.W && this.W.model.userData.rig ? lerp(this.W.model.userData.rig.fov[0], this.W.model.userData.rig.fov[1], this.ads) : lerp(54, 40, this.ads); this.vmCam.updateProjectionMatrix();
      if (this.sky) this.sky.position.copy(this.cam.position);
      const sd = this.sunD, sp = this.cam.position.clone().addScaledVector(sd, 500).project(this.cam);
      const fw = new V3(0, 0, -1).applyQuaternion(this.cam.quaternion), vis = sp.z < 1 ? clamp((fw.dot(sd) - 0.55) / 0.35, 0, 1) * clamp(1.4 - Math.max(Math.abs(sp.x), Math.abs(sp.y)), 0, 1) * (this.E.sun[1] < 1 || this.m.night ? 0 : 0.6) : 0;
      this.sunUV = this.sunUV || new THREE.Vector2(); this.sunUV.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
      this.post.render(this.scene, this.cam, this.vmScene, this.vmCam, { time: this.t, ads: this.ads, hurt: Math.min(1, this.hurtT), sun: this.sunUV, sunVis: vis, exposure: this.m.night ? 1.25 : 1.05 });
      return;
    }
    this.r.clear(); this.r.render(this.scene, this.cam);
    this.r.clearDepth(); this.vmCam.fov = this.W && this.W.model.userData.rig ? lerp(this.W.model.userData.rig.fov[0], this.W.model.userData.rig.fov[1], this.ads) : lerp(54, 40, this.ads); this.vmCam.updateProjectionMatrix(); this.r.render(this.vmScene, this.vmCam);
  }
}
function rayBox(o, d, b){
  let tmin = 0, tmax = 1e9;
  for (const [oa, da, a0, a1] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) {
    if (Math.abs(da) < 1e-9) { if (oa < a0 || oa > a1) return null; continue; }
    let t1 = (a0 - oa) / da, t2 = (a1 - oa) / da; if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return null;
  }
  return tmin;
}
window.Shooter = Shooter;
})();
