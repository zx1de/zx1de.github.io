import * as THREE from '../vendor/three.module.min.js';
import { buildWorld } from './world.js';
import { Player, WEAPONS } from './player.js';
import { Input } from './controls.js';
import { Vehicle, buildAuto, buildSedan } from './vehicle.js';
import { Pedestrians } from './pedestrians.js';
import { Traffic } from './traffic.js';
import { Thugs } from './combat.js';
import { Police } from './police.js';
import { Mission } from './mission.js';
import { MapScreen, drawMinimap } from './map.js';
import { DayNight } from './daynight.js';
import { firePistol } from './gun.js';
import { Weather } from './weather.js';
import { PauseMenu } from './pause.js';
import { Radio } from './radio.js';
import { GarageRepair } from './garage.js';
import { PaintShelf } from './paint.js';
import { FareRides } from './fares.js';
import { SettingsScreen } from './settings.js';
import { AmmoCounter } from './ammo.js';
import { MissionLogScreen } from './missionlog.js';
import { StatsScreen } from './statsscreen.js';
import { stats } from './stats.js';
import { BarberShop } from './barber.js';
import { PhotoModeScreen } from './photomode.js';
import { Horn } from './horn.js';
import { CashBundles } from './cash.js';
import { ChaiStall } from './chai.js';
import { Kites } from './kites.js';
import { Fireworks } from './fireworks.js';
import { writeSlot, readSlot } from './save.js';
import { enableShadows, glowTexture } from './fx.js';
import { GunSfx } from './sfx.js';

const $ = (id) => document.getElementById(id);
const coarse = window.matchMedia('(pointer: coarse)').matches;
if (coarse) document.body.classList.add('touch');

// ---------- renderer ----------
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !coarse,
  powerPreference: 'high-performance',
});
const pixelRatio = Math.min(window.devicePixelRatio || 1, coarse ? 1 : 2);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight, false);
// filmic, slightly contrasty response for a gritty street look
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
const SHADOWS = !coarse;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.enabled = SHADOWS;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#a9b4b5');
scene.fog = new THREE.Fog('#a9b4b5', 28, 72);

// Simple procedural sky/ground reflection map so car paint and glass get real highlights
function makeEnvMap() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, '#5f7a92');
  grd.addColorStop(0.4, '#9fb2bd');
  grd.addColorStop(0.5, '#e4e8dc');
  grd.addColorStop(0.57, '#726d65');
  grd.addColorStop(1, '#272421');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 128);
  const glow = g.createRadialGradient(178, 32, 2, 178, 32, 46);
  glow.addColorStop(0, 'rgba(255,246,220,0.95)');
  glow.addColorStop(1, 'rgba(255,246,220,0)');
  g.fillStyle = glow; g.fillRect(118, 0, 130, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
scene.environment = makeEnvMap();

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 120);

// Low-cost daylight: 1 hemisphere + 1 directional, no shadows (animated by dayNight)
const hemi = new THREE.HemisphereLight('#e8f0ff', '#8a7f72', 2.3);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1d6', 2.5);
sun.position.set(18, 30, 10);
sun.castShadow = SHADOWS;
sun.shadow.mapSize.set(1536, 1536);
sun.shadow.camera.left = -38;
sun.shadow.camera.right = 38;
sun.shadow.camera.top = 27;
sun.shadow.camera.bottom = -27;
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 100;
sun.shadow.bias = -0.0007;
scene.add(sun);

// Graphics quality presets (Low / Medium / High) from the Settings screen
function applyQuality(q) {
  const dpr = window.devicePixelRatio || 1;
  const cap = q === 'low' ? 1 : q === 'medium' ? Math.min(dpr, 1.5) : Math.min(dpr, 2);
  renderer.setPixelRatio(cap);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  const wantShadows = !coarse && q !== 'low';
  if (renderer.shadowMap.enabled !== wantShadows) {
    renderer.shadowMap.enabled = wantShadows;
    sun.castShadow = wantShadows;
    scene.traverse((o) => {
      if (o.isMesh) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) if (m) m.needsUpdate = true;
      }
    });
  }
}

// ---------- world + player ----------
const world = buildWorld(scene);
const player = new Player(scene);
player.reset(world.spawn, world);

