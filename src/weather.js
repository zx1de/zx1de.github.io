import * as THREE from '../vendor/three.module.min.js';

// Short rain spells inside the day-night cycle: no UI, no gameplay changes.
// One in-game hour is 15 s, so a 75 s dry gap is 5 in-game hours.
const RAIN_LEN = 40;      // seconds a spell lasts
const DRY_GAP = 75;       // seconds of dry weather between spells (~5 in-game hours)
const FIRST_DELAY = 20;   // first spell arrives shortly after the start
const FADE_RATE = 0.3;    // rain intensity change per second (~3 s fade)

const STREAKS = 420;
const BOX = 9;            // rain volume half-size around the camera
const TOP = 11;
const FLASH_LEN = 0.5;    // lightning flash duration in seconds
const THUNDER_GAIN = 0.28;

export class Weather {
  constructor(scene, camera, dayNight) {
    this.camera = camera;
    this.dayNight = dayNight;
    this.raining = false;
    this.timer = FIRST_DELAY;
    this.rain = 0;
    this.count = STREAKS;   // drawn streaks (lowered by the Reduce Rain setting)

    // lightning / thunder state
    this.flash = 0;
    this.flashT = 0;
    this.strikeT = 2.2;
    this.audioCtx = null;
    this.thunderGain = null;
    this.thunderBuf = null;

    // morning fog spell state (5:00–8:00 in-game)
    this.fogging = false;
    this.fogSpellT = 0;
    this.fogCd = 0;
    this.fog = 0;

    this.pos = new Float32Array(STREAKS * 6);
    this.dropY = new Float32Array(STREAKS);
    this.dropLen = new Float32Array(STREAKS);
    this.dropV = new Float32Array(STREAKS);

    for (let i = 0; i < STREAKS; i++) {
      const x = (Math.random() * 2 - 1) * BOX;
      const z = (Math.random() * 2 - 1) * BOX;
      const y = Math.random() * TOP;
      const len = 0.35 + Math.random() * 0.35;
      const v = 12 + Math.random() * 5;
      this.dropY[i] = y;
      this.dropLen[i] = len;
      this.dropV[i] = v;
      const o = i * 6;
      this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z;
      this.pos[o + 3] = x - 0.08; this.pos[o + 4] = y - len; this.pos[o + 5] = z + 0.04;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setDrawRange(0, STREAKS * 2);
    this.mat = new THREE.LineBasicMaterial({
      color: '#b8c7d2', transparent: true, opacity: 0, depthWrite: false,
    });
    this.lines = new THREE.LineSegments(geo, this.mat);
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 3;
    this.lines.visible = false;
    scene.add(this.lines);
  }

  // Settings screen toggle: sparser rain streaks
  setReduceRain(on) {
    this.count = on ? Math.round(STREAKS * 0.35) : STREAKS;
    if (this.lines) this.lines.geometry.setDrawRange(0, this.count * 2);
  }

  // Call inside a real user gesture (the Play button) so thunder audio is allowed.
  unlockAudio() {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.audioCtx = new AC();
    } catch (_) {
      this.audioCtx = null;
      return;
    }
    const ctx = this.audioCtx;
    this.thunderGain = ctx.createGain();
    this.thunderGain.gain.value = THUNDER_GAIN;
    this.thunderGain.connect(ctx.destination);

    // 2 s of brown noise: already bass-heavy for a low rumble
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.2;
    }
    this.thunderBuf = buf;
    if (ctx.state === 'suspended') ctx.resume();
  }

  // Synthesised rolling thunder rumble (2–3 staggered low-passed noise rolls)
  _thunder(delay) {
    const ctx = this.audioCtx;
    if (!ctx || ctx.state !== 'running' || !this.thunderBuf) return;
    const t0 = ctx.currentTime + delay;
    const rolls = 2 + Math.floor(Math.random() * 2);
    for (let k = 0; k < rolls; k++) {
      const start = t0 + k * (0.25 + Math.random() * 0.3);
      const dur = 1.1 + Math.random() * 1.4;
      const src = ctx.createBufferSource();
      src.buffer = this.thunderBuf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(220 - k * 30 + Math.random() * 60, start);
      f.frequency.exponentialRampToValueAtTime(70, start + dur);
      f.Q.value = 0.6;
      const g = ctx.createGain();
      const peak = (0.65 - k * 0.16) * (0.7 + Math.random() * 0.4);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(peak, start + 0.05 + Math.random() * 0.1);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.thunderGain);
      src.start(start, Math.random() * 1.5);
      src.stop(start + dur + 0.05);
    }
  }

  update(dt) {
    // schedule: dry -> rain (40 s) -> dry (~5 in-game hours) -> ...
    this.timer -= dt;
    if (this.timer <= 0) {
      this.raining = !this.raining;
      this.timer = this.raining ? RAIN_LEN : DRY_GAP;
    }

    const target = this.raining ? 1 : 0;
    if (this.rain < target) this.rain = Math.min(target, this.rain + dt * FADE_RATE);
    else if (this.rain > target) this.rain = Math.max(target, this.rain - dt * FADE_RATE);
    this.dayNight.setRain(this.rain);

    // lightning + thunder inside rain spells
    if (this.raining && this.rain > 0.5) {
      this.strikeT -= dt;
      if (this.strikeT <= 0) {
        this.strikeT = 2.6 + Math.random() * 4.2;
        this.flashT = FLASH_LEN;
        this._thunder(0.25 + Math.random() * 1.1);
      }
    } else if (this.strikeT > 1.8) {
      this.strikeT = 1.8;
    }
    if (this.flashT > 0) {
      this.flashT = Math.max(0, this.flashT - dt);
      const el = FLASH_LEN - this.flashT;
      let v;
      if (el < 0.06) v = 1;
      else if (el < 0.11) v = 0.35;
      else if (el < 0.19) v = 0.9;
      else v = Math.max(0, 0.9 * (1 - (el - 0.19) / (FLASH_LEN - 0.19)));
      this.flash = v * Math.min(1, this.rain * 1.4);
    } else {
      this.flash = 0;
    }
    this.dayNight.setFlash(this.flash);

    // morning fog spells: roughly 5:00–8:00 in-game, ~35 s each, fading in and out
    this.fogCd = Math.max(0, this.fogCd - dt);
    const hour = this.dayNight.hours;
    if (!this.fogging) {
      if (this.fogCd <= 0 && hour >= 5.0 && hour <= 6.6) {
        this.fogging = true;
        this.fogSpellT = 35;
        this.fogCd = 55;
      }
    } else {
      this.fogSpellT -= dt;
      if (this.fogSpellT <= 0) this.fogging = false;
    }
    const fogTarget = this.fogging ? 1 : 0;
    if (this.fog < fogTarget) this.fog = Math.min(fogTarget, this.fog + dt * 0.25);
    else if (this.fog > fogTarget) this.fog = Math.max(fogTarget, this.fog - dt * 0.22);
    this.dayNight.setFog(this.fog);

    // streaks fall in a volume that follows the camera
    if (this.rain > 0.01) {
      this.lines.visible = true;
      this.mat.opacity = 0.55 * this.rain;
      const cam = this.camera.position;
      this.lines.position.set(cam.x, 0, cam.z);
      for (let i = 0; i < this.count; i++) {
        let y = this.dropY[i] - this.dropV[i] * dt;
        if (y < 0) y += TOP;
        this.dropY[i] = y;
        const o = i * 6;
        this.pos[o + 1] = y;
        this.pos[o + 4] = y - this.dropLen[i];
      }
      this.lines.geometry.attributes.position.needsUpdate = true;
    } else {
      this.lines.visible = false;
    }
  }
}
