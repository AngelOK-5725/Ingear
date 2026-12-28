/**
 * Расписание.
 */
import { payBtnHtml } from '../components.js';
import { centerNameOf, centerOptions, closeModal, dateShort, esc, firstName, modalHtml, toast, todayStr } from '../dom.js';
import { attendanceModalHtml, openAttendanceModal } from '../modals.js';
import { modalRoot } from '../roots.js';
import { actions, changes, forms, ps, render } from '../state.js';
import { H, Store } from '../store.js';

/* ---------- Расписание ---------- */
export function lessonCard(l, me, isCard) {
  const isStaff = ['trainer', 'admin', 'super_admin'].indexOf(me.role) !== -1;
  const t = todayStr();
  let foot = '';
  if (l.canMark) {
    foot = l.date <= t
      ? '<button class="btn xs primary" data-action="attendance" data-course="' + l.course_id + '" data-date="' + l.date + '">' + (l.attendanceMarked ? 'Посещаемость (' + l.markedCount + '/' + l.studentCount + ')' : 'Отметить посещаемость') + '</button>'
      : '<span class="muted small">Запланировано · ' + l.studentCount + ' уч.</span>';
  } else if (isStaff) {
    foot = '<span class="muted small">' + l.studentCount + ' учеников' + (l.attendanceMarked ? ' · отмечено ' + l.markedCount : '') + '</span>';
  }
  const marks = isCard && l.myAttendance.length
    ? '<div class="lesson-marks">' + l.myAttendance.map(function (m) {
      return '<span class="badge ' + (m.status === 'present' ? 'green' : 'red') + '">' + (m.status === 'present' ? '✓' : '✕') + ' ' + esc(firstName(m.name)) + '</span>';
    }).join('') + '</div>'
    : '';
  return '<div class="lesson ' + (l.kind === 'trial' ? 'trial' : '') + '">' +
    '<div class="lesson-top"><span class="lesson-time">' + esc(l.time) + '</span>' + (l.kind === 'trial' ? '<span class="badge amber">Пробное</span>' : '') + '</div>' +
    '<div class="lesson-title">' + esc(l.emoji || '📚') + ' ' + esc(l.title) + '</div>' +
    '<div class="lesson-meta">👤 ' + esc(l.trainerName) + '</div>' +
    (me.role === 'super_admin' ? '<div class="lesson-meta">🏢 ' + esc(l.centerName) + '</div>' : '') +
    (isCard
      ? '<div class="lesson-meta">📍 ' + esc(l.place) + '</div>' + (l.myStudents && l.myStudents.length ? '<div class="lesson-meta">🎓 ' + esc(l.myStudents.join(', ')) + '</div>' : '')
      : '') +
    marks + (foot ? '<div class="lesson-foot">' + foot + '</div>' : '') + '</div>';
}
export function schedulePage(me) {
  const isCard = me.role === 'student' || me.role === 'parent';
  const weekStart = ps.scheduleWeek || H.ymd(H.startOfWeek(new Date()));
  const data = Store.getSchedule({ weekStart: weekStart, centerId: me.role === 'super_admin' ? (ps.scheduleCenter || undefined) : undefined });
  const tools = '<div class="page-tools"><div class="week-nav">' +
    '<button class="btn ghost sm" data-action="weekPrev">◀</button>' +
    '<b class="week-range">' + esc(dateShort(data.weekStart)) + ' — ' + esc(dateShort(data.weekEnd)) + '</b>' +
    '<button class="btn ghost sm" data-action="weekNext">▶</button>' +
    '<button class="btn ghost sm" data-action="weekNow">Текущая неделя</button>' +
    '</div><div class="tool-right">' +
    (me.role === 'super_admin' ? '<select class="input sm" data-change="scheduleCenter">' + centerOptions(ps.scheduleCenter, true) + '</select>' : '') +
    '</div></div>';
  let intro = '';
  if (isCard) intro = '<p class="muted">Занятия по оплаченным курсам и пробным занятиям. Курс без оплаты в расписание не попадает.</p>';
  else if (me.role === 'trainer') intro = '<p class="muted">Только назначенные вам курсы. Нажмите «Отметить посещаемость» на прошедшем или сегодняшнем занятии.</p>';
  else if (me.role === 'admin') intro = '<p class="muted">Расписание курсов центра «' + esc(centerNameOf(me.center_id)) + '». Курсы и места настраиваются в разделе «Курсы».</p>';
  else intro = '<p class="muted">Расписание всех центров. Выберите центр в фильтре.</p>';
  let pendingHtml = '';
  if (isCard && data.pending.length) {
    pendingHtml = '<div class="card alert-card"><div class="card-head"><h3>⚠️ Ожидают оплаты</h3><span class="muted small">Без оплаты курс не появляется в расписании</span></div>' +
      data.pending.map(function (p) {
        return '<div class="list-row"><div class="list-row-main"><b>' + esc(p.emoji) + ' ' + esc(p.title) + '</b> ' +
          '<span class="badge ' + (p.status === 'pending_payment' ? 'gray' : 'red') + '">' + (p.status === 'pending_payment' ? 'Ожидает оплаты' : 'Нужна оплата за месяц') + '</span>' +
          '<span class="muted small">' + esc(p.reason) + ' · ' + esc(p.studentName) + ' · ' + H.fmtSum(p.price) + ' / мес</span></div>' +
          payBtnHtml(p) + '</div>';
      }).join('') + '</div>';
  }
  const hasAny = data.days.some(function (d) { return d.lessons.length > 0; });
  const grid = '<div class="week-scroll"><div class="week-grid">' + data.days.map(function (day) {
    return '<div class="day-col ' + (day.isToday ? 'today' : '') + '"><div class="day-head"><span>' + H.DAYS[day.weekday] + '</span><b>' + dateShort(day.date) + '</b></div>' +
      '<div class="day-body">' + (day.lessons.length ? day.lessons.map(function (l) { return lessonCard(l, me, isCard); }).join('') : '<div class="day-empty">—</div>') + '</div></div>';
  }).join('') + '</div></div>';
  return '<div class="page-tools"><div>' + intro + '</div><div class="tool-right">' + '</div></div>' + pendingHtml +
    '<div class="card"><div class="card-head"><h3>📅 Неделя ' + esc(dateShort(data.weekStart)) + ' — ' + esc(dateShort(data.weekEnd)) + '</h3></div>' + tools +
    (hasAny ? grid : '<div class="empty">На этой неделе занятий нет.</div>') + '</div>';
}

