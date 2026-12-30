import * as THREE from '../vendor/three.module.min.js';

// Photo Mode: orbit the frozen world around Arjun / the current vehicle.
// Opened from the pause menu; Exit closes the photo bar and returns to pause.
const NEAR = 2.0;
const FAR = 14.0;
const PITCH_MIN = -0.05;
const PITCH_MAX = 1.3;

export class PhotoModeScreen {
  // getTarget: () => { x, y, z, dist }  (Arjun on foot or the driven vehicle)
  // getPose:   () => { yaw, pitch }    (current gameplay camera)
  // onExit:    called after closing, to snap the gameplay camera back
  constructor(camera, getTarget, getPose, onExit) {
    this.camera = camera;
    this.getTarget = getTarget;
    this.getPose = getPose;
    this.onExit = onExit;
    this.openState = false;
    this.yaw = 0;
    this.pitch = 0.3;
    this.dist = 5;
    this.dragId = null;
    this.lastX = 0;
    this.lastY = 0;

    this.el = document.getElementById('photoBar');
    this.canvas = document.getElementById('game');
    this._pos = new THREE.Vector3();
    this._tgt = new THREE.Vector3();

    document.getElementById('phZoomOut').addEventListener('click', () => {
      this.dist = Math.min(FAR, this.dist * 1.18);
      this.updateCamera();
    });
    document.getElementById('phZoomIn').addEventListener('click', () => {
      this.dist = Math.max(NEAR, this.dist * 0.85);
      this.updateCamera();
    });
    document.getElementById('phRotL').addEventListener('click', () => {
      this.yaw += Math.PI / 12;
      this.updateCamera();
    });
    document.getElementById('phRotR').addEventListener('click', () => {
      this.yaw -= Math.PI / 12;
      this.updateCamera();
    });
    document.getElementById('phExit').addEventListener('click', () => this.close());

    // drag on the view = orbit around the subject
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.openState || this.dragId !== null) return;
      this.dragId = e.pointerId;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.openState || e.pointerId !== this.dragId) return;
      const dx = e.clientX - this.lastX, dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.yaw -= dx * 0.0045;
      this.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, this.pitch + dy * 0.0035));
      this.updateCamera();
    });
    const end = (e) => {
      if (e.pointerId === this.dragId) this.dragId = null;
    };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
  }

  isOpen() { return this.openState; }

  open() {
    if (this.openState) return;
    const pose = this.getPose();
    const t = this.getTarget();
    this.yaw = pose.yaw;
    this.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, pose.pitch));
    this.dist = Math.max(NEAR, Math.min(FAR, t.dist || 5));
    this.openState = true;
    this.dragId = null;
    document.body.classList.add('photo-mode');
    this.el.hidden = false;
    this.updateCamera();
  }

  close() {
    if (!this.openState) return;
    this.openState = false;
    this.dragId = null;
    this.el.hidden = true;
    document.body.classList.remove('photo-mode');
    if (this.onExit) this.onExit();
  }

  updateCamera() {
    const t = this.getTarget();
    this._tgt.set(t.x, t.y, t.z);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this._pos.set(
      t.x + Math.sin(this.yaw) * cp * this.dist,
      Math.max(0.3, t.y + sp * this.dist),
      t.z + Math.cos(this.yaw) * cp * this.dist
    );
    this.camera.position.copy(this._pos);
    this.camera.lookAt(this._tgt);
  }
}
