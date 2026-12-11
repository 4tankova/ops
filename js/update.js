(function(){
/* ОНОВЛЕННЯ ГРИ: перевірка version.json, значок «Оновлення», гарна анімація з роєм дронів і перезапуск зі свіжими файлами.
   Щоб гравці отримали нову версію — змінити "v" у version.json (і "a", якщо змінювались важкі файли моделей). */
const $ = id => document.getElementById(id);
const HTTP = location.protocol.indexOf('http') === 0;
const CUR = window.RINO_VER || 'local';
const LIGHT = ['account.js', 'audio.js', 'input.js', 'missions.js', 'training.js', 'look.js', 'vehicles.js', 'dron3d.js', 'city.js', 'props.js', 'donbas.js', 'fpv.js', 'main.js', 'menuscene.js', 'update.js'];
const HEAVY = ['three.min.js', 'sprites.js', 'vehicles_ao.js', 'vehicles_models.js', 'dron_model.js', 'props_models.js'];
let remote = null, shownToast = false;

function toast(t){ const e = $('toast'); if (!e) return; e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 3600); }

/* «що нового» після оновлення */
try {
  const was = localStorage.getItem('rino_ver');
  if (was && was !== CUR && CUR !== 'local') setTimeout(() => toast('✨ Гру оновлено до версії ' + CUR + (window.RINO_NOTES ? ' · ' + window.RINO_NOTES : '')), 1800);
  localStorage.setItem('rino_ver', CUR);
} catch (e) {}

async function check(){
  if (!HTTP) return null;
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return null;
    remote = await r.json();
    const has = remote.v && remote.v !== CUR;
    const chip = $('updChip'); if (chip) chip.hidden = !has;
    if (has && !shownToast) { shownToast = true; toast('🔄 Вийшло оновлення ' + remote.v + ' — натисни «Оновлення» вгорі'); }
    return remote;
  } catch (e) { return null; }
}
setTimeout(check, 2500); setInterval(check, 180000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });

