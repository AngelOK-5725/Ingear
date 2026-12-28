/**
 * Новости и пайплайн модерации.
 */
import { NEWS_STATUS } from '../core/config.js';
import { db, save } from '../core/db.js';
import { centerById, userById } from '../core/lookup.js';
import { auth, requireCenter, requireRole } from '../core/rbac.js';
import { fail, fmtDateTime, nid } from '../core/utils.js';

/* ---------- новости ---------- */
export function annotateNews(n) {
  const author = userById(n.author_id);
  return Object.assign({}, n, {
    statusLabel: NEWS_STATUS[n.status],
    authorName: author ? author.name : '—',
    authorRole: author ? author.role : null,
    centerName: centerById(n.center_id) ? centerById(n.center_id).name : '—',
    publisherName: n.publisher_id && userById(n.publisher_id) ? userById(n.publisher_id).name : null,
    adminName: n.admin_id && userById(n.admin_id) ? userById(n.admin_id).name : null,
    reviewerName: n.reviewer_id && userById(n.reviewer_id) ? userById(n.reviewer_id).name : null,
    publishedByName: n.publishedBy && userById(n.publishedBy) ? userById(n.publishedBy).name : null,
    createdAtLabel: fmtDateTime(n.createdAt),
    publishedAtLabel: n.publishedAt ? fmtDateTime(n.publishedAt) : null,
    publishAtLabel: n.publishAt ? fmtDateTime(n.publishAt) : null
  });
}

export function getNews(opts) {
  opts = opts || {};
  const u = auth();
  let list = db.news.slice();
  if (u.role !== 'super_admin') list = list.filter(function (n) { return n.center_id === u.center_id; });
  else if (opts.centerId) list = list.filter(function (n) { return n.center_id === opts.centerId; });
  if (['admin', 'super_admin'].indexOf(u.role) === -1) list = list.filter(function (n) { return n.status === 'published'; });
  list.sort(function (a, b) {
    const da = a.publishedAt || a.updatedAt || a.createdAt;
    const dbb = b.publishedAt || b.updatedAt || b.createdAt;
    return new Date(dbb) - new Date(da);
  });
  return list.map(annotateNews);
}

export function saveNews(data) {
  const u = auth();
  requireRole(u, ['admin', 'super_admin']);
  const title = String(data.title || '').trim();
  const body = String(data.body || '').trim();
  const submit = !!data.submit;
  let n;
  if (data.id) {
    n = db.news.find(function (x) { return x.id === data.id; });
    if (!n) fail('Новость не найдена');
    requireCenter(u, n.center_id);
    if (u.role === 'admin' && ['draft', 'needs_revision'].indexOf(n.status) === -1) {
      fail('Эту новость сейчас нельзя редактировать: она уже на модерации или опубликована');
    }
  } else {
    const centerId = u.role === 'admin' ? u.center_id : data.center_id;
    if (!centerById(centerId)) fail('Выберите учебный центр');
    n = {
      id: nid('n'), center_id: centerId, status: 'draft', author_id: u.id, reviewer_id: null,
      reviewComment: '', admin_id: null, publisher_id: null, publishAt: null, instruction: '',
      publishedBy: null, publishedAt: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    };
    db.news.push(n);
  }
  if (submit) {
    if (title.length < 3) fail('Укажите заголовок новости');
    if (body.length < 10) fail('Текст новости слишком короткий (минимум 10 символов)');
  }
  n.title = title; n.body = body; n.updatedAt = new Date().toISOString();
  if (submit) {
    if (u.role === 'super_admin') {
      n.status = 'published'; n.reviewer_id = u.id; n.reviewComment = '';
      n.publisher_id = null; n.publishAt = null; n.instruction = '';
      n.publishedBy = u.id; n.publishedAt = n.updatedAt;
    } else {
      if (!title || !body) fail('Заполните заголовок и текст новости');
      n.status = 'pending_review'; n.reviewComment = ''; n.admin_id = null;
      n.publisher_id = null; n.publishAt = null; n.instruction = '';
    }
  }
  save();
  return n;
}

export function reviewNews(data) {
  const u = auth();
  requireRole(u, ['super_admin']);
  const n = db.news.find(function (x) { return x.id === data.id; });
  if (!n) fail('Новость не найдена');
  if (n.status !== 'pending_review') fail('Новость не находится на модерации');
  if (data.approve) {
    let publishAt = null;
    if (data.publishAt) {
      const t = new Date(data.publishAt);
      if (isNaN(t.getTime())) fail('Некорректная дата и время публикации');
      publishAt = t.toISOString();
    }
    let publisherId = data.publisherId || null;
    if (publisherId) {
      const pub = userById(publisherId);
      if (!pub || ['admin', 'super_admin'].indexOf(pub.role) === -1) fail('Публиковать может только админ или супер-админ');
      if (pub.role === 'admin' && pub.center_id !== n.center_id) fail('Админ должен быть из центра новости');
    }
    n.reviewer_id = u.id;
    n.reviewComment = '';
    n.instruction = String(data.instruction || '').trim();
    if (publisherId && publisherId !== u.id) {
      n.status = 'approved'; n.publisher_id = publisherId; n.publishAt = publishAt;
    } else if (publishAt) {
      n.status = 'approved'; n.publisher_id = u.id; n.publishAt = publishAt;
    } else {
      n.status = 'published'; n.publisher_id = u.id; n.publishAt = null;
      n.publishedBy = u.id; n.publishedAt = new Date().toISOString();
    }
  } else {
    const comment = String(data.comment || '').trim();
    if (comment.length < 3) fail('Напишите, что нужно исправить');
    const admin = userById(data.adminId);
    if (!admin || admin.role !== 'admin') fail('Выберите админа для доработки');
    if (admin.center_id !== n.center_id) fail('Админ должен быть из центра новости');
    n.status = 'needs_revision'; n.reviewer_id = u.id; n.reviewComment = comment; n.admin_id = admin.id;
    n.publisher_id = null; n.publishAt = null; n.instruction = '';
  }
  n.updatedAt = new Date().toISOString();
  save();
  return n;
}

export function publishNews(id) {
  const u = auth();
  const n = db.news.find(function (x) { return x.id === id; });
  if (!n) fail('Новость не найдена');
  requireCenter(u, n.center_id);
  if (n.status !== 'approved') fail('Новость не одобрена к публикации');
  if (n.publisher_id !== u.id) fail('Публикация этой новости поручена другому пользователю');
  if (n.publishAt && Date.now() < new Date(n.publishAt).getTime()) fail('Публикация запланирована на ' + fmtDateTime(n.publishAt));
  n.status = 'published'; n.publishedBy = u.id; n.publishedAt = new Date().toISOString(); n.updatedAt = n.publishedAt;
  save();
  return n;
}
