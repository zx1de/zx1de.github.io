import * as THREE from '../vendor/three.module.min.js';
import { Vehicle, extrudeProfile, carPaint, carGlass } from './vehicle.js';
import { buildPerson } from './pedestrians.js';
import { resolveCircle } from './player.js';
import { signTexture } from './world.js';

const SIGHT = 18;          // police "see" Arjun within this distance
const ESCAPE_TIME = 12;    // seconds out of sight before a star drops
const WITNESS_RANGE = 14;  // civilians who can witness a crime

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });

function mesh(geo, mat, x, y, z, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const boxM = (w, h, d, mat, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);

// Original low-poly police jeep (local forward = +Z)
function buildJeep() {
  const g = new THREE.Group();
  const white = carPaint('#eceae2', 0.38, 0.25);
  const trim = lam('#242428');
  const glass = carGlass();
  const blueBand = carPaint('#1c3f8f', 0.36, 0.4);
  const pale = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
  const red = new THREE.MeshBasicMaterial({ color: '#c43b2c' });
  const chrome = new THREE.MeshPhongMaterial({ color: '#b9bdc2', specular: '#ffffff', shininess: 70 });

  const B = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); g.add(m); return m;
  };

  // boxy SUV shell
  const shell = extrudeProfile([
    [-1.9, 0.44], [-1.93, 1.0], [-1.88, 1.56], [-1.76, 1.86], [-1.48, 1.95],
    [0.54, 1.95], [0.78, 1.85], [1.12, 1.3], [1.78, 1.14], [1.93, 0.96],
    [1.93, 0.58], [1.84, 0.44],
  ], 1.62, white, 0.06);
  g.add(shell);

  // blue livery: side bands with POLICE decals, nose and tail strips
  const decalMat = new THREE.MeshBasicMaterial({ map: signTexture('पुलिस', 'POLICE', '#1c3f8f', '#ffffff') });
  for (const s of [-1, 1]) {
    B(0.035, 0.22, 3.5, blueBand, s * 0.878, 1.12, -0.15);
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.27), decalMat);
    decal.position.set(s * 0.9, 1.12, 0.2);
    decal.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(decal);
  }
  B(1.68, 0.22, 0.04, blueBand, 0, 1.12, 1.93);
  B(1.68, 0.22, 0.04, blueBand, 0, 1.12, -1.93);

  // glass
  const ws = B(1.46, 0.03, 0.68, glass, 0, 1.57, 0.95); ws.rotation.x = 1.02;
  const rw = B(1.4, 0.03, 0.48, glass, 0, 1.63, -1.87); rw.rotation.x = -0.2;
  for (const s of [-1, 1]) {
    B(0.03, 0.4, 0.56, glass, s * 0.876, 1.56, 0.26);
    B(0.03, 0.4, 0.78, glass, s * 0.876, 1.56, -0.52);
    B(0.04, 0.44, 0.08, trim, s * 0.88, 1.56, -0.07);
    B(0.04, 0.44, 0.09, trim, s * 0.88, 1.56, -1.02);
    B(0.03, 0.045, 0.2, trim, s * 0.875, 1.18, 0.38);
    B(0.03, 0.045, 0.2, trim, s * 0.875, 1.18, -0.5);
    B(0.02, 0.03, 0.12, trim, s * 0.88, 1.36, 0.9);
    B(0.1, 0.13, 0.05, trim, s * 0.98, 1.38, 0.9);
  }

  // roof light bar (lamps swap colours while the siren is on)
  B(1.08, 0.08, 0.26, trim, 0, 2.02, 0.28);
  const blueLamp = new THREE.MeshBasicMaterial({ color: '#102246' });
  const redLamp = new THREE.MeshBasicMaterial({ color: '#3a1516' });
  B(0.42, 0.16, 0.24, blueLamp, -0.27, 2.11, 0.28);
  B(0.42, 0.16, 0.24, redLamp, 0.27, 2.11, 0.28);
  // roof rails + antenna
  B(0.05, 0.05, 1.5, trim, -0.6, 1.99, -0.45);
  B(0.05, 0.05, 1.5, trim, 0.6, 1.99, -0.45);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 5), trim);
  ant.position.set(-0.74, 2.35, -1.6); g.add(ant);

  // grille, lights, bumpers and bull bar
  B(0.9, 0.36, 0.06, trim, 0, 0.94, 1.94);
  for (let i = 0; i < 4; i++) B(0.78, 0.035, 0.07, chrome, 0, 0.82 + i * 0.08, 1.95);
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 12), chrome);
    rim.rotation.x = Math.PI / 2; rim.position.set(s * 0.64, 0.98, 1.93); g.add(rim);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), pale);
    lens.position.set(s * 0.64, 0.98, 1.96); g.add(lens);
    B(0.22, 0.17, 0.06, red, s * 0.7, 1.08, -1.92);
  }
  B(1.84, 0.24, 0.2, trim, 0, 0.55, 1.94);
  B(1.84, 0.24, 0.2, trim, 0, 0.55, -1.94);
  B(1.16, 0.07, 0.07, trim, 0, 1.0, 2.06);
  B(1.16, 0.06, 0.06, trim, 0, 0.66, 2.06);
  B(0.07, 0.58, 0.07, trim, -0.46, 0.8, 2.06);
  B(0.07, 0.58, 0.07, trim, 0.46, 0.8, 2.06);
  B(0.46, 0.13, 0.03, lam('#e8e2cf'), 0, 0.6, 2.05);
  B(0.46, 0.13, 0.03, lam('#e8e2cf'), 0, 0.7, -2.05);

  // spare wheel on the tailgate
  const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.17, 14), lam('#1b1b1d'));
  spare.rotation.x = Math.PI / 2; spare.position.set(0, 1.36, -2.02); g.add(spare);
  const spareRim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 12), lam('#b6bac0'));
  spareRim.rotation.x = Math.PI / 2; spareRim.position.set(0, 1.36, -2.03); g.add(spareRim);

  // wheels with rims
  const tyreGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 16); tyreGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.272, 12); rimGeo.rotateZ(Math.PI / 2);
  const capGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.29, 8); capGeo.rotateZ(Math.PI / 2);
  const tyreMat = lam('#1b1b1d');
  const rimMat = new THREE.MeshPhongMaterial({ color: '#b6bac0', specular: '#e8e8e8', shininess: 60 });
  const capMat = lam('#4f5257');
  const makeWheel = (x, z) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.36, z);
    g.add(pivot);
    const w = new THREE.Mesh(tyreGeo, tyreMat);
    pivot.add(w);
    w.add(new THREE.Mesh(rimGeo, rimMat));
    w.add(new THREE.Mesh(capGeo, capMat));
    return { pivot, mesh: w };
  };
  const fl = makeWheel(-0.82, 1.25), fr = makeWheel(0.82, 1.25);
  const rl = makeWheel(-0.82, -1.25), rr = makeWheel(0.82, -1.25);

  return { group: g, front: [fl.pivot, fr.pivot], spins: [fl.mesh, fr.mesh, rl.mesh, rr.mesh], blueLamp, redLamp };
}

