/**
 * Главная.
 */
import { myCoursesLines, postsCard } from '../components.js';
import { centerNameOf, closeModal, dateShort, esc, firstName, fv, initials, openModal, toast, todayStr } from '../dom.js';
import { actions, changes, forms, ps, render, ui } from '../state.js';
import { H, Store } from '../store.js';

/* ---------- Главная ---------- */
export function homePage(me) {
  const d = Store.getDashboard();
  const isCard = me.role === 'student' || me.role === 'parent';
  let sub = 'Вот что происходит в вашем InGear сегодня.';
  if (me.role === 'trainer') sub = 'Ваши ближайшие занятия и ученики.';
  if (me.role === 'admin') sub = 'Сводка по центру: финансы, ученики и тренеры.';
  if (me.role === 'super_admin') sub = 'Сводка по всей системе: онлайн, финансы, центры.';
  const hero = '<div class="hero-card"><div class="hero-card-text">' +
    '<div class="hero-date">📅 ' + esc(dateShort(todayStr()) + ' ' + new Date().getFullYear()) + '</div>' +
    '<h2>С возвращением, ' + esc(firstName(me.name)) + '! 👋</h2><p>' + esc(sub) + '</p></div>' +
    '<img class="hero-mascot" src="assets/img/маскот-InGear.jpg" alt="Маскот InGear"></div>';
  if (isCard) return hero + userHome(me, d);
  if (me.role === 'trainer') return hero + trainerHome(me, d);
  return hero + staffHome(me, d);
}

export function userHome(me, d) {
  const upcoming = d.upcoming.length ? d.upcoming.map(function (l) {
    return '<div class="lesson-line ' + (l.kind === 'trial' ? 'trial' : '') + '"><div class="lesson-date"><b>' + esc(l.dayLabel) + '</b><span>' + l.dateNum + '</span></div>' +
      '<div class="lesson-line-main"><b>' + esc(l.emoji || '📚') + ' ' + esc(l.title) + '</b>' +
      '<div class="muted small">' + esc(l.time) + ' · ' + esc(l.trainerName) + (l.isToday ? ' · <b class="today-text">сегодня</b>' : '') + '</div></div>' +
      (l.kind === 'trial' ? '<span class="badge amber">Пробное</span>' : '') + '</div>';
  }).join('') : '<div class="empty">Ближайших занятий нет. Выберите курс в каталоге.</div>';
  const achHtml = d.achievementsCount
    ? '<div class="stars-line">' + '⭐'.repeat(Math.min(d.achievementsCount, 5)) + ' <b>' + d.achievementsCount + '</b> <span class="muted small">достижени' + (d.achievementsCount === 1 ? 'е' : 'й') + '</span></div>' +
      d.achievements.map(function (a) {
        return '<div class="ach-row"><span>🏅</span><div><b>' + esc(a.title) + '</b><span class="muted small">' + esc(a.userName) + ' · ' + esc(a.dateLabel) + '</span></div></div>';
      }).join('')
    : '<div class="empty">Пока нет достижений — всё впереди!</div>';
  const newsHtml = d.news.length ? d.news.map(function (n) {
    return '<div class="mini-news"><b>' + esc(n.title) + '</b><span class="muted small">' + esc(n.publishedAtLabel || '') + '</span><p>' + esc(String(n.body).slice(0, 110)) + (String(n.body).length > 110 ? '…' : '') + '</p></div>';
  }).join('') : '<div class="empty">Новостей пока нет.</div>';
  const chatsHtml = d.chats.length ? d.chats.map(function (c) {
    return '<a class="chat-row" href="#/chats" data-action="openChat" data-id="' + c.id + '"><span class="avatar sm">' + esc(initials(c.other.name)) + '</span>' +
      '<span class="chat-row-text"><b>' + esc(c.other.name) + '</b><span>' + esc(c.last ? c.last.text : 'Нет сообщений') + '</span></span></a>';
  }).join('') : '<div class="empty">Чатов пока нет.</div>';
  const profile = '<div class="profile-mini"><div><span class="muted small">Логин</span><b>' + esc(me.login) + '</b></div>' +
    '<div><span class="muted small">Роль</span><b>' + esc(H.ROLE_LABELS[me.role]) + '</b></div>' +
    '<div><span class="muted small">Центр</span><b>' + esc(centerNameOf(me.center_id)) + '</b></div>' +
    (me.age != null ? '<div><span class="muted small">Возраст</span><b>' + me.age + ' лет</b></div>' : '') +
    (d.children.length ? '<div><span class="muted small">Дети</span><b>' + esc(d.children.map(function (c) { return c.name; }).join(', ')) + '</b></div>' : '') +
    (me.role === 'student' && me.age != null && me.age < 15 ? '<div class="hint-box">Запись и оплата курсов — через родителя.</div>' : '') + '</div>';
  return '<div class="grid cols-3">' +
    '<div class="card"><div class="card-head"><h3>📅 Ближайшие занятия</h3><a class="link" href="#/schedule">Расписание →</a></div>' + upcoming + '</div>' +
    '<div class="card"><div class="card-head"><h3>📚 Мои курсы</h3><a class="link" href="#/courses">Каталог →</a></div>' + myCoursesLines(d.myCourses, me) + '</div>' +
    '<div class="card"><div class="card-head"><h3>⭐ Достижения</h3><a class="link" href="#/achievements">Все →</a></div>' + achHtml + '</div>' +
    '</div><div class="grid cols-3">' +
    '<div class="card"><div class="card-head"><h3>📰 Новости</h3><a class="link" href="#/news">Все →</a></div>' + newsHtml + '</div>' +
    '<div class="card"><div class="card-head"><h3>💬 Чаты</h3><a class="link" href="#/chats">Открыть →</a></div>' + chatsHtml + '</div>' +
    '<div class="card"><div class="card-head"><h3>👤 Профиль</h3></div>' + profile + '</div>' +
    '</div>' + postsCard(me);
}