// Arjun's hatchback, parked at the south curb in front of the garage (faces east)
const car = new Vehicle(scene, -12.5, 3.2, Math.PI / 2, world);
// Two drivable auto-rickshaws: one parked on the north footpath, one near the lane mouth
const autoA = new Vehicle(scene, -5, -5.2, Math.PI / 2, world, buildAuto());
const autoB = new Vehicle(scene, 2.05, 6.9, 0, world, buildAuto());
// A four-door sedan parked on the west end of the main road
const sedan = new Vehicle(scene, -28.5, 3.05, Math.PI / 2, world, buildSedan());
const vehicles = [car, autoA, autoB, sedan];
for (const v of vehicles) v.damageable = true;
let driven = null;
const peds = new Pedestrians(scene, world);
const traffic = new Traffic(scene, world);
const thugs = new Thugs(scene, world);
const police = new Police(scene, world, peds, traffic);
const mission = new Mission(scene, world, world.goal.ring, showToast);
const garage = new GarageRepair(scene, vehicles, mission, showToast);
const paintShelf = new PaintShelf(scene, vehicles, mission);
const fares = new FareRides(scene, world, mission, showToast);
const ammoCounter = new AmmoCounter(scene, world, mission, showToast);
const barber = new BarberShop(scene, world, mission, player);
const cashBundles = new CashBundles(scene, world, mission, showToast);
const chaiStall = new ChaiStall(mission, player, showToast);
const kites = new Kites(scene);
enableShadows(player.model);
for (const p of peds.list) enableShadows(p.model);
for (const t of thugs.list) enableShadows(t.model);
for (const c of traffic.list) enableShadows(c.model);
for (const c of police.crews) {
  for (const o of c.officers) enableShadows(o.model);
}
const mapScreen = new MapScreen(
  () => (mode === 'car' ? { x: driven.x, z: driven.z, rot: driven.heading } : { x: player.x, z: player.z, rot: player.rotY }),
  mission
);
const dayNight = new DayNight(
  scene, world, hemi, sun,
  [
    ...vehicles.map((v) => ({ model: v.model, halfLen: v.halfLen })),
    ...traffic.list.map((c) => ({ model: c.model, halfLen: c.halfLen })),
  ],
  $('clock')
);
const weather = new Weather(scene, camera, dayNight);
const fireworks = new Fireworks(scene, dayNight);
const pauseMenu = new PauseMenu({
  status: () => `₹${mission.money} · ${$('clock').textContent} · ${mission.statusLine()}`,
  slotText: () => {
    const s = readSlot();
    if (!s) return 'कोई सेव नहीं';
    return `Saved: ${s.clock || '--:--'} · ₹${s.money ?? 0} · ${s.missionName || '—'}`;
  },
  canLoad: () => !!readSlot(),
  onSave: () => saveGame(),
  onLoad: () => {
    if (!applySave()) return false;
    pauseMenu.close();
    return true;
  },
  onSettings: () => settings.open(),
  onMissionLog: () => missionLog.open(),
  onPhotoMode: () => photoMode.open(),
  onStatistics: () => statsScreen.open(),
  onClose: () => { settings.close(); missionLog.close(); photoMode.close(); statsScreen.close(); input.requestLock(); },
});
const radio = new Radio($('radioChip'), $('radioFreq'), $('radioName'));
const settings = new SettingsScreen(radio, weather, $('fps'), (q) => applyQuality(q));
const missionLog = new MissionLogScreen(mission);
const statsScreen = new StatsScreen(mission);
const photoMode = new PhotoModeScreen(
  camera,
  () => (mode === 'car' && driven
    ? { x: driven.x, y: driven.y + 1.15, z: driven.z, dist: 6.4 }
    : { x: player.x, y: player.y + 1.3, z: player.z, dist: 4.8 }),
  () => ({ yaw, pitch }),
  () => { snapCamera(); }
);
const horn = new Horn();
const gunSfx = new GunSfx();

function blowHorn() {
  if (mode !== 'car' || !driven) return;
  horn.blow();
  peds.startle(driven.x, driven.z, 7);
  traffic.honk(driven.x, driven.z, Math.sin(driven.heading), Math.cos(driven.heading));
}

const input = new Input(canvas, {
  stick: $('stick'),
  knob: $('knob'),
  btnJump: $('btnJump'),
  btnRun: $('btnRun'),
  btnAct: $('btnAct'),
  btnPunch: $('btnPunch'),
  btnBlock: $('btnBlock'),
  btnDodge: $('btnDodge'),
  btnAim: $('btnAim'),
  btnFire: $('btnFire'),
  btnReload: $('btnReload'),
  btnWeapon: $('btnWeapon'),
});

// Pointer lock: losing it (Esc) opens the pause menu
input.onLockLost = () => {
  if (!running) return;
  if (!pauseMenu.isOpen() && !mapScreen.open && !photoMode.isOpen() && !settings.isOpen() &&
      !missionLog.isOpen() && !statsScreen.isOpen()) {
    input.pausePressed = false; // don't immediately toggle the pause closed
    pauseMenu.open();
  }
};
const btnPauseEl = $('btnPause');
if (btnPauseEl) btnPauseEl.addEventListener('click', () => input.exitLock());
canvas.addEventListener('click', () => {
  if (!running || input.locked) return;
  if (pauseMenu.isOpen() || mapScreen.open || photoMode.isOpen() || settings.isOpen() ||
      missionLog.isOpen() || statsScreen.isOpen() || mission.inDialog()) return;
  input.requestLock();
});

// ---------- third-person camera ----------
let yaw = world.camYaw;
let pitch = 0.3;
let driveCam = 0;
const camPos = new THREE.Vector3();
const target = new THREE.Vector3();
const goal = new THREE.Vector3();

