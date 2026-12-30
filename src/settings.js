// Settings screen opened from the pause menu. Values persist in localStorage
// and are applied immediately (radio volume, rain density, FPS chip visibility).
const KEY = 'project-bharat-settings-v1';
const coarse = window.matchMedia('(pointer: coarse)').matches;
const DEFAULTS = {
  master: 100, radio: 100, reduceRain: false, showFps: true,
  sens: 100, quality: coarse ? 'low' : 'high',
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const s = JSON.parse(raw);
    const q = (s.quality === 'low' || s.quality === 'medium' || s.quality === 'high') ? s.quality : DEFAULTS.quality;
    return {
      master: clampPct(s.master, DEFAULTS.master),
      radio: clampPct(s.radio, DEFAULTS.radio),
      reduceRain: s.reduceRain === true,
      showFps: s.showFps !== false,
      sens: clampSens(s.sens),
      quality: q,
    };
  } catch (_) {
    return { ...DEFAULTS };
  }
}

function clampPct(v, fallback) {
  const n = Number(v);
  if (!isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function clampSens(v) {
  const n = Number(v);
  if (!isFinite(n)) return 100;
  return Math.max(25, Math.min(250, Math.round(n)));
}

export class SettingsScreen {
  constructor(radio, weather, fpsEl, onQuality) {
    this.radio = radio;
    this.weather = weather;
    this.fpsEl = fpsEl;
    this.onQuality = onQuality;
    this.vals = loadSettings();

    this.el = document.getElementById('settingsScreen');
    this.sMaster = document.getElementById('setMaster');
    this.sRadio = document.getElementById('setRadio');
    this.vMaster = document.getElementById('setMasterVal');
    this.vRadio = document.getElementById('setRadioVal');
    this.sSens = document.getElementById('setSens');
    this.vSens = document.getElementById('setSensVal');
    this.qWrap = document.getElementById('setQuality');
    this.tRain = document.getElementById('setRain');
    this.tFps = document.getElementById('setFps');

    document.getElementById('settingsClose').addEventListener('click', () => this.close());
    document.getElementById('btnSettingsBack').addEventListener('click', () => this.close());

    this.sMaster.addEventListener('input', () => {
      this.vals.master = clampPct(this.sMaster.value, 100);
      this._save();
      this._apply();
      this._render();
    });
    this.sRadio.addEventListener('input', () => {
      this.vals.radio = clampPct(this.sRadio.value, 100);
      this._save();
      this._apply();
      this._render();
    });
    this.tRain.addEventListener('click', () => {
      this.vals.reduceRain = !this.vals.reduceRain;
      this._save();
      this._apply();
      this._render();
    });
    this.tFps.addEventListener('click', () => {
      this.vals.showFps = !this.vals.showFps;
      this._save();
      this._apply();
      this._render();
    });
    if (this.sSens) {
      this.sSens.addEventListener('input', () => {
        this.vals.sens = clampSens(this.sSens.value);
        this._save();
        this._render();
      });
    }
    if (this.qWrap) {
      for (const btn of this.qWrap.querySelectorAll('button')) {
        btn.addEventListener('click', () => {
          const q = btn.getAttribute('data-q');
          if (q !== 'low' && q !== 'medium' && q !== 'high') return;
          this.vals.quality = q;
          this._save();
          this._apply();
          this._render();
        });
      }
    }

    this._apply();
    this._render();
  }

  isOpen() { return !this.el.hidden; }

  open() {
    this._render();
    this.el.hidden = false;
  }

  close() {
    this.el.hidden = true;
  }

  _save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.vals));
    } catch (_) {}
  }

  _apply() {
    if (this.radio && this.radio.setVolumes) this.radio.setVolumes(this.vals.master, this.vals.radio);
    if (this.weather && this.weather.setReduceRain) this.weather.setReduceRain(this.vals.reduceRain);
    if (this.fpsEl) this.fpsEl.hidden = !this.vals.showFps;
    if (this.onQuality) this.onQuality(this.vals.quality);
  }

  _render() {
    this.sMaster.value = String(this.vals.master);
    this.sRadio.value = String(this.vals.radio);
    this.vMaster.textContent = `${this.vals.master}%`;
    this.vRadio.textContent = `${this.vals.radio}%`;
    if (this.sSens) {
      this.sSens.value = String(this.vals.sens);
      this.vSens.textContent = `${this.vals.sens}%`;
    }
    if (this.qWrap) {
      for (const btn of this.qWrap.querySelectorAll('button')) {
        btn.classList.toggle('on', btn.getAttribute('data-q') === this.vals.quality);
      }
    }
    const setPill = (el, on) => {
      el.classList.toggle('on', on);
      el.setAttribute('aria-checked', on ? 'true' : 'false');
    };
    setPill(this.tRain, this.vals.reduceRain);
    setPill(this.tFps, this.vals.showFps);
  }
}
