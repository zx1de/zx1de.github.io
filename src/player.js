import * as THREE from '../vendor/three.module.min.js';
import { makeBlobShadow } from './fx.js';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);

const COL = {
  skin: 0x9a6a4a, hair: 0x1b1410, beard: 0x241a12,
  shirt: 0x2b3d6b, trousers: 0x4b4c52, shoe: 0x1f1f22,
  eye: 0x120c08,
};

// Weapon stats: pistol (default) and the one-time desi revolver from Sharma Store
export const WEAPONS = {
  pistol: { name: 'COMPACT PISTOL', mag: 8, damage: 25, fireCd: 0.32, fireDur: 0.16 },
  revolver: { name: 'DESI REVOLVER', mag: 6, damage: 45, fireCd: 0.62, fireDur: 0.24 },
};

// Original low-poly country-made revolver (barrel along arm-local -Y, like the pistol)
function buildRevolver() {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#3a3d42', metalness: 0.85, roughness: 0.35, envMapIntensity: 0.9 });
  const steelDark = new THREE.MeshStandardMaterial({ color: '#23252a', metalness: 0.75, roughness: 0.45, envMapIntensity: 0.7 });
  const wood = new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: 0.75, metalness: 0 });
  const B = (w, h, d, m, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z); g.add(mesh); return mesh;
  };
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.27, 8), steel);
  barrel.position.set(0, -0.19, 0.034); g.add(barrel);
  const barrelTip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.03, 8), steelDark);
  barrelTip.position.set(0, -0.32, 0.034); g.add(barrelTip);
  const underBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.21, 6), steelDark);
  underBarrel.position.set(0, -0.19, 0.004); g.add(underBarrel);
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.095, 8), steel);
  cylinder.position.set(0, -0.07, 0.028); g.add(cylinder);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const flute = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.088, 0.011), steelDark);
    flute.position.set(Math.cos(a) * 0.052, -0.07, 0.028 + Math.sin(a) * 0.052);
    g.add(flute);
  }
  B(0.046, 0.14, 0.05, steelDark, 0, 0.01, 0.02);            // frame
  const grip = B(0.045, 0.14, 0.06, wood, 0, 0.08, -0.015); grip.rotation.x = 0.4;
  B(0.016, 0.035, 0.02, steelDark, 0, 0.075, 0.048);         // hammer
  B(0.012, 0.035, 0.012, steel, 0, 0.0, 0.055);              // trigger
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.006, 5, 8), steelDark);
  guard.position.set(0, -0.02, 0.032); guard.rotation.y = Math.PI / 2; g.add(guard);
  return g;
}

