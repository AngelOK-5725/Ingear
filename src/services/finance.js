/**
 * Финансы.
 */
import { db } from '../core/db.js';
import { centerById, courseById, getMonthsList, userById } from '../core/lookup.js';
import { auth, requireRole } from '../core/rbac.js';
import { fail, fmtDateTime, monthLabel, ymOf } from '../core/utils.js';

/* ---------- финансы ---------- */
export function getFinance(opts) {
  opts = opts || {};
  const u = auth();
  requireRole(u, ['admin', 'super_admin']);
  const month = opts.month || ymOf(new Date());
  let center = null;
  if (u.role === 'admin') {
    if (opts.centerId && opts.centerId !== u.center_id) fail('Нет доступа к данным другого центра');
    center = u.center_id;
  } else if (opts.centerId) {
    if (!centerById(opts.centerId)) fail('Центр не найден');
    center = opts.centerId;
  }
  const payments = db.payments.filter(function (p) {
    return p.month === month && (!center || p.center_id === center);
  }).map(function (p) {
    return Object.assign({}, p, {
      studentName: userById(p.student_id) ? userById(p.student_id).name : '—',
      payerName: userById(p.payer_id) ? userById(p.payer_id).name : '—',
      courseTitle: courseById(p.course_id) ? courseById(p.course_id).title : '—',
      centerName: centerById(p.center_id) ? centerById(p.center_id).name : '—',
      dateLabel: fmtDateTime(p.date)
    });
  }).sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
  const byCourseMap = {};
  const byCenterMap = {};
  let total = 0;
  const studentSet = {};
  payments.forEach(function (p) {
    total += p.amount;
    studentSet[p.student_id] = true;
    if (!byCourseMap[p.course_id]) byCourseMap[p.course_id] = { id: p.course_id, title: p.courseTitle, centerName: p.centerName, sum: 0, count: 0 };
    byCourseMap[p.course_id].sum += p.amount; byCourseMap[p.course_id].count += 1;
    if (!byCenterMap[p.center_id]) byCenterMap[p.center_id] = { id: p.center_id, name: p.centerName, sum: 0, count: 0 };
    byCenterMap[p.center_id].sum += p.amount; byCenterMap[p.center_id].count += 1;
  });
  return {
    month: month, monthLabel: monthLabel(month), total: total, count: payments.length,
    avg: payments.length ? Math.round(total / payments.length) : 0,
    students: Object.keys(studentSet).length,
    byCourse: Object.keys(byCourseMap).map(function (k) { return byCourseMap[k]; }).sort(function (a, b) { return b.sum - a.sum; }),
    byCenter: u.role === 'super_admin' && !center ? Object.keys(byCenterMap).map(function (k) { return byCenterMap[k]; }).sort(function (a, b) { return b.sum - a.sum; }) : null,
    payments: payments, months: getMonthsList()
  };
}
