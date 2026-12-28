/**
 * Расписание и посещаемость.
 */
import { CARD_ROLES } from '../core/config.js';
import { db, save } from '../core/db.js';
import { centerById, childrenOf, courseById, enrolledStudents, enrollmentView, userById } from '../core/lookup.js';
import { auth, requireCenter, requireRole } from '../core/rbac.js';
import { addDays, fail, parseYmd, startOfWeek, ymOf, ymd } from '../core/utils.js';

/* ---------- расписание ---------- */
export function getSchedule(opts) {
  opts = opts || {};
  const u = auth();
  const ws = startOfWeek(opts.weekStart ? parseYmd(opts.weekStart) : new Date());
  const todayStr = ymd(new Date());
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i);
    days.push({ date: ymd(d), weekday: i, isToday: ymd(d) === todayStr, lessons: [] });
  }
  const isCard = CARD_ROLES.indexOf(u.role) !== -1;
  let targetIds = [u.id];
  if (u.role === 'parent') targetIds = targetIds.concat(childrenOf(u.id).map(function (c) { return c.id; }));
  const myEnrollments = isCard ? db.enrollments.filter(function (e) {
    return targetIds.indexOf(e.user_id) !== -1 && (e.status === 'active' || e.status === 'trial');
  }) : [];
  let scopeCourses;
  if (u.role === 'student' || u.role === 'parent') {
    scopeCourses = db.courses.filter(function (c) {
      return myEnrollments.some(function (e) { return e.course_id === c.id; });
    });
  } else if (u.role === 'trainer') {
    scopeCourses = db.courses.filter(function (c) { return c.trainer_id === u.id; });
  } else if (u.role === 'admin') {
    scopeCourses = db.courses.filter(function (c) { return c.center_id === u.center_id; });
  } else {
    scopeCourses = db.courses.slice();
    if (opts.centerId) scopeCourses = scopeCourses.filter(function (c) { return c.center_id === opts.centerId; });
  }

  scopeCourses.forEach(function (c) {
    const center = centerById(c.center_id) || {};
    const trainerName = userById(c.trainer_id) ? userById(c.trainer_id).name : 'Не назначен';
    for (let i = 0; i < 7; i++) {
      const d = addDays(ws, i);
      const dstr = ymd(d);
      if (c.days.indexOf(i) === -1) continue;
      let kind = 'active';
      let studentNames = [];
      if (isCard) {
        const mine = myEnrollments.filter(function (e) { return e.course_id === c.id && (e.status === 'active' || (e.status === 'trial' && e.trialDate === dstr)); });
        if (!mine.length) continue;
        kind = mine.some(function (e) { return e.status === 'trial'; }) && !mine.some(function (e) { return e.status === 'active'; }) ? 'trial' : 'active';
        studentNames = mine.filter(function (e) { return e.status === 'active' || e.trialDate === dstr; }).map(function (e) { return userById(e.user_id).name; });
      }
      const students = enrolledStudents(c, dstr);
      const marks = db.attendance[c.id + '|' + dstr] || null;
      const markedCount = marks ? students.filter(function (s) { return marks[s.id]; }).length : 0;
      const lesson = {
        id: c.id + '|' + dstr, course_id: c.id, date: dstr, title: c.title, emoji: c.emoji, time: c.time,
        center_id: c.center_id, centerName: center.name || '—', place: center.address || '',
        trainerName: trainerName, trainer_id: c.trainer_id, kind: kind,
        students: isCard ? [] : students, studentCount: students.length,
        studentNames: studentNames, myStudents: isCard ? studentNames : null,
        attendanceMarked: markedCount > 0, markedCount: markedCount,
        canMark: u.role === 'trainer' && c.trainer_id === u.id,
        myAttendance: isCard ? students.filter(function (s) { return targetIds.indexOf(s.id) !== -1 && s.status; }).map(function (s) {
          return { name: s.name, status: s.status };
        }) : []
      };
      days[i].lessons.push(lesson);
    }
  });
  days.forEach(function (d) {
    d.lessons.sort(function (a, b) { return String(a.time).localeCompare(String(b.time)); });
  });

  // заявки, ожидающие оплаты (у ученика/родителя)
  let pending = [];
  if (isCard) {
    pending = db.enrollments.filter(function (e) {
      return targetIds.indexOf(e.user_id) !== -1 && (e.status === 'pending_payment' ||
        (e.status === 'active' && !db.payments.some(function (p) { return p.enrollment_id === e.id && p.month === ymOf(new Date()); })));
    }).map(function (e) {
      const v = enrollmentView(u, e);
      v.reason = e.status === 'pending_payment' ? 'Заявка не оплачена — курс не добавлен в расписание' : 'Не внесена оплата за текущий месяц';
      return v;
    });
  }
  return { weekStart: ymd(ws), weekEnd: ymd(addDays(ws, 6)), days: days, pending: pending };
}

export function saveAttendance(data) {
  const u = auth();
  requireRole(u, ['trainer', 'super_admin']);
  const c = courseById(data.courseId); if (!c) fail('Курс не найден');
  if (u.role === 'trainer' && c.trainer_id !== u.id) fail('Отмечать посещаемость можно только на своих курсах');
  requireCenter(u, c.center_id);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data.date || ''))) fail('Некорректная дата занятия');
  const marks = {};
  const allowed = {};
  enrolledStudents(c, data.date).forEach(function (s) { allowed[s.id] = true; });
  Object.keys(data.marks || {}).forEach(function (sid) {
    if (!allowed[sid]) return;
    const st = data.marks[sid];
    if (st === 'present' || st === 'absent') marks[sid] = st;
  });
  db.attendance[c.id + '|' + data.date] = marks;
  save();
  return marks;
}
