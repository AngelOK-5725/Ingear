/**
 * Модальные окна: новости, админы, достижения, посещаемость.
 */
import { statusBadge } from './components.js';
import { closeModal, dateShort, esc, initials, openModal, toast } from './dom.js';
import { actions, ps } from './state.js';
import { H, Store } from './store.js';

/* ---------- Модальные окна ---------- */
export function newsById(id) {
  return Store.getNews().find(function (n) { return n.id === id; }) || null;
}
export function openNewsModal(news, me) {
  const isNew = !news;
  const centers = Store.getCenters();
  const centerField = (isNew && me.role === 'super_admin')
    ? '<div class="field"><label>Учебный центр</label><select name="centerId" class="input">' + centers.map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === (ps.newsCenter || c.id) ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    }).join('') + '</select></div>'
    : '';
  const editingPublished = !!(news && news.status === 'published');
  let primary = 'Отправить на одобрение';
  if (me.role === 'super_admin') primary = editingPublished ? 'Сохранить изменения' : 'Опубликовать сейчас';
  const banner = (news && news.status === 'needs_revision' && news.reviewComment)
    ? '<div class="banner red">💬 Замечание супер-админа: ' + esc(news.reviewComment) + '</div>' : '';
  const body = banner +
    '<form data-form="newsForm" data-id="' + (news ? news.id : '') + '" data-status="' + (news ? news.status : 'new') + '">' + centerField +
    '<div class="field"><label>Заголовок</label><input class="input" name="title" maxlength="120" value="' + esc(news ? news.title : '') + '" required></div>' +
    '<div class="field"><label>Текст новости</label><textarea class="input" name="body" rows="7" required>' + esc(news ? news.body : '') + '</textarea></div>' +
    '<div class="modal-actions"><button class="btn primary" type="submit">' + primary + '</button>' +
    (editingPublished && me.role === 'super_admin' ? '' : '<button class="btn ghost" type="button" data-action="newsDraft">Сохранить черновик</button>') +
    '<button class="btn ghost" type="button" data-action="closeModal">Отмена</button></div></form>';
  openModal(isNew ? 'Новая новость' : 'Редактирование новости', body, { wide: true });
}
export function newsCenterAdmins(news) {
  try {
    return Store.getAdmins().filter(function (a) { return a.center_id === news.center_id; });
  } catch (e) { return []; }
}
export function openApproveModal(news) {
  const admins = newsCenterAdmins(news);
  const body = '<form data-form="reviewForm" data-id="' + news.id + '">' +
    '<div class="pay-summary"><div class="pay-course">' + esc(news.title) + '</div><div class="muted small">' + esc(news.centerName) + ' · автор: ' + esc(news.authorName) + '</div></div>' +
    '<div class="field"><label>Решение</label>' +
    '<label class="radio"><input type="radio" name="mode" value="now" data-change="reviewMode" checked> Опубликовать сейчас (сам)</label>' +
    '<label class="radio"><input type="radio" name="mode" value="schedule" data-change="reviewMode"> Опубликовать по расписанию</label>' +
    '<label class="radio"><input type="radio" name="mode" value="admin" data-change="reviewMode"' + (admins.length ? '' : ' disabled') + '> Поручить публикацию админу' + (admins.length ? '' : ' (в центре нет админов)') + '</label></div>' +
    '<div class="review-block" data-mode="schedule" hidden><div class="field"><label>Дата и время публикации</label><input class="input" type="datetime-local" name="publishAt"></div></div>' +
    '<div class="review-block" data-mode="admin" hidden>' +
    '<div class="field"><label>Кто публикует</label><select class="input" name="adminId">' + admins.map(function (a) {
      return '<option value="' + a.id + '"' + (a.id === news.author_id ? ' selected' : '') + '>' + esc(a.name) + ' (' + esc(a.centerName) + ')</option>';
    }).join('') + '</select></div>' +
    '<div class="field"><label>Указания админу</label><textarea class="input" name="instruction" rows="3" maxlength="300" placeholder="Например: проверьте список победителей перед публикацией"></textarea></div></div>' +
    '<div class="modal-actions"><button class="btn primary" type="submit">Одобрить</button><button class="btn ghost" type="button" data-action="closeModal">Отмена</button></div></form>';
  openModal('Одобрение новости', body);
}
export function openRevisionModal(news) {
  const admins = newsCenterAdmins(news);
  const body = '<form data-form="revisionForm" data-id="' + news.id + '">' +
    '<div class="pay-summary"><div class="pay-course">' + esc(news.title) + '</div><div class="muted small">' + esc(news.centerName) + ' · автор: ' + esc(news.authorName) + '</div></div>' +
    '<div class="field"><label>Что нужно исправить</label><textarea class="input" name="comment" rows="3" maxlength="400" placeholder="Например: добавьте расписание смен и стоимость" required></textarea></div>' +
    '<div class="field"><label>Кому направить на доработку</label><select class="input" name="adminId" required>' + admins.map(function (a) {
      return '<option value="' + a.id + '"' + (a.id === news.author_id ? ' selected' : '') + '>' + esc(a.name) + '</option>';
    }).join('') + '</select></div>' +
    '<div class="modal-actions"><button class="btn primary" type="submit">Вернуть на доработку</button><button class="btn ghost" type="button" data-action="closeModal">Отмена</button></div></form>';
  openModal('Новость на доработку', body);
}
export function openBonusModal(trainerId, trainerName) {
  const body = '<form data-form="bonusForm" data-trainer="' + trainerId + '">' +
    '<div class="pay-summary"><div class="pay-course">💰 Премия тренеру: ' + esc(trainerName) + '</div></div>' +
    '<div class="field"><label>Сумма, ₸</label><input class="input" type="number" name="amount" min="1" step="1000" value="10000" required></div>' +
    '<div class="field"><label>Основание</label><textarea class="input" name="reason" rows="2" maxlength="200" placeholder="Например: лучшие результаты учеников в месяце" required></textarea></div>' +
    '<p class="muted small">Запрос уйдёт на одобрение супер-админу.</p>' +
    '<div class="modal-actions"><button class="btn primary" type="submit">Отправить на одобрение</button><button class="btn ghost" type="button" data-action="closeModal">Отмена</button></div></form>';
  openModal('Предложить премию', body);
}
export function openAdminModal() {
  const centers = Store.getCenters();
  const body = '<form data-form="adminForm">' +
    '<div class="field"><label>Имя</label><input class="input" name="name" maxlength="80" required></div>' +
    '<div class="field-row"><div class="field"><label>Логин</label><input class="input" name="login" maxlength="30" autocomplete="off" required></div>' +
    '<div class="field"><label>Пароль</label><input class="input" name="password" maxlength="40" autocomplete="new-password" required></div></div>' +
    '<div class="field"><label>Учебный центр</label><select class="input" name="centerId">' + centers.map(function (c) {
      return '<option value="' + c.id + '">' + esc(c.name) + '</option>';
    }).join('') + '</select></div>' +
    '<div class="modal-actions"><button class="btn primary" type="submit">Назначить админа</button><button class="btn ghost" type="button" data-action="closeModal">Отмена</button></div></form>';
  openModal('Назначить админа', body);
}
export function openUserDetailModal(userId) {
  const a = Store.getUserActivity(userId);
  const ens = a.enrollments.length ? a.enrollments.map(function (e) {
    return '<div class="list-row"><div class="list-row-main"><b>' + esc(e.emoji) + ' ' + esc(e.title) + '</b><span class="muted small">' + esc(e.centerName) + ' · тренер: ' + esc(e.trainerName) + '</span></div>' + statusBadge(e) + '</div>';
  }).join('') : '<div class="empty">Курсов нет.</div>';
  const ach = a.achievements.length ? a.achievements.map(function (x) {
    return '<div class="ach-row"><span>🏅</span><div><b>' + esc(x.title) + '</b><span class="muted small">' + esc(x.dateLabel) + ' · ' + esc(x.byName) + '</span></div></div>';
  }).join('') : '<div class="empty">Достижений нет.</div>';
  const news = a.news.length ? a.news.map(function (n) {
    return '<div class="list-row"><div class="list-row-main"><b>' + esc(n.title) + '</b><span class="muted small">' + esc(n.createdAtLabel) + '</span></div><span class="badge soft">' + esc(n.statusLabel) + '</span></div>';
  }).join('') : '<div class="empty">Новостей нет.</div>';
  const body = '<div class="user-detail-head"><span class="avatar">' + esc(initials(a.user.name)) + '</span><div><b>' + esc(a.user.name) + '</b> <span class="badge soft">' + esc(a.user.roleLabel) + '</span>' +
    '<div class="muted small">Логин: ' + esc(a.user.login) + ' · ' + esc(a.user.centerName) + ' · ' + (a.user.online ? '● онлайн' : 'был(а) ' + esc(H.timeAgo(a.user.lastSeen))) + '</div></div></div>' +
    '<div class="stats-row"><div class="stat"><b>' + a.enrollments.length + '</b><span>курсов</span></div><div class="stat"><b>' + a.achievements.length + '</b><span>достижений</span></div>' +
    '<div class="stat"><b>' + H.fmtSum(a.paymentsTotal) + '</b><span>оплачено (' + a.paymentsCount + ')</span></div><div class="stat"><b>' + a.postsCount + '</b><span>публикаций</span></div></div>' +
    '<h4>Курсы и расписание</h4>' + ens + '<h4>Достижения</h4>' + ach + '<h4>Новости (автор)</h4>' + news;
  openModal('Пользователь: ' + a.user.name, body, { wide: true });
}
export function attendanceModalHtml() {
  const att = ps.att;
  const rows = att.students.map(function (s) {
    const st = att.draft[s.id] || '';
    return '<div class="att-row"><span class="avatar sm">' + esc(initials(s.name)) + '</span><b>' + esc(s.name) + '</b>' + (s.trial ? ' <span class="badge amber">пробное</span>' : '') +
      '<div class="att-btns"><button type="button" class="att-btn present ' + (st === 'present' ? 'active' : '') + '" data-action="markAttendance" data-student="' + s.id + '" data-status="present">✓ Был</button>' +
      '<button type="button" class="att-btn absent ' + (st === 'absent' ? 'active' : '') + '" data-action="markAttendance" data-student="' + s.id + '" data-status="absent">✕ Не был</button></div></div>';
  }).join('');
  return '<form data-form="attendanceForm">' +
    '<div class="pay-summary"><div class="pay-course">' + esc(att.title) + '</div><div class="muted small">' + esc(dateShort(att.date)) + ' · ' + esc(att.time) + '</div></div>' +
    (att.students.length ? rows : '<div class="empty">На это занятие никто не записан.</div>') +
    '<div class="modal-actions"><button class="btn primary" type="submit">Сохранить посещаемость</button><button class="btn ghost" type="button" data-action="closeModal">Отмена</button></div></form>';
}
export function openAttendanceModal(courseId, date) {
  const me = Store.session();
  const data = Store.getSchedule({ weekStart: date, centerId: me.role === 'super_admin' ? (ps.scheduleCenter || undefined) : undefined });
  let lesson = null;
  data.days.forEach(function (d) { d.lessons.forEach(function (l) { if (l.course_id === courseId && l.date === date) lesson = l; }); });
  if (!lesson) { toast('Занятие не найдено', 'error'); return; }
  if (!lesson.canMark && me.role !== 'super_admin') { toast('Отмечать посещаемость может тренер этого курса', 'error'); return; }
  const draft = {};
  lesson.students.forEach(function (s) { if (s.status) draft[s.id] = s.status; });
  ps.att = { courseId: courseId, date: date, title: lesson.title, time: lesson.time, students: lesson.students, draft: draft };
  openModal('Посещаемость', attendanceModalHtml());
}
