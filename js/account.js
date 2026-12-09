/* Акаунт гравця «РІНО: Операція» — власний сервер статистики (Google-таблиця + Apps Script, див. server/Code.gs),
   окремий від «Пригод носоріжок». Без адреси сервера гра працює повністю, лише без загального рейтингу. */
(function(){
'use strict';
const URL_ = (window.FPV_STATS_URL || '').trim();
const PKEY = 'op-player', QKEY = 'op-queue', BKEY = 'op-block', GAME = 'ops', VER = 'ops-2.0';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const jget = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const jset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

function newId(){ const a = new Uint8Array(8); crypto.getRandomValues(a); const s = Array.from(a, x => ABC[x % ABC.length]).join(''); return 'OP-' + s.slice(0, 4) + '-' + s.slice(4); }
const cookieGet = () => { const m = document.cookie.match(/(?:^|; )op_id=([^;]+)/); return m ? decodeURIComponent(m[1]) : ''; };
const cookieSet = v => { try { document.cookie = 'op_id=' + encodeURIComponent(v) + ';max-age=' + 315360000 + ';path=/;SameSite=Lax'; } catch (e) {} };
function idb(mode, fn){
  return new Promise(res => { try {
    const rq = indexedDB.open('op-stats', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
    rq.onsuccess = () => { try { const tx = rq.result.transaction('kv', mode); const r = fn(tx.objectStore('kv')); tx.oncomplete = () => res(r && r.result); tx.onerror = () => res(null); } catch (e) { res(null); } };
    rq.onerror = () => res(null);
  } catch (e) { res(null); } });
}

let me = null;
function persist(){ jset(PKEY, me); cookieSet(me.id); idb('readwrite', s => s.put(me, 'me')); }

function device(){
  const ua = navigator.userAgent; let os = '', model = '', br = '', type = 'ПК', m;
  if ((m = ua.match(/Android\s([\d.]+)/))) { os = 'Android ' + m[1]; const mm = ua.match(/Android[^;)]*;\s*(?:[a-z]{2}[-_][a-z]{2};\s*)?([^;)]+?)(?:\s+Build|\))/i); model = mm ? mm[1].trim() : ''; if (model === 'K') model = ''; type = /Mobile/.test(ua) ? 'телефон' : 'планшет'; }
  else if (/iPhone/.test(ua)) { os = 'iOS'; model = 'iPhone'; type = 'телефон'; }
  else if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) { os = 'iPadOS'; model = 'iPad'; type = 'планшет'; }
  else if (/Windows/.test(ua)) os = 'Windows'; else if (/Mac OS X/.test(ua)) os = 'macOS'; else if (/Linux/.test(ua)) os = 'Linux';
  if (/; wv\)/.test(ua) || window.Android) br = 'Додаток (APK)';
  else if ((m = ua.match(/EdgA?\/(\d+)/))) br = 'Edge ' + m[1]; else if ((m = ua.match(/Firefox\/(\d+)/))) br = 'Firefox ' + m[1];
  else if ((m = ua.match(/Chrome\/(\d+)/))) br = 'Chrome ' + m[1]; else if ((m = ua.match(/Version\/(\d+).*Safari/))) br = 'Safari ' + m[1];
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
  return { model: model || (type === 'ПК' ? 'Комп\'ютер · ' + os : ''), os, br, type, scr: screen.width + '×' + screen.height, lang: (navigator.language || '') + ' / ' + tz };
}
const DEV = device();
function fingerprint(){
  const p = [navigator.userAgent, screen.width, screen.height, screen.colorDepth, devicePixelRatio, DEV.lang, navigator.hardwareConcurrency, navigator.deviceMemory, navigator.platform, DEV.model].join('|');
  let h = 2166136261; for (let i = 0; i < p.length; i++) { h ^= p.charCodeAt(i); h = Math.imul(h, 16777619); }
  return 'F' + (h >>> 0).toString(36).toUpperCase();
}

function post(o){
  if (!URL_) return Promise.reject(new Error('no server'));
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
  return fetch(URL_, { method: 'POST', body: JSON.stringify(o), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ac.signal })
    .then(r => r.json()).then(r => { if (o.a !== 'restore') checkBlock(r); return r; }).finally(() => clearTimeout(t));
}
const get = q => URL_ ? fetch(URL_ + '?' + q).then(r => r.json()) : Promise.reject(new Error('no server'));
function queue(o){ const q = jget(QKEY, []); q.push(o); jset(QKEY, q.slice(-60)); }
async function flush(){
  const q = jget(QKEY, []); if (!q.length || !navigator.onLine) return;
  try { const r = await post({ batch: q }); if (r && r.ok) jset(QKEY, jget(QKEY, []).slice(q.length)); } catch (e) {}
}