const OFF_A = { skin: '#9a6c4c', shirt: '#bfa878', lower: '#5d5a48', hair: '#191410', lowerType: 'pants', moustache: true, scale: 1.0 };
const OFF_B = { skin: '#a4764f', shirt: '#b39c6d', lower: '#54513f', hair: '#201914', lowerType: 'pants', scale: 0.97 };

function buildOfficer(scene, look) {
  const b = buildPerson(look);
  const capMat = lam('#5f5330'), capDark = lam('#262115');
  const badgeMat = new THREE.MeshBasicMaterial({ color: '#d8b14a' });
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.158, 0.11, 10), capMat);
  crown.position.set(0, 0.128, -0.005); b.head.add(crown);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.03, 10), capMat);
  top.position.set(0, 0.195, -0.005); b.head.add(top);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.163, 0.035, 10), capDark);
  band.position.set(0, 0.088, -0.005); b.head.add(band);
  const peak = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.15), capDark);
  peak.position.set(0, 0.078, 0.155); peak.rotation.x = 0.18; b.head.add(peak);
  const badgeM = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), badgeMat);
  badgeM.position.set(0, 0.135, 0.148); b.head.add(badgeM);
  b.group.visible = false;
  scene.add(b.group);
  return {
    model: b.group, legs: b.legs, arms: b.arms,
    x: 0, z: 0, y: 0, rotY: 0, phase: 0,
    active: false, moving: false, arrestT: 0,
  };
}

function turnToward(o, target, dt, rate) {
  const d = Math.atan2(Math.sin(target - o.rotY), Math.cos(target - o.rotY));
  o.rotY += d * Math.min(1, rate * dt);
}

