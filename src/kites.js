import * as THREE from '../vendor/three.module.min.js';

// Evening kites over the rooftops: purely visual ambience, no collision,
// no gameplay changes. They fade in around 16:00 and are gone after dusk.
const COUNT_MIN = 3;
const COUNT_MAX = 5;
const H_START = 16.0;      // fade-in starts
const H_FULL = 16.5;       // fully visible
const H_END_START = 19.0;  // fade-out starts
const H_END = 19.5;        // gone (after dusk)

// candidate high spots above the rooftops of Nayapur
const SPOTS = [
  { x: -13.5, y: 15.0, z: 4.5 },
  { x: -5.5, y: 16.4, z: -9.5 },
  { x: 1.5, y: 14.4, z: 11.0 },
  { x: 9.0, y: 15.6, z: -9.0 },
  { x: 15.0, y: 16.6, z: 9.5 },
  { x: -10.0, y: 14.8, z: -10.5 },
];

// muted paper colours (two-tone diamonds)
const PALETTE = [
  ['#a8695e', '#c69a86'],
  ['#b08a54', '#d2b484'],
  ['#6d8b83', '#9ab4a6'],
  ['#7b7da0', '#a6a8c4'],
  ['#9d7a94', '#c3a8b8'],
  ['#8c966a', '#b6bd94'],
];

function kiteFade(h) {
  if (h >= H_START && h < H_FULL) return (h - H_START) / (H_FULL - H_START);
  if (h >= H_FULL && h < H_END_START) return 1;
  if (h >= H_END_START && h < H_END) return 1 - (h - H_END_START) / (H_END - H_END_START);
  return 0;
}

function makeDiamondGeo(colA, colB) {
  const top = [0, 0.72, 0];
  const right = [0.65, 0.04, 0];
  const bottom = [0, -0.84, 0];
  const left = [-0.65, 0.04, 0];
  const mid = [0, 0.04, 0.12];
  const tris = [
    [top, right, mid], [right, bottom, mid],
    [bottom, left, mid], [left, top, mid],
  ];
  const pos = new Float32Array(36);
  const col = new Float32Array(36);
  const cA = new THREE.Color(colA), cB = new THREE.Color(colB);
  for (let i = 0; i < 4; i++) {
    const c = i % 2 === 0 ? cA : cB;
    for (let j = 0; j < 3; j++) {
      const o = i * 9 + j * 3;
      pos[o] = tris[i][j][0]; pos[o + 1] = tris[i][j][1]; pos[o + 2] = tris[i][j][2];
      col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

export class Kites {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.visible = false;
    this.t = 0;
    this.kites = [];

    const count = COUNT_MIN + Math.floor(Math.random() * (COUNT_MAX - COUNT_MIN + 1));
    const spots = SPOTS.slice();
    for (let i = spots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }

    for (let i = 0; i < count; i++) {
      const s = spots[i % spots.length];
      const [cA, cB] = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      const grp = new THREE.Group();

      const mat = new THREE.MeshLambertMaterial({
        vertexColors: true, transparent: true, opacity: 0,
        side: THREE.DoubleSide, depthWrite: false,
      });
      const body = new THREE.Mesh(makeDiamondGeo(cA, cB), mat);
      grp.add(body);

      // thin tail with a small bow
      const tailMat = new THREE.LineBasicMaterial({ color: '#4f4b43', transparent: true, opacity: 0, depthWrite: false });
      const tailGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -0.84, 0),
        new THREE.Vector3(0.14, -1.12, 0.04),
        new THREE.Vector3(-0.1, -1.42, 0.02),
        new THREE.Vector3(0.1, -1.7, 0),
      ]);
      grp.add(new THREE.Line(tailGeo, tailMat));

      const bowMat = new THREE.MeshBasicMaterial({ color: cB, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
      const bowGeo = new THREE.BufferGeometry();
      bowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
        0.02, -1.12, 0.04, 0.2, -1.18, 0.04, 0.14, -1.05, 0.04,
      ]), 3));
      grp.add(new THREE.Mesh(bowGeo, bowMat));

      // kite string down to a rooftop anchor
      const anchor = {
        x: s.x + (Math.random() * 2 - 1) * 3,
        y: 5.6 + Math.random() * 2.6,
        z: s.z + (Math.random() * 2 - 1) * 3,
      };
      const strMat = new THREE.LineBasicMaterial({ color: '#6b675e', transparent: true, opacity: 0, depthWrite: false });
      const strGeo = new THREE.BufferGeometry();
      strGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const strLine = new THREE.Line(strGeo, strMat);
      strLine.frustumCulled = false;

      const baseRotY = Math.atan2(-s.x, 8 - s.z); // roughly faces the lane centre
      this.group.add(grp);
      this.group.add(strLine);

      this.kites.push({
        grp, mat, tailMat, bowMat, strMat, strGeo,
        base: { x: s.x, y: s.y, z: s.z },
        anchor, baseRotY,
        phase: Math.random() * Math.PI * 2,
      });
    }

    scene.add(this.group);
  }

  update(dt, hours) {
    const f = kiteFade(hours);
    if (f <= 0.001) {
      if (this.group.visible) this.group.visible = false;
      return;
    }
    this.group.visible = true;
    this.t += dt;
    const t = this.t;

    for (const k of this.kites) {
      const px = k.base.x + Math.sin(t * 0.55 + k.phase * 1.7) * 0.45;
      const py = k.base.y + Math.sin(t * 1.1 + k.phase) * 0.26;
      const pz = k.base.z + Math.cos(t * 0.5 + k.phase * 0.9) * 0.35;
      k.grp.position.set(px, py, pz);
      k.grp.rotation.set(
        Math.sin(t * 1.4 + k.phase) * 0.12,
        k.baseRotY,
        Math.sin(t * 0.85 + k.phase * 1.3) * 0.2 + Math.sin(t * 0.3 + k.phase) * 0.08
      );
      k.mat.opacity = 0.96 * f;
      k.tailMat.opacity = 0.8 * f;
      k.bowMat.opacity = 0.8 * f;
      k.strMat.opacity = 0.45 * f;

      const a = k.strGeo.attributes.position.array;
      a[0] = px; a[1] = py - 0.84; a[2] = pz;
      a[3] = k.anchor.x; a[4] = k.anchor.y; a[5] = k.anchor.z;
      k.strGeo.attributes.position.needsUpdate = true;
    }
  }
}