// Nearest hit distance of a ray against world AABBs (slab method)
function rayHit(ox, oy, oz, dx, dy, dz, maxT, cols) {
  let best = maxT;
  const o = [ox, oy, oz], d = [dx, dy, dz];
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    const mn = [c.x0, c.y0, c.z0], mx = [c.x1, c.y1, c.z1];
    let t0 = 0, t1 = best, ok = true;
    for (let k = 0; k < 3; k++) {
      if (Math.abs(d[k]) < 1e-7) {
        if (o[k] < mn[k] || o[k] > mx[k]) { ok = false; break; }
      } else {
        let a = (mn[k] - o[k]) / d[k], b = (mx[k] - o[k]) / d[k];
        if (a > b) { const t = a; a = b; b = t; }
        if (a > t0) t0 = a;
        if (b < t1) t1 = b;
        if (t0 > t1) { ok = false; break; }
      }
    }
    if (ok && t0 > 0.001 && t0 < best) best = t0;
  }
  return best;
}

function computeGoal() {
  const inCar = mode === 'car';
  const aiming = !inCar && player.aiming;
  const baseY = inCar ? 1.15 : aiming ? 1.36 : player.crouching ? 1.02 : 1.45;
  target.set(player.x, player.y + baseY, player.z);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const dx = Math.sin(yaw) * cp, dy = sp, dz = Math.cos(yaw) * cp;
  if (aiming) {
    // over-the-shoulder framing: look slightly to the right of Arjun
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    target.x += rx * 0.42;
    target.z += rz * 0.42;
  }
  let dist = inCar ? (driveCam ? 4.9 : 6.6) : aiming ? 2.55 : 4.8;
  const minDist = inCar ? 1.4 : aiming ? 1.1 : 0.8;
  const hit = rayHit(target.x, target.y, target.z, dx, dy, dz, dist, world.colliders);
  if (hit < dist) dist = Math.max(minDist, hit - 0.12);
  goal.set(target.x + dx * dist, target.y + dy * dist, target.z + dz * dist);
}

function snapCamera() {
  computeGoal();
  camPos.copy(goal);
  camera.position.copy(camPos);
  camera.lookAt(target);
}

function updateCamera(dt) {
  computeGoal();
  camPos.lerp(goal, 1 - Math.exp(-16 * dt));
  camera.position.copy(camPos);
  camera.lookAt(target);
}

// ---------- HUD ----------
const toast = $('toast');
const fpsEl = $('fps');
const hpFill = $('hpFill');
const starsEl = $('stars');
const starEls = [$('star1'), $('star2'), $('star3')];
const ammoBox = $('ammo');
const ammoCount = $('ammoCount');
const ammoMax = $('ammoMax');
const wepLabel = $('wepLabel');
const wepSlot = $('wepSlot');
const reloadTag = $('reloadTag');
const miniCanvas = $('minimap');
const miniCtx = miniCanvas ? miniCanvas.getContext('2d') : null;
let miniT = 0;
const vehSpeed = $('vehSpeed');
const vehDamage = $('vehDamage');
const vehDamageFill = $('vehDamageFill');
let lastHpPct = -1;
let lastWanted = -1;
let lastAmmo = -1;
let lastReloading = null;
let lastEmpty = null;
let lastWeaponKey = '';
let lastVehSpeed = '';
let lastVehDmg = -1;
let toastTimer = 0;

