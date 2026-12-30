import * as THREE from '../vendor/three.module.min.js';
import { resolveCircle } from './player.js';
import { makeBlobShadow, enableShadows } from './fx.js';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
export const carPaint = (c, rough = 0.32, metal = 0.45) => new THREE.MeshStandardMaterial({
  color: c, metalness: metal, roughness: rough, envMapIntensity: 0.9,
});
export const carGlass = () => new THREE.MeshStandardMaterial({
  color: '#15222a', metalness: 0.15, roughness: 0.08, envMapIntensity: 1.1,
  transparent: true, opacity: 0.8,
});

function plateTexture(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f1eee2'; g.fillRect(0, 0, 256, 64);
  g.strokeStyle = '#161616'; g.lineWidth = 6; g.strokeRect(4, 4, 248, 56);
  g.fillStyle = '#161616';
  g.font = '700 40px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Side-profile shape (points are [z, y], +z = forward) extruded across the width.
export function extrudeProfile(pts, depth, mat, bevel = 0.045) {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  return new THREE.Mesh(geo, mat);
}

function makeWheelSet(g, tyreR, tyreW, hubR, positions) {
  const tyreGeo = new THREE.CylinderGeometry(tyreR, tyreR, tyreW, 18);
  tyreGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(hubR, hubR, tyreW + 0.008, 14);
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(tyreW + 0.035, hubR * 1.7, hubR * 0.34);
  const capGeo = new THREE.CylinderGeometry(hubR * 0.36, hubR * 0.36, tyreW + 0.055, 10);
  capGeo.rotateZ(Math.PI / 2);
  const tyreMat = new THREE.MeshStandardMaterial({ color: '#141415', roughness: 0.92, metalness: 0 });
  const rimDark = new THREE.MeshStandardMaterial({ color: '#363a3f', metalness: 0.8, roughness: 0.4, envMapIntensity: 0.8 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#b9bec4', metalness: 0.85, roughness: 0.2, envMapIntensity: 1.1 });
  const capMat = new THREE.MeshStandardMaterial({ color: '#555a60', metalness: 0.7, roughness: 0.35 });
  return positions.map(([x, z]) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, tyreR, z);
    g.add(pivot);
    const w = new THREE.Mesh(tyreGeo, tyreMat);
    pivot.add(w);
    w.add(new THREE.Mesh(rimGeo, rimDark));
    const spokes = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.rotation.x = (i / 5) * Math.PI * 2;
      spokes.add(sp);
    }
    spokes.add(new THREE.Mesh(capGeo, capMat));
    w.add(spokes);
    return { pivot, mesh: w };
  });
}