/* ---------- анімація: рій дронів збирається в кільце прогресу ---------- */
function run(force){
  const M = $('updM'), cv = $('updFx'); if (!M || !cv) { location.reload(); return; }
  if (window.__game && window.__game.running) { toast('Спершу заверши політ'); return; }
  M.hidden = false; requestAnimationFrame(() => M.classList.add('on'));
  const g = cv.getContext('2d'); let W, H, dpr;
  const fit = () => { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
  fit(); addEventListener('resize', fit);
  const target = (remote && remote.v) || CUR, newAssets = remote && remote.a && remote.a !== window.RINO_ASSETS;
  $('updVer').textContent = (target !== CUR ? 'версія ' + CUR + ' → ' + target : 'версія ' + CUR + ' · примусове оновлення');
  const SLOTS = 72, N = 170, drones = [], sparks = [];
  for (let i = 0; i < N; i++) drones.push({ a: Math.random() * 6.28, r: 0.35 + Math.random() * 0.9, h: (Math.random() - 0.5) * 0.5, sp: (0.25 + Math.random() * 0.5) * (Math.random() < 0.5 ? 1 : -1), x: Math.random() * innerWidth, y: Math.random() * innerHeight, slot: -1, s: 0.7 + Math.random() * 0.6, ph: Math.random() * 6.28, hue: Math.random() < 0.8 ? 0 : 1 });
  let p = 0, shown = 0, done = false, burst = 0, t0 = performance.now(), last = t0;
  const stages = [[0, 'Зв’язок зі штабом…'], [0.12, 'Перевіряю версію…'], [0.25, 'Скидаю старий кеш…'], [0.4, 'Завантажую нові карти й місії…'], [0.7, 'Калібрую рій дронів…'], [0.86, 'Заряджаю батареї…'], [0.985, 'Готово! Злітаємо']];
  /* справжня робота паралельно з анімацією */
  const files = LIGHT.concat(newAssets ? HEAVY : []), ver = target + (force ? '-f' + Date.now().toString(36) : '');
  let loaded = 0;
  (async () => {
    try { if (navigator.serviceWorker) (await navigator.serviceWorker.getRegistrations()).forEach(r => r.unregister()); } catch (e) {}
    try { if (window.caches) (await caches.keys()).forEach(k => caches.delete(k)); } catch (e) {}
    if (HTTP) await Promise.all(files.map(f => fetch('js/' + f + '?v=' + encodeURIComponent(HEAVY.includes(f) ? (remote && remote.a || ver) : ver), { cache: 'reload' }).then(r => r.blob()).catch(() => {}).then(() => loaded++)));
    else loaded = files.length;
  })();
  const frame = now => {
    frame.n = frame.n || 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const T = (now - t0) / 1000;
    /* прогрес = реальне завантаження, але не швидше за гарну анімацію (≈3.6 с) */
    const real = loaded / files.length, anim = Math.min(1, T / 3.6);
    p = Math.min(real * 0.97 + (real >= 1 ? 0.03 : 0), anim);
    shown += (p - shown) * Math.min(1, dt * 6);
    const cx = W / 2, cy = H / 2 - 10, R = Math.min(W, H) * 0.24;
    g.globalCompositeOperation = 'source-over';
    const bg = g.createRadialGradient(cx, cy, R * 0.2, cx, cy, Math.max(W, H) * 0.75); bg.addColorStop(0, 'rgba(26,34,20,0.55)'); bg.addColorStop(1, 'rgba(4,6,3,0.75)');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    /* радар: сітка й промінь */
    g.strokeStyle = 'rgba(134,224,90,0.07)'; g.lineWidth = 1;
    for (let k = 1; k <= 4; k++) { g.beginPath(); g.arc(cx, cy, R * k * 0.55, 0, 6.283); g.stroke(); }
    const sw = T * 1.6; const grd = g.createConicGradient ? g.createConicGradient(sw, cx, cy) : null;
    if (grd) { grd.addColorStop(0, 'rgba(134,224,90,0.18)'); grd.addColorStop(0.08, 'rgba(134,224,90,0)'); grd.addColorStop(1, 'rgba(134,224,90,0)'); g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, R * 2.3, 0, 6.283); g.fill(); }
    /* доріжка кільця */
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.stroke();
    g.globalCompositeOperation = 'lighter';
    const arcEnd = -Math.PI / 2 + shown * 6.283;
    const ag = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R); ag.addColorStop(0, '#ffc83d'); ag.addColorStop(1, '#ff7a2a');
    g.strokeStyle = ag; g.lineWidth = 4; g.shadowColor = '#ffb02e'; g.shadowBlur = 18; g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2, arcEnd); g.stroke(); g.shadowBlur = 0;
    /* призначаємо дронів у слоти кільця за прогресом */
    const filled = Math.floor(shown * SLOTS);
    while (frame.n < Math.min(filled, N)) { /* у слот летить найближчий вільний дрон */
      const k = frame.n, a = -Math.PI / 2 + (k + 0.5) / SLOTS * 6.283, sx = cx + Math.cos(a) * R, sy = cy + Math.sin(a) * R;
      let best = null, bd = 1e9; for (const d of drones) if (d.slot < 0) { const dd = (d.x - sx) ** 2 + (d.y - sy) ** 2; if (dd < bd) { bd = dd; best = d; } }
      if (best) best.slot = k; frame.n++;
    }
    for (const d of drones) {
      let tx, ty;
      if (burst > 0) { const a = Math.atan2(d.y - cy, d.x - cx); d.vx = (d.vx || 0) + Math.cos(a) * 900 * dt; d.vy = (d.vy || 0) + Math.sin(a) * 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
      else {
        if (d.slot >= 0) { const a = -Math.PI / 2 + (d.slot + 0.5) / SLOTS * 6.283; tx = cx + Math.cos(a) * R; ty = cy + Math.sin(a) * R + Math.sin(T * 3 + d.ph) * 1.5; }
        else { d.a += d.sp * dt; const rr = R * (1.25 + d.r * 0.9) + Math.sin(T * 0.8 + d.ph) * 18; tx = cx + Math.cos(d.a) * rr; ty = cy + Math.sin(d.a) * rr * 0.62 + d.h * R; }
        const k = d.slot >= 0 ? 4 : 2.2; const ox = d.x, oy = d.y; d.x += (tx - d.x) * Math.min(1, dt * k); d.y += (ty - d.y) * Math.min(1, dt * k);
        d.vx = (d.x - ox) / dt; d.vy = (d.y - oy) / dt;
      }
      /* слід */
      const sp = Math.hypot(d.vx || 0, d.vy || 0);
      if (sp > 30) { g.strokeStyle = d.hue ? 'rgba(95,215,255,0.25)' : 'rgba(255,190,70,0.22)'; g.lineWidth = 1.2 * d.s; g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x - (d.vx || 0) * 0.05, d.y - (d.vy || 0) * 0.05); g.stroke(); }
      drawDrone(g, d, T, d.slot >= 0);
    }
    /* іскри при «пристиковці» */
    if (filled > (frame.f || 0)) { const a = -Math.PI / 2 + (filled - 0.5) / SLOTS * 6.283; for (let k = 0; k < 6; k++) sparks.push({ x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, l: 0.5 }); frame.f = filled; }
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.l -= dt; if (s.l <= 0) { sparks.splice(i, 1); continue; } s.x += s.vx * dt; s.y += s.vy * dt; g.fillStyle = 'rgba(255,220,120,' + (s.l * 1.6) + ')'; g.fillRect(s.x - 1, s.y - 1, 2.2, 2.2); }
    /* спалах наприкінці */
    if (burst > 0) { burst += dt; g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(255,245,220,' + Math.min(1, Math.max(0, (burst - 0.35) * 2.2)) + ')'; g.fillRect(0, 0, W, H); }
    g.globalCompositeOperation = 'source-over';
    $('updPct').textContent = Math.round(shown * 100) + '%';
    let st = stages[0][1]; for (const s of stages) if (shown >= s[0] - 0.001) st = s[1]; $('updStage').textContent = st;
    if (!done && shown > 0.995 && real >= 1) { done = true; burst = 0.001; if (navigator.vibrate) navigator.vibrate([30, 40, 60]); }
    if (burst > 0.85) {
      const u = new URL(location.href); u.searchParams.set('v', force ? 'f' + Date.now().toString(36) : target); location.replace(u.toString()); return;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
/* мініатюрний квадрокоптер: рама «X», 4 гвинти з розмиттям, навігаційні вогні */
function drawDrone(g, d, T, docked){
  const s = 5.5 * d.s * (docked ? 1.1 : 1), ang = Math.atan2(d.vy || 0, d.vx || 1) * 0.15;
  g.save(); g.translate(d.x, d.y); g.rotate(ang);
  g.strokeStyle = docked ? 'rgba(255,214,120,0.95)' : 'rgba(230,236,220,0.75)'; g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(-s, -s); g.lineTo(s, s); g.moveTo(s, -s); g.lineTo(-s, s); g.stroke();
  for (const [x, y] of [[-s, -s], [s, -s], [-s, s], [s, s]]) { g.fillStyle = 'rgba(200,220,200,0.18)'; g.beginPath(); g.arc(x, y, s * 0.62, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 0.8; const a = T * 40 + x; g.beginPath(); g.moveTo(x - Math.cos(a) * s * 0.6, y - Math.sin(a) * s * 0.6); g.lineTo(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6); g.stroke(); }
  g.fillStyle = docked ? '#ffc83d' : '#d8dccf'; g.fillRect(-s * 0.35, -s * 0.35, s * 0.7, s * 0.7);
  const blink = Math.sin(T * 9 + d.ph) > 0.2;
  if (blink) { g.fillStyle = docked ? '#86e05a' : (d.hue ? '#5fd7ff' : '#ff4b3a'); g.shadowColor = g.fillStyle; g.shadowBlur = 8; g.beginPath(); g.arc(0, s * 0.2, 1.6, 0, 6.283); g.fill(); g.shadowBlur = 0; }
  g.restore();
}
window.RinoUpdate = { check, run };
document.addEventListener('DOMContentLoaded', init); if (document.readyState !== 'loading') init();
function init(){
  if (init.done) return; init.done = true;
  const c = $('updChip'); if (c) c.onclick = () => run(false);
  const b = $('sUpd'); if (b) b.onclick = async () => { b.disabled = true; const r = await check(); b.disabled = false; $('setM').hidden = true; run(!(r && r.v !== CUR)); };
  const v = $('sVer'); if (v) v.textContent = 'Версія ' + CUR + (HTTP ? '' : ' · локальна копія');
}
})();
