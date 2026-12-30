// Short synthesised vehicle horn through WebAudio (no audio files, low volume).
const HORN_VOL = 0.1;

export class Horn {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.last = -1;
  }

  // Call inside a real user gesture (the Play button) so audio is allowed.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch (_) {
      this.ctx = null;
      return;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = HORN_VOL;
    this.master.connect(this.ctx.destination);
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  blow() {
    if (!this.ctx) this.unlock();
    if (!this.ctx) return;
    const ctx = this.ctx;
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    if (now - this.last < 0.18) return;
    this.last = now;

    const dur = 0.34;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(1, now + 0.015);
    g.gain.setValueAtTime(1, now + dur - 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1800;
    f.Q.value = 0.7;
    f.connect(g);
    g.connect(this.master);

    // dual-tone car horn: detuned saw + square through a soft lowpass
    for (const [freq, det, type, peak] of [[420, -6, 'sawtooth', 0.5], [530, 6, 'square', 0.32]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = det;
      const og = ctx.createGain();
      og.gain.value = peak;
      o.connect(og);
      og.connect(f);
      o.start(now);
      o.stop(now + dur + 0.03);
    }
  }
}
