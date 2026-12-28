/**
 * Публикации на Главной и комментарии.
 */
import { ROLE_LABELS } from '../core/config.js';
import { db, save } from '../core/db.js';
import { centerById, userById } from '../core/lookup.js';
import { auth, requireCenter, requireRole } from '../core/rbac.js';
import { fail, nid, timeAgo } from '../core/utils.js';

/* ---------- публикации на Главной ---------- */
export function getPosts() {
  const u = auth();
  let list = db.posts.slice();
  if (u.role !== 'super_admin') list = list.filter(function (p) { return p.center_id === u.center_id; });
  list.sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
  return list.map(function (p) {
    const author = userById(p.user_id);
    return Object.assign({}, p, {
      authorName: author ? author.name : 'Удалённый пользователь',
      authorRoleLabel: author ? ROLE_LABELS[author.role] : '',
      centerName: centerById(p.center_id) ? centerById(p.center_id).name : '—',
      atLabel: timeAgo(p.at),
      comments: p.comments.map(function (c) {
        const ca = userById(c.user_id);
        return Object.assign({}, c, { authorName: ca ? ca.name : 'Удалённый пользователь', atLabel: timeAgo(c.at) });
      })
    });
  });
}

export function addPost(data) {
  const u = auth();
  let centerId;
  if (u.role === 'super_admin') {
    centerId = data.centerId;
    if (!centerById(centerId)) fail('Выберите учебный центр для публикации');
  } else centerId = u.center_id;
  const text = String(data.text || '').trim();
  const media = String(data.media || '').trim();
  if (!text && !media) fail('Добавьте текст или медиа');
  if (text.length > 2000) fail('Текст слишком длинный (до 2000 символов)');
  if (media && !/^(data:(image|video)\/|https?:\/\/|assets\/)/i.test(media)) fail('Некорректная ссылка на медиа');
  if (media.length > 2500000) fail('Файл слишком большой (до ~1.5 МБ)');
  let mediaType = null;
  if (media) {
    if (data.mediaType === 'video' || /^data:video\//i.test(media) || /\.(mp4|webm|mov)(\?|$)/i.test(media)) mediaType = 'video';
    else mediaType = 'image';
  }
  const post = {
    id: nid('p'), user_id: u.id, center_id: centerId, text: text, media: media, mediaType: mediaType,
    at: new Date().toISOString(), comments: []
  };
  db.posts.push(post); save();
  return post;
}

export function addComment(data) {
  const u = auth();
  const p = db.posts.find(function (x) { return x.id === data.postId; });
  if (!p) fail('Публикация не найдена');
  requireCenter(u, p.center_id);
  const text = String(data.text || '').trim();
  if (!text) fail('Напишите комментарий');
  if (text.length > 500) fail('Комментарий слишком длинный (до 500 символов)');
  p.comments.push({ id: nid('c'), user_id: u.id, text: text, at: new Date().toISOString() });
  save();
  return p;
}

export function updatePost(data) {
  const u = auth();
  requireRole(u, ['super_admin']);
  const p = db.posts.find(function (x) { return x.id === data.postId; });
  if (!p) fail('Публикация не найдена');
  const text = String(data.text || '').trim();
  if (!text) fail('Текст публикации не может быть пустым');
  p.text = text; p.editedBy = u.id; p.editedAt = new Date().toISOString();
  save();
  return p;
}

export function deleteComment(data) {
  const u = auth();
  requireRole(u, ['super_admin']);
  const p = db.posts.find(function (x) { return x.id === data.postId; });
  if (!p) fail('Публикация не найдена');
  p.comments = p.comments.filter(function (c) { return c.id !== data.commentId; });
  save();
  return p;
}