// Original low-poly hatchback. Local forward = +Z, driver side = -X (right-hand drive).
function buildHatchback() {
  const g = new THREE.Group();
  const bodyMat = carPaint('#a8432e');
  const trim = lam('#1c1c1f');
  const plastic = new THREE.MeshStandardMaterial({ color: '#212124', metalness: 0.2, roughness: 0.7, envMapIntensity: 0.5 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#c8ccd1', metalness: 0.9, roughness: 0.18, envMapIntensity: 1.2 });
  const glass = carGlass();
  const lampF = new THREE.MeshBasicMaterial({ color: '#fff0c0' });
  const amber = new THREE.MeshBasicMaterial({ color: '#ffb14a' });
  const lampR = new THREE.MeshBasicMaterial({ color: '#c4372b' });
  const inter = lam('#1a1817'), seatMat = lam('#2a2320');
  const mirrorGlass = new THREE.MeshStandardMaterial({ color: '#9fb6c4', metalness: 0.9, roughness: 0.08, envMapIntensity: 1.2 });

  const B = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); g.add(m); return m;
  };

  // lower body shell (full width, up to the shoulder line)
  const lower = extrudeProfile([
    [-1.78, 0.34], [-1.84, 0.52], [-1.82, 0.76], [-1.70, 0.92],
    [1.64, 0.92], [1.80, 0.80], [1.86, 0.56], [1.76, 0.34],
  ], 1.36, bodyMat, 0.05);
  g.add(lower);

  // narrower tapered cabin sitting on the shoulder line
  const cabin = extrudeProfile([
    [-1.64, 0.92], [-1.56, 1.40], [-1.36, 1.52], [-0.10, 1.55],
    [0.26, 1.49], [0.66, 1.38], [0.98, 0.92],
  ], 1.14, bodyMat, 0.045);
  g.add(cabin);

  // glass: slanted windshield, rear hatch and side windows
  const ws = B(1.0, 0.03, 0.55, glass, 0, 1.2, 0.84); ws.rotation.x = 1.06;
  const rh = B(0.98, 0.03, 0.48, glass, 0, 1.25, -1.48); rh.rotation.x = -1.13;
  for (const s of [-1, 1]) {
    B(0.025, 0.34, 0.56, glass, s * 0.615, 1.2, 0.1);
    B(0.025, 0.34, 0.72, glass, s * 0.615, 1.2, -0.72);
    B(0.032, 0.38, 0.07, trim, s * 0.617, 1.2, -0.33);
    B(0.032, 0.38, 0.09, trim, s * 0.617, 1.2, -1.13);
  }
  // windshield wipers
  for (const s of [-1, 1]) {
    const wip = B(0.34, 0.02, 0.02, trim, s * 0.24, 1.02, 1.07); wip.rotation.z = s * 0.25;
  }

  // wheel arches
  const archGeo = new THREE.TorusGeometry(0.365, 0.052, 6, 16, Math.PI);
  archGeo.rotateY(Math.PI / 2);
  for (const [ax, az] of [[-0.68, 1.1], [0.68, 1.1], [-0.68, -1.15], [0.68, -1.15]]) {
    const arch = new THREE.Mesh(archGeo, plastic);
    arch.position.set(ax, 0.31, az);
    g.add(arch);
  }

  // dark sill, roof rails, bumpers
  B(1.44, 0.14, 2.2, plastic, 0, 0.35, 0);
  B(0.05, 0.05, 1.1, trim, 0.45, 1.58, -0.42);
  B(0.05, 0.05, 1.1, trim, -0.45, 1.58, -0.42);
  B(1.5, 0.2, 0.22, plastic, 0, 0.42, 1.78);
  B(1.5, 0.2, 0.22, plastic, 0, 0.42, -1.83);
  B(1.34, 0.12, 0.1, bodyMat, 0, 0.62, 1.84);
  B(1.34, 0.12, 0.1, bodyMat, 0, 0.62, -1.86);

  // grille, lamps, mirrors, handles, door seams, plates
  B(0.72, 0.15, 0.05, plastic, 0, 0.72, 1.86);
  B(0.66, 0.025, 0.06, chrome, 0, 0.78, 1.865);
  B(0.66, 0.025, 0.06, chrome, 0, 0.68, 1.865);
  for (const s of [-1, 1]) {
    B(0.32, 0.14, 0.06, trim, s * 0.52, 0.8, 1.8);
    B(0.26, 0.1, 0.07, lampF, s * 0.52, 0.8, 1.81);
    B(0.06, 0.1, 0.07, amber, s * 0.73, 0.8, 1.79);
    B(0.3, 0.12, 0.06, trim, s * 0.54, 0.86, -1.82);
    B(0.24, 0.12, 0.07, lampR, s * 0.54, 0.86, -1.825);
    B(0.04, 0.03, 0.1, trim, s * 0.74, 1.0, 0.62);
    const mir = B(0.11, 0.1, 0.06, bodyMat, s * 0.83, 1.01, 0.6); mir.rotation.y = s * 0.25;
    const mg = B(0.08, 0.07, 0.012, mirrorGlass, s * 0.845, 1.01, 0.575); mg.rotation.y = s * 0.25;
    B(0.02, 0.035, 0.15, trim, s * 0.72, 0.94, 0.14);
    B(0.02, 0.035, 0.15, trim, s * 0.72, 0.94, -0.62);
    B(0.012, 0.5, 0.014, trim, s * 0.705, 0.65, 0.5);
    B(0.012, 0.5, 0.014, trim, s * 0.705, 0.65, -0.3);
  }
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTexture('NP 04 B 4471') });
  const pf = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.11), plateMat);
  pf.position.set(0, 0.5, 1.9); g.add(pf);
  const pr = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.11), plateMat);
  pr.position.set(0, 0.62, -1.925); pr.rotation.y = Math.PI; g.add(pr);

  // interior silhouettes (seats, dash, steering wheel)
  B(1.0, 0.04, 1.7, inter, 0, 0.94, -0.3);
  B(1.02, 0.16, 0.3, inter, 0, 1.0, 0.52);
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.022, 6, 14), inter);
  sw.position.set(-0.3, 1.08, 0.36); sw.rotation.x = 1.15; g.add(sw);
  for (const s of [-1, 1]) {
    const back = B(0.42, 0.46, 0.08, seatMat, s * 0.27, 1.08, -0.34); back.rotation.x = -0.16;
    B(0.4, 0.1, 0.42, seatMat, s * 0.27, 0.93, -0.24);
  }
  B(0.94, 0.42, 0.08, seatMat, 0, 1.06, -1.04);
  // antenna + exhaust
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.55, 5), trim);
  ant.position.set(-0.42, 1.85, -1.3); ant.rotation.x = -0.35; g.add(ant);
  const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.16, 8), chrome);
  ex.rotation.x = Math.PI / 2; ex.position.set(0.5, 0.35, -1.9); g.add(ex);

  // wheels: axle along X, so rotation.x spins them
  const wheels = makeWheelSet(g, 0.31, 0.21, 0.185, [[-0.68, 1.1], [0.68, 1.1], [-0.68, -1.15], [0.68, -1.15]]);

  return { group: g, front: [wheels[0].pivot, wheels[1].pivot], spins: wheels.map((w) => w.mesh), paintMat: bodyMat };
}

