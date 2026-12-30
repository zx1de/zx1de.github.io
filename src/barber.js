import * as THREE from '../vendor/three.module.min.js';
import { buildPerson } from './pedestrians.js';

const coarse = window.matchMedia('(pointer: coarse)').matches;
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });

const OUTFIT_KEY = 'project-bharat-outfit-v1';
const SPOT = { x: 1.85, z: 15.55 };  // barber chair at the end of the lane, next to Gupta Cloth Store
const REACH = 1.9;

// Original outfits for Arjun: only shirt / lower colours change (no body changes)
const OUTFITS = [
  { shirt: '#2b3d6b', trousers: '#4b4c52' }, // Indigo (default)
  { shirt: '#63676c', trousers: '#34363b' }, // Grey mechanic shirt
  { shirt: '#2c2838', trousers: '#c9bfa4' }, // Dark kurta
];

const BARBER_LOOK = {
  skin: '#9a6c4c', shirt: '#d8e0e6', lower: '#4a4c52', hair: '#191410',
  lowerType: 'pants', moustache: true, scale: 0.98,
};

export class BarberShop {
  constructor(scene, world, mission, player) {
    this.mission = mission;
    this.player = player;
    this.outfitIdx = 0;

    const g = new THREE.Group();

    // barber chair: seat, backrest, armrests, pedestal, footrest (faces the lane, north)
    const chair = new THREE.Group();
    chair.position.set(SPOT.x, 0, SPOT.z);
    const leather = lam('#7a2f2a'), steel = lam('#8d9094'), dark = lam('#2b2b2e');
    const C = (w, h, d, mat, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z); chair.add(m); return m;
    };
    C(0.26, 0.45, 0.26, dark, 0, 0.225, 0);        // pedestal
    C(0.4, 0.05, 0.4, steel, 0, 0.47, 0);          // base plate
    C(0.56, 0.12, 0.56, leather, 0, 0.62, 0);      // seat
    C(0.56, 0.66, 0.11, leather, 0, 0.98, 0.25);   // backrest
    C(0.56, 0.1, 0.36, leather, 0, 1.33, 0.25);    // headrest
    C(0.1, 0.09, 0.42, dark, -0.32, 0.78, 0.02);   // armrests
    C(0.1, 0.09, 0.42, dark, 0.32, 0.78, 0.02);
    C(0.36, 0.04, 0.22, steel, 0, 0.2, -0.36);     // footrest
    g.add(chair);

    // wall mirror behind the chair (building wall at z = 16, facing north)
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.06, 0.06), lam('#5b432b'));
    frame.position.set(SPOT.x, 1.62, 15.96); g.add(frame);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 0.92),
      new THREE.MeshLambertMaterial({ color: '#aebfc6' })
    );
    glass.position.set(SPOT.x, 1.62, 15.925);
    glass.rotation.y = Math.PI;
    g.add(glass);

    // little cabinet with bottles beside the mirror
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.3), lam('#6b5136'));
    cab.position.set(2.52, 0.36, 15.8); g.add(cab);
    for (const [bx, col] of [[2.4, '#3f6a8a'], [2.52, '#8a3a2e'], [2.64, '#4a6a3a']]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.16, 8), lam(col));
      b.position.set(bx, 0.8, 15.8); g.add(b);
    }

    // barber NPC beside the chair
    const nb = buildPerson(BARBER_LOOK);
    nb.group.position.set(2.72, world.groundHeight(2.72, 15.5), 15.5);
    nb.group.rotation.y = -Math.PI / 2; // faces the chair
    g.add(nb.group);

    scene.add(g);

    // chair is solid for Arjun, vehicles and bullets
    world.colliders.push({ x0: 1.55, y0: 0, x1: 2.15, y1: 1.35, z0: 15.25, z1: 15.85 });

    // load the saved outfit choice and apply it right away
    try {
      const raw = localStorage.getItem(OUTFIT_KEY);
      const i = parseInt(raw, 10);
      if (Number.isInteger(i) && i >= 0 && i < OUTFITS.length) this.outfitIdx = i;
    } catch (_) {}
    this._apply();
  }

  _apply() {
    const o = OUTFITS[this.outfitIdx] || OUTFITS[0];
    if (this.player && this.player.setOutfit) this.player.setOutfit(o.shirt, o.trousers);
  }

  _near(player) {
    return Math.hypot(player.x - SPOT.x, player.z - SPOT.z) < REACH;
  }

  nearestAction(player) {
    if (!this._near(player)) return null;
    return { key: 'barber', label: coarse ? 'BARBER' : 'E dabao · kapde badlo' };
  }

  pick(i) {
    if (!Number.isInteger(i) || i < 0 || i >= OUTFITS.length) return;
    this.outfitIdx = i;
    this._apply();
    try {
      localStorage.setItem(OUTFIT_KEY, String(i));
    } catch (_) {}
  }

  interact(player) {
    if (!this._near(player)) return;
    const choices = OUTFITS.map((o, i) => ({
      hi: ['इंडिगो (डिफ़ॉल्ट)', 'ग्रे मैकेनिक शर्ट', 'डार्क कुर्ता'][i],
      en: ['Indigo (default)', 'Grey mechanic shirt', 'Dark kurta'][i],
      pick: () => this.pick(i),
    }));
    choices.push({ hi: 'रद्द करो', en: 'Cancel', pick: () => {} });
    if (this.mission && this.mission.openCards) {
      this.mission.openCards([{
        sp: 'नाई · BARBER',
        hi: 'कपड़े बदलने हैं? कौन सा पहनोगे?',
        en: 'Changing clothes? Which one will you wear?',
        choices,
      }]);
    }
  }
}
