import { buildPerson } from './pedestrians.js';
import { resolveCircle } from './player.js';

const THUG_HP = 45;          // 3 punches from Arjun
const PLAYER_DMG = 15;
const THUG_DMG = 10;
const ATTACK_START = 1.35;   // starts a windup inside this range
const ATTACK_REACH = 1.85;   // punch connects inside this range
const WINDUP = 0.38;         // readable telegraph
const RECOVER = 0.55;
const KO_TIME = 12;          // respawn delay after being knocked out
const AGGRO_RANGE = 6.0;
const LOSE_RANGE = 12.0;
const PLAYER_HIT_REACH = 1.7;

const LOOK_A = {
  skin: '#8f6040', shirt: '#35353b', lower: '#2b3340', hair: '#17120f',
  lowerType: 'pants', moustache: true, scale: 1.03,
};
const LOOK_B = {
  skin: '#a2704c', shirt: '#6e3226', lower: '#3c3a30', hair: '#1c1512',
  lowerType: 'pants', scale: 1.0,
};

class Thug {
  constructor(scene, look, homeX, homeZ, homeRot, world, phase) {
    const built = buildPerson(look);
    this.model = built.group;
    this.legs = built.legs;
    this.arms = built.arms;
    this.shadow = built.shadow;
    scene.add(this.model);

    this.hx = homeX; this.hz = homeZ;
    this.homeRot = homeRot;
    this.x = homeX; this.z = homeZ;
    this.y = world.groundHeight(homeX, homeZ);
    this.rotY = homeRot;
    this.radius = 0.32;

    this.maxHp = THUG_HP;
    this.hp = THUG_HP;
    this.state = 'idle';    // idle | chase | windup | recover | stunned | ko | return
    this.stateT = 0;
    this.attackCd = 0;
    this.koT = 0;
    this.kx = 0; this.kz = 0;
    this.aggro = false;
    this.moving = false;
    this.phase = phase;
    this.time = 0;

    this.model.position.set(this.x, this.y, this.z);
    this.model.rotation.y = this.rotY;
  }

  takeHit(dmg, nx, nz) {
    if (this.state === 'ko') return;
    this.hp -= dmg;
    this.aggro = true;
    if (this.hp <= 0) {
      this.state = 'ko';
      this.koT = KO_TIME;
      this.kx = nx * 3.2; this.kz = nz * 3.2;
    } else {
      this.state = 'stunned';
      this.stateT = 0.4;
      this.kx = nx * 3.6; this.kz = nz * 3.6;
      this.attackCd = Math.max(this.attackCd, 0.5);
    }
  }

  _turn(target, dt, rate) {
    const diff = Math.atan2(Math.sin(target - this.rotY), Math.cos(target - this.rotY));
    this.rotY += diff * Math.min(1, rate * dt);
  }

  _move(nx, nz, spd, dt, world) {
    this.moving = true;
    const [rx, rz] = resolveCircle(this.x + nx * spd * dt, this.z + nz * spd * dt, this.radius, world, this.y);
    this.x = rx; this.z = rz;
    this._turn(Math.atan2(nx, nz), dt, 10);
  }

