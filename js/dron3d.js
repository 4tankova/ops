/* РІНО: Операція — 3D-модель FPV-дрона (з Blender) у кадрі камери:
   рама й пропелери видно, як у справжньому FPV-відео. Малюється окремим шаром поверх світу. */
(function(){
'use strict';
const THREE = window.THREE;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- мінімальний завантажувач .glb (без мережі, з base64) ---------- */
function b64ToBuf(b64){ const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
const COMP = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array, 5122: Int16Array, 5120: Int8Array };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function parseGLB(buf){
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('це не .glb');
  let off = 12, json = null, bin = null;
  while (off < dv.byteLength) {
    const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true), st = off + 8;
    if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, st, len)));
    else if (type === 0x004E4942) bin = buf.slice(st, st + len);
    off = st + len;
  }
  return { j: json, bin };
}
function accessor(j, bin, i, asIndex){
  const a = j.accessors[i], bv = j.bufferViews[a.bufferView], T = COMP[a.componentType], n = a.count * SIZE[a.type];
  const bytes = new Uint8Array(bin, (bv.byteOffset || 0) + (a.byteOffset || 0), n * T.BYTES_PER_ELEMENT).slice();
  let arr = new T(bytes.buffer);
  if (asIndex && T === Uint8Array) arr = Uint16Array.from(arr);
  return new THREE.BufferAttribute(arr, SIZE[a.type], !!a.normalized);
}
function loadGLB(b64){
  const { j, bin } = parseGLB(b64ToBuf(b64));
  const mats = (j.materials || []).map(m => {
    const p = m.pbrMetallicRoughness || {}, c = p.baseColorFactor || [1, 1, 1, 1];
    const mat = new THREE.MeshStandardMaterial({ name: m.name || '', metalness: p.metallicFactor != null ? p.metallicFactor : 1, roughness: p.roughnessFactor != null ? p.roughnessFactor : 1, side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide, fog: false });
    mat.color.setRGB(c[0], c[1], c[2]);
    if (c[3] < 1) { mat.transparent = true; mat.opacity = c[3]; }
    if (m.emissiveFactor) {
      mat.emissive.setRGB(m.emissiveFactor[0], m.emissiveFactor[1], m.emissiveFactor[2]);
      const ex = m.extensions && m.extensions.KHR_materials_emissive_strength;
      if (ex) mat.emissiveIntensity = ex.emissiveStrength;
    }
    return mat;
  });
  const meshes = (j.meshes || []).map(me => me.primitives.map(pr => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', accessor(j, bin, pr.attributes.POSITION));
    if (pr.attributes.NORMAL != null) geo.setAttribute('normal', accessor(j, bin, pr.attributes.NORMAL));
    if (pr.indices != null) geo.setIndex(accessor(j, bin, pr.indices, true));
    if (pr.attributes.NORMAL == null) geo.computeVertexNormals();
    return { geo, mat: pr.material != null ? mats[pr.material] : new THREE.MeshStandardMaterial() };
  }));
  const nodes = j.nodes.map(n => {
    const o = new THREE.Group(); o.name = n.name || '';
    if (n.matrix) new THREE.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale);
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    if (n.extras) Object.assign(o.userData, n.extras);
    if (n.mesh != null) meshes[n.mesh].forEach(p => { const m = new THREE.Mesh(p.geo, p.mat); m.name = o.name; o.add(m); });
    return o;
  });
  j.nodes.forEach((n, i) => (n.children || []).forEach(c => nodes[i].add(nodes[c])));
  const root = new THREE.Group();
  j.scenes[j.scene || 0].nodes.forEach(i => root.add(nodes[i]));
  return root;
}

