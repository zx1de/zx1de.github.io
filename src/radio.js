// Original in-car radio: three stations synthesised live with WebAudio.
// No audio files — just oscillators, filtered noise and simple original loops.
const STATIONS = [
  { freq: '91.2 बीट एफएम', name: 'तबला-ड्रोन लूप', kind: 'tabla' },
  { freq: '98.4 ढाबा एफएम', name: 'ढाबा ढोल बीट', kind: 'dhol' },
  { freq: '104.6 सुकून एफएम', name: 'हारमोनियम धुन', kind: 'harmonium' },
];
const MASTER_VOL = 0.11;     // stays low under gameplay
const TABLA_SEQ = ['dha', 'ge', 'na', 'ti', 'na', 'ka', 'dhi', 'na'];
const DHOL_SEQ = [
  'dha', '', 'tali', 'dha', '', 'tali', 'dha', '',
  'tali', '', 'dha', 'tali', '', 'dha', 'tali', 'tali',
];
const DHOL_BASS = [73.42, 73.42, 87.31, 98.0]; // D2 D2 F2 G2
const CHORDS = [
  [50, 53, 57, 62], // Dm
  [46, 50, 53, 58], // Bb
  [41, 45, 48, 53], // F
  [48, 52, 55, 60], // C
];

export class Radio {
  constructor(chipEl, freqEl, nameEl) {
    this.chip = chipEl;
    this.freqEl = freqEl;
    this.nameEl = nameEl;
    this.index = 0;        // 0 = off, 1..3 = stations
    this.inCar = false;
    this.masterPct = 100;  // scaled by the settings screen
    this.radioPct = 100;
    this.vol = MASTER_VOL;
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.st = null;        // running station node set
    this.playing = false;
    this.stationIdx = 0;
    this.leaving = false;
    this.stopAt = 0;
    this.chip.hidden = true;
  }

