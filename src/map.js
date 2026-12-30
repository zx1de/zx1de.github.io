// Full-screen paper map of Nayapur's Peepal Gali block.
// Opened with M (or the MAP button on touch); the game pauses in main while open.
const PAPER = '#ecdfbf';
const ROAD = '#8f8c86';
const LANE = '#9b978f';
const BLOCK = '#d9c39a';
const BLOCK_EDGE = '#a98f63';
const FONT = '700 11px system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans Devanagari", sans-serif';

const BLOCKS = [
  // north side (front row)
  [-34, -16, -27.3, -6.5], [-27.3, -16, -20, -6.5],
  [-19.6, -16, -11, -6.5], [-11, -16, -2.2, -6.5], [-2.2, -16, 6.2, -6.5], [6.2, -16, 19.6, -6.5],
  [20, -16, 27, -6.5], [27, -16, 34, -6.5],
  // south side
  [-34, 6.5, -27, 15], [-23, 6.5, -20, 14], [-27, 16.2, -23, 22],
  [-9, 6.5, 1, 14], [5.5, 6.5, 12, 14], [12, 6.5, 19.6, 15], [1, 16, 5.5, 20],
  [20.3, 6.5, 27, 14], [27.4, 6.5, 34, 15.5],
];

const PINS = [
  { x: -13, z: 9.4, label: "Arjun's Garage", color: '#1f7a6a', align: 'above' },
  { x: 9.3, z: 6.2, label: 'Meher Printers', color: '#a4462c', align: 'right' },
  { x: 3.4, z: 14.2, label: 'Peepal Chai Stall', color: '#a4462c', align: 'below' },
  { x: 18.6, z: 6.0, label: 'Railway Yard', color: '#a4462c', align: 'left' },
];

export class MapScreen {
  constructor(pose, mission) {
    this.pose = pose;       // () => { x, z, rot }
    this.mission = mission; // mapTarget() => { x, z } | null
    this.open = false;
    this.el = document.getElementById('mapScreen');
    this.canvas = document.getElementById('mapCanvas');
    this.ctx = this.canvas.getContext('2d');

    document.getElementById('mapClose').addEventListener('click', () => this.close());
    document.getElementById('btnMap').addEventListener('click', () => this.openMap());
    window.addEventListener('resize', () => { if (this.open) this.draw(); });
  }

  openMap() {
    if (this.open) return;
    this.open = true;
    this.el.hidden = false;
    requestAnimationFrame(() => this.draw());
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.el.hidden = true;
  }

  toggle() { this.open ? this.close() : this.openMap(); }

