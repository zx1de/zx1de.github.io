import * as THREE from '../vendor/three.module.min.js';
import { CAR_R, CAR_CIRCLES } from './vehicle.js';
import { makeBlobShadow } from './fx.js';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);

const PR = 0.26;   // walker body radius
const WALK = 1.3;  // m/s

// ---------- low-poly pedestrian model ----------
// Small original umbrella: thin pole + octagonal canopy in a muted colour.
const UMB_COLORS = ['#3f4a5a', '#5a4a3f', '#44554a', '#5b3a3f', '#4b4f63', '#665a45'];
function makeUmbrella(color) {
  const u = new THREE.Group();
  const dark = lam('#35322d');
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1.32, 5), dark);
  pole.position.y = 0.66; u.add(pole);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 5), dark);
  handle.position.y = 0.03; u.add(handle);
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(0.54, 0.24, 8, 1, true),
    new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })
  );
  canopy.position.y = 1.34; u.add(canopy);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 5), dark);
  tip.position.y = 1.51; u.add(tip);
  return u;
}

export function buildPerson(look) {
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';
  const mat = (c, rough = 0.86) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0 });
  const skin = mat(look.skin, 0.72), shirt = mat(look.shirt, 0.9), lower = mat(look.lower, 0.92), hairM = mat(look.hair, 0.92);
  const shoe = mat('#1f1f22', 0.55), sole = mat('#615e57', 0.8);
  const eyeW = mat('#e6dfd2', 0.45), iris = mat('#1a130d', 0.35);
  const capsule = (r, len, m, radial = 8) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 3, radial), m);
  const cyl = (rt, rb, h, m, seg = 9) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  const ball = (r, m, ws = 8, hs = 6) => new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m);
  const lathe = (pts, m, seg = 12) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), m);

  let legs = null;
  if (look.lowerType === 'pants') {
    const mk = (side) => {
      const p = new THREE.Group();
      p.position.set(side * 0.105, 0.88, 0);
      const thigh = capsule(0.08, 0.24, lower, 8); thigh.position.y = -0.17; p.add(thigh);
      const shin = capsule(0.064, 0.27, lower, 8); shin.position.y = -0.54; p.add(shin);
      const ankle = box(0.12, 0.09, 0.15, lower); ankle.position.set(0, -0.72, 0); p.add(ankle);
      const sh = box(0.13, 0.08, 0.25, shoe); sh.position.set(0, -0.84, 0.045); p.add(sh);
      const toe = ball(0.058, shoe, 7, 5); toe.scale.set(1.05, 0.6, 1.05); toe.position.set(0, -0.85, 0.155); p.add(toe);
      const so = box(0.135, 0.022, 0.275, sole); so.position.set(0, -0.881, 0.05); p.add(so);
      g.add(p); return p;
    };
    legs = [mk(-1), mk(1)];
    const hips = lathe([[0, 0.83], [0.15, 0.835], [0.176, 0.9], [0.172, 0.98], [0, 0.985]], lower, 12);
    hips.scale.z = 0.64; g.add(hips);
    const pts = look.longKurta
      ? [[0, 0.79], [0.185, 0.795], [0.195, 0.98], [0.21, 1.2], [0.228, 1.35], [0.218, 1.42], [0.14, 1.475], [0, 1.49]]
      : [[0, 0.985], [0.17, 0.99], [0.188, 1.09], [0.205, 1.22], [0.228, 1.35], [0.218, 1.42], [0.14, 1.475], [0, 1.49]];
    const torso = lathe(pts, shirt, 14); torso.scale.z = 0.64; g.add(torso);
  } else {
    // saree / long kameez: smooth tapered lower block
    const skirt = lathe([[0, 0.04], [0.24, 0.06], [0.265, 0.55], [0.2, 1.02], [0.185, 1.12], [0, 1.12]], lower, 14);
    skirt.scale.z = 0.64; g.add(skirt);
    [-1, 1].forEach((s) => {
      const f = box(0.135, 0.075, 0.22, shoe); f.position.set(s * 0.095, 0.04, 0.09); g.add(f);
      const so = box(0.14, 0.02, 0.235, sole); so.position.set(s * 0.095, 0.0, 0.09); g.add(so);
    });
    const torso = lathe([[0, 1.04], [0.175, 1.045], [0.195, 1.16], [0.21, 1.3], [0.215, 1.4], [0.14, 1.47], [0, 1.49]], shirt, 14);
    torso.scale.z = 0.64; g.add(torso);
  }

  const mkArm = (side) => {
    const p = new THREE.Group();
    p.position.set(side * 0.26, 1.42, 0);
    const sleeve = capsule(0.062, 0.11, shirt, 8); sleeve.position.y = -0.12; p.add(sleeve);
    const cuff = cyl(0.068, 0.065, 0.05, shirt, 8); cuff.position.y = -0.24; p.add(cuff);
    const fore = capsule(0.048, 0.19, skin, 8); fore.position.y = -0.39; p.add(fore);
    const hand = ball(0.054, skin, 8, 6); hand.scale.set(0.92, 1.12, 0.72); hand.position.y = -0.565; p.add(hand);
    const thumb = capsule(0.017, 0.04, skin, 6); thumb.position.set(-side * 0.037, -0.55, 0.03); thumb.rotation.z = side * 0.7; p.add(thumb);
    p.rotation.z = side * 0.055;
    g.add(p); return p;
  };
  const arms = [mkArm(-1), mkArm(1)];

  const neck = cyl(0.053, 0.06, 0.11, skin, 9); neck.position.y = 1.505; g.add(neck);
  const collar = cyl(0.088, 0.1, 0.055, shirt, 10); collar.scale.z = 0.84; collar.position.y = 1.48; g.add(collar);

  const head = new THREE.Group();
  head.position.y = 1.63;
  const skull = ball(0.13, skin, 12, 9); skull.scale.set(0.9, 1.06, 0.96); head.add(skull);
  const jaw = ball(0.096, skin, 10, 7); jaw.scale.set(0.94, 0.76, 0.93); jaw.position.set(0, -0.055, 0.012); head.add(jaw);
  const chin = ball(0.046, skin, 7, 5); chin.scale.set(1.1, 0.8, 0.9); chin.position.set(0, -0.11, 0.05); head.add(chin);
  const hairMesh = ball(0.134, hairM, 12, 8); hairMesh.scale.set(0.96, 0.8, 1.0); hairMesh.position.set(0, 0.075, -0.012); head.add(hairMesh);
  if (!look.bun) {
    const top = ball(0.06, hairM, 8, 6); top.scale.set(1.35, 0.55, 0.85); top.position.set(0.01, 0.13, 0.03); head.add(top);
  }
  if (look.bun) {
    const bun = ball(0.072, hairM, 8, 6); bun.position.set(0, 0.0, -0.148); head.add(bun);
  }
  if (look.moustache) {
    const mo = box(0.088, 0.024, 0.03, hairM); mo.position.set(0, -0.045, 0.116); mo.rotation.x = 0.12; head.add(mo);
  }
  [-1, 1].forEach((s) => {
    const ear = ball(0.03, skin, 6, 5); ear.scale.set(0.55, 1, 0.8); ear.position.set(s * 0.122, 0, -0.005); head.add(ear);
    const white = ball(0.023, eyeW, 6, 5); white.scale.set(1.1, 0.6, 0.5); white.position.set(s * 0.048, 0.022, 0.107); head.add(white);
    const ir = ball(0.011, iris, 5, 4); ir.position.set(s * 0.048, 0.022, 0.121); head.add(ir);
    const brow = box(0.056, 0.013, 0.02, hairM); brow.position.set(s * 0.048, 0.064, 0.112); brow.rotation.z = -s * 0.12; head.add(brow);
  });
  const noseBridge = box(0.027, 0.05, 0.036, skin); noseBridge.position.set(0, 0.01, 0.121); head.add(noseBridge);
  const noseTip = ball(0.024, skin, 7, 5); noseTip.scale.set(1, 0.8, 1); noseTip.position.set(0, -0.015, 0.13); head.add(noseTip);
  g.add(head);

  if (look.dupatta) {
    const d = capsule(0.06, 0.45, mat(look.dupatta, 0.9), 6); d.scale.set(0.9, 1, 0.4);
    d.position.set(-0.12, 1.2, 0.125); d.rotation.z = 0.22; g.add(d);
  }

  // soft contact shadow under the feet
  const shadow = makeBlobShadow(0.44, 0.5);
  shadow.position.set(0, 0.03, 0);
  g.add(shadow);

  g.scale.setScalar(look.scale || 1);
  return { group: g, legs, arms, head, shadow };
}

