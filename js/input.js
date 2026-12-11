(function(){
/* Керування з пристроїв: геймпад (стандартна розкладка), справжній пульт RC (USB-джойстик EdgeTX/OpenTX/FrSky/Radiomaster…)
   і телефон як геймпад (WebRTC через PeerJS; сторінка pad.html). Усе зводиться до одного стану для гри. */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dz = (v, d) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d);
const RC_RE = /edgetx|opentx|frsky|radiomaster|jumper|taranis|tx16|tx12|zorro|boxer|betafpv|literadio|flysky|rc\s?joystick|simulator|stm32|ethos|ghost|crossfire|elrs|expresslrs/i;

const S = window.RinoInput = {
  cfg: null,          // налаштування (зберігаються в P.set.pad через main.js)
  phone: { on: false, peer: null, conn: null, code: '', st: null, last: 0, status: 'вимкнено' },
  prevBtn: {}, events: [], lastPad: null,
  defaults(){ return { type: 'auto', dead: 0.06, rc: { roll: 0, pitch: 1, thr: 2, yaw: 3, inv: { roll: false, pitch: false, thr: false, yaw: false }, cal: {}, thrSpring: false }, phoneBase: '', vib: true }; },
  setCfg(c){ this.cfg = Object.assign(this.defaults(), c || {}); this.cfg.rc = Object.assign(this.defaults().rc, this.cfg.rc || {}); this.cfg.rc.inv = Object.assign({ roll: false, pitch: false, thr: false, yaw: false }, this.cfg.rc.inv || {}); },
  pads(){ return navigator.getGamepads ? [...navigator.getGamepads()].filter(g => g && g.connected) : []; },
  /* який пристрій і якого типу */
  device(){
    const L = this.pads(); if (!L.length) return null;
    const g = L[0], t = this.cfg.type;
    const kind = t === 'gamepad' ? 'gamepad' : t === 'rc' ? 'rc' : (g.mapping === 'standard' && !RC_RE.test(g.id) ? 'gamepad' : 'rc');
    return { g, kind, name: g.id.replace(/\(.*?Vendor.*?\)/i, '').trim() };
  },
  /* вісь пульта з урахуванням калібрування: −1…1 */
  rcAxis(g, name){
    const R = this.cfg.rc, i = R[name]; if (i == null || i < 0 || g.axes[i] == null) return 0;
    let v = g.axes[i]; const c = R.cal[i];
    if (c && c.max - c.min > 0.2) { const mid = c.mid != null ? c.mid : (c.max + c.min) / 2; v = v >= mid ? (v - mid) / Math.max(0.05, c.max - mid) : (v - mid) / Math.max(0.05, mid - c.min); }
    v = clamp(v, -1, 1); if (R.inv[name]) v = -v; return v;
  },
  btnEdge(key, now){ const was = this.prevBtn[key]; this.prevBtn[key] = now; return now && !was; },
  /* головне: стан для гри. kind — 'fpv' або 'bomber' */
  read(kind){
    const out = { x: 0, y: 0, up: 0, sx: 0, boost: false, thr: null, src: null, ev: [] };
    const D = this.device(), d = this.cfg.dead;
    if (D && D.kind === 'gamepad') {
      const g = D.g, a = g.axes, B = i => g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.5);
      const lx = dz(a[0] || 0, d + 0.06), ly = dz(a[1] || 0, d + 0.06), rx = dz(a[2] || 0, d + 0.06), ry = dz(a[3] || 0, d + 0.06);
      if (kind === 'bomber') { out.x = lx; out.up = -ly; out.y = -ry; out.sx = rx; }   // як пульт DJI (Mode 2)
      else { out.x = clamp(lx + rx * 0.7, -1, 1); out.y = -ly; }
      out.boost = (g.buttons[7] && g.buttons[7].value > 0.4) || B(10);
      const map = { 0: 'drop', 1: 'hover', 2: 'cam', 3: 'thermal', 4: 'zoom', 5: 'rth', 8: 'bonus', 9: 'pause', 6: 'hover' };
      for (const k in map) if (this.btnEdge('g' + k, B(+k))) out.ev.push(map[k]);
      if (g.buttons[12] && this.btnEdge('g12', B(12))) out.ev.push('zoom');
      out.src = 'gamepad';
    } else if (D && D.kind === 'rc') {
      const g = D.g, roll = dz(this.rcAxis(g, 'roll'), d), pitch = dz(this.rcAxis(g, 'pitch'), d), yaw = dz(this.rcAxis(g, 'yaw'), d), thrRaw = this.rcAxis(g, 'thr');
      const thr = clamp((thrRaw + 1) / 2, 0, 1);
      if (kind === 'bomber') {
        out.x = yaw; out.y = pitch; out.sx = roll;
        out.up = this.cfg.rc.thrSpring ? dz(thrRaw, 0.12) : dz((thr - 0.5) * 2, 0.15);   // газ по центру — висота стоїть
      } else {
        out.x = clamp(yaw + roll * 0.8, -1, 1); out.y = -pitch;   // ручка від себе — ніс униз, як у справжнього FPV
        out.thr = thr; out.boost = thr > 0.85;
      }
      /* кнопки/перемикачі пульта: перші кнопки → скид, зависання, камера */
      const map = { 0: 'drop', 1: 'hover', 2: 'cam', 3: 'rth', 4: 'zoom', 5: 'thermal' };
      for (const k in map) if (g.buttons[k] && this.btnEdge('r' + k, g.buttons[k].pressed)) out.ev.push(map[k]);
      out.src = 'rc';
    }
    /* телефон */
    const P = this.phone;
    if (P.on && P.st && performance.now() - P.last < 1500) {
      const s = P.st;
      if (kind === 'bomber') { out.x += s.lx; out.up += -s.ly; out.y += -s.ry; out.sx += s.rx; }
      else { out.x += clamp(s.lx + s.rx * 0.7, -1, 1); out.y += -s.ly; }
      out.boost = out.boost || !!(s.b & 1);
      if (s.ev) { s.ev.forEach(e => out.ev.push(e)); s.ev = null; }
      out.src = out.src || 'phone';
    }
    out.x = clamp(out.x, -1, 1); out.y = clamp(out.y, -1, 1); out.up = clamp(out.up, -1, 1); out.sx = clamp(out.sx, -1, 1);
    return out;
  },
  /* вібрація геймпада й телефона */
  rumble(strong, ms){
    if (!this.cfg || !this.cfg.vib) return;
    const D = this.device();
    try { if (D && D.g.vibrationActuator) D.g.vibrationActuator.playEffect('dual-rumble', { duration: ms || 200, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(strong * 0.6, 0, 1) }); } catch (e) {}
    const P = this.phone; if (P.conn && P.conn.open) try { P.conn.send({ t: 'vib', ms: Math.round((ms || 200) * clamp(strong, 0.2, 1)) }); } catch (e) {}
  },
  sendPhone(o){ const P = this.phone; if (P.conn && P.conn.open) try { P.conn.send(o); } catch (e) {} },
  /* ---------- телефон як геймпад ---------- */
  loadScript(src){ return new Promise((ok, no) => { if ([...document.scripts].some(s => s.src === src)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('нема інтернету')); document.head.appendChild(s); }); },
  async phoneStart(onStatus){
    const P = this.phone; if (P.peer) { onStatus && onStatus(P); return P; }
    const set = st => { P.status = st; onStatus && onStatus(P); };
    set('підключаю сервер зв’язку…');
    try { await this.loadScript('https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'); } catch (e) { set('немає інтернету — телефон підключити не вийде'); return P; }
    P.code = String(100000 + Math.floor(Math.random() * 900000));
    const peer = P.peer = new window.Peer('rino-pad-' + P.code, { debug: 0 });
    peer.on('open', () => { P.on = true; set('чекаю телефон · код ' + P.code); });
    peer.on('error', e => { if (e && e.type === 'unavailable-id') { P.peer = null; peer.destroy(); this.phoneStart(onStatus); } else set('помилка зв’язку: ' + (e && e.type || e)); });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
    peer.on('connection', conn => {
      if (P.conn) try { P.conn.close(); } catch (e) {}
      P.conn = conn;
      conn.on('open', () => { set('📱 телефон підключено'); conn.send({ t: 'hello', kind: this.kindHint || 'fpv' }); });
      conn.on('data', d => { if (!d || d.t !== 's') return; const prevEv = P.st && P.st.ev; P.st = d; if (prevEv && d.ev) d.ev = prevEv.concat(d.ev); else if (prevEv) d.ev = prevEv; P.last = performance.now(); });
      conn.on('close', () => { if (P.conn === conn) { P.conn = null; P.st = null; set('телефон відключився · код ' + P.code); } });
    });
    return P;
  },
  phoneStop(){ const P = this.phone; try { P.conn && P.conn.close(); P.peer && P.peer.destroy(); } catch (e) {} P.peer = P.conn = P.st = null; P.on = false; P.status = 'вимкнено'; },
  phoneUrl(){
    const P = this.phone, base = (this.cfg.phoneBase || (location.protocol.startsWith('http') ? location.href.replace(/[^/]*([?#].*)?$/, '') : '')).replace(/\/?$/, '/');
    return base && base !== '/' ? base + 'pad.html?c=' + P.code : '';
  },
  async qr(el, text){
    el.textContent = ''; if (!text) return;
    try { await this.loadScript('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'); const q = window.qrcode(0, 'M'); q.addData(text); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); const sv = el.querySelector('svg'); if (sv) { sv.style.width = '160px'; sv.style.height = '160px'; sv.style.background = '#fff'; sv.style.borderRadius = '8px'; } } catch (e) { el.textContent = ''; }
  }
};
S.setCfg();
})();
