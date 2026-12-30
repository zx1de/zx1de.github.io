import * as THREE from '../vendor/three.module.min.js';
import { makeBlobShadow, makeGlowMat } from './fx.js';

const FONT = '"Noto Sans Devanagari", "Nirmala UI", "Mangal", system-ui, sans-serif';
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });

function makeRand(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Tiling asphalt / dirt surface with patches, speckle and cracks.
function surfaceTexture(base, repeatX, repeatY, seed) {
  const t = canvasTex(256, 256, (g, w, h) => {
    const rnd = makeRand(seed);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = rnd() < 0.55 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.05)';
      const bw = 26 + rnd() * 84, bh = 16 + rnd() * 48;
      g.fillRect(rnd() * w, rnd() * h, bw, bh);
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.13)';
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    g.strokeStyle = 'rgba(10,10,12,0.5)'; g.lineWidth = 1.1;
    for (let i = 0; i < 5; i++) {
      let x = rnd() * w, y = rnd() * h;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 44; y += (rnd() - 0.5) * 44; g.lineTo(x, y); }
      g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  return t;
}

// Tiling paver slab texture for footpaths.
function paverTexture(base, repeatX, repeatY, seed) {
  const t = canvasTex(128, 128, (g, w, h) => {
    const rnd = makeRand(seed);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 42; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.06)';
      g.fillRect(rnd() * w, rnd() * h, 8 + rnd() * 18, 6 + rnd() * 12);
    }
    g.strokeStyle = 'rgba(38,34,28,0.42)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.stroke();
      g.beginPath(); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke();
    }
    for (let i = 0; i < 3; i++) {
      g.fillStyle = 'rgba(28,26,22,0.2)';
      g.fillRect(Math.floor(rnd() * 4) * 32 + 1, Math.floor(rnd() * 4) * 32 + 1, 30, 30);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  return t;
}

// Torn, faded street poster.
function posterTexture(idx) {
  const p = [
    { bg: '#6e2c28', t1: 'नयापुर नाइट्स', t2: 'NAYAPUR NIGHTS', fg: '#f0e2c6' },
    { bg: '#233b54', t1: 'खोया-पाया', t2: 'LOST & FOUND', fg: '#e8e0cc' },
    { bg: '#3c5238', t1: 'चाय ₹10', t2: 'PEEPAL CHAI STALL', fg: '#efe6c8' },
  ][idx % 3];
  const t = canvasTex(128, 164, (g, w, h) => {
    const rnd = makeRand(71 + idx * 53);
    g.fillStyle = p.bg; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let i = 0; i < 9; i++) g.fillRect(rnd() * w, rnd() * h, 10 + rnd() * 30, 4 + rnd() * 14);
    g.strokeStyle = p.fg; g.globalAlpha = 0.65; g.lineWidth = 3;
    g.strokeRect(6, 6, w - 12, h - 12); g.globalAlpha = 1;
    g.fillStyle = p.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 26;
    g.font = `700 ${size}px ${FONT}`;
    const tw = g.measureText(p.t1).width;
    if (tw > w - 22) { size = Math.floor(size * (w - 22) / tw); g.font = `700 ${size}px ${FONT}`; }
    g.fillText(p.t1, w / 2, h * 0.36);
    let s2 = 13;
    g.font = `600 ${s2}px ${FONT}`;
    const tw2 = g.measureText(p.t2).width;
    if (tw2 > w - 22) { s2 = Math.floor(s2 * (w - 22) / tw2); g.font = `600 ${s2}px ${FONT}`; }
    g.fillText(p.t2, w / 2, h * 0.56);
    g.globalAlpha = 0.6;
    for (let i = 0; i < 3; i++) g.fillRect(18, h * 0.68 + i * 8, w - 36, 3);
    g.globalAlpha = 1;
    // torn corner + ragged edges
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.moveTo(w, 0); g.lineTo(w - 26, 0); g.lineTo(w, 24); g.closePath(); g.fill();
    for (let i = 0; i < 6; i++) {
      const ex = rnd() * w, ey = rnd() < 0.5 ? 0 : h;
      g.beginPath(); g.ellipse(ex, ey, 7 + rnd() * 8, 5 + rnd() * 5, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  });
  return t;
}

function addPoster(scene, idx, x, y, z, w, h, rotY) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshLambertMaterial({ map: posterTexture(idx), transparent: true, alphaTest: 0.35 })
  );
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  scene.add(m);
}

function dampPatch(scene, x, z, sx, sz, op, angle, y) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = angle;
  const m = makeBlobShadow(1, op, '#1b2328');
  m.scale.set(sx, sz, 1);
  g.add(m);
  scene.add(g);
  return m.material;
}

// Shop sign: Hindi line + English line
export function signTexture(hi, en, bg, fg) {
  return canvasTex(512, 160, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.globalAlpha = 0.7; g.lineWidth = 6;
    g.strokeRect(10, 10, w - 20, h - 20); g.globalAlpha = 1;
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';

    let size = 66;
    g.font = `700 ${size}px ${FONT}`;
    let tw = g.measureText(hi).width;
    if (tw > w - 56) { size = Math.floor(size * (w - 56) / tw); g.font = `700 ${size}px ${FONT}`; }
    g.fillText(hi, w / 2, h * 0.36);

    size = 34;
    g.font = `600 ${size}px ${FONT}`;
    tw = g.measureText(en).width;
    if (tw > w - 56) { size = Math.floor(size * (w - 56) / tw); g.font = `600 ${size}px ${FONT}`; }
    g.fillText(en, w / 2, h * 0.77);
  });
}