  _ensure() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      this.ctx = new AC();
    } catch (_) {
      this.ctx = null;
      return false;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, len);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    return true;
  }

  // Call inside a real user gesture (e.g. the Play button) so mobile browsers allow audio.
  unlock() {
    if (!this._ensure()) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  // Settings screen sliders: master scales everything, radio scales the radio output
  setVolumes(masterPct, radioPct) {
    this.masterPct = Math.max(0, Math.min(100, Number(masterPct)));
    this.radioPct = Math.max(0, Math.min(100, Number(radioPct)));
    if (!isFinite(this.masterPct)) this.masterPct = 100;
    if (!isFinite(this.radioPct)) this.radioPct = 100;
    this.vol = MASTER_VOL * (this.masterPct / 100) * (this.radioPct / 100);
    if (this.ctx && this.playing && !this.leaving) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(this.master.gain.value, now);
      this.master.gain.linearRampToValueAtTime(this.vol, now + 0.15);
    }
  }

  cycle() {
    this._ensure();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    this.index = (this.index + 1) % (STATIONS.length + 1);
    this._apply();
  }

  update(dt, inCar) {
    this.inCar = inCar;
    this._apply();
    if (!this.playing || !this.ctx || !this.st) return;
    const now = this.ctx.currentTime;
    if (this.leaving) {
      if (now >= this.stopAt) this._teardown();
      return;
    }
    // schedule pattern steps a little ahead of the audio clock
    if (this.st.nextT < now - 0.05) this.st.nextT = now + 0.05;
    const horizon = now + 0.28;
    while (this.st.nextT < horizon) {
      this._emitStep(this.st, this.st.nextT);
      this.st.nextT += this.st.stepDur;
    }
  }

  _apply() {
    const on = this.inCar && this.index > 0;
    this.chip.hidden = !on;
    if (on) {
      const s = STATIONS[this.index - 1];
      this.freqEl.textContent = s.freq;
      this.nameEl.textContent = s.name;
    }
    if (!this.ctx) return;
    if (on) {
      if (!this.playing || this.stationIdx !== this.index) {
        this._teardown();
        this._start(this.index);
      } else if (this.leaving) {
        this.leaving = false;
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setValueAtTime(this.master.gain.value, now);
        this.master.gain.linearRampToValueAtTime(this.vol, now + 0.25);
      }
    } else if (this.playing && !this.leaving) {
      // leaving the vehicle: fade out, then stop the nodes
      this.leaving = true;
      const now = this.ctx.currentTime;
      this.stopAt = now + 0.8;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(this.master.gain.value, now);
      this.master.gain.linearRampToValueAtTime(0, now + 0.75);
    }
  }

  _start(idx) {
    const ctx = this.ctx;
    const station = STATIONS[idx - 1];
    const bus = ctx.createGain();
    bus.gain.value = 1;
    bus.connect(this.master);
    const st = { bus, stopFns: [], station: idx, nextT: ctx.currentTime + 0.08, stepDur: 0.3, stepIdx: 0 };
    if (station.kind === 'tabla') this._buildTabla(st);
    else if (station.kind === 'dhol') this._buildDhol(st);
    else this._buildHarmonium(st);
    this.st = st;
    this.playing = true;
    this.leaving = false;
    this.stationIdx = idx;
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.min(this.master.gain.value, this.vol), now);
    this.master.gain.linearRampToValueAtTime(this.vol, now + 0.3);
  }

  _teardown() {
    if (this.st) {
      for (const fn of this.st.stopFns) { try { fn(); } catch (_) {} }
      try { this.st.bus.disconnect(); } catch (_) {}
    }
    this.st = null;
    this.playing = false;
    this.leaving = false;
  }

  // ---------- tiny synth helpers ----------
  _tone(t, type, f0, f1, dur, peak) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(1, f0), t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur * 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.st.bus);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  _noise(t, dur, type, freq, q, peak) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q || 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.st.bus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  // ---------- station setups ----------
  _buildTabla(st) {
    const ctx = this.ctx;
    // tanpura-like drone under the tabla
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = 460; filt.Q.value = 0.6;
    const dg = ctx.createGain(); dg.gain.value = 0.075;
    filt.connect(dg); dg.connect(st.bus);
    for (const [freq, type, g2] of [[110, 'triangle', 1], [165.2, 'sine', 0.55], [220.4, 'sine', 0.25]]) {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.value = freq;
      const gg = ctx.createGain(); gg.gain.value = g2;
      o.connect(gg); gg.connect(filt);
      o.start();
      st.stopFns.push(() => o.stop());
    }
    st.stepDur = 60 / 96 / 2; // 96 BPM eighth notes
  }

  _buildDhol(st) {
    st.stepDur = 60 / 138 / 4; // 138 BPM sixteenths
  }

  _buildHarmonium(st) {
    const ctx = this.ctx;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = 700; filt.Q.value = 0.5;
    const dg = ctx.createGain(); dg.gain.value = 0.06;
    filt.connect(dg); dg.connect(st.bus);
    for (const [freq, type, g2] of [[73.42, 'sine', 1], [110, 'triangle', 0.5]]) {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.value = freq;
      const gg = ctx.createGain(); gg.gain.value = g2;
      o.connect(gg); gg.connect(filt);
      o.start();
      st.stopFns.push(() => o.stop());
    }
    st.stepDur = 2.8; // slow chord changes
  }

  _emitStep(st, t) {
    if (st.station === 1) {
      const bol = TABLA_SEQ[st.stepIdx % TABLA_SEQ.length];
      st.stepIdx++;
      if (bol === 'ge' || bol === 'dha' || bol === 'dhi') {
        this._tone(t, 'sine', 108, 62, 0.22, bol === 'ge' ? 0.5 : 0.38);
      }
      if (bol === 'na' || bol === 'ti' || bol === 'dhi') {
        this._tone(t, 'triangle', bol === 'ti' ? 640 : 520, 480, 0.08, 0.24);
        this._noise(t, 0.03, 'highpass', 2600, 0.8, 0.08);
      }
      if (bol === 'ka') {
        this._noise(t, 0.035, 'bandpass', 1900, 1.4, 0.16);
        this._tone(t, 'triangle', 700, 600, 0.05, 0.1);
      }
    } else if (st.station === 2) {
      const i = st.stepIdx;
      const bol = DHOL_SEQ[i % DHOL_SEQ.length];
      st.stepIdx++;
      if (bol === 'dha') {
        this._tone(t, 'sine', 92, 58, 0.15, 0.55);
        this._noise(t, 0.02, 'bandpass', 1400, 1, 0.12);
      } else if (bol === 'tali') {
        this._noise(t, 0.045, 'bandpass', 1700, 1.2, 0.3);
        this._tone(t, 'triangle', 880, 760, 0.05, 0.16);
      }
      if (i % 4 === 0) {
        const q = Math.floor(i / 4) % DHOL_BASS.length;
        this._tone(t, 'triangle', DHOL_BASS[q], DHOL_BASS[q], 0.2, 0.2);
      }
    } else if (st.station === 3) {
      const chord = CHORDS[st.stepIdx % CHORDS.length];
      st.stepIdx++;
      const hold = 2.2, rel = 1.3;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass'; filt.frequency.value = 820; filt.Q.value = 0.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.5, t + 0.9);
      g.gain.setValueAtTime(0.5, t + hold);
      g.gain.linearRampToValueAtTime(0.0001, t + hold + rel);
      filt.connect(g); g.connect(st.bus);
      for (const m of chord) {
        const f = 440 * Math.pow(2, (m - 69) / 12);
        for (const det of [-6, 6]) {
          const o = this.ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = f;
          o.detune.value = det;
          const og = this.ctx.createGain();
          og.gain.value = 0.05;
          o.connect(og); og.connect(filt);
          o.start(t);
          o.stop(t + hold + rel + 0.05);
        }
      }
      window.setTimeout(() => { try { filt.disconnect(); g.disconnect(); } catch (_) {} }, (hold + rel + 0.3) * 1000);
    }
  }
}
