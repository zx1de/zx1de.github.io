import * as THREE from '../vendor/three.module.min.js';
import { buildPerson } from './pedestrians.js';
import { signTexture } from './world.js';

const coarse = window.matchMedia('(pointer: coarse)').matches;
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });

const SPOT = { x: -3.0, z: 5.85 };  // counter centre outside Sharma General Store
const REACH = 2.0;
const PRICE = 120;
const REVOLVER_PRICE = 350;

const SHOP_LOOK = {
  skin: '#9c6c4a', shirt: '#d8cfb8', lower: '#4a4a52', hair: '#1c1612',
  lowerType: 'pants', moustache: true, scale: 1.0,
};

export class AmmoCounter {
  constructor(scene, world, mission, showToast) {
    this.mission = mission;
    this.showToast = showToast;
    const G = 0.15;

    // wooden counter with a top slab
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.95, 0.5), lam('#6f5337'));
    body.position.set(SPOT.x, G + 0.475, SPOT.z); scene.add(body);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.58), lam('#4d3a26'));
    top.position.set(SPOT.x, G + 0.98, SPOT.z); scene.add(top);

    // ammo boxes on the counter
    const boxes = [
      [-3.42, 0.12, -0.08, '#4a5a32'],
      [-3.16, -0.06, 0.02, '#7a3b2c'],
      [-3.44, -0.2, 0.1, '#7a3b2c'],
    ];
    for (const [bx, dx, dz, col] of boxes) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.16), lam(col));
      m.position.set(SPOT.x + (bx - SPOT.x), G + 1.07, SPOT.z + dz);
      m.position.x = bx;
      scene.add(m);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.03, 0.17), lam('#2f3327'));
      lid.position.set(bx, G + 1.145, SPOT.z + dz);
      scene.add(lid);
    }
    // a small revolver display on the counter
    const rg = new THREE.Group();
    const steel = lam('#3c3f44'), wood = lam('#5a3a22');
    const rb = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.22, 6), steel);
    rb.rotation.z = Math.PI / 2; rb.position.set(0.06, 0.045, 0); rg.add(rb);
    const rc = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 8), steel);
    rc.rotation.x = Math.PI / 2; rc.position.set(-0.06, 0.045, 0); rg.add(rc);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.035), wood);
    grip.position.set(-0.14, 0.02, 0); grip.rotation.z = -0.5; rg.add(grip);
    rg.position.set(SPOT.x + 0.42, G + 1.03, SPOT.z + 0.05);
    scene.add(rg);

    // counter price board facing the street
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(0.64, 0.26),
      new THREE.MeshBasicMaterial({ map: signTexture('गोलियाँ', 'AMMO · ₹120', '#3f4a32', '#f5e9c8') })
    );
    board.position.set(SPOT.x, G + 0.62, 5.585);
    board.rotation.y = Math.PI;
    scene.add(board);

    // shopkeeper behind the counter
    const keeper = buildPerson(SHOP_LOOK);
    keeper.group.position.set(SPOT.x, world.groundHeight(SPOT.x, 6.32), 6.32);
    keeper.group.rotation.y = Math.PI;
    scene.add(keeper.group);

    // counter is solid for Arjun, vehicles and bullets
    world.colliders.push({ x0: -3.85, y0: G, x1: -2.15, y1: G + 1.01, z0: 5.58, z1: 6.12 });
  }

  _near(player) {
    return Math.hypot(player.x - SPOT.x, player.z - SPOT.z) < REACH;
  }

  nearestAction(player) {
    if (!this._near(player)) return null;
    return { key: 'ammo', label: coarse ? 'AMMO' : 'E dabao · goliyan kharido (₹120)' };
  }

  interact(player) {
    if (!this._near(player)) return;
    if (!player.hasRevolver) {
      // before owning the revolver, offer the one-time purchase alongside an ammo refill
      const choices = [
        {
          hi: `देसी रिवॉल्वर खरीदो — ₹${REVOLVER_PRICE}`,
          en: `Buy desi revolver — ₹${REVOLVER_PRICE}`,
          pick: () => this._buyRevolver(player),
        },
        {
          hi: `गोलियाँ भरवाओ — ₹${PRICE}`,
          en: `Refill ammo — ₹${PRICE}`,
          pick: () => this._refill(player),
        },
        { hi: 'रहने दो', en: 'Leave it', pick: () => {} },
      ];
      if (this.mission.openCards) {
        this.mission.openCards([{
          sp: 'शर्मा स्टोर · SHARMA STORE',
          hi: `क्या चाहिए? एक देसी रिवॉल्वर ₹${REVOLVER_PRICE} की है (छह गोलियाँ, दमदार), और गोलियाँ ₹${PRICE} में भर जाती हैं।`,
          en: `What do you need? A desi revolver is ₹${REVOLVER_PRICE} (six rounds, heavy hitter), and ammo refills are ₹${PRICE}.`,
          choices,
        }]);
      }
      return;
    }
    this._refill(player);
  }

  _card(hi, en) {
    if (this.mission.openCards) {
      this.mission.openCards([{ sp: 'शर्मा स्टोर · SHARMA STORE', hi, en }]);
    }
  }

  _buyRevolver(player) {
    if (player.hasRevolver) {
      this._card('रिवॉल्वर तो पहले से तुम्हारे पास है।', 'You already own the revolver.');
      return;
    }
    if (this.mission.money < REVOLVER_PRICE) {
      this._card(
        `पैसे कम हैं, अर्जुन — देसी रिवॉल्वर ₹${REVOLVER_PRICE} की है।`,
        `Not enough cash, Arjun — the desi revolver costs ₹${REVOLVER_PRICE}.`
      );
      return;
    }
    this.mission.money -= REVOLVER_PRICE;
    this.mission.moneyVal.textContent = String(this.mission.money);
    player.buyRevolver();
    this._card(
      `ले देसी रिवॉल्वर — ₹${REVOLVER_PRICE}, छह गोलियाँ और दमदार धक्का। Key 2 (phone: WEAPON) से निकालना।`,
      `Here is the desi revolver — ₹${REVOLVER_PRICE}, six rounds and a heavy kick. Draw it with key 2 (phone: WEAPON).`
    );
  }

  _refill(player) {
    const isRev = player.weapon === 'revolver';
    const wHi = isRev ? 'रिवॉल्वर' : 'पिस्तौल';
    const wEn = isRev ? 'revolver' : 'pistol';
    if (player.ammo >= player.magSize) {
      this._card(
        `तेरी ${wHi} की मैगज़ीन तो भरी है — पहले गोलियाँ चला आ।`,
        `Your ${wEn} magazine is already full — fire some rounds first.`
      );
    } else if (this.mission.money < PRICE) {
      this._card(
        `पैसे कम हैं, अर्जुन — ₹${PRICE} लगेंगे।`,
        `Not enough cash, Arjun — it will be ₹${PRICE}.`
      );
    } else {
      this.mission.money -= PRICE;
      this.mission.moneyVal.textContent = String(this.mission.money);
      player.ammo = player.magSize;
      player.mags[player.weapon] = player.ammo;
      this._card(
        `तेरी ${wHi} भर दी — ₹${PRICE}. संभाल कर रखना।`,
        `Your ${wEn} is loaded — ₹${PRICE}. Keep it safe.`
      );
    }
  }
}
