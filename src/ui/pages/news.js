/**
 * Новости и пайплайн модерации.
 */
import { centerNameOf, closeModal, esc, fv, toast } from '../dom.js';
import { newsById, openApproveModal, openNewsModal, openRevisionModal } from '../modals.js';
import { modalRoot } from '../roots.js';
import { actions, changes, forms, render } from '../state.js';
import { H, Store } from '../store.js';

/* ---------- Новости ---------- */
export function newsPublicCard(n) {
  return '<article class="news-card"><div class="news-top"><span class="badge soft">📰 ' + esc(n.centerName) + '</span><span class="muted small">' + esc(n.publishedAtLabel || '') + '</span></div>' +
    '<h3>' + esc(n.title) + '</h3><p>' + esc(n.body) + '</p>' +
    '<div class="muted small">Автор: ' + esc(n.authorName) + (n.publishedByName ? ' · Опубликовал(а): ' + esc(n.publishedByName) : '') + '</div></article>';
}
export function adminNewsRow(n, me) {
  const cls = { draft: 'gray', pending_review: 'amber', needs_revision: 'red', approved: 'soft', published: 'green' }[n.status];
  let act = '';
  if (n.status === 'draft') act = '<button class="btn xs ghost" data-action="editNews" data-id="' + n.id + '">✎ Редактировать</button><button class="btn xs primary" data-action="submitNews" data-id="' + n.id + '">На одобрение</button>';
  else if (n.status === 'needs_revision' && (n.admin_id === me.id || !n.admin_id)) act = '<button class="btn xs primary" data-action="editNews" data-id="' + n.id + '">Исправить</button>';
  let sub = 'Обновлено ' + esc(H.fmtDateTime(n.updatedAt || n.createdAt));
  if (n.status === 'published') sub = 'Опубликовано ' + esc(n.publishedAtLabel) + (n.publishedByName ? ' · ' + esc(n.publishedByName) : '');
  else if (n.status === 'pending_review') sub = 'Отправлено на одобрение ' + esc(n.createdAtLabel);
  else if (n.status === 'approved') sub = 'Одобрено · ' + (n.publisherName ? 'публикует ' + esc(n.publisherName) + ' · ' : '') + (n.publishAtLabel || 'можно публиковать');
  return '<div class="news-row"><div class="news-row-main"><b>' + esc(n.title || '(без названия)') + '</b> <span class="badge ' + cls + '">' + esc(n.statusLabel) + '</span>' +
    '<div class="muted small">' + sub + '</div>' +
    (n.status === 'needs_revision' && n.reviewComment ? '<div class="quote small">💬 ' + esc(n.reviewComment) + (n.reviewerName ? ' <i>— ' + esc(n.reviewerName) + '</i>' : '') + '</div>' : '') +
    (n.status !== 'published' && n.status !== 'needs_revision' && n.instruction ? '<div class="quote small">📝 ' + esc(n.instruction) + '</div>' : '') +
    '</div><div class="row-actions">' + act + '</div></div>';
}
export function adminNews(me) {
  const list = Store.getNews();
  const need = list.filter(function (n) { return (n.status === 'needs_revision' && n.admin_id === me.id) || (n.status === 'approved' && n.publisher_id === me.id); });
  const needHtml = need.map(function (n) {
    if (n.status === 'needs_revision') {
      return '<div class="news-admin-card needs"><div><h3>' + esc(n.title) + '</h3><span class="badge red">На доработку</span>' +
        '<p class="quote">💬 ' + esc(n.reviewComment) + ' <span class="muted small">— ' + esc(n.reviewerName || 'супер-админ') + '</span></p></div>' +
        '<button class="btn primary" data-action="editNews" data-id="' + n.id + '">Исправить</button></div>';
    }
    const due = !n.publishAt || new Date(n.publishAt).getTime() <= Date.now();
    return '<div class="news-admin-card ok"><div><h3>' + esc(n.title) + '</h3><span class="badge green">Одобрено</span>' +
      (n.instruction ? '<p class="quote">📝 ' + esc(n.instruction) + '</p>' : '') +
      (n.publishAt ? '<p class="muted small">' + (due ? 'Можно публиковать' : 'Запланировано на ' + esc(n.publishAtLabel)) + '</p>' : '') + '</div>' +
      '<button class="btn primary" data-action="publishNews" data-id="' + n.id + '"' + (due ? '' : ' disabled') + '>' + (due ? 'Опубликовать' : 'Ожидает даты') + '</button></div>';
  }).join('');
  return '<div class="page-tools"><p class="muted">Новости центра «' + esc(centerNameOf(me.center_id)) + '». Перед публикацией новость проверяет супер-админ.</p><button class="btn primary" data-action="newNews">＋ Новость</button></div>' +
    (need.length ? '<div class="card"><div class="card-head"><h3>⚡ Требуют действий</h3><span class="badge red">' + need.length + '</span></div>' + needHtml + '</div>' : '') +
    '<div class="card"><div class="card-head"><h3>📰 Все новости центра</h3><span class="muted small">' + list.length + '</span></div><div class="news-rows">' +
    (list.map(function (n) { return adminNewsRow(n, me); }).join('') || '<div class="empty">Новостей пока нет.</div>') + '</div></div>';
}
export function superNewsRow(n, me) {
  const cls = { draft: 'gray', pending_review: 'amber', needs_revision: 'red', approved: 'soft', published: 'green' }[n.status];
  let sub = esc(n.centerName) + ' · автор: ' + esc(n.authorName);
  if (n.status === 'published') sub += ' · опубликовано ' + esc(n.publishedAtLabel) + (n.publishedByName ? ' (' + esc(n.publishedByName) + ')' : '');
  else if (n.status === 'pending_review') sub += ' · ' + esc(n.createdAtLabel);
  else sub += ' · обновлено ' + esc(H.fmtDateTime(n.updatedAt || n.createdAt));
  return '<div class="news-row"><div class="news-row-main"><b>' + esc(n.title || '(без названия)') + '</b> <span class="badge ' + cls + '">' + esc(n.statusLabel) + '</span>' +
    '<div class="muted small">' + sub + '</div>' +
    (n.reviewComment ? '<div class="quote small">💬 ' + esc(n.reviewComment) + '</div>' : '') +
    (n.instruction ? '<div class="quote small">📝 ' + esc(n.instruction) + '</div>' : '') + '</div>' +
    '<div class="row-actions">' + (n.status === 'published' ? '<button class="btn xs ghost" data-action="editNews" data-id="' + n.id + '">✎ Изменить</button>' : '') + '</div></div>';
}
export function superNews(me) {
  const list = Store.getNews();
  const pending = list.filter(function (n) { return n.status === 'pending_review'; });
  const approved = list.filter(function (n) { return n.status === 'approved'; });
  const published = list.filter(function (n) { return n.status === 'published'; });
  const other = list.filter(function (n) { return n.status === 'draft' || n.status === 'needs_revision'; });
  const pendingHtml = pending.map(function (n) {
    return '<div class="news-admin-card"><div><h3>' + esc(n.title) + '</h3><div class="muted small">' + esc(n.authorName) + ' · ' + esc(n.centerName) + ' · ' + esc(n.createdAtLabel) + '</div>' +
      '<p>' + esc(n.body) + '</p></div><div class="row-actions col">' +
      '<button class="btn primary" data-action="approveNews" data-id="' + n.id + '">✓ Одобрить</button>' +
      '<button class="btn ghost" data-action="reviseNews" data-id="' + n.id + '">✏ На доработку</button></div></div>';
  }).join('');
  const approvedHtml = approved.map(function (n) {
    const mine = n.publisher_id === me.id;
    const due = !n.publishAt || new Date(n.publishAt).getTime() <= Date.now();
    return '<div class="news-admin-card ok"><div><h3>' + esc(n.title) + '</h3><span class="badge soft">Ожидает публикации</span> <span class="muted small">' + esc(n.centerName) + '</span>' +
      '<p class="muted small">Публикует: ' + esc(n.publisherName || '—') + ' · ' + (n.publishAtLabel ? 'запланировано на ' + esc(n.publishAtLabel) : 'как можно скорее') + '</p>' +
      (n.instruction ? '<p class="quote">📝 ' + esc(n.instruction) + '</p>' : '') + '</div>' +
      (mine ? '<button class="btn primary" data-action="publishNews" data-id="' + n.id + '"' + (due ? '' : ' disabled') + '>' + (due ? 'Опубликовать' : 'Ожидает даты') + '</button>' : '<span class="muted small">Поручено админу</span>') + '</div>';
  }).join('');
  function section(title, html, count, empty) {
    return '<div class="card"><div class="card-head"><h3>' + title + '</h3><span class="muted small">' + count + '</span></div>' +
      (html || '<div class="empty">' + empty + '</div>') + '</div>';
  }
  return '<div class="page-tools"><p class="muted">Модерация новостей: draft → на одобрении → доработка / одобрено → опубликовано. Публикацию можно поручить админу центра.</p><button class="btn primary" data-action="newNews">＋ Новость</button></div>' +
    section('🕒 Очередь на модерацию', pendingHtml, pending.length, 'Нет новостей на модерации.') +
    section('✅ Одобрено, ждёт публикации', approvedHtml, approved.length, 'Нет новостей, ожидающих публикации.') +
    section('📰 Опубликованные', published.map(function (n) { return superNewsRow(n, me); }).join(''), published.length, 'Опубликованных новостей нет.') +
    section('📝 Черновики и доработка', other.map(function (n) { return superNewsRow(n, me); }).join(''), other.length, 'Черновиков нет.');
}
export function newsPage(me) {
  if (me.role === 'student' || me.role === 'parent' || me.role === 'trainer') {
    const list = Store.getNews();
    return '<div class="page-tools"><p class="muted">Новости центра «' + esc(centerNameOf(me.center_id)) + '». Новости публикуют админ и супер-админ.</p></div>' +
      '<div class="news-list">' + (list.map(newsPublicCard).join('') || '<div class="empty card">Новостей пока нет.</div>') + '</div>';
  }
  return me.role === 'admin' ? adminNews(me) : superNews(me);
}