// Building facade: base wall + window grid + optional ground-floor shutters,
// with plaster stains, rain grime, AC units and street-level dirt.
function facadeTexture(base, accent, cols, floors, shutter) {
  return canvasTex(384, 384, (g, w, h) => {
    const rnd = makeRand(base.length * 977 + cols * 131 + floors * 37 + (shutter ? 7 : 3));
    g.fillStyle = base; g.fillRect(0, 0, w, h);

    // subtle horizontal plaster bands
    g.fillStyle = accent; g.globalAlpha = 0.12;
    for (let i = 0; i < 7; i++) g.fillRect(0, (i * 74 + 23) % h, w, 4);
    g.globalAlpha = 1;

    // blotchy plaster and exposed brick patches
    for (let i = 0; i < 26; i++) {
      const bw = 18 + rnd() * 70, bh = 12 + rnd() * 46;
      g.fillStyle = rnd() < 0.55 ? 'rgba(0,0,0,0.075)' : 'rgba(255,255,255,0.055)';
      g.fillRect(rnd() * w, rnd() * h, bw, bh);
    }
    for (let i = 0; i < 3; i++) {
      const bx = rnd() * w, by = rnd() * h;
      g.fillStyle = 'rgba(122,64,44,0.35)';
      g.fillRect(bx, by, 34 + rnd() * 30, 20 + rnd() * 18);
      g.strokeStyle = 'rgba(60,30,20,0.25)'; g.lineWidth = 1;
      for (let k = 0; k < 4; k++) {
        g.beginPath(); g.moveTo(bx, by + k * 7); g.lineTo(bx + 60, by + k * 7); g.stroke();
      }
    }

    // rain streaks running down from the parapet
    for (let i = 0; i < 20; i++) {
      const sx = rnd() * w, len = 40 + rnd() * 150;
      const grd = g.createLinearGradient(0, 0, 0, len);
      grd.addColorStop(0, 'rgba(24,20,16,0.3)');
      grd.addColorStop(1, 'rgba(24,20,16,0)');
      g.fillStyle = grd;
      g.fillRect(sx, 0, 4 + rnd() * 9, len);
    }
    // parapet shadow strip + top cornice line
    g.fillStyle = 'rgba(16,14,12,0.34)'; g.fillRect(0, 0, w, 12);
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, 12, w, 5);

    // vertical drain pipes and hanging cables
    for (let i = 0; i < 2; i++) {
      const px = i === 0 ? w * 0.05 : w * 0.95;
      g.fillStyle = 'rgba(38,36,34,0.5)'; g.fillRect(px, 0, 6, h);
      g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(px, 0, 2, h);
    }
    g.strokeStyle = 'rgba(20,18,16,0.4)'; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 22);
    for (let x = 0; x <= w; x += 32) g.lineTo(x, 20 + Math.sin(x * 0.08) * 9);
    g.stroke();

    const groundH = shutter ? Math.floor(h / (floors + 0.7)) : 0;
    const bodyH = h - groundH;
    const winFloors = Math.max(1, floors - (shutter ? 1 : 0));

    for (let f = 0; f < winFloors; f++) {
      const y0 = (f + 0.16) * (bodyH / winFloors);
      const fh = (bodyH / winFloors) * 0.56;
      // floor ledge line between storeys
      g.fillStyle = 'rgba(0,0,0,0.14)';
      g.fillRect(0, y0 - fh * 0.13, w, 4);
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(0, y0 - fh * 0.13 + 4, w, 2);
      for (let ci = 0; ci < cols; ci++) {
        const cw = w / cols;
        const x = ci * cw + cw * 0.18;
        const ww = cw * 0.64;
        // frame + lintel
        g.fillStyle = accent; g.fillRect(x - 5, y0 - 5, ww + 10, fh + 10);
        g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x - 5, y0 - 9, ww + 10, 4);
        // glass with sky reflection gradient
        const gl = g.createLinearGradient(0, y0, 0, y0 + fh);
        gl.addColorStop(0, '#3a4a58');
        gl.addColorStop(0.45, '#1d2831');
        gl.addColorStop(1, '#141b21');
        g.fillStyle = gl; g.fillRect(x, y0, ww, fh);
        g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(x, y0, ww, fh * 0.22);
        // mullion + transom
        g.fillStyle = accent; g.fillRect(x + ww / 2 - 2, y0, 4, fh);
        g.fillRect(x, y0 + fh * 0.35, ww, 3);
        // window grille on some windows
        if (rnd() < 0.4) {
          g.fillStyle = 'rgba(22,22,24,0.75)';
          for (let k = 1; k < 5; k++) g.fillRect(x + (ww * k) / 5, y0 + 3, 2, fh - 6);
        }
        // little awning / chajja on some windows
        if (rnd() < 0.3) {
          g.fillStyle = rnd() < 0.5 ? '#6b3a2c' : '#43525c';
          g.fillRect(x - 8, y0 - 12, ww + 16, 8);
          g.fillStyle = 'rgba(0,0,0,0.25)';
          g.fillRect(x - 8, y0 - 4, ww + 16, 3);
        }
        // sill ledge shadow + occasional window AC unit
        g.fillStyle = 'rgba(0,0,0,0.24)'; g.fillRect(x - 7, y0 + fh + 8, ww + 14, 5);
        g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x - 7, y0 + fh + 5, ww + 14, 2);
        if (rnd() < 0.3) {
          g.fillStyle = '#9a978d'; g.fillRect(x + ww * 0.42, y0 + fh + 13, 34, 20);
          g.fillStyle = 'rgba(0,0,0,0.45)';
          for (let k = 0; k < 4; k++) g.fillRect(x + ww * 0.42 + 4, y0 + fh + 16 + k * 4, 26, 2);
          g.fillStyle = 'rgba(0,0,0,0.3)';
          g.fillRect(x + ww * 0.42 + 35, y0 + fh + 16, 3, 14);
        }
      }
    }

    if (shutter) {
      const sh = groundH - 26;
      const sx = w * 0.06, sw = w * 0.88, sy = h - groundH + 18;
      // shop board strip above the shutter
      g.fillStyle = accent; g.fillRect(sx - 4, sy - 26, sw + 8, 22);
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(sx + 8, sy - 17, sw * 0.4, 4);
      g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(sx + 8, sy - 10, sw * 0.55, 3);
      // rolling shutter
      g.fillStyle = '#4f545b'; g.fillRect(sx, sy, sw, sh);
      g.fillStyle = 'rgba(0,0,0,0.32)';
      for (let y = sy + 6; y < h - 12; y += 10) g.fillRect(sx, y, sw, 3);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      for (let y = sy + 2; y < h - 12; y += 10) g.fillRect(sx, y, sw, 2);
      for (let i = 0; i < 8; i++) {
        g.fillStyle = rnd() < 0.5 ? 'rgba(128,72,34,0.35)' : 'rgba(30,32,34,0.35)';
        g.fillRect(sx + rnd() * sw, sy, 3 + rnd() * 5, 12 + rnd() * 36);
      }
      g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(sx - 5, sy - 4, sw + 10, 5);
      // shutter handle
      g.fillStyle = '#b1b1a8'; g.fillRect(sx + sw * 0.5 - 8, sy + sh - 8, 16, 5);
    }

    // street-level dirt
    const dirt = g.createLinearGradient(0, h - 80, 0, h);
    dirt.addColorStop(0, 'rgba(22,18,14,0)');
    dirt.addColorStop(1, 'rgba(22,18,14,0.46)');
    g.fillStyle = dirt; g.fillRect(0, h - 80, w, 80);
  });
}

// Striped canvas awning for shop fronts
function awningTexture(c1, c2) {
  return canvasTex(128, 32, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 === 0 ? c1 : c2;
      g.fillRect(i * 16, 0, 16, h);
    }
    g.fillStyle = 'rgba(0,0,0,0.16)';
    for (let i = 0; i < 70; i++) {
      g.fillRect((i * 37) % w, (i * 13) % h, 4, 2);
    }
  });
}