// Original low-poly auto-rickshaw (lighter than the hatchback). Local forward = +Z.
// Single front wheel, two rear wheels.
export function buildAuto() {
  const g = new THREE.Group();
  const green = carPaint('#1f7d4b', 0.36, 0.35), yellow = carPaint('#e5b722', 0.42, 0.25);
  const dark = lam('#232325'), seatM = lam('#3c2e2a');
  const glass = carGlass();
  const lampF = new THREE.MeshBasicMaterial({ color: '#ffe9a8' });
  const lampR = new THREE.MeshBasicMaterial({ color: '#c43b2c' });

  const B = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); g.add(m); return m;
  };

  // green rear tub + sculpted yellow nose
  const tub = extrudeProfile([
    [-1.19, 0.42], [-1.21, 0.8], [-1.15, 1.26], [0.12, 1.26], [0.12, 0.42],
  ], 1.12, green, 0.04);
  g.add(tub);
  const nose = extrudeProfile([
    [0.5, 0.42], [1.2, 0.5], [1.28, 0.76], [1.16, 0.96], [0.66, 1.02], [0.5, 0.86],
  ], 0.96, green, 0.04);
  g.add(nose);
  B(1.04, 0.12, 2.1, dark, 0, 0.42, 0.05);              // floor pan

  // yellow canopy roof with a small front visor
  B(1.24, 0.09, 2.02, yellow, 0, 1.74, -0.14);
  const visor = B(1.16, 0.07, 0.34, yellow, 0, 1.68, 0.86); visor.rotation.x = 0.24;
  B(1.12, 0.05, 1.9, dark, 0, 1.68, -0.14);             // canopy underside

  // pillars + windshield frame
  for (const s of [-1, 1]) {
    B(0.05, 0.5, 0.06, dark, s * 0.53, 1.38, 0.56);
    B(0.05, 0.5, 0.06, dark, s * 0.5, 1.38, -1.06);
    B(0.04, 0.36, 0.04, dark, s * 0.5, 1.4, -0.3);
  }
  const ws = B(0.92, 0.52, 0.03, glass, 0, 1.38, 0.64); ws.rotation.x = -0.28;

  // rear panel with lamps + plate, front details
  B(1.02, 0.46, 0.05, dark, 0, 1.06, -1.22);
  B(0.16, 0.1, 0.04, lampR, -0.36, 0.92, -1.25);
  B(0.16, 0.1, 0.04, lampR, 0.36, 0.92, -1.25);
  const headRim = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.06, 12), dark);
  headRim.rotation.x = Math.PI / 2; headRim.position.set(0, 0.84, 1.27); g.add(headRim);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), lampF);
  head.position.set(0, 0.84, 1.28); g.add(head);
  B(0.42, 0.12, 0.03, lam('#e8e2cf'), 0, 0.56, 1.31);
  B(0.96, 0.12, 0.16, dark, 0, 0.46, 1.26);             // front bumper
  // handlebar + mirrors
  B(0.62, 0.04, 0.04, dark, 0, 1.06, 0.78);
  for (const s of [-1, 1]) {
    B(0.02, 0.16, 0.02, dark, s * 0.56, 1.16, 0.78);
    B(0.1, 0.08, 0.03, dark, s * 0.62, 1.26, 0.78);
  }
  // passenger bench + driver seat
  B(0.92, 0.14, 0.52, seatM, 0, 0.94, -0.6);
  B(0.92, 0.46, 0.1, seatM, 0, 1.22, -0.92);
  B(0.46, 0.12, 0.36, seatM, 0, 0.9, 0.36);
  B(0.4, 0.22, 0.3, dark, 0, 1.0, 0.98);                // meter / dash block

  const wheels = makeWheelSet(g, 0.24, 0.15, 0.14, [[0, 0.92], [-0.5, -0.78], [0.5, -0.78]]);

  return {
    group: g,
    front: [wheels[0].pivot],
    spins: wheels.map((w) => w.mesh),
    paintMat: green,
    circles: AUTO_CIRCLES,
    radius: AUTO_R,
    phys: AUTO_PHYS,
    wheelR: 0.24,
    halfLen: 1.25,
    isAuto: true,
  };
}

