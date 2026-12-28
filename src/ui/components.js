/**
 * Общие блоки: карточка курса, публикации, статусы.
 */
import { centerOptions, dateShort, esc, initials } from './dom.js';
import { ps, ui } from './state.js';
import { Store } from './store.js';

/* ---------- общие блоки ---------- */
export function statusBadge(v) {
  if (v.status === 'trial') return '<span class="badge amber">Пробное: ' + esc(dateShort(v.trialDate)) + '</span>';
  if (v.status === 'pending_payment') return '<span class="badge gray">Ожидает оплаты</span>';
  if (v.paidCurrent) return '<span class="badge green">Оплачен</span>';
  return '<span class="badge red">Нужна оплата</span>';
}
export function payBtnHtml(v) {
  if (v.canPay) {
    return '<button class="btn sm primary" data-action="payExisting" data-enrollment="' + v.enrollment_id + '" data-course="' + v.course_id + '">Оплатить</button>';
  }
  return '<span class="hint-inline">' + esc(v.payHint) + '</span>';
}
export function myCoursesLines(list, me) {
  if (!list.length) return '<div class="empty">Вы ещё не записаны на курсы. <a class="link" href="#/courses">Выбрать курс →</a></div>';
  return list.map(function (v) {
    const needPay = v.status === 'pending_payment' || (v.status === 'active' && !v.paidCurrent);
    const who = (me.role === 'parent' && v.student_id !== me.id) ? '<div class="muted small">Ученик: ' + esc(v.studentName) + '</div>' : '';
    return '<div class="course-line"><div class="course-line-main"><div class="course-line-title">' + esc(v.emoji) + ' ' + esc(v.title) + '</div>' + who +
      '<div class="course-line-meta">' + statusBadge(v) + ' <span class="muted small">' + esc(v.trainerName) + '</span></div></div>' +
      (needPay ? '<div class="course-line-act">' + payBtnHtml(v) + '</div>' : '') + '</div>';
  }).join('');
}
export function postHtml(p, me) {
  const media = p.media ? (p.mediaType === 'video'
    ? '<video class="post-media" src="' + esc(p.media) + '" controls></video>'
    : '<img class="post-media" src="' + esc(p.media) + '" alt="Медиа публикации">') : '';
  const comments = p.comments.map(function (c) {
    return '<div class="comment"><span class="avatar xs">' + esc(initials(c.authorName)) + '</span><div class="comment-body"><b>' + esc(c.authorName) + '</b> <span class="muted small">' + esc(c.atLabel) + '</span>' +
      (me.role === 'super_admin' ? ' <button type="button" class="link danger" data-action="delComment" data-post="' + p.id + '" data-comment="' + c.id + '">удалить</button>' : '') +
      '<p>' + esc(c.text) + '</p></div></div>';
  }).join('');
  return '<article class="post">' +
    '<div class="post-head"><span class="avatar">' + esc(initials(p.authorName)) + '</span>' +
    '<div class="post-author"><b>' + esc(p.authorName) + '</b> <span class="badge soft">' + esc(p.authorRoleLabel) + '</span>' +
    (me.role === 'super_admin' ? ' <span class="muted small">· ' + esc(p.centerName) + '</span>' : '') +
    '<div class="muted small">' + esc(p.atLabel) + '</div></div>' +
    (me.role === 'super_admin' ? '<button type="button" class="btn xs ghost" data-action="editPost" data-id="' + p.id + '">✎ Изменить</button>' : '') +
    '</div>' +
    (p.text ? '<p class="post-text">' + esc(p.text) + '</p>' : '') + media +
    '<div class="post-comments">' + comments +
    '<form class="comment-form" data-form="commentForm" data-post="' + p.id + '">' +
    '<input class="input sm" name="text" placeholder="Комментарий..." maxlength="500" required>' +
    '<button class="btn sm primary" type="submit">→</button></form></div></article>';
}
export function postsCard(me) {
  const posts = Store.getPosts();
  const centerSel = me.role === 'super_admin'
    ? '<select class="input sm" name="centerId">' + centerOptions(ps.postCenter || 'c1') + '</select>' : '';
  const composer = '<form class="composer" data-form="postForm">' +
    '<div class="composer-row"><span class="avatar">' + esc(initials(me.name)) + '</span>' +
    '<textarea class="input" name="text" rows="2" maxlength="2000" placeholder="Поделитесь фото, видео или новостью с центром..."></textarea></div>' +
    '<div class="composer-foot">' +
    '<label class="file-btn">📎 Фото / видео<input type="file" accept="image/*,video/*" data-change="postFile" hidden></label>' +
    '<span class="file-name">' + (ui.pendingMedia ? esc(ui.pendingMedia.name) + ' <button type="button" class="btn xs ghost" data-action="clearMedia">✕</button>' : '') + '</span>' +
    '<span class="composer-spacer"></span>' + centerSel +
    '<button class="btn primary" type="submit">Опубликовать</button></div></form>';
  const feed = posts.length ? posts.map(function (p) { return postHtml(p, me); }).join('') : '<div class="empty">Публикаций пока нет. Будьте первым!</div>';
  return '<div class="card"><div class="card-head"><h3>📸 Публикации</h3><span class="muted small">Фото, видео и комментарии ' + (me.role === 'super_admin' ? 'всех центров' : 'вашего центра') + '</span></div>' + composer + '<div class="feed">' + feed + '</div></div>';
}
