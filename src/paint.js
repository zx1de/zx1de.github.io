import * as THREE from '../vendor/three.module.min.js';
import { signTexture } from './world.js';

const coarse = window.matchMedia('(pointer: coarse)').matches;
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });

const KEY = 'project-bharat-paint-v1';
const SPOT = { x: -9.7, z: 9.4 };   // paint shelf on the garage right wall
const REACH = 2.0;
const PARK_REACH = 5.0;             // how close a drivable vehicle must be parked

// Four original muted body colours (index 0 is the hatchback's stock red)
const COLORS = ['#a8432e', '#3e586a', '#4d5c46', '#b0935a'];
const NAMES_HI = ['रेस्ट रेड (ओरिजिनल)', 'स्टील ब्लू', 'ऑलिव ड्राब', 'सैंड ओकर'];
const NAMES_EN = ['Rust red (original)', 'Steel blue', 'Olive drab', 'Sand ochre'];

export class PaintShelf {
  constructor(scene, vehicles, mission) {
    this.vehicles = vehicles;
    this.mission = mission;
    this.saved = {};

    const G = 0.15;
    const g = new THREE.Group();
    const wallX = -9.2; // inner face of the garage right wall
    const wood = lam('#6f5439'), woodDark = lam('#4d3a26');

    // wooden shelf plank + brackets on the wall
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 1.2), wood);
    plank.position.set(wallX - 0.13, G + 1.12, SPOT.z); plank.castShadow = true; g.add(plank);
    for (const bz of [-0.46, 0.46]) {
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.05), woodDark);
      br.position.set(wallX - 0.1, G + 1.02, SPOT.z + bz); g.add(br);
    }
    // lower shelf with rags
    const low = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 1.0), woodDark);
    low.position.set(wallX - 0.11, G + 0.72, SPOT.z); g.add(low);
    for (let i = 0; i < 2; i++) {
      const rag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.34), lam(i === 0 ? '#b7ad97' : '#8b9aa2'));
      rag.position.set(wallX - 0.13, G + 0.77, SPOT.z - 0.22 + i * 0.42); g.add(rag);
    }
    // paint cans showing the four available colours
    for (let i = 0; i < 4; i++) {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.2, 9), lam(COLORS[i]));
      can.position.set(wallX - 0.16, G + 1.25, SPOT.z - 0.42 + i * 0.28);
      can.castShadow = true; g.add(can);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 9), lam('#8d8f92'));
      lid.position.set(wallX - 0.16, G + 1.36, SPOT.z - 0.42 + i * 0.28); g.add(lid);
    }
    // sign above the shelf, facing into the garage
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.28),
      new THREE.MeshBasicMaterial({ map: signTexture('रंग-रोगन', 'PAINT · RESPRAY', '#3a3f47', '#f2e8cf') })
    );
    sign.position.set(wallX - 0.03, G + 1.95, SPOT.z);
    sign.rotation.y = -Math.PI / 2;
    g.add(sign);
    scene.add(g);

    // load saved paints and reapply them at startup
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data && typeof data === 'object') {
          for (const k of Object.keys(data)) {
            const vi = parseInt(k, 10);
            const ci = data[k];
            if (Number.isInteger(vi) && Number.isInteger(ci) && ci >= 0 && ci < COLORS.length) {
              if (this._apply(vi, ci)) this.saved[vi] = ci;
            }
          }
        }
      }
    } catch (_) {}
  }

  _near(player) {
    return Math.hypot(player.x - SPOT.x, player.z - SPOT.z) < REACH;
  }

  // nearest drivable vehicle whose collision circles are within reach of the garage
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
    return { key: 'paint', label: coarse ? 'PAINT' : 'E dabao · gaadi paint karo' };
  }

  interact(player) {
    if (!this._near(player)) return;
    const v = this.nearestVehicle();
    if (!v) return;
    const vi = this.vehicles.indexOf(v);
    if (vi < 0 || !v.paintMat) return;
    const choices = COLORS.map((c, i) => ({
      hi: NAMES_HI[i],
      en: NAMES_EN[i],
      pick: () => this.pick(vi, i),
    }));
    choices.push({ hi: 'रद्द करो', en: 'Cancel', pick: () => {} });
    if (this.mission && this.mission.openCards) {
      this.mission.openCards([{
        sp: 'अर्जुन ऑटो वर्क्स · PAINT SHELF',
        hi: 'गाड़ी का रंग बदलना है? कौन सा रंग चुनोगे?',
        en: 'Respray the vehicle? Which colour do you want?',
        choices,
      }]);
    }
  }

  pick(vi, ci) {
    if (!Number.isInteger(vi) || !Number.isInteger(ci) || ci < 0 || ci >= COLORS.length) return;
    if (!this._apply(vi, ci)) return;
    this.saved[vi] = ci;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.saved));
    } catch (_) {}
  }

  _apply(vi, ci) {
    const v = this.vehicles[vi];
    if (!v || !v.paintMat) return false;
    v.paintMat.color.set(COLORS[ci]);
    return true;
  }
}