// Four-door sedan (larger, heavier than the hatchback). Local forward = +Z.
export const SEDAN_CIRCLES = [-1.35, 0, 1.35];
export const SEDAN_R = 0.84;
const SEDAN_PHYS = {
  maxF: 10.2, maxR: 4.0, acc: 6.4, brk: 15, wb: 2.62,
  lockLow: 0.56, lockHigh: 0.34, steerRate: 7, doorZ: 0.12,
};
export function buildSedan() {
  const g = new THREE.Group();
  const bodyMat = carPaint('#3e4f5c');
  const trim = lam('#1c1c1f');
  const plastic = new THREE.MeshStandardMaterial({ color: '#212124', metalness: 0.2, roughness: 0.7, envMapIntensity: 0.5 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#c8ccd1', metalness: 0.9, roughness: 0.18, envMapIntensity: 1.2 });
  const glass = carGlass();
  const lampF = new THREE.MeshBasicMaterial({ color: '#fff0c0' });
  const lampR = new THREE.MeshBasicMaterial({ color: '#c4372b' });
  const inter = lam('#1a1817'), seatMat = lam('#2a2320');

  const B = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); g.add(m); return m;
  };

  // long three-box saloon body
  const lower = extrudeProfile([
    [-2.16, 0.34], [-2.22, 0.54], [-2.20, 0.80], [-2.04, 0.90],
    [1.92, 0.90], [2.14, 0.80], [2.22, 0.58], [2.14, 0.34],
  ], 1.44, bodyMat, 0.05);
  g.add(lower);
  const cabin = extrudeProfile([
    [-1.68, 0.90], [-1.46, 1.42], [-1.20, 1.52], [-0.10, 1.53],
    [0.32, 1.46], [0.76, 1.34], [0.94, 0.90],
  ], 1.18, bodyMat, 0.045);
  g.add(cabin);

  // glass
  const ws = B(1.04, 0.03, 0.82, glass, 0, 1.18, 0.63); ws.rotation.x = 0.735;
  const rw = B(1.04, 0.03, 0.52, glass, 0, 1.16, -1.56); rw.rotation.x = -1.2;
  for (const s of [-1, 1]) {
    B(0.025, 0.34, 0.52, glass, s * 0.635, 1.19, 0.14);
    B(0.025, 0.34, 0.58, glass, s * 0.635, 1.19, -0.66);
    B(0.032, 0.38, 0.07, trim, s * 0.637, 1.19, -0.24);
    B(0.032, 0.38, 0.09, trim, s * 0.637, 1.19, -1.14);
  }
  // wheel arches
  const archGeo = new THREE.TorusGeometry(0.385, 0.052, 6, 16, Math.PI);
  archGeo.rotateY(Math.PI / 2);
  for (const [ax, az] of [[-0.7, 1.38], [0.7, 1.38], [-0.7, -1.42], [0.7, -1.42]]) {
    const arch = new THREE.Mesh(archGeo, plastic);
    arch.position.set(ax, 0.33, az);
    g.add(arch);
  }

  // sills, bumpers, chrome trims
  B(1.5, 0.14, 2.6, plastic, 0, 0.35, 0);
  B(1.56, 0.2, 0.22, plastic, 0, 0.43, 2.14);
  B(1.56, 0.2, 0.22, plastic, 0, 0.43, -2.16);
  B(1.4, 0.12, 0.1, bodyMat, 0, 0.64, 2.2);
  B(1.4, 0.12, 0.1, bodyMat, 0, 0.64, -2.22);
  B(1.1, 0.03, 0.05, chrome, 0, 0.9, -2.22);
  B(0.9, 0.12, 0.05, plastic, 0, 0.72, 2.22);
  for (let i = 0; i < 3; i++) B(0.84, 0.022, 0.06, chrome, 0, 0.68 + i * 0.045, 2.225);
  for (const s of [-1, 1]) {
    B(0.34, 0.14, 0.06, trim, s * 0.56, 0.79, 2.15);
    B(0.28, 0.1, 0.07, lampF, s * 0.56, 0.79, 2.16);
    B(0.4, 0.11, 0.06, trim, s * 0.52, 0.84, -2.18);
    B(0.34, 0.11, 0.07, lampR, s * 0.52, 0.84, -2.18);
    B(0.04, 0.03, 0.1, trim, s * 0.78, 0.99, 0.66);
    const mir = B(0.11, 0.1, 0.06, bodyMat, s * 0.87, 1.0, 0.64); mir.rotation.y = s * 0.25;
    B(0.02, 0.035, 0.15, chrome, s * 0.76, 0.93, 0.14);
    B(0.02, 0.035, 0.15, chrome, s * 0.76, 0.93, -0.62);
    for (const dz of [0.86, -0.16, -1.2]) B(0.012, 0.5, 0.014, trim, s * 0.75, 0.63, dz);
  }
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTexture('NP 07 C 3190') });
  const pf = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.11), plateMat);
  pf.position.set(0, 0.5, 2.27); g.add(pf);
  const pr = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.11), plateMat);
  pr.position.set(0, 0.55, -2.28); pr.rotation.y = Math.PI; g.add(pr);

  // interior silhouettes
  B(1.06, 0.04, 1.9, inter, 0, 0.92, -0.3);
  B(1.06, 0.16, 0.3, inter, 0, 0.98, 0.58);
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.022, 6, 14), inter);
  sw.position.set(-0.31, 1.06, 0.4); sw.rotation.x = 1.15; g.add(sw);
  for (const s of [-1, 1]) {
    const back = B(0.42, 0.46, 0.08, seatMat, s * 0.28, 1.06, -0.3); back.rotation.x = -0.16;
    B(0.4, 0.1, 0.42, seatMat, s * 0.28, 0.91, -0.2);
  }
  B(0.98, 0.42, 0.08, seatMat, 0, 1.04, -1.08);
  const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.16, 8), chrome);
  ex.rotation.x = Math.PI / 2; ex.position.set(0.52, 0.35, -2.24); g.add(ex);

  const wheels = makeWheelSet(g, 0.33, 0.22, 0.198, [[-0.7, 1.38], [0.7, 1.38], [-0.7, -1.42], [0.7, -1.42]]);

  return {
    group: g,
    front: [wheels[0].pivot, wheels[1].pivot],
    spins: wheels.map((w) => w.mesh),
    circles: SEDAN_CIRCLES,
    radius: SEDAN_R,
    phys: SEDAN_PHYS,
    wheelR: 0.33,
    halfLen: 2.15,
    paintMat: bodyMat,
  };
}