// ---------- fixed routes on Peepal Gali footpaths ----------
// Geometry: south footpath z 4..6.5 (gap at lane mouth x 1..5.5), north footpath z -6.5..-4,
// zebra crossing x 6.43..9.25 across the main road.
const PEOPLE = [
  { skin: '#9a6a4a', shirt: '#e2d6b8', lower: '#d8d2c4', hair: '#1b1511', lowerType: 'pants', longKurta: true, moustache: true, scale: 1.0, speed: 0.9, pause: 0.45,
    route: [[-8, 5.45], [-13.5, 5.45], [-17.2, 5.45], [-22.4, 5.45]], idx: 1, dir: 1, side: -1 },
  { skin: '#a97752', shirt: '#2f7a6d', lower: '#4a4a52', hair: '#1f1a15', lowerType: 'pants', scale: 0.98, speed: 1.05, pause: 0.2,
    route: [[31, 5.45], [24, 5.45], [18.2, 5.45], [13.8, 5.45], [9.5, 5.45], [5.9, 5.45]], idx: 1, dir: 1, side: 1 },
  { skin: '#8a5c40', shirt: '#c96a3a', lower: '#3d3e46', hair: '#191410', lowerType: 'pants', moustache: true, scale: 1.01, speed: 1.0, pause: 0.3,
    route: [[-8.5, -5.5], [0.7, -5.5], [5.5, -5.5], [11, -5.5], [15.5, -5.5], [18.3, -5.5], [24.5, -5.5], [31, -5.5]], idx: 1, dir: 1, side: -1 },
  { skin: '#b07c58', shirt: '#4b5c8a', lower: '#8a7a5a', hair: '#2a2622', lowerType: 'pants', scale: 1.0, speed: 1.08, pause: 0.15,
    // crosses the main road at the zebra, then walks the south-east footpath
    route: [[7.2, -5.6], [7.2, -4.2], [7.2, 0], [7.2, 3.6], [7.2, 5.45], [10.5, 5.45], [14.2, 5.45], [19.5, 5.45], [25, 5.45], [31, 5.45]], idx: 1, dir: 1, side: 1 },
  { skin: '#9d6d4d', shirt: '#7a2b55', lower: '#a83a72', hair: '#1a1310', lowerType: 'long', bun: true, dupatta: '#d9a53a', scale: 0.95, speed: 0.93, pause: 0.3,
    route: [[8.5, 5.4], [8.5, 0], [8.5, -5.4], [4.8, -5.4]], idx: 1, dir: 1, side: -1 },
  { skin: '#a06e4c', shirt: '#d9a53a', lower: '#b9822a', hair: '#231b16', lowerType: 'long', bun: true, scale: 0.95, speed: 0.9, pause: 0.35,
    route: [[-11.6, -5.5], [-14.5, -5.5], [-17.9, -5.5], [-24, -5.5], [-31, -5.5]], idx: 1, dir: 1, side: 1 },
  // extra walkers in the expanded west / east blocks (inner footpath lanes)
  { skin: '#a3724f', shirt: '#7a3f5c', lower: '#4a5a6a', hair: '#1a1410', lowerType: 'long', bun: true, dupatta: '#5f8a6e', scale: 0.94, speed: 0.88, pause: 0.4,
    route: [[-32.5, 6.0], [-28, 6.0], [-24, 6.0]], idx: 1, dir: 1, side: 1 },
  { skin: '#966848', shirt: '#c9b38a', lower: '#5a5140', hair: '#1e1813', lowerType: 'pants', longKurta: true, moustache: true, scale: 1.0, speed: 0.86, pause: 0.4,
    route: [[-9.8, -6.0], [-5.5, -6.0], [-2.2, -6.0]], idx: 1, dir: 1, side: -1 },
  { skin: '#a87a55', shirt: '#3c5a78', lower: '#3a3c44', hair: '#211a14', lowerType: 'pants', scale: 1.02, speed: 1.1, pause: 0.18,
    route: [[25, -6.0], [29, -6.0], [32, -6.0]], idx: 1, dir: 1, side: 1 },
  { skin: '#b27f5a', shirt: '#b0586a', lower: '#8a3f52', hair: '#1c1511', lowerType: 'long', bun: true, dupatta: '#e0c070', scale: 0.95, speed: 0.94, pause: 0.35,
    route: [[22, 6.0], [26.5, 6.0], [31, 6.0]], idx: 1, dir: 1, side: -1 },
];