export function trainerHome(me, d) {
  const t = todayStr();
  const upcoming = d.upcoming.length ? d.upcoming.map(function (l) {
    const canNow = l.date <= t;
    return '<div class="lesson-line ' + (l.isToday ? 'today' : '') + '"><div class="lesson-date"><b>' + esc(l.dayLabel) + '</b><span>' + l.dateNum + '</span></div>' +
      '<div class="lesson-line-main"><b>' + esc(l.emoji || '📚') + ' ' + esc(l.title) + '</b>' +
      '<div class="muted small">' + esc(dateShort(l.date)) + ' · ' + esc(l.time) + ' · учеников: ' + l.students + (l.marked ? ' · посещаемость отмечена' : '') + '</div></div>' +
      (canNow ? '<button class="btn xs primary" data-action="attendance" data-course="' + l.course_id + '" data-date="' + l.date + '">' + (l.marked ? 'Посещаемость' : 'Отметить') + '</button>' : '<span class="muted small">Запланировано</span>') + '</div>';
  }).join('') : '<div class="empty">Занятий на ближайшие две недели нет. Курсы назначает админ центра.</div>';
  const courses = d.courses.length ? d.courses.map(function (c) {
    return '<div class="course-line"><div class="course-line-main"><div class="course-line-title">' + esc(c.emoji) + ' ' + esc(c.title) + '</div>' +
      '<div class="course-line-meta"><span class="muted small">' + esc(c.daysLabel) + ' · ' + esc(c.time) + '</span> <span class="badge soft">' + c.students + ' учеников</span> <span class="badge ' + (c.left > 0 ? 'green' : 'red') + '">свободно ' + c.left + '</span></div></div></div>';
  }).join('') : '<div class="empty">Курсы пока не назначены.</div>';
  const ach = d.achievementsRecent.length ? d.achievementsRecent.map(function (a) {
    return '<div class="ach-row"><span>🏅</span><div><b>' + esc(a.title) + '</b><span class="muted small">' + esc(a.userName) + ' · ' + esc(a.dateLabel) + '</span></div></div>';
  }).join('') : '<div class="empty">Достижений в центре пока нет.</div>';
  return '<div class="grid cols-3">' +
    '<div class="card span-2"><div class="card-head"><h3>📅 Ближайшие занятия</h3><a class="link" href="#/schedule">Расписание →</a></div>' + upcoming + '</div>' +
    '<div class="card"><div class="card-head"><h3>🎓 Мои ученики</h3><a class="link" href="#/people">Список →</a></div>' +
    '<div class="big-number">' + d.studentsCount + '</div><div class="muted small">учеников на ваших курсах</div>' +
    '<button class="btn sm ghost mt" data-action="award">🏅 Назначить достижение</button></div>' +
    '<div class="card"><div class="card-head"><h3>📚 Мои курсы</h3></div>' + courses + '</div>' +
    '<div class="card span-2"><div class="card-head"><h3>🏆 Последние достижения</h3><a class="link" href="#/achievements">Все →</a></div>' + ach + '</div>' +
    '</div>';
}

