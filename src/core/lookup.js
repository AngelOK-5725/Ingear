/**
 * Внутренние выборки: пользователи, курсы, посещаемость.
 */
import { CARD_ROLES, ONLINE_MS } from './config.js';
import { db } from './db.js';
import { auth } from './rbac.js';
import { fail, ymOf } from './utils.js';

/* ---------- внутренние помощники ---------- */
export function userById(id) { return db.users.find(function (u) { return u.id === id; }); }
export function centerById(id) { return db.centers.find(function (c) { return c.id === id; }); }
export function courseById(id) { return db.courses.find(function (c) { return c.id === id; }); }
export function isOnline(u) { return !!(u && !u.leftAt && Date.now() - new Date(u.lastSeen).getTime() <= ONLINE_MS); }
export function childrenOf(parentId) { return db.users.filter(function (u) { return u.parent_id === parentId && !u.leftAt; }); }
export function isSeatTaking(e) { return e.status === 'active' || e.status === 'trial'; }
export function activeCount(courseId) { return db.enrollments.filter(function (e) { return e.course_id === courseId && isSeatTaking(e); }).length; }
export function isPayerAllowed(actorUser, targetUser) {
  if (!targetUser) return false;
  if (targetUser.age != null && targetUser.age < 15) {
    return actorUser.role === 'parent' && targetUser.parent_id === actorUser.id;
  }
  return actorUser.id === targetUser.id || (actorUser.role === 'parent' && targetUser.parent_id === actorUser.id);
}
export function payHintFor(actorUser, targetUser) {
  if (isPayerAllowed(actorUser, targetUser)) return '';
  const par = targetUser.parent_id ? userById(targetUser.parent_id) : null;
  return 'Запись и оплата через родителя' + (par ? ': ' + par.name : '');
}
export function studentsOfTrainer(trainerId) {
  const ids = {};
  db.courses.filter(function (c) { return c.trainer_id === trainerId; }).forEach(function (c) {
    db.enrollments.filter(function (e) { return e.course_id === c.id && isSeatTaking(e); }).forEach(function (e) { ids[e.user_id] = true; });
  });
  return db.users.filter(function (u) { return ids[u.id] && !u.leftAt; });
}
export function enrolledStudents(course, dateStr) {
  const marks = db.attendance[course.id + '|' + dateStr] || {};
  const seen = {};
  const out = [];
  db.enrollments.forEach(function (e) {
    if (e.course_id !== course.id) return;
    if (e.status === 'active') { /* ok */ }
    else if (e.status === 'trial' && e.trialDate === dateStr) { /* ok */ }
    else return;
    if (seen[e.user_id]) return;
    const s = userById(e.user_id); if (!s) return;
    seen[e.user_id] = true;
    out.push({ id: e.user_id, name: s.name, status: marks[e.user_id] || null, trial: e.status === 'trial' });
  });
  return out.sort(function (a, b) { return a.name.localeCompare(b.name, 'ru'); });
}
export function enrollmentView(u, e) {
  const c = courseById(e.course_id) || {};
  const s = userById(e.user_id) || {};
  const curYm = ymOf(new Date());
  const paidCurrent = db.payments.some(function (p) { return p.enrollment_id === e.id && p.month === curYm; });
  return {
    enrollment_id: e.id, course_id: e.course_id, title: c.title || '—', emoji: c.emoji || '📚', price: c.price || 0,
    status: e.status, paidCurrent: paidCurrent, trialDate: e.trialDate || null,
    student_id: s.id, studentName: s.name || '—', canPay: isPayerAllowed(u, s), payHint: payHintFor(u, s),
    trainerName: userById(c.trainer_id) ? userById(c.trainer_id).name : '—', centerName: centerById(c.center_id) ? centerById(c.center_id).name : ''
  };
}
export function teachingTargets() {
  const u = auth();
  if (u.role === 'parent') {
    const kids = childrenOf(u.id).map(function (c) { return { id: c.id, name: c.name }; });
    kids.push({ id: u.id, name: u.name + ' (вы)' });
    return kids;
  }
  return [{ id: u.id, name: u.name }];
}
export function scopeStudents(u, includeLeft) {
  return db.users.filter(function (x) {
    if (CARD_ROLES.indexOf(x.role) === -1) return false;
    if (!includeLeft && x.leftAt) return false;
    if (u.role !== 'super_admin' && x.center_id !== u.center_id) return false;
    return true;
  });
}
export function scopeTrainers(u) {
  return db.users.filter(function (x) {
    if (x.role !== 'trainer' || x.leftAt) return false;
    if (u.role !== 'super_admin' && x.center_id !== u.center_id) return false;
    return true;
  });
}
export function getMonthsList() {
  const set = {};
  db.payments.forEach(function (p) { set[p.month] = true; });
  set[ymOf(new Date())] = true;
  return Object.keys(set).sort().reverse();
}
export function validateCard(card) {
  card = card || {};
  const num = String(card.number || '').replace(/\D/g, '');
  if (num.length !== 16) fail('Номер карты должен содержать 16 цифр');
  const exp = String(card.expiry || '').trim();
  const m = exp.match(/^(\d{2})\s*\/\s*(\d{2})$/);
  if (!m) fail('Срок действия укажите в формате ММ/ГГ');
  const mm = Number(m[1]); const yy = Number(m[2]);
  if (mm < 1 || mm > 12) fail('Неверный месяц срока действия');
  const now = new Date();
  const expEnd = new Date(2000 + yy, mm, 1);
  if (expEnd <= now) fail('Срок действия карты истёк');
  if (!/^\d{3,4}$/.test(String(card.cvc || ''))) fail('CVC должен содержать 3 цифры');
  if (String(card.holder || '').trim().length < 3) fail('Укажите имя владельца карты');
  return true;
}