// Free space for a small walker circle against the world's solid boxes?
function clearAt(x, z, r, world, gy) {
  if (Math.abs(x) > 33.2 || Math.abs(z) > 21.4) return false;
  const cols = world.colliders;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (c.y1 < gy + 0.25 || c.y0 > gy + 1.6) continue;
    const nx = Math.max(c.x0, Math.min(x, c.x1));
    const nz = Math.max(c.z0, Math.min(z, c.z1));
    const dx = x - nx, dz = z - nz;
    if (dx * dx + dz * dz < r * r) return false;
  }
  return true;
}

export class Police {
  constructor(scene, world, peds, traffic) {
    this.scene = scene;
    this.peds = peds;
    this.traffic = traffic;

    this.wanted = 0;          // 0..3 stars
    this.unseenT = 0;
    this.crimeCd = 0;
    this.sirenT = 0;
    this.seenNow = false;
    this.justCaught = false;
    this.lastKnown = { x: 0, z: 0 };

    // two crews: crew 0 responds at 1 star, crew 1 (backup) joins at 2+ stars
    this.crews = [];
    for (let i = 0; i < 2; i++) {
      const built = buildJeep();
      const jeep = new Vehicle(scene, 17, -2, -Math.PI / 2, world, built);
      jeep.model.visible = false;
      const officers = i === 0
        ? [buildOfficer(scene, OFF_A), buildOfficer(scene, OFF_B)]
        : [buildOfficer(scene, OFF_B), buildOfficer(scene, OFF_A)];
      this.crews.push({
        built, jeep, officers,
        active: false, deployed: false, stuckT: 0, sx: 29.0,
      });
    }
  }

  _crewLamps(c, blueOn, redOn) {
    c.built.blueLamp.color.set(blueOn ? '#2f7bff' : '#102246');
    c.built.redLamp.color.set(redOn ? '#ff3b30' : '#3a1516');
  }

  _clearUnits() {
    for (const c of this.crews) {
      c.active = false;
      c.deployed = false;
      c.stuckT = 0;
      c.jeep.model.visible = false;
      c.jeep.v = 0;
      this._crewLamps(c, false, false);
      for (const o of c.officers) {
        o.active = false; o.arrestT = 0; o.moving = false;
        o.model.visible = false;
      }
    }
  }

  // After being caught, or when R is pressed
  clearAll() {
    this.wanted = 0;
    this.unseenT = 0;
    this.crimeCd = 0;
    this.justCaught = false;
    this._clearUnits();
  }

  // Restored from a save file: set the star count and bring units up if wanted
  restoreWanted(n, player) {
    this.clearAll();
    this.wanted = Math.max(0, Math.min(3, n | 0));
    if (this.wanted > 0) {
      this.lastKnown.x = player.x; this.lastKnown.z = player.z;
      this._spawnUnits(player);
      if (this.wanted >= 2) this._spawnBackup();
    }
  }

  _spawnCrew(idx, sx) {
    const c = this.crews[idx];
    const j = c.jeep;
    c.sx = sx;
    j.x = sx; j.z = -2.0;
    j.heading = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    j.v = 0; j.steer = 0; j.y = 0;
    j.pose();
    j.model.visible = true;
    c.active = true;
    c.deployed = false;
    c.stuckT = 0;
    for (const o of c.officers) {
      o.active = false; o.arrestT = 0; o.moving = false;
      o.model.visible = false;
    }
  }

  _spawnUnits(player) {
    const sx = player.x < 0 ? 29.0 : -29.0;
    this._spawnCrew(0, sx);
  }

  // backup jeep comes from the opposite end of the main road
  _spawnBackup() {
    const sx = this.crews[0].sx === 29.0 ? -29.0 : 29.0;
    this._spawnCrew(1, sx);
  }

