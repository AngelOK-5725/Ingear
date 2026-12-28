/**
 * Хранилище в localStorage.
 */
import { LS_KEY } from './config.js';
import { seed } from './seed.js';

export let db = null;

/** Заменить состояние целиком (сид или сброс демо). */
export function setDb(next) {
  db = next;
}

export function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(db)); } catch (e) { /* переполнение хранилища — не критично */ } }
function init() {
  let ok = false;
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) { db = JSON.parse(raw); ok = db && db.version === 1; }
  } catch (e) { ok = false; }
  if (!ok) { db = seed(); save(); }
}

init();