actions.newNews = function () { openNewsModal(null, Store.session()); };
actions.editNews = function (t) { const n = newsById(t.dataset.id); if (!n) throw new Error('Новость не найдена'); openNewsModal(n, Store.session()); };
actions.newsDraft = function () {
  const f = modalRoot.querySelector('form[data-form="newsForm"]');
  if (!f) return;
  const centerSel = f.querySelector('[name="centerId"]');
  Store.saveNews({ id: f.dataset.id || undefined, title: fv(f, 'title'), body: fv(f, 'body'), submit: false, center_id: centerSel ? centerSel.value : undefined });
  closeModal(); toast('Черновик сохранён', 'success'); render();
};
actions.submitNews = function (t) {
  const n = newsById(t.dataset.id); if (!n) throw new Error('Новость не найдена');
  Store.saveNews({ id: n.id, title: n.title, body: n.body, submit: true });
  toast('Новость отправлена на одобрение супер-админу', 'success'); render();
};
actions.approveNews = function (t) { const n = newsById(t.dataset.id); if (!n) throw new Error('Новость не найдена'); openApproveModal(n); };
actions.reviseNews = function (t) { const n = newsById(t.dataset.id); if (!n) throw new Error('Новость не найдена'); openRevisionModal(n); };
actions.publishNews = function (t) {
  Store.publishNews(t.dataset.id);
  toast('Новость опубликована', 'success'); render();
};
forms.newsForm = function (f) {
  const me = Store.session();
  const status = f.dataset.status;
  const centerSel = f.querySelector('[name="centerId"]');
  let submit = true;
  if (me.role === 'super_admin' && status === 'published') submit = false;
  Store.saveNews({ id: f.dataset.id || undefined, title: fv(f, 'title'), body: fv(f, 'body'), submit: submit, center_id: centerSel ? centerSel.value : undefined });
  closeModal();
  if (submit && me.role === 'super_admin') toast('Новость опубликована', 'success');
  else if (submit) toast('Новость отправлена на одобрение супер-админу', 'success');
  else toast('Сохранено', 'success');
};
forms.reviewForm = function (f) {
  const id = f.dataset.id;
  const mode = fv(f, 'mode');
  const data = { id: id, approve: true };
  if (mode === 'schedule') {
    const pub = fv(f, 'publishAt');
    if (!pub) throw new Error('Укажите дату и время публикации');
    data.publishAt = pub;
  } else if (mode === 'admin') {
    const adminId = fv(f, 'adminId');
    if (!adminId) throw new Error('Выберите админа для публикации');
    data.publisherId = adminId;
    data.instruction = fv(f, 'instruction');
  }
  Store.reviewNews(data);
  closeModal();
  toast(mode === 'now' ? 'Новость одобрена и опубликована' : mode === 'schedule' ? 'Новость одобрена, публикация по расписанию' : 'Новость одобрена, публикация поручена админу', 'success');
};
forms.revisionForm = function (f) {
  Store.reviewNews({ id: f.dataset.id, approve: false, comment: fv(f, 'comment'), adminId: fv(f, 'adminId') });
  closeModal(); toast('Новость возвращена на доработку админу', 'success'); render();
};
changes.reviewMode = function (el) {
  const f = el.closest('form'); if (!f) return;
  const mode = el.value;
  f.querySelectorAll('.review-block').forEach(function (b) { b.hidden = b.dataset.mode !== mode; });
};
