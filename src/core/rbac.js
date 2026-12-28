/**
 * Проверка ролей и изоляции центров.
 */
import { currentUser } from './session.js';
import { fail } from './utils.js';

export function auth() { const u = currentUser(); if (!u) fail('Нужно войти в систему'); return u; }
export function requireRole(u, roles) { if (roles.indexOf(u.role) === -1) fail('Недостаточно прав для этого действия'); }
export function requireCenter(u, centerId) {
  if (u.role === 'super_admin') return;
  if (!u.center_id || u.center_id !== centerId) fail('Нет доступа к данным другого центра');
}