export const AUTO_CIRCLES = [-0.68, 0.68];
export const AUTO_R = 0.62;
const AUTO_PHYS = {
  maxF: 7.4, maxR: 3.0, acc: 8.6, brk: 14, wb: 1.65,
  lockLow: 0.78, lockHigh: 0.5, steerRate: 10, doorZ: 0.32,
};

export const CAR_CIRCLES = [-1.05, 0, 1.05]; // collision circle offsets along the car's length
export const CAR_R = 0.8;
const WHEEL_R = 0.31;
const CAR_PHYS = {
  maxF: 11, maxR: 4.2, acc: 7.0, brk: 16, wb: 2.3,
  lockLow: 0.58, lockHigh: 0.36, steerRate: 7, doorZ: 0.05,
};

export class Vehicle {
  constructor(scene, x, z, heading, world, model) {
    const built = model || buildHatchback();
    this.model = built.group;
    this.front = built.front;
    this.spins = built.spins;
    this.circles = built.circles || CAR_CIRCLES;
    this.radius = built.radius || CAR_R;
    this.phys = built.phys || CAR_PHYS;
    this.wheelR = built.wheelR || WHEEL_R;
    this.halfLen = built.halfLen || 1.8;
    this.isAuto = !!built.isAuto;
    this.paintMat = built.paintMat || null;
    scene.add(this.model);
    enableShadows(this.model);

    // soft contact shadow under the vehicle
    const sh = makeBlobShadow(1, 0.55);
    sh.position.set(0, 0.035, 0);
    sh.scale.set(this.radius + 0.5, this.halfLen + 0.45, 1);
    this.model.add(sh);

    this.x = x; this.z = z;
    this.y = world.groundHeight(x, z);
    this.heading = heading;
    this.v = 0;
    this.steer = 0;
    this.spin = 0;
    this.tiltX = 0; this.tiltZ = 0; this.aSm = 0;
    this.scene = scene;

    // damage / engine trouble (enabled for Arjun's vehicles by main)
    this.damageable = false;
    this.damage = 0;        // 0..100
    this.stallT = 0;        // engine cut-out timer at full damage
    this.dmgCd = 0;
    this.smokePool = null;
    this.smokeT = 0;

    this.pose();
  }