  step(dt, player, flags, world) {
    this.time += dt;
    this.moving = false;
    if (this.attackCd > 0) this.attackCd -= dt;

    const playerOK = !flags.inCar && player.downT <= 0;
    const dx = player.x - this.x, dz = player.z - this.z;
    const dist = Math.hypot(dx, dz) || 1e-4;
    const nx = dx / dist, nz = dz / dist;

    if (this.state === 'ko') {
      this.koT -= dt;
      this.x += this.kx * dt; this.z += this.kz * dt;
      const dec = Math.exp(-5 * dt);
      this.kx *= dec; this.kz *= dec;
      [this.x, this.z] = resolveCircle(this.x, this.z, this.radius, world, this.y);
      if (this.koT <= 0) {
        this.hp = this.maxHp;
        this.x = this.hx; this.z = this.hz;
        this.kx = 0; this.kz = 0;
        this.state = 'idle'; this.stateT = 0; this.aggro = false;
        this.rotY = this.homeRot;
      }
      this._pose(dt, world);
      return;
    }

    // knockback slide while stunned
    if (this.state === 'stunned') {
      this.x += this.kx * dt; this.z += this.kz * dt;
      const dec = Math.exp(-7 * dt);
      this.kx *= dec; this.kz *= dec;
    }

    if (!playerOK) {
      if (this.state === 'chase' || this.state === 'windup' || this.state === 'recover' || this.state === 'stunned') {
        this.state = 'return';
        this.aggro = false;
      }
    }

    switch (this.state) {
      case 'idle': {
        if (playerOK && dist < AGGRO_RANGE) this.state = 'chase';
        break;
      }
      case 'return': {
        const hx = this.hx - this.x, hz = this.hz - this.z;
        const hd = Math.hypot(hx, hz);
        if (hd < 0.25) {
          this.state = 'idle';
          this.rotY = this.homeRot;
        } else {
          this._move(hx / hd, hz / hd, 1.9, dt, world);
        }
        if (playerOK && dist < AGGRO_RANGE) this.state = 'chase';
        break;
      }
      case 'chase': {
        if (!playerOK || dist > LOSE_RANGE) { this.state = 'return'; this.aggro = false; break; }
        if (dist > 1.2) this._move(nx, nz, 2.75, dt, world);
        else this._turn(Math.atan2(dx, dz), dt, 8);
        if (dist < ATTACK_START && this.attackCd <= 0) {
          this.state = 'windup';
          this.stateT = WINDUP;
        }
        break;
      }
      case 'windup': {
        this._turn(Math.atan2(dx, dz), dt, 6);
        this.stateT -= dt;
        if (this.stateT <= 0) {
          if (playerOK && dist < ATTACK_REACH) {
            const fx = Math.sin(this.rotY), fz = Math.cos(this.rotY);
            if ((dx * fx + dz * fz) / dist > 0.35) {
              player.takeHit(THUG_DMG, this.x, this.z);
            }
          }
          this.state = 'recover';
          this.stateT = RECOVER;
          this.attackCd = 0.85;
        }
        break;
      }
      case 'recover': {
        this._turn(Math.atan2(dx, dz), dt, 6);
        this.stateT -= dt;
        if (this.stateT <= 0) {
          this.state = (playerOK && dist < LOSE_RANGE) ? 'chase' : 'return';
        }
        break;
      }
      case 'stunned': {
        this.stateT -= dt;
        if (this.stateT <= 0) {
          this.state = (playerOK && dist < LOSE_RANGE) ? 'chase' : 'return';
        }
        break;
      }
    }

    // keep out of the player's body
    if (playerOK && this.state !== 'stunned' && dist < 0.72) {
      const push = 0.72 - dist;
      this.x -= nx * push; this.z -= nz * push;
    }

    [this.x, this.z] = resolveCircle(this.x, this.z, this.radius, world, this.y);
    this._pose(dt, world);
  }

