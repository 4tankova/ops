(function(){
const V2 = THREE.Vector2;
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const BRIGHT = `uniform sampler2D t; uniform sampler2D tv; uniform float th; varying vec2 vUv;
void main(){ vec4 v = texture2D(tv, vUv); vec3 c = mix(texture2D(t, vUv).rgb, v.rgb, v.a); float l = max(c.r, max(c.g, c.b)); float k = smoothstep(th, th * 2.2, l); gl_FragColor = vec4(c * k, 1.); }`;
const BLUR = `uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
void main(){ vec3 c = texture2D(t, vUv).rgb * .227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * .07; gl_FragColor = vec4(c, 1.); }`;
const AO = `uniform sampler2D td; uniform float n; uniform float f; uniform vec2 px; uniform float proj; varying vec2 vUv;
float vz(vec2 uv){ float d = texture2D(td, uv).x; return (n * f) / ((f - n) * d - f); }
void main(){
  float z = vz(vUv); if (z < -f * .98) { gl_FragColor = vec4(1.); return; }
  float r = clamp(.55 * proj / -z, 3., 40.), ao = 0.;
  for (int i = 0; i < 12; i++) { float a = float(i) * 2.399 + fract(sin(dot(vUv, vec2(12.9898, 78.233))) * 43758.5) * 6.28; float s = (float(i) + .5) / 12.; vec2 o = vec2(cos(a), sin(a)) * r * s * px;
    float zz = vz(vUv + o), dz = zz - z; ao += clamp(dz / .6, 0., 1.) * (1. - smoothstep(.6, 2.2, dz)); }
  ao = 1. - ao / 12. * 1.1; gl_FragColor = vec4(vec3(clamp(ao, 0., 1.)), 1.); }`;
const FINAL = `uniform sampler2D t; uniform sampler2D tv; uniform sampler2D b1; uniform sampler2D b2; uniform sampler2D ta; uniform float useAO;
uniform float time; uniform float ads; uniform float hurt; uniform vec2 sun; uniform float sunVis; uniform vec2 px; uniform float aspect; uniform float exposure; uniform float sat; uniform vec3 tint; uniform float grain;
varying vec2 vUv;
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 uv = vUv, cc = uv - .5; float r = length(cc * vec2(aspect, 1.));
  float ca = .0016 * r * r * 2.5;
  vec3 c; c.r = texture2D(t, uv + cc * ca).r; c.g = texture2D(t, uv).g; c.b = texture2D(t, uv - cc * ca).b;
  if (ads > .01) { float k = ads * smoothstep(.45, .9, r) * .9; vec3 bl = vec3(0.); for (int i = 0; i < 6; i++) { float a = float(i) * 1.047; bl += texture2D(t, uv + vec2(cos(a), sin(a)) * px * k * 2.5).rgb; } c = mix(c, bl / 6., clamp(k, 0., 1.)); }
  if (useAO > .5) { float ao = 0.; ao += texture2D(ta, uv + px * vec2(1.5, 1.5)).r; ao += texture2D(ta, uv + px * vec2(-1.5, 1.5)).r; ao += texture2D(ta, uv + px * vec2(1.5, -1.5)).r; ao += texture2D(ta, uv + px * vec2(-1.5, -1.5)).r; c *= mix(1., ao * .25, .85); }
  vec4 v = texture2D(tv, uv); c = mix(c, v.rgb, v.a);
  c += texture2D(b1, uv).rgb * .22 + texture2D(b2, uv).rgb * .3;
  if (sunVis > 0.) { vec2 d = (uv - sun) * vec2(aspect, 1.); float g = exp(-length(d) * 7.) * .9 + exp(-length(d) * 40.) * 1.4; c += vec3(1., .86, .62) * g * sunVis;
    for (int i = 1; i < 4; i++) { vec2 gp = mix(sun, vec2(.5), float(i) * .55); float gd = length((uv - gp) * vec2(aspect, 1.)); c += vec3(.5, .7, 1.) * smoothstep(.06 / float(i), 0., gd) * .05 * sunVis; } }
  c *= exposure; c = aces(c);
  float l = dot(c, vec3(.299, .587, .114)); c = mix(vec3(l), c, sat);
  c = mix(c, c * tint, .35); c = mix(c, vec3(l) * vec3(1., .25, .2) + c * .3, hurt * .7);
  c *= 1. - smoothstep(.5, 1.2, r) * (.4 + hurt * .5);
  c = pow(c, vec3(1. / 2.2));
  c += (h(uv * 731. + time) - .5) * grain;
  gl_FragColor = vec4(c, 1.); }`;

class Post {
  constructor(r, opt){
    this.r = r; this.q = opt || {}; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.sc = new THREE.Scene(); this.sc.add(this.quad); this.quad.frustumCulled = false;
    const M = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.mBright = M(BRIGHT, { t: { value: null }, tv: { value: null }, th: { value: 2.2 } });
    this.mBlur = M(BLUR, { t: { value: null }, d: { value: new V2() } });
    this.mAO = M(AO, { td: { value: null }, n: { value: 0.05 }, f: { value: 1400 }, px: { value: new V2() }, proj: { value: 1 } });
    this.mFinal = M(FINAL, { t: { value: null }, tv: { value: null }, b1: { value: null }, b2: { value: null }, ta: { value: null }, useAO: { value: 0 }, time: { value: 0 }, ads: { value: 0 }, hurt: { value: 0 }, sun: { value: new V2() }, sunVis: { value: 0 }, px: { value: new V2() }, aspect: { value: 1 }, exposure: { value: 1 }, sat: { value: 1.12 }, tint: { value: new THREE.Vector3(1.04, 1.0, 0.93) }, grain: { value: 0.035 } });
    this.w = this.h = 0;
  }
  rt(w, h, o){ return new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), Object.assign({ type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }, o || {})); }
  setSize(w, h){
    if (w === this.w && h === this.h) return; this.w = w; this.h = h;
    ['main', 'vm', 'b0', 'b1', 'b1b', 'b2', 'b2b', 'ao'].forEach(k => this[k] && this[k].dispose());
    const aa = this.q.aa !== false ? 4 : 0;
    this.main = this.rt(w, h, { depthBuffer: true, samples: aa, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    this.vm = this.rt(w, h, { depthBuffer: true, samples: aa });
    this.b0 = this.rt(w / 2, h / 2); this.b1 = this.rt(w / 4, h / 4); this.b1b = this.rt(w / 4, h / 4); this.b2 = this.rt(w / 8, h / 8); this.b2b = this.rt(w / 8, h / 8);
    this.ao = this.rt(w / 2, h / 2, { type: THREE.UnsignedByteType });
  }
  pass(mat, target){ this.quad.material = mat; this.r.setRenderTarget(target || null); this.r.render(this.sc, this.cam); }
  blur(src, tmp, dst, w, h){ this.mBlur.uniforms.t.value = src.texture; this.mBlur.uniforms.d.value.set(1 / w, 0); this.pass(this.mBlur, tmp); this.mBlur.uniforms.t.value = tmp.texture; this.mBlur.uniforms.d.value.set(0, 1 / h); this.pass(this.mBlur, dst); }
  render(scene, cam, vmScene, vmCam, o){
    const r = this.r, size = r.getDrawingBufferSize(new V2()); this.setSize(size.x, size.y);
    const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping;
    r.setRenderTarget(this.main); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, cam);
    r.setRenderTarget(this.vm); r.setClearColor(0x000000, 0); r.clear(); if (vmScene) r.render(vmScene, vmCam); r.setClearColor(0x000000, 1);
    this.mBright.uniforms.t.value = this.main.texture; this.mBright.uniforms.tv.value = this.vm.texture; this.pass(this.mBright, this.b0);
    this.mBlur.uniforms.t.value = this.b0.texture; this.blur(this.b0, this.b1b, this.b1, this.b1.width, this.b1.height);
    this.blur(this.b1, this.b2b, this.b2, this.b2.width, this.b2.height);
    const useAO = this.q.ao !== false;
    if (useAO) { const U = this.mAO.uniforms; U.td.value = this.main.depthTexture; U.n.value = cam.near; U.f.value = cam.far; U.px.value.set(1 / this.ao.width, 1 / this.ao.height); U.proj.value = this.ao.height / (2 * Math.tan(cam.fov * Math.PI / 360)); this.pass(this.mAO, this.ao); }
    const F = this.mFinal.uniforms;
    F.t.value = this.main.texture; F.tv.value = this.vm.texture; F.b1.value = this.b1.texture; F.b2.value = this.b2.texture; F.ta.value = this.ao.texture; F.useAO.value = useAO ? 1 : 0;
    F.time.value = (o.time || 0) % 100; F.ads.value = o.ads || 0; F.hurt.value = o.hurt || 0; F.px.value.set(1 / size.x, 1 / size.y); F.aspect.value = size.x / size.y; F.exposure.value = o.exposure || 1;
    F.sunVis.value = o.sunVis || 0; if (o.sun) F.sun.value.copy(o.sun);
    this.pass(this.mFinal, null);
    r.toneMapping = tm;
  }
}
window.RinoPost = Post;
})();
