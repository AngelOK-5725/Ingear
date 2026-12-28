/**
 * Курсы.
 */
import { CARD_ROLES } from '../core/config.js';
import { db, save } from '../core/db.js';
import { activeCount, centerById, childrenOf, courseById, enrollmentView, userById } from '../core/lookup.js';
import { auth, requireCenter, requireRole } from '../core/rbac.js';
import { fail, nid } from '../core/utils.js';

/* ---------- курсы ---------- */
export function getCourses(opts) {
  opts = opts || {};
  const u = auth();
  let list = db.courses.slice();
  if (u.role !== 'super_admin') list = list.filter(function (c) { return c.center_id === u.center_id; });
  else if (opts.centerId) list = list.filter(function (c) { return c.center_id === opts.centerId; });
  const isCard = CARD_ROLES.indexOf(u.role) !== -1;
  let targetIds = [u.id];
  if (u.role === 'parent') targetIds = targetIds.concat(childrenOf(u.id).map(function (c) { return c.id; }));
  return list.map(function (c) {
    const enrolled = activeCount(c.id);
    const mine = isCard ? db.enrollments.filter(function (e) {
      return e.course_id === c.id && targetIds.indexOf(e.user_id) !== -1 && e.status !== 'cancelled';
    }).map(function (e) { return enrollmentView(u, e); }) : [];
    const trainer = userById(c.trainer_id);
    return Object.assign({}, c, {
      centerName: centerById(c.center_id) ? centerById(c.center_id).name : '—',
      trainerName: trainer ? trainer.name : 'Не назначен',
      enrolledCount: enrolled, left: Math.max(0, c.seatsTotal - enrolled), mine: mine
    });
  });
}

export function saveCourse(data) {
  const u = auth();
  requireRole(u, ['admin', 'super_admin']);
  let c;
  if (data.id) {
    c = courseById(data.id); if (!c) fail('Курс не найден');
    requireCenter(u, c.center_id);
  } else {
    const centerId = u.role === 'admin' ? u.center_id : data.center_id;
    if (!centerById(centerId)) fail('Выберите учебный центр');
    c = { id: nid('k'), center_id: centerId, active: true };
    db.courses.push(c);
  }
  const title = String(data.title || '').trim();
  if (!title) fail('Укажите название курса');
  const price = Number(data.price);
  if (!price || price <= 0) fail('Укажите стоимость за месяц');
  const lpm = Number(data.lessonsPerMonth);
  if (!lpm || lpm < 1) fail('Укажите количество уроков в месяц');
  const dur = Number(data.durationMonths);
  if (!dur || dur < 1) fail('Укажите длительность курса в месяцах');
  const days = (data.days || []).map(Number).filter(function (n) { return n >= 0 && n <= 6; });
  if (!days.length) fail('Выберите дни недели');
  if (!/^\d{2}:\d{2}$/.test(String(data.time || ''))) fail('Укажите время занятия в формате ЧЧ:ММ');
  const seats = Number(data.seatsTotal);
  const enrolled = activeCount(c.id);
  if (!seats || seats < 1) fail('Укажите количество мест в группе');
  if (seats < enrolled) fail('Мест не может быть меньше, чем уже записано учеников (' + enrolled + ')');
  let trainerId = data.trainer_id || null;
  if (trainerId) {
    const t = userById(trainerId);
    if (!t || t.role !== 'trainer') fail('Тренер не найден');
    if (t.center_id !== c.center_id) fail('Тренер относится к другому центру');
  }
  c.title = title;
  c.desc = String(data.desc || '').trim();
  c.emoji = String(data.emoji || '📚').trim().slice(0, 4) || '📚';
  c.image = String(data.image || '').trim();
  c.program = Array.isArray(data.program) ? data.program.filter(Boolean) : String(data.program || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
  c.price = price; c.lessonsPerMonth = lpm; c.durationMonths = dur;
  c.certificate = !!data.certificate; c.trial = !!data.trial;
  c.days = days; c.time = data.time; c.seatsTotal = seats; c.trainer_id = trainerId;
  c.updatedAt = new Date().toISOString();
  save();
  return c;
}