/* ---------- блокування (той самий екран, що й у першій грі) ---------- */
let blockEl = null, blockInfo = null, blockTimer = 0;
function checkBlock(r){
  if (!r) return;
  let bl = r.blocked;
  if (!bl && Array.isArray(r.batch)) { const x = r.batch.find(b => b && b.blocked); bl = x && x.blocked; }
  if (bl) showBlock(bl); else if (r.ok && blockInfo && !r.batch) hideBlock();
}
function two(n){ return String(n).padStart(2, '0'); }
function showBlock(bl){
  if (!bl.forever && bl.until && bl.until <= Date.now()) return hideBlock();
  blockInfo = bl; jset(BKEY, bl);
  if (!blockEl) {
    blockEl = document.createElement('div'); blockEl.id = 'rnBlock';
    blockEl.innerHTML = '<div class="rnBlockBox"><div class="rnBlockIc">⛔</div><h2>Доступ до гри обмежено</h2><p id="rnBR"></p><p id="rnBU"></p><div id="rnBL" class="rnBlockLeft"></div><p id="rnBC" class="rnBlockCode"></p><button class="btn primary" id="rnBA">Перевірити ще раз</button></div>';
    document.body.appendChild(blockEl);
    blockEl.querySelector('#rnBA').onclick = () => hello();
    ['keydown', 'keyup'].forEach(t => addEventListener(t, e => { if (blockInfo) { e.stopImmediatePropagation(); e.preventDefault(); } }, true));
  }
  if (!blockEl.isConnected) document.body.appendChild(blockEl);
  blockEl.querySelector('#rnBR').textContent = bl.reason ? 'Причина: ' + bl.reason : '';
  const d = new Date(bl.until);
  blockEl.querySelector('#rnBU').textContent = bl.forever ? 'Блокування безстрокове.' : 'Доступ повернеться ' + two(d.getDate()) + '.' + two(d.getMonth() + 1) + '.' + d.getFullYear() + ' о ' + two(d.getHours()) + ':' + two(d.getMinutes()) + '.';
  blockEl.querySelector('#rnBC').textContent = 'Якщо це помилка — зверніться до адміністратора й назвіть код: ' + (me ? me.id : '—');
  window.dispatchEvent(new Event('rino-blocked'));
  clearInterval(blockTimer);
  blockTimer = setInterval(() => {
    if (!blockInfo) return clearInterval(blockTimer);
    if (blockInfo.forever) return;
    let s = Math.max(0, Math.round((blockInfo.until - Date.now()) / 1000));
    if (!s) { hideBlock(); hello(); return; }
    const dd = Math.floor(s / 86400); s %= 86400;
    blockEl.querySelector('#rnBL').textContent = (dd ? dd + ' дн ' : '') + two(Math.floor(s / 3600)) + ':' + two(Math.floor(s % 3600 / 60)) + ':' + two(s % 60);
  }, 1000);
}
function hideBlock(){ blockInfo = null; clearInterval(blockTimer); try { localStorage.removeItem(BKEY); } catch (e) {} if (blockEl) blockEl.remove(); }

/* ---------- публічне ---------- */
let serverVer = 0;
async function init(){
  me = jget(PKEY, null);
  if (!me || !me.id) { const x = await idb('readonly', s => s.get('me')); me = (x && x.id) ? x : { id: cookieGet() || newId(), nick: '' }; }
  me.nick = me.nick || ''; persist();
  const b = jget(BKEY, null); if (b) showBlock(b);
  if (URL_) { hello(); get('').then(r => { serverVer = (r && r.ver) || 1; }).catch(() => {}); }
  setInterval(() => { if (!document.hidden && Acc.where) beat(Acc.where()); }, 90e3);
  addEventListener('online', flush);
  return me;
}
async function hello(){
  if (!URL_) return null;
  try {
    const r = await post({ a: 'hello', id: me.id, nick: me.nick, dev: DEV, ver: VER, fp: fingerprint() });
    if (r && r.ok) {
      if (r.nick && r.nick !== me.nick) { me.nick = r.nick; persist(); }
      else if (!r.nick && me.nick) { me.nick = ''; persist(); }
      window.dispatchEvent(new Event('rino-account'));
      flush();
    }
    return r;
  } catch (e) { return null; }
}
function beat(where){ return post({ a: 'beat', id: me.id, where }).catch(() => {}); }
async function setNick(nick){
  try {
    const r = await post({ a: 'nick', id: me.id, nick });
    if (r.ok) { me.nick = r.nick; persist(); }
    return r;
  } catch (e) { me.nick = nick; persist(); return { ok: true, nick, offline: true }; }
}
function result(o){
  const body = Object.assign({ a: 'result', id: me.id, at: Date.now(), game: GAME }, o);
  return post(body).catch(e => { queue(body); throw e; });
}
function levelTop(level){ return get('a=level&l=' + level + '&id=' + encodeURIComponent(me.id)); }
function board(){ return get('a=board'); }
async function save(data){
  if (serverVer < 3) return null;     // старий сервер записав би поверх збереження першої гри
  return post({ a: 'save', id: me.id, slot: GAME, data: JSON.stringify(data) }).catch(() => null);
}
async function load(){
  if (serverVer < 3) return null;
  try { const r = await post({ a: 'restore', code: me.id, slot: GAME }); return r && r.ok && r.data ? JSON.parse(r.data) : null; } catch (e) { return null; }
}

const Acc = window.RinoAccount = { configured: !!URL_, init, hello, beat, setNick, result, levelTop, board, save, load, get me(){ return me; }, get blocked(){ return !!blockInfo; }, where: null };
})();