  pose() {
    this.model.position.set(this.x, this.y, this.z);
    this.model.rotation.order = 'YXZ';
    this.model.rotation.y = this.heading;
    this.model.rotation.x = this.tiltX || 0;
    this.model.rotation.z = this.tiltZ || 0;
  }

  // local (x, z) -> world
  toWorld(lx, lz) {
    const c = Math.cos(this.heading), s = Math.sin(this.heading);
    return { x: this.x + lx * c + lz * s, z: this.z - lx * s + lz * c };
  }

  doorPoint() { return this.toWorld(-(this.radius + 0.15), this.phys.doorZ); }

  doorDist(px, pz) {
    const d = this.doorPoint();
    return Math.hypot(px - d.x, pz - d.z);
  }

  nearDoor(px, pz) {
    return this.doorDist(px, pz) < 1.7;
  }

  // First free spot outside the vehicle (driver side preferred)
  exitPoint(world) {
    const side = this.radius + 0.65;
    const end = this.circles[this.circles.length - 1] + this.radius + 0.47;
    const cands = [[-side, 0.05], [side, 0.05], [0, -end], [0, end]];
    for (const [lx, lz] of cands) {
      const p = this.toWorld(lx, lz);
      if (Math.abs(p.x) > 33.0 || Math.abs(p.z) > 21.2) continue;
      const [rx, rz] = resolveCircle(p.x, p.z, 0.36, world, 0);
      if (Math.hypot(rx - p.x, rz - p.z) > 0.02) continue; // something solid there
      let clear = true;
      for (const off of this.circles) {
        const c = this.toWorld(0, off);
        if (Math.hypot(p.x - c.x, p.z - c.z) < this.radius + 0.36 + 0.04) { clear = false; break; }
      }
      if (clear) return p;
    }
    return this.toWorld(-side, 0.05);
  }

