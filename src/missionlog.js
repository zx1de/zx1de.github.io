// Read-only Mission Log screen opened from the pause menu.
export class MissionLogScreen {
  constructor(mission) {
    this.mission = mission;
    this.el = document.getElementById('missionLogScreen');
    this.list = document.getElementById('missionLogList');
    this.clue = document.getElementById('missionLogClue');
    document.getElementById('missionLogClose').addEventListener('click', () => this.close());
    document.getElementById('btnMissionLogBack').addEventListener('click', () => this.close());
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
    const data = this.mission.logEntries();
    this.list.innerHTML = '';
    for (const r of data.rows) {
      const row = document.createElement('div');
      row.className = 'log-row ' + r.status;

      const head = document.createElement('div');
      head.className = 'log-head';
      const mark = document.createElement('span');
      mark.className = 'log-mark';
      mark.textContent = r.status === 'done' ? '✓' : r.status === 'cur' ? '▸' : '○';
      head.appendChild(mark);
      const name = document.createElement('span');
      name.className = 'log-name';
      name.textContent = r.name;
      head.appendChild(name);
      row.appendChild(head);

      const hi = document.createElement('div');
      hi.className = 'log-out';
      hi.textContent = r.hi;
      row.appendChild(hi);
      const en = document.createElement('div');
      en.className = 'log-out-en';
      en.textContent = r.en;
      row.appendChild(en);

      this.list.appendChild(row);
    }

    this.clue.innerHTML = '';
    const lab = document.createElement('div');
    lab.className = 'log-clue-label';
    lab.textContent = 'अगला सुराग़ · LATEST CLUE';
    this.clue.appendChild(lab);
    const txt = document.createElement('div');
    txt.className = 'log-clue-text';
    txt.textContent = data.clue || 'अभी कोई सुराग़ नहीं · No clue yet';
    this.clue.appendChild(txt);
  }
}
