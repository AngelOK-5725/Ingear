/**
 * Профиль: данные аккаунта и сводка по своей роли.
 */
import { myCoursesLines } from '../components.js';
import { centerNameOf, esc, initials } from '../dom.js';
import { achCard } from './achievements.js';
import { H, Store } from '../store.js';

/** Строка списка «подпись — значение». */
function line(label, value) {
  return '<div><span class="muted">' + esc(label) + '</span><b>' + value + '</b></div>';
}

function card(title, right, body) {
  return '<div class="card"><div class="card-head"><h3>' + title + '</h3>' + (right || '') + '</div>' + body + '</div>';
}

export function profilePage(me) {
  const d = Store.getDashboard();
  const isCard = me.role === 'student' || me.role === 'parent';
  const isStaff = me.role === 'admin' || me.role === 'super_admin';
  const center = me.center_id ? centerNameOf(me.center_id) : 'Все центры';
  const online = me.lastSeen && Date.now() - new Date(me.lastSeen).getTime() < 5 * 60 * 1000;

  const head = card('👤 ' + esc(me.name), '',
    '<div class="user-detail-head">' +
    '<span class="avatar">' + esc(initials(me.name)) + '</span>' +
    '<div><h4>' + esc(me.name) + '</h4>' +
    '<div class="muted small">' + esc(H.ROLE_LABELS[me.role]) + ' · ' + esc(center) + '</div>' +
    '<div class="small">' + (online ? '<span class="badge green">● онлайн</span>' : '<span class="muted">был(а) ' + esc(H.timeAgo(me.lastSeen)) + '</span>') + '</div></div></div>');

  const facts = card('🪪 Данные аккаунта', '',
    '<div class="profile-mini">' +
    line('Логин', esc(me.login)) +
    line('Роль', esc(H.ROLE_LABELS[me.role])) +
    line('Центр', esc(center)) +
    (me.age == null ? '' : line('Возраст', esc(me.age) + ' лет')) +
    (me.phone ? line('Телефон', esc(me.phone)) : '') +
    line('В системе с', esc(H.fmtDate(me.createdAt))) +
    line('Последняя активность', esc(H.timeAgo(me.lastSeen))) +
    '</div>');

  let roleBlocks = '';

  if (isCard) {
    roleBlocks = card('📚 Мои курсы', '<a class="link" href="#/courses">Каталог →</a>', myCoursesLines(d.myCourses, me)) +
      card('🏆 Достижения', '<a class="link" href="#/achievements">Все →</a>',
        d.achievements.length
          ? d.achievements.map(function (a) { return achCard(a, false); }).join('') + '<div class="muted small mt">Всего: ' + d.achievementsCount + '</div>'
          : '<div class="empty">Достижений пока нет.</div>');
    if (me.role === 'parent') {
      roleBlocks += card('👨‍👩‍👧 Дети', '',
        d.children.length
          ? d.children.map(function (c) {
            return '<div class="list-row"><div class="list-row-main"><b>' + esc(c.name) + '</b><span class="muted small">Ученик</span></div>' +
              '<a class="link" href="#/schedule">Расписание →</a></div>';
          }).join('')
          : '<div class="empty">Детей нет.</div>');
    }
  } else if (me.role === 'trainer') {
    roleBlocks = card('📊 Мои занятия', '',
      '<div class="stats-row">' +
      '<div class="stat"><span class="stat-ico">👥</span><div><b>' + d.studentsCount + '</b><span>учеников</span></div></div>' +
      '<div class="stat"><span class="stat-ico">📚</span><div><b>' + d.courses.length + '</b><span>курсов</span></div></div>' +
      '<div class="stat"><span class="stat-ico">🗓</span><div><b>' + d.upcoming.length + '</b><span>занятий впереди</span></div></div>' +
      '</div>') +
      card('📚 Мои курсы', '<a class="link" href="#/courses">Все →</a>',
        d.courses.length
          ? d.courses.map(function (c) {
            return '<div class="course-line"><div class="course-line-main"><div class="course-line-title">' + esc(c.emoji) + ' ' + esc(c.title) + '</div>' +
              '<div class="course-line-meta"><span class="muted small">' + esc(c.daysLabel) + ' · ' + esc(c.time) + ' · учеников: ' + c.students + '/' + (c.students + c.left) + '</span></div></div></div>';
          }).join('')
          : '<div class="empty">Курсов пока нет.</div>');
  } else if (isStaff) {
    roleBlocks = card('💰 Оплаты этого месяца', '<a class="link" href="#/finance">Финансы →</a>',
      '<div class="stats-row">' +
      '<div class="stat"><span class="stat-ico">💳</span><div><b>' + H.fmtSum(d.finance.total) + '</b><span>' + esc(d.finance.monthLabel.toLowerCase()) + '</span></div></div>' +
      '<div class="stat"><span class="stat-ico">🧾</span><div><b>' + d.finance.count + '</b><span>оплат</span></div></div>' +
      '<div class="stat"><span class="stat-ico">🎓</span><div><b>' + d.finance.students + '</b><span>учеников</span></div></div>' +
      '</div>') +
      card('👥 Ученики', '<a class="link" href="#/people">Люди →</a>',
        '<div class="profile-mini">' +
        line('Новые ученики', String(d.newStudents.length)) +
        line('Ушедшие ученики', String(d.leftStudents.length)) +
        (d.online ? line('Онлайн сейчас', String(d.online.totalOnline)) : '') +
        '</div>');
  }

  return '<div class="page-tools"><p class="muted">Данные аккаунта и быстрая сводка. Редактирование профиля и фото — в следующих релизах.</p></div>' +
    '<div class="grid cols-2">' + head + facts + '</div>' + roleBlocks;
}