// Is a walker circle (PR) at (x, z) blocked by world boxes, the car, or another walker?
function blockedAt(x, z, gy, world, car, peds, self) {
  if (Math.abs(x) > 33.2 || Math.abs(z) > 21.4) return true;

  const cols = world.colliders;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (c.y1 < gy + 0.25 || c.y0 > gy + 1.6) continue;
    const nx = Math.max(c.x0, Math.min(x, c.x1));
    const nz = Math.max(c.z0, Math.min(z, c.z1));
    const dx = x - nx, dz = z - nz;
    if (dx * dx + dz * dz < PR * PR) return true;
  }

  for (let i = 0; i < CAR_CIRCLES.length; i++) {
    const c = car.toWorld(0, CAR_CIRCLES[i]);
    const dx = x - c.x, dz = z - c.z;
    const m = CAR_R + PR;
    if (dx * dx + dz * dz < m * m) return true;
  }

  for (let i = 0; i < peds.length; i++) {
    if (i === self) continue;
    const p = peds[i];
    const dx = x - p.x, dz = z - p.z;
    if (dx * dx + dz * dz < 0.56 * 0.56) return true;
  }
  return false;
}

class Ped {
  constructor(scene, cfg, world) {
    const built = buildPerson(cfg);
    this.model = built.group;
    this.legs = built.legs;
    this.arms = built.arms;
    scene.add(this.model);

    this.route = cfg.route;
    this.idx = cfg.idx;
    this.dir = cfg.dir;
    this.side = cfg.side;

    this.x = cfg.route[0][0]; this.z = cfg.route[0][1];
    this.y = world.groundHeight(this.x, this.z);
    this.rotY = 0;
    this.dirX = 0; this.dirZ = 1;
    this.speed = 0;
    this.phase = 0;
    this.look = 0;       // look-at-player timer
    this.cool = 0;       // reaction cooldown
    this.stunT = 0;      // hit reaction (punched / bumped)
    this.startleT = 0;   // horn reaction (hurry aside)
    this.sx = 0; this.sz = 0;
    this.runNear = false;
    this.time = 0;
    this.umbrella = null; // rain prop, created by Pedestrians
    this.walkSpeed = cfg.speed || 1;
    this.pauseChance = cfg.pause ?? 0.25;
    this.pauseT = 0;
    this.model.position.set(this.x, this.y, this.z);
  }
}

