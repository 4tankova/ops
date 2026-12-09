(function(){
'use strict';
/* РІНО: готові моделі оточення (js/props_models.js) — дерева, будинки, цивільні авто, декор, ворожі дрони.
   Props.parts(name) → [{geometry, material}] (спільні, для InstancedMesh); Props.make(name) → THREE.Group */
const THREE = window.THREE;
const D = window.RINO_PROPS, CACHE = {}, TEXC = {};
function texOf(id){
  if (TEXC[id]) return TEXC[id];
  const img = new Image(), t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  img.onload = () => { t.needsUpdate = true; }; img.src = D.tex[id];
  return TEXC[id] = t;
}
function parts(name){
  if (!D || !D.m[name]) return null;
  if (CACHE[name]) return CACHE[name];
  const src = D.m[name];
  if (!src._buf) { const b = atob(src.bin), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); src._buf = u.buffer; }
  const buf = src._buf;
  return CACHE[name] = src.g.map(g => {
    const q = new Int16Array(buf, g.p, g.vc * 3), nn = new Int8Array(buf, g.n, g.vc * 4), uu = new Uint16Array(buf, g.u, g.vc * 2);
    const P = new Float32Array(g.vc * 3), N = new Float32Array(g.vc * 3), U = new Float32Array(g.vc * 2);
    for (let i = 0; i < g.vc; i++) {
      for (let k = 0; k < 3; k++) { P[i * 3 + k] = g.mn[k] + (q[i * 3 + k] + 32768) / 65535 * g.sz[k]; N[i * 3 + k] = nn[i * 4 + k] / 127; }
      U[i * 2] = g.um[0] + uu[i * 2] / 65535 * g.us[0]; U[i * 2 + 1] = g.um[1] + uu[i * 2 + 1] / 65535 * g.us[1];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    geo.setIndex(new THREE.BufferAttribute(g.i32 ? new Uint32Array(buf, g.i, g.ic).slice() : new Uint16Array(buf, g.i, g.ic).slice(), 1));
    geo.computeBoundingSphere(); geo.userData.keep = true;
    const o = { color: new THREE.Color(g.col[0], g.col[1], g.col[2]), roughness: g.glass ? 0.15 : 0.85, metalness: g.glass ? 0.4 : 0.05, side: THREE.DoubleSide };
    if (g.img) o.map = texOf(g.img);
    if (g.alpha) { o.alphaTest = 0.45; o.transparent = false; }
    if (g.glass) { o.transparent = true; o.opacity = Math.min(0.75, g.op); o.color.multiplyScalar(0.35); }
    const mat = new THREE.MeshStandardMaterial(o); mat.userData.prop = name; mat.userData.leaf = !!g.leaf;
    if (g.alpha) mat.shadowSide = THREE.DoubleSide;
    if (g.alpha && !g.leaf && /^(tree_|bush)/.test(name)) mat.color.multiplyScalar(1.7);  // темні хвойні текстури
    return { geometry: geo, material: mat };
  });
}
function make(name){
  const P = parts(name); if (!P) return null;
  const g = new THREE.Group();
  P.forEach(p => { const m = new THREE.Mesh(p.geometry, p.material); m.castShadow = true; m.receiveShadow = true; g.add(m); });
  return g;
}
function size(name){ const P = parts(name); if (!P) return null; const b = new THREE.Box3(); P.forEach(p => { p.geometry.computeBoundingBox(); b.union(p.geometry.boundingBox); }); return b; }
window.Props = { has: n => !!(D && D.m[n]), parts, make, size, names: () => D ? Object.keys(D.m) : [] };
})();
