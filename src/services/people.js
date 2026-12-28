/**
 * Люди, админы и активность.
 */
import { CARD_ROLES, NEWS_STATUS, ROLE_LABELS } from '../core/config.js';
import { db, save } from '../core/db.js';
import { centerById, enrollmentView, isOnline, studentsOfTrainer, userById } from '../core/lookup.js';
import { auth, requireRole } from '../core/rbac.js';
import { login, publicUser } from '../core/session.js';
import { fail, fmtDate, nid, ymOf } from '../core/utils.js';

/* ---------- люди и пользователи ---------- */
export function getPeople(opts) {
  opts = opts || {};
  const u = auth();
  requireRole(u, ['trainer', 'admin', 'super_admin']);
  const filter = opts.filter || '';
  let list;
  if (u.role === 'trainer') {
    list = studentsOfTrainer(u.id);
  } else if (u.role === 'admin') {
    if (opts.centerId && opts.centerId !== u.center_id) fail('Нет доступа к данным другого центра');
    list = db.users.filter(function (x) {
      return x.center_id === u.center_id && ['student', 'parent', 'trainer'].indexOf(x.role) !== -1;
    });
  } else {
    list = db.users.filter(function (x) { return x.role !== 'super_admin'; });
    if (opts.centerId) list = list.filter(function (x) { return x.center_id === opts.centerId; });
    if (opts.role && opts.role !== 'all') list = list.filter(function (x) { return x.role === opts.role; });
  }
  const curYm = ymOf(new Date());
  if (filter === 'new') {
    list = list.filter(function (x) {
      return CARD_ROLES.indexOf(x.role) !== -1 && !x.leftAt &&
        (ymOf(new Date(x.createdAt)) === curYm || Date.now() - new Date(x.createdAt).getTime() < 31 * 86400000);
    });
  } else if (filter === 'left') {
    list = list.filter(function (x) { return CARD_ROLES.indexOf(x.role) !== -1 && !!x.leftAt; });
  } else if (filter === 'trainers') {
    list = list.filter(function (x) { return x.role === 'trainer'; });
  } else if (filter === 'students') {
    list = list.filter(function (x) { return CARD_ROLES.indexOf(x.role) !== -1 && !x.leftAt; });
  } else if (u.role === 'trainer') {
    list = list.filter(function (x) { return !x.leftAt; });
  }
  return list.map(function (x) {
    const parent = x.parent_id ? userById(x.parent_id) : null;
    return Object.assign(publicUser(x), {
      centerName: centerById(x.center_id) ? centerById(x.center_id).name : '—',
      roleLabel: ROLE_LABELS[x.role], online: isOnline(x),
      coursesCount: db.enrollments.filter(function (e) { return e.user_id === x.id && e.status === 'active'; }).length,
      achievementsCount: db.achievements.filter(function (a) { return a.user_id === x.id; }).length,
      parentName: parent ? parent.name : null
    });
  }).sort(function (a, b) { return a.name.localeCompare(b.name, 'ru'); });
}

export function getAdmins() {
  const u = auth();
  requireRole(u, ['super_admin']);
  return db.users.filter(function (x) { return x.role === 'admin'; }).map(function (a) {
    return Object.assign(publicUser(a), {
      centerName: centerById(a.center_id) ? centerById(a.center_id).name : '—',
      online: isOnline(a),
      studentsCount: db.users.filter(function (s) { return s.center_id === a.center_id && CARD_ROLES.indexOf(s.role) !== -1 && !s.leftAt; }).length
    });
  });
}

export function createAdmin(data) {
  const u = auth();
  requireRole(u, ['super_admin']);
  const name = String(data.name || '').trim();
  const loginName = String(data.login || '').trim();
  const password = String(data.password || '');
  if (name.length < 2) fail('Укажите имя администратора');
  if (loginName.length < 3) fail('Логин должен быть не короче 3 символов');
  if (password.length < 4) fail('Пароль должен быть не короче 4 символов');
  if (!centerById(data.centerId)) fail('Выберите учебный центр');
  if (db.users.some(function (x) { return x.login.toLowerCase() === loginName.toLowerCase(); })) fail('Такой логин уже занят');
  const a = {
    id: nid('u'), login: loginName, password: password, name: name, role: 'admin',
    center_id: data.centerId, age: null, parent_id: null, phone: '',
    createdAt: new Date().toISOString(), leftAt: null, lastSeen: new Date(0).toISOString()
  };
  db.users.push(a); save();
  return publicUser(a);
}

export function deleteAdmin(id) {
  const u = auth();
  requireRole(u, ['super_admin']);
  const target = userById(id);
  if (!target) fail('Пользователь не найден');
  if (target.role !== 'admin') fail('Этот пользователь не является админом');
  if (target.id === u.id) fail('Нельзя удалить самого себя');
  db.users = db.users.filter(function (x) { return x.id !== id; });
  save();
}

export function getUserActivity(userId) {
  const u = auth();
  requireRole(u, ['super_admin']);
  const t = userById(userId);
  if (!t) fail('Пользователь не найден');
  const enrollments = db.enrollments.filter(function (e) { return e.user_id === t.id; }).map(function (e) {
    const v = enrollmentView(u, e);
    return v;
  });
  const payments = db.payments.filter(function (p) { return p.student_id === t.id || p.payer_id === t.id; });
  return {
    user: Object.assign(publicUser(t), {
      centerName: centerById(t.center_id) ? centerById(t.center_id).name : '—',
      roleLabel: ROLE_LABELS[t.role], online: isOnline(t)
    }),
    enrollments: enrollments,
    paymentsTotal: payments.reduce(function (s, p) { return s + p.amount; }, 0),
    paymentsCount: payments.length,
    achievements: db.achievements.filter(function (a) { return a.user_id === t.id; }).map(function (a) {
      return Object.assign({}, a, { byName: userById(a.by) ? userById(a.by).name : '—', dateLabel: fmtDate(a.date) });
    }),
    news: db.news.filter(function (n) { return n.author_id === t.id; }).map(function (n) {
      return { id: n.id, title: n.title, statusLabel: NEWS_STATUS[n.status], createdAtLabel: fmtDate(n.createdAt) };
    }),
    postsCount: db.posts.filter(function (p) { return p.user_id === t.id; }).length
  };
}
