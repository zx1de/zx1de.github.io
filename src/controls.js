// Unified input: keyboard + mouse (pointer-lock look or drag fallback), touch joystick + buttons.
export class Input {
  constructor(canvas, els) {
    this.canvas = canvas;
    this.els = els; // { stick, knob, btnJump, btnRun, btnAct, btnPunch, btnBlock, btnDodge, ... }
    this.enabled = false;

    this.keys = new Set();
    this.moveX = 0; this.moveY = 0; this.run = false;
    this.jumpPressed = false; this.resetPressed = false;
    this.interactPressed = false;
    this.punchPressed = false; this.dodgePressed = false;
    this.crouchPressed = false;
    this.equipPressed = false; this.holsterPressed = false;
    this.weapon2Pressed = false; this.weaponCyclePressed = false;
    this.firePressed = false; this.reloadPressed = false;
    this.mapPressed = false; this.pausePressed = false; this.radioPressed = false;
    this.hornPressed = false;
    this.handbrake = false;
    this.carMode = false;
    this.touchBrake = false;
    this.mouseAim = false; this.touchAim = false; this.blockHeld = false; this.aimHeld = false;
    this.touchBlock = false;
    this._click = null;
    this.lookDX = 0; this.lookDY = 0;

    // pointer lock state
    this.locked = false;
    this._expectUnlock = false;
    this.onLockLost = null;

    this.stick = { x: 0, y: 0, active: false, id: null };
    this.touchRun = false;
    this.lookId = null; this.lastLX = 0; this.lastLY = 0;

    this._bindKeyboard();
    this._bindPointerLock();
    this._bindLook();
    this._bindStick();
    this._bindButtons();
  }

  // ---------- pointer lock ----------
  requestLock() {
    if (this.locked || document.pointerLockElement === this.canvas) return;
    if (!this.canvas.requestPointerLock) return;
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (_) {}
  }

  exitLock() {
    if (document.pointerLockElement !== this.canvas) return;
    this._expectUnlock = true;
    try { document.exitPointerLock(); } catch (_) {}
  }

  _clearHeld() {
    this.keys.clear();
    this.mouseAim = false;
    this.touchAim = false;
    this.touchBlock = false;
    if (this.els.btnAim) this.els.btnAim.classList.remove('on');
    this._click = null;
    this.lookId = null;
  }

