/**
 * Запись на курс и оплата.
 */
import { CARD_ROLES } from '../core/config.js';
import { db, save } from '../core/db.js';
import { activeCount, courseById, isPayerAllowed, payHintFor, userById, validateCard } from '../core/lookup.js';
import { auth } from '../core/rbac.js';
import { addDays, fail, nextOccurrence, nid, ymOf, ymd } from '../core/utils.js';

/* ---------- запись и оплата ---------- */
export function startEnrollment(data) {
  const u = auth();
  if (CARD_ROLES.indexOf(u.role) === -1) fail('Запись на курсы доступна ученикам и родителям');
  const course = courseById(data.courseId);
  if (!course || !course.active) fail('Курс не найден');
  const target = data.studentId ? userById(data.studentId) : u;
  if (!target || target.leftAt) fail('Ученик не найден');
  if (target.id !== u.id && !(u.role === 'parent' && target.parent_id === u.id)) fail('Можно записать только себя или своего ребёнка');
  if (target.center_id !== course.center_id) fail('Курс относится к другому учебному центру');
  if (!isPayerAllowed(u, target)) fail(payHintFor(u, target));

  const existing = db.enrollments.find(function (e) {
    return e.user_id === target.id && e.course_id === course.id && e.status !== 'cancelled';
  });
  const curYm = ymOf(new Date());
  if (existing) {
    if (existing.status === 'active') {
      const paid = db.payments.some(function (p) { return p.enrollment_id === existing.id && p.month === curYm; });
      if (paid) fail('Вы уже записаны на этот курс и оплатили текущий месяц');
      return { mode: 'payment', enrollment: existing };
    }
    if (existing.status === 'pending_payment') return { mode: 'payment', enrollment: existing };
    if (existing.status === 'trial') fail('Пробное занятие на этот курс уже назначено');
  }
  if (data.trial) {
    if (!course.trial) fail('Для этого курса нет бесплатного пробного занятия');
    if (activeCount(course.id) >= course.seatsTotal) fail('В группе нет свободных мест');
    const d = nextOccurrence(course, addDays(new Date(), 1));
    if (!d) fail('Не удалось подобрать дату пробного занятия');
    const e = {
      id: nid('e'), user_id: target.id, course_id: course.id, center_id: course.center_id,
      status: 'trial', payer_id: u.id, trialDate: ymd(d), createdAt: new Date().toISOString()
    };
    db.enrollments.push(e); save();
    return { mode: 'trial', enrollment: e };
  }
  if (activeCount(course.id) >= course.seatsTotal) fail('В группе нет свободных мест');
  const e = {
    id: nid('e'), user_id: target.id, course_id: course.id, center_id: course.center_id,
    status: 'pending_payment', payer_id: u.id, trialDate: null, createdAt: new Date().toISOString()
  };
  db.enrollments.push(e); save();
  return { mode: 'payment', enrollment: e };
}

export function payEnrollment(data) {
  const u = auth();
  if (CARD_ROLES.indexOf(u.role) === -1) fail('Оплата доступна ученикам и родителям');
  const e = db.enrollments.find(function (x) { return x.id === data.enrollmentId; });
  if (!e) fail('Заявка не найдена');
  const target = userById(e.user_id);
  if (!target) fail('Ученик не найден');
  if (!(u.id === target.id || (u.role === 'parent' && target.parent_id === u.id))) fail('Нет доступа к этой оплате');
  if (!isPayerAllowed(u, target)) fail(payHintFor(u, target));
  const course = courseById(e.course_id);
  if (!course) fail('Курс не найден');
  validateCard(data.card);
  const curYm = ymOf(new Date());
  if (db.payments.some(function (p) { return p.enrollment_id === e.id && p.month === curYm; })) fail('Этот курс уже оплачен за текущий месяц');
  if (e.status === 'pending_payment' && activeCount(course.id) >= course.seatsTotal) fail('В группе нет свободных мест');
  const p = {
    id: nid('p'), enrollment_id: e.id, student_id: target.id, payer_id: u.id, course_id: course.id,
    center_id: course.center_id, amount: course.price, month: curYm, date: new Date().toISOString(), method: 'card'
  };
  db.payments.push(p);
  if (e.status === 'pending_payment') e.status = 'active';
  save();
  return p;
}