// muzzle / bullet impact flashes (reused sprites, no per-shot allocation)
const flashMatBase = { map: glowTexture(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false };
const muzzleFlash = new THREE.Sprite(new THREE.SpriteMaterial({ ...flashMatBase, color: '#ffd27d', opacity: 0.95 }));
muzzleFlash.visible = false; scene.add(muzzleFlash);
const impactFlash = new THREE.Sprite(new THREE.SpriteMaterial({ ...flashMatBase, color: '#ffe6b0', opacity: 0.9 }));
impactFlash.visible = false; scene.add(impactFlash);
let muzzleT = 0, impactT = 0;
const gunOut = { x: 0, y: 0, z: 0, hit: false, kind: 'none' };
const _muzV = new THREE.Vector3();
const _camDir = new THREE.Vector3();

function showToast(msg) {
  toast.textContent = msg;
  toast.hidden = false;
  toastTimer = 4.5;
}

function updateHud(dt) {
  const pct = Math.max(0, Math.round((player.hp / player.maxHp) * 100));
  if (pct !== lastHpPct) {
    lastHpPct = pct;
    hpFill.style.width = pct + '%';
    hpFill.className = pct > 55 ? '' : pct > 25 ? 'mid' : 'low';
  }
  if (police.wanted !== lastWanted) {
    lastWanted = police.wanted;
    starsEl.hidden = police.wanted <= 0;
    for (let i = 0; i < starEls.length; i++) starEls[i].classList.toggle('on', i < police.wanted);
  }
  mission.update(dt, player);
  const reloading = player.reloadT > 0;
  const empty = !reloading && player.ammo <= 0;
  if (player.ammo !== lastAmmo) {
    lastAmmo = player.ammo;
    ammoCount.textContent = String(player.ammo);
  }
  if (reloading !== lastReloading) {
    lastReloading = reloading;
    ammoBox.classList.toggle('reloading', reloading);
    if (reloadTag) reloadTag.hidden = !reloading;
  }
  if (empty !== lastEmpty) {
    lastEmpty = empty;
    ammoBox.classList.toggle('empty', empty);
  }
  const wKey = `${player.weapon}|${player.equipped}|${player.magSize}`;
  if (wKey !== lastWeaponKey) {
    lastWeaponKey = wKey;
    ammoBox.classList.toggle('holstered', !player.equipped);
    const w = player.weapon === 'revolver' ? WEAPONS.revolver : WEAPONS.pistol;
    if (wepLabel) wepLabel.textContent = player.equipped ? w.name : 'UNARMED';
    if (wepSlot) wepSlot.textContent = player.weapon === 'revolver' ? '2' : '1';
    if (ammoMax) ammoMax.textContent = `/ ${player.magSize}`;
    lastAmmo = -1;
  }
  if (miniCtx) {
    miniT -= dt;
    if (miniT <= 0) {
      miniT = 0.1;
      const p = mode === 'car' && driven
        ? { x: driven.x, z: driven.z, rot: driven.heading }
        : { x: player.x, z: player.z, rot: player.rotY };
      drawMinimap(miniCanvas, p.x, p.z, p.rot, mission.mapTarget());
    }
  }
  if (mode === 'car' && driven) {
    const spd = driven.stallT > 0 ? 'इंजन बंद' : `${Math.round(Math.abs(driven.v) * 3.6)} km/h`;
    if (spd !== lastVehSpeed) {
      lastVehSpeed = spd;
      vehSpeed.textContent = spd;
    }
    const dmg = Math.round(driven.damage);
    if (dmg !== lastVehDmg) {
      lastVehDmg = dmg;
      vehDamage.hidden = dmg <= 0;
      vehDamageFill.style.width = dmg + '%';
      vehDamageFill.className = dmg > 65 ? 'low' : dmg > 35 ? 'mid' : '';
    }
  }
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toast.hidden = true;
  }
}

// ---------- on foot / driving ----------
let mode = 'foot';
let lastNear = false;
let lastCombat = false;
let lastNearAct = false;
let lastAiming = false;
let promptKey = '';
const prompt = $('prompt');
const btnRun = $('btnRun');
const btnAct = $('btnAct');

function applyMode() {
  const inCar = mode === 'car';
  document.body.classList.toggle('in-car', inCar);
  btnRun.textContent = inCar ? 'BRAKE' : 'RUN';
  btnAct.textContent = inCar ? 'EXIT' : 'BAITHO';
  input.setCarMode(inCar);
}

function setPrompt(near, combat, actLabel) {
  let key = '', text = '';
  if (mission.inDialog()) {
    key = '';
  } else if (mode === 'car') {
    key = actLabel ? 'act:' + actLabel : 'car';
    text = actLabel || (coarse
      ? 'Stick: chalao / mudo · BRAKE hold karo · EXIT'
      : 'W/S chalao · A/D steer · Space handbrake · E exit');
  } else if (actLabel) {
    key = 'act:' + actLabel;
    text = actLabel;
  } else if (combat) {
    key = 'combat';
    text = coarse
      ? 'PUNCH · BLOCK · DODGE · AIM + FIRE'
      : 'Click / F punch · Q block · C dodge · hold RMB aim, F fire · T reload';
  } else if (near) {
    key = 'near';
    text = coarse ? 'Gaadi ke paas ho — BAITHO dabao' : 'E dabao · gaadi mein baitho';
  }
  if (key === promptKey) return;
  promptKey = key;
  prompt.hidden = !key;
  prompt.textContent = text;
}

function doorVehicle(px, pz) {
  let best = null, bd = 1.7;
  for (const v of vehicles) {
    const d = v.doorDist(px, pz);
    if (d < bd) { bd = d; best = v; }
  }
  return best;
}

function enterCar(v) {
  mode = 'car';
  driven = v;
  player.model.visible = false;
  player.shadow.visible = false;
  player.vx = 0; player.vz = 0; player.vy = 0;
  player.punchT = 0; player.stunT = 0; player.blocking = false; player.dodgeT = 0;
  player.aiming = false; player.fireT = 0;
  v.v = 0;
  document.body.classList.remove('near-car');
  lastNear = false;
  applyMode();
  setPrompt(false, false);
}

function exitCar() {
  const v = driven;
  const p = v.exitPoint(world);
  player.x = p.x; player.z = p.z;
  player.y = world.groundHeight(p.x, p.z);
  player.vx = 0; player.vz = 0; player.vy = 0;
  player.grounded = true;
  player.rotY = v.heading;
  player.model.visible = true;
  player.shadow.visible = true;
  player._place(0);
  v.v = 0;
  driven = null;
  mode = 'foot';
  applyMode();
  lastNear = !!doorVehicle(player.x, player.z);
  document.body.classList.toggle('near-car', lastNear);
  setPrompt(lastNear, false);
}