  // Keep Arjun from walking through the vehicle while on foot
  blockPlayer(player) {
    for (const off of this.circles) {
      const c = this.toWorld(0, off);
      const dx = player.x - c.x, dz = player.z - c.z;
      const min = this.radius + player.radius;
      const d = Math.hypot(dx, dz);
      if (d >= min) continue;
      if (d < 1e-4) {
        player.x = c.x - Math.cos(this.heading) * min;
        player.z = c.z + Math.sin(this.heading) * min;
      } else {
        player.x = c.x + dx / d * min;
        player.z = c.z + dz / d * min;
      }
    }
  }

  // ctrl: { throttle: -1..1, steer: -1..1 (+right), handbrake: bool }
  update(dt, ctrl, world) {
    const P = this.phys;
    let th = Math.max(-1, Math.min(1, ctrl.throttle));
    const st = Math.max(-1, Math.min(1, ctrl.steer));
    const prevV = this.v;
    let v = this.v;

    // engine cut-out after full damage: no throttle for a few seconds, then it restarts
    if (this.stallT > 0) {
      this.stallT = Math.max(0, this.stallT - dt);
      th = 0;
    }
    this.dmgCd = Math.max(0, this.dmgCd - dt);
    // top speed drops as damage grows
    const maxF = P.maxF * (1 - 0.55 * (this.damage / 100));

    if (ctrl.handbrake) {
      const d = 22 * dt;
      if (v > 0) v = Math.max(0, v - d);
      else if (v < 0) v = Math.min(0, v + d);
    } else if (th > 0.05) {
      if (v < -0.3) v = Math.min(0, v + P.brk * th * dt);          // braking out of reverse
      else v = Math.min(maxF, v + P.acc * th * dt);
    } else if (th < -0.05) {
      if (v > 0.3) v = Math.max(0, v + P.brk * th * dt);           // brake from forward
      else v = Math.max(-P.maxR, v + P.acc * 0.7 * th * dt);       // reverse
    } else {
      const d = (1.8 + Math.abs(v) * 0.28) * dt;                 // coast drag
      if (v > 0) v = Math.max(0, v - d);
      else if (v < 0) v = Math.min(0, v + d);
    }
    if (v > maxF) v = Math.max(maxF, v - 3.5 * dt);

    // steering angle: less lock at high speed
    const frac = Math.min(1, Math.abs(v) / P.maxF);
    const steerTarget = st * (P.lockLow - (P.lockLow - P.lockHigh) * frac);
    this.steer += (steerTarget - this.steer) * Math.min(1, P.steerRate * dt);

    if (Math.abs(v) > 0.05) {
      this.heading -= (v / P.wb) * Math.tan(this.steer) * dt;
    }

    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    let nx = this.x + fx * v * dt;
    let nz = this.z + fz * v * dt;
    let hit = false;
    const impact = Math.abs(v);

    // collision: circles along the vehicle's length against world boxes
    for (const off of this.circles) {
      const cx = nx + fx * off, cz = nz + fz * off;
      const [rx, rz] = resolveCircle(cx, cz, this.radius, world, this.y);
      if (rx !== cx || rz !== cz) { nx += rx - cx; nz += rz - cz; hit = true; }
    }

    const bx = Math.max(-33.0, Math.min(33.0, nx));
    const bz = Math.max(-21.2, Math.min(21.2, nz));
    if (bx !== nx || bz !== nz) { nx = bx; nz = bz; hit = true; }

    if (hit) {
      // hitting a wall, pole or prop above a modest speed raises the damage value
      if (this.damageable && impact > 3.0 && this.dmgCd <= 0) {
        this.applyDamage(Math.min(45, Math.round((impact - 2.5) * 4.5)));
      }
      v = impact > 1.2 ? -v * 0.2 : 0; // small bounce, no body deformation
    }

    this.x = nx; this.z = nz; this.v = v;

    const gy = world.groundHeight(this.x, this.z);
    this.y += (gy - this.y) * Math.min(1, 10 * dt);

    this.spin += (v * dt) / this.wheelR;
    for (const w of this.spins) w.rotation.x = this.spin;
    for (const p of this.front) p.rotation.y = -this.steer;

    // subtle suspension feel: pitch under acceleration/braking, roll in turns
    const accel = dt > 0 ? (v - prevV) / dt : 0;
    this.aSm += (accel - this.aSm) * Math.min(1, 6 * dt);
    const tx = Math.max(-0.025, Math.min(0.025, -this.aSm * 0.0028));
    const tz = Math.max(-0.04, Math.min(0.04, -this.steer * v * 0.011));
    this.tiltX += (tx - this.tiltX) * Math.min(1, 7 * dt);
    this.tiltZ += (tz - this.tiltZ) * Math.min(1, 7 * dt);
    this.pose();
  }