function addSign(scene, hi, en, bg, fg, x, y, z, w, h, rotY) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: signTexture(hi, en, bg, fg) })
  );
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  scene.add(m);
  return m;
}

function building(scene, colliders, o) {
  const w = o.x1 - o.x0, d = o.z1 - o.z0;
  const cx = (o.x0 + o.x1) / 2, cz = (o.z0 + o.z1) / 2;
  const floors = Math.max(1, Math.round(o.h / 2.8));
  const cols = Math.max(2, Math.round(w / 2.3));
  const facadeTex = facadeTexture(o.base, o.accent || '#6a5c4c', cols, floors, !!o.shutter);
  const side = new THREE.MeshStandardMaterial({
    map: facadeTex, bumpMap: facadeTex, bumpScale: 0.45, roughness: 0.88, metalness: 0,
  });
  const roof = lam('#4d453e');
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, o.h, d), [side, side, roof, roof, side, side]);
  mesh.position.set(cx, o.h / 2, cz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  if (colliders) colliders.push({ x0: o.x0, y0: 0, x1: o.x1, y1: o.h, z0: o.z0, z1: o.z1 });

  // parapet wall + roof slab rim
  const trim = lam(o.parapet || '#6e6558');
  const rim = (rw, rd, rx, rz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.42, rd), trim);
    m.position.set(rx, o.h + 0.21, rz);
    m.castShadow = true;
    scene.add(m);
  };
  rim(w + 0.24, 0.24, cx, o.z0 + 0.08);
  rim(w + 0.24, 0.24, cx, o.z1 - 0.08);
  rim(0.24, d, o.x0 + 0.08, cz);
  rim(0.24, d, o.x1 - 0.08, cz);

  // cornice band between ground floor and the floors above
  const corn = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.16, d + 0.18), lam('#5b5147'));
  corn.position.set(cx, 2.85, cz);
  corn.castShadow = true;
  scene.add(corn);

  // street face details: a couple of projecting AC boxes and a drain pipe
  const frontZ = o.z0 > 0 ? o.z0 : o.z1;
  const faceDir = o.z0 > 0 ? -1 : 1;
  const rnd = makeRand(o.x0 * 97 + o.x1 * 13 + o.h * 7 + 11);
  const acMat = lam('#a8a59a'), acDark = lam('#6b6a64');
  const acCount = Math.min(3, 1 + Math.floor(rnd() * 2));
  for (let i = 0; i < acCount; i++) {
    const ax = o.x0 + 1.1 + rnd() * Math.max(0.4, w - 2.2);
    const ay = 3.5 + Math.floor(rnd() * Math.max(1, floors - 1)) * 2.6;
    if (ay > o.h - 1.2) continue;
    const ac = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.3), acMat);
    ac.position.set(ax, ay, frontZ + faceDir * 0.15);
    ac.castShadow = true;
    scene.add(ac);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.02), acDark);
    grille.position.set(ax, ay - 0.06, frontZ + faceDir * 0.31);
    scene.add(grille);
  }
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, o.h, 6), lam('#4a4742'));
  pipe.position.set(o.x0 + 0.28, o.h / 2, frontZ + faceDir * 0.09);
  scene.add(pipe);

  // shop awning under the cornice on shuttered buildings
  if (o.shutter) {
    const rndA = makeRand(o.x0 * 31 + o.z1 * 17 + 5);
    const pal = [['#7a2f2a', '#e4d8bd'], ['#23465a', '#dfd6c0'], ['#3c5238', '#e2d8bf'], ['#6b4a22', '#e6dcc4']];
    const pc = pal[Math.floor(rndA() * pal.length)];
    const aw = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(w * 0.72, 3.4), 0.05, 0.85),
      new THREE.MeshStandardMaterial({
        map: awningTexture(pc[0], pc[1]), roughness: 0.85, metalness: 0, side: THREE.DoubleSide,
      })
    );
    aw.position.set(cx, 2.42, frontZ + faceDir * 0.45);
    aw.rotation.x = faceDir * 0.32;
    scene.add(aw);
  }

  // a small projecting balcony with railing on taller buildings
  if (floors >= 2 && w >= 5.2) {
    const rnd3 = makeRand(o.x0 * 13 + o.h * 29 + 3);
    const bx = cx + (rnd3() - 0.5) * Math.max(0.5, w - 3.2);
    const by = Math.max(3.9, o.h * 0.58);
    if (by < o.h - 1.4) {
      const slabM = lam('#7b7264'), railM = lam('#3a3c40');
      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 0.6), slabM);
      slab.position.set(bx, by, frontZ + faceDir * 0.3); slab.castShadow = true; scene.add(slab);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.05, 0.05), railM);
      rail.position.set(bx, by + 0.58, frontZ + faceDir * 0.58); scene.add(rail);
      for (let i = -3; i <= 3; i++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.56, 0.04), railM);
        bar.position.set(bx + i * 0.32, by + 0.3, frontZ + faceDir * 0.58); scene.add(bar);
      }
      for (const s of [-1, 1]) {
        const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.58), railM);
        sideRail.position.set(bx + s * 0.98, by + 0.58, frontZ + faceDir * 0.3); scene.add(sideRail);
      }
      if (rnd3() < 0.5) {
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.42), lam(rnd3() < 0.5 ? '#b45a52' : '#d8cfb8'));
        cloth.position.set(bx + 0.5, by + 0.2, frontZ + faceDir * 0.6);
        cloth.rotation.y = faceDir > 0 ? 0 : Math.PI;
        scene.add(cloth);
      }
    }
  }
}

function pole(scene, colliders, x, z, gy, lamps) {
  const mat = lam('#7f7a70');
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 7, 8), mat);
  p.position.set(x, gy + 3.5, z); p.castShadow = true; scene.add(p);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.5, 8), lam('#6a655c'));
  base.position.set(x, gy + 0.25, z); scene.add(base);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 1.6), mat);
  arm.position.set(x, gy + 6.7, z); scene.add(arm);

  // street lamp fixture leaning over the road (lit after dark)
  const dir = z < 0 ? 1 : -1;
  const lampArm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.8), lam('#5d5a52'));
  lampArm.position.set(x, gy + 6.95, z + dir * 0.36); scene.add(lampArm);
  const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.28), lam('#45433d'));
  lampHead.position.set(x, gy + 6.88, z + dir * 0.78); scene.add(lampHead);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), bulbMat);
  bulb.position.set(x, gy + 6.75, z + dir * 0.78); scene.add(bulb);
  const poolMat = makeGlowMat('#ffc46b', 0);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(x, 0.045, z + dir * 1.9); scene.add(pool);
  if (lamps) lamps.push({ bulb: bulbMat, pool: poolMat });

  colliders.push({ x0: x - 0.16, y0: 0, x1: x + 0.16, y1: 7, z0: z - 0.16, z1: z + 0.16 });
  return { x, y: gy + 6.65, z };
}