  draw() {
    if (!this.open) return;
    const wrap = this.canvas.parentElement;
    const W = wrap.clientWidth, H = wrap.clientHeight;
    if (W < 10 || H < 10) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    const g = this.ctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    g.fillStyle = PAPER;
    g.fillRect(0, 0, W, H);

    // uniform world -> map transform (x east/right, z south/down)
    const wx0 = -36, wx1 = 36, wz0 = -23, wz1 = 23;
    const pad = 12;
    const s = Math.min((W - pad * 2) / (wx1 - wx0), (H - pad * 2) / (wz1 - wz0));
    const ox = (W - (wx1 - wx0) * s) / 2, oy = (H - (wz1 - wz0) * s) / 2;
    const X = (x) => ox + (x - wx0) * s;
    const Y = (z) => oy + (z - wz0) * s;
    const rect = (x0, z0, x1, z1) => g.fillRect(X(x0), Y(z0), (x1 - x0) * s, (z1 - z0) * s);

    // building blocks (tan)
    g.fillStyle = BLOCK;
    g.strokeStyle = BLOCK_EDGE;
    g.lineWidth = 1;
    for (const [x0, z0, x1, z1] of BLOCKS) {
      g.beginPath();
      g.rect(X(x0), Y(z0), (x1 - x0) * s, (z1 - z0) * s);
      g.fill();
      g.stroke();
    }

    // Arjun's garage (open shell) — outlined in teal
    g.save();
    g.fillStyle = '#e7d9b8';
    g.strokeStyle = '#1f7a6a';
    g.lineWidth = 1.5;
    g.setLineDash([4, 3]);
    g.beginPath();
    g.rect(X(-17), Y(6.5), 8 * s, 5.5 * s);
    g.fill();
    g.stroke();
    g.restore();

    // main road band + Peepal Gali and Meera Gali lanes branching south
    g.fillStyle = ROAD;
    rect(-34, -4, 34, 4);
    g.fillStyle = LANE;
    rect(1, 4, 5.5, 16);
    rect(-27, 4, -23, 16);

    // road markings: centre dashes, lane dashes, zebra crossing
    g.fillStyle = '#efe7d2';
    for (let x = -32; x <= 32; x += 4) rect(x - 0.9, -0.07, x + 0.9, 0.07);
    for (let z = 8.4; z <= 15.4; z += 2.2) rect(3.19, z - 0.55, 3.31, z + 0.55);
    for (let z = 7.2; z <= 15.4; z += 2.2) rect(-25.06, z - 0.55, -24.94, z + 0.55);
    for (let i = 0; i < 5; i++) rect(6.6 + i * 0.62, -3.6, 6.94 + i * 0.62, 3.6);

    // mission objective ring (amber)
    const tg = this.mission.mapTarget();
    if (tg) {
      const mx = X(tg.x), my = Y(tg.z);
      g.save();
      g.strokeStyle = '#d9821a';
      g.fillStyle = 'rgba(217,130,26,0.16)';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(mx, my, Math.max(10, s * 1.4), 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
    }

    // labelled pins
    for (const pin of PINS) {
      this._pin(g, X(pin.x), Y(pin.z), pin, W, H, s);
    }

    // blue player arrow (position + heading)
    const p = this.pose();
    g.save();
    g.translate(X(p.x), Y(p.z));
    g.rotate(Math.atan2(Math.cos(p.rot), Math.sin(p.rot)));
    g.fillStyle = '#1f6fd6';
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(12, 0);
    g.lineTo(-8, -7);
    g.lineTo(-3, 0);
    g.lineTo(-8, 7);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  _pin(g, px, py, pin, W, H, s) {
    const r = Math.max(4.5, Math.min(7, s * 0.62));
    const cy = py - r * 1.2;

    g.save();
    g.fillStyle = pin.color;
    g.strokeStyle = '#fff8e6';
    g.lineWidth = 1.5;
    // pointed tail down to the exact location
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px - r * 0.8, cy);
    g.lineTo(px + r * 0.8, cy);
    g.closePath();
    g.fill();
    g.beginPath();
    g.arc(px, cy, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#fff8e6';
    g.beginPath();
    g.arc(px, cy, r * 0.34, 0, Math.PI * 2);
    g.fill();

    // label chip
    g.font = FONT;
    g.textBaseline = 'middle';
    const tw = g.measureText(pin.label).width;
    const bw = tw + 12, bh = 18;
    let bx, by;
    if (pin.align === 'above') { bx = px - bw / 2; by = cy - r - 6 - bh; }
    else if (pin.align === 'below') { bx = px - bw / 2; by = py + 5; }
    else if (pin.align === 'left') { bx = px - r - 8 - bw; by = cy - bh / 2; }
    else { bx = px + r + 8; by = cy - bh / 2; }
    bx = Math.max(6, Math.min(W - bw - 6, bx));
    by = Math.max(6, Math.min(H - bh - 6, by));

    g.fillStyle = 'rgba(250,243,224,0.95)';
    g.strokeStyle = 'rgba(90,72,45,0.6)';
    g.lineWidth = 1;
    g.beginPath();
    if (g.roundRect) g.roundRect(bx, by, bw, bh, 4); else g.rect(bx, by, bw, bh);
    g.fill();
    g.stroke();

    g.fillStyle = '#33291c';
    g.fillText(pin.label, bx + 6, by + bh / 2 + 0.5);
    g.restore();
  }
}

// Small corner minimap: north-up local view around the player with the objective ring.
export function drawMinimap(canvas, px, pz, rot, target) {
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  g.clearRect(0, 0, W, H);
  g.save();
  g.beginPath();
  if (g.roundRect) g.roundRect(2, 2, W - 4, H - 4, 12); else g.rect(2, 2, W - 4, H - 4);
  g.clip();
  g.fillStyle = 'rgba(14, 12, 11, 0.72)';
  g.fillRect(0, 0, W, H);

  const range = 24; // metres from centre to edge
  const s = W / (range * 2);
  const X = (x) => W / 2 + (x - px) * s;
  const Y = (z) => H / 2 + (z - pz) * s;

  // roads
  g.fillStyle = 'rgba(152, 150, 144, 0.62)';
  g.fillRect(X(-34), Y(-4), 68 * s, 8 * s);
  g.fillRect(X(1), Y(4), 4.5 * s, 12 * s);
  g.fillRect(X(-27), Y(4), 4 * s, 12 * s);

  // buildings
  g.fillStyle = 'rgba(190, 170, 132, 0.55)';
  for (const [x0, z0, x1, z1] of BLOCKS) {
    g.fillRect(X(x0), Y(z0), (x1 - x0) * s, (z1 - z0) * s);
  }

  // objective ring
  if (target) {
    const mx = X(target.x), my = Y(target.z);
    g.strokeStyle = '#f2a03d';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(mx, my, 4.5, 0, Math.PI * 2);
    g.stroke();
  }

  // player arrow (always centred, rotated to heading)
  g.save();
  g.translate(W / 2, H / 2);
  g.rotate(Math.atan2(Math.cos(rot), Math.sin(rot)));
  g.fillStyle = '#3f8cff';
  g.strokeStyle = '#ffffff';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(8, 0);
  g.lineTo(-5.5, -5);
  g.lineTo(-2, 0);
  g.lineTo(-5.5, 5);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
  g.restore();

  // frame
  g.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  g.lineWidth = 2;
  g.beginPath();
  if (g.roundRect) g.roundRect(2, 2, W - 4, H - 4, 12); else g.rect(2, 2, W - 4, H - 4);
  g.stroke();
}