function doReset() {
  if (mode === 'car') {
    mode = 'foot';
    if (driven) driven.v = 0;
    driven = null;
    player.model.visible = true;
    player.shadow.visible = true;
    applyMode();
  }
  player.reset(world.spawn, world);
  thugs.resetAll(world);
  police.clearAll();
  mission.onReset();
  chaseOn = false;
  lastMoney = mission.money;
  haveCarPos = false;
  lastWanted = -1;
  document.body.classList.remove('near-car');
  document.body.classList.remove('combat');
  document.body.classList.remove('near-act');
  document.body.classList.remove('aiming');
  lastNear = false;
  lastCombat = false;
  lastNearAct = false;
  lastAiming = false;
  lastAmmo = -1; lastReloading = null; lastEmpty = null;
  setPrompt(false, false);
  lastHpPct = -1;
  yaw = world.camYaw;
  pitch = 0.3;
  snapCamera();
  toastTimer = 0;
  toast.hidden = true;
}

// ---------- pause menu save / load ----------
function saveGame() {
  const data = {
    clock: $('clock').textContent,
    money: mission.money,
    missionName: mission.displayName(),
    savedAt: Date.now(),
    player: { x: player.x, z: player.z, rotY: player.rotY, hp: player.hp, ammo: player.ammo },
    hours: dayNight.hours,
    wanted: police.wanted,
    mission: mission.snapshot(),
    mode,
    driven: driven ? vehicles.indexOf(driven) : -1,
    vehicles: vehicles.map((v) => ({ x: v.x, z: v.z, heading: v.heading })),
  };
  return writeSlot(data);
}

function applySave() {
  const s = readSlot();
  if (!s || !s.player || !Array.isArray(s.vehicles) || !s.mission) return false;
  const sp = s.player;
  if (![sp.x, sp.z, sp.hp, sp.ammo].every((n) => typeof n === 'number' && isFinite(n))) return false;

  // stop whatever the current session was doing
  thugs.resetAll(world);
  police.clearAll();
  if (mode === 'car') {
    mode = 'foot';
    driven = null;
    applyMode();
  }

  // every drivable vehicle: position + heading
  for (let i = 0; i < vehicles.length; i++) {
    const vs = s.vehicles[i];
    const v = vehicles[i];
    if (!v || !vs || ![vs.x, vs.z, vs.heading].every((n) => typeof n === 'number' && isFinite(n))) continue;
    v.x = vs.x; v.z = vs.z; v.heading = vs.heading;
    v.v = 0; v.steer = 0;
    v.y = world.groundHeight(v.x, v.z);
    v.pose();
  }

  // clock time
  if (typeof s.hours === 'number' && isFinite(s.hours)) {
    dayNight.hours = ((s.hours % 24) + 24) % 24;
    dayNight.apply();
  }

  // Arjun: position, health, ammo
  player.reset(world.spawn, world);
  player.x = sp.x; player.z = sp.z;
  player.y = world.groundHeight(sp.x, sp.z);
  if (typeof sp.rotY === 'number' && isFinite(sp.rotY)) player.rotY = sp.rotY;
  player.hp = Math.max(1, Math.min(player.maxHp, sp.hp));
  player.ammo = Math.max(0, Math.min(player.magSize, sp.ammo | 0));
  player.model.visible = true;
  player.shadow.visible = true;
  player._place(0);

  // mission stage / branch / clues / money
  mission.restore(s.mission);
  lastMoney = mission.money; // loaded money is not counted as earned this session
  haveCarPos = false;

  // wanted stars (and bring police units up if wanted)
  police.restoreWanted(s.wanted | 0, player);
  chaseOn = police.wanted > 0;

  // if saved while seated in a vehicle, put Arjun back in it
  if (s.mode === 'car' && typeof s.driven === 'number' && vehicles[s.driven]) {
    enterCar(vehicles[s.driven]);
    const v = vehicles[s.driven];
    player.x = v.x; player.z = v.z; player.y = v.y;
  }

  // HUD / camera reset
  lastWanted = -1; lastHpPct = -1;
  lastAmmo = -1; lastReloading = null; lastEmpty = null;
  lastVehSpeed = ''; lastVehDmg = -1;
  lastNear = false; lastCombat = false; lastNearAct = false; lastAiming = false;
  document.body.classList.remove('near-car', 'combat', 'near-act', 'aiming');
  yaw = world.camYaw;
  pitch = 0.3;
  snapCamera();
  toastTimer = 0;
  toast.hidden = true;
  promptKey = '';
  prompt.hidden = true;
  return true;
}

// ---------- start / reset ----------
let running = false;
const overlay = $('overlay');

$('btnPlay').addEventListener('click', () => {
  overlay.classList.add('hidden');
  running = true;
  input.enabled = true;
  radio.unlock();
  weather.unlockAudio();
  horn.unlock();
  fireworks.unlockAudio();
  gunSfx.unlock();
  input.requestLock();
  clock.getDelta();
});

