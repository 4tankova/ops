(function(){
'use strict';
const Game = window.Game, Sfx = window.Sfx, MISSIONS = window.MISSIONS, mm = window.mm;
/* РІНО: Операція — меню, брифінг, OSD, керування, результати, рейтинг. */

const $ = id => document.getElementById(id);
const Acc = window.RinoAccount;
const SKEY = 'rino-ops-v1';
const touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
if (!touch) document.body.classList.add('kbd');

/* ---------- збережений прогрес ---------- */
let P = (() => { try { return JSON.parse(localStorage.getItem(SKEY)) || {}; } catch (e) { return {}; } })();
P.stars = P.stars || {}; P.best = P.best || {}; P.set = Object.assign({ sens: 1, invert: false, quality: touch ? 'low' : 'high', sound: true, music: true }, P.set || {});
const saveP = () => { try { localStorage.setItem(SKEY, JSON.stringify(P)); } catch (e) {} };
const totalStars = () => MISSIONS.reduce((a, m) => a + (P.stars[m.id] || 0), 0);
const unlocked = m => m.n === 1 || (P.stars[MISSIONS[m.n - 2].id] || 0) > 0;

function toast(t){ const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2400); }
function show(id){ ['menu', 'missions', 'brief'].forEach(s => $(s).hidden = s !== id); }
function el(t, c, txt){ const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
const fmt = s => mm(s);

/* ---------- звук і музика ---------- */
const sfx = new Sfx(); sfx.setOn(P.set.sound);
const music = $('music'); music.volume = 0.45;
function musicOn(v){ if (v && P.set.sound && P.set.music) music.play().catch(() => {}); else music.pause(); }
addEventListener('pointerdown', () => { sfx.unlock(); if (!$('menu').hidden || !$('missions').hidden) musicOn(true); }, { once: true });

/* ---------- гра ---------- */
let game, cur = null;
const UI = {
  setup(g){
    const D = g.drone, b = D.kind === 'bomber';
    $('hud').hidden = false; $('pauseBtn').hidden = false; $('ctl').hidden = !touch; $('kbdHint').hidden = touch;
    $('wind').hidden = !b || !(g.wind.x || g.wind.z);
    $('ammoTxt').textContent = '';
    $('cross').style.display = ''; $('horizon').style.display = b ? 'none' : '';
    $('modeTxt').textContent = b ? 'MAVIC · СКИД' : 'FPV 7"';
    $('kbdHint').textContent = b ? 'W/S — вперед/назад · A/D — поворот · Q/E — вище/нижче · Shift — швидше · ПРОБІЛ — скид · C — камера' + (g.env.night ? ' · T — тепловізор' : '') + ' · Esc — пауза'
      : 'A/D — поворот · W/S — вгору/вниз · Shift — буст · C — камера · Esc — пауза';
    $('stickHint').textContent = b ? 'Лівий палець: ↑↓ вперед/назад · ←→ поворот' : 'Лівий палець: ←→ поворот · ↑↓ вгору/вниз';
    const cb = $('cbtns'); cb.textContent = '';
    const mk = (txt, cls, down, up) => { const x = el('button', 'cb ' + (cls || ''), txt); x.addEventListener('pointerdown', e => { e.preventDefault(); x.classList.add('press'); down && down(); }); const u = () => { x.classList.remove('press'); up && up(); }; x.addEventListener('pointerup', u); x.addEventListener('pointercancel', u); x.addEventListener('pointerleave', u); return x; };
    if (b) {
      cb.append(mk('▲ ВИЩЕ', '', () => g.input.up = 1, () => g.input.up = 0), mk('📷', '', () => g.toggleCam()));
      cb.append(mk('▼ НИЖЧЕ', '', () => g.input.up = -1, () => g.input.up = 0), mk('💣 СКИД', 'big', () => g.dropPressed()));
      if (g.env.night) cb.append(mk('ТПВ', 'on', () => g.toggleThermal()), mk('⏩', '', () => g.input.boost = true, () => g.input.boost = false));
      else cb.append(el('span'), mk('⏩ ШВИДШЕ', '', () => g.input.boost = true, () => g.input.boost = false));
    } else {
      cb.append(mk('📷', '', () => g.toggleCam()), el('span'));
      cb.append(el('span'), mk('🚀 БУСТ', 'big', () => g.input.boost = true, () => g.input.boost = false));
    }
    this.markers = new Map(); $('markers').textContent = '';
    this.ammo(); this.osdT = 0; this.message('', 0);
    rotateHint();
  },
  message(t, dur, cls){ const m = $('msg'); m.textContent = t; m.className = 'osd ' + (cls || ''); m.style.opacity = t ? 1 : 0; clearTimeout(this.mt); if (dur) this.mt = setTimeout(() => m.style.opacity = 0, dur * 1000); },
  thermal(on){ $('thermal').hidden = !on; document.querySelectorAll('.cb.on,.cb').forEach(b => { if (b.textContent === 'ТПВ') b.classList.toggle('on', on); }); },
  ammo(){ const D = game.drone; if (D.kind === 'bomber') $('ammoTxt').textContent = '💣 ' + D.ammo + '/' + (game.m.ammo || 0); },
  kill(){ this.osdT = 1; },
  danger(v){ $('danger').style.boxShadow = v > 0.02 ? 'inset 0 0 ' + Math.round(40 + v * 120) + 'px ' + Math.round(v * 40) + 'px rgba(255,40,30,' + (0.25 + v * 0.5).toFixed(2) + ')' : 'none'; $('dangerTxt').hidden = v < 0.05; },
  lost(t, s){ $('lostT').textContent = t; $('lostS').textContent = s || ''; $('lost').hidden = false; noiseLoop($('lost').querySelector('canvas'), () => !$('lost').hidden, 1); },
  pause(){ if (!game.running || game.over) return; game.pause(true); $('pauseM').hidden = false; },
  frame(dt, o){
    const g = game, D = g.drone;
    // шум РЕБ
    $('noise').style.opacity = (o.reb * 0.9).toFixed(2);
    if (o.reb > 0.02) drawNoise($('noise'), o.reb);
    $('horizon').style.transform = 'translateY(' + (D.camPitch * 220).toFixed(0) + 'px) rotate(' + (D.roll * 57).toFixed(1) + 'deg)';
    this.markersUpdate();
    this.osdT -= dt; if (this.osdT > 0) return; this.osdT = 0.1;
    const bat = Math.max(0, D.battery);
    $('bat').firstChild.style.width = (bat * 0.4).toFixed(0) + 'px'; $('bat').classList.toggle('low', bat < 20);
    $('batTxt').textContent = Math.round(bat) + '% ' + (14.2 + bat * 0.026).toFixed(1) + 'V';
    $('batTxt').className = bat < 20 ? 'bad' : '';
    const left = Math.max(0, g.m.time - g.t);
    $('timeTxt').textContent = '⏱ ' + fmt(g.t) + '  ·  лишилось ' + fmt(left); $('timeTxt').className = left < 20 ? 'warn' : '';
    $('sigTxt').textContent = 'RSSI ' + Math.round(D.signal) + (o.reb > 0.15 ? '  РЕБ!' : ''); $('sigTxt').className = D.signal < 40 ? 'bad' : D.signal < 75 ? 'warn' : '';
    $('altTxt').textContent = 'ВИС ' + Math.round(o.agl) + 'м';
    $('spdTxt').textContent = 'ШВ ' + Math.round(D.vel.length() * 3.6) + 'км/г';
    let goal = '';
    if (g.m.mode === 'rings') goal = 'КІЛЬЦЯ ' + g.ringIdx + '/' + g.rings.length;
    else if (g.m.mainOnly) goal = 'ЦІЛЬ: «ГРАД» ' + Math.round(distTo(g.targets.find(t => t.main))) + 'м';
    else goal = 'ЦІЛІ ' + g.destroyedCount() + '/' + g.need() + (g.convoy ? '  ·  ВТЕКЛО ' + g.convoy.escaped : '');
    $('goalTxt').textContent = goal;
    if (!$('wind').hidden) { const a = Math.atan2(g.wind.z, g.wind.x) + D.yaw; $('wind').firstChild.style.transform = 'rotate(' + (a * 57.3 + 90).toFixed(0) + 'deg)'; $('windTxt').textContent = 'ВІТЕР ' + g.wind.length().toFixed(1) + 'м/с'; }
  },
  markersUpdate(){
    const g = game, list = [];
    if (g.m.mode === 'rings') { const r = g.rings[g.ringIdx]; if (r) list.push({ key: 'r', p: r.pos, cls: 'ring', txt: '' }); }
    else g.targets.forEach((t, i) => { if (t.alive && (!t.convoy || t.g.visible)) list.push({ key: 't' + i, p: t.pos.clone().setY(t.pos.y + 3), cls: t.main ? 'main' : '', txt: t.main ? 'ГРАД' : '' }); });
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

/* шум відеосигналу */
function drawNoise(c, k){
  const x = c.getContext('2d'), d = x.createImageData(c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const v = Math.random() * 255; a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = Math.random() < k ? 255 : 0; }
  for (let y = 0; y < c.height; y++) if (Math.random() < k * 0.08) for (let xx = 0; xx < c.width; xx++) { const i = (y * c.width + xx) * 4; a[i] = a[i + 1] = a[i + 2] = 255; a[i + 3] = 200; }
  x.putImageData(d, 0, 0);
}
function noiseLoop(c, alive, k){ const f = () => { if (!alive()) return; drawNoise(c, k); requestAnimationFrame(f); }; f(); }

/* ---------- керування дотиком ---------- */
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
function rotateHint(){ $('rotate').hidden = !(touch && innerHeight > innerWidth && game && game.running); }
addEventListener('resize', rotateHint);
setInterval(() => { $('rotate').hidden = true; }, 6000);

/* ---------- екрани ---------- */
function drawMenu(){
  $('meNick').textContent = Acc.me && Acc.me.nick ? Acc.me.nick : 'Обрати позивний';
  $('skyStars').textContent = '★ ' + totalStars() + ' / 15';
}
function drawMissions(){
  $('mStars').textContent = totalStars();
  const L = $('mlist'); L.textContent = '';
  const envName = { autumn: 'ОСІНЬ', winter: 'ЗИМА', dusk: 'СУТІНКИ', night: 'НІЧ' };
  MISSIONS.forEach(m => {
    const open = unlocked(m), c = el('button', 'mcard' + (open ? '' : ' locked'));
    c.appendChild(el('div', 'num', m.n));
    const tags = el('div'); tags.appendChild(el('span', 'env', envName[m.env])); tags.appendChild(el('span', 'env', m.drone === 'fpv' ? 'FPV' : 'СКИД'));
    c.append(tags, el('b', '', m.title), el('div', 'pl', m.place), el('div', 'goal', open ? m.goal : '🔒 Пройдіть попередню місію'));
    const s = el('div', 'st'); const n = P.stars[m.id] || 0;
    s.append(el('div', '', '★'.repeat(n) + '☆'.repeat(3 - n)), el('span', '', P.best[m.id] ? 'рекорд ' + fmt(P.best[m.id]) : ''));
    c.appendChild(s);
    c.onclick = () => open ? brief(m) : toast('Спершу пройдіть місію ' + (m.n - 1));
    L.appendChild(c);
  });
}
function brief(m){
  cur = m; show('brief'); musicOn(true);
  $('bImg').src = 'img/rino-' + (m.pose || 'salute') + '.webp';
  $('bK').textContent = 'МІСІЯ ' + m.n + ' · ' + m.place.toUpperCase();
  $('bT').textContent = m.title; $('bText').textContent = m.brief;
  const G = $('bGoals'); G.textContent = '';
  G.append(el('div', '', m.goal), el('div', '', m.hint3()), el('div', '', 'Ліміт часу ' + fmt(m.time)));
  const b = m.drone === 'bomber';
  $('bCtrl').innerHTML = touch
    ? (b ? '<b>Лівий палець</b> — вперед/назад і поворот. <b>▲▼</b> — висота. <b>💣 СКИД</b> — коли біле коло прицілу стане <b>червоним</b> на цілі.'
         : '<b>Лівий палець</b> — поворот і вгору/вниз. <b>🚀 БУСТ</b> — прискорення (швидше сідає батарея). Обходь дерева й дроти.')
    : (b ? '<b>W/S</b> вперед/назад · <b>A/D</b> поворот · <b>Q/E</b> висота · <b>Пробіл</b> — скид (коли коло прицілу червоне) · <b>C</b> камера'
         : '<b>A/D</b> поворот · <b>W/S</b> вгору/вниз · <b>Shift</b> буст · <b>C</b> камера. Також працює геймпад.');
}
function fly(){
  musicOn(false);
  if (touch) { try { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch (e) {} }
  ['menu', 'missions', 'brief'].forEach(s => $(s).hidden = true);
  $('endM').hidden = true; $('pauseM').hidden = true; $('lost').hidden = true;
  if (!game) game = new Game($('c'), UI, sfx);
  game.start(cur, { sens: P.set.sens, invert: P.set.invert, quality: P.set.quality });
  Acc.beat && Acc.beat('FPV: ' + cur.title);
}
function leaveGame(){
  if (game) game.stop();
  $('hud').hidden = true; $('ctl').hidden = true; $('pauseBtn').hidden = true; $('kbdHint').hidden = true; $('lost').hidden = true; $('rotate').hidden = true;
  $('pauseM').hidden = true; $('endM').hidden = true;
  drawMissions(); show('missions'); musicOn(true);
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
}
Acc.where = () => game && game.running ? 'FPV: ' + (cur ? cur.title : '') : 'Операція: меню';

/* ---------- результат ---------- */
function endScreen(res){
  const m = cur;
  $('lost').hidden = true; $('hud').hidden = true; $('ctl').hidden = true; $('pauseBtn').hidden = true; $('kbdHint').hidden = true;
  $('endM').hidden = false;
  $('eT').textContent = res.win ? 'ЗАВДАННЯ ВИКОНАНО' : 'ЗАВДАННЯ ПРОВАЛЕНО'; $('eT').className = 'res-t ' + (res.win ? 'ok' : 'no');
  $('eR').textContent = res.win ? (m.mode === 'kamikaze' ? 'Ціль знищено. Ріно пишається тобою!' : 'Молодець, боєць!') : res.reason;
  const S = [...$('eS').children]; S.forEach((s, i) => { s.className = ''; setTimeout(() => s.className = 'show' + (i < res.stars ? ' on' : ''), 250 + i * 280); });
  if (res.win && res.stars) setTimeout(() => sfx.ring(), 300);
  const st = $('eStats'); st.textContent = '';
  const add = (k, v) => { const d = el('div', '', k); d.appendChild(el('b', '', v)); st.appendChild(d); };
  add('Час', fmt(res.time)); add('Заряд батареї', res.battery + '%');
  if (m.mode === 'rings') add('Кілець', res.rings + ' / ' + m.rings.length);
  else if (m.mode === 'drop') { add('Скидів / влучань', res.used + ' / ' + res.hits); add('Знищено', res.destroyed + ''); }
  else add('Знищено', res.destroyed + '');
  add('Очки', res.score + '');
  // прогрес
  let rec = false;
  if (res.win) {
    if ((P.stars[m.id] || 0) < res.stars) P.stars[m.id] = res.stars;
    if (!P.best[m.id] || res.time < P.best[m.id]) { rec = !!P.best[m.id]; P.best[m.id] = res.time; }
    saveP(); Acc.save && Acc.save({ stars: P.stars, best: P.best });
  }
  const next = MISSIONS[m.n];
  $('eNext').hidden = !(res.win && next);
  // рейтинг
  const R = $('eRank'); R.textContent = '';
  if (rec) R.appendChild(el('p', 'muted', '🔥 Особистий рекорд!'));
  const wait = el('p', 'muted', res.win ? 'Надсилаю результат…' : ''); R.appendChild(wait);
  Acc.result({ level: m.id, win: res.win, time: Math.round(res.time), stars: res.stars, score: res.score, kind: 'FPV', where: (res.win ? '✓ ' : '') + 'FPV: ' + m.title, left: res.battery + '% заряду' })
    .then(r => {
      if (!res.win) { wait.remove(); return; }
      wait.textContent = r && r.me ? '🏅 Ваше місце: ' + r.me.r + ' з ' + r.total + ' (найкращий ' + fmt(r.me.t) + ')' : '';
      if (r && r.top) R.appendChild(topList(r.top.slice(0, 5)));
    }).catch(() => { wait.textContent = res.win ? 'Немає зв\'язку — результат надішлеться пізніше.' : ''; });
}
function topList(list){
  const w = el('div', 'list');
  if (!list.length) w.appendChild(el('p', 'muted', 'Ще ніхто не пройшов. Будьте першим!'));
  list.forEach(x => { const r = el('div', 'li' + (x.me ? ' me' : '')); r.append(el('span', 'r', x.r === 1 ? '🥇' : x.r === 2 ? '🥈' : x.r === 3 ? '🥉' : x.r), el('span', 'n', x.n), el('span', '', '★'.repeat(x.s || 0)), el('span', 'v', fmt(x.t))); w.appendChild(r); });
  return w;
}

/* ---------- рейтинг ---------- */
function openRating(mid){
  $('rateM').hidden = false;
  const T = $('rTabs'); T.textContent = '';
  const tabs = [['online', '🟢 Онлайн']].concat(MISSIONS.map(m => [m.id, m.n + '']));
  tabs.forEach(([k, t]) => { const b = el('button', '', t); b.onclick = () => load(k); b.dataset.k = k; T.appendChild(b); });
  const load = async k => {
    [...T.children].forEach(b => b.classList.toggle('on', b.dataset.k == k));
    const B = $('rBody'); B.textContent = ''; B.appendChild(el('p', 'muted', 'Завантаження…'));
    try {
      if (k === 'online') {
        const d = await Acc.board(); B.textContent = '';
        B.appendChild(el('p', 'muted', 'Зараз у всіх іграх Ріно: ' + d.online.length));
        d.online.forEach(p => { const r = el('div', 'li' + (Acc.me && p.n === Acc.me.nick ? ' me' : '')); r.append(el('span', 'r', '●'), el('span', 'n', p.n), el('span', 'v', p.w)); r.firstChild.style.color = '#86e05a'; B.appendChild(r); });
      } else {
        const m = MISSIONS.find(x => x.id == k), d = await Acc.levelTop(k); B.textContent = '';
        B.appendChild(el('p', 'muted', 'Місія ' + m.n + ' «' + m.title + '» · пройшли: ' + d.total + (d.me ? ' · ваше місце: ' + d.me.r : '')));
        B.appendChild(topList(d.top));
      }
    } catch (e) { B.textContent = ''; B.appendChild(el('p', 'muted', 'Немає зв\'язку з сервером.')); }
  };
  load(mid || 'online');
}

/* ---------- позивний ---------- */
function askNick(){
  $('nickM').hidden = false; $('nickIn').value = Acc.me.nick || ''; $('nickErr').textContent = '';
  $('nickCode').textContent = 'Ваш код гравця: ' + Acc.me.id + ' — той самий, що в «Пригодах носоріжок».';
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

/* ---------- налаштування ---------- */
function drawSet(){
  $('sSens').value = P.set.sens; $('sInv').classList.toggle('on', P.set.invert); $('sQ').classList.toggle('on', P.set.quality === 'high');
  $('sSnd').classList.toggle('on', P.set.sound); $('sMus').classList.toggle('on', P.set.music);
  $('sCode').textContent = 'Код гравця: ' + (Acc.me ? Acc.me.id : '—');
}
$('setBtn').onclick = () => { drawSet(); $('setM').hidden = false; };
$('sSens').oninput = e => { P.set.sens = +e.target.value; saveP(); };
$('sInv').onclick = () => { P.set.invert = !P.set.invert; saveP(); drawSet(); };
$('sQ').onclick = () => { P.set.quality = P.set.quality === 'high' ? 'low' : 'high'; saveP(); drawSet(); };
$('sSnd').onclick = () => { P.set.sound = !P.set.sound; sfx.setOn(P.set.sound); musicOn(P.set.sound); saveP(); drawSet(); };
$('sMus').onclick = () => { P.set.music = !P.set.music; musicOn(P.set.music); saveP(); drawSet(); };
$('sClose').onclick = () => $('setM').hidden = true;

/* ---------- кнопки ---------- */
$('modeSky').onclick = () => { drawMissions(); show('missions'); if (Acc.me && !Acc.me.nick && !(P.nickLater && Date.now() - P.nickLater < 864e5)) askNick(); };
$('mBack').onclick = () => { drawMenu(); show('menu'); };
$('meChip').onclick = askNick;
$('rateBtn').onclick = () => openRating();
$('rClose').onclick = () => $('rateM').hidden = true;
$('bGo').onclick = fly;
$('bBack').onclick = () => { drawMissions(); show('missions'); };
$('bTop').onclick = () => openRating(cur.id);
$('pauseBtn').onclick = () => UI.pause();
$('pResume').onclick = () => { $('pauseM').hidden = true; game.pause(false); };
$('pRetry').onclick = () => { $('pauseM').hidden = true; fly(); };
$('pExit').onclick = leaveGame;
$('pSound').onclick = () => { P.set.sound = !P.set.sound; sfx.setOn(P.set.sound); saveP(); $('pSound').textContent = P.set.sound ? '🔊 Звук' : '🔇 Звук вимкнено'; };
$('eRetry').onclick = fly;
$('eMenu').onclick = leaveGame;
$('eNext').onclick = () => { const n = MISSIONS[cur.n]; leaveGame(); brief(n); };
document.addEventListener('visibilitychange', () => { if (document.hidden && game && game.running && !game.over) UI.pause(); if (document.hidden) music.pause(); });
addEventListener('rino-blocked', () => { if (game && game.running) { game.pause(true); sfx.motorStop(); } music.pause(); });

/* ---------- старт ---------- */
(async () => {
  drawMenu();
  await Acc.init();
  drawMenu();
  addEventListener('rino-account', drawMenu);
  // прогрес із сервера (якщо на пристрої менше)
  setTimeout(async () => {
    const r = await Acc.load();
    if (r && r.stars) { let ch = false; for (const k in r.stars) if ((P.stars[k] || 0) < r.stars[k]) { P.stars[k] = r.stars[k]; ch = true; } for (const k in (r.best || {})) if (!P.best[k] || r.best[k] < P.best[k]) { P.best[k] = r.best[k]; ch = true; } if (ch) { saveP(); drawMenu(); toast('Прогрес відновлено з сервера'); } }
  }, 2500);
  const on = () => Acc.board().then(d => { $('onlineChip').hidden = false; $('onlineN').textContent = d.online.length; }).catch(() => {});
  on(); setInterval(() => { if (!$('menu').hidden) on(); }, 60e3);
})();
window.__ui = { UI, brief, fly, MISSIONS, P };

})();