export class Pedestrians {
  constructor(scene, world) {
    this.list = PEOPLE.map((cfg, i) => {
      const p = new Ped(scene, cfg, world);
      // umbrellas pop up only while rain intensity is high (purely visual)
      p.umbrella = makeUmbrella(UMB_COLORS[i % UMB_COLORS.length]);
      p.umbrella.position.set(0.24, 0.84, 0.05);
      p.umbrella.rotation.z = -0.14;
      p.umbrella.visible = false;
      p.model.add(p.umbrella);
      p.phase = i * 1.7;
      p.rotY = Math.atan2(cfg.route[cfg.idx][0] - p.x, cfg.route[cfg.idx][1] - p.z);
      return p;
    });
  }

  // flags: { inCar, running, jumped, rain }
  update(dt, player, flags, world, car) {
    const peds = this.list;
    const umbOn = (flags.rain || 0) > 0.45;
    for (let i = 0; i < peds.length; i++) {
      const p = peds[i];
      if (p.umbrella && p.umbrella.visible !== umbOn) p.umbrella.visible = umbOn;
      this._step(peds[i], i, dt, player, flags, world, car, peds);
    }
  }

  _step(p, i, dt, player, flags, world, car, peds) {
    p.time += dt;
    if (p.cool > 0) p.cool -= dt;
    if (p.look > 0) p.look -= dt;
    if (p.startleT > 0) p.startleT -= dt;
    if (p.pauseT > 0) p.pauseT -= dt;

    const dpx = player.x - p.x, dpz = player.z - p.z;
    const pd = Math.hypot(dpx, dpz);

    // hit reaction: stagger, stop, lean back and look at the attacker
    if (p.stunT > 0) {
      p.stunT -= dt;
      p.speed += (0 - p.speed) * Math.min(1, 10 * dt);
      if (pd > 0.05) {
        const tgt = Math.atan2(dpx, dpz);
        const df = Math.atan2(Math.sin(tgt - p.rotY), Math.cos(tgt - p.rotY));
        p.rotY += df * Math.min(1, 10 * dt);
      }
      p.y += (world.groundHeight(p.x, p.z) - p.y) * Math.min(1, 12 * dt);
      p.model.position.set(p.x, p.y, p.z);
      p.model.rotation.y = p.rotY;
      p.model.rotation.x = -0.3 * Math.min(1, p.stunT / 0.35);
      p.model.rotation.z = 0;
      p.arms[0].rotation.x = 0.5; p.arms[1].rotation.x = 0.6;
      p.arms[0].rotation.z = -0.35; p.arms[1].rotation.z = 0.35;
      if (p.legs) { p.legs[0].rotation.x = -0.12; p.legs[1].rotation.x = 0.16; }
      return;
    }

    // --- basic reactions, only while Arjun is on foot ---
    if (!flags.inCar) {
      if (flags.jumped && pd < 6) { p.look = 1.4; p.cool = 2.2; }
      if (flags.running && pd < 4.2) {
        if (!p.runNear && p.look <= 0 && p.cool <= 0) { p.look = 1.1; p.cool = 2.4; }
        p.runNear = true;
      } else if (!flags.running || pd > 5.2) {
        p.runNear = false;
      }
    } else {
      p.runNear = false;
    }

    // --- current waypoint (ping-pong route) ---
    let wp = p.route[p.idx];
    let ddx = wp[0] - p.x, ddz = wp[1] - p.z;
    let td = Math.hypot(ddx, ddz);
    if (td < 0.3) {
      let ni = p.idx + p.dir;
      if (ni >= p.route.length) { p.dir = -1; ni = p.idx - 1; }
      else if (ni < 0) { p.dir = 1; ni = p.idx + 1; }
      if (ni >= 0 && ni < p.route.length && ni !== p.idx) p.idx = ni;
      wp = p.route[p.idx];
      ddx = wp[0] - p.x; ddz = wp[1] - p.z;
      td = Math.hypot(ddx, ddz);
      // pause at some waypoints to look around before carrying on
      if (p.pauseT <= 0 && p.startleT <= 0 && Math.random() < p.pauseChance) {
        p.pauseT = 1.2 + Math.random() * 2.4;
      }
    }
    const wantX = td > 1e-4 ? ddx / td : 0, wantZ = td > 1e-4 ? ddz / td : 0;

    // --- does Arjun block the path just ahead? ---
    const startled = p.startleT > 0;
    let blocked = false;
    if (!startled && !flags.inCar && pd < 1.55) {
      const ahead = dpx * wantX + dpz * wantZ;
      const lateral = Math.abs(dpx * wantZ - dpz * wantX);
      if (ahead > 0.15 && lateral < 0.85) blocked = true;
    }

    // --- steering with short probes: try straight, then sidestep angles ---
    let moving = false;
    let mx = 0, mz = 0;
    const steerX = startled ? p.sx : wantX;
    const steerZ = startled ? p.sz : wantZ;
    const paused = p.pauseT > 0 && !startled;
    if (!paused && (startled || (p.look <= 0 && !blocked))) {
      const base = Math.atan2(steerX, steerZ);
      const angles = [0, p.side * 0.42, -p.side * 0.42, p.side * 0.85, -p.side * 0.85, p.side * 1.25, -p.side * 1.25];
      for (let k = 0; k < angles.length; k++) {
        const a = base + angles[k];
        const cx = Math.sin(a), cz = Math.cos(a);
        if (!blockedAt(p.x + cx * 0.65, p.z + cz * 0.65, p.y, world, car, peds, i) &&
            !blockedAt(p.x + cx * 1.35, p.z + cz * 1.35, p.y, world, car, peds, i)) {
          mx = cx; mz = cz; moving = true;
          if (!startled && k > 0) p.side = angles[k] > 0 ? 1 : -1; // remember the side that worked
          break;
        }
      }
    }

    // --- move (short speed ramp, so stops look natural) ---
    const moveSpeed = startled ? 2.5 : WALK * p.walkSpeed;
    if (moving) { p.dirX = mx; p.dirZ = mz; }
    p.speed += ((moving ? moveSpeed : 0) - p.speed) * Math.min(1, (startled ? 11 : 8) * dt);
    if (p.speed > 0.02) {
      p.x = Math.max(-33.2, Math.min(33.2, p.x + p.dirX * p.speed * dt));
      p.z = Math.max(-21.4, Math.min(21.4, p.z + p.dirZ * p.speed * dt));
    }

    // --- facing: look at Arjun when reacting or blocked, else walk direction ---
    const looking = (p.look > 0 || blocked) && !flags.inCar && pd > 0.05;
    let fx, fz;
    if (looking) { fx = dpx / pd; fz = dpz / pd; }
    else if (moving || p.speed > 0.05) { fx = p.dirX; fz = p.dirZ; }
    else { fx = wantX; fz = wantZ; }
    if (fx !== 0 || fz !== 0) {
      const target = Math.atan2(fx, fz);
      const diff = Math.atan2(Math.sin(target - p.rotY), Math.cos(target - p.rotY));
      p.rotY += diff * Math.min(1, 9 * dt);
    }

    // --- ground follow + looping walk animation ---
    const gy = world.groundHeight(p.x, p.z);
    p.y += (gy - p.y) * Math.min(1, 12 * dt);

    p.phase += dt * (3.2 + p.speed * 3.4);
    const s = Math.sin(p.phase);
    if (p.legs) {
      const amp = Math.min(0.62, p.speed * 0.45);
      p.legs[0].rotation.x = s * amp;
      p.legs[1].rotation.x = -s * amp;
      p.arms[0].rotation.x = -s * amp * 0.8;
      p.arms[1].rotation.x = s * amp * 0.8;
    } else {
      const amp = Math.min(0.5, p.speed * 0.38);
      p.arms[0].rotation.x = -s * amp * 0.7;
      p.arms[1].rotation.x = s * amp * 0.7;
      p.model.rotation.z = s * amp * 0.06;
    }

    p.model.rotation.x = 0;
    p.model.position.set(p.x, p.y, p.z);
    p.model.rotation.y = p.rotY;
  }