  // A crime seen by at least one civilian raises the wanted level by one star (max 3).
  // exclPeds / exclTraffic: the victims, who do not count as witnesses.
  crime(kind, x, z, exclPeds, exclTraffic, player) {
    if (this.crimeCd > 0) return false;
    let witnesses = 0;
    for (const p of this.peds.list) {
      if (exclPeds && exclPeds.includes(p)) continue;
      if (Math.hypot(p.x - x, p.z - z) < WITNESS_RANGE) witnesses++;
    }
    for (const c of this.traffic.list) {
      if (exclTraffic && exclTraffic.includes(c)) continue;
      if (Math.hypot(c.x - x, c.z - z) < WITNESS_RANGE) witnesses++;
    }
    if (witnesses === 0) return false;   // nobody saw it

    this.crimeCd = 1.1;
    const was = this.wanted;
    this.wanted = Math.min(3, this.wanted + 1);
    this.unseenT = 0;
    this.lastKnown.x = player.x; this.lastKnown.z = player.z;
    if (was === 0) this._spawnUnits(player);
    if (this.wanted >= 2 && !this.crews[1].active) this._spawnBackup();
    return true;
  }

  // Hit-and-run / ramming while Arjun is driving
  _carHits(player, car) {
    if (Math.abs(car.v) < 1.2) return;
    const centres = [car.toWorld(0, -1.05), car.toWorld(0, 0), car.toWorld(0, 1.05)];

    for (const p of this.peds.list) {
      if (p.stunT > 0) continue;
      for (const c of centres) {
        if (Math.hypot(p.x - c.x, p.z - c.z) < 0.85 + 0.3) {
          p.stunT = 0.9; p.look = 0; p.runNear = false;
          this.crime('ped', p.x, p.z, [p], [], player);
          break;
        }
      }
    }

    for (const t of this.traffic.list) {
      if (t.ramCd > 0) continue;
      const th = t.model.rotation.y;
      const sn = Math.sin(th), cs = Math.cos(th);
      const dx = car.x - t.x, dz = car.z - t.z;
      const f = dx * sn + dz * cs;
      const lat = dx * cs - dz * sn;
      if (Math.abs(f) < t.halfLen + 1.45 && Math.abs(lat) < t.halfWidth + 0.78) {
        t.ramCd = 2.2;
        this.crime('ram', t.x, t.z, [], [t], player);
      }
    }
  }