$('btnReset').addEventListener('click', () => {
  if (running) doReset();
});

$('btnRadio').addEventListener('click', () => {
  if (running && mode === 'car') radio.cycle();
});

$('btnHorn').addEventListener('click', () => {
  if (running && mode === 'car') blowHorn();
});

document.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
});

// ---------- main loop ----------
const clock = new THREE.Clock();
let fpsAcc = 0, fpsFrames = 0;
// session statistics trackers (observed here, never saved)
let lastMoney = mission.money;
let lastCarX = 0, lastCarZ = 0, haveCarPos = false;
let chaseOn = false;
snapCamera();

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (running) {
    input.update();

    // radio: plays only inside a drivable vehicle, fades out on exit
    radio.update(dt, mode === 'car');

    if (input.pausePressed && !mapScreen.open) {
      if (photoMode.isOpen()) photoMode.close();
      else if (settings.isOpen()) settings.close();
      else if (missionLog.isOpen()) missionLog.close();
      else if (statsScreen.isOpen()) statsScreen.close();
      else {
        pauseMenu.toggle();
        if (pauseMenu.isOpen()) input.exitLock();
      }
    }
    if (input.mapPressed && !pauseMenu.isOpen()) {
      mapScreen.toggle();
      if (mapScreen.open) input.exitLock();
    }

    // photo mode: world frozen, only the photo camera moves
    if (photoMode.isOpen()) {
      photoMode.updateCamera();
      input.endFrame();
      renderer.render(scene, camera);
      return;
    }

    // map / pause menu: the world pauses underneath while either is open
    if (mapScreen.open || pauseMenu.isOpen() || settings.isOpen() || missionLog.isOpen() || statsScreen.isOpen()) {
      input.endFrame();
      renderer.render(scene, camera);
      return;
    }

    // weapon equip / switch / holster (1 = pistol, 2 = revolver, 3 = holster; touch WEAPON cycles)
    if ((input.equipPressed || input.weapon2Pressed || input.holsterPressed || input.weaponCyclePressed) &&
        mode === 'foot' && !mission.inDialog()) {
      if (input.holsterPressed) {
        if (player.equipped) { player.setEquipped(false); showToast('Weapon holster me'); }
      } else if (input.weaponCyclePressed) {
        if (!player.hasRevolver) showToast('Revolver abhi nahi hai — Sharma Store (₹350)');
        else {
          const next = player.weapon === 'pistol' ? 'revolver' : 'pistol';
          player.setEquipped(true);
          player.switchWeapon(next);
          showToast(next === 'revolver' ? 'Desi revolver nikala' : 'Compact Pistol nikala');
        }
      } else if (input.weapon2Pressed) {
        if (!player.hasRevolver) showToast('Revolver abhi nahi hai — Sharma Store (₹350)');
        else {
          const was = player.equipped && player.weapon === 'revolver';
          player.setEquipped(true);
          player.switchWeapon('revolver');
          if (!was) showToast('Desi revolver nikala');
        }
      } else {
        const was = player.equipped && player.weapon === 'pistol';
        player.setEquipped(true);
        player.switchWeapon('pistol');
        if (!was) showToast('Compact Pistol nikala');
      }
    }

    // statistics: time played + money earned by any source
    stats.tick(dt);
    if (mission.money > lastMoney) stats.addEarned(mission.money - lastMoney);
    lastMoney = mission.money;

    // cycle stations: off -> 1 -> 2 -> 3, only while seated in a vehicle
    if (input.radioPressed && mode === 'car') radio.cycle();
    if (input.hornPressed && mode === 'car') blowHorn();

    if (input.resetPressed) doReset();

    weather.update(dt);
    player.setRaincoat((weather.rain || 0) > 0.45);
    fireworks.update(dt, dayNight.hours);
    dayNight.update(dt);
    kites.update(dt, dayNight.hours);

    for (const v of vehicles) v.updateSmoke(dt, mode === 'car' && driven === v);
    fares.update(dt, mode === 'car' ? driven : null);

    let pedInCar = false, pedRunning = false, pedJumped = false;

    if (mode === 'foot') {
      if (mission.inDialog()) {
        player.aiming = false;
        player.aimDir = null;
        if (input.locked) input.exitLock();
        if (input.interactPressed) mission.advance();
      } else {
        const sens = settings.vals.sens / 100;
        yaw -= input.lookDX * 0.0045 * sens;
        pitch = Math.max(0.02, Math.min(1.15, pitch + input.lookDY * 0.0035 * sens));

        pedJumped = input.jumpPressed && player.grounded;

        // crouch toggle (C)
        if (input.crouchPressed && player.grounded && player.downT <= 0) {
          player.crouching = !player.crouching;
        }

        // dodge (in move direction, or a backstep) — not while aiming
        if (input.dodgePressed && !input.aimHeld && player.downT <= 0 && player.stunT <= 0) {
          const cfx = -Math.sin(yaw), cfz = -Math.cos(yaw);
          const crx = Math.cos(yaw), crz = -Math.sin(yaw);
          let ddx = crx * input.moveX + cfx * input.moveY;
          let ddz = crz * input.moveX + cfz * input.moveY;
          if (Math.hypot(ddx, ddz) < 0.1) { ddx = -Math.sin(player.rotY); ddz = -Math.cos(player.rotY); }
          player.startDodge(ddx, ddz);
        }
        // punch (light attack) with a small aim assist toward the nearest target
        if (input.punchPressed && !input.aimHeld && player.downT <= 0) {
          if (player.startPunch()) {
            const aim = thugs.nearest(player.x, player.z, 2.4) || peds.nearest(player.x, player.z, 2.2);
            if (aim) player.faceTo(aim.x, aim.z);
          }
        }

        // aim direction follows the camera ray through the reticle
        const wantAim = !mission.inDialog() && input.aimHeld && player.equipped &&
          player.downT <= 0 && player.stunT <= 0 && player.dodgeT <= 0 && player.punchT <= 0;
        if (wantAim) {
          camera.getWorldDirection(_camDir);
          if (Math.hypot(_camDir.x, _camDir.z) > 0.001) player.aimDir = { x: _camDir.x, z: _camDir.z };
        } else {
          player.aimDir = null;
        }

        player.update(dt, input, yaw, world);
        for (const v of vehicles) v.blockPlayer(player);

        // pistol: reload / fire (aiming is read inside player.update)
        if (input.reloadPressed) player.startReload();
        if (input.firePressed) {
          gunOut.hit = false;
          const res = firePistol(player, world, thugs, peds, police, gunOut);
          if (res === 'shot') {
            gunSfx.shot();
            peds.startle(player.x, player.z, 15);
            pitch = Math.max(0.02, Math.min(1.15, pitch - (player.weapon === 'revolver' ? 0.032 : 0.012)));
            player.model.updateMatrixWorld(true);
            player.activeGun().getWorldPosition(_muzV);
            const fs = 0.45 + Math.random() * 0.3;
            muzzleFlash.position.copy(_muzV);
            muzzleFlash.scale.set(fs, fs, fs);
            muzzleFlash.material.rotation = Math.random() * Math.PI * 2;
            muzzleFlash.material.opacity = 0.95;
            muzzleFlash.visible = true;
            muzzleT = 0.055;
            if (gunOut.hit) {
              const is = 0.3 + Math.random() * 0.25;
              impactFlash.position.set(gunOut.x, gunOut.y, gunOut.z);
              impactFlash.scale.set(is, is, is);
              impactFlash.material.opacity = 0.9;
              impactFlash.visible = true;
              impactT = 0.13;
            }
          } else if (res === 'empty') {
            gunSfx.empty();
            showToast('गोलियाँ खत्म — R dabao (reload)');
          }
        }

        // punch impact: thugs, pedestrians, and the wanted level if someone saw it
        if (player.punchT > 0 && !player.punchHit && (player.punchDur - player.punchT) >= 0.12) {
          player.punchHit = true;
          thugs.tryHit(player);
          const pedHits = peds.tryHit(player);
          if (pedHits.length) police.crime('ped', player.x, player.z, pedHits, [], player);
        }

        // while blocking, keep facing the nearest thug
        if (player.blocking) {
          const bf = thugs.nearest(player.x, player.z, 2.8);
          if (bf) {
            player.faceTo(bf.x, bf.z);
            player.model.rotation.y = player.rotY;
          }
        }

        pedRunning = input.run && Math.hypot(player.vx, player.vz) > 3.4;

        // interaction: mission, garage, ammo counter, barber, cash bundle, then vehicle door
        if (player.downT <= 0 && input.interactPressed) {
          const actNow = mission.nearestAction(player);
          if (actNow) mission.interact(player);
          else if (garage.nearestAction(player)) garage.interact(player);
          else if (paintShelf.nearestAction(player)) paintShelf.interact(player);
          else if (ammoCounter.nearestAction(player)) ammoCounter.interact(player);
          else if (barber.nearestAction(player)) barber.interact(player);
          else if (chaiStall.nearestAction(player)) chaiStall.interact(player);
          else if (cashBundles.nearestAction(player)) cashBundles.interact(player);
          else {
            const nearV = doorVehicle(player.x, player.z);
            if (nearV) enterCar(nearV);
          }
        }
      }
    } else if (input.interactPressed) {
      // seated in an auto beside a waiting passenger: board them instead of exiting
      if (driven && driven.isAuto && fares.boardAction(driven)) fares.board(driven);
      else exitCar();
    } else {
      pedInCar = true;
      if (input.crouchPressed) driveCam = 1 - driveCam; // C switches driving camera
      driven.update(dt, { throttle: input.moveY, steer: input.moveX, handbrake: input.handbrake }, world);
      player.x = driven.x; player.z = driven.z; player.y = driven.y;

      // camera swings in behind the vehicle
      const want = driven.heading + Math.PI;
      const diff = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
      yaw += diff * Math.min(1, 4.5 * dt);
      pitch += (0.3 - pitch) * Math.min(1, 4 * dt);
    }

    // statistics: distance driven while seated in a vehicle (skip teleports)
    if (mode === 'car' && driven) {
      if (haveCarPos) {
        const dm = Math.hypot(driven.x - lastCarX, driven.z - lastCarZ);
        if (dm < 3) stats.addDistance(dm);
      }
      lastCarX = driven.x; lastCarZ = driven.z; haveCarPos = true;
    } else {
      haveCarPos = false;
    }

    thugs.update(dt, player, { inCar: mode === 'car' }, world);
    police.update(dt, player, { inCar: mode === 'car' }, world, driven || car);

    const caughtNow = police.justCaught;
    if (police.justCaught) {
      // officers grabbed Arjun while he was down
      police.clearAll();
      player.reset(world.spawn, world);
      thugs.resetAll(world);
      lastWanted = -1;
      lastHpPct = -1;
      yaw = world.camYaw;
      pitch = 0.3;
      snapCamera();
      showToast('Pakde gaye! Police ne arrest kar liya — wapas garage se shuru.');
    } else if (mode === 'foot' && player.downT <= 0 && player.hp <= 0) {
      // knocked out on foot with no officer nearby: get up back at the garage
      player.reset(world.spawn, world);
      yaw = world.camYaw;
      pitch = 0.3;
      snapCamera();
    }

    // statistics: a chase counts as survived when wanted drops to zero without arrest
    if (police.wanted > 0) chaseOn = true;
    else if (chaseOn) {
      chaseOn = false;
      if (!caughtNow) stats.chaseSurvived();
    }

    const nearNow = mode === 'foot' && !!doorVehicle(player.x, player.z);
    if (nearNow !== lastNear) {
      lastNear = nearNow;
      document.body.classList.toggle('near-car', nearNow);
    }
    const act = (mode === 'foot' && !mission.inDialog()) ? mission.nearestAction(player) : null;
    const gAct = (!act && mode === 'foot' && !mission.inDialog()) ? garage.nearestAction(player) : null;
    const pAct = (!act && !gAct && mode === 'foot' && !mission.inDialog()) ? paintShelf.nearestAction(player) : null;
    const aAct = (!act && !gAct && !pAct && mode === 'foot' && !mission.inDialog()) ? ammoCounter.nearestAction(player) : null;
    const bAct = (!act && !gAct && !pAct && !aAct && mode === 'foot' && !mission.inDialog()) ? barber.nearestAction(player) : null;
    const chAct = (!act && !gAct && !pAct && !aAct && !bAct && mode === 'foot' && !mission.inDialog()) ? chaiStall.nearestAction(player) : null;
    const cAct = (!act && !gAct && !pAct && !aAct && !bAct && !chAct && mode === 'foot' && !mission.inDialog()) ? cashBundles.nearestAction(player) : null;
    const fareAct = (mode === 'car' && driven && driven.isAuto) ? fares.boardAction(driven) : null;
    const action = act || gAct || pAct || aAct || bAct || chAct || cAct || fareAct;
    const nearAct = !!action;
    if (nearAct !== lastNearAct) {
      lastNearAct = nearAct;
      document.body.classList.toggle('near-act', nearAct);
      if (mode !== 'car') btnAct.textContent = nearAct ? 'ACT' : 'BAITHO';
    }
    if (mode === 'car') {
      const carLbl = nearAct ? 'BOARD' : 'EXIT';
      if (btnAct.textContent !== carLbl) btnAct.textContent = carLbl;
    }
    const engaged = mode === 'foot' && thugs.engaged();
    if (engaged !== lastCombat) {
      lastCombat = engaged;
      document.body.classList.toggle('combat', engaged);
    }
    const aimingNow = mode === 'foot' && !mission.inDialog() && player.aiming;
    if (aimingNow !== lastAiming) {
      lastAiming = aimingNow;
      document.body.classList.toggle('aiming', aimingNow);
    }
    setPrompt(nearNow, engaged, action ? action.label : null);

    peds.update(dt, player, { inCar: pedInCar, running: pedRunning, jumped: pedJumped, rain: weather.rain }, world, car);
    traffic.update(dt, player, pedInCar, car, peds);

    if (muzzleT > 0) { muzzleT -= dt; if (muzzleT <= 0) muzzleFlash.visible = false; }
    if (impactT > 0) { impactT -= dt; if (impactT <= 0) impactFlash.visible = false; }

    input.endFrame();

    updateCamera(dt);
    updateHud(dt);

    fpsAcc += dt; fpsFrames++;
    if (fpsAcc >= 0.5) {
      fpsEl.textContent = Math.round(fpsFrames / fpsAcc) + ' FPS';
      fpsAcc = 0; fpsFrames = 0;
    }
  }

  renderer.render(scene, camera);
}

frame();