function wire(scene, a, b, sag) {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push(new THREE.Vector3(
      a.x + (b.x - a.x) * t,
      a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t),
      a.z + (b.z - a.z) * t
    ));
  }
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: '#22201e' })
  );
  scene.add(line);
}

// Peepal Chai Stall — the P01 goal
function chaiStall(scene, colliders) {
  const g = new THREE.Group();
  g.position.set(3.4, 0, 14.0);
  const wood = lam('#8a5a33'), woodDark = lam('#6b4426'), steel = lam('#9a9fa3'), dark = lam('#2a2a2c');

  const add = (geo, mat, px, py, pz) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); g.add(m); return m;
  };

  add(new THREE.BoxGeometry(2.0, 0.95, 0.8), wood, 0, 0.475, 0.4);           // counter
  add(new THREE.BoxGeometry(2.06, 0.08, 0.86), woodDark, 0, 0.99, 0.4);     // counter top
  add(new THREE.BoxGeometry(2.0, 0.5, 0.04), woodDark, 0, 0.45, 0.0);       // front panel

  for (const px of [-0.95, 0.95]) {
    for (const pz of [0.08, 0.74]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.35, 6), woodDark);
      p.position.set(px, 1.17, pz); g.add(p);
    }
  }
  const roof = add(new THREE.BoxGeometry(2.3, 0.06, 1.25), lam('#3e6b8c'), 0, 2.42, 0.42);
  roof.rotation.x = 0.08;

  add(new THREE.BoxGeometry(0.36, 0.14, 0.36), dark, 0.45, 1.04, 0.45);     // stove
  add(new THREE.CylinderGeometry(0.12, 0.14, 0.24, 10), steel, 0.45, 1.24, 0.45); // kettle
  add(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 8), steel, 0.45, 1.38, 0.45);

  [-0.4, -0.24, -0.08].forEach((px, i) => {
    add(new THREE.CylinderGeometry(0.045, 0.035, 0.09, 8), lam('#d9d2c4'), px, 1.08, 0.36 + (i % 2) * 0.12);
  });

  const jar = add(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 10),
    new THREE.MeshLambertMaterial({ color: '#cfe0da', transparent: true, opacity: 0.55 }), -0.78, 1.16, 0.42);
  jar.renderOrder = 1;

  // hanging bulb + warm ground pool (lit after dark)
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0 });
  add(new THREE.SphereGeometry(0.09, 8, 6), bulbMat, 0, 2.16, 0.3);
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 5), dark, 0, 2.3, 0.3);
  const poolMat = makeGlowMat('#ffc46b', 0);
  const pool = add(new THREE.PlaneGeometry(6, 6), poolMat, 0, 0.045, -1.2);
  pool.rotation.x = -Math.PI / 2;

  // Sign board above the canopy, facing the lane (-Z)
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 0.56),
    new THREE.MeshBasicMaterial({ map: signTexture('पीपल चाय स्टॉल', 'PEEPAL CHAI', '#f2c21a', '#3a1d0a') })
  );
  sign.position.set(0, 2.9, -0.02);
  sign.rotation.y = Math.PI;
  g.add(sign);
  add(new THREE.BoxGeometry(2.3, 0.64, 0.05), woodDark, 0, 2.9, 0.05);

  g.traverse((o) => { if (o.isMesh && o.material && !o.material.transparent) o.castShadow = true; });
  scene.add(g);
  colliders.push({ x0: 2.36, y0: 0, x1: 4.44, y1: 1.05, z0: 13.94, z1: 14.86 });
  return { bulb: bulbMat, pool: poolMat };
}

