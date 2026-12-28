/**
 * Топы, новые и ушедшие ученики, онлайн.
 */
import { CARD_ROLES, ROLE_LABELS } from '../core/config.js';
import { db } from '../core/db.js';
import { centerById, isOnline, scopeStudents, scopeTrainers } from '../core/lookup.js';
import { auth, requireRole } from '../core/rbac.js';
import { fmtDate, ymOf } from '../core/utils.js';

/* ---------- топы и новые/ушедшие ---------- */
export function getTopStudents() {
  const u = auth();
  requireRole(u, ['admin', 'super_admin', 'trainer']);
  return scopeStudents(u).map(function (s) {
    const ach = db.achievements.filter(function (a) { return a.user_id === s.id; }).length;
    const courses = db.enrollments.filter(function (e) { return e.user_id === s.id && e.status === 'active'; }).length;
    const paid = db.payments.filter(function (p) { return p.student_id === s.id; }).reduce(function (sum, p) { return sum + p.amount; }, 0);
    return {
      id: s.id, name: s.name, centerName: centerById(s.center_id) ? centerById(s.center_id).name : '—',
      achievements: ach, courses: courses, paid: paid, score: ach * 10 + courses * 3
    };
  }).filter(function (x) { return x.achievements > 0 || x.courses > 0; })
    .sort(function (a, b) { return b.score - a.score || b.paid - a.paid; }).slice(0, 5);
}

export function getTopTrainers() {
  const u = auth();
  requireRole(u, ['admin', 'super_admin']);
  return scopeTrainers(u).map(function (t) {
    const courses = db.courses.filter(function (c) { return c.trainer_id === t.id; });
    const courseIds = courses.map(function (c) { return c.id; });
    const students = {};
    db.enrollments.forEach(function (e) {
      if (courseIds.indexOf(e.course_id) !== -1 && e.status === 'active') students[e.user_id] = true;
    });
    const awarded = db.achievements.filter(function (a) { return a.by === t.id; }).length;
    const studentCount = Object.keys(students).length;
    return {
      id: t.id, name: t.name, centerName: centerById(t.center_id) ? centerById(t.center_id).name : '—',
      courses: courses.length, students: studentCount, awarded: awarded,
      score: studentCount * 5 + awarded * 2 + courses.length
    };
  }).filter(function (x) { return x.courses > 0; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 5);
}

export function getNewStudents() {
  const u = auth();
  requireRole(u, ['admin', 'super_admin']);
  const curYm = ymOf(new Date());
  return scopeStudents(u).filter(function (x) {
    return ymOf(new Date(x.createdAt)) === curYm || Date.now() - new Date(x.createdAt).getTime() < 31 * 86400000;
  }).map(function (x) {
    return {
      id: x.id, name: x.name, roleLabel: ROLE_LABELS[x.role],
      centerName: centerById(x.center_id) ? centerById(x.center_id).name : '—',
      createdAt: x.createdAt, createdAtLabel: fmtDate(x.createdAt)
    };
  }).sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); }).slice(0, 5);
}

export function getLeftStudents() {
  const u = auth();
  requireRole(u, ['admin', 'super_admin']);
  return scopeStudents(u, true).filter(function (x) { return !!x.leftAt; }).map(function (x) {
    return {
      id: x.id, name: x.name, roleLabel: ROLE_LABELS[x.role],
      centerName: centerById(x.center_id) ? centerById(x.center_id).name : '—',
      leftAtLabel: fmtDate(x.leftAt)
    };
  }).sort(function (a, b) { return new Date(b.leftAt) - new Date(a.leftAt); }).slice(0, 5);
}

export function getTopCenters() {
  const u = auth();
  requireRole(u, ['super_admin']);
  const curYm = ymOf(new Date());
  return db.centers.map(function (c) {
    const pays = db.payments.filter(function (p) { return p.center_id === c.id && p.month === curYm; });
    const students = db.users.filter(function (x) { return x.center_id === c.id && CARD_ROLES.indexOf(x.role) !== -1 && !x.leftAt; });
    const online = students.filter(isOnline).length;
    return {
      id: c.id, name: c.name, content: c.address,
      sum: pays.reduce(function (s, p) { return s + p.amount; }, 0),
      payments: pays.length, students: students.length, online: online
    };
  }).sort(function (a, b) { return b.sum - a.sum; });
}

export function countOnline() {
  const u = auth();
  requireRole(u, ['super_admin']);
  const active = db.users.filter(function (x) { return !x.leftAt && x.role !== 'super_admin'; });
  const ofRole = function (roles) {
    const all = active.filter(function (x) { return roles.indexOf(x.role) !== -1; });
    return { online: all.filter(isOnline).length, total: all.length };
  };
  return {
    users: ofRole(['student', 'parent']),
    trainers: ofRole(['trainer']),
    admins: ofRole(['admin']),
    totalOnline: active.filter(isOnline).length
  };
}
