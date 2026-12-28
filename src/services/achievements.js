/**
 * Достижения.
 */
import { CARD_ROLES } from '../core/config.js';
import { db, save } from '../core/db.js';
import { centerById, childrenOf, scopeStudents, studentsOfTrainer, userById } from '../core/lookup.js';
import { auth, requireRole } from '../core/rbac.js';
import { fail, fmtDate, nid } from '../core/utils.js';

/* ---------- достижения ---------- */
export function getAchievements(opts) {
  opts = opts || {};
  const u = auth();
  let list = db.achievements.slice();
  if (CARD_ROLES.indexOf(u.role) !== -1) {
    const ids = [u.id].concat(u.role === 'parent' ? childrenOf(u.id).map(function (c) { return c.id; }) : []);
    list = list.filter(function (a) { return ids.indexOf(a.user_id) !== -1; });
  } else if (u.role === 'trainer' || u.role === 'admin') {
    list = list.filter(function (a) { return a.center_id === u.center_id; });
  } else if (opts.centerId) {
    list = list.filter(function (a) { return a.center_id === opts.centerId; });
  }
  list.sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
  return list.map(function (a) {
    return Object.assign({}, a, {
      userName: userById(a.user_id) ? userById(a.user_id).name : '—',
      byName: userById(a.by) ? userById(a.by).name : '—',
      centerName: centerById(a.center_id) ? centerById(a.center_id).name : '—',
      dateLabel: fmtDate(a.date)
    });
  });
}

export function getTopByAchievements(opts) {
  opts = opts || {};
  const u = auth();
  requireRole(u, ['trainer', 'admin', 'super_admin']);
  let scoped = scopeStudents(u);
  if (u.role === 'super_admin' && opts.centerId) scoped = scoped.filter(function (s) { return s.center_id === opts.centerId; });
  if (u.role === 'trainer') {
    const mine = studentsOfTrainer(u.id).map(function (s) { return s.id; });
    scoped = scoped.filter(function (s) { return mine.indexOf(s.id) !== -1; });
  }
  return scoped.map(function (s) {
    return {
      id: s.id, name: s.name, centerName: centerById(s.center_id) ? centerById(s.center_id).name : '—',
      count: db.achievements.filter(function (a) { return a.user_id === s.id; }).length
    };
  }).filter(function (x) { return x.count > 0; }).sort(function (a, b) { return b.count - a.count; }).slice(0, 10);
}

export function awardAchievement(data) {
  const u = auth();
  requireRole(u, ['trainer', 'super_admin']);
  const target = userById(data.userId);
  if (!target || CARD_ROLES.indexOf(target.role) === -1) fail('Достижение назначается ученику');
  if (target.leftAt) fail('Ученик деактивирован');
  if (u.role === 'trainer') {
    if (target.center_id !== u.center_id) fail('Ученик из другого центра');
    const mine = studentsOfTrainer(u.id).some(function (s) { return s.id === target.id; });
    if (!mine) fail('Ученик не записан на ваши курсы');
  }
  const title = String(data.title || '').trim();
  if (title.length < 2) fail('Укажите название достижения');
  const a = {
    id: nid('a'), user_id: target.id, center_id: target.center_id, title: title,
    desc: String(data.desc || '').trim(), by: u.id, date: new Date().toISOString()
  };
  db.achievements.push(a); save();
  return a;
}