export function buildWorld(scene) {
  const colliders = [];
  const wetMats = [];      // ground/road/footpath materials that darken in the rain
  const puddleMats = [];   // damp patches that swell in the rain
  const G = 0.15; // footpath height

  const puddle = (...a) => {
    const m = dampPatch(scene, ...a);
    m.userData.baseOp = m.opacity;
    puddleMats.push(m);
  };

  // ---------- ground + roads (procedural gritty surfaces) ----------
  const groundTex = surfaceTexture('#756c5e', 20, 16, 3);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex, bumpMap: groundTex, bumpScale: 0.4, roughness: 0.92, metalness: 0,
  });
  wetMats.push(groundMat);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(116, 96), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; scene.add(ground);

  const roadTex = surfaceTexture('#34363b', 17, 2, 5);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex, bumpMap: roadTex, bumpScale: 0.45, roughness: 0.68, metalness: 0.04, envMapIntensity: 0.4,
  });
  wetMats.push(roadMat);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(68, 8), roadMat);
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0.006, 0); road.receiveShadow = true; scene.add(road);

  const laneTex = surfaceTexture('#3b3d41', 1.2, 4.2, 9);
  const laneMat = new THREE.MeshStandardMaterial({
    map: laneTex, bumpMap: laneTex, bumpScale: 0.45, roughness: 0.7, metalness: 0.04, envMapIntensity: 0.4,
  });
  wetMats.push(laneMat);
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 16), laneMat);
  lane.rotation.x = -Math.PI / 2; lane.position.set(3.25, 0.008, 12); lane.receiveShadow = true; scene.add(lane);
  // second south lane (Meera Gali) branching off the west end of the main road
  const lane2 = new THREE.Mesh(new THREE.PlaneGeometry(4, 9.6), laneMat);
  lane2.rotation.x = -Math.PI / 2; lane2.position.set(-25, 0.008, 11.2); lane2.receiveShadow = true; scene.add(lane2);

  const footpath = (x0, x1, z0, z1, seed) => {
    const tex = paverTexture('#978f81', (x1 - x0) / 1.2, (z1 - z0) / 1.2, seed);
    const mat = new THREE.MeshStandardMaterial({
      map: tex, bumpMap: tex, bumpScale: 0.35, roughness: 0.88, metalness: 0,
    });
    wetMats.push(mat);
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, G, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, G / 2, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m);
  };
  footpath(-34, -27, 4, 6.5, 24);
  footpath(-23, 1, 4, 6.5, 21);
  footpath(5.5, 34, 4, 6.5, 22);
  footpath(-34, 34, -6.5, -4, 23);

  // raised loading bay off the north-east footpath (the delivery truck parks here)
  const bayTex = surfaceTexture('#8a8479', 2.4, 0.55, 57);
  const bayMat = new THREE.MeshStandardMaterial({
    map: bayTex, bumpMap: bayTex, bumpScale: 0.35, roughness: 0.88, metalness: 0,
  });
  wetMats.push(bayMat);
  const bay = new THREE.Mesh(new THREE.BoxGeometry(4.7, G, 1.0), bayMat);
  bay.position.set(17.15, G / 2, -3.5); bay.receiveShadow = true; scene.add(bay);

  // kerb stones along the road edges
  const curbMat = lam('#8a8478');
  const curb = (x0, x1, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.19, 0.18), curbMat);
    m.position.set((x0 + x1) / 2, 0.095, z); scene.add(m);
  };
  curb(-34, -27, 4.12);
  curb(-23, 1, 4.12);
  curb(5.5, 34, 4.12);
  curb(-34, 34, -4.12);

  // ---------- road markings (worn paint) ----------
  const mark = new THREE.MeshLambertMaterial({
    color: '#c6bfae', transparent: true, opacity: 0.72,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const stripe = (x, z, w, d) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mark);
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); scene.add(m);
  };
  for (let x = -32; x <= 32; x += 4) stripe(x, 0, 1.8, 0.14);          // main road dashes
  for (let z = 8.4; z <= 15.4; z += 2.2) stripe(3.25, z, 0.12, 1.1);   // lane dashes
  for (let z = 7.2; z <= 15.4; z += 2.2) stripe(-25, z, 0.12, 1.1);    // Meera Gali dashes
  for (let i = 0; i < 5; i++) stripe(6.6 + i * 0.62, 0, 0.34, 7.2);    // zebra crossing

  // manhole covers
  const manhole = (mx, mz) => {
    const mh = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), lam('#2c2f32'));
    mh.rotation.x = -Math.PI / 2; mh.position.set(mx, 0.024, mz); scene.add(mh);
    const inner = new THREE.Mesh(new THREE.RingGeometry(0.27, 0.31, 16), lam('#3b3e41'));
    inner.rotation.x = -Math.PI / 2; inner.position.set(mx, 0.026, mz); scene.add(inner);
  };
  manhole(-6.5, 0.9);
  manhole(11.2, -1.2);
  manhole(-22.4, -1.8);
  manhole(24.6, 1.4);

  // damp patches / puddles on the tarmac
  puddle(-8.6, 2.6, 1.7, 1.05, 0.42, 0.3, 0.03);
  puddle(2.4, -2.4, 1.45, 0.9, 0.38, 1.2, 0.03);
  puddle(14.4, 2.1, 1.8, 1.0, 0.4, 2.1, 0.03);
  puddle(4.65, 9.2, 0.7, 1.2, 0.34, 0.4, 0.03);
  puddle(-12.8, 9.0, 1.05, 0.75, 0.36, 0.7, G + 0.02); // oil stain inside the garage
  puddle(-24.6, 10.2, 0.75, 1.05, 0.34, 0.5, 0.03);
  puddle(26.4, -1.4, 1.6, 0.95, 0.38, 0.9, 0.03);
  puddle(-28.5, 1.8, 1.5, 0.9, 0.36, 2.4, 0.03);

  // ---------- south side buildings (front face z = 6.5, facing -Z) ----------
  building(scene, colliders, { x0: -9, x1: 1.0, z0: 6.5, z1: 14, h: 6.6, base: '#c2b69c', shutter: true });
  building(scene, colliders, { x0: 5.5, x1: 12, z0: 6.5, z1: 14, h: 5.4, base: '#b9947e', shutter: true });
  building(scene, colliders, { x0: 12, x1: 19.6, z0: 6.5, z1: 15, h: 9.2, base: '#9ba898' });
  building(scene, colliders, { x0: 1.0, x1: 5.5, z0: 16, z1: 20, h: 5.6, base: '#b0a28b', shutter: true });

  addSign(scene, 'शर्मा जनरल स्टोर', 'SHARMA GENERAL STORE', '#145a3c', '#fff3dd', -4.0, 3.8, 6.44, 5.2, 1.3, Math.PI);
  addSign(scene, 'मेहर प्रिंटर्स', 'MEHER PRINTERS', '#8a1f1f', '#ffe9c9', 8.75, 3.2, 6.44, 4.0, 1.0, Math.PI);
  addSign(scene, 'साई अपार्टमेंट्स', 'SAI APARTMENTS', '#2f2f5e', '#ffffff', 15.8, 4.4, 6.44, 4.2, 1.05, Math.PI);
  addSign(scene, 'गुप्ता क्लोथ स्टोर', 'GUPTA CLOTH STORE', '#b5651d', '#fff3dd', 3.25, 3.4, 15.94, 3.6, 0.9, Math.PI);
  addSign(scene, 'पीपल गली', 'PEEPAL GALI', '#1c4f8a', '#ffffff', 5.46, 2.8, 8.0, 1.5, 0.5, -Math.PI / 2);

  // torn posters on the walls
  addPoster(scene, 0, -2.3, 1.6, 6.46, 0.55, 0.72, Math.PI);
  addPoster(scene, 1, -7.4, 1.55, 6.46, 0.5, 0.66, Math.PI);
  addPoster(scene, 2, 5.44, 1.55, 8.35, 0.46, 0.6, -Math.PI / 2);

  // ---------- north side buildings (front face z = -6.5, facing +Z) ----------
  building(scene, colliders, { x0: -19.6, x1: -11, z0: -16, z1: -6.5, h: 6.2, base: '#b8a284', shutter: true });
  building(scene, colliders, { x0: -11, x1: -2.2, z0: -16, z1: -6.5, h: 8.4, base: '#93a1a9', shutter: true });
  building(scene, colliders, { x0: -2.2, x1: 6.2, z0: -16, z1: -6.5, h: 5.2, base: '#b39586', shutter: true });
  building(scene, colliders, { x0: 6.2, x1: 19.6, z0: -16, z1: -6.5, h: 10.2, base: '#ab9c80', shutter: true });

  addSign(scene, 'बालाजी ऑटो पार्ट्स', 'BALAJI AUTO PARTS', '#1d3f66', '#fff3dd', -15.3, 3.6, -6.44, 4.8, 1.2, 0);
  addSign(scene, 'नयापुर बैंक', 'NAYAPUR BANK', '#0f4c81', '#ffffff', -6.6, 3.7, -6.44, 4.4, 1.1, 0);
  addSign(scene, 'अम्मा किराना', 'AMMA KIRANA', '#7a3b12', '#fff3dd', 2.0, 3.3, -6.44, 4.2, 1.05, 0);
  addSign(scene, 'होटल सूर्या', 'HOTEL SURYA', '#6b1f2a', '#ffe9c9', 13.0, 3.9, -6.44, 5.0, 1.25, 0);

  addPoster(scene, 1, -10.3, 1.55, -6.46, 0.5, 0.66, 0);
  addPoster(scene, 0, 4.9, 1.5, -6.46, 0.52, 0.68, 0);

  // ---------- extended west & east blocks (bigger city) ----------
  // south-west: two shops flanking the new Meera Gali lane, a dead-end shop and back row
  building(scene, colliders, { x0: -34, x1: -27, z0: 6.5, z1: 15, h: 8.4, base: '#b8a284', shutter: true });
  building(scene, colliders, { x0: -23, x1: -20, z0: 6.5, z1: 14, h: 6.8, base: '#a9927e', shutter: true });
  building(scene, colliders, { x0: -27, x1: -23, z0: 16.2, z1: 22, h: 7.6, base: '#9b8e7c', shutter: true });
  building(scene, colliders, { x0: -34, x1: -27, z0: 15.2, z1: 22, h: 9.4, base: '#9da39f' });
  building(scene, colliders, { x0: -23, x1: -20, z0: 14.2, z1: 22, h: 6.0, base: '#b0a08a' });
  addSign(scene, 'सोहन किराना स्टोर', 'SOHAN KIRANA STORE', '#2e6a49', '#fff3dd', -30.6, 3.6, 6.44, 4.8, 1.15, Math.PI);
  addSign(scene, 'नयापुर पुस्तक भंडार', 'NAYAPUR BOOK DEPOT', '#4b3a66', '#f2e8cf', -25, 3.0, 16.14, 3.6, 0.85, Math.PI);
  addSign(scene, 'मीरा गली', 'MEERA GALI', '#274b7a', '#ffffff', -23.06, 2.9, 9.6, 1.5, 0.5, -Math.PI / 2);

  // north-west blocks
  building(scene, colliders, { x0: -34, x1: -27.3, z0: -16, z1: -6.5, h: 9.6, base: '#9aa5a8', shutter: true });
  building(scene, colliders, { x0: -27.3, x1: -20, z0: -16, z1: -6.5, h: 7.2, base: '#b39680', shutter: true });
  addSign(scene, 'गुप्ता ज्वेलर्स', 'GUPTA JEWELLERS', '#7a5a1c', '#fff3dd', -30.4, 3.7, -6.44, 4.4, 1.05, 0);
  addSign(scene, 'नयापुर राशन डिपो', 'NAYAPUR RATION DEPOT', '#5a3d2b', '#fff3dd', -23.6, 3.5, -6.44, 4.2, 1.0, 0);

  // south-east blocks
  building(scene, colliders, { x0: 20.3, x1: 27, z0: 6.5, z1: 14, h: 6.2, base: '#b7a58b', shutter: true });
  building(scene, colliders, { x0: 27.4, x1: 34, z0: 6.5, z1: 15.5, h: 10.4, base: '#93a4a0' });
  building(scene, colliders, { x0: 20.3, x1: 26.8, z0: 14.2, z1: 22, h: 8.2, base: '#a79082' });
  building(scene, colliders, { x0: 27.4, x1: 34, z0: 15.7, z1: 22, h: 8.8, base: '#8e989b' });
  addSign(scene, 'नयापुर टायर्स', 'NAYAPUR TYRES', '#3b3b3f', '#ffe9a8', 23.6, 3.4, 6.44, 4.4, 1.05, Math.PI);

  // north-east blocks
  building(scene, colliders, { x0: 20.2, x1: 27, z0: -16, z1: -6.5, h: 8.6, base: '#a5937f', shutter: true });
  building(scene, colliders, { x0: 27.4, x1: 34, z0: -16, z1: -6.5, h: 11.2, base: '#8d999f', shutter: true });
  addSign(scene, 'नयापुर ट्रैवल्स', 'NAYAPUR TRAVELS', '#1f5b6b', '#fff3dd', 23.6, 3.7, -6.44, 4.4, 1.05, 0);
  addSign(scene, 'रॉयल फर्नीचर', 'ROYAL FURNITURE', '#6b3a20', '#ffe9c9', 30.7, 3.8, -6.44, 4.4, 1.05, 0);

  // north back row (taller roofs visible over the front shops, adds skyline depth)
  building(scene, colliders, { x0: -32, x1: -24, z0: -22, z1: -16.3, h: 11.2, base: '#8e979b' });
  building(scene, colliders, { x0: -23.4, x1: -13, z0: -22, z1: -16.3, h: 13.4, base: '#9a8f80' });
  building(scene, colliders, { x0: -12.4, x1: -3, z0: -22, z1: -16.3, h: 9.6, base: '#93a0a6' });
  building(scene, colliders, { x0: -2.4, x1: 8, z0: -22, z1: -16.3, h: 12.6, base: '#9f9281' });
  building(scene, colliders, { x0: 8.6, x1: 19, z0: -22, z1: -16.3, h: 10.4, base: '#8f9aa0' });
  building(scene, colliders, { x0: 19.6, x1: 30, z0: -22, z1: -16.3, h: 14.2, base: '#988d7d' });
  addPoster(scene, 0, 21.5, 1.55, 6.46, 0.52, 0.68, Math.PI);
  addPoster(scene, 1, -30.2, 1.5, -6.46, 0.5, 0.66, 0);
  addPoster(scene, 2, 29.2, 1.55, 6.46, 0.46, 0.6, Math.PI);

  // rooftop clutter: water tanks and stair heads for a lived-in skyline
  const tankMat = lam('#3c3f43');
  const tank = (x, y, z) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.5, 12), tankMat);
    m.position.set(x, y + 0.78, z); m.castShadow = true; scene.add(m);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.79, 0.79, 0.12, 12), lam('#2e3134'));
    cap.position.set(x, y + 1.59, z); scene.add(cap);
    colliders.push({ x0: x - 0.79, y0: y, x1: x + 0.79, y1: y + 1.65, z0: z - 0.79, z1: z + 0.79 });
  };
  tank(8.2, 5.4, 11.2);
  tank(-15.2, 6.2, -11.5);
  tank(14.5, 10.2, -11.0);
  const stairHead = (x, y, z, w, h, d) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam('#665f55'));
    m.position.set(x, y + h / 2, z); m.castShadow = true; scene.add(m);
    colliders.push({ x0: x - w / 2, y0: y, x1: x + w / 2, y1: y + h, z0: z - d / 2, z1: z + d / 2 });
  };
  stairHead(15.6, 9.2, 10.4, 1.5, 1.3, 1.6);
  stairHead(-6.6, 8.4, -11.4, 1.4, 1.2, 1.5);

  // ---------- Arjun's garage (open-front shell) ----------
  const gx0 = -17, gx1 = -9, gz0 = 6.5, gz1 = 12, gh = 3.2;
  const wallMat = lam('#b3a288'), roofMat = lam('#5c554b');

  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(gx1 - gx0, G, gz1 - gz0),
    new THREE.MeshLambertMaterial({ map: surfaceTexture('#8e887c', 3.5, 2.4, 41) })
  );
  slab.position.set((gx0 + gx1) / 2, G / 2, (gz0 + gz1) / 2); scene.add(slab);

  const wall = (x, z, w, d, h) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, G + h / 2, z); m.castShadow = true; scene.add(m);
    colliders.push({ x0: x - w / 2, y0: G, x1: x + w / 2, y1: G + h, z0: z - d / 2, z1: z + d / 2 });
  };
  wall(gx0 - 0.1, (gz0 + gz1) / 2, 0.2, gz1 - gz0, gh);          // left
  wall(gx1 + 0.1, (gz0 + gz1) / 2, 0.2, gz1 - gz0, gh);          // right
  wall((gx0 + gx1) / 2, gz1 + 0.1, gx1 - gx0 + 0.4, 0.2, gh);    // back

  const roof = new THREE.Mesh(new THREE.BoxGeometry(gx1 - gx0 + 0.5, 0.22, gz1 - gz0 + 0.3), roofMat);
  roof.position.set((gx0 + gx1) / 2, G + gh + 0.11, (gz0 + gz1) / 2); roof.castShadow = true; scene.add(roof);
  colliders.push({ x0: gx0 - 0.25, y0: G + gh, x1: gx1 + 0.3, y1: G + gh + 0.22, z0: gz0 - 0.15, z1: gz1 + 0.3 });

  addSign(scene, 'अर्जुन ऑटो वर्क्स', 'ARJUN AUTO WORKS', '#16355c', '#f5e9c8', -13, 3.55, 6.33, 4.4, 0.9, Math.PI);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.75, 10), lam('#7c2f25'));
  barrel.position.set(-16.2, G + 0.375, 11.2); scene.add(barrel);
  colliders.push({ x0: -16.55, y0: G, x1: -15.85, y1: G + 0.75, z0: 10.85, z1: 11.55 });

  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.6), lam('#6f5439'));
  bench.position.set(-11.2, G + 0.45, 11.35); scene.add(bench);
  colliders.push({ x0: -12.55, y0: G, x1: -9.85, y1: G + 0.9, z0: 11.0, z1: 11.7 });

  // ---------- street props (drivable autos are created in main) ----------

  const lamps = [];
  const poleTop = (x, z, gy) => pole(scene, colliders, x, z, gy, lamps);
  const northX = [-31, -23, -15, -7, 1, 9, 17, 25, 33];
  let prev = null;
  for (const x of northX) {
    const top = poleTop(x, -4.45, G);
    if (prev) {
      for (const off of [-0.7, 0.7]) {
        wire(scene, { x: prev.x, y: prev.y, z: prev.z + off }, { x: top.x, y: top.y, z: top.z + off }, 0.55);
      }
    }
    prev = top;
  }
  const southA = poleTop(-5, 4.45, G);
  const southB = poleTop(12.5, 4.45, G);
  const southC = poleTop(-29.5, 4.45, G);
  const southD = poleTop(22.5, 4.45, G);
  wire(scene, { x: 9, y: 6.8, z: -4.45 }, { x: southB.x, y: southB.y, z: southB.z }, 0.8);
  wire(scene, { x: -9, y: 6.8, z: -4.45 }, { x: southA.x, y: southA.y, z: southA.z }, 0.7);
  wire(scene, { x: -31, y: 6.8, z: -4.45 }, { x: southC.x, y: southC.y, z: southC.z }, 0.7);
  wire(scene, { x: 25, y: 6.8, z: -4.45 }, { x: southD.x, y: southD.y, z: southD.z }, 0.7);
  wire(scene, { x: 1, y: 6.8, z: -4.45 }, { x: 3.2, y: 5.62, z: 15.95 }, 0.5);

  // ---------- chai stall + goal ----------
  const chaiLights = chaiStall(scene, colliders);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.18, 36),
    new THREE.MeshBasicMaterial({ color: '#f2a03d', transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(3.4, 0.03, 12.3);
  scene.add(ring);

  // ---------- distant skyline backdrop (purely visual, outside the play area) ----------
  const farCols = [];
  const farB = (x0, x1, z0, z1, h, base) => building(scene, farCols, { x0, x1, z0, z1, h, base, accent: '#5c5850' });
  farB(-36, -24, -38, -27, 15, '#8e989e');
  farB(-23, -12, -40, -28, 18, '#978c7d');
  farB(-11, 2, -38, -27, 12, '#a29485');
  farB(3, 15, -41, -28, 16, '#8d9590');
  farB(16, 27, -38, -27, 13, '#9f9077');
  farB(28, 38, -37, -26, 17, '#929aa0');
  farB(-36, -25, 28, 38, 14, '#9b9386');
  farB(-24, -12, 29, 40, 11, '#8e979b');
  farB(-11, 1, 29, 39, 16, '#a08f80');
  farB(2, 14, 28, 39, 12, '#959c99');
  farB(15, 26, 28, 38, 15, '#998c7b');
  farB(27, 37, 27, 38, 13, '#8b939a');
  farB(-52, -42, -20, -8, 16, '#93979a');
  farB(-52, -42, -6, 6, 12, '#9c9182');
  farB(-52, -43, 8, 20, 14, '#8e9693');
  farB(42, 52, -20, -8, 13, '#96999c');
  farB(42, 52, -6, 6, 17, '#9e9284');
  farB(42, 52, 8, 20, 12, '#8f9896');

  // ---------- trees (peepal shade along the footpaths) ----------
  const tree = (x, z, gy, s) => {
    const tr = new THREE.Group();
    const bark = lam('#5b4835');
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * s, 0.28 * s, 3.2 * s, 7), bark);
    trunk.position.y = 1.6 * s; trunk.castShadow = true; tr.add(trunk);
    for (const [ax, az, tilt] of [[-0.5, 0.15, 0.6], [0.55, -0.2, -0.55], [0.1, 0.5, 0.5]]) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.1 * s, 1.5 * s, 6), bark);
      br.position.set(ax * s * 0.6, (3.1 + 0.4) * s, az * s * 0.6);
      br.rotation.z = tilt; br.rotation.x = az * 1.4;
      tr.add(br);
    }
    const leafMats = [
      new THREE.MeshLambertMaterial({ color: '#3d5a37', flatShading: true }),
      new THREE.MeshLambertMaterial({ color: '#486843', flatShading: true }),
      new THREE.MeshLambertMaterial({ color: '#324b30', flatShading: true }),
    ];
    const blobs = [
      [0, 4.55, 0, 1.45, 0], [-1.05, 4.05, 0.3, 1.05, 1], [1.0, 4.15, -0.25, 1.1, 2],
      [0.2, 5.25, 0.25, 1.0, 1], [-0.35, 3.95, -0.95, 0.95, 2], [0.55, 4.3, 0.95, 0.9, 0],
    ];
    for (const [bx, by, bz, br2, mi] of blobs) {
      const f = new THREE.Mesh(new THREE.IcosahedronGeometry(br2 * s, 0), leafMats[mi]);
      f.position.set(bx * s, by * s, bz * s);
      f.rotation.set(bx, by, bz);
      f.castShadow = true;
      tr.add(f);
    }
    tr.position.set(x, gy, z);
    scene.add(tr);
    colliders.push({ x0: x - 0.26 * s, y0: gy, x1: x + 0.26 * s, y1: gy + 3.2 * s, z0: z - 0.26 * s, z1: z + 0.26 * s });
  };
  tree(-11.6, -4.62, G, 1.0);
  tree(14.6, -4.66, G, 0.92);
  tree(-17.4, 4.6, G, 0.95);
  tree(-26.8, -4.62, G, 0.95);
  tree(29, -4.66, G, 0.9);
  tree(27.8, 4.6, G, 0.95);
  tree(-31.4, 4.6, G, 0.9);

  // ---------- street clutter: crates, bins, pots, bench, handcart, hoarding ----------
  const crate = (x, y, z, w, rot) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, w, w), lam('#8a6b45'));
    m.position.set(x, y + w / 2, z); m.rotation.y = rot || 0;
    m.castShadow = true; scene.add(m);
    const tape = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, w * 0.14, w + 0.01), lam('#5d462c'));
    tape.position.copy(m.position); tape.rotation.y = m.rotation.y; scene.add(tape);
  };
  crate(0.55, G, -6.16, 0.58, 0.12);
  crate(0.6, G + 0.58, -6.16, 0.5, -0.3);
  crate(1.18, G, -6.2, 0.46, 0.4);
  colliders.push({ x0: 0.2, y0: G, x1: 1.45, y1: G + 1.1, z0: -6.45, z1: -5.86 });

  const bin = (x, z, gy) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.64, 10), lam('#3f4c3e'));
    b.position.set(x, gy + 0.32, z); b.castShadow = true; scene.add(b);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.07, 10), lam('#2c352b'));
    lid.position.set(x, gy + 0.67, z); scene.add(lid);
  };
  bin(-13.3, 6.12, G);
  bin(18.7, -6.1, G);
  bin(6.4, -4.25, G);
  bin(-25.9, 6.15, G);
  bin(21.6, -6.18, G);

  const pot = (x, z, gy) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.32, 8), lam('#7a4a33'));
    p.position.set(x, gy + 0.16, z); p.castShadow = true; scene.add(p);
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.27, 0), new THREE.MeshLambertMaterial({ color: '#48633e', flatShading: true }));
    bush.position.set(x, gy + 0.56, z); bush.castShadow = true; scene.add(bush);
  };
  pot(-6.9, 6.2, G); pot(-1.15, 6.2, G); pot(6.6, 6.2, G); pot(11.4, 6.2, G);
  pot(-2.6, -6.16, G); pot(7.6, -6.16, G);
  pot(-29.0, 6.2, G); pot(22.4, 6.2, G); pot(-28.4, -6.16, G); pot(28.8, -6.16, G);

  // bench on the north footpath facing the road
  const benchG = new THREE.Group();
  const woodMat = lam('#6f5439'), ironMat = lam('#33322f');
  const bSeat = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.5), woodMat); bSeat.position.set(0, 0.46, 0); bSeat.castShadow = true; benchG.add(bSeat);
  const bBack = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 0.07), woodMat); bBack.position.set(0, 0.78, -0.24); bBack.castShadow = true; benchG.add(bBack);
  for (const lx of [-0.72, 0.72]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.46), ironMat);
    leg.position.set(lx, 0.23, 0); benchG.add(leg);
  }
  benchG.position.set(-3.4, G, -4.72);
  scene.add(benchG);
  colliders.push({ x0: -4.3, y0: G, x1: -2.5, y1: G + 0.95, z0: -5.0, z1: -4.44 });

  // fruit handcart parked along the lane edge
  {
    const cart = new THREE.Group();
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.07, 1.3), woodMat);
    bed.position.set(0, 0.72, 0); bed.castShadow = true; cart.add(bed);
    for (const wx of [-0.42, 0.42]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 12), ironMat);
      wh.rotation.z = Math.PI / 2; wh.position.set(wx, 0.3, -0.1); wh.castShadow = true; cart.add(wh);
    }
    for (const [px, pz] of [[-0.34, -0.58], [0.34, -0.58], [-0.34, 0.58], [0.34, 0.58]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.05), woodMat);
      post.position.set(px, 0.98, pz); cart.add(post);
    }
    const crateA = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.42), lam('#7d623d'));
    crateA.position.set(0, 0.88, -0.32); crateA.castShadow = true; cart.add(crateA);
    const crateB = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.4), lam('#73603f'));
    crateB.position.set(0, 0.86, 0.22); crateB.castShadow = true; cart.add(crateB);
    const fruitCols = ['#b5652e', '#8a9a3c', '#b23b32'];
    for (let i = 0; i < 6; i++) {
      const fr = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), lam(fruitCols[i % 3]));
      fr.position.set((i % 3 - 1) * 0.16, 1.03, -0.34 + Math.floor(i / 3) * 0.12);
      cart.add(fr);
    }
    cart.position.set(4.7, G, 9.2);
    scene.add(cart);
    colliders.push({ x0: 4.24, y0: G, x1: 5.16, y1: G + 1.15, z0: 8.48, z1: 9.92 });
  }

  // rooftop hoarding over the south-side block (skyline detail)
  {
    const hg = new THREE.Group();
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 1.25),
      new THREE.MeshBasicMaterial({ map: signTexture('नयापुर विकास', 'NAYAPUR DEVELOPMENT', '#234a6b', '#f1e7cf') })
    );
    board.position.set(0, 1.7, -0.07);
    board.rotation.y = Math.PI;
    hg.add(board);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.55, 1.38, 0.08), lam('#3a3e42'));
    frame.position.set(0, 1.7, 0); frame.castShadow = true; hg.add(frame);
    for (const lx of [-1.3, 1.3]) {
      const poleM = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.3, 6), lam('#4a4d50'));
      poleM.position.set(lx, 1.05, -0.08); hg.add(poleM);
    }
    hg.position.set(8.6, 5.4, 7.4);
    scene.add(hg);
  }

  // ---------- queries ----------
  const groundHeight = (x, z) => {
    if (x > -34 && x < 34) {
      if (z >= 4 && z <= 6.5 && !(x > 1 && x < 5.5) && !(x > -27 && x < -23)) return G; // south footpath (gaps at lane mouths)
      if (z >= -6.5 && z <= -4) return G;                       // north footpath
      if (x > 14.8 && x < 19.5 && z > -4.0 && z < -3.0) return G; // east loading bay
    }
    if (x > gx0 && x < gx1 && z >= gz0 && z <= gz1) return G;   // garage floor
    return 0;
  };

  return {
    colliders,
    groundHeight,
    lamps,
    chaiLights,
    wetMats,
    puddleMats,
    spawn: { x: -13, z: 9.6, yaw: Math.PI },
    camYaw: 0,
    goal: { x: 3.4, z: 12.3, r: 1.15, ring },
  };
}