  // Horn reaction: pedestrians within radius hurry aside for a moment
  startle(x, z, radius = 7) {
    for (const p of this.list) {
      if (p.stunT > 0) continue;
      const dx = p.x - x, dz = p.z - z;
      const d = Math.hypot(dx, dz);
      if (d > radius || d < 1e-3) continue;
      const nx = dx / d, nz = dz / d;
      const side = (p.phase % 2 < 1) ? 1 : -1;
      const tx = -nz * side, tz = nx * side;
      let vx = nx * 0.45 + tx * 0.89, vz = nz * 0.45 + tz * 0.89;
      const m = Math.hypot(vx, vz) || 1;
      p.sx = vx / m;
      p.sz = vz / m;
      p.startleT = 0.9;
      p.look = 0;
      p.runNear = false;
    }
  }

  nearest(x, z, maxDist) {
    let best = null, bd = maxDist;
    for (const p of this.list) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  // Arjun's punch: returns the pedestrians it connected with
  tryHit(player) {
    const victims = [];
    const fx = Math.sin(player.rotY), fz = Math.cos(player.rotY);
    for (const p of this.list) {
      const dx = p.x - player.x, dz = p.z - player.z;
      const d = Math.hypot(dx, dz) || 1e-4;
      if (d > 1.7) continue;
      if ((dx * fx + dz * fz) / d < 0.4) continue;
      p.stunT = 0.9;
      p.look = 0;
      p.runNear = false;
      victims.push(p);
    }
    return victims;
  }
}
