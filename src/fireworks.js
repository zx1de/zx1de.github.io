import * as THREE from '../vendor/three.module.min.js';

// Festival night fireworks: purely visual and audio ambience, no gameplay changes.
// During the 20:00–23:00 in-game window occasional low-poly bursts rise over the
// rooftops, pop quietly (WebAudio, no files) and briefly brighten sky/fog.
const MAX_PTS = 460;
const H_START = 20.0;
const H_END = 23.0;
const FLASH_LEN = 0.5;
const POP_GAIN = 0.13;

const COLORS = [
  [1.0, 0.58, 0.26],
  [1.0, 0.84, 0.38],
  [0.56, 0.86, 1.0],
  [0.98, 0.46, 0.62],
  [0.62, 1.0, 0.58],
  [0.84, 0.64, 1.0],
];

export class Fireworks {
  constructor(scene, dayNight) {
    this.dayNight = dayNight;
    this.timer = 2.0;
    this.rockets = [];
    this.nextIdx = 0;
    this.flashT = 0;
    this.audioCtx = null;
    this.audioGain = null;
    this.noiseBuf = null;

    this.pos = new Float32Array(MAX_PTS * 3);
    this.col = new Float32Array(MAX_PTS * 3);
    this.base = new Float32Array(MAX_PTS * 3);
    this.vel = new Float32Array(MAX_PTS * 3);
    this.life = new Float32Array(MAX_PTS);
    this.maxLife = new Float32Array(MAX_PTS);
    for (let i = 0; i < MAX_PTS; i++) this.pos[i * 3 + 1] = -999;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.mat = new THREE.PointsMaterial({
      size: 0.5, vertexColors: true, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    scene.add(this.points);
  }

  // Called inside the Play button tap so audio is allowed (like thunder).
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
    this.audioGain = ctx.createGain();
    this.audioGain.gain.value = POP_GAIN;
    this.audioGain.connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 0.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    if (ctx.state === 'suspended') ctx.resume();
  }

  _pop() {
    const ctx = this.audioCtx;
    if (!ctx || ctx.state !== 'running' || !this.noiseBuf) return;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    const f0 = 720 + Math.random() * 520;
    f.frequency.setValueAtTime(f0, t0);
    f.frequency.exponentialRampToValueAtTime(170, t0 + 0.36);
    f.Q.value = 0.9;
    const g = ctx.createGain();
    const peak = 0.75 + Math.random() * 0.4;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
    src.connect(f);
    f.connect(g);
    g.connect(this.audioGain);
    src.start(t0, Math.random() * 0.1);
    src.stop(t0 + 0.46);
  }

  _spawn(x, y, z, vx, vy, vz, r, g, b, life) {
    const i = this.nextIdx;
    this.nextIdx = (i + 1) % MAX_PTS;
    const o = i * 3;
    this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z;
    this.vel[o] = vx; this.vel[o + 1] = vy; this.vel[o + 2] = vz;
    this.base[o] = r; this.base[o + 1] = g; this.base[o + 2] = b;
    this.col[o] = r; this.col[o + 1] = g; this.col[o + 2] = b;
    this.life[i] = life;
    this.maxLife[i] = life;
  }

  _launch() {
    const x = (Math.random() * 2 - 1) * 26;
    const z = (Math.random() * 2 - 1) * 14;
    const c = COLORS[Math.floor(Math.random() * COLORS.length)];
    this.rockets.push({
      x, y: 9 + Math.random() * 2, z,
      vy: 12.5 + Math.random() * 4.5,
      burstY: 23 + Math.random() * 7,
      c, trailT: 0,
    });
  }

  _burst(rk) {
    const n = 28 + Math.floor(Math.random() * 10);
    const [cr, cg, cb] = rk.c;
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1;
      const th = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const dx = s * Math.cos(th), dy = u, dz = s * Math.sin(th);
      const sp = 3.4 + Math.random() * 2.8;
      const v = 0.8 + Math.random() * 0.2;
      this._spawn(rk.x, rk.y, rk.z, dx * sp, dy * sp + 0.6, dz * sp,
        cr * v, cg * v, cb * v, 0.75 + Math.random() * 0.55);
    }
    this.flashT = FLASH_LEN;
    this._pop();
  }

  update(dt, hours) {
    const inWindow = hours >= H_START && hours < H_END;
    if (inWindow) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this._launch();
        this.timer = 3.4 + Math.random() * 4.4;
      }
    } else {
      this.timer = 1.4 + Math.random() * 1.8;
    }

    // rockets rise with a short trail, then burst into a spray of dots
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const rk = this.rockets[i];
      rk.y += rk.vy * dt;
      rk.trailT -= dt;
      if (rk.trailT <= 0) {
        rk.trailT = 0.045;
        this._spawn(
          rk.x + (Math.random() - 0.5) * 0.22, rk.y, rk.z + (Math.random() - 0.5) * 0.22,
          (Math.random() - 0.5) * 0.5, -1.2, (Math.random() - 0.5) * 0.5,
          rk.c[0], rk.c[1], rk.c[2], 0.28
        );
      }
      if (rk.y >= rk.burstY) {
        this._burst(rk);
        this.rockets.splice(i, 1);
      }
    }

    // advance dots: gravity, drag and per-vertex fade
    const pos = this.pos, col = this.col, base = this.base, vel = this.vel;
    const life = this.life, maxLife = this.maxLife;
    const drag = 1 - 0.9 * dt;
    for (let i = 0; i < MAX_PTS; i++) {
      const l = life[i];
      if (l <= 0) continue;
      const nl = l - dt;
      const o = i * 3;
      if (nl <= 0) {
        life[i] = 0;
        pos[o + 1] = -999;
        col[o] = col[o + 1] = col[o + 2] = 0;
        continue;
      }
      life[i] = nl;
      vel[o] *= drag;
      vel[o + 1] = vel[o + 1] * (1 - 0.35 * dt) - 3.2 * dt;
      vel[o + 2] *= drag;
      pos[o] += vel[o] * dt;
      pos[o + 1] += vel[o + 1] * dt;
      pos[o + 2] += vel[o + 2] * dt;
      const k = nl / maxLife[i];
      col[o] = base[o] * k;
      col[o + 1] = base[o + 1] * k;
      col[o + 2] = base[o + 2] * k;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;

    // short brightening of the sky/fog on each burst
    if (this.flashT > 0) this.flashT = Math.max(0, this.flashT - dt);
    const fv = this.flashT > 0 ? (this.flashT / FLASH_LEN) * 0.8 : 0;
    if (this.dayNight && this.dayNight.setFireworkFlash) this.dayNight.setFireworkFlash(fv);
  }
}