  applyDamage(amount) {
    if (!this.damageable || amount <= 0) return;
    this.damage = Math.min(100, this.damage + amount);
    this.dmgCd = 0.4;
    if (this.damage >= 100 && this.stallT <= 0) this.stallT = 4;
  }

  _ensureSmoke() {
    if (this.smokePool) return;
    this.smokePool = [];
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#7b7e82', transparent: true, opacity: 0, depthWrite: false });
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), mat);
      m.visible = false;
      m.renderOrder = 2;
      this.scene.add(m);
      this.smokePool.push({ mesh: m, mat, life: 0, maxLife: 1.1, vx: 0, vy: 0, vz: 0 });
    }
    this.smokeT = 0;
  }

  // Gray engine smoke from the bonnet once damage is above half, while driven.
  updateSmoke(dt, engineOn) {
    if (engineOn && this.damageable && this.damage > 50) {
      this._ensureSmoke();
      this.smokeT -= dt;
      if (this.smokeT <= 0) {
        this.smokeT = 0.2;
        let puff = null;
        for (const p of this.smokePool) { if (p.life <= 0) { puff = p; break; } }
        if (puff) {
          const hp = this.toWorld(0, this.halfLen * 0.5);
          puff.mesh.position.set(
            hp.x + (Math.random() - 0.5) * 0.12,
            this.y + 0.92,
            hp.z + (Math.random() - 0.5) * 0.12
          );
          puff.life = puff.maxLife;
          puff.vx = -0.15 + (Math.random() - 0.5) * 0.25;
          puff.vy = 0.85 + Math.random() * 0.35;
          puff.vz = 0.1 + (Math.random() - 0.5) * 0.25;
          puff.mesh.visible = true;
          puff.mesh.scale.setScalar(0.55);
        }
      }
    }
    if (!this.smokePool) return;
    for (const p of this.smokePool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; p.mat.opacity = 0; continue; }
      const k = 1 - p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(0.55 + k * 1.15);
      p.mat.opacity = 0.42 * (1 - k);
    }
  }
}