/* ---------- Главная: админ и супер-админ ---------- */
export function barsHtml(items, max) {
  if (!items.length) return '<div class="empty">Оплат за этот месяц нет.</div>';
  return items.map(function (it) {
    const label = it.title || it.name || '—';
    const pct = Math.max(4, Math.round((it.sum / max) * 100));
    return '<div class="bar-row"><div class="bar-head"><span>' + esc(label) + (it.centerName && it.title ? ' <span class="muted small">· ' + esc(it.centerName) + '</span>' : '') + '</span><b>' + H.fmtSum(it.sum) + '</b></div>' +
      '<div class="bar"><div class="bar-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="muted small">' + it.count + ' оплат' + (it.students != null ? ' · учеников: ' + it.students : '') + '</div></div>';
  }).join('');
}
export function financeBlockHtml(fin, me, compact) {
  const max = Math.max.apply(null, fin.byCourse.map(function (c) { return c.sum; }).concat([1]));
  const monthSel = '<select class="input sm" data-change="financeMonth">' + fin.months.map(function (m) {
    return '<option value="' + m + '"' + (m === fin.month ? ' selected' : '') + '>' + esc(H.monthLabel(m)) + '</option>';
  }).join('') + '</select>';
  return '<div class="card"><div class="card-head"><h3>💰 Финансы</h3>' + monthSel + '</div>' +
    '<div class="stats-row">' +
    '<div class="stat"><span class="stat-ico">💳</span><div><b>' + H.fmtSum(fin.total) + '</b><span>оплат за ' + esc(fin.monthLabel.toLowerCase()) + '</span></div></div>' +
    '<div class="stat"><span class="stat-ico">🧾</span><div><b>' + fin.count + '</b><span>оплат</span></div></div>' +
    '<div class="stat"><span class="stat-ico">📊</span><div><b>' + H.fmtSum(fin.avg) + '</b><span>средний чек</span></div></div>' +
    '<div class="stat"><span class="stat-ico">🎓</span><div><b>' + fin.students + '</b><span>учеников оплатили</span></div></div>' +
    '</div>' +
    '<div class="bars">' + barsHtml(fin.byCourse.slice(0, compact ? 4 : 20), max) + '</div>' +
    (me.role === 'super_admin' && fin.byCenter ? '<div class="bars">' + barsHtml(fin.byCenter, Math.max.apply(null, fin.byCenter.map(function (c) { return c.sum; }).concat([1]))) + '</div>' : '') +
    '<div class="card-foot"><a class="link" href="#/finance">Аналитика оплат →</a></div></div>';
}
export function listCard(title, icon, items, render, link) {
  const body = items.length ? items.map(render).join('') : '<div class="empty">Нет данных.</div>';
  return '<div class="card"><div class="card-head"><h3>' + icon + ' ' + esc(title) + '</h3>' + (link ? '<a class="link" href="' + link + '">Все →</a>' : '') + '</div>' + body + '</div>';
}
export function personLine(title, sub, right) {
  return '<div class="list-row"><div class="list-row-main"><b>' + esc(title) + '</b>' + (sub ? '<span class="muted small">' + esc(sub) + '</span>' : '') + '</div>' + (right || '') + '</div>';
}
export function bonusesBlockHtml(bonuses, me) {
  const items = bonuses.slice(0, 5).map(function (b) {
    const cls = b.status === 'approved' ? 'green' : b.status === 'rejected' ? 'red' : 'amber';
    return '<div class="list-row"><div class="list-row-main"><b>' + esc(b.trainerName) + '</b> <span class="badge ' + cls + '">' + esc(b.statusLabel) + '</span>' +
      '<span class="muted small">' + esc(b.reason) + ' · ' + esc(b.amountLabel) + (me.role === 'super_admin' ? ' · ' + esc(b.centerName) : '') + '</span></div>' +
      (me.role === 'super_admin' && b.status === 'pending'
        ? '<div class="row-actions"><button class="btn xs primary" data-action="approveBonus" data-id="' + b.id + '">Одобрить</button><button class="btn xs ghost" data-action="rejectBonus" data-id="' + b.id + '">Отклонить</button></div>'
        : '') + '</div>';
  }).join('');
  const pending = bonuses.filter(function (b) { return b.status === 'pending'; }).length;
  return '<div class="card"><div class="card-head"><h3>💼 Запросы на премии</h3>' + (pending ? '<span class="badge amber">' + pending + ' ждёт решения</span>' : '') + '</div>' +
    (items || '<div class="empty">Запросов пока нет.</div>') +
    (me.role === 'admin' ? '<div class="muted small mt">Запрос на премию одобряет супер-админ.</div>' : '') + '</div>';
}
export function onlineBlockHtml(o, d) {
  function chip(label, x, icon) {
    return '<div class="stat"><span class="stat-ico">' + icon + '</span><div><b>' + x.online + ' / ' + x.total + '</b><span>' + label + ' онлайн</span></div></div>';
  }
  return '<div class="card"><div class="card-head"><h3>🟢 Онлайн сейчас</h3><span class="badge green">' + o.totalOnline + ' онлайн</span></div>' +
    '<div class="stats-row">' + chip('Ученики и родители', o.users, '🎓') + chip('Тренеры', o.trainers, '🧑‍🏫') + chip('Админы', o.admins, '🛡️') + '</div>' +
    '<div class="quick-links">' +
    '<a class="quick" href="#/news"><b>' + d.pendingNews + '</b><span>новостей на модерации</span></a>' +
    '<a class="quick" href="#/news"><b>' + d.approvedNews + '</b><span>ждут публикации</span></a>' +
    '<a class="quick" href="#/people"><b>' + d.adminsCount + '</b><span>админов системы</span></a>' +
    '</div></div>';
}
export function topTrainersCard(list) {
  const rows = list.length ? list.map(function (t, i) {
    return '<div class="list-row"><div class="rank">' + (i + 1) + '</div><div class="list-row-main"><b>' + esc(t.name) + '</b>' +
      '<span class="muted small">' + t.students + ' учеников · ' + t.courses + ' курсов · ' + t.awarded + ' достижений выдано' + (t.centerName ? ' · ' + t.centerName : '') + '</span></div>' +
      '<button class="btn xs ghost" data-action="bonus" data-trainer="' + t.id + '" data-name="' + esc(t.name) + '">💰 Премия</button></div>';
  }).join('') : '<div class="empty">Курсы тренерам ещё не назначены.</div>';
  return '<div class="card"><div class="card-head"><h3>🧑‍🏫 Топ тренеров</h3></div>' + rows + '</div>';
}
export function newsQueueCard(list) {
  const rows = list.length ? list.map(function (n) {
    const cls = n.status === 'needs_revision' ? 'red' : n.status === 'approved' ? 'soft' : 'amber';
    let act = '';
    if (n.status === 'needs_revision') act = '<button class="btn xs primary" data-action="editNews" data-id="' + n.id + '">Исправить</button>';
    else if (n.status === 'approved') act = '<button class="btn xs primary" data-action="publishNews" data-id="' + n.id + '">Опубликовать</button>';
    return personLine(n.title, n.status === 'needs_revision' ? '💬 ' + n.reviewComment : n.status === 'pending_review' ? 'Ждёт одобрения супер-админа' : 'Одобрено · ' + (n.publishAtLabel || 'можно публиковать'),
      '<div class="row-actions"><span class="badge ' + cls + '">' + esc(n.statusLabel) + '</span>' + act + '</div>');
  }).join('') : '<div class="empty">Новостей, требующих действий, нет.</div>';
  return '<div class="card"><div class="card-head"><h3>📰 Новости центра</h3><a class="link" href="#/news">Открыть →</a></div>' + rows + '</div>';
}
export function staffHome(me, d) {
  const isSuper = me.role === 'super_admin';
  let fin;
  try { fin = Store.getFinance({ month: ps.financeMonth || '' }); } catch (e) { fin = d.finance; }
  const topAch = listCard('Топ по достижениям', '🏅', d.topAchievements, function (x) {
    return '<div class="list-row"><div class="list-row-main"><b>' + esc(x.name) + '</b><span class="muted small">' + esc(x.centerName) + '</span></div><span class="badge amber">🏅 ' + x.count + '</span></div>';
  });
  const topStud = listCard('Топ учеников', '🎓', d.topStudents, function (x) {
    return '<div class="list-row"><div class="list-row-main"><b>' + esc(x.name) + '</b><span class="muted small">' + x.courses + ' курсов · ' + H.fmtSum(x.paid) + ' оплачено · ' + esc(x.centerName) + '</span></div><span class="badge soft">⭐ ' + x.achievements + '</span></div>';
  });
  const newCard = listCard('Новые ученики', '🆕', d.newStudents, function (x) {
    return personLine(x.name, x.roleLabel + ' · ' + x.centerName + ' · ' + x.createdAtLabel, '<span class="badge green">новый</span>');
  }, '#/people');
  const leftCard = listCard('Ушедшие ученики', '👋', d.leftStudents, function (x) {
    return personLine(x.name, x.centerName + ' · ушёл(ла) ' + x.leftAtLabel, '');
  }, '#/people');
  let html = '<div class="grid cols-2">' + financeBlockHtml(fin, me, true) + (isSuper ? onlineBlockHtml(d.online, d) : bonusesBlockHtml(d.bonuses, me)) + '</div>';
  html += '<div class="grid cols-3">' + newCard + leftCard + topAch + '</div>';
  html += '<div class="grid cols-3">' + topStud + topTrainersCard(d.topTrainers) + '</div>';
  if (isSuper) {
    const centers = listCard('Топ центров (оплаты за месяц)', '🏢', d.topCenters, function (c) {
      return '<div class="list-row"><div class="list-row-main"><b>' + esc(c.name) + '</b><span class="muted small">' + c.students + ' учеников · ' + c.online + ' онлайн · ' + c.payments + ' оплат</span></div><b>' + H.fmtSum(c.sum) + '</b></div>';
    });
    html += '<div class="grid cols-2">' + centers + bonusesBlockHtml(d.bonuses, me) + '</div>';
  } else {
    html += newsQueueCard(d.newsQueue || []);
  }
  return html;
}