  _pose(dt, world) {
    const g = this.model;
    const gy = world.groundHeight(this.x, this.z);
    this.y += (gy - this.y) * Math.min(1, 12 * dt);
    g.position.set(this.x, this.y, this.z);
    g.rotation.y = this.rotY;
    g.rotation.z = 0;

    if (this.state === 'ko') {
      const k = Math.min(1, (KO_TIME - this.koT) / 0.32);
      g.rotation.x = -1.48 * k;                 // flat on his back
      g.position.y = this.y + 0.1 * k;
      this.arms[0].rotation.x = -0.25; this.arms[1].rotation.x = -0.15;
      this.arms[0].rotation.z = -0.45; this.arms[1].rotation.z = 0.45;
      if (this.legs) { this.legs[0].rotation.x = 0.08; this.legs[1].rotation.x = -0.06; }
      if (this.shadow) this.shadow.rotation.x = -Math.PI / 2 - g.rotation.x;
      return;
    }

    if (this.state === 'stunned') {
      const k = Math.max(0, this.stateT) / 0.4;
      g.rotation.x = -0.32 * k;
      this.arms[0].rotation.x = 0.4 * k; this.arms[1].rotation.x = 0.5 * k;
      this.arms[0].rotation.z = -0.35; this.arms[1].rotation.z = 0.35;
      if (this.legs) { this.legs[0].rotation.x = -0.12 * k; this.legs[1].rotation.x = 0.18 * k; }
      if (this.shadow) this.shadow.rotation.x = -Math.PI / 2 - g.rotation.x;
      return;
    }

    if (this.state === 'windup') {
      const p = 1 - Math.max(0, this.stateT) / WINDUP;
      g.rotation.x = -0.1 * p;
      this.arms[0].rotation.x = -0.9; this.arms[0].rotation.z = 0.3;
      this.arms[1].rotation.x = 0.15 + 0.85 * p; this.arms[1].rotation.z = -0.08;  // pulls the punching arm back
      if (this.legs) { this.legs[0].rotation.x = 0.12; this.legs[1].rotation.x = -0.16; }
      if (this.shadow) this.shadow.rotation.x = -Math.PI / 2 - g.rotation.x;
      return;
    }

    if (this.state === 'recover') {
      const k = Math.max(0, this.stateT) / RECOVER;
      g.rotation.x = 0.14 * k;
      this.arms[0].rotation.x = -0.65 * k; this.arms[0].rotation.z = 0.25;
      this.arms[1].rotation.x = -1.85 * k; this.arms[1].rotation.z = -0.05;        // punch extends, then retracts
      if (this.legs) { this.legs[0].rotation.x = 0.12 * k; this.legs[1].rotation.x = -0.16 * k; }
      if (this.shadow) this.shadow.rotation.x = -Math.PI / 2 - g.rotation.x;
      return;
    }

    // walking / idle
    this.phase += dt * (3.2 + (this.moving ? 3.0 : 0));
    const amp = this.moving ? 0.62 : 0.04;
    const s = Math.sin(this.phase);
    if (this.legs) { this.legs[0].rotation.x = s * amp; this.legs[1].rotation.x = -s * amp; }
    this.arms[0].rotation.x = -s * amp * 0.8; this.arms[1].rotation.x = s * amp * 0.8;
    this.arms[0].rotation.z = -0.06; this.arms[1].rotation.z = 0.06;
    g.rotation.x = this.moving ? 0.06 : 0;
    if (this.shadow) this.shadow.rotation.x = -Math.PI / 2 - g.rotation.x;
  }
}

export class Thugs {
  constructor(scene, world) {
    this.list = [
      new Thug(scene, LOOK_A, 2.2, 10.2, Math.PI, world, 0.6),
      new Thug(scene, LOOK_B, 4.5, 11.6, Math.PI, world, 2.4),
    ];
  }

  nearest(x, z, maxDist) {
    let best = null, bd = maxDist;
    for (const t of this.list) {
      if (t.state === 'ko') continue;
      const d = Math.hypot(t.x - x, t.z - z);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  engaged() {
    for (const t of this.list) {
      if (t.state === 'chase' || t.state === 'windup' || t.state === 'recover' || t.state === 'stunned') return true;
    }
    return false;
  }

  // Arjun's punch connecting with a thug (called once per swing at the impact moment)
  tryHit(player) {
    const fx = Math.sin(player.rotY), fz = Math.cos(player.rotY);
    for (const t of this.list) {
      if (t.state === 'ko') continue;
      const dx = t.x - player.x, dz = t.z - player.z;
      const d = Math.hypot(dx, dz) || 1e-4;
      if (d > PLAYER_HIT_REACH) continue;
      if ((dx * fx + dz * fz) / d < 0.4) continue;
      t.takeHit(PLAYER_DMG, dx / d, dz / d);
    }
  }

  resetAll(world) {
    for (const t of this.list) {
      t.hp = t.maxHp; t.x = t.hx; t.z = t.hz;
      t.kx = 0; t.kz = 0; t.state = 'idle'; t.stateT = 0; t.koT = 0;
      t.aggro = false; t.attackCd = 0; t.moving = false; t.rotY = t.homeRot;
      t.y = world.groundHeight(t.x, t.z);
      t.model.rotation.x = 0; t.model.rotation.z = 0;
      t.model.position.set(t.x, t.y, t.z);
      t.model.rotation.y = t.rotY;
    }
  }

  update(dt, player, flags, world) {
    for (const t of this.list) t.step(dt, player, flags, world);

    // keep the two thugs from stacking on each other
    const a = this.list[0], b = this.list[1];
    if (a.state !== 'ko' && b.state !== 'ko') {
      const dx = b.x - a.x, dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d > 1e-4 && d < 0.64) {
        const push = (0.64 - d) * 0.5;
        a.x -= dx / d * push; a.z -= dz / d * push;
        b.x += dx / d * push; b.z += dz / d * push;
      }
    }
  }
}
