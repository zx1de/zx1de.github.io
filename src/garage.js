import * as THREE from '../vendor/three.module.min.js';
import { stats } from './stats.js';

const coarse = window.matchMedia('(pointer: coarse)').matches;
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });

const SPOT = { x: -10.3, z: 11.25 };   // red toolbox on the garage workbench
const USE_REACH = 2.0;                 // how close Arjun must stand to the toolbox
const PARK_REACH = 5.0;                // how close a drivable vehicle must be parked
const FEE_PER_25 = 100;                // ₹100 per 25 damage points

export class GarageRepair {
  constructor(scene, vehicles, mission, showToast) {
    this.vehicles = vehicles;
    this.mission = mission;
    this.showToast = showToast;

    // small red toolbox on the workbench (bench top y = 1.05)
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.2, 0.28), lam('#a5342a'));
    body.position.y = 0.1; g.add(body);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.05, 0.3), lam('#7d241c'));
    lid.position.y = 0.225; g.add(lid);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.05), lam('#2b2b2e'));
    handle.position.y = 0.275; g.add(handle);
    for (const x of [-0.2, 0.2]) {
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), lam('#c9c9c2'));
      latch.position.set(x, 0.17, 0.155); g.add(latch);
    }
    g.position.set(SPOT.x, 1.05, 11.32);
    scene.add(g);
  }

  _near(player) {
    return Math.hypot(player.x - SPOT.x, player.z - SPOT.z) < USE_REACH;
  }

  // nearest drivable vehicle whose collision circles are within reach of the workbench
  nearestVehicle() {
    let best = null, bd = PARK_REACH;
    for (const v of this.vehicles) {
      for (const off of v.circles) {
        const c = v.toWorld(0, off);
        const d = Math.hypot(c.x - SPOT.x, c.z - SPOT.z);
        if (d < bd) { bd = d; best = v; }
      }
    }
    return best;
  }

  nearestAction(player) {
    if (!this._near(player)) return null;
    if (!this.nearestVehicle()) return null;
    return { key: 'repair', label: coarse ? 'REPAIR' : 'E dabao · gaadi repair karo' };
  }

  interact(player) {
    if (!this._near(player)) return;
    const v = this.nearestVehicle();
    if (!v) {
      this.showToast('Paas mein koi gaadi nahi — garage ke paas laao');
      return;
    }
    const dmg = Math.ceil(v.damage);
    if (dmg <= 0) {
      this.showToast('Gaadi pehle se theek hai');
      return;
    }
    const cost = Math.ceil(dmg / 25) * FEE_PER_25;
    if (this.mission.money < cost) {
      this.showToast(`Paisa kam hai — ₹${cost} chahiye`);
      return;
    }
    this.mission.money -= cost;
    this.mission.moneyVal.textContent = String(this.mission.money);
    stats.repaired(cost);
    v.damage = 0;
    v.stallT = 0;
    v.dmgCd = 0;
    if (v.smokePool) {
      for (const p of v.smokePool) {
        p.life = 0;
        p.mat.opacity = 0;
        p.mesh.visible = false;
      }
    }
    this.showToast(`Gaadi theek ho gayi — ₹${cost} lage`);
  }
}