  update(dt, player, flags, world, car) {
    if (this.crimeCd > 0) this.crimeCd -= dt;
    for (const c of this.traffic.list) if (c.ramCd > 0) c.ramCd -= dt;

    if (flags.inCar) this._carHits(player, car);

    // ---- sight & escape ----
    const ax = player.x, az = player.z;
    let seen = false;
    if (this.wanted > 0) {
      for (const c of this.crews) {
        if (c.active && Math.hypot(c.jeep.x - ax, c.jeep.z - az) < SIGHT) { seen = true; break; }
        for (const o of c.officers) {
          if (o.active && Math.hypot(o.x - ax, o.z - az) < SIGHT) { seen = true; break; }
        }
        if (seen) break;
      }
      if (seen) {
        this.unseenT = 0;
        this.lastKnown.x = ax; this.lastKnown.z = az;
      } else {
        this.unseenT += dt;
        if (this.unseenT >= ESCAPE_TIME) {
          this.unseenT = 0;
          this.wanted -= 1;
          if (this.wanted <= 0) { this.wanted = 0; this._clearUnits(); }
        }
      }
    }
    this.seenNow = seen;
    if (this.wanted <= 0) return;

    // siren blink on every active jeep
    this.sirenT += dt;
    const flip = Math.floor(this.sirenT / 0.16) % 2 === 0;
    for (const c of this.crews) {
      if (c.active) this._crewLamps(c, flip, !flip);
    }

    const tx = seen ? ax : this.lastKnown.x;
    const tz = seen ? az : this.lastKnown.z;

    for (const crew of this.crews) {
      if (!crew.active) continue;

      // ---- police jeep ----
      const j = crew.jeep;
      const liveDist = Math.hypot(ax - j.x, az - j.z);
      let sx, sz;   // road stand-off point nearest the target
      if (Math.abs(tz) <= 3.6) { sx = tx; sz = tz; }
      else { sx = Math.max(-30.5, Math.min(30.5, tx)); sz = tz > 0 ? 2.2 : -2.2; }
      if (crew === this.crews[1]) {
        // backup jeep takes the opposite side / an offset stand-off so both don't stack
        sx = Math.max(-30.5, Math.min(30.5, sx + (crew.sx > 0 ? -3.0 : 3.0)));
        if (Math.abs(tz) > 3.6) sz = -sz;
      }
      const distS = Math.hypot(sx - j.x, sz - j.z);

      if (!crew.deployed) {
        if (distS > 3.2 && liveDist > 7.5) {
          const ang = Math.atan2(sx - j.x, sz - j.z);
          const diff = Math.atan2(Math.sin(ang - j.heading), Math.cos(ang - j.heading));
          const steer = Math.max(-1, Math.min(1, -diff * 1.8));
          let throttle = Math.abs(diff) > 1.1 ? 0.45 : 1;
          if (distS < 7) throttle *= 0.6;
          j.update(dt, { throttle, steer, handbrake: false }, world);
          if (Math.abs(j.v) < 0.25) crew.stuckT += dt; else crew.stuckT = 0;
          if (crew.stuckT > 1.4) { crew.deployed = true; crew.stuckT = 0; }
        } else {
          j.update(dt, { throttle: 0, steer: 0, handbrake: true }, world);
          crew.deployed = true;
        }
      } else {
        j.update(dt, { throttle: 0, steer: 0, handbrake: true }, world);
        if (liveDist > 16) { crew.deployed = false; crew.stuckT = 0; }
      }

      // officers get out once this crew's jeep has stopped
      if (crew.deployed && !crew.officers[0].active) {
        const spots = [j.toWorld(-1.45, 0.2), j.toWorld(1.45, 0.2)];
        crew.officers.forEach((o, i) => {
          const p = spots[i];
          const [rx, rz] = resolveCircle(p.x, p.z, 0.32, world, 0);
          o.x = rx; o.z = rz;
          o.y = world.groundHeight(rx, rz);
          o.phase = i * 1.4;
          o.arrestT = 0;
          o.rotY = j.heading;
          o.active = true;
          o.moving = false;
          o.model.visible = true;
          o.model.position.set(o.x, o.y, o.z);
          o.model.rotation.y = o.rotY;
        });
      }

      // ---- officers on foot: chase and try to arrest ----
      for (const o of crew.officers) {
        if (!o.active) continue;

        const ddx = tx - o.x, ddz = tz - o.z;
        const dd = Math.hypot(ddx, ddz);
        const rdx = ax - o.x, rdz = az - o.z;
        const rd = Math.hypot(rdx, rdz);
        const gy = world.groundHeight(o.x, o.z);

        if (dd > 1.25) {
          const base = Math.atan2(ddx, ddz);
          const angs = [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6];
          o.moving = false;
          for (let k = 0; k < angs.length; k++) {
            const a = base + angs[k];
            const nx = Math.sin(a), nz = Math.cos(a);
            if (clearAt(o.x + nx * 0.55, o.z + nz * 0.55, 0.28, world, gy) &&
                clearAt(o.x + nx * 1.15, o.z + nz * 1.15, 0.28, world, gy)) {
              const [rx, rz] = resolveCircle(o.x + nx * 3.4 * dt, o.z + nz * 3.4 * dt, 0.3, world, gy);
              o.x = rx; o.z = rz;
              turnToward(o, Math.atan2(nx, nz), dt, 10);
              o.moving = true;
              break;
            }
          }
        } else {
          o.moving = false;
          turnToward(o, Math.atan2(ddx, ddz), dt, 12);
        }

        // arrest: Arjun is down (zero health) and an officer is right beside him
        if (player.downT > 0 && rd < 2.3) {
          o.arrestT += dt;
          if (o.arrestT >= 0.75) this.justCaught = true;
        } else {
          o.arrestT = 0;
        }
        if (rd < 2.1 && player.downT <= 0) {
          turnToward(o, Math.atan2(rdx, rdz), dt, 10);
        }

        // animation
        o.y += (world.groundHeight(o.x, o.z) - o.y) * Math.min(1, 12 * dt);
        o.phase += dt * (o.moving ? 9.0 : 2.0);
        const amp = o.moving ? 0.85 : 0.08;
        const s = Math.sin(o.phase);
        if (o.legs) { o.legs[0].rotation.x = s * amp; o.legs[1].rotation.x = -s * amp; }
        o.arms[0].rotation.x = -s * amp * 0.8;
        o.arms[1].rotation.x = s * amp * 0.8;
        if (rd < 2.1) {
          // arms out, trying to grab him
          o.arms[0].rotation.x = -0.9;
          o.arms[1].rotation.x = -1.45 - 0.15 * Math.sin(o.phase * 2);
        }
        o.arms[0].rotation.z = -0.06;
        o.arms[1].rotation.z = 0.06;
        o.model.position.set(o.x, o.y, o.z);
        o.model.rotation.y = o.rotY;
      }
    }
  }
}
