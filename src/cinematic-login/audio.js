/**
 * Procedural sound design (Web Audio API, no files to host):
 * industrial drone, wind, electrical hum, floodlight relays, metallic impacts,
 * risers, sub boom, UI ticks and chimes. Everything routes through a shared
 * reverb so it sits in one acoustic space.
 */
export class SoundEngine {
  constructor(volume = 0.8) {
    this.volume = volume;
    this.enabled = false;
    this.ctx = null;
    this.ambience = null;
  }

  get ready() { return !!this.ctx && this.enabled; }

  /** Must be called from a user gesture (click / key). */
  async unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this._build();
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    return true;
  }

  _build() {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.25;
    this.master.connect(comp).connect(ctx.destination);

    this.dry = ctx.createGain();
    this.dry.connect(this.master);
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._impulse(4.2, 2.6);
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.55;
    this.reverb.connect(this.wet).connect(this.master);

    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.6 + last * 2.4; }
  }

  _impulse(seconds, decay) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = buf.getChannelData(c);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  /** Output node for one voice: pan → dry + reverb send. */
  _out(pan = 0, send = 0.4) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    let node = g;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      node = p;
    }
    node.connect(this.dry);
    const s = ctx.createGain();
    s.gain.value = send;
    node.connect(s).connect(this.reverb);
    return g;
  }

  _noiseSource(loop = false) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = loop;
    return src;
  }

  setEnabled(on) {
    this.enabled = on;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(on ? this.volume : 0, t, 0.25);
  }

  startAmbience() {
    if (!this.ctx || this.ambience) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const out = this._out(0, 0.5);
    out.gain.value = 0;
    out.gain.setTargetAtTime(0.5, t, 2.5);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 190; lp.Q.value = 0.8;
    lp.connect(out);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 70;
    lfo.connect(lfoGain).connect(lp.frequency);
    const oscs = [[55, 'sawtooth', 0.22], [55.35, 'sawtooth', 0.22], [27.5, 'sine', 0.5], [82.4, 'triangle', 0.06]].map(([f, type, gv]) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = gv;
      o.connect(g).connect(lp);
      return o;
    });

    // desert wind / plant air
    const wind = this._noiseSource(true);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.5;
    const wg = ctx.createGain(); wg.gain.value = 0.07;
    const wl = ctx.createOscillator(); wl.frequency.value = 0.09;
    const wlg = ctx.createGain(); wlg.gain.value = 220;
    wl.connect(wlg).connect(bp.frequency);
    wind.connect(bp).connect(wg).connect(out);

    // electrical hum (50 Hz grid harmonics)
    const hum = ctx.createGain(); hum.gain.value = 0;
    [100, 150, 250].forEach((f, i) => { const o = ctx.createOscillator(); o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.012 / (i + 1); o.connect(g).connect(hum); oscs.push(o); });
    hum.connect(out);

    [lfo, wl, wind, ...oscs].forEach((n) => n.start(t));
    this.ambience = { out, hum, nodes: [lfo, wl, wind, ...oscs] };
  }

  /** Bring the electrical hum in as the plant powers up. */
  powerUp(level = 1) {
    if (!this.ambience) return;
    this.ambience.hum.gain.setTargetAtTime(level, this.ctx.currentTime, 1.5);
  }

  /** Lower the drone under the login form. */
  duck(level = 0.22, time = 2) {
    if (!this.ambience) return;
    this.ambience.out.gain.setTargetAtTime(level, this.ctx.currentTime, time / 3);
  }

  /** Floodlight relay: heavy contactor clunk + sodium lamp buzz. */
  lightOn(pan = 0) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const out = this._out(pan, 0.6);
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.22);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.4);
    const n = this._noiseSource();
    const lp = ctx.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 1800; lp.Q.value = 1.2;
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0.35, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    n.connect(lp).connect(ng).connect(out); n.start(t); n.stop(t + 0.1);
    const b = ctx.createOscillator(); b.type = 'sawtooth'; b.frequency.value = 100;
    const bf = ctx.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 2400; bf.Q.value = 3;
    const bg = ctx.createGain(); bg.gain.setValueAtTime(0.0001, t + 0.05); bg.gain.exponentialRampToValueAtTime(0.03, t + 0.2); bg.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    b.connect(bf).connect(bg).connect(out); b.start(t); b.stop(t + 2.5);
  }

  /** Air rushing past (letters flying in). */
  whoosh(duration = 0.6, pan = 0) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const out = this._out(pan, 0.3);
    const n = this._noiseSource();
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(260, t); bp.frequency.exponentialRampToValueAtTime(2600, t + duration);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + duration * 0.85); g.gain.exponentialRampToValueAtTime(0.0001, t + duration + 0.08);
    n.connect(bp).connect(g).connect(out); n.start(t); n.stop(t + duration + 0.12);
  }

  /** Heavy metallic impact: inharmonic partials of a struck steel plate + sub thump. */
  impact(pitch = 1, pan = 0) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const out = this._out(pan, 0.75);
    const base = 118 * pitch;
    [[1, 0.32, 2.4], [2.32, 0.2, 1.8], [3.86, 0.13, 1.3], [5.41, 0.09, 0.9], [7.2, 0.06, 0.6], [9.61, 0.04, 0.4]].forEach(([ratio, amp, dec]) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = base * ratio * (1 + (Math.random() - 0.5) * 0.01);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g).connect(out); o.start(t); o.stop(t + dec + 0.05);
    });
    const s = ctx.createOscillator(); s.type = 'sine';
    s.frequency.setValueAtTime(90, t); s.frequency.exponentialRampToValueAtTime(36, t + 0.35);
    const sg = ctx.createGain(); sg.gain.setValueAtTime(0.0001, t); sg.gain.exponentialRampToValueAtTime(0.7, t + 0.006); sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    s.connect(sg).connect(out); s.start(t); s.stop(t + 0.65);
    const n = this._noiseSource();
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0.25, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(hp).connect(ng).connect(out); n.start(t); n.stop(t + 0.08);
  }

  /** Tension riser before the wordmark assembles. */
  riser(duration = 1.2) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const out = this._out(0, 0.5);
    const n = this._noiseSource(true);
    const hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.Q.value = 2;
    hp.frequency.setValueAtTime(300, t); hp.frequency.exponentialRampToValueAtTime(7000, t + duration);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.28, t + duration); g.gain.exponentialRampToValueAtTime(0.0001, t + duration + 0.05);
    n.connect(hp).connect(g).connect(out); n.start(t); n.stop(t + duration + 0.1);
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(440, t + duration);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(3000, t + duration);
    const og = ctx.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.06, t + duration); og.gain.exponentialRampToValueAtTime(0.0001, t + duration + 0.05);
    o.connect(lp).connect(og).connect(out); o.start(t); o.stop(t + duration + 0.1);
  }

  /** Wordmark locks: sub drop + shimmering metallic bloom. */
  boom() {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const out = this._out(0, 0.8);
    const s = ctx.createOscillator(); s.type = 'sine';
    s.frequency.setValueAtTime(70, t); s.frequency.exponentialRampToValueAtTime(26, t + 2.2);
    const sg = ctx.createGain(); sg.gain.setValueAtTime(0.0001, t); sg.gain.exponentialRampToValueAtTime(0.95, t + 0.01); sg.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    s.connect(sg).connect(out); s.start(t); s.stop(t + 2.7);
    const n = this._noiseSource();
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1200, t); lp.frequency.exponentialRampToValueAtTime(120, t + 1.2);
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0.5, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    n.connect(lp).connect(ng).connect(out); n.start(t); n.stop(t + 1.5);
    [659.25, 987.77, 1318.5, 1975.5].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 / (i + 1), t + 0.25 + i * 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
      o.connect(g).connect(out); o.start(t); o.stop(t + 4.1);
    });
  }

  /** Soft bell for typography reveals. */
  chime(pan = 0, base = 880) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const out = this._out(pan, 0.8);
    [[1, 0.05], [2.01, 0.02], [3.0, 0.012]].forEach(([r, a]) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = base * r;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
      o.connect(g).connect(out); o.start(t); o.stop(t + 2.3);
    });
  }

  tick() {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const out = this._out(0, 0.15);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 2200;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.06);
  }

  error() {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const out = this._out(0, 0.3);
    [[233, 0], [196, 0.13]].forEach(([f, d]) => {
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.06, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.18);
      o.connect(lp).connect(g).connect(out); o.start(t + d); o.stop(t + d + 0.2);
    });
  }

  success() {
    if (!this.ready) return;
    [[659.25, 0], [880, 0.09], [1318.5, 0.18]].forEach(([f, d]) => setTimeout(() => this.chime(0, f), d * 1000));
    this.whoosh(0.9, 0);
  }

  async dispose() {
    if (this.ctx) {
      try { await this.ctx.close(); } catch { /* already closed */ }
    }
    this.ctx = null;
    this.ambience = null;
  }
}
