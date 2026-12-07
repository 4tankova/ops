/* Звуки, згенеровані в браузері (без файлів): мотор дрона, вибух, перешкоди РЕБ, сигнали. */
window.Sfx = class Sfx {
  constructor(){ this.ctx = null; this.on = true; this.vol = 0.8; }
  unlock(){
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.on ? this.vol : 0; this.master.connect(c.destination);
    // білий шум для вибухів і перешкод
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  }
  setOn(v){ this.on = v; if (this.master) this.master.gain.value = v ? this.vol : 0; }

  motorStart(){
    if (!this.ctx || this.motor) return;
    const c = this.ctx, g = c.createGain(); g.gain.value = 0;
    const o1 = c.createOscillator(), o2 = c.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square';
    o1.frequency.value = 180; o2.frequency.value = 182;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1200; f.Q.value = 3;
    const g2 = c.createGain(); g2.gain.value = 0.35;
    o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(this.master);
    o1.start(); o2.start();
    g.gain.linearRampToValueAtTime(0.09, c.currentTime + 0.4);
    this.motor = { o1, o2, f, g };
  }
  motorSet(throttle, boost){
    if (!this.motor) return;
    const t = this.ctx.currentTime, base = 150 + throttle * 170 + (boost ? 90 : 0);
    this.motor.o1.frequency.setTargetAtTime(base, t, 0.08);
    this.motor.o2.frequency.setTargetAtTime(base * 1.012 + 3, t, 0.08);
    this.motor.f.frequency.setTargetAtTime(900 + throttle * 1600 + (boost ? 800 : 0), t, 0.1);
  }
  motorStop(){
    if (!this.motor) return;
    const m = this.motor, t = this.ctx.currentTime; this.motor = null;
    m.g.gain.setTargetAtTime(0, t, 0.05);
    setTimeout(() => { try { m.o1.stop(); m.o2.stop(); } catch (e) {} }, 400);
  }
  noise(dur, freq, vol, q){
    if (!this.ctx) return;
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q || 1;
    const g = c.createGain(); g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(); s.stop(c.currentTime + dur + 0.05);
    return f;
  }
  boom(dist){
    if (!this.ctx) return;
    const k = Math.max(0.15, 1 - (dist || 0) / 400);
    const f = this.noise(1.8, 700, 0.9 * k, 0.7);
    if (f) f.frequency.exponentialRampToValueAtTime(60, this.ctx.currentTime + 1.4);
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = 90; o.frequency.exponentialRampToValueAtTime(30, c.currentTime + 0.8);
    g.gain.value = 0.7 * k; g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.9);
    o.connect(g); g.connect(this.master); o.start(); o.stop(c.currentTime + 1);
  }
  drop(){ this.beep(520, 0.07, 'square', 0.12); setTimeout(() => this.beep(380, 0.09, 'square', 0.1), 80); }
  ring(){ this.beep(880, 0.08, 'sine', 0.2); setTimeout(() => this.beep(1320, 0.12, 'sine', 0.18), 90); }
  warn(){ this.beep(300, 0.12, 'square', 0.12); }
  beep(freq, dur, type, vol){
    if (!this.ctx) return;
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq; g.gain.value = vol || 0.15;
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g); g.connect(this.master); o.start(); o.stop(c.currentTime + dur + 0.02);
  }
  staticStart(){
    if (!this.ctx || this.stat) return;
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2500; f.Q.value = 0.6;
    const g = c.createGain(); g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(this.master); s.start();
    this.stat = { s, g };
  }
  staticSet(v){ if (this.stat) this.stat.g.gain.setTargetAtTime(v * 0.25, this.ctx.currentTime, 0.05); }
  staticStop(){ if (this.stat) { const s = this.stat; this.stat = null; s.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); setTimeout(() => { try { s.s.stop(); } catch (e) {} }, 300); } }
}
