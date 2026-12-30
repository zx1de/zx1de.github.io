import * as THREE from '../vendor/three.module.min.js';
import { stats } from './stats.js';

const coarse = window.matchMedia('(pointer: coarse)').matches;
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const REACH = 1.7;

// Five out-of-the-way cash bundles around Nayapur
const SPOTS = [
  { x: -14.4, z: 11.4, rot: 0.6 },    // garage back corner (behind the workbench)
  { x: 8.6, z: 15.3, rot: 1.1 },      // behind Meher Press
  { x: 17.85, z: 6.3, rot: -0.4 },    // railway yard desk area
  { x: 15.2, z: 15.6, rot: 2.0 },     // Sai Apartments side
  { x: -4.2, z: 15.4, rot: 0.3 },     // behind Sharma General Store
];

export class CashBundles {
  constructor(scene, world, mission, showToast) {
    this.mission = mission;
    this.showToast = showToast;
    this.bundles = [];

    for (const s of SPOTS) {
      const g = new THREE.Group();
      const note = lam('#c7b47d'), noteDark = lam('#a99560'), band = lam('#5a4630');
      // a couple of stacked note bundles with a rubber band
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.16), note);
      base.position.y = 0.025; g.add(base);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.15), noteDark);
      top.position.set(0.02, 0.075, 0.01); top.rotation.y = 0.18; g.add(top);
      const strapA = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.13, 0.17), band);
      strapA.position.set(-0.04, 0.06, 0); g.add(strapA);
      const loose = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.1), note);
      loose.position.set(0.14, 0.012, 0.05); loose.rotation.y = -0.4; g.add(loose);

      g.position.set(s.x, world.groundHeight(s.x, s.z) + 0.02, s.z);
      g.rotation.y = s.rot;
      scene.add(g);
      this.bundles.push({ x: s.x, z: s.z, grp: g });
    }
  }

  _nearest(player) {
    let best = null, bd = REACH;
    for (const b of this.bundles) {
      if (!b.grp.visible) continue;
      const d = Math.hypot(player.x - b.x, player.z - b.z);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  nearestAction(player) {
    if (!this._nearest(player)) return null;
    return { key: 'cash', label: coarse ? 'PAISA UTHAO' : 'E dabao · paise uthao' };
  }

  interact(player) {
    const b = this._nearest(player);
    if (!b) return;
    b.grp.visible = false; // gone for the rest of the session
    stats.bundleFound();
    const amount = 100 + Math.floor(Math.random() * 201); // ₹100–₹300
    this.mission.money += amount;
    this.mission.moneyVal.textContent = String(this.mission.money);
    this.showToast(`Paisa mila — ₹${amount}`);
  }
}
