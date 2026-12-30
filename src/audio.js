// Fully procedural audio: no external files. Uses Web Audio API.

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.engine = null;
    this.radioOn = true;
    this.stationIndex = 0;
    this.stations = [
      { name: 'ORBIT FM · 98.6', root: 55, bpm: 100, scale: [0, 3, 5, 7, 10, 12], wave: 'sawtooth', color: 'synthwave' },
      { name: 'NOVA GROOVE · 104.2', root: 65.4, bpm: 112, scale: [0, 2, 4, 7, 9, 12], wave: 'square', color: 'funk' },
      { name: 'RADIO SILENCE · 91.0', root: 49, bpm: 84, scale: [0, 2, 3, 7, 8, 12], wave: 'triangle', color: 'ambient' },
      { name: 'RADIO ÉTEINTE · —', root: 55, bpm: 90, scale: [0], wave: 'sine', color: 'off' },
    ];
    this.radioTimer = null;
    this.radioStep = 0;
    this.siren = null;
  }

  init() {
    if (this.ready) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.7;
      this.master.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain();
      this.sfx.gain.value = 0.85;
      this.sfx.connect(this.master);
      this.music = this.ctx.createGain();
      this.music.gain.value = 0.0;
      this.music.connect(this.master);
      this.ambient = this.ctx.createGain();
      this.ambient.gain.value = 0.05;
      this.ambient.connect(this.master);
      this._makeNoiseBuffer();
      this._startAmbient();
      this._buildEngine();
      this.ready = true;
    } catch (e) {
      console.warn('Audio indisponible', e);
    }
  }

  _makeNoiseBuffer() {
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
  }

  _noiseSource(loop = false) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = loop;
    return src;
  }

  _startAmbient() {
    const src = this._noiseSource(true);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const g = this.ctx.createGain();
    g.gain.value = 0.8;
    src.connect(filter).connect(g).connect(this.ambient);
    src.start();
    this.ambientNoise = src;
    this.ambientFilter = filter;
  }

  _buildRain() {
    if (this.rainLoop || !this.ctx) return;
    const ctx = this.ctx;
    const src = this._noiseSource(true);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 420;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    lp.Q.value = 0.4;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(hp).connect(lp).connect(g).connect(this.master);
    src.start();
    this.rainLoop = { src, hp, lp, g };
  }

  /** Bruit de pluie continu (0..1) et ambiance un peu plus sourde sous l'orage. */
  setWeather(rain = 0, storm = 0) {
    if (!this.ready || !this.ctx) return;
    const r = Math.max(0, Math.min(1, Number.isFinite(rain) ? rain : 0));
    const s = Math.max(0, Math.min(1, Number.isFinite(storm) ? storm : 0));
    this._buildRain();
    if (!this.rainLoop) return;
    const t = this.ctx.currentTime;
    this.rainLoop.g.gain.setTargetAtTime(r * (0.15 + 0.07 * s), t, 0.45);
    this.rainLoop.lp.frequency.setTargetAtTime(1300 + r * 900 + s * 500, t, 0.5);
    if (this.ambient) this.ambient.gain.setTargetAtTime(0.05 - r * 0.018, t, 0.6);
  }

  /** Grondement de tonnerre, léger délai pour évoquer la distance de l'éclair. */
  thunder(delay = 0) {
    if (!this.ready || !this.ctx) return;
    const d = Math.max(0, Math.min(3, Number.isFinite(delay) ? delay : 0));
    this.noiseBurst(2.3, 0.55, 'lowpass', 420, 42, d);
    this.noiseBurst(1.2, 0.24, 'lowpass', 170, 38, d + 0.32);
    this.tone(58, 1.8, 0.32, 'sine', 26, d);
  }

  _buildEngine() {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    filter.Q.value = 1.4;
    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = 55;
    const o2 = ctx.createOscillator();
    o2.type = 'square';
    o2.frequency.value = 27.5;
    const g2 = ctx.createGain();
    g2.gain.value = 0.35;
    o1.connect(filter);
    o2.connect(g2).connect(filter);
    filter.connect(g).connect(this.sfx);
    o1.start();
    o2.start();
    // tire noise
    const tn = this._noiseSource(true);
    const tf = ctx.createBiquadFilter();
    tf.type = 'bandpass';
    tf.frequency.value = 900;
    tf.Q.value = 0.8;
    const tg = ctx.createGain();
    tg.gain.value = 0;
    tn.connect(tf).connect(tg).connect(this.sfx);
    tn.start();
    this.engine = { g, filter, o1, o2, tg, tf };
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.7, this.ctx.currentTime, 0.05);
  }

  updateEngine(speed01, throttle, drifting, active) {
    if (!this.ready || !this.engine) return;
    const t = this.ctx.currentTime;
    const e = this.engine;
    const rpm = 0.15 + Math.abs(speed01) * 1.0;
    const freq = 42 + rpm * 190 + Math.abs(throttle) * 16;
    e.o1.frequency.setTargetAtTime(freq, t, 0.06);
    e.o2.frequency.setTargetAtTime(freq * 0.5, t, 0.06);
    e.filter.frequency.setTargetAtTime(280 + rpm * 1400 + Math.abs(throttle) * 500, t, 0.08);
    e.g.gain.setTargetAtTime(active ? 0.055 + Math.abs(throttle) * 0.055 + rpm * 0.03 : 0, t, 0.1);
    e.tg.gain.setTargetAtTime(active ? (drifting ? 0.11 : Math.min(0.035, Math.abs(speed01) * 0.03)) : 0, t, 0.08);
    e.tf.frequency.setTargetAtTime(650 + Math.abs(speed01) * 900, t, 0.1);
  }

  /* ---------- Radio ---------- */
  setRadioActive(active) {
    if (!this.ready) return;
    if (this.radioTimer) {
      clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    const st = this.stations[this.stationIndex];
    const audible = active && this.radioOn && st.color !== 'off';
    this.music.gain.setTargetAtTime(audible ? 0.34 : 0, this.ctx.currentTime, 0.25);
    if (audible) {
      this.radioStep = 0;
      const stepMs = (60 / st.bpm / 2) * 1000; // eighth notes
      this._radioTick();
      this.radioTimer = setInterval(() => this._radioTick(), stepMs);
    }
  }

  nextStation() {
    this.stationIndex = (this.stationIndex + 1) % this.stations.length;
    this.radioStep = 0;
    return this.stations[this.stationIndex];
  }

  getStation() {
    return this.stations[this.stationIndex];
  }

  _radioTick() {
    if (!this.ready || !this.radioOn) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.03;
    const st = this.stations[this.stationIndex];
    if (st.color === 'off') return;
    const step = this.radioStep++;
    const beat = step % 8;
    const bar = Math.floor(step / 8) % 4;
    const noteAt = (deg) => st.root * Math.pow(2, st.scale[deg % st.scale.length] / 12 + Math.floor(deg / st.scale.length));
    const patterns = [
      [0, 2, 1, 3, 2, 4, 3, 1],
      [0, 0, 2, 1, 0, 3, 2, 1],
      [0, 3, 2, 3, 1, 2, 0, 4],
      [0, 1, 2, 3, 4, 3, 2, 1],
    ];
    const deg = patterns[bar][beat];

    // bass
    const bass = ctx.createOscillator();
    bass.type = st.wave === 'square' ? 'square' : 'sawtooth';
    bass.frequency.value = noteAt(deg) / 2;
    const bf = ctx.createBiquadFilter();
    bf.type = 'lowpass';
    bf.frequency.value = st.color === 'ambient' ? 220 : 480;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.exponentialRampToValueAtTime(0.22, t + 0.015);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    bass.connect(bf).connect(bg).connect(this.music);
    bass.start(t);
    bass.stop(t + 0.25);

    // arpeggio / lead
    if (st.color !== 'ambient' || beat % 2 === 0) {
      const lead = ctx.createOscillator();
      lead.type = st.wave;
      lead.frequency.value = noteAt(deg + 3 + (bar % 2) * 2) * 2;
      const lf = ctx.createBiquadFilter();
      lf.type = 'lowpass';
      lf.frequency.value = 1800;
      const lg = ctx.createGain();
      lg.gain.setValueAtTime(0.0001, t);
      lg.gain.exponentialRampToValueAtTime(st.color === 'ambient' ? 0.035 : 0.06, t + 0.01);
      lg.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      lead.connect(lf).connect(lg).connect(this.music);
      lead.start(t);
      lead.stop(t + 0.24);
      // delay echo
      const echo = ctx.createDelay();
      echo.delayTime.value = 0.24;
      const eg = ctx.createGain();
      eg.gain.value = 0.16;
      lead.connect(echo).connect(eg).connect(this.music);
    }

    // drums
    if (st.color !== 'ambient') {
      if (beat % 4 === 0) {
        const k = ctx.createOscillator();
        k.type = 'sine';
        k.frequency.setValueAtTime(130, t);
        k.frequency.exponentialRampToValueAtTime(42, t + 0.12);
        const kg = ctx.createGain();
        kg.gain.setValueAtTime(0.36, t);
        kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        k.connect(kg).connect(this.music);
        k.start(t);
        k.stop(t + 0.2);
      }
      if (beat % 4 === 2) {
        const sn = this._noiseSource();
        const sf = ctx.createBiquadFilter();
        sf.type = 'highpass';
        sf.frequency.value = 1400;
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.11, t);
        sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
        sn.connect(sf).connect(sg).connect(this.music);
        sn.start(t);
        sn.stop(t + 0.15);
      }
      if (beat % 2 === 1) {
        const hh = this._noiseSource();
        const hf = ctx.createBiquadFilter();
        hf.type = 'highpass';
        hf.frequency.value = 7000;
        const hg = ctx.createGain();
        hg.gain.setValueAtTime(0.035, t);
        hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
        hh.connect(hf).connect(hg).connect(this.music);
        hh.start(t);
        hh.stop(t + 0.06);
      }
    }
  }

  /* ---------- One shots ---------- */
  noiseBurst(duration, vol, filterType, f0, f1, delay = 0) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const src = this._noiseSource();
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(f).connect(g).connect(this.sfx);
    src.start(t, Math.random() * 1.2);
    src.stop(t + duration + 0.02);
  }

  tone(freq, duration, vol, type = 'sine', slideTo = null, delay = 0, dest = null) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g).connect(dest || this.sfx);
    o.start(t);
    o.stop(t + duration + 0.03);
  }

  gunshot(kind = 'pistol') {
    if (!this.ready) return;
    if (kind === 'shotgun') {
      this.noiseBurst(0.34, 0.55, 'lowpass', 3200, 180);
      this.tone(95, 0.25, 0.5, 'sine', 38);
    } else if (kind === 'smg') {
      this.noiseBurst(0.09, 0.32, 'bandpass', 2400, 900);
      this.tone(150, 0.08, 0.2, 'square', 55);
    } else if (kind === 'rifle') {
      this.noiseBurst(0.14, 0.5, 'bandpass', 3300, 700);
      this.noiseBurst(0.055, 0.2, 'highpass', 4200, 1500, 0.012);
      this.tone(168, 0.15, 0.3, 'sawtooth', 52);
    } else {
      this.noiseBurst(0.16, 0.42, 'lowpass', 4200, 500);
      this.tone(130, 0.12, 0.32, 'sine', 48);
    }
  }

  hitTick() {
    this.tone(1200, 0.05, 0.12, 'triangle', 700);
  }

  impact() {
    this.noiseBurst(0.12, 0.2, 'bandpass', 900, 240);
    this.tone(70, 0.12, 0.24, 'sine', 35);
  }

  crash(strength = 1) {
    const v = Math.min(1, Math.max(0.2, strength));
    this.noiseBurst(0.28, 0.38 * v, 'lowpass', 2400, 160);
    this.tone(85, 0.22, 0.34 * v, 'square', 36);
    this.noiseBurst(0.12, 0.16 * v, 'highpass', 3000, 1200, 0.02);
  }

  explosion() {
    this.noiseBurst(1.1, 0.8, 'lowpass', 1800, 60);
    this.tone(70, 0.9, 0.7, 'sine', 24);
    this.noiseBurst(0.2, 0.4, 'bandpass', 3200, 400);
  }

  pickup() {
    this.tone(660, 0.1, 0.1, 'triangle', 880);
    this.tone(990, 0.14, 0.09, 'triangle', 1320, 0.07);
  }

  uiClick() {
    this.tone(520, 0.06, 0.08, 'triangle', 660);
  }

  radioBlip() {
    this.tone(880, 0.06, 0.08, 'sine', 1200);
    this.tone(1400, 0.07, 0.05, 'sine', 1000, 0.06);
  }

  sirenNear(distance, wanted) {
    if (!this.ready) return;
    // loop-like two-tone generated at intervals while police is near
    if (!this._sirenNext) this._sirenNext = 0;
    const now = this.ctx.currentTime;
    if (wanted > 0 && distance < 90 && now >= this._sirenNext) {
      this._sirenNext = now + 0.62;
      const vol = Math.max(0.015, 0.11 * (1 - distance / 95));
      const hi = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1100;
      f.Q.value = 1.6;
      hi.type = 'sawtooth';
      const base = 700;
      hi.frequency.setValueAtTime(base, now);
      hi.frequency.linearRampToValueAtTime(base * 1.35, now + 0.28);
      hi.frequency.linearRampToValueAtTime(base, now + 0.56);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.08);
      g.gain.linearRampToValueAtTime(0.0001, now + 0.58);
      hi.connect(f).connect(g).connect(this.sfx);
      hi.start(now);
      hi.stop(now + 0.6);
    }
  }

  missionComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, 0.34, 0.16, 'triangle', null, i * 0.11));
    notes.forEach((n, i) => this.tone(n * 0.5, 0.4, 0.08, 'sine', null, i * 0.11));
  }

  missionFail() {
    this.tone(330, 0.28, 0.14, 'sawtooth', 196);
    this.tone(196, 0.5, 0.13, 'sawtooth', 98, 0.22);
  }

  wantedUp() {
    this.tone(440, 0.14, 0.12, 'square', 660);
    this.tone(660, 0.2, 0.1, 'square', 880, 0.13);
  }

  horn() {
    this.tone(392, 0.38, 0.15, 'sawtooth');
    this.tone(494, 0.38, 0.11, 'sawtooth');
  }

  footstep(run) {
    this.noiseBurst(0.06, run ? 0.07 : 0.045, 'lowpass', 420, 140);
  }

  jump() {
    this.noiseBurst(0.08, 0.05, 'bandpass', 500, 240);
  }

  reload() {
    this.tone(300, 0.05, 0.09, 'square', 460);
    this.tone(520, 0.06, 0.08, 'square', 320, 0.18);
  }
}