// Arjun Rathore — original hero model: smooth lathe torso, capsule limbs, detailed face.
function buildArjun() {
  const g = new THREE.Group();
  g.rotation.order = 'YXZ'; // yaw first, then forward lean
  const mat = (c, rough = 0.86, metal = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
  const skin = mat(COL.skin, 0.72), shirt = mat(COL.shirt, 0.9), trousers = mat(COL.trousers, 0.92);
  const hair = mat(COL.hair, 0.92), beard = mat(COL.beard, 0.92), shoe = mat(COL.shoe, 0.55);
  const sole = mat('#6d6a62', 0.8), belt = mat('#2b2620', 0.7), trim = mat('#22304f', 0.9);
  const lip = mat('#7c4f3a', 0.7), eyeWhite = mat('#e9e2d4', 0.45), iris = mat('#20160f', 0.35);
  const brass = mat('#c9a54a', 0.35, 0.7);

  const capsule = (r, len, m, radial = 10) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, radial), m);
  const cyl = (rt, rb, h, m, seg = 12) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  const ball = (r, m, ws = 10, hs = 8) => new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m);
  const lathe = (pts, m, seg = 14) => {
    const geo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
    return new THREE.Mesh(geo, m);
  };

  // legs, pivot at hip (y = 0.90)
  const makeLeg = (side) => {
    const p = new THREE.Group();
    p.position.set(side * 0.11, 0.90, 0);
    const thigh = capsule(0.083, 0.26, trousers, 10); thigh.position.y = -0.19; p.add(thigh);
    const shin = capsule(0.068, 0.28, trousers, 10); shin.position.y = -0.55; p.add(shin);
    if (side > 0) {
      const pocket = box(0.02, 0.13, 0.12, trim); pocket.position.set(side * 0.085, -0.22, 0.01); p.add(pocket);
    }
    const ankle = box(0.125, 0.09, 0.16, trousers); ankle.position.set(0, -0.735, 0); p.add(ankle);
    const shBody = box(0.135, 0.085, 0.27, shoe); shBody.position.set(0, -0.845, 0.055); p.add(shBody);
    const shToe = ball(0.062, shoe, 8, 6); shToe.scale.set(1.05, 0.62, 1.1); shToe.position.set(0, -0.86, 0.17); p.add(shToe);
    const shSole = box(0.14, 0.025, 0.3, sole); shSole.position.set(0, -0.893, 0.06); p.add(shSole);
    for (let i = 0; i < 2; i++) {
      const lace = box(0.07, 0.012, 0.012, sole);
      lace.position.set(0, -0.8 + i * 0.02, 0.11 + i * 0.03); p.add(lace);
    }
    g.add(p);
    return p;
  };
  const legL = makeLeg(-1), legR = makeLeg(1);

  // hips + belt + smooth shirt torso
  const hips = lathe([[0, 0.845], [0.16, 0.85], [0.183, 0.92], [0.176, 1.0], [0, 1.005]], trousers, 14);
  hips.scale.z = 0.64; g.add(hips);
  const beltM = lathe([[0.184, 0.965], [0.19, 0.995], [0.184, 1.02]], belt, 14);
  beltM.scale.z = 0.66; g.add(beltM);
  const buckle = box(0.06, 0.045, 0.02, brass); buckle.position.set(0, 1.0, 0.125); g.add(buckle);

  const torso = lathe([
    [0.0, 1.0], [0.17, 1.005], [0.188, 1.09], [0.205, 1.23],
    [0.236, 1.35], [0.228, 1.42], [0.145, 1.475], [0.0, 1.49],
  ], shirt, 16);
  torso.scale.z = 0.64; g.add(torso);
  const placket = box(0.026, 0.42, 0.018, trim); placket.position.set(0, 1.22, 0.142); g.add(placket);
  for (let i = 0; i < 4; i++) {
    const btn = ball(0.011, trim, 6, 5); btn.position.set(0, 1.07 + i * 0.11, 0.152); g.add(btn);
  }
  const pocket = box(0.09, 0.085, 0.016, trim); pocket.position.set(-0.115, 1.31, 0.128); g.add(pocket);

  // arms, pivot at shoulder (y = 1.42)
  const makeArm = (side) => {
    const p = new THREE.Group();
    p.position.set(side * 0.28, 1.42, 0);
    const sleeve = capsule(0.068, 0.12, shirt, 10); sleeve.position.y = -0.13; p.add(sleeve);
    const cuff = cyl(0.073, 0.07, 0.055, shirt, 10); cuff.position.y = -0.26; p.add(cuff);
    const fore = capsule(0.052, 0.21, skin, 10); fore.position.y = -0.42; p.add(fore);
    const hand = ball(0.057, skin, 9, 7); hand.scale.set(0.92, 1.12, 0.72); hand.position.y = -0.615; p.add(hand);
    const thumb = capsule(0.018, 0.045, skin, 6); thumb.position.set(-side * 0.04, -0.6, 0.035); thumb.rotation.z = side * 0.7; p.add(thumb);
    p.rotation.z = side * 0.055;
    g.add(p);
    return p;
  };
  const armL = makeArm(-1), armR = makeArm(1);

  // pistol in the right hand (barrel along arm-local -Y, so it points forward when the arm is raised)
  const gun = new THREE.Group();
  const grip = box(0.042, 0.10, 0.05, mat('#3d2b1c', 0.7)); grip.position.set(0, -0.01, 0.005); gun.add(grip);
  const slide = box(0.044, 0.22, 0.052, mat('#2c2e33', 0.4, 0.7)); slide.position.set(0, -0.15, 0.032); gun.add(slide);
  const muzzle = box(0.03, 0.03, 0.03, mat('#18191c', 0.5, 0.6)); muzzle.position.set(0, -0.27, 0.032); gun.add(muzzle);
  gun.position.set(0, -0.63, 0.03);
  armR.add(gun);

  // neck + collar + head
  const neck = cyl(0.055, 0.064, 0.12, skin, 10); neck.position.y = 1.52; g.add(neck);
  const collarL = box(0.075, 0.06, 0.03, trim); collarL.position.set(-0.055, 1.485, 0.1); collarL.rotation.z = 0.5; collarL.rotation.y = 0.4; g.add(collarL);
  const collarR = box(0.075, 0.06, 0.03, trim); collarR.position.set(0.055, 1.485, 0.1); collarR.rotation.z = -0.5; collarR.rotation.y = -0.4; g.add(collarR);
  const collarBack = cyl(0.092, 0.104, 0.06, trim, 12); collarBack.scale.z = 0.82; collarBack.position.y = 1.495; g.add(collarBack);

  const head = new THREE.Group();
  head.position.y = 1.64;

  const skull = ball(0.132, skin, 16, 12);
  skull.scale.set(0.9, 1.08, 0.96); head.add(skull);
  const jaw = ball(0.098, skin, 12, 9); jaw.scale.set(0.94, 0.78, 0.94); jaw.position.set(0, -0.055, 0.012); head.add(jaw);
  const chin = ball(0.048, skin, 8, 6); chin.scale.set(1.1, 0.8, 0.9); chin.position.set(0, -0.115, 0.052); head.add(chin);

  const hairMesh = ball(0.137, hair, 16, 10);
  hairMesh.scale.set(0.96, 0.82, 1.0); hairMesh.position.set(0, 0.08, -0.012); head.add(hairMesh);
  const quiff = ball(0.07, hair, 10, 7); quiff.scale.set(1.5, 0.6, 0.88); quiff.position.set(0.01, 0.14, 0.035); head.add(quiff);
  const quiff2 = ball(0.05, hair, 8, 6); quiff2.scale.set(1.2, 0.6, 0.9); quiff2.position.set(-0.06, 0.13, 0.05); head.add(quiff2);
  for (const s of [-1, 1]) {
    const side = box(0.024, 0.11, 0.09, hair); side.position.set(s * 0.116, 0.04, -0.02); head.add(side);
  }
  const beardMesh = ball(0.13, beard, 16, 10);
  beardMesh.scale.set(0.92, 0.62, 0.96); beardMesh.position.set(0, -0.075, 0.015); head.add(beardMesh);
  const moustache = box(0.1, 0.025, 0.03, beard); moustache.position.set(0, -0.048, 0.124); moustache.rotation.x = 0.15; head.add(moustache);
  const lowerLip = box(0.062, 0.018, 0.022, lip); lowerLip.position.set(0, -0.085, 0.12); head.add(lowerLip);

  [-1, 1].forEach((s) => {
    const ear = ball(0.032, skin, 8, 6); ear.scale.set(0.55, 1, 0.8); ear.position.set(s * 0.124, 0.0, -0.005); head.add(ear);
    const white = ball(0.025, eyeWhite, 8, 6); white.scale.set(1.15, 0.62, 0.5); white.position.set(s * 0.05, 0.03, 0.112); head.add(white);
    const ir = ball(0.012, iris, 6, 5); ir.position.set(s * 0.05, 0.03, 0.127); head.add(ir);
    const brow = box(0.06, 0.015, 0.024, hair); brow.position.set(s * 0.05, 0.07, 0.118); brow.rotation.z = -s * 0.14; head.add(brow);
  });
  const noseBridge = box(0.03, 0.055, 0.04, skin); noseBridge.position.set(0, 0.015, 0.128); head.add(noseBridge);
  const noseTip = ball(0.026, skin, 8, 6); noseTip.scale.set(1, 0.8, 1); noseTip.position.set(0, -0.018, 0.137); head.add(noseTip);

  g.add(head);
  return { group: g, legL, legR, armL, armR, head, gun, shirtMat: shirt, trousersMat: trousers };
}

