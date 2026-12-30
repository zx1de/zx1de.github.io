const coarse = window.matchMedia('(pointer: coarse)').matches;

const SPOT = { x: 3.4, z: 13.5 };  // counter front of the Peepal Chai Stall
const REACH = 1.9;
const PRICE = 30;
const COOLDOWN_MS = 4000;

export class ChaiStall {
  constructor(mission, player, showToast) {
    this.mission = mission;
    this.player = player;
    this.showToast = showToast;
    this.cdUntil = 0;
  }

  _near(p) {
    return Math.hypot(p.x - SPOT.x, p.z - SPOT.z) < REACH;
  }

  nearestAction(p) {
    if (performance.now() < this.cdUntil) return null;
    if (!this._near(p)) return null;
    return { key: 'chai', label: coarse ? 'CHAI' : 'E dabao · chai piyo (₹30)' };
  }

  interact(p) {
    if (performance.now() < this.cdUntil) return;
    if (!this._near(p)) return;
    let card;
    if (p.hp >= p.maxHp) {
      card = {
        sp: 'पीपल चाय स्टॉल · PEEPAL CHAI STALL',
        hi: 'तू तो पूरा ठीक है, अर्जुन — चाय की ज़रूरत नहीं अभी।',
        en: 'You are already at full health, Arjun — no chai needed right now.',
      };
    } else if (this.mission.money < PRICE) {
      card = {
        sp: 'पीपल चाय स्टॉल · PEEPAL CHAI STALL',
        hi: 'एक गिलास चाय ₹30 की है — पैसे कम हैं।',
        en: 'One glass of chai is ₹30 — not enough cash.',
      };
    } else {
      this.mission.money -= PRICE;
      this.mission.moneyVal.textContent = String(this.mission.money);
      p.hp = p.maxHp;
      this.cdUntil = performance.now() + COOLDOWN_MS;
      this.showToast('Garam chai — ₹30, sehat poori!');
      card = {
        sp: 'पीपल चाय स्टॉल · PEEPAL CHAI STALL',
        hi: 'ले गरम चाय — ₹30. अब तू एकदम चंगा है।',
        en: 'Here is hot chai — ₹30. You are fully rested now.',
      };
    }
    if (this.mission.openCards) this.mission.openCards([card]);
  }
}
