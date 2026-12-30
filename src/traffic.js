import * as THREE from '../vendor/three.module.min.js';
import { makeBlobShadow } from './fx.js';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const paint = (c) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.4, roughness: 0.36, envMapIntensity: 0.85 });
const carGlass = () => new THREE.MeshStandardMaterial({
  color: '#15222a', metalness: 0.15, roughness: 0.08, envMapIntensity: 1.0,
  transparent: true, opacity: 0.8,
});

function mesh(geo, mat, x, y, z, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const boxM = (w, h, d, mat, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);

// ---------- original low-poly traffic models (local forward = +Z) ----------
function buildAuto(bodyHex, roofHex) {
  const g = new THREE.Group();
  const body = paint(bodyHex), roofM = paint(roofHex), dark = lam('#262628');
  const glass = carGlass();
  const pale = new THREE.MeshBasicMaterial({ color: '#ffe9a8' });
  const red = new THREE.MeshBasicMaterial({ color: '#b93a2c' });

  boxM(1.24, 0.5, 2.4, body, 0, 0.6, 0, g);        // floor body
  boxM(1.24, 0.98, 1.7, body, 0, 1.08, -0.3, g);   // rear cabin
  boxM(1.3, 0.08, 1.86, roofM, 0, 1.63, -0.3, g);  // roof
  boxM(0.92, 0.58, 0.66, body, 0, 0.92, 0.92, g);  // nose
  const ws = boxM(1.04, 0.56, 0.04, glass, 0, 1.16, 0.58, g); ws.rotation.x = -0.3;
  boxM(1.22, 0.55, 0.06, dark, 0, 0.9, -1.18, g);  // rear panel
  boxM(0.2, 0.12, 0.05, pale, 0, 0.84, 1.25, g);
  boxM(0.16, 0.1, 0.05, red, -0.42, 0.95, -1.2, g);
  boxM(0.16, 0.1, 0.05, red, 0.42, 0.95, -1.2, g);

  const wg = new THREE.CylinderGeometry(0.29, 0.29, 0.16, 14); wg.rotateZ(Math.PI / 2);
  const wm = lam('#1e1e20');
  const hub = new THREE.CylinderGeometry(0.17, 0.17, 0.172, 10); hub.rotateZ(Math.PI / 2);
  const wheels = [
    mesh(wg, wm, 0, 0.29, 1.02, g),
    mesh(wg, wm, -0.57, 0.29, -0.82, g),
    mesh(wg, wm, 0.57, 0.29, -0.82, g),
  ];
  for (const w of wheels) w.add(new THREE.Mesh(hub, lam('#c4c7ca')));
  return { group: g, wheels, halfLen: 1.25, halfWidth: 0.66, wheelR: 0.29 };
}

function buildTrafficHatch(bodyHex, roofHex) {
  const g = new THREE.Group();
  const body = paint(bodyHex), dark = paint(roofHex), trim = lam('#2c2c30');
  const glass = carGlass();
  const pale = new THREE.MeshBasicMaterial({ color: '#ffe9a8' });
  const red = new THREE.MeshBasicMaterial({ color: '#b93a2c' });

  boxM(1.44, 0.56, 3.55, body, 0, 0.64, 0, g);
  boxM(1.36, 0.62, 2.05, body, 0, 1.22, -0.32, g);
  boxM(1.34, 0.06, 2.12, dark, 0, 1.56, -0.32, g);
  const ws = boxM(1.28, 0.52, 0.04, glass, 0, 1.24, 0.73, g); ws.rotation.x = -0.42;
  const rh = boxM(1.28, 0.48, 0.04, glass, 0, 1.24, -1.37, g); rh.rotation.x = 0.42;
  boxM(0.04, 0.34, 1.5, glass, 0.685, 1.29, -0.32, g);
  boxM(0.04, 0.34, 1.5, glass, -0.685, 1.29, -0.32, g);
  boxM(1.5, 0.2, 0.16, trim, 0, 0.46, 1.79, g);
  boxM(1.5, 0.2, 0.16, trim, 0, 0.46, -1.79, g);
  boxM(0.28, 0.13, 0.05, pale, 0.48, 0.8, 1.775, g);
  boxM(0.28, 0.13, 0.05, pale, -0.48, 0.8, 1.775, g);
  boxM(0.24, 0.15, 0.05, red, 0.5, 0.82, -1.775, g);
  boxM(0.24, 0.15, 0.05, red, -0.5, 0.82, -1.775, g);

  const wg = new THREE.CylinderGeometry(0.31, 0.31, 0.2, 14); wg.rotateZ(Math.PI / 2);
  const wm = lam('#1e1e20');
  const hub = new THREE.CylinderGeometry(0.19, 0.19, 0.215, 12); hub.rotateZ(Math.PI / 2);
  const wheels = [
    mesh(wg, wm, -0.7, 0.31, 1.1, g), mesh(wg, wm, 0.7, 0.31, 1.1, g),
    mesh(wg, wm, -0.7, 0.31, -1.15, g), mesh(wg, wm, 0.7, 0.31, -1.15, g),
  ];
  for (const w of wheels) w.add(new THREE.Mesh(hub, lam('#c4c7ca')));
  return { group: g, wheels, halfLen: 1.8, halfWidth: 0.8, wheelR: 0.31 };
}

function buildBus(creamHex, bandHex) {
  const g = new THREE.Group();
  const cream = paint(creamHex), band = paint(bandHex), trim = lam('#2b2b2e');
  const glass = carGlass();
  const pale = new THREE.MeshBasicMaterial({ color: '#ffe9a8' });
  const red = new THREE.MeshBasicMaterial({ color: '#b93a2c' });

  boxM(2.0, 1.1, 5.6, cream, 0, 1.0, 0, g);              // lower body
  boxM(2.0, 0.95, 5.6, cream, 0, 2.0, 0, g);             // upper body
  boxM(2.02, 0.32, 5.62, band, 0, 1.56, 0, g);           // band
  boxM(2.04, 0.1, 5.64, lam('#d8d0b8'), 0, 2.52, 0, g);  // roof
  boxM(0.04, 0.6, 4.8, glass, 1.005, 2.02, -0.1, g);     // side windows
  boxM(0.04, 0.6, 4.8, glass, -1.005, 2.02, -0.1, g);
  boxM(1.8, 0.72, 0.05, glass, 0, 2.0, 2.815, g);        // windshield
  boxM(1.8, 0.6, 0.05, glass, 0, 2.04, -2.815, g);       // rear window
  boxM(2.02, 0.2, 0.18, trim, 0, 0.55, 2.82, g);         // bumpers
  boxM(2.02, 0.2, 0.18, trim, 0, 0.55, -2.82, g);
  boxM(0.26, 0.14, 0.05, pale, 0.7, 0.92, 2.81, g);
  boxM(0.26, 0.14, 0.05, pale, -0.7, 0.92, 2.81, g);
  boxM(0.22, 0.16, 0.05, red, 0.74, 0.95, -2.81, g);
  boxM(0.22, 0.16, 0.05, red, -0.74, 0.95, -2.81, g);
  boxM(1.0, 0.26, 0.06, lam('#262628'), 0, 2.36, 2.83, g); // destination board (blank)

  const wg = new THREE.CylinderGeometry(0.42, 0.42, 0.26, 16); wg.rotateZ(Math.PI / 2);
  const wm = lam('#1e1e20');
  const hub = new THREE.CylinderGeometry(0.25, 0.25, 0.272, 12); hub.rotateZ(Math.PI / 2);
  const wheels = [
    mesh(wg, wm, -0.88, 0.42, 1.85, g), mesh(wg, wm, 0.88, 0.42, 1.85, g),
    mesh(wg, wm, -0.88, 0.42, -1.85, g), mesh(wg, wm, 0.88, 0.42, -1.85, g),
  ];
  for (const w of wheels) w.add(new THREE.Mesh(hub, lam('#c4c7ca')));
  return { group: g, wheels, halfLen: 2.8, halfWidth: 1.0, wheelR: 0.42 };
}

// ---------- main-road loop (left-hand lanes + U-turns at both ends) ----------
const STEP = 0.5;
const LAT_ACC = 2.2;      // curve speed cap: v = sqrt(LAT_ACC * radius)
const PLAN_BRAKE = 2.2;   // look-ahead braking used for the speed profile
const GREEN_TIME = 11;
const RED_TIME = 6;
const STOP_E = 5.85;      // eastbound stop line x (before zebra)
const STOP_W = 9.85;      // westbound stop line x (after zebra)
const LANE_E = -2.0;      // eastbound lane centre z (north half, left lanes)
const LANE_W = 1.3;       // westbound lane centre z (south half)

function buildLoop() {
  const raw = [];
  const line = (x0, z0, x1, z1) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.2));
    for (let i = 0; i < n; i++) { const t = i / n; raw.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]); }
  };
  const arc = (cx, cz, r, a0, a1) => {
    const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * r / 0.2));
    for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n; raw.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); }
  };
  const r = (LANE_W - LANE_E) / 2;
  const cz = (LANE_W + LANE_E) / 2;
  line(-30.4, LANE_E, 30.4, LANE_E);
  arc(30.4, cz, r, -Math.PI / 2, Math.PI / 2);
  line(30.4, LANE_W, -30.4, LANE_W);
  arc(-30.4, cz, r, Math.PI / 2, Math.PI * 1.5);

  // resample the closed polyline at a constant STEP
  const nRaw = raw.length;
  const cum = [0];
  for (let i = 0; i < nRaw; i++) {
    const a = raw[i], b = raw[(i + 1) % nRaw];
    cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const L = cum[nRaw];
  const N = Math.round(L / STEP);
  const step = L / N;
  const pts = [];
  let j = 0;
  for (let i = 0; i < N; i++) {
    const s = i * step;
    while (j < nRaw - 1 && cum[j + 1] < s) j++;
    const a = raw[j], b = raw[(j + 1) % nRaw];
    const t = (s - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }

  const samples = [];
  for (let i = 0; i < N; i++) {
    const a = pts[(i - 1 + N) % N], b = pts[(i + 1) % N];
    let tx = b[0] - a[0], tz = b[1] - a[1];
    const m = Math.hypot(tx, tz) || 1;
    samples.push({ x: pts[i][0], z: pts[i][1], tx: tx / m, tz: tz / m, vmax: 99 });
  }

  // curvature cap per sample (angle change over 3 samples, ~1.5 m)
  for (let i = 0; i < N; i++) {
    const a = samples[i], b = samples[(i + 3) % N];
    const cross = Math.abs(a.tx * b.tz - a.tz * b.tx);
    const dot = a.tx * b.tx + a.tz * b.tz;
    const kappa = Math.atan2(cross, dot) / (3 * step);
    a.vmax = kappa < 1e-5 ? 99 : Math.sqrt(LAT_ACC / kappa);
  }

  // backward speed profile so vehicles slow down before the U-turns
  for (let pass = 0; pass < 3; pass++) {
    for (let i = N - 1; i >= 0; i--) {
      const nx = samples[(i + 1) % N];
      const lim = Math.sqrt(nx.vmax * nx.vmax + 2 * PLAN_BRAKE * step);
      if (lim < samples[i].vmax) samples[i].vmax = lim;
    }
  }

  return { samples, N, step, L };
}

const FLEET = [
  { make: () => buildAuto('#1f7a4a', '#e8b923'), s: 4, maxSpeed: 8.0 },
  { make: () => buildTrafficHatch('#4a7a8c', '#365f70'), s: 20, maxSpeed: 9.5 },
  { make: () => buildBus('#e8e0c8', '#8a2f2f'), s: 44, maxSpeed: 6.5 },
  { make: () => buildAuto('#2a2a2c', '#e8b923'), s: 62, maxSpeed: 8.0 },
];

export class Traffic {
  constructor(scene, world) {
    const loop = buildLoop();
    this.samples = loop.samples;
    this.N = loop.N;
    this.step = loop.step;
    this.L = loop.L;

    this.green = true;
    this.t = 0;
    this.lampSets = [];

    // traffic signal posts near the zebra crossing (lamp face points at oncoming drivers)
    this.lampSets.push(this._signal(scene, world, 5.5, -4.35, -Math.PI / 2)); // for eastbound
    this.lampSets.push(this._signal(scene, world, 10.2, 4.35, Math.PI / 2)); // for westbound
    this._setLamps();

    // stop lines
    const paint = lam('#d2cdbf');
    const line = (x, z, w, d) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), paint);
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0.032, z); scene.add(m);
    };
    line(STOP_E, -2.0, 0.35, 3.4);
    line(STOP_W, 1.3, 0.35, 2.8);

    // traffic vehicles
    this.list = [];
    for (const f of FLEET) {
      const b = f.make();
      scene.add(b.group);
      const sh = makeBlobShadow(1, 0.5);
      sh.position.set(0, 0.032, 0);
      sh.scale.set(b.halfWidth + 0.5, b.halfLen + 0.35, 1);
      b.group.add(sh);
      const c = {
        model: b.group, wheels: b.wheels,
        halfLen: b.halfLen, halfWidth: b.halfWidth, wheelR: b.wheelR,
        maxSpeed: f.maxSpeed, v: 4, s: f.s, spin: 0, x: 0, z: 0,
        yieldT: 0,
      };
      const sm = this.samples[Math.floor(f.s / this.step) % this.N];
      c.x = sm.x; c.z = sm.z;
      b.group.position.set(sm.x, 0, sm.z);
      b.group.rotation.y = Math.atan2(sm.tx, sm.tz);
      this.list.push(c);
    }
  }

  _signal(scene, world, x, z, rotY) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.9, 8), lam('#6d6e70'));
    pole.position.set(x, 1.95, z); scene.add(pole);

    const head = new THREE.Group();
    head.position.set(x, 3.55, z);
    head.rotation.y = rotY;
    head.add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.98, 0.24), lam('#262628')));

    const mats = {};
    const off = { red: '#3a1714', amber: '#3b2c12', green: '#14301c' };
    ['red', 'amber', 'green'].forEach((name, i) => {
      mats[name] = new THREE.MeshBasicMaterial({ color: off[name] });
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.05), mats[name]);
      lamp.position.set(0, 0.3 - i * 0.3, 0.13);
      head.add(lamp);
    });
    scene.add(head);

    world.colliders.push({ x0: x - 0.13, y0: 0, x1: x + 0.13, y1: 3.9, z0: z - 0.13, z1: z + 0.13 });
    return mats;
  }

  _setLamps() {
    for (const m of this.lampSets) {
      m.red.color.set(this.green ? '#3a1714' : '#ff4335');
      m.green.color.set(this.green ? '#39dc6b' : '#14301c');
    }
  }

  // Horn sounded at (x, z) facing (fx, fz): AI vehicles directly ahead in the
  // same lane/direction brake and hold briefly, like seeing an obstacle
  honk(x, z, fx, fz) {
    for (const c of this.list) {
      const dx = c.x - x, dz = c.z - z;
      const fwd = dx * fx + dz * fz;
      if (fwd < 0.4 || fwd > 14) continue;
      const lat = Math.abs(dx * fz - dz * fx);
      if (lat > 1.9) continue;
      const rot = c.model.rotation.y;
      if (Math.sin(rot) * fx + Math.cos(rot) * fz < 0.5) continue; // only same-direction lane mates
      c.yieldT = 1.3;
    }
  }

  update(dt, player, inCar, car, peds) {
    // signal cycle: green / red
    this.t += dt;
    if (this.green) {
      if (this.t >= GREEN_TIME) { this.green = false; this.t = 0; this._setLamps(); }
    } else if (this.t >= RED_TIME) {
      this.green = true; this.t = 0; this._setLamps();
    }

    // soft obstacles: pedestrians, Arjun on foot, Arjun's car
    const soft = [];
    const plist = peds.list;
    for (let i = 0; i < plist.length; i++) soft.push({ x: plist[i].x, z: plist[i].z, r: 0.42 });
    if (!inCar) soft.push({ x: player.x, z: player.z, r: 0.5 });
    for (let k = -1; k <= 1; k += 2) {
      const c = car.toWorld(0, k * 0.95);
      soft.push({ x: c.x, z: c.z, r: 0.75 });
    }

    const cars = this.list;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      const s0 = ((c.s % this.L) + this.L) % this.L;
      const sm = this.samples[Math.floor(s0 / this.step) % this.N];
      const fx = sm.tx, fz = sm.tz;

      let target = Math.min(c.maxSpeed, sm.vmax);
      if (c.yieldT > 0) {
        c.yieldT -= dt;
        target = 0; // horn: brake and hold briefly
      }

      // brake for pedestrians / player / player's car ahead in this lane
      for (let j = 0; j < soft.length; j++) {
        const b = soft[j];
        const dx = b.x - sm.x, dz = b.z - sm.z;
        const fwd = dx * fx + dz * fz;
        if (fwd <= 0 || fwd > 20) continue;
        const lat = Math.abs(dx * fz - dz * fx);
        if (lat >= c.halfWidth + b.r + 0.1) continue;
        const gap = fwd - c.halfLen - b.r;
        target = Math.min(target, Math.sqrt(2 * 3.0 * Math.max(0, gap - 0.35)));
      }

      // keep safe spacing behind other traffic
      for (let j = 0; j < cars.length; j++) {
        if (j === i) continue;
        const o = cars[j];
        const dx = o.x - sm.x, dz = o.z - sm.z;
        const fwd = dx * fx + dz * fz;
        if (fwd <= 0 || fwd > 30) continue;
        const lat = Math.abs(dx * fz - dz * fx);
        if (lat >= c.halfWidth + o.halfWidth + 0.2) continue;
        const gap = fwd - c.halfLen - o.halfLen - 0.8;
        target = Math.min(target, Math.sqrt(2 * 2.6 * Math.max(0, gap)));
      }

      // obey the red light: stop before the stop line
      if (!this.green) {
        let d = null;
        if (fx > 0.7) d = STOP_E - sm.x;        // eastbound
        else if (fx < -0.7) d = sm.x - STOP_W;  // westbound
        if (d !== null) {
          const gap = d - c.halfLen;
          if (gap > 0.1) target = Math.min(target, Math.sqrt(2 * 3.2 * Math.max(0, gap - 0.3)));
        }
      }

      if (target < c.v) c.v = Math.max(target, c.v - 9 * dt);
      else c.v = Math.min(target, c.v + 2.4 * dt);
      c.s += c.v * dt;
      if (c.s >= this.L) c.s -= this.L;

      // pose along the loop
      const u = c.s / this.step;
      const i0 = Math.floor(u) % this.N;
      const f = u - Math.floor(u);
      const a = this.samples[i0], b = this.samples[(i0 + 1) % this.N];
      const px = a.x + (b.x - a.x) * f;
      const pz = a.z + (b.z - a.z) * f;
      let tx = a.tx + (b.tx - a.tx) * f, tz = a.tz + (b.tz - a.tz) * f;
      const m = Math.hypot(tx, tz) || 1;
      c.x = px; c.z = pz;
      c.model.position.set(px, 0, pz);
      c.model.rotation.y = Math.atan2(tx / m, tz / m);
      c.spin += (c.v * dt) / c.wheelR;
      for (let w = 0; w < c.wheels.length; w++) c.wheels[w].rotation.x = c.spin;
    }
  }
}