  _bindPointerLock() {
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === this.canvas) {
        this.locked = true;
        this._expectUnlock = false;
        document.body.classList.add('locked');
        return;
      }
      const was = this.locked;
      this.locked = false;
      document.body.classList.remove('locked');
      this._clearHeld();
      if (was && !this._expectUnlock && this.onLockLost) this.onLockLost();
      this._expectUnlock = false;
    });
    document.addEventListener('pointerlockerror', () => { this.locked = false; });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked || !this.enabled) return;
      this.lookDX += e.movementX || 0;
      this.lookDY += e.movementY || 0;
    });
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if (!e.repeat) {
        if (e.code === 'Space') this.jumpPressed = true;
        if (e.code === 'Backspace') this.resetPressed = true;
        if (e.code === 'KeyE') this.interactPressed = true;
        if (e.code === 'KeyF') {
          if (this.mouseAim || this.touchAim) this.firePressed = true;
          else this.punchPressed = true;
        }
        if (e.code === 'KeyC') this.crouchPressed = true;
        if (e.code === 'KeyV') this.dodgePressed = true;
        if (e.code === 'KeyR' || e.code === 'KeyT') this.reloadPressed = true;
        if (e.code === 'Digit1') this.equipPressed = true;
        if (e.code === 'Digit2') this.weapon2Pressed = true;
        if (e.code === 'Digit3') this.holsterPressed = true;
        if (e.code === 'KeyM') this.mapPressed = true;
        if (e.code === 'KeyP' || (e.code === 'Escape' && !this.locked)) this.pausePressed = true;
        if (e.code === 'KeyB') this.radioPressed = true;
        if (e.code === 'KeyH') this.hornPressed = true;
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this._clearHeld());
  }

  _bindLook() {
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'mouse') {
        if (e.button === 2) { this.mouseAim = true; return; }
        if (e.button !== 0) return;
        this._click = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
        if (this.locked) return; // look comes from pointer-lock mousemove
      }
      if (e.pointerType === 'touch') document.body.classList.add('touch');
      if (this.lookId !== null) return;
      this.lookId = e.pointerId;
      this.lastLX = e.clientX; this.lastLY = e.clientY;
      try { c.setPointerCapture(e.pointerId); } catch (_) {}
    });
    c.addEventListener('pointermove', (e) => {
      if (this._click && e.pointerId === this._click.id) {
        const m = Math.hypot(e.clientX - this._click.x, e.clientY - this._click.y);
        if (m > this._click.moved) this._click.moved = m;
      }
      if (this.locked) return;
      if (e.pointerId !== this.lookId) return;
      this.lookDX += e.clientX - this.lastLX;
      this.lookDY += e.clientY - this.lastLY;
      this.lastLX = e.clientX; this.lastLY = e.clientY;
    });
    c.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse' && e.button === 2) this.mouseAim = false;
      if (e.pointerId === this.lookId) this.lookId = null;
      const ck = this._click;
      if (ck && e.pointerId === ck.id) {
        this._click = null;
        // a quick click on the view (not a drag): fires while aiming, punches otherwise
        if (e.pointerType === 'mouse' && e.button === 0 && ck.moved < 8 && performance.now() - ck.t < 350) {
          if (this.mouseAim || this.touchAim) this.firePressed = true;
          else this.punchPressed = true;
        }
      }
    });
    c.addEventListener('pointercancel', (e) => {
      if (e.button === 2) this.mouseAim = false;
      if (e.pointerId === this.lookId) this.lookId = null;
      if (this._click && e.pointerId === this._click.id) this._click = null;
    });
    window.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse' && e.button === 2) this.mouseAim = false;
    });
    window.addEventListener('mousedown', (e) => {
      if (!this.enabled || !this.locked) return;
      if (e.button === 2) this.mouseAim = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) this.mouseAim = false;
    });
  }

  _bindStick() {
    const stick = this.els.stick, knob = this.els.knob;
    const R = 46;
    let rect = null;

    const move = (e) => {
      if (e.pointerId !== this.stick.id) return;
      let dx = e.clientX - (rect.left + rect.width / 2);
      let dy = e.clientY - (rect.top + rect.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > R) { dx = dx / len * R; dy = dy / len * R; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.stick.x = dx / R;
      this.stick.y = -dy / R; // up = forward
    };

    stick.addEventListener('pointerdown', (e) => {
      if (!this.enabled || this.stick.active) return;
      e.preventDefault();
      rect = stick.getBoundingClientRect();
      this.stick.active = true; this.stick.id = e.pointerId;
      try { stick.setPointerCapture(e.pointerId); } catch (_) {}
      move(e);
    });
    stick.addEventListener('pointermove', move);

    const end = (e) => {
      if (e.pointerId !== this.stick.id) return;
      this.stick.active = false; this.stick.id = null;
      this.stick.x = 0; this.stick.y = 0;
      knob.style.transform = 'translate(0px, 0px)';
    };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
  }

  _bindButtons() {
    const press = (el, fn) => {
      el.addEventListener('pointerdown', (e) => {
        if (!this.enabled) return;
        e.preventDefault();
        fn();
      });
    };
    press(this.els.btnJump, () => { this.jumpPressed = true; });
    press(this.els.btnAct, () => { this.interactPressed = true; });

    // RUN toggle on foot; hold-to-brake while driving
    const runEl = this.els.btnRun;
    runEl.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      try { runEl.setPointerCapture(e.pointerId); } catch (_) {}
      if (this.carMode) {
        this.touchBrake = true;
        runEl.classList.add('on');
      } else {
        this.touchRun = !this.touchRun;
        runEl.classList.toggle('on', this.touchRun);
      }
    });
    const endBrake = () => {
      if (!this.touchBrake) return;
      this.touchBrake = false;
      runEl.classList.remove('on');
    };
    runEl.addEventListener('pointerup', endBrake);
    runEl.addEventListener('pointercancel', endBrake);

    // combat buttons (touch)
    press(this.els.btnPunch, () => { this.punchPressed = true; });
    press(this.els.btnDodge, () => { this.dodgePressed = true; });

    // pistol buttons (touch): AIM is hold, FIRE is a tap, RELOAD is a tap
    const aimEl = this.els.btnAim;
    if (aimEl) {
      aimEl.addEventListener('pointerdown', (e) => {
        if (!this.enabled) return;
        e.preventDefault();
        try { aimEl.setPointerCapture(e.pointerId); } catch (_) {}
        this.touchAim = true;
        aimEl.classList.add('on');
      });
      const endAim = () => {
        if (!this.touchAim) return;
        this.touchAim = false;
        aimEl.classList.remove('on');
      };
      aimEl.addEventListener('pointerup', endAim);
      aimEl.addEventListener('pointercancel', endAim);
    }
    press(this.els.btnFire, () => { this.firePressed = true; });
    press(this.els.btnReload, () => { this.reloadPressed = true; });
    if (this.els.btnWeapon) press(this.els.btnWeapon, () => { this.weaponCyclePressed = true; });
    const blockEl = this.els.btnBlock;
    blockEl.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      try { blockEl.setPointerCapture(e.pointerId); } catch (_) {}
      this.touchBlock = true;
      blockEl.classList.add('on');
    });
    const endBlock = () => {
      if (!this.touchBlock) return;
      this.touchBlock = false;
      blockEl.classList.remove('on');
    };
    blockEl.addEventListener('pointerup', endBlock);
    blockEl.addEventListener('pointercancel', endBlock);
  }

  setCarMode(on) {
    this.carMode = on;
    this.touchBrake = false;
    if (on) {
      this.touchAim = false;
      this.mouseAim = false;
      if (this.els.btnAim) this.els.btnAim.classList.remove('on');
    }
    this.els.btnRun.classList.toggle('on', !on && this.touchRun);
  }

  // Call once per frame before reading state.
  update() {
    let x = 0, y = 0;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (this.stick.active) { x += this.stick.x; y += this.stick.y; }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    this.moveX = x; this.moveY = y;
    this.run = k.has('ShiftLeft') || k.has('ShiftRight') || this.touchRun;
    this.handbrake = k.has('Space') || this.touchBrake;
    this.blockHeld = k.has('KeyQ') || this.touchBlock;
    this.aimHeld = this.mouseAim || this.touchAim;
  }

  // Call once per frame after reading state.
  endFrame() {
    this.jumpPressed = false;
    this.resetPressed = false;
    this.interactPressed = false;
    this.punchPressed = false;
    this.dodgePressed = false;
    this.crouchPressed = false;
    this.equipPressed = false;
    this.holsterPressed = false;
    this.weapon2Pressed = false;
    this.weaponCyclePressed = false;
    this.firePressed = false;
    this.reloadPressed = false;
    this.mapPressed = false;
    this.pausePressed = false;
    this.radioPressed = false;
    this.hornPressed = false;
    this.lookDX = 0; this.lookDY = 0;
  }
}