/* ---------- текстура розмитого пропелера (смуги-«лопаті» на прозорому диску) ---------- */
function blurTexture(){
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), R = S / 2;
  g.translate(R, R);
  const ring = g.createRadialGradient(0, 0, R * 0.12, 0, 0, R);
  ring.addColorStop(0, 'rgba(255,255,255,0.0)'); ring.addColorStop(0.25, 'rgba(255,255,255,0.18)');
  ring.addColorStop(0.85, 'rgba(255,255,255,0.22)'); ring.addColorStop(0.95, 'rgba(255,255,255,0.75)'); ring.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = ring; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill();
  for (let b = 0; b < 3; b++) {
    const a0 = b * Math.PI * 2 / 3;
    for (let k = 0; k < 24; k++) {
      g.fillStyle = 'rgba(255,255,255,' + (0.06 * (1 - k / 24)).toFixed(3) + ')';
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 0.97, a0 - k * 0.035 - 0.05, a0 - k * 0.035 + 0.05); g.closePath(); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------- вид дрона в кадрі ---------- */
class DroneView {
  constructor(){
    this.ok = false; this.visible = false;
    if (!window.RINO_DRONE_GLB) return;
    try { this.model = loadGLB(window.RINO_DRONE_GLB); } catch (e) { console.warn('Дрон 3D не завантажено:', e); return; }
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(90, 1, 0.003, 2);
    /* камера стоїть там, де об'єктив FPV-камери, трохи нижче й позаду — щоб у кадр потрапляли пропелери */
    this.cam.position.set(0, -0.008, -0.095);
    this.cam.rotation.set(0.44, 0, 0, 'YXZ');
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x445533, 1.5);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.2);
    this.scene.add(this.hemi, this.sun, this.model);
    this.sunDir = new THREE.Vector3(0.35, 0.85, 0.35);
    this.Y = new THREE.Vector3(0, 1, 0);
    /* ховаємо камеру самого дрона (вона закривала б кадр) */
    this.model.traverse(o => { if (/^Kamera/.test(o.name)) o.visible = false; });
    /* пропелери: лопаті + диск розмиття */
    const tex = blurTexture(), geo = new THREE.CircleGeometry(0.066, 48);
    this.props = [];
    this.model.traverse(o => {
      if (!/^Prop_(FR|FL|BL|BR)$/.test(o.name)) return;
      const blades = o.children.slice();
      let col = 0xff7a10;
      o.traverse(m => { if (m.isMesh && m.material && m.material.color) col = m.material.color.getHex(); });
      const disc = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, color: col, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      disc.rotation.x = -Math.PI / 2; disc.position.y = 0.001; disc.renderOrder = 2;
      const spinner = new THREE.Group(); spinner.add(disc); o.add(spinner);
      this.props.push({ o, blades, spinner, dir: o.userData.spin || 1 });
    });
    this.thr = 0; this.t = 0;
    this.ok = true;
  }
  setEnv(E){
    if (!this.ok || !E) return;
    this.hemi.color.setHex(E.hemi[0]); this.hemi.groundColor.setHex(E.hemi[1]); this.hemi.intensity = E.hemi[2] * 0.9;
    this.sun.color.setHex(E.sun[0]); this.sun.intensity = E.sun[1] * 0.9;
    this.sunDir.set(E.sunDir[0], E.sunDir[1], E.sunDir[2]).normalize();
  }
  /* гра: Game з fpv.js; spinning=false — мотори стоять (лопаті видно чітко) */
  update(dt, game){
    const D = game && game.drone;
    const show = this.ok && D && D.kind === 'fpv' && game.camMode === 0 && D.alive && !game.kc && !game.over && game.settings.droneView !== false;
    this.visible = !!show; if (!show) return;
    this.t += dt;
    const thr = clamp(D.speed / 40 + Math.abs(D.climb) * 0.2, 0, 1);
    this.thr = lerp(this.thr, thr, dt * 5);
    for (const p of this.props) {
      p.blades.forEach(b => b.visible = false);
      p.spinner.rotation.y += dt * (5 + this.thr * 9) * p.dir;
      p.spinner.children[0].material.opacity = 0.38 + this.thr * 0.2;
    }
    /* вібрація рами від моторів */
    const v = 0.00025 + this.thr * 0.0004;
    this.model.position.set((Math.random() - 0.5) * v, (Math.random() - 0.5) * v, 0);
    /* сонце світить з того ж боку, що й у світі */
    this.sun.position.copy(this.sunDir).applyAxisAngle(this.Y, -(D.yaw - Math.PI / 2));
    const c = game.camera;
    if (this.cam.fov !== c.fov || this.cam.aspect !== c.aspect) { this.cam.fov = c.fov; this.cam.aspect = c.aspect; this.cam.updateProjectionMatrix(); }
  }
  render(renderer){
    if (!this.visible) return;
    const ac = renderer.autoClear; renderer.autoClear = false;
    renderer.clearDepth(); renderer.render(this.scene, this.cam);
    renderer.autoClear = ac;
  }
}
window.RinoLoadGLB = loadGLB;
window.RinoDroneView = DroneView;
})();
