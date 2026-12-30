import * as THREE from '../vendor/three.module.min.js';
import { buildPerson } from './pedestrians.js';
import { stats } from './stats.js';

const coarse = window.matchMedia('(pointer: coarse)').matches;

const RESPAWN_TIME = 12;   // seconds before a dropped passenger is back at the stand
const BOARD_REACH = 3.4;   // auto centre to waiting passenger
const DROP_REACH = 2.4;    // auto centre to the destination marker
const STOP_SPEED = 0.6;    // m/s below which the auto counts as stopped

// Destination markers by named landmarks (no map pins, just the world ring)
const DROPS = [
  { x: 17.5, z: 4.75, name: 'रेलवे यार्ड' },
  { x: 12.8, z: -5.0, name: 'होटल सूर्या' },
  { x: 14.9, z: 4.85, name: 'साई अपार्टमेंट्स गेट' },
];

const LOOK_A = {
  skin: '#a2724e', shirt: '#b4585f', lower: '#b0586a', hair: '#1a1310',
  lowerType: 'long', bun: true, dupatta: '#3f6a8a', scale: 0.95,
};
const LOOK_B = {
  skin: '#94613f', shirt: '#5b6e4a', lower: '#3c3e45', hair: '#1e1712',
  lowerType: 'pants', moustache: true, scale: 0.98,
};

export class FareRides {
  constructor(scene, world, mission, showToast) {
    this.world = world;
    this.mission = mission;
    this.showToast = showToast;
    this.fare = null; // { stop, drop }

    // waiting passengers: north footpath auto stand, and near the chai stall
    const defs = [
      { x: -2.6, z: -4.85, rotY: 0, look: LOOK_A },
      { x: 4.8, z: 13.15, rotY: -Math.PI / 2, look: LOOK_B },
    ];
    this.stops = defs.map((d) => {
      const built = buildPerson(d.look);
      built.group.position.set(d.x, world.groundHeight(d.x, d.z), d.z);
      built.group.rotation.y = d.rotY;
      scene.add(built.group);
      return { x: d.x, z: d.z, model: built.group, respawnT: 0 };
    });

    // destination marker ring
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(1.25, 1.5, 36),
      new THREE.MeshBasicMaterial({ color: '#f2a03d', transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    scene.add(this.ring);
  }

  _waitingNear(v) {
    for (const s of this.stops) {
      if (!s.model.visible || s.respawnT > 0) continue;
      if (Math.hypot(v.x - s.x, v.z - s.z) < BOARD_REACH) return s;
    }
    return null;
  }

  // Prompt/action for boarding: seated in a stopped auto beside a waiting passenger
  boardAction(v) {
    if (this.fare) return null;
    if (!v || !v.isAuto) return null;
    if (Math.abs(v.v) >= STOP_SPEED) return null;
    if (!this._waitingNear(v)) return null;
    return { key: 'board', label: coarse ? 'BITHAAO' : 'E dabao · passenger bithao' };
  }

  board(v) {
    if (this.fare) return false;
    if (!v || !v.isAuto || Math.abs(v.v) >= STOP_SPEED) return false;
    const s = this._waitingNear(v);
    if (!s) return false;
    s.model.visible = false; // disappears into the cab
    const drop = DROPS[Math.floor(Math.random() * DROPS.length)];
    this.fare = { stop: s, drop };
    const gy = this.world.groundHeight(drop.x, drop.z);
    this.ring.visible = true;
    this.ring.position.set(drop.x, gy + 0.035, drop.z);
    this.showToast(`Passenger: ${drop.name} — ring tak chalao`);
    return true;
  }

  update(dt, drivenAuto) {
    // dropped passengers return to their stand after a short while
    for (const s of this.stops) {
      if (s.model.visible || s.respawnT <= 0) continue;
      s.respawnT -= dt;
      if (s.respawnT <= 0) {
        s.respawnT = 0;
        s.model.visible = true;
      }
    }

    if (this.fare) {
      const t = performance.now() / 1000;
      this.ring.scale.setScalar(1 + Math.sin(t * 3.2) * 0.06);
      const drop = this.fare.drop;
      if (drivenAuto && drivenAuto.isAuto && Math.abs(drivenAuto.v) < STOP_SPEED &&
          Math.hypot(drivenAuto.x - drop.x, drivenAuto.z - drop.z) < DROP_REACH) {
        const fareAmt = 150 + Math.floor(Math.random() * 101); // ₹150–₹250
        this.mission.money += fareAmt;
        this.mission.moneyVal.textContent = String(this.mission.money);
        stats.fareDone();
        const s = this.fare.stop;
        s.respawnT = RESPAWN_TIME;
        this.fare = null;
        this.ring.visible = false;
        this.showToast(`Passenger utar gaya — ₹${fareAmt} fare mila`);
      }
    } else {
      this.ring.visible = false;
    }
  }
}