export function resolveCircle(px, pz, r, world, py) {
  const cols = world.colliders;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (c.y1 < py + 0.25 || c.y0 > py + 1.65) continue; // outside body height
      const nx = Math.max(c.x0, Math.min(px, c.x1));
      const nz = Math.max(c.z0, Math.min(pz, c.z1));
      const dx = px - nx, dz = pz - nz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        px = nx + dx / d * r; pz = nz + dz / d * r;
      } else {
        const l = px - c.x0, rr = c.x1 - px, t = pz - c.z0, b = c.z1 - pz;
        const m = Math.min(l, rr, t, b);
        if (m === l) px = c.x0 - r;
        else if (m === rr) px = c.x1 + r;
        else if (m === t) pz = c.z0 - r;
        else pz = c.z1 + r;
      }
    }
  }
  return [px, pz];
}

export class Player {
  constructor(scene) {
    const built = buildArjun();
    this.model = built.group;
    this.legL = built.legL; this.legR = built.legR;
    this.armL = built.armL; this.armR = built.armR;
    this.gun = built.gun;
    this.revolverGun = buildRevolver();
    this.revolverGun.position.set(0, -0.63, 0.03);
    this.revolverGun.visible = false;
    this.armR.add(this.revolverGun);
    this.shirtMat = built.shirtMat;
    this.trousersMat = built.trousersMat;
    scene.add(this.model);

    // raincoat layer: muted low-poly poncho + shoulder cover + hood (shown only in heavy rain)
    this.raincoat = new THREE.Group();
    const rainMat = new THREE.MeshStandardMaterial({
      color: '#556457', roughness: 0.5, metalness: 0.05, envMapIntensity: 0.35, side: THREE.DoubleSide,
    });
    const rainDark = new THREE.MeshStandardMaterial({
      color: '#3d4a40', roughness: 0.58, metalness: 0.05, envMapIntensity: 0.35, side: THREE.DoubleSide,
    });
    const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.335, 0.5, 12, 1, true), rainMat);
    coat.scale.z = 0.72; coat.position.y = 1.23; this.raincoat.add(coat);
    const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.345, 0.16, 12, 1, true), rainDark);
    shoulders.scale.z = 0.74; shoulders.position.y = 1.42; this.raincoat.add(shoulders);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.195, 0.08, 10, 1, true), rainDark);
    collar.scale.z = 0.8; collar.position.y = 1.495; this.raincoat.add(collar);
    const placket = box(0.05, 0.5, 0.02, rainDark); placket.position.set(0, 1.23, 0.185); this.raincoat.add(placket);
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.345, 0.05, 12, 1, true), rainDark);
    hem.scale.z = 0.72; hem.position.y = 0.995; this.raincoat.add(hem);
    // hood: top dome, back flap, side flaps and a small peak (face stays visible)
    const hoodTop = new THREE.Mesh(new THREE.SphereGeometry(0.158, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), rainMat);
    hoodTop.scale.set(1.02, 0.98, 1.08); hoodTop.position.set(0, 1.67, -0.012); this.raincoat.add(hoodTop);
    const hoodBack = box(0.27, 0.24, 0.035, rainMat); hoodBack.position.set(0, 1.63, -0.105); this.raincoat.add(hoodBack);
    for (const s of [-1, 1]) {
      const side = box(0.035, 0.22, 0.15, rainMat); side.position.set(s * 0.112, 1.63, -0.02); this.raincoat.add(side);
    }
    const peak = box(0.24, 0.025, 0.12, rainDark); peak.position.set(0, 1.76, 0.115); peak.rotation.x = 0.2; this.raincoat.add(peak);
    this.raincoat.visible = false;
    this.model.add(this.raincoat);

    // contact shadow kept flat on the ground (not parented, so falls/dodges stay grounded)
    this.shadow = makeBlobShadow(0.58, 0.55);
    scene.add(this.shadow);

    this.radius = 0.34;
    this.WALK = 2.3;
    this.RUN = 5.3;
    this.x = 0; this.y = 0; this.z = 0;
    this.vx = 0; this.vz = 0; this.vy = 0;
    this.grounded = true;
    this.rotY = 0;
    this.phase = 0;
    this.time = 0;

    // combat state
    this.maxHp = 100;
    this.hp = 100;
    this.punchDur = 0.42;
    this.punchT = 0;
    this.punchHit = true;
    this.attackCd = 0;
    this.blocking = false;
    this.dodgeDur = 0.3;
    this.dodgeT = 0;
    this.dodgeCd = 0;
    this.dodgeInv = 0;
    this.dodgeX = 0; this.dodgeZ = 0; this.dodgeRoll = 1;
    this.stunT = 0;
    this.downT = 0;
    this.hurtT = 0;

    // weapon state
    this.mags = { pistol: WEAPONS.pistol.mag, revolver: WEAPONS.revolver.mag };
    this.hasRevolver = false;
    this.weapon = 'pistol';
    this.magSize = WEAPONS.pistol.mag;
    this.ammo = this.magSize;
    this.reloadT = 0;
    this.fireCd = 0;
    this.fireDur = WEAPONS.pistol.fireDur;
    this.fireT = 0;
    this.fireCdMax = WEAPONS.pistol.fireCd;
    this.weaponDamage = WEAPONS.pistol.damage;
    this.aiming = false;
    this.equipped = true;
    this.crouching = false;
    this.crouchK = 0;
    this.aimDir = null;
  }

  reset(spawn, world) {
    this.x = spawn.x; this.z = spawn.z;
    this.y = world.groundHeight(spawn.x, spawn.z);
    this.vx = 0; this.vz = 0; this.vy = 0;
    this.grounded = true;
    this.rotY = spawn.yaw;
    this.hp = this.maxHp;
    this.punchT = 0; this.punchHit = true; this.attackCd = 0; this.blocking = false;
    this.dodgeT = 0; this.dodgeCd = 0; this.dodgeInv = 0;
    this.stunT = 0; this.downT = 0; this.hurtT = 0;
    this.ammo = this.magSize; this.reloadT = 0; this.fireCd = 0; this.fireT = 0;
    this.aiming = false;
    this.equipped = true;
    this.crouching = false;
    this.crouchK = 0;
    this.aimDir = null;
    this.model.scale.y = 1;
    this.gun.visible = this.weapon === 'pistol';
    this.revolverGun.visible = false;
    this.shadow.visible = true;
    this.model.rotation.x = 0;
    this.model.rotation.z = 0;
    this._place(0);
  }

  // Barber shop outfits: recolour the shirt / lower materials only (no body changes)
  setOutfit(shirtHex, trousersHex) {
    this.shirtMat.color.set(shirtHex);
    this.trousersMat.color.set(trousersHex);
  }

  // Weapon equip / holster (keys 1 and 3)
  setEquipped(on) {
    this.equipped = !!on;
    if (!this.equipped) {
      this.aiming = false;
      this.aimDir = null;
    }
  }

  // Raincoat layer is purely visual; toggled from the rain intensity in main
  setRaincoat(on) {
    if (this.raincoat && this.raincoat.visible !== !!on) this.raincoat.visible = !!on;
  }

  hasWeapon(name) {
    return name === 'pistol' || (name === 'revolver' && this.hasRevolver);
  }

  // Switch between pistol and revolver, keeping each weapon's remaining rounds
  switchWeapon(name) {
    if (name === this.weapon) return false;
    if (!this.hasWeapon(name)) return false;
    this.mags[this.weapon] = this.ammo;
    this.weapon = name;
    const cfg = WEAPONS[name];
    this.magSize = cfg.mag;
    this.weaponDamage = cfg.damage;
    this.fireDur = cfg.fireDur;
    this.fireCdMax = cfg.fireCd;
    this.ammo = this.mags[name];
    this.reloadT = 0;
    this.fireT = 0;
    this.fireCd = 0;
    return true;
  }

  // One-time country-made revolver purchase at Sharma Store
  buyRevolver() {
    if (this.hasRevolver) return false;
    this.hasRevolver = true;
    this.mags.revolver = WEAPONS.revolver.mag;
    return true;
  }

  activeGun() {
    return this.weapon === 'revolver' ? this.revolverGun : this.gun;
  }

  faceTo(x, z) {
    this.rotY = Math.atan2(x - this.x, z - this.z);
  }

  startPunch() {
    if (this.downT > 0 || this.stunT > 0 || this.dodgeT > 0 || this.punchT > 0 || this.attackCd > 0) return false;
    this.punchT = this.punchDur;
    this.punchHit = false;
    this.attackCd = 0.5;
    return true;
  }

  startReload() {
    if (!this.equipped) return false;
    if (this.downT > 0 || this.reloadT > 0 || this.ammo >= this.magSize) return false;
    this.reloadT = 1.1;
    return true;
  }

  // returns 'shot', 'empty' or null (not aiming / busy)
  tryFire() {
    if (!this.equipped) return null;
    if (!this.aiming || this.downT > 0 || this.stunT > 0 || this.dodgeT > 0) return null;
    if (this.reloadT > 0 || this.fireCd > 0) return null;
    if (this.ammo <= 0) return 'empty';
    this.ammo -= 1;
    this.fireCd = this.fireCdMax;
    this.fireT = this.fireDur;
    return 'shot';
  }

  startDodge(dx, dz) {
    if (this.downT > 0 || this.stunT > 0 || this.dodgeT > 0 || this.dodgeCd > 0) return false;
    const m = Math.hypot(dx, dz);
    if (m < 0.01) return false;
    this.dodgeX = dx / m; this.dodgeZ = dz / m;
    this.dodgeT = this.dodgeDur;
    this.dodgeInv = 0.34;
    this.dodgeCd = 0.75;
    this.punchT = 0;
    const rx = -Math.cos(this.rotY), rz = Math.sin(this.rotY);
    this.dodgeRoll = (this.dodgeX * rx + this.dodgeZ * rz) >= 0 ? 1 : -1;
    return true;
  }

  // returns 'miss' (dodged), 'blocked' or 'hit'
  takeHit(dmg, fromX, fromZ) {
    if (this.downT > 0 || this.dodgeInv > 0) return 'miss';
    const dx = this.x - fromX, dz = this.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    const nx = dx / d, nz = dz / d;
    const fx = Math.sin(this.rotY), fz = Math.cos(this.rotY);

    if (this.blocking && (-nx * fx - nz * fz) > 0.25) {
      this.hp = Math.max(0, this.hp - 2);   // blocked: tiny chip damage
      this.vx += nx * 1.2; this.vz += nz * 1.2;
      if (this.hp <= 0) this._goDown();
      return 'blocked';
    }

    this.hp = Math.max(0, this.hp - dmg);
    this.hurtT = 0.35;
    this.punchT = 0;
    this.stunT = 0.32;
    this.vx = nx * 3.2; this.vz = nz * 3.2;
    if (this.hp <= 0) this._goDown();
    return 'hit';
  }

  _goDown() {
    this.downT = 1.6;
    this.stunT = 0;
    this.vx *= 0.7; this.vz *= 0.7;
  }

  _place(bob) {
    this.model.position.set(this.x, this.y + bob, this.z);
    this.model.rotation.y = this.rotY;
    this.shadow.position.set(this.x, this.y + 0.035, this.z);
  }

  update(dt, input, camYaw, world) {
    // --- combat timers ---
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.dodgeInv = Math.max(0, this.dodgeInv - dt);
    this.hurtT = Math.max(0, this.hurtT - dt);
    if (this.punchT > 0) this.punchT = Math.max(0, this.punchT - dt);
    if (this.stunT > 0) this.stunT = Math.max(0, this.stunT - dt);
    if (this.downT > 0) this.downT = Math.max(0, this.downT - dt);
    this.fireCd = Math.max(0, this.fireCd - dt);
    if (this.fireT > 0) this.fireT = Math.max(0, this.fireT - dt);
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) { this.reloadT = 0; this.ammo = this.magSize; }
    }

    const locked = this.stunT > 0 || this.downT > 0 || this.dodgeT > 0;
    this.aiming = !locked && this.equipped && this.punchT <= 0 && !!input.aimHeld;
    this.blocking = !locked && !this.aiming && this.punchT <= 0 && input.blockHeld;

    // --- camera-relative move input ---
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    let dx = rx * input.moveX + fx * input.moveY;
    let dz = rz * input.moveX + fz * input.moveY;
    const mag = Math.min(1, Math.hypot(dx, dz));

    if (this.dodgeT > 0) {
      // quick dodge burst
      this.dodgeT = Math.max(0, this.dodgeT - dt);
      const t = 1 - this.dodgeT / this.dodgeDur;
      const spd = 8.4 * (1 - 0.55 * t);
      this.vx = this.dodgeX * spd;
      this.vz = this.dodgeZ * spd;
    } else if (locked) {
      const dec = Math.exp(-7 * dt);
      this.vx *= dec; this.vz *= dec;
    } else {
      let tvx = 0, tvz = 0;
      if (mag > 0.02) {
        const n = Math.hypot(dx, dz) || 1;
        dx /= n; dz /= n;
        const running = input.run && !this.blocking && !this.aiming && this.punchT <= 0 && !this.crouching;
        let speed = (running ? this.RUN : this.WALK) * mag;
        if (this.aiming) speed *= 0.55;              // aiming: slow walk only
        if (this.crouching) speed *= 0.55;           // crouch-walk
        if (this.punchT > 0) speed *= 0.35;
        else if (this.blocking) speed *= 0.6;
        tvx = dx * speed; tvz = dz * speed;
        if (!this.aiming) {
          const target = Math.atan2(dx, dz);
          const diff = Math.atan2(Math.sin(target - this.rotY), Math.cos(target - this.rotY));
          const turn = this.punchT > 0 ? 4 : this.blocking ? 7 : 13;
          this.rotY += diff * Math.min(1, turn * dt);
        }
      }
      const k = 1 - Math.exp(-14 * dt);
      this.vx += (tvx - this.vx) * k;
      this.vz += (tvz - this.vz) * k;
    }

    // while aiming, face the aimed direction (camera ray through the reticle)
    if (this.aiming) {
      const aimTarget = this.aimDir
        ? Math.atan2(this.aimDir.x, this.aimDir.z)
        : Math.atan2(-Math.sin(camYaw), -Math.cos(camYaw));
      const adiff = Math.atan2(Math.sin(aimTarget - this.rotY), Math.cos(aimTarget - this.rotY));
      this.rotY += adiff * Math.min(1, 16 * dt);
    }

    let nx = this.x + this.vx * dt;
    let nz = this.z + this.vz * dt;
    [nx, nz] = resolveCircle(nx, nz, this.radius, world, this.y);
    nx = Math.max(-33.2, Math.min(33.2, nx));
    nz = Math.max(-21.4, Math.min(21.4, nz));
    this.x = nx; this.z = nz;

    // --- vertical: ground follow + jump ---
    const g = world.groundHeight(this.x, this.z);
    if (input.jumpPressed && this.crouching) this.crouching = false; // jumping stands up
    if (this.grounded && input.jumpPressed && !locked && this.punchT <= 0 && !this.aiming) {
      this.vy = 6.9;
      this.grounded = false;
    }
    if (!this.grounded) {
      this.vy -= 20 * dt;
      this.y += this.vy * dt;
      if (this.vy <= 0 && this.y <= g) { this.y = g; this.vy = 0; this.grounded = true; }
    } else {
      const dy = g - this.y;
      if (dy < -0.4) { this.grounded = false; }
      else this.y += dy * Math.min(1, 18 * dt);
    }

    // --- procedural animation ---
    this.time += dt;
    const speed = Math.hypot(this.vx, this.vz);
    let bob = 0;
    let pitch = 0.07 * Math.min(1, speed / this.RUN);
    let roll = 0;
    let lift = 0;

    if (!this.grounded) {
      this.legL.rotation.x = -0.5; this.legR.rotation.x = 0.35;
      this.armL.rotation.x = -0.8; this.armR.rotation.x = -0.5;
    } else {
      this.phase += dt * (5.2 + speed * 2.1);
      const amp = Math.min(0.95, speed * 0.21);
      const s = Math.sin(this.phase);
      this.legL.rotation.x = s * amp;
      this.legR.rotation.x = -s * amp;
      this.armL.rotation.x = -s * amp * 0.85;
      this.armR.rotation.x = s * amp * 0.85;
      if (speed < 0.25) bob = Math.sin(this.time * 2) * 0.005;
    }
    this.armL.rotation.z = -0.06; this.armR.rotation.z = 0.06;

    // --- combat poses override the walk cycle ---
    if (this.downT > 0) {
      const p = Math.min(1, (1.6 - this.downT) / 0.32);
      pitch = -1.48 * p; lift = 0.1 * p; bob = 0;
      this.armL.rotation.x = -0.25; this.armR.rotation.x = -0.15;
      this.armL.rotation.z = -0.45; this.armR.rotation.z = 0.45;
      this.legL.rotation.x = 0.08; this.legR.rotation.x = -0.06;
    } else if (this.dodgeT > 0) {
      const k = this.dodgeT / this.dodgeDur;
      roll = this.dodgeRoll * 0.55 * k; pitch = 0.18; bob = 0;
      this.armL.rotation.x = -0.75; this.armR.rotation.x = -0.75;
      this.legL.rotation.x = 0.45 * k; this.legR.rotation.x = -0.35 * k;
    } else if (this.stunT > 0) {
      const k = this.stunT / 0.32;
      pitch = -0.32 * k; bob = 0;
      this.armL.rotation.x = 0.35 * k; this.armR.rotation.x = 0.45 * k;
      this.armL.rotation.z = -0.3; this.armR.rotation.z = 0.3;
      this.legL.rotation.x = -0.15 * k; this.legR.rotation.x = 0.2 * k;
    } else if (this.punchT > 0) {
      const el = this.punchDur - this.punchT;
      let a;
      if (el < 0.09) a = 0.55 * (el / 0.09);                         // pull back
      else if (el < 0.19) a = 0.55 - 2.3 * ((el - 0.09) / 0.10);     // strike
      else if (el < 0.27) a = -1.75;                                 // hold
      else a = -1.75 * Math.max(0, 1 - (el - 0.27) / (this.punchDur - 0.27)); // retract
      this.armR.rotation.x = a;
      this.armR.rotation.z = -0.15;
      this.armL.rotation.x = -0.8;
      this.armL.rotation.z = 0.3;
      this.legL.rotation.x = 0.15; this.legR.rotation.x = -0.2;
      pitch = 0.13; bob = 0;
    } else if (this.reloadT > 0) {
      const wob = Math.sin(this.reloadT * 16) * 0.1;
      this.armR.rotation.x = -0.95; this.armR.rotation.z = -0.28;
      this.armL.rotation.x = -1.15 + wob; this.armL.rotation.z = 0.55;
      this.legL.rotation.x = 0.1; this.legR.rotation.x = -0.12;
      pitch = 0.06; bob = 0;
    } else if (this.aiming) {
      const kick = this.fireT > 0 ? this.fireT / this.fireDur : 0;
      this.armR.rotation.x = -1.5 - 0.26 * kick;
      this.armR.rotation.z = -0.16;
      this.armL.rotation.x = -1.34 + 0.08 * kick;
      this.armL.rotation.z = 0.42;
      this.legL.rotation.x = 0.12; this.legR.rotation.x = -0.14;
      pitch = 0.05; bob = 0;
    } else if (this.blocking) {
      this.armL.rotation.x = -1.75; this.armR.rotation.x = -1.85;
      this.armL.rotation.z = 0.38; this.armR.rotation.z = -0.38;
      this.legL.rotation.x = 0.15; this.legR.rotation.x = -0.15;
      pitch = 0.1; bob = 0;
    }

    // weapon is tucked out of sight during punches, dodges and hits, or when holstered
    const showGun = this.equipped && this.downT <= 0 && this.stunT <= 0 && this.dodgeT <= 0 && this.punchT <= 0;
    this.gun.visible = showGun && this.weapon === 'pistol';
    this.revolverGun.visible = showGun && this.weapon === 'revolver';

    // crouch: lower the silhouette toward the ground
    this.crouchK += ((this.crouching && this.grounded ? 1 : 0) - this.crouchK) * Math.min(1, 12 * dt);
    this.model.scale.y = 1 - 0.16 * this.crouchK;
    if (this.crouching) pitch += 0.14 * this.crouchK;

    this.model.rotation.x = pitch;
    this.model.rotation.z = roll;
    this._place(bob + lift);
  }
}
