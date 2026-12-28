/**
 * Люди, админы, достижения и премии.
 */
import { centerNameOf, centerOptions, closeModal, esc, fv, initials, openConfirm, toast } from '../dom.js';
import { openAdminModal, openBonusModal, openUserDetailModal } from '../modals.js';
import { openAwardModal } from './courses.js';
import { actions, changes, forms, ps, render } from '../state.js';
import { H, Store } from '../store.js';

/* ---------- Люди ---------- */
export function roleOptions(selected) {
  const opts = [['all', 'Все роли'], ['student', 'Ученики'], ['parent', 'Родители'], ['trainer', 'Тренеры'], ['admin', 'Админы']];
  return opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === selected ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
}
export function personRow(p, me) {
  const superCol = me.role === 'super_admin';
  let status;
  if (p.leftAt) status = '<span class="badge gray">Ушёл(ла) ' + esc(H.fmtDate(p.leftAt)) + '</span>';
  else if (p.online) status = '<span class="badge green">● онлайн</span>';
  else status = '<span class="muted small">' + esc(H.timeAgo(p.lastSeen)) + '</span>';
  const isTrainer = p.role === 'trainer';
  return '<tr>' +
    '<td><div class="cell-user"><span class="avatar sm">' + esc(initials(p.name)) + '</span><div><b>' + esc(p.name) + '</b>' + (p.parentName ? '<div class="muted small">родитель: ' + esc(p.parentName) + '</div>' : '') + '</div></div></td>' +
    '<td><span class="badge soft">' + esc(p.roleLabel) + '</span></td>' +
    (superCol ? '<td>' + esc(p.centerName) + '</td>' : '') +
    '<td>' + status + '</td>' +
    '<td>' + (isTrainer ? '—' : p.coursesCount) + '</td>' +
    '<td>' + (isTrainer ? '—' : p.achievementsCount) + '</td>' +
    '<td class="muted small">' + esc(H.fmtDate(p.createdAt)) + '</td>' +
    (superCol ? '<td><button class="btn xs ghost" data-action="userDetail" data-id="' + p.id + '">Подробнее</button></td>' : '') + '</tr>';
}
export function peoplePage(me) {
  if (me.role === 'trainer') {
    const list = Store.getPeople({ filter: 'students' });
    return '<div class="page-tools"><p class="muted">Ученики на ваших курсах: ' + list.length + '</p><button class="btn primary" data-action="award">＋ Назначить достижение</button></div>' +
      '<div class="people-grid">' + (list.map(function (p) {
        return '<div class="person-card"><div class="cell-user"><span class="avatar">' + esc(initials(p.name)) + '</span><div><b>' + esc(p.name) + '</b>' +
          '<div class="muted small">' + (p.online ? '● онлайн' : 'был(а) ' + esc(H.timeAgo(p.lastSeen))) + '</div></div></div>' +
          '<div class="person-stats"><span class="badge soft">' + p.coursesCount + ' курс(ов)</span><span class="badge soft">🏅 ' + p.achievementsCount + '</span></div>' +
          '<button class="btn sm ghost" data-action="award" data-user="' + p.id + '">🏅 Достижение</button></div>';
      }).join('') || '<div class="empty card">Учеников пока нет.</div>') + '</div>';
  }
  if (me.role === 'admin') {
    const tabs = [['students', 'Ученики'], ['new', 'Новые'], ['left', 'Ушедшие'], ['trainers', 'Тренеры']];
    const list = Store.getPeople({ filter: ps.peopleTabAdmin });
    const head = '<tr><th>Имя</th><th>Роль</th><th>Статус</th><th>Курсы</th><th>Достижения</th><th>Регистрация</th></tr>';
    return '<div class="page-tools"><p class="muted">Данные центра «' + esc(centerNameOf(me.center_id)) + '». Изоляция центров: видны только пользователи своего центра.</p></div>' +
      '<div class="card"><div class="tabs">' + tabs.map(function (t) {
        return '<button type="button" class="tab ' + (ps.peopleTabAdmin === t[0] ? 'active' : '') + '" data-action="peopleTabAdmin" data-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div><div class="table-wrap"><table class="table"><thead>' + head + '</thead><tbody>' +
      (list.map(function (p) { return personRow(p, me); }).join('') || '<tr><td colspan="6" class="empty">Никого нет</td></tr>') + '</tbody></table></div></div>';
  }
  const tab = ps.peopleTabSuper;
  const tabsHtml = '<div class="tabs"><button type="button" class="tab ' + (tab === 'users' ? 'active' : '') + '" data-action="peopleTabSuper" data-tab="users">Все пользователи</button>' +
    '<button type="button" class="tab ' + (tab === 'admins' ? 'active' : '') + '" data-action="peopleTabSuper" data-tab="admins">Админы</button></div>';
  if (tab === 'admins') {
    const admins = Store.getAdmins();
    return tabsHtml + '<div class="page-tools"><p class="muted">Админов: ' + admins.length + '. Назначает и удаляет только супер-админ.</p><button class="btn primary" data-action="newAdmin">＋ Назначить админа</button></div>' +
      '<div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Админ</th><th>Логин</th><th>Центр</th><th>Статус</th><th>Пользователей в центре</th><th></th></tr></thead><tbody>' +
      (admins.map(function (a) {
        return '<tr><td><div class="cell-user"><span class="avatar sm">' + esc(initials(a.name)) + '</span><b>' + esc(a.name) + '</b></div></td><td>' + esc(a.login) + '</td><td>' + esc(a.centerName) + '</td>' +
          '<td>' + (a.online ? '<span class="badge green">● онлайн</span>' : '<span class="muted small">офлайн</span>') + '</td><td>' + a.studentsCount + '</td>' +
          '<td><button class="btn xs danger" data-action="askDeleteAdmin" data-id="' + a.id + '" data-name="' + esc(a.name) + '">Удалить</button></td></tr>';
      }).join('') || '<tr><td colspan="6" class="empty">Админов нет</td></tr>') + '</tbody></table></div></div>';
  }
  const list = Store.getPeople({ centerId: ps.peopleCenter || undefined, role: ps.peopleRole });
  return tabsHtml + '<div class="page-tools"><p class="muted">Все пользователи системы (кроме супер-админа). Нажмите «Подробнее», чтобы увидеть курсы, расписание, новости и оплаты.</p>' +
    '<div class="tool-right"><select class="input sm" data-change="peopleCenter">' + centerOptions(ps.peopleCenter, true) + '</select>' +
    '<select class="input sm" data-change="peopleRole">' + roleOptions(ps.peopleRole) + '</select></div></div>' +
    '<div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Имя</th><th>Роль</th><th>Центр</th><th>Статус</th><th>Курсы</th><th>Достижения</th><th>Регистрация</th><th></th></tr></thead><tbody>' +
    (list.map(function (p) { return personRow(p, me); }).join('') || '<tr><td colspan="8" class="empty">Никого нет</td></tr>') + '</tbody></table></div></div>';
}

actions.peopleTabAdmin = function (t) { ps.peopleTabAdmin = t.dataset.tab; render(); };
actions.peopleTabSuper = function (t) { ps.peopleTabSuper = t.dataset.tab; render(); };
actions.userDetail = function (t) { openUserDetailModal(t.dataset.id); };
actions.newAdmin = function () { openAdminModal(); };
actions.askDeleteAdmin = function (t) {
  openConfirm('Удалить админа «' + t.dataset.name + '»? Он потеряет доступ к системе.', 'confirmDeleteAdmin', { id: t.dataset.id });
};
actions.confirmDeleteAdmin = function (t) {
  Store.deleteAdmin(t.dataset.id);
  closeModal(); toast('Админ удалён', 'success'); render();
};
actions.award = function (t) { openAwardModal(t.dataset.user || null); };
actions.bonus = function (t) { openBonusModal(t.dataset.trainer, t.dataset.name); };
actions.approveBonus = function (t) { Store.decideBonus({ id: t.dataset.id, approve: true }); toast('Премия одобрена', 'success'); render(); };
actions.rejectBonus = function (t) { Store.decideBonus({ id: t.dataset.id, approve: false }); toast('Запрос на премию отклонён'); render(); };
forms.bonusForm = function (f) {
  Store.proposeBonus({ trainerId: f.dataset.trainer, amount: fv(f, 'amount'), reason: fv(f, 'reason') });
  closeModal(); toast('Запрос на премию отправлен на одобрение супер-админу', 'success'); render();
};
forms.awardForm = function (f) {
  Store.awardAchievement({ userId: fv(f, 'userId'), title: fv(f, 'title'), desc: fv(f, 'desc') });
  closeModal(); toast('Достижение назначено', 'success'); render();
};
forms.adminForm = function (f) {
  const a = Store.createAdmin({ name: fv(f, 'name'), login: fv(f, 'login'), password: fv(f, 'password'), centerId: fv(f, 'centerId') });
  closeModal(); toast('Админ «' + a.name + '» назначен', 'success'); render();
};
changes.peopleCenter = function (el) { ps.peopleCenter = el.value; render(); };
changes.peopleRole = function (el) { ps.peopleRole = el.value; render(); };
