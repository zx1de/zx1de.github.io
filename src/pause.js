// Pause menu overlay: resumes or runs save / load callbacks supplied by main.
export class PauseMenu {
  // opts: { status: () => string, slotText: () => string, canLoad: () => bool,
  //         onSave: () => bool, onLoad: () => bool }
  constructor(opts) {
    this.opts = opts;
    this.openState = false;
    this.el = document.getElementById('pauseMenu');
    this.statusEl = document.getElementById('pauseStatus');
    this.slotEl = document.getElementById('pauseSlot');
    this.btnLoad = document.getElementById('btnLoad');

    document.getElementById('pauseClose').addEventListener('click', () => this.close());
    document.getElementById('btnResume').addEventListener('click', () => this.close());
    document.getElementById('btnSave').addEventListener('click', () => {
      if (this.opts.onSave) this.opts.onSave();
      this.refresh();
    });
    document.getElementById('btnLoad').addEventListener('click', () => {
      if (!this.opts.canLoad || !this.opts.canLoad()) return;
      if (this.opts.onLoad) this.opts.onLoad();
    });
    document.getElementById('btnSettings').addEventListener('click', () => {
      if (this.opts.onSettings) this.opts.onSettings();
    });
    document.getElementById('btnMissionLog').addEventListener('click', () => {
      if (this.opts.onMissionLog) this.opts.onMissionLog();
    });
    document.getElementById('btnPhotoMode').addEventListener('click', () => {
      if (this.opts.onPhotoMode) this.opts.onPhotoMode();
    });
    document.getElementById('btnStatistics').addEventListener('click', () => {
      if (this.opts.onStatistics) this.opts.onStatistics();
    });
    const btnPause = document.getElementById('btnPause');
    if (btnPause) btnPause.addEventListener('click', () => this.open());
  }

  isOpen() { return this.openState; }

  open() {
    if (this.openState) return;
    this.openState = true;
    this.refresh();
    this.el.hidden = false;
  }

  close() {
    if (!this.openState) return;
    this.openState = false;
    this.el.hidden = true;
    if (this.opts.onClose) this.opts.onClose();
  }

  toggle() { this.openState ? this.close() : this.open(); }

  refresh() {
    this.statusEl.textContent = this.opts.status ? this.opts.status() : '—';
    this.slotEl.textContent = this.opts.slotText ? this.opts.slotText() : 'कोई सेव नहीं';
    const can = this.opts.canLoad ? !!this.opts.canLoad() : false;
    this.btnLoad.disabled = !can;
  }
}