actions.clearMedia = function () { ui.pendingMedia = null; const el = document.querySelector('.file-name'); if (el) el.innerHTML = ''; };
actions.delComment = function (t) {
  Store.deleteComment({ postId: t.dataset.post, commentId: t.dataset.comment });
  toast('Комментарий удалён'); render();
};
actions.editPost = function (t) {
  const p = Store.getPosts().find(function (x) { return x.id === t.dataset.id; });
  if (!p) throw new Error('Публикация не найдена');
  const body = '<form data-form="editPostForm" data-id="' + p.id + '">' +
    '<div class="field"><label>Текст публикации</label><textarea class="input" name="text" rows="4" maxlength="2000" required>' + esc(p.text) + '</textarea></div>' +
    '<div class="modal-actions"><button class="btn primary" type="submit">Сохранить</button><button class="btn ghost" type="button" data-action="closeModal">Отмена</button></div></form>';
  openModal('Редактирование публикации', body);
};

forms.postForm = function (f) {
  const centerSel = f.querySelector('[name="centerId"]');
  let media = ''; let mediaType = null;
  if (ui.pendingMedia) { media = ui.pendingMedia.data; mediaType = ui.pendingMedia.type; }
  Store.addPost({ text: fv(f, 'text'), media: media, mediaType: mediaType, centerId: centerSel ? centerSel.value : undefined });
  ui.pendingMedia = null;
  toast('Публикация добавлена', 'success'); render();
};
forms.commentForm = function (f) {
  Store.addComment({ postId: f.dataset.post, text: fv(f, 'text') });
};
forms.editPostForm = function (f) {
  Store.updatePost({ postId: f.dataset.id, text: fv(f, 'text') });
  closeModal(); toast('Публикация обновлена', 'success'); render();
};
changes.postFile = function (el) {
  const file = el.files && el.files[0];
  if (!file) return;
  if (file.size > 800 * 1024) { toast('Файл слишком большой (до 800 КБ для демо)', 'error'); el.value = ''; return; }
  const reader = new FileReader();
  reader.onload = function () {
    ui.pendingMedia = { name: file.name, data: reader.result, type: file.type.indexOf('video') === 0 ? 'video' : 'image' };
    const nameEl = document.querySelector('.file-name');
    if (nameEl) nameEl.innerHTML = esc(file.name) + ' <button type="button" class="btn xs ghost" data-action="clearMedia">✕</button>';
  };
  reader.readAsDataURL(file);
};
