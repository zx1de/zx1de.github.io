// Read-only Statistics screen opened from the pause menu.
import { stats } from './stats.js';

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(ss)}`;
}

export class StatsScreen {
  constructor(mission) {
    this.mission = mission;
    this.el = document.getElementById('statsScreen');
    this.list = document.getElementById('statsList');
    document.getElementById('statsClose').addEventListener('click', () => this.close());
    document.getElementById('btnStatsBack').addEventListener('click', () => this.close());
  }

  isOpen() { return !this.el.hidden; }

  open() {
    this.render();
    this.el.hidden = false;
  }

  close() {
    this.el.hidden = true;
  }

  render() {
    const rows = [
      ['Time played', fmtTime(stats.time)],
      ['Distance driven (km)', `${(stats.distance / 1000).toFixed(2)} km`],
      ['Missions completed', String(stats.missions)],
      ['Cash bundles found', String(stats.bundles)],
      ['Auto fares completed', String(stats.fares)],
      ['Vehicles repaired', `${stats.repairs} (₹${stats.repairSpent} spent)`],
      ['Money earned / held', `₹${stats.earned} / ₹${this.mission.money}`],
      ['Police chases survived', String(stats.chases)],
    ];
    this.list.innerHTML = '';
    for (const [label, value] of rows) {
      const row = document.createElement('div');
      row.className = 'stat-row';
      const l = document.createElement('span');
      l.className = 'stat-label';
      l.textContent = label;
      const v = document.createElement('span');
      v.className = 'stat-val';
      v.textContent = value;
      row.appendChild(l);
      row.appendChild(v);
      this.list.appendChild(row);
    }
  }
}
