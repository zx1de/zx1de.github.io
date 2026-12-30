import * as THREE from '../vendor/three.module.min.js';

let _blobTex = null;
let _glowTex = null;

// Soft radial alpha disc (white so the material colour can tint it).
function blobTexture() {
  if (_blobTex) return _blobTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 3, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  _blobTex = new THREE.CanvasTexture(c);
  return _blobTex;
}

// Soft round falloff used by light pools (lamps, headlights, chai stall).
export function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0.75)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.36)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.11)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  _glowTex = new THREE.CanvasTexture(c);
  return _glowTex;
}

// Additive soft pool material (opacity is driven by dayNight / weather).
export function makeGlowMat(color, opacity = 0) {
  return new THREE.MeshBasicMaterial({
    map: glowTexture(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
}

// Cheap contact shadow / damp patch: flat soft ellipse, no lighting cost.
export function makeBlobShadow(radius, opacity = 0.5, color = '#000000') {
  const mat = new THREE.MeshBasicMaterial({
    map: blobTexture(), color, transparent: true, opacity,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 16), mat);
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  return m;
}

// Shadow flags for a model hierarchy (skips transparent decals / pools).
export function enableShadows(root) {
  if (!root) return;
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const skip = mats.some((m) => m && m.transparent);
    if (!skip) o.castShadow = true;
  });
}