actions.weekPrev = function () { const cur = ps.scheduleWeek || H.ymd(H.startOfWeek(new Date())); ps.scheduleWeek = H.ymd(H.addDays(H.parseYmd(cur), -7)); render(); };
actions.weekNext = function () { const cur = ps.scheduleWeek || H.ymd(H.startOfWeek(new Date())); ps.scheduleWeek = H.ymd(H.addDays(H.parseYmd(cur), 7)); render(); };
actions.weekNow = function () { ps.scheduleWeek = null; render(); };
actions.attendance = function (t) { openAttendanceModal(t.dataset.course, t.dataset.date); };
actions.markAttendance = function (t) {
  if (!ps.att) return;
  const sid = t.dataset.student; const st = t.dataset.status;
  if (ps.att.draft[sid] === st) delete ps.att.draft[sid]; else ps.att.draft[sid] = st;
  modalRoot.innerHTML = modalHtml('Посещаемость', attendanceModalHtml());
};
forms.attendanceForm = function () {
  if (!ps.att) return;
  Store.saveAttendance({ courseId: ps.att.courseId, date: ps.att.date, marks: ps.att.draft });
  closeModal(); toast('Посещаемость сохранена', 'success'); render();
};
changes.scheduleCenter = function (el) { ps.scheduleCenter = el.value; render(); };
