// Arjun's pistol: hitscan shot that damages thugs, staggers pedestrians
// and raises police heat if someone is around to see or hear it.
const SHOT_MAX = 32;       // metres
const THUG_DMG = 25;       // 2 shots drop a thug (45 hp)
const PED_STAGGER = 0.9;

function rayWall(ox, oz, dx, dz, maxT, cols, baseY) {
  let best = maxT;
  const y = baseY + 1.3;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (c.y1 < y || c.y0 > y) continue;
    let t0 = 0, t1 = best, ok = true;
    if (Math.abs(dx) < 1e-7) {
      if (ox < c.x0 || ox > c.x1) ok = false;
    } else {
      let a = (c.x0 - ox) / dx, b = (c.x1 - ox) / dx;
      if (a > b) { const s = a; a = b; b = s; }
      if (a > t0) t0 = a;
      if (b < t1) t1 = b;
      if (t0 > t1) ok = false;
    }
    if (ok) {
      if (Math.abs(dz) < 1e-7) {
        if (oz < c.z0 || oz > c.z1) ok = false;
      } else {
        let a = (c.z0 - oz) / dz, b = (c.z1 - oz) / dz;
        if (a > b) { const s = a; a = b; b = s; }
        if (a > t0) t0 = a;
        if (b < t1) t1 = b;
        if (t0 > t1) ok = false;
      }
    }
    if (ok && t0 > 0.001 && t0 < best) best = t0;
  }
  return best;
}

function rayCircle(ox, oz, dx, dz, cx, cz, r) {
  const mx = cx - ox, mz = cz - oz;
  const t = mx * dx + mz * dz;
  if (t < 0) return null;
  const px = ox + dx * t, pz = oz + dz * t;
  const d2 = (cx - px) * (cx - px) + (cz - pz) * (cz - pz);
  if (d2 > r * r) return null;
  return Math.max(0, t - Math.sqrt(r * r - d2));
}

// Returns 'shot', 'empty' or null (not aiming / busy / cooldown).
// out (optional): { x, y, z, hit } filled with the bullet end point for impact FX.
export function firePistol(player, world, thugs, peds, police, out) {
  const res = player.tryFire();
  if (res !== 'shot') return res;

  const dx = Math.sin(player.rotY), dz = Math.cos(player.rotY);
  const ox = player.x + dx * 0.35, oz = player.z + dz * 0.35;

  const wall = rayWall(ox, oz, dx, dz, SHOT_MAX, world.colliders, player.y);
  let bestT = wall, hitThug = null, hitPed = null;
  for (const t of thugs.list) {
    if (t.state === 'ko') continue;
    const tt = rayCircle(ox, oz, dx, dz, t.x, t.z, t.radius + 0.1);
    if (tt !== null && tt < bestT) { bestT = tt; hitThug = t; hitPed = null; }
  }
  for (const p of peds.list) {
    const tt = rayCircle(ox, oz, dx, dz, p.x, p.z, 0.3);
    if (tt !== null && tt < bestT) { bestT = tt; hitPed = p; hitThug = null; }
  }

  let kind = 'none';
  if (hitThug) {
    hitThug.takeHit(player.weaponDamage || THUG_DMG, dx, dz);
    police.crime('shot', hitThug.x, hitThug.z, [], [], player);
    kind = 'thug';
  } else if (hitPed) {
    hitPed.stunT = PED_STAGGER;
    hitPed.look = 0;
    hitPed.runNear = false;
    police.crime('ped', hitPed.x, hitPed.z, [hitPed], [], player);
    kind = 'ped';
  } else if (wall < SHOT_MAX) {
    kind = 'wall';
  }
  if (out) {
    out.hit = kind !== 'none';
    out.kind = kind;
    out.x = ox + dx * bestT;
    out.y = player.y + 1.28;
    out.z = oz + dz * bestT;
  }
  // firing itself is noticed by anyone nearby
  police.crime('shot', ox, oz, [], [], player);
  return 'shot';
}
