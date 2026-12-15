(function(){
'use strict';
const Game = window.Game, Sfx = window.Sfx, mm = window.mm, DIFFS = window.DIFFS;
const SKY = window.MISSIONS, TRAIN = window.TRAIN || [], DRILLS = window.DRILLS || [];
let MODE = 'sky';
const LIST = () => MODE === 'train' ? TRAIN : MODE === 'drill' ? DRILLS : SKY;
const LID = (m, d) => window.levelId(m, d);

const $ = id => document.getElementById(id);
const Acc = window.RinoAccount;
const SKEY = 'rino-ops-v1';
const touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
if (!touch) document.body.classList.add('kbd');

let P = (() => { try { return JSON.parse(localStorage.getItem(SKEY)) || {}; } catch (e) { return {}; } })();
P.stars = P.stars || {}; P.best = P.best || {}; P.set = Object.assign({ sens: 1, invert: false, quality: touch ? 'low' : 'high', sound: true, music: true, diff: 1, killcam: true }, P.set || {});
if (window.RinoInput) { window.RinoInput.setCfg(P.set.pad); P.set.pad = window.RinoInput.cfg; }
if (P.set.dmode == null) P.set.dmode = 0;
const DM = () => window.DRILL_MODES || [];
const DK = m => (m ? m.drill : MODE === 'drill') ? P.set.dmode : P.set.diff;
const DNAMES = m => (m ? m.drill : MODE === 'drill') ? DM().map(x => x.name) : DIFFS.map(d => d.name);
P.bb = P.bb || 0; P.up = Object.assign({ bat: 0, eng: 0, boom: 0, ant: 0, ammo: 0 }, P.up || {}); P.hunt = P.hunt || {};
const saveP = () => { try { localStorage.setItem(SKEY, JSON.stringify(P)); } catch (e) {} };

const GFX_PRESETS = {
  low:   { res: 0.6,  shadows: 0, dist: 0.75, trees: 0.5,  grass: false, fx: 0, aa: false, fps: 30, bg3d: false, clouds: false },
  med:   { res: 0.85, shadows: 1, dist: 0.9,  trees: 0.75, grass: false, fx: 1, aa: true,  fps: 60, bg3d: true,  clouds: true },
  high:  { res: 1,    shadows: 2, dist: 1,    trees: 1,    grass: true,  fx: 2, aa: true,  fps: 60, bg3d: true,  clouds: true },
  ultra: { res: 1.35, shadows: 3, dist: 1.3,  trees: 1.25, grass: true,  fx: 2, aa: true,  fps: 0,  bg3d: true,  clouds: true }
};
function detectGfx(){
  let gpu = '';
  try { const c = document.createElement('canvas'), gl = c.getContext('webgl'); const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'); gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) {}
  const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
  const weakGpu = /Mali-4|Mali-T|Adreno \(TM\) [3-5]\d\d|PowerVR|SwiftShader|llvmpipe|Intel\(R\) HD Graphics [2-5]/i.test(gpu);
  const strongGpu = /RTX|GTX 1[06-9]|RX [5-7]\d\d\d|Radeon Pro|Apple M[1-9]|Adreno \(TM\) 7[3-9]\d/i.test(gpu);
  let lvl = touch ? (cores >= 8 && mem >= 6 && !weakGpu ? 'med' : 'low') : (weakGpu ? 'med' : strongGpu && cores >= 8 ? 'ultra' : 'high');
  return { lvl, gpu: gpu.replace(/ANGLE \(/, '').split(/[,(]/)[0].trim().slice(0, 40), cores, mem };
}
const DEV = detectGfx();
P.set.gfx = Object.assign({ preset: 'auto', fpsMeter: false }, GFX_PRESETS[DEV.lvl], P.set.gfx || {});
function gfx(){ const g = P.set.gfx; return g.preset === 'auto' ? Object.assign({}, GFX_PRESETS[DEV.lvl], { preset: 'auto', fpsMeter: g.fpsMeter }) : g; }
function syncQuality(){ const g = gfx(); P.set.quality = g.shadows > 0 || g.trees >= 1 ? 'high' : 'low'; window.RINO_GFX = g; }
syncQuality();
const starsOf = (m, d) => P.stars[LID(m, d)] || 0;
const maxStars = m => Math.max(starsOf(m, 0), starsOf(m, 1), starsOf(m, 2));
const totalStars = () => LIST().reduce((a, m) => a + maxStars(m), 0);
const MAXS = () => LIST().length * 3;
const inMode = (md, f) => { const o = MODE; MODE = md; try { return f(); } finally { MODE = o; } };
const unlocked = m => m.n === 1 || maxStars(LIST()[m.n - 2]) > 0;
const diffName = () => DIFFS[P.set.diff].name;

function toast(t){ const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2400); }
function show(id){ ['menu', 'missions', 'brief'].forEach(s => $(s).hidden = s !== id); }
function el(t, c, txt){ const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
const fmt = s => mm(s);

const sfx = new Sfx(); sfx.setOn(P.set.sound);
const music = $('music'); music.volume = 0.45;
function musicOn(v){ if (v && P.set.sound && P.set.music) music.play().catch(() => {}); else music.pause(); }
addEventListener('pointerdown', () => { sfx.unlock(); if (!$('menu').hidden || !$('missions').hidden) musicOn(true); }, { once: true });

let game, shooter, active = null, cur = null;
const UI = {
  setup(g){
    const D = g.drone, b = D.kind === 'bomber';
    $('hud').hidden = false; $('pauseBtn').hidden = false; $('ctl').hidden = !touch; $('kbdHint').hidden = touch;
    $('wind').hidden = !b || !(g.wind.x || g.wind.z);
    $('ammoTxt').textContent = '';
    $('cross').style.display = ''; $('horizon').style.display = b ? 'none' : '';
    $('modeTxt').textContent = b ? 'MAVIC · СКИД' : 'FPV 7"';
    $('kbdHint').textContent = b ? 'W/S — вперед/назад · A/D — поворот · Q/E — вище/нижче · Shift — швидше · ПРОБІЛ — скид · Z — зум · H — додому · C — камера' + (g.env.night ? ' · T — тепловізор' : '') + ' · Esc — пауза'
      : 'A/D — поворот · W/S — вгору/вниз · Shift — буст · X — зависання · C — камера · Esc — пауза';
    $('stickHint').textContent = b ? 'Лівий палець: ↑↓ вперед/назад · ←→ поворот' : 'Лівий палець: ←→ поворот · ↑↓ вгору/вниз';
    const cb = $('cbtns'); cb.textContent = '';
    const mk = (txt, cls, down, up) => { const x = el('button', 'cb ' + (cls || ''), txt); x.addEventListener('pointerdown', e => { e.preventDefault(); x.classList.add('press'); down && down(); }); const u = () => { x.classList.remove('press'); up && up(); }; x.addEventListener('pointerup', u); x.addEventListener('pointercancel', u); x.addEventListener('pointerleave', u); return x; };
    cb.style.gridTemplateColumns = b ? 'auto auto auto' : 'auto auto';
    if (b) {
      cb.append(mk('▲ ВИЩЕ', '', () => g.input.up = 1, () => g.input.up = 0), mk('📷', '', () => g.toggleCam()), mk('🔍 1×', 'zoomb', () => g.cycleZoom()));
      cb.append(mk('▼ НИЖЧЕ', '', () => g.input.up = -1, () => g.input.up = 0), mk('🏠 RTH', 'rthb', () => g.toggleRth()), g.env.night ? mk('ТПВ', 'on nvb', () => g.toggleThermal()) : el('span'));
      cb.append(el('span'), mk('⏩ ШВИДШЕ', '', () => g.input.boost = true, () => g.input.boost = false), mk('💣 СКИД', 'big', () => g.dropPressed()));
    } else {
      cb.append(mk('📷', '', () => g.toggleCam()), g.env.night ? mk('ТПВ', 'on nvb', () => g.toggleThermal()) : el('span'));
      cb.append(mk('⏸ ЗАВИС', 'hovb', () => g.toggleHover()), mk('🚀 БУСТ', 'big', () => g.input.boost = true, () => g.input.boost = false));
    }
    this.markers = new Map(); $('markers').textContent = '';
    this.ammo(); this.osdT = 0; this.message('', 0);
    if (g.m.drones) $('ammoTxt').textContent = '🛩 ДРОНІВ: ' + (g.dronesLeft + 1);
    rotateHint();
  },
  message(t, dur, cls){ const m = $('msg'); m.textContent = t; m.className = 'osd ' + (cls || ''); m.style.opacity = t ? 1 : 0; clearTimeout(this.mt); if (dur) this.mt = setTimeout(() => m.style.opacity = 0, dur * 1000); },
  thermal(nv){ $('thermal').hidden = !nv; $('thermal').textContent = ['', '▣ ТЕПЛОВІЗОР · WHITE HOT', '▣ ТЕПЛОВІЗОР · BLACK HOT', '◉ НІЧНЕ БАЧЕННЯ'][nv || 0]; document.querySelectorAll('.nvb').forEach(b => { b.classList.toggle('on', !!nv); b.textContent = ['ВИМК', 'ТПВ', 'ТПВ-Ч', 'ПНБ'][nv || 0]; }); },
  weather(w){ $('hud').classList.toggle('rainy', w === 'rain'); },
  points(v, combo, hvt){ const e = $('ptsPop'); e.textContent = '+' + v + ' ОЧОК' + (hvt ? ' ★' : '') + (combo > 1 ? '  ·  КОМБО ×' + combo : ''); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); clearTimeout(this.pt); this.pt = setTimeout(() => e.classList.remove('on'), 1300); this.osdT = 0; },
  cine(on){ $('hud').classList.toggle('cine', on); if (on) $('lost').hidden = true; },
  sam(lock, missile){ const e = $('samTxt'); e.hidden = !(lock > 0.05 || missile); e.textContent = missile ? '⚠ РАКЕТА! ВНИЗ, ДО ЗЕМЛІ!' : lock >= 1 ? '⚠ ЗАХОПЛЕННЯ ЦІЛІ!' : '⚠ ОПРОМІНЕННЯ РЛС ' + Math.round(lock * 100) + '%'; },
  ammo(){ const D = game.drone; if (D.kind === 'bomber') $('ammoTxt').textContent = !(D.ammo0 || game.m.ammo) ? '' : '💣 ' + D.ammo + '/' + (D.ammo0 || game.m.ammo || 0) + (D.kits ? ' +' + D.kits : ''); },
  kill(){ this.osdT = 0; },
  respawn(used, left){ $('lost').hidden = true; $('ammoTxt').textContent = '🛩 ДРОНІВ: ' + (left + 1); this.message(used + '-Й ДРОН У ПОВІТРІ', 1.6, 'good'); },
  danger(v){ $('danger').style.boxShadow = v > 0.02 ? 'inset 0 0 ' + Math.round(40 + v * 120) + 'px ' + Math.round(v * 40) + 'px rgba(255,40,30,' + (0.25 + v * 0.5).toFixed(2) + ')' : 'none'; $('dangerTxt').hidden = v < 0.05; },
  lost(t, s){ $('lostT').textContent = t; $('lostS').textContent = s || ''; $('lost').hidden = false; noiseLoop($('lost').querySelector('canvas'), () => !$('lost').hidden, 1); },
  pause(){ if (!active || !active.running || active.over) return; active.pause(true); $('pauseM').hidden = false; },
  frame(dt, o){
    const g = game, D = g.drone;

    $('noise').style.opacity = (o.reb * 0.9).toFixed(2);
    if (o.reb > 0.02) drawNoise($('noise'), o.reb);
    $('horizon').style.transform = 'translateY(' + (D.camPitch * 220).toFixed(0) + 'px) rotate(' + (D.roll * 57).toFixed(1) + 'deg)';
    this.markersUpdate();
    this.osdT -= dt; if (this.osdT > 0) return; this.osdT = 0.1;
    const bat = Math.max(0, D.battery);
    $('bat').firstChild.style.width = (bat * 0.4).toFixed(0) + 'px'; $('bat').classList.toggle('low', bat < 20);
    $('batTxt').textContent = Math.round(bat) + '% ' + (14.2 + bat * 0.026).toFixed(1) + 'V';
    $('batTxt').className = bat < 20 ? 'bad' : '';
    const left = Math.max(0, g.timeLimit - g.t);
    $('timeTxt').textContent = '⏱ ' + fmt(g.t) + '  ·  лишилось ' + fmt(left); $('timeTxt').className = left < 20 ? 'warn' : '';
    $('sigTxt').textContent = 'RSSI ' + Math.round(D.signal) + (o.reb > 0.15 ? '  РЕБ!' : ''); $('sigTxt').className = D.signal < 40 ? 'bad' : D.signal < 75 ? 'warn' : '';
    $('altTxt').textContent = 'ВИС ' + Math.round(o.agl) + 'м';
    $('spdTxt').textContent = 'ШВ ' + Math.round(D.vel.length() * 3.6) + 'км/г';
    let goal = '';
    if (g.m.fiber) $('ammoTxt').textContent = '🧵 КАБЕЛЬ ' + Math.max(0, Math.round(D.cable || g.m.fiber)) + 'м · 🛩 ' + (g.dronesLeft + 1);
    if (g.m.mode === 'course') goal = g.courseInfo();
    else if (g.m.mode === 'rings') goal = 'КІЛЬЦЯ ' + g.ringIdx + '/' + g.rings.length;
    else if (g.m.mainOnly) { const mt = g.targets.find(t => t.main); goal = 'ЦІЛЬ: ' + (mt.type === 'bridge' ? 'МІСТ ' + (mt.maxHp - mt.hp) + '/' + mt.maxHp : mt.type === 'hq' ? 'КП' : mt.type === 'mlrs' ? '«ГРАД»' : mt.type === 'tigr' ? 'КОМАНДИР' : mt.type.toUpperCase()) + ' ' + Math.round(distTo(mt)) + 'м'; }
    else if (g.m.hunt) goal = 'ОЧКИ ' + g.points + '  ·  ЗНИЩЕНО ' + g.destroyed;
    else if (g.m.flyers) goal = 'ШАХЕДИ ' + g.destroyedCount() + '/' + g.need() + '  ·  ПРОРВАЛОСЬ ' + g.convoy.escaped;
    else goal = 'ЦІЛІ ' + g.destroyedCount() + '/' + g.need() + (g.convoy ? '  ·  ВТЕКЛО ' + g.convoy.escaped : '');
    $('goalTxt').textContent = goal;
    if (!$('wind').hidden) { const a = Math.atan2(g.wind.z, g.wind.x) + D.yaw; $('wind').firstChild.style.transform = 'rotate(' + (a * 57.3 + 90).toFixed(0) + 'deg)'; $('windTxt').textContent = 'ВІТЕР ' + g.wind.length().toFixed(1) + 'м/с'; }
  },
  markersUpdate(){
    const g = game, list = [];
    if (g.m.mode === 'course') { const C = g.course[g.cIdx]; if (C) list.push({ key: 'c' + g.cIdx, p: C.pos, cls: 'ring', txt: '' }); }
    else if (g.m.mode === 'rings') { const r = g.rings[g.ringIdx]; if (r) list.push({ key: 'r', p: r.pos, cls: 'ring', txt: '' }); }
    else g.targets.forEach((t, i) => { if (t.alive && (!t.convoy || t.g.visible)) list.push({ key: 't' + i, p: t.pos.clone().setY(t.pos.y + (t.fly ? 1 : 3)), cls: t.main || t.hvt ? 'main' : '', txt: t.hvt ? '★ ' + Math.ceil(t.hvt) + 'с' : ({ btr: '', msta: 'МСТА', bridge: 'МІСТ', hq: 'ШТАБ', sam: 'ЗРК', rebst: 'РЕБ', gun: 'ГАУБИЦЯ', heli: 'ГЕЛІК', shahed: 'ШАХЕД', loco: 'ЛОКОМОТИВ', fuel: 'ЦИСТЕРНА', mlrs: t.main ? 'ГРАД' : '' })[t.type] || '' }); });
    if (g.gates && g.m.mode !== 'course') g.gates.forEach((G, i) => { if (!G.done) list.push({ key: 'g' + i, p: G.pos, cls: 'ring', txt: G.net ? 'СІТКА' : 'ВОРОТА' }); });
    const seen = new Set(), W = innerWidth, H = innerHeight;
    for (const it of list) {
      seen.add(it.key);
      let e = this.markers.get(it.key);
      if (!e) { e = el('div', 'mk'); e.appendChild(el('i')); e.appendChild(el('span')); $('markers').appendChild(e); this.markers.set(it.key, e); }
      const s = g.project(it.p), d = g.drone.pos.distanceTo(it.p);
      let x = s.x, y = s.y, edge = false;
      if (s.behind) { x = W - x; y = H - y; }
      if (s.behind || x < 40 || x > W - 40 || y < 90 || y > H - 60) { edge = true; x = Math.min(W - 40, Math.max(40, x)); y = Math.min(H - 60, Math.max(90, y)); if (s.behind) y = H - 60; }
      e.className = 'mk ' + it.cls + (edge ? ' edge' : '');
      e.style.left = x + 'px'; e.style.top = y + 'px';
      e.lastChild.textContent = (it.txt ? it.txt + ' ' : '') + Math.round(d) + 'м';
    }
    for (const [k, e] of this.markers) if (!seen.has(k)) { e.remove(); this.markers.delete(k); }
  },
  end(res){ endScreen(res); }
};
function distTo(t){ return t ? game.drone.pos.distanceTo(t.pos) : 0; }

function drawNoise(c, k){
  const x = c.getContext('2d'), d = x.createImageData(c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const v = Math.random() * 255; a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = Math.random() < k ? 255 : 0; }
  for (let y = 0; y < c.height; y++) if (Math.random() < k * 0.08) for (let xx = 0; xx < c.width; xx++) { const i = (y * c.width + xx) * 4; a[i] = a[i + 1] = a[i + 2] = 255; a[i + 3] = 200; }
  x.putImageData(d, 0, 0);
}
function noiseLoop(c, alive, k){ const f = () => { if (!alive()) return; drawNoise(c, k); requestAnimationFrame(f); }; f(); }

(() => {
  const z = $('stickZone'), st = $('stick'), kn = $('knob'); let id = null, ox = 0, oy = 0;
  z.addEventListener('pointerdown', e => { id = e.pointerId; ox = e.clientX; oy = e.clientY; st.style.display = 'block'; st.style.left = ox + 'px'; st.style.top = oy + 'px'; try { z.setPointerCapture(id); } catch (er) {} move(e); });
  const move = e => {
    if (e.pointerId !== id || !game) return;
    let dx = e.clientX - ox, dy = e.clientY - oy; const R = 58, l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; }
    kn.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    const dz = v => Math.abs(v) < 0.08 ? 0 : v;
    game.input.x = dz(dx / R); game.input.y = dz(-dy / R);
  };
  z.addEventListener('pointermove', move);
  const up = e => { if (e.pointerId !== id) return; id = null; st.style.display = 'none'; kn.style.transform = ''; if (game) { game.input.x = 0; game.input.y = 0; } };
  z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
})();
function rotateHint(){ $('rotate').hidden = !(touch && innerHeight > innerWidth && active && active.running); }
addEventListener('resize', rotateHint);
setInterval(() => { $('rotate').hidden = true; }, 6000);

const DAY = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const DMODS = [
  { t: 'Нічна зміна', d: 'летиш уночі з тепловізором', ok: m => m.env !== 'night', a: m => { m.env = 'night'; } },
  { t: 'Шквальний вітер', d: 'пориви зносять дрон і скиди', a: m => { m.gust = 2.2; if (m.drone === 'bomber') m.wind = [((m.wind || [0, 0])[0]) * 1.5 + 1.4, ((m.wind || [0, 0])[1]) * 1.5 + 0.8]; } },
  { t: 'Півбатареї', d: 'старт з половиною заряду', a: m => { m.battery = Math.min(m.battery || 100, 50); } },
  { t: 'Без бусту', d: 'прискорення не працює', ok: m => m.drone === 'fpv', a: m => { m.noBoost = true; } },
  { t: 'Посилений РЕБ', d: 'глушіння сильніше й ширше', ok: m => !m.fiber, a: m => { const t0 = (m.targets || [])[0] || { x: 0, z: 0 }; m.reb = m.reb && m.reb.length ? m.reb.map(r => [r[0], r[1], r[2] * 1.35]) : [[t0.x, t0.z, 170]]; } },
  { t: 'Мисливці', d: 'ворожі FPV і розвідка активніші', ok: m => !m.flyers, a: m => { m.efpv = true; m.recon = true; } }];
function dailyMission(){
  const key = DAY(); let h = 2166136261; for (const ch of key) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; };
  let top = 0; SKY.forEach(m => { if (inMode('sky', () => maxStars(m)) > 0) top = Math.max(top, m.n); });
  const pool = SKY.filter(m => m.n <= Math.max(3, top + 1));
  const base = pool[Math.floor(rnd() * pool.length)];
  const mods = DMODS.filter(x => !x.ok || x.ok(base)), mod = mods[Math.floor(rnd() * mods.length)];
  const m = Object.assign({}, base, { daily: true, day: key, mod: mod.t });
  mod.a(m);
  const T = m.mode === 'drop' ? { t: 'ammo', v: (m.need || 3) + 1, txt: 'Не більше ' + ((m.need || 3) + 1) + ' скидів' } : m.mode === 'kamikaze' && m.drones ? { t: 'drones', v: m.need || 1, txt: 'Кожен дрон у ціль' } : { t: 'bat', v: 25, txt: 'Фініш із зарядом ≥ 25%' };
  const ts = Math.round(m.time * 0.6);
  m.tasks = [T, { t: 'time', s: ts, txt: 'Швидше за ' + Math.floor(ts / 60) + ':' + String(ts % 60).padStart(2, '0') }];
  m.hint3 = () => '☆ ' + m.tasks.map(x => x.txt).join('  ☆ ') + '. Кожне завдання +1 зірка';
  m.goal = base.goal + ' · ' + mod.t.toLowerCase();
  m.brief = 'Завдання дня. Умова: ' + mod.t.toLowerCase() + ', ' + mod.d + '. ' + base.brief;
  return m;
}
function dailyState(){ const d = P.daily || {}, today = DAY(), y = DAY(new Date(Date.now() - 864e5)); return { done: d.last === today, streak: d.last === today || d.last === y ? d.streak || 0 : 0 }; }
const DREW = s => 150 + 30 * Math.min(s, 5);
function drawDaily(){
  const b = $('dailyBtn'); if (!b) return;
  const m = dailyMission(), st = dailyState();
  $('dailyT').textContent = m.title + ' · ' + m.mod;
  if (st.done) { const t = new Date(); t.setHours(24, 0, 0, 0); const left = Math.max(0, t - Date.now()); $('dailyD').textContent = '✅ Виконано! Нове завдання через ' + Math.floor(left / 36e5) + ' год ' + Math.floor(left % 36e5 / 6e4) + ' хв'; b.classList.add('done'); }
  else { $('dailyD').textContent = 'Нагорода +' + DREW(st.streak) + ' 🎖' + (st.streak ? ' · серія ' + st.streak + ' дн. 🔥' : ' · почни серію'); b.classList.remove('done'); }
  b.onclick = () => { MODE = 'sky'; brief(dailyMission()); };
}
function drawMenu(){
  drawDaily();
  $('meNick').textContent = Acc.me && Acc.me.nick ? Acc.me.nick : 'Обрати позивний';
  $('skyStars').textContent = inMode('sky', () => '★ ' + totalStars() + ' / ' + MAXS());
  if ($('trainStars')) $('trainStars').textContent = inMode('train', () => '★ ' + totalStars() + ' / ' + MAXS());
  if ($('drillStars')) $('drillStars').textContent = inMode('drill', () => '★ ' + totalStars() + ' / ' + MAXS());
  $('huntBest').textContent = 'Рекорд: ' + (P.hunt[P.set.diff] || 0) + ' очок';
}
function drawMissions(){
  drawMissionsBB();
  $('mStars').textContent = totalStars() + ' / ' + MAXS();
  $('mTitle').textContent = MODE === 'train' ? 'Тренування · полігон' : MODE === 'drill' ? 'Підготовка стрільця' : 'Небо · місії';
  const DT = $('diffTabs'); DT.textContent = ''; DT.hidden = MODE === 'train' || MODE === 'drill';
  if (MODE === 'drill') { DT.hidden = false; DT.classList.add('dmodes'); DM().forEach(d => { const b = el('button', d.k === P.set.dmode ? 'on' : '', d.icon + ' ' + d.name); b.onclick = () => { P.set.dmode = d.k; saveP(); drawMissions(); }; DT.appendChild(b); }); }
  else { DT.classList.remove('dmodes'); DIFFS.forEach(d => { const b = el('button', d.k === P.set.diff ? 'on' : '', (d.k === 0 ? '🟢 ' : d.k === 1 ? '🟡 ' : '🔴 ') + d.name); b.onclick = () => { P.set.diff = d.k; saveP(); drawMissions(); }; DT.appendChild(b); }); }
  $('diffNote').textContent = MODE === 'drill' ? (DM()[P.set.dmode] ? DM()[P.set.dmode].icon + ' ' + DM()[P.set.dmode].note : '') : MODE === 'train' ? 'Полігон для відпрацювання пілотування: кільця, ворота, вікна, зависання, кран, посадка, скиди. Кожне додаткове завдання дає +1 зірку. Складність тут не діє, покращення з Ангару теж.' : ['Більше заряду, скидів і часу, слабший РЕБ і вітер, ворог стріляє гірше, +1 дрон. Сітку пробиває 1 влучання, менше навісів, 2 запасні комплекти скидів, бонус частіше.', 'Як задумано: сітку пробивають 2 влучання, 1 запасний комплект скидів.', 'Швидше сідає батарея, сильніший РЕБ і вітер, влучний ворог, менше часу й скидів. Більше навісів, сітку пробивають 3 влучання, без запасних скидів, датчики Мавіка лише попереджають, бонус рідше, але удар під сітку дає більше очок.'][P.set.diff] + ' Окремий рейтинг для кожного рівня складності.';
  const L = $('mlist'); L.textContent = '';
  const envName = { autumn: 'ОСІНЬ', winter: 'ЗИМА', dusk: 'СУТІНКИ', night: 'НІЧ', summer: 'ЛІТО', dawn: 'СВІТАНОК', overcast: 'ХМАРНО' };
  LIST().forEach(m => {
    const open = unlocked(m), c = el('button', 'mcard' + (open ? '' : ' locked'));
    c.appendChild(el('div', 'num', m.n));
    const tags = el('div'); tags.appendChild(el('span', 'env', envName[m.env])); tags.appendChild(el('span', 'env', m.drill ? ({ range: 'ТИР', road: 'ПРОТИ FPV', house: 'ШТУРМ', course: 'СМУГА' })[m.scene || 'range'] : m.flyers ? 'ПЕРЕХОПЛЕННЯ' : m.drone === 'fpv' ? 'FPV' : m.train ? 'MAVIC' : 'СКИД'));
    if (m.drill) tags.appendChild(el('span', 'env', (m.weapons || ['ak']).map(w => w === 'sg' ? 'ДРОБОВИК' : 'АК-74').join(' + ')));
    const extra = m.tag ? m.tag : m.fiber ? 'ОПТОВОЛОКНО' : m.rail ? 'ЕШЕЛОН' : m.rivers ? 'РІЧКА' : (m.targets || []).some(t => t.t === 'sam') ? 'ЗРК' : (m.targets || []).some(t => t.reb) ? 'РЕБ-СТАНЦІЇ' : m.trenches ? 'ОКОПИ' : '';
    if (extra) tags.appendChild(el('span', 'env', extra));
    c.append(tags, el('b', '', m.title), el('div', 'pl', m.place), el('div', 'goal', open ? (m.drill ? window.drillMode(m, P.set.dmode).goal : m.goal) : (m.drill ? '🔒 Пройдіть попередню вправу' : '🔒 Пройдіть попередню місію')));
    const s = el('div', 'st'); const lid = LID(m, DK(m)), n = P.stars[lid] || 0;
    s.append(el('div', '', '★'.repeat(n) + '☆'.repeat(3 - n)), el('span', '', P.best[lid] ? 'рекорд ' + fmt(P.best[lid]) : ''));
    c.appendChild(s);
    c.onclick = () => open ? brief(m) : toast((m.drill ? 'Спершу пройдіть вправу ' : 'Спершу пройдіть місію ') + (m.n - 1));
    L.appendChild(c);
  });
}
function brief(m){
  if (m.drill) return briefDrill(m);
  cur = m; show('brief'); musicOn(true);
  $('bImg').src = 'img/rino-' + (m.pose || 'salute') + '.webp';
  $('bGo').textContent = '▶ Зліт';
  $('bK').textContent = (m.daily ? '🎯 ЗАВДАННЯ ДНЯ · ' + m.mod.toUpperCase() : m.train || m.drill ? 'ВПРАВА ' + m.n : 'МІСІЯ ' + m.n) + ' · ' + m.place.toUpperCase() + (m.drill || m.train ? '' : ' · ' + diffName().toUpperCase());
  $('bT').textContent = m.title; $('bText').textContent = m.brief;
  const G = $('bGoals'); G.textContent = '';

  { const U = $('bUnits'); if (U) { U.textContent = ''; const seen = new Set(), list = [];
    (m.targets || []).forEach(t => list.push(t.t)); if (m.convoy) list.push(...m.convoy.types); if (m.flyers) list.push('shahed');
    const N = { tank: 'Т-72Б3', bmp: 'БМП-2', btr: 'БТР-82А', tigr: '«Тигр»', truck: '«Урал»', mlrs: '«Град»', msta: '«Мста-С»', sam: '«Тор»', shahed: '«Шахед»', heli: 'Мі-8', loco: 'Тепловоз', wagon: 'Вагон', fuel: 'Цистерна' };
    list.forEach(ty => { if (seen.has(ty) || !N[ty]) return; seen.add(ty); const c = el('div', 'unit'); const im = new Image(); im.src = 'img/units/' + ty + '.webp'; im.alt = N[ty]; im.onerror = () => c.remove();
      const n = list.filter(x => x === ty).length; c.append(im, el('span', '', N[ty] + (n > 1 ? ' ×' + n : ''))); U.append(c); });
    U.hidden = !U.children.length; } }
  const kt = [1.4, 1, 0.85][P.set.diff];
  G.append(el('div', '', m.goal + (P.set.diff === 0 && (m.ammo || m.drones) ? ' (легко: ' + (m.ammo ? '+2 скиди' : '+1 дрон') + ')' : P.set.diff === 2 && m.ammo ? ' (складно: −1 скид)' : '')), el('div', '', m.hint3()), el('div', '', 'Ліміт часу ' + fmt(Math.round(m.time * (m.train ? 1 : kt))) + (m.train ? ' · полігон' : ' · складність: ' + diffName())));
  const b = m.drone === 'bomber';
  $('bCtrl').innerHTML = touch
    ? (b ? '<b>Лівий палець</b> — вперед/назад і поворот. <b>▲▼</b> — висота. <b>💣 СКИД</b> — коли біле коло прицілу стане <b>червоним</b> на цілі.'
         : '<b>Лівий палець</b> — поворот і вгору/вниз. <b>🚀 БУСТ</b> — прискорення (швидше сідає батарея). Обходь дерева й дроти.' + (m.flyers ? ' Підіймайся на висоту цілі й тарань її.' : ''))

    : (b ? '<b>W/S</b> вперед/назад · <b>A/D</b> поворот · <b>Q/E</b> висота · <b>Пробіл</b> — скид (коли коло прицілу червоне) · <b>C</b> камера'
         : '<b>A/D</b> поворот · <b>W/S</b> вгору/вниз · <b>Shift</b> буст · <b>C</b> камера. Також працює геймпад.');
  $('bCtrl').innerHTML += (m.fiber ? '<br>🧵 <b>Оптоволокно:</b> РЕБ не діє, але кабель обірветься, якщо відлетиш далі ' + m.fiber + ' м від старту.' : '')
    + ((m.targets || []).some(t => t.t === 'sam') ? '<br>🚀 <b>ЗРК:</b> пищить захоплення — знижуйся нижче 8 м, тоді ракета втратить ціль.' : '')
    + ((m.targets || []).some(t => t.hp > 1) ? '<br>🌉 Ціль витримує кілька влучань — стеж за лічильником.' : '')
    + (m.env === 'night' ? '<br>🌙 Кнопка <b>ТПВ</b> (або T) перемикає тепловізор білий/чорний і прилад нічного бачення.' : '');
  if (m.drill) $('bCtrl').innerHTML = touch ? '<b>Лівий палець</b> — рух. <b>Правий</b> — огляд. <b>🔥</b> — вогонь (тягни, щоб водити прицілом), <b>🎯</b> — приціл, <b>⟳</b> — перезаряд, <b>⇩</b> — присісти, <b>⤒</b> — стрибок, <b>⇄</b> — зброя.' : '<b>WASD</b> рух · <b>миша</b> огляд · <b>ЛКМ</b> вогонь · <b>ПКМ</b> приціл · <b>R</b> перезаряд · <b>C</b> присід · <b>Пробіл</b> стрибок · <b>Q</b> зброя · <b>Shift</b> біг. Геймпад: стіки, RT вогонь, LT приціл, X перезаряд, B присід, A стрибок, Y зброя.';
}
function briefDrill(m){
  cur = m; show('brief'); musicOn(true);
  const M = window.drillMode(m, P.set.dmode);
  $('bImg').src = 'img/rino-' + (m.pose || 'salute') + '.webp';
  $('bK').textContent = 'ВПРАВА ' + m.n + ' · ' + m.place.toUpperCase();
  $('bT').textContent = m.title; $('bText').textContent = m.brief;
  const U = $('bUnits'); if (U) { U.textContent = ''; U.hidden = true; }
  const G = $('bGoals'); G.textContent = '';
  const row = el('div', 'dmode-row'); DM().forEach(d => { const b = el('button', 'dmode' + (d.k === P.set.dmode ? ' on' : ''), d.icon + ' ' + d.name); b.onclick = () => { P.set.dmode = d.k; saveP(); briefDrill(m); }; row.appendChild(b); });
  G.append(row, el('div', 'dnote', DM()[P.set.dmode].note));
  G.append(el('div', '', '🎯 ' + M.goal), el('div', '', M.hint3()), el('div', '', '⏱ Ліміт часу ' + fmt(M.time)));
  const st = starsOf(m, P.set.dmode); if (st) G.append(el('div', 'muted', 'У цьому режимі: ' + '★'.repeat(st) + '☆'.repeat(3 - st) + (P.best[LID(m, P.set.dmode)] ? ' · рекорд ' + fmt(P.best[LID(m, P.set.dmode)]) : '')));
  if (m.tip) { const t = el('div', 'tip'); t.append(el('b', '', '💡 Порада інструктора'), el('span', '', ' ' + (touch ? m.tip.replace(/праву кнопку миші/g, 'кнопку 🎯').replace(/ \((C|Q|E|Пробіл)\)/g, '').replace(/ з Shift/g, '') : m.tip))); G.appendChild(t); }
  $('bCtrl').innerHTML = touch ? '<b>Лівий палець</b> — рух. <b>Правий</b> — огляд. <b>🔥</b> — вогонь (тягни, щоб водити прицілом), <b>🎯</b> — приціл, <b>⟳</b> — перезаряд, <b>⇩</b> — присісти, <b>⤒</b> — стрибок, <b>⇄</b> — зброя.' : '<b>WASD</b> рух · <b>миша</b> огляд · <b>ЛКМ</b> вогонь · <b>ПКМ</b> приціл · <b>R</b> перезаряд · <b>C</b> присід · <b>Пробіл</b> стрибок · <b>Q</b> зброя · <b>Shift</b> біг. Геймпад: стіки, RT вогонь, LT приціл, X перезаряд, B присід, A стрибок, Y зброя.';
  $('bGo').textContent = '▶ Почати';
}
function fly(){
  musicOn(false);
  if (touch) { try { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch (e) {} }
  ['menu', 'missions', 'brief'].forEach(s => $(s).hidden = true);
  $('endM').hidden = true; $('pauseM').hidden = true; $('lost').hidden = true;
  $('c').hidden = false;
  syncQuality();
  if (cur.drill) {
    $('c').hidden = true;
    if (!shooter) shooter = new window.Shooter($('c3'), UI, sfx);
    active = shooter; $('pauseBtn').hidden = false;
    shooter.start(window.drillMode(cur, P.set.dmode), { sens: P.set.sens, invert: P.set.invert, gfx: gfx() }); rotateHint();
    Acc.beat && Acc.beat('Стрілець: ' + cur.title);
    return;
  }
  if (!game) game = new Game($('c'), UI, sfx);
  active = game;
  if (cur.hunt && cur._played) { cur = window.makeHunt(Date.now() & 0xffffff); }
  if (cur.hunt) cur._played = true;
  game.start(cur, { sens: P.set.sens, invert: P.set.invert, quality: P.set.quality, gfx: gfx(), diff: cur.train ? 1 : P.set.diff, up: cur.train ? {} : P.up, killcam: P.set.killcam });
  Acc.beat && Acc.beat('FPV: ' + cur.title);
}
function leaveGame(){
  if (game) game.stop(); if (shooter) shooter.stop(); $('c').hidden = false;
  $('hud').hidden = true; $('ctl').hidden = true; $('pauseBtn').hidden = true; $('kbdHint').hidden = true; $('lost').hidden = true; $('rotate').hidden = true;
  $('pauseM').hidden = true; $('endM').hidden = true;
  drawMissions(); show('missions'); musicOn(true);
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
}
Acc.where = () => active && active.running ? (active === shooter ? 'Стрілець: ' : 'FPV: ') + (cur ? cur.title : '') : 'Операція: меню';

function endScreen(res){
  const m = cur, lid = LID(m, DK(m));
  $('lost').hidden = true; $('hud').hidden = true; $('ctl').hidden = true; $('pauseBtn').hidden = true; $('kbdHint').hidden = true;
  $('endM').hidden = false;
  $('eT').textContent = res.win ? 'ЗАВДАННЯ ВИКОНАНО' : 'ЗАВДАННЯ ПРОВАЛЕНО'; $('eT').className = 'res-t ' + (res.win ? 'ok' : 'no');
  $('eR').textContent = m.hunt ? 'Набрано ' + res.points + ' очок!' + (res.points >= (P.hunt[P.set.diff] || 0) && res.points ? ' Новий рекорд!' : '') : res.win ? (m.mode === 'kamikaze' ? 'Ціль знищено. Ріно пишається тобою!' : 'Молодець, боєць!') : res.reason;
  const S = [...$('eS').children]; S.forEach((s, i) => { s.className = ''; setTimeout(() => s.className = 'show' + (i < res.stars ? ' on' : ''), 250 + i * 280); });
  if (res.win && res.stars) setTimeout(() => sfx.ring(), 300);
  const st = $('eStats'); st.textContent = '';
  const add = (k, v) => { const d = el('div', '', k); d.appendChild(el('b', '', v)); st.appendChild(d); };
  add('Час', fmt(res.time)); if (!m.drill) add('Заряд батареї', res.battery + '%');
  if (m.drill) { add('Влучань / пострілів', res.hits + ' / ' + res.shots + ' (' + res.acc + '%)'); if (m.drones) add('Збито дронів', res.downs + ''); else add('Уражено мішеней', res.kills + ''); if (m.scene === 'house') add('Влучань у цивільних', res.civ + ''); if (m.drones) add('Здоров’я', res.hp + '%'); }
  else if (m.mode === 'rings') add('Кілець', res.rings + ' / ' + m.rings.length);
  else if (m.mode === 'drop') { add('Скидів / влучань', res.used + ' / ' + res.hits); add('Знищено', res.destroyed + ''); }
  else add('Знищено', res.destroyed + '');
  if (m.drones) add('Дронів витрачено', res.drones + '');
  (res.tasks || []).forEach(T => add((T.ok ? '★ ' : '✗ ') + T.txt.replace(/ · .*$/, ''), T.ok ? 'так' : 'ні'));
  { const e = document.getElementById('tasksOsd'); if (e) e.remove(); }
  add('Очки', res.score + '');
  if (m.hunt && res.points > (P.hunt[P.set.diff] || 0)) { P.hunt[P.set.diff] = res.points; }

  let rec = false, bb = 0;
  if (res.win) {
    const was = P.stars[lid] || 0;
    if (was < res.stars) P.stars[lid] = res.stars;
    if (!m.hunt && (!P.best[lid] || res.time < P.best[lid])) { rec = !!P.best[lid]; P.best[lid] = res.time; }
    bb = m.hunt ? Math.floor(res.points / 100) : 20 + Math.max(0, res.stars - was) * 40;
  }
  let daily = 0;
  if (m.daily && res.win && m.day === DAY() && !dailyState().done) { const s = dailyState().streak + 1; daily = DREW(s - 1); P.daily = { last: DAY(), streak: s }; bb += daily; }
  P.bb += bb; saveP(); Acc.save && Acc.save({ stars: P.stars, best: P.best, bb: P.bb, up: P.up, hunt: P.hunt });
  const next = m.hunt || m.daily ? null : LIST()[m.n];
  $('eNext').hidden = !(res.win && next);
  { const E = $('eEasy'); if (E) { const can = m.drill && !res.win && P.set.dmode > 0; E.hidden = !can; if (can) { const k = P.set.dmode - 1; E.textContent = DM()[k].icon + ' Легше: ' + DM()[k].name; E.onclick = () => { P.set.dmode = k; saveP(); fly(); }; } } }
  { const T = $('eTip'); if (T) { const tip = m.drill && !res.win ? (res.tip || m.tip) : ''; T.hidden = !tip; T.innerHTML = tip ? '<b>💡 Порада</b> ' + tip : ''; } }
  if (m.drill) { const md = DM()[P.set.dmode]; if (md) $('eR').textContent += ' · режим ' + md.name; }

  const R = $('eRank'); R.textContent = '';
  if (rec) R.appendChild(el('p', 'muted', '🔥 Особистий рекорд!'));
  if (daily) R.appendChild(el('p', 'muted', '🎯 Завдання дня виконано! +' + daily + ' 🎖 · серія ' + P.daily.streak + ' дн. 🔥'));
  if (bb) R.appendChild(el('p', 'muted', '🎖 +' + bb + ' бойових балів (у кишені: ' + P.bb + ') — витрачай в Ангарі'));
  const wait = el('p', 'muted', res.win ? 'Надсилаю результат…' : ''); R.appendChild(wait);
  Acc.result({ level: lid, win: res.win, time: m.hunt ? Math.max(1, 30000 - res.points) : Math.round(res.time), stars: res.stars, score: res.score, kind: m.drill ? 'Стрілець' : 'FPV', diff: m.drill ? DM()[P.set.dmode].name.toLowerCase() : diffName().toLowerCase(), where: (res.win ? '✓ ' : '') + (m.drill ? 'Стрілець: ' : 'FPV: ') + m.title, left: m.drill ? res.acc + '% влучність' : res.battery + '% заряду' })
    .then(r => {
      if (!res.win) { wait.remove(); return; }
      wait.textContent = r && r.me ? '🏅 Ваше місце: ' + r.me.r + ' з ' + r.total + ' (найкращий ' + (m.hunt ? (30000 - r.me.t) + ' очок' : fmt(r.me.t)) + ')' : '';
      if (r && r.top) R.appendChild(topList(r.top.slice(0, 5), m.hunt));
    }).catch(() => { wait.textContent = res.win && Acc.configured ? 'Немає зв\'язку — результат надішлеться пізніше.' : ''; });
}
function topList(list, hunt){
  const w = el('div', 'list');
  if (!list.length) w.appendChild(el('p', 'muted', 'Ще ніхто не пройшов. Будьте першим!'));
  list.forEach(x => { const r = el('div', 'li' + (x.me ? ' me' : '')); r.append(el('span', 'r', x.r === 1 ? '🥇' : x.r === 2 ? '🥈' : x.r === 3 ? '🥉' : x.r), el('span', 'n', x.n), el('span', '', '★'.repeat(x.s || 0)), el('span', 'v', hunt ? (30000 - x.t) + '' : fmt(x.t))); w.appendChild(r); });
  return w;
}

function openRating(mid){
  $('rateM').hidden = false;
  const T = $('rTabs'); T.textContent = '';
  let mi = mid ? LIST().findIndex(m => LID(m, DK(m)) == mid) : -1, rd = DK();
  const tabs = [['online', '🟢 Онлайн'], ['top', '🏆 Місії'], ['hunt', '🎯 Полювання']];
  tabs.forEach(([k, t]) => { const b = el('button', '', t); b.onclick = () => { if (k === 'top' && mi < 0) mi = 0; load(k === 'online' ? 'online' : k === 'hunt' ? 'hunt' : LID(LIST()[mi], rd)); }; b.dataset.k = k; T.appendChild(b); });
  const load = async k => {
    [...T.children].forEach(b => b.classList.toggle('on', b.dataset.k === (k === 'online' ? 'online' : k === 'hunt' ? 'hunt' : 'top')));
    if (k === 'hunt') {
      const B = $('rBody'); B.textContent = '';
      const nav = el('div', 'tabs'); DIFFS.forEach(d0 => { const b = el('button', d0.k === rd ? 'on' : '', d0.name); b.onclick = () => { rd = d0.k; load('hunt'); }; nav.appendChild(b); }); B.appendChild(nav);
      try { const d = await Acc.levelTop(500 + DIFFS[rd].off + 30); B.appendChild(el('p', 'muted', 'Найкращі мисливці · ' + DIFFS[rd].name + (d.me ? ' · ваше місце: ' + d.me.r : ''))); B.appendChild(topList(d.top, true)); }
      catch (e) { B.appendChild(el('p', 'muted', Acc.configured ? 'Немає зв\'язку з сервером.' : 'Рейтинг з\'явиться після підключення сервера гри.')); }
      return;
    }
    const B = $('rBody'); B.textContent = ''; B.appendChild(el('p', 'muted', 'Завантаження…'));
    try {
      if (k === 'online') {
        const d = await Acc.board(); B.textContent = '';
        B.appendChild(el('p', 'muted', 'Зараз у грі: ' + d.online.length));
        d.online.forEach(p => { const r = el('div', 'li' + (Acc.me && p.n === Acc.me.nick ? ' me' : '')); r.append(el('span', 'r', '●'), el('span', 'n', p.n), el('span', 'v', p.w)); r.firstChild.style.color = '#86e05a'; B.appendChild(r); });
      } else {
        const m = LIST()[mi];
        B.textContent = '';
        const nav = el('div', 'tabs');
        DNAMES(m).forEach((nm, k0) => { const b = el('button', k0 === rd ? 'on' : '', nm); b.onclick = () => { rd = k0; load(LID(m, rd)); }; nav.appendChild(b); });
        const nav2 = el('div', 'row'); nav2.style.alignItems = 'center'; nav2.style.justifyContent = 'center';
        const pv = el('button', 'btn small', '‹'), nx = el('button', 'btn small', '›'); pv.disabled = mi <= 0; nx.disabled = mi >= LIST().length - 1;
        pv.onclick = () => { mi--; load(LID(LIST()[mi], rd)); }; nx.onclick = () => { mi++; load(LID(LIST()[mi], rd)); };
        nav2.append(pv, el('b', '', m.n + '. ' + m.title), nx);
        B.append(nav, nav2);
        const wait = el('p', 'muted', 'Завантаження…'); B.appendChild(wait);
        const d = await Acc.levelTop(k); wait.remove();
        B.appendChild(el('p', 'muted', 'Пройшли: ' + d.total + (d.me ? ' · ваше місце: ' + d.me.r : '')));
        B.appendChild(topList(d.top));
      }
    } catch (e) { B.textContent = ''; B.appendChild(el('p', 'muted', Acc.configured ? 'Немає зв\'язку з сервером.' : 'Загальний рейтинг з\'явиться, коли буде підключено сервер гри. Ваші рекорди зберігаються на пристрої.')); }
  };
  load(mid || 'online');
}

function askNick(){
  $('nickM').hidden = false; $('nickIn').value = Acc.me.nick || ''; $('nickErr').textContent = '';
  $('nickCode').textContent = 'Ваш код гравця: ' + Acc.me.id;
  setTimeout(() => $('nickIn').focus(), 50);
}
$('nickOk').onclick = async () => {
  const v = $('nickIn').value.replace(/\s+/g, ' ').trim();
  if (v.length < 2 || !/^[\p{L}\p{N} _.\-]+$/u.test(v)) { $('nickErr').textContent = 'Від 2 до 16 символів: літери, цифри, пробіл, _ . -'; return; }
  $('nickErr').textContent = 'Перевіряю…';
  const r = await Acc.setNick(v);
  if (!r.ok) { $('nickErr').textContent = r.err === 'taken' ? 'Такий позивний уже зайнятий.' : 'Цей позивний не підходить.'; return; }
  $('nickM').hidden = true; drawMenu(); toast('Вітаємо, ' + Acc.me.nick + '!');
};
$('nickLater').onclick = () => { $('nickM').hidden = true; P.nickLater = Date.now(); saveP(); };
$('nickIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('nickOk').click(); });

const GFX_UI = {
  preset: [['auto', 'Авто'], ['low', 'Низька'], ['med', 'Середня'], ['high', 'Висока'], ['ultra', 'Ультра']],
  shadows: [[0, 'Вимк.'], [1, 'Низькі'], [2, 'Високі'], [3, 'Ультра']],
  fx: [[0, 'Низькі'], [1, 'Середні'], [2, 'Високі']],
  fps: [[30, '30'], [60, '60'], [0, 'Без обмеж.']]
};
const LVLN = { low: 'Низька', med: 'Середня', high: 'Висока', ultra: 'Ультра' };
function seg(id, key, opts){
  const box = $(id); box.innerHTML = '';
  const g = gfx();
  opts.forEach(([v, t]) => { const b = document.createElement('button'); b.className = 'segb' + ((key === 'preset' ? P.set.gfx.preset : g[key]) === v ? ' on' : ''); b.textContent = t;
    b.onclick = () => { if (key === 'preset') { if (v === 'auto') P.set.gfx = Object.assign({}, GFX_PRESETS[DEV.lvl], { preset: 'auto', fpsMeter: P.set.gfx.fpsMeter }); else P.set.gfx = Object.assign({}, GFX_PRESETS[v], { preset: v, fpsMeter: P.set.gfx.fpsMeter }); saveP(); syncQuality(); drawSet(); applyLive(); } else setG(key, v); };
    box.appendChild(b); });
}
function setG(key, v){ const g = Object.assign({}, gfx()); g[key] = v; if (key !== 'fpsMeter') g.preset = 'custom'; P.set.gfx = g; saveP(); syncQuality(); drawSet(); applyLive(); }
function applyLive(){ const g = gfx(); window.RINO_GFX = g; if (game && game.applyGfx) game.applyGfx(g); if (window.__menuScene) window.__menuScene.applyGfx && window.__menuScene.applyGfx(g); }
function drawGfx(){
  const g = gfx();
  seg('gPreset', 'preset', GFX_UI.preset); seg('gShadows', 'shadows', GFX_UI.shadows); seg('gFx', 'fx', GFX_UI.fx); seg('gFps', 'fps', GFX_UI.fps);
  $('gRes').value = g.res; $('gResV').textContent = Math.round(g.res * 100) + '%';
  $('gDist').value = g.dist; $('gDistV').textContent = Math.round(g.dist * 100) + '%';
  $('gTrees').value = g.trees; $('gTreesV').textContent = Math.round(g.trees * 100) + '%';
  $('gGrass').classList.toggle('on', !!g.grass); $('gAa').classList.toggle('on', !!g.aa); $('gBg').classList.toggle('on', !!g.bg3d); $('gClouds').classList.toggle('on', !!g.clouds); $('gFpsM').classList.toggle('on', !!P.set.gfx.fpsMeter);
  $('gInfo').textContent = 'Пристрій: ' + (touch ? 'телефон/планшет' : 'комп\'ютер') + ' · ' + DEV.cores + ' ядер' + (DEV.gpu ? ' · ' + DEV.gpu : '') + ' → рекомендовано «' + LVLN[DEV.lvl] + '»' + (P.set.gfx.preset === 'custom' ? ' · зараз: власні' : '');
}
document.querySelectorAll('#setM .stab').forEach(b => b.onclick = () => { document.querySelectorAll('#setM .stab').forEach(x => x.classList.toggle('on', x === b)); document.querySelectorAll('#setM .spage').forEach(pg => pg.hidden = pg.dataset.p !== b.dataset.p); });
$('gRes').oninput = e => setG('res', +e.target.value);
$('gDist').oninput = e => setG('dist', +e.target.value);
$('gTrees').oninput = e => setG('trees', +e.target.value);
$('gGrass').onclick = () => setG('grass', !gfx().grass);
$('gAa').onclick = () => setG('aa', !gfx().aa);
$('gBg').onclick = () => setG('bg3d', !gfx().bg3d);
$('gClouds').onclick = () => setG('clouds', !gfx().clouds);
$('gFpsM').onclick = () => { P.set.gfx.fpsMeter = !P.set.gfx.fpsMeter; saveP(); syncQuality(); drawSet(); applyLive(); };
function drawSet(){
  drawGfx();
  $('sKc').classList.toggle('on', P.set.killcam !== false);
  $('sSens').value = P.set.sens; $('sInv').classList.toggle('on', P.set.invert);
  $('sSnd').classList.toggle('on', P.set.sound); $('sMus').classList.toggle('on', P.set.music);
  $('sCode').textContent = 'Код гравця: ' + (Acc.me ? Acc.me.id : '—');
}
$('setBtn').onclick = () => { drawSet(); drawPad(); $('setM').hidden = false; requestAnimationFrame(padLoop); };
$('sSens').oninput = e => { P.set.sens = +e.target.value; saveP(); };
$('sInv').onclick = () => { P.set.invert = !P.set.invert; saveP(); drawSet(); };

$('sSnd').onclick = () => { P.set.sound = !P.set.sound; sfx.setOn(P.set.sound); musicOn(P.set.sound); saveP(); drawSet(); };
$('sMus').onclick = () => { P.set.music = !P.set.music; musicOn(P.set.music); saveP(); drawSet(); };
$('sClose').onclick = () => $('setM').hidden = true;

const RI = window.RinoInput;
const AXN = { roll: 'Крен (правий стік ←→)', pitch: 'Тангаж (правий стік ↑↓)', thr: 'Газ (лівий стік ↑↓)', yaw: 'Рискання (лівий стік ←→)' };
let calib = null;
function drawPad(){
  if (!RI) return;
  const C = RI.cfg, D = RI.device();
  $('pDev').textContent = D ? D.name + ' · ' + (D.kind === 'rc' ? 'пульт RC' : 'геймпад') : 'не підключено — під’єднай і натисни будь-яку кнопку';
  const T = $('pType'); T.textContent = '';
  [['auto', 'Автовизначення'], ['gamepad', 'Геймпад'], ['rc', 'Пульт RC']].forEach(([v, t]) => { const b = el('button', 'segb' + (C.type === v ? ' on' : ''), t); b.onclick = () => { C.type = v; saveP(); drawPad(); }; T.appendChild(b); });
  const rc = D ? D.kind === 'rc' : C.type === 'rc';
  $('pRc').hidden = !rc;
  const M = $('pMap'); M.textContent = '';
  const n = D ? D.g.axes.length : 8;
  Object.keys(AXN).forEach(k => { const r = el('div', 'row'); r.appendChild(el('span', '', AXN[k])); const sel = document.createElement('select'); for (let i = -1; i < Math.max(n, 4); i++) { const o = document.createElement('option'); o.value = i; o.textContent = i < 0 ? '—' : 'вісь ' + i; if (C.rc[k] === i) o.selected = true; sel.appendChild(o); } sel.onchange = () => { C.rc[k] = +sel.value; saveP(); }; const inv = el('button', 'tog' + (C.rc.inv[k] ? ' on' : '')); inv.title = 'інверсія'; inv.onclick = () => { C.rc.inv[k] = !C.rc.inv[k]; saveP(); drawPad(); }; r.append(sel, el('small', 'muted', 'інв.'), inv); M.appendChild(r); });
  $('pSpring').classList.toggle('on', !!C.rc.thrSpring);
  $('pDead').value = C.dead; $('pDeadV').textContent = Math.round(C.dead * 100) + '%';
  $('pVib').classList.toggle('on', !!C.vib);
  $('pHelp').innerHTML = rc
    ? '🕹 <b>Пульт RC</b> (EdgeTX/OpenTX, FrSky, Radiomaster, Jumper…): під’єднай кабелем USB і в меню пульта обери «USB Joystick (HID)». Натисни «Калібрувати» й повтори рухи за підказками. У FPV <b>газ задає швидкість</b>: низький газ — зависання, високий — буст; ручка від себе — ніс униз. У «Мавіку» — як DJI: лівий стік газ/поворот, правий — вперед/вбік. Кнопки пульта 1–6: скид, зависання, камера, додому, зум, тепловізор.'
    : '🎮 <b>Геймпад</b> (Xbox, PlayStation, будь-який USB/Bluetooth): FPV — лівий стік поворот і вгору/вниз, правий стік теж повертає, RT — буст. «Мавік» — як DJI: лівий стік висота/поворот, правий — вперед/вбік. A/✕ — скид, B/○ — зависання, X/□ — камера, Y/△ — тепловізор, LB — зум, RB — додому, Back — відьми, Start — пауза.';
  const P = RI.phone;
  $('pBase').value = C.phoneBase || (location.protocol.startsWith('http') ? location.href.replace(/[^/]*([?#].*)?$/, '') : '');
  $('pPhoneOff').hidden = !P.peer; $('pPhoneBox').hidden = !P.peer && P.status === 'вимкнено'; $('pPst').textContent = P.status;
  if (P.peer) { $('pPst').textContent = P.status; $('pCode').textContent = P.code; const u = RI.phoneUrl(); $('pUrl').textContent = u || 'Вкажи адресу гри вище (де лежить game.html на GitHub Pages) — тоді з’явиться QR-код. Або відкрий на телефоні …/pad.html і введи код.'; if (u !== drawPad.qrFor) { drawPad.qrFor = u; RI.qr($('pQr'), u); } }
}
function padLoop(){
  if ($('setM').hidden || !RI) return;
  requestAnimationFrame(padLoop);
  const D = RI.device(), A = $('pAxes');
  if (!D) { if (A.childElementCount) A.textContent = ''; if (drawPad.had) { drawPad.had = false; drawPad(); } return; }
  if (!drawPad.had) { drawPad.had = true; drawPad(); }
  const g = D.g, C = RI.cfg;
  if (A.childElementCount !== g.axes.length) { A.textContent = ''; g.axes.forEach((_, i) => { const d = el('div', 'ax'); d.innerHTML = '<span></span><i><b></b></i>'; A.appendChild(d); }); }
  const lab = {}; if (D.kind === 'rc') Object.keys(AXN).forEach(k => { if (C.rc[k] >= 0) lab[C.rc[k]] = { roll: 'крен', pitch: 'тангаж', thr: 'газ', yaw: 'рискання' }[k]; });
  g.axes.forEach((v, i) => { const d = A.children[i], b = d.querySelector('b'); d.firstChild.textContent = 'вісь ' + i + (lab[i] ? ' · ' + lab[i] : '') + '  ' + v.toFixed(2); b.style.left = (v < 0 ? 50 + v * 50 : 50) + '%'; b.style.width = Math.abs(v) * 50 + '%'; d.classList.toggle('on', Math.abs(v) > 0.2); });
  if (calib) calibStep(g);
}

const CSTEPS = [
  ['range', 'Крути обидва стіки по колу до упору, газ — повністю вниз і вгору. Кілька разів…', 6],
  ['rest', 'Відпусти стіки в центр, газ — повністю ВНИЗ. Тримай…', 1.5],
  ['thr', 'Газ (лівий стік) — повністю ВГОРУ і тримай', 0],
  ['yaw', 'Лівий стік — ВПРАВО (рискання) і тримай', 0],
  ['pitch', 'Правий стік — ВІД СЕБЕ (вгору) і тримай', 0],
  ['roll', 'Правий стік — ВПРАВО (крен) і тримай', 0]];
function calibStart(){ calib = { i: 0, t: 0, min: [], max: [], rest: [], used: new Set(), hold: 0, last: performance.now() }; $('pCalBox').hidden = false; }
function calibStep(g){
  const c = calib, now = performance.now(), dt = (now - c.last) / 1000; c.last = now; c.t += dt;
  const [k, txt, dur] = CSTEPS[c.i], box = $('pCalBox');
  g.axes.forEach((v, i) => { c.min[i] = Math.min(c.min[i] != null ? c.min[i] : v, v); c.max[i] = Math.max(c.max[i] != null ? c.max[i] : v, v); });
  if (k === 'range' || k === 'rest') {
    box.textContent = (c.i + 1) + '/6 · ' + txt + ' ' + Math.max(0, Math.ceil(dur - c.t)) + 'с';
    if (k === 'rest') g.axes.forEach((v, i) => c.rest[i] = v);
    if (c.t >= dur) { c.i++; c.t = 0; }
    return;
  }

  let best = -1, bd = 0; g.axes.forEach((v, i) => { if (c.used.has(i)) return; const d = v - (c.rest[i] || 0); if (Math.abs(d) > Math.abs(bd)) { bd = d; best = i; } });
  box.textContent = (c.i + 1) + '/6 · ' + txt + (best >= 0 && Math.abs(bd) > 0.45 ? ' ✓ вісь ' + best : '');
  if (best >= 0 && Math.abs(bd) > 0.45) c.hold += dt; else c.hold = 0;
  if (c.hold > 0.8) {
    const C = RI.cfg; C.rc[k] = best; C.rc.inv[k] = bd < 0; c.used.add(best); c.i++; c.hold = 0;
    if (c.i >= CSTEPS.length) {
      g.axes.forEach((_, i) => { C.rc.cal[i] = { min: c.min[i], max: c.max[i], mid: i === C.rc.thr && !C.rc.thrSpring ? (c.min[i] + c.max[i]) / 2 : c.rest[i] }; });
      calib = null; box.textContent = '✅ Готово! Пульт відкалібровано.'; saveP(); setTimeout(() => { $('pCalBox').hidden = true; }, 2500); drawPad();
    }
  }
}
if (RI) {
  $('pCal').onclick = () => { if (!RI.device()) { toast('Спершу під’єднай пульт (USB Joystick)'); return; } calibStart(); };
  $('pSpring').onclick = () => { RI.cfg.rc.thrSpring = !RI.cfg.rc.thrSpring; saveP(); drawPad(); };
  $('pDead').oninput = e => { RI.cfg.dead = +e.target.value; $('pDeadV').textContent = Math.round(RI.cfg.dead * 100) + '%'; saveP(); };
  $('pVib').onclick = () => { RI.cfg.vib = !RI.cfg.vib; saveP(); drawPad(); if (RI.cfg.vib) RI.rumble(0.8, 250); };
  $('pBase').onchange = e => { let v = e.target.value.trim(); if (v && !/^https?:\/\//.test(v)) v = 'https://' + v; RI.cfg.phoneBase = v.replace(/[^/]*\.html.*$/, ''); saveP(); drawPad(); };
  $('pPhone').onclick = () => { RI.phoneStart(() => drawPad()); drawPad(); };
  $('pPhoneOff').onclick = () => { RI.phoneStop(); drawPad(); };
  addEventListener('gamepadconnected', e => { toast((RI.device() && RI.device().kind === 'rc' ? '🕹 Пульт' : '🎮 Геймпад') + ' підключено'); if (!$('setM').hidden) drawPad(); });
  addEventListener('gamepaddisconnected', () => toast('🎮 Пристрій відключено'));
}

$('modeHunt').onclick = () => { MODE = 'sky'; brief(window.makeHunt(Date.now() & 0xffffff)); };

const UPS = [
  ['bat', '🔋', 'Батарея', 'Довше летиш: −12% витрати заряду за рівень'],
  ['eng', '🚀', 'Двигуни', '+7% швидкості за рівень'],
  ['boom', '💥', 'Заряд', 'Більший радіус ураження скидів і камікадзе'],
  ['ant', '📡', 'Антена', 'РЕБ діє слабше: −15% за рівень'],
  ['ammo', '💣', 'Скидач', '+1 боєприпас у місіях зі скидом']];
const UPC = [120, 250, 450];
function drawHangar(){
  $('hBB').textContent = P.bb; const L = $('hList'); L.textContent = '';
  UPS.forEach(([k, ic, nm, ds]) => {
    const lv = P.up[k] || 0, r = el('div', 'up');
    const t = el('div', 'ut'); t.append(el('b', '', nm), el('small', '', ds)); const dots = el('div', 'dots'); for (let i = 0; i < 3; i++) dots.appendChild(el('i', i < lv ? 'on' : '')); t.appendChild(dots);
    const b = el('button', 'btn small' + (lv < 3 && P.bb >= UPC[lv] ? ' primary' : ''), lv >= 3 ? 'МАКС' : '🎖 ' + UPC[lv]);
    b.disabled = lv >= 3;
    b.onclick = () => { if (P.bb < UPC[lv]) return toast('Не вистачає бойових балів'); P.bb -= UPC[lv]; P.up[k] = lv + 1; saveP(); Acc.save && Acc.save({ stars: P.stars, best: P.best, bb: P.bb, up: P.up, hunt: P.hunt }); sfx.ring(); drawHangar(); drawMissionsBB(); };
    r.append(el('span', 'ui', ic), t, b); L.appendChild(r);
  });
}
function drawMissionsBB(){ $('mBB').textContent = P.bb; }
$('hangBtn').onclick = () => { drawHangar(); $('hangM').hidden = false; };
$('mHang').onclick = () => { drawHangar(); $('hangM').hidden = false; };
$('hClose').onclick = () => $('hangM').hidden = true;
$('sKc').onclick = () => { P.set.killcam = !P.set.killcam; saveP(); drawSet(); };
if ($('modeTrain')) $('modeTrain').onclick = () => { MODE = 'train'; drawMissions(); show('missions'); };
if ($('modeDrill')) $('modeDrill').onclick = () => { MODE = 'drill'; drawMissions(); show('missions'); };
$('modeSky').onclick = () => { MODE = 'sky'; drawMissions(); show('missions'); if (Acc.me && !Acc.me.nick && !(P.nickLater && Date.now() - P.nickLater < 864e5)) askNick(); };
$('mBack').onclick = () => { drawMenu(); show('menu'); };
$('meChip').onclick = askNick;
$('rateBtn').onclick = () => openRating();
$('rClose').onclick = () => $('rateM').hidden = true;
$('bGo').onclick = fly;
$('bBack').onclick = () => { drawMissions(); show('missions'); };
$('bTop').onclick = () => openRating(LID(cur, DK(cur)));
$('pauseBtn').onclick = () => UI.pause();
$('pResume').onclick = () => { $('pauseM').hidden = true; active.pause(false); };
$('pRetry').onclick = () => { $('pauseM').hidden = true; fly(); };
$('pExit').onclick = leaveGame;
$('pSound').onclick = () => { P.set.sound = !P.set.sound; sfx.setOn(P.set.sound); saveP(); $('pSound').textContent = P.set.sound ? '🔊 Звук' : '🔇 Звук вимкнено'; };
$('eRetry').onclick = fly;
$('eMenu').onclick = leaveGame;
$('eNext').onclick = () => { const n = LIST()[cur.n]; leaveGame(); brief(n); };
document.addEventListener('visibilitychange', () => { if (document.hidden && active && active.running && !active.over) UI.pause(); if (document.hidden) music.pause(); });
addEventListener('rino-blocked', () => { if (active && active.running) { active.pause(true); sfx.motorStop(); } music.pause(); });

(async () => {
  drawMenu();
  await Acc.init();
  drawMenu();
  addEventListener('rino-account', drawMenu);

  setTimeout(async () => {
    const r = await Acc.load();
    if (r && r.bb > P.bb) { P.bb = r.bb; saveP(); }
    if (r && r.up) for (const k in r.up) if ((P.up[k] || 0) < r.up[k]) { P.up[k] = r.up[k]; saveP(); }
    if (r && r.hunt) for (const k in r.hunt) if ((P.hunt[k] || 0) < r.hunt[k]) { P.hunt[k] = r.hunt[k]; saveP(); }
    if (r && r.stars) { let ch = false; for (const k in r.stars) if ((P.stars[k] || 0) < r.stars[k]) { P.stars[k] = r.stars[k]; ch = true; } for (const k in (r.best || {})) if (!P.best[k] || r.best[k] < P.best[k]) { P.best[k] = r.best[k]; ch = true; } if (ch) { saveP(); drawMenu(); toast('Прогрес відновлено з сервера'); } }
  }, 2500);
  const on = () => Acc.board().then(d => { $('onlineChip').hidden = false; $('onlineN').textContent = d.online.length; }).catch(() => {});
  on(); setInterval(() => { if (!$('menu').hidden) on(); }, 60e3);
})();
window.__ui = { UI, brief, fly, MISSIONS: SKY, P, setMode: m => MODE = m, get shooter(){ return shooter; } };

})();
