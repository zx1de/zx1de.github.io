// Single-slot save helpers (localStorage).
const KEY = 'project-bharat-save-v1';

export function writeSlot(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch (_) {
    return false;
  }
}

export function readSlot() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s && typeof s === 'object' ? s : null;
  } catch (_) {
    return null;
  }
}
