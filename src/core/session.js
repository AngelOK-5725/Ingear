/**
 * Сессия, вход и 2FA.
 */
import { SESSION_KEY } from './config.js';
import { db, save, setDb } from './db.js';
import { seed } from './seed.js';
import { fail } from './utils.js';

let pending2fa = null;

/* ---------- сессия и права ---------- */
export function currentUser() {
  let id = null;
  try { id = localStorage.getItem(SESSION_KEY); } catch (e) { return null; }
  if (!id) return null;
  const u = db.users.find(function (x) { return x.id === id; });
  if (!u || u.leftAt) return null;
  return u;
}
export function publicUser(u) {
  if (!u) return null;
  const copy = {};
  Object.keys(u).forEach(function (k) { if (k !== 'password') copy[k] = u[k]; });
  return copy;
}
export function touch() {
  const u = currentUser(); if (!u) return;
  u.lastSeen = new Date().toISOString();
  save();
}
export function login(loginName, password) {
  const name = String(loginName || '').trim().toLowerCase();
  const u = db.users.find(function (x) { return x.login.toLowerCase() === name; });
  if (!u || u.password !== password) fail('Неверный логин или пароль');
  if (u.leftAt) fail('Учётная запись деактивирована');
  if (u.role === 'super_admin') {
    pending2fa = { userId: u.id, code: '246810' };
    return { need2fa: true, code: pending2fa.code, user: publicUser(u) };
  }
  localStorage.setItem(SESSION_KEY, u.id);
  touch();
  return { need2fa: false, user: publicUser(u) };
}
export function verify2fa(code) {
  if (!pending2fa) fail('Подтверждение входа истекло, попробуйте снова');
  if (String(code || '').trim() !== pending2fa.code) fail('Неверный код подтверждения');
  const u = db.users.find(function (x) { return x.id === pending2fa.userId; });
  pending2fa = null;
  localStorage.setItem(SESSION_KEY, u.id);
  touch();
  return publicUser(u);
}
export function logout() { try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* noop */ } pending2fa = null; }
export function resetDemo() { setDb(seed()); save(); logout(); }
export function session() { const u = currentUser(); return u ? publicUser(u) : null; }
