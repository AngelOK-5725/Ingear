/* InGear — интерфейс приложения (vanilla JS). */
(function () {
  'use strict';

  const Store = window.InGearStore;
  const H = Store.helpers;
  const app = document.getElementById('app');
  const modalRoot = document.getElementById('modal-root');
  const toastRoot = document.getElementById('toast-root');

  const SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const ROUTE_TITLES = { home: 'Главная', schedule: 'Расписание', courses: 'Курсы', people: 'Ученики и люди', finance: 'Финансы', news: 'Новости', chats: 'Чаты', achievements: 'Достижения' };
  const NAV = [
    { id: 'home', label: 'Главная', icon: '🏠', roles: ['student', 'parent', 'trainer', 'admin', 'super_admin'] },
    { id: 'schedule', label: 'Расписание', icon: '📅', roles: ['student', 'parent', 'trainer', 'admin', 'super_admin'] },
    { id: 'courses', label: 'Курсы', icon: '📚', roles: ['student', 'parent', 'trainer', 'admin', 'super_admin'] },
    { id: 'people', label: 'Люди', icon: '👥', roles: ['trainer', 'admin', 'super_admin'] },
    { id: 'finance', label: 'Финансы', icon: '💰', roles: ['admin', 'super_admin'] },
    { id: 'news', label: 'Новости', icon: '📰', roles: ['student', 'parent', 'trainer', 'admin', 'super_admin'] },
    { id: 'chats', label: 'Чаты', icon: '💬', roles: ['student', 'parent', 'trainer', 'admin', 'super_admin'] },
    { id: 'achievements', label: 'Достижения', icon: '🏆', roles: ['student', 'parent', 'trainer', 'admin', 'super_admin'] }
  ];
  const TIPS = [
    'Пробное занятие бесплатное — запишитесь из каталога курсов.',
    'Оплатите месяц — и курс сразу появится в расписании.',
    'Загляните в достижения: там все победы учеников.',
    'Публикуйте фото с занятий на Главной — это видят все.',
    'Новости центра всегда доступны на странице «Новости».'
  ];

  const ps = {
    fill: null, loginNeed2fa: false, twofaCode: '', loginUser: null,
    scheduleWeek: null, scheduleCenter: '',
    financeMonth: '', financeCenter: '',
    coursesCenter: '', courseCenter: null,
    peopleTabAdmin: 'students', peopleTabSuper: 'users', peopleRole: 'all', peopleCenter: '',
    activeChatId: null, newsCenter: '', achCenter: '', awardCenter: 'c1', postCenter: '',
    att: null
  };
  let drawerOpen = false;
  let pendingMedia = null;
  let centersCache = [];
  let lastRoute = null;

  const actions = {};
  const forms = {};
  const changes = {};

  /* ---------- мелкие помощники ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).slice(0, 2);
    const out = parts.map(function (w) { return w[0] || ''; }).join('').toUpperCase();
    return out || '?';
  }
  function firstName(name) { return String(name || '').trim().split(/\s+/)[0] || ''; }
  function dateShort(ymdStr) {
    if (!ymdStr) return '';
    const p = String(ymdStr).split('-').map(Number);
    return p[2] + ' ' + SHORT[p[1] - 1];
  }
  function fv(form, name) { const el = form.elements[name]; return el ? el.value : ''; }
  function todayStr() { return H.ymd(new Date()); }
  function centerNameOf(id) {
    const c = centersCache.find(function (x) { return x.id === id; });
    return c ? c.name : '—';
  }
  function centerOptions(selected, withAll) {
    let html = withAll ? '<option value="">Все центры</option>' : '';
    html += centersCache.map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === selected ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    }).join('');
    return html;
  }
  function toast(msg, type) {
    const el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    el.textContent = msg;
    toastRoot.appendChild(el);
    setTimeout(function () { el.classList.add('out'); }, 3200);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3700);
  }
  function modalHtml(title, body, opts) {
    return '<div class="modal-backdrop" data-action="modalBackdrop"><div class="modal ' + (opts && opts.wide ? 'wide' : '') + '">' +
      '<div class="modal-head"><h3>' + esc(title) + '</h3><button type="button" class="icon-btn" data-action="closeModal" aria-label="Закрыть">✕</button></div>' +
      '<div class="modal-body">' + body + '</div></div></div>';
  }
  function openModal(title, body, opts) {
    modalRoot.innerHTML = modalHtml(title, body, opts);
    document.body.classList.add('modal-open');
  }
  function closeModal() {
    modalRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
    ps.att = null;
  }
  function openConfirm(text, actionName, data) {
    let extra = '';
    Object.keys(data || {}).forEach(function (k) { extra += ' data-' + k + '="' + esc(data[k]) + '"'; });
    openModal('Подтвердите действие',
      '<p>' + esc(text) + '</p><div class="modal-actions">' +
      '<button type="button" class="btn danger" data-action="' + actionName + '"' + extra + '>Подтвердить</button>' +
      '<button type="button" class="btn ghost" data-action="closeModal">Отмена</button></div>');
  }
  function tipOfDay() {
    const start = new Date(new Date().getFullYear(), 0, 0);
    const day = Math.floor((Date.now() - start.getTime()) / 86400000);
    return TIPS[day % TIPS.length];
  }

  /* ---------- вход ---------- */
  const DEMO = [
    ['Владелец (супер-админ)', 'owner', 'owner'],
    ['Админ · InGear Алматы', 'admin', 'admin'],
    ['Админ · InGear Астана', 'admin2', 'admin2'],
    ['Тренер · InGear Алматы', 'trainer', 'trainer'],
    ['Ученик (16 лет)', 'student', 'student'],
    ['Родитель', 'parent', 'parent'],
    ['Ученик (11 лет, оплата через родителя)', 'child', 'child']
  ];
  function renderLogin() {
    const loginForm = '<h2>Вход в систему</h2>' +
      '<form data-form="login">' +
      '<div class="field"><label>Логин</label><input class="input" name="login" value="' + esc(ps.fill ? ps.fill.login : '') + '" autocomplete="username" required></div>' +
      '<div class="field"><label>Пароль</label><input class="input" type="password" name="password" value="' + esc(ps.fill ? ps.fill.pass : '') + '" autocomplete="current-password" required></div>' +
      '<button class="btn primary big block" type="submit">Войти</button>' +
      '</form>';
    const twofaForm = '<h2>Двухфакторная проверка</h2>' +
      '<p class="muted">Для супер-админа включена 2FA. Введите 6-значный код подтверждения.</p>' +
      '<form data-form="twofa">' +
      '<div class="field"><label>Код</label><input class="input" name="code" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code" required></div>' +
      '<div class="hint-box">Демо-режим: код <b>' + esc(ps.twofaCode) + '</b></div>' +
      '<button class="btn primary big block" type="submit">Подтвердить</button>' +
      '<button class="btn ghost block" type="button" data-action="cancel2fa">Назад</button>' +
      '</form>';
    const demoHtml = '<div class="demo-accounts"><div class="demo-title">Демо-доступы (нажмите, чтобы подставить)</div>' +
      DEMO.map(function (d) {
        return '<button type="button" class="demo-btn" data-action="fillLogin" data-login="' + d[1] + '" data-pass="' + d[2] + '">' +
          '<span>' + esc(d[0]) + '</span><code>' + d[1] + ' / ' + d[2] + '</code></button>';
      }).join('') + '</div>';
    app.innerHTML =
      '<div class="login-wrap">' +
      '<div class="login-brand">' +
      '<img class="login-mascot" src="assets/img/маскот-InGear.jpg" alt="Legosaurus — маскот InGear">' +
      '<div class="brand-logo big">InGear</div>' +
      '<p class="login-slogan">Единая платформа учебного центра робототехники</p>' +
      '<ul class="login-points"><li>Расписание и оплата курсов</li><li>Новости, чаты и достижения</li><li>Финансы и модерация для администраторов</li></ul>' +
      '<a class="login-landing" href="landing.html">Сайт школы →</a>' +
      '</div>' +
      '<div class="login-panel"><div class="login-card">' +
      (ps.loginNeed2fa ? twofaForm : loginForm + demoHtml) +
      '<div class="login-foot"><button type="button" class="link" data-action="resetDemo">Сбросить демо-данные</button></div>' +
      '</div></div></div>';
  }

  /* ---------- каркас приложения ---------- */
  function isRouteAllowed(route, role) {
    const item = NAV.find(function (n) { return n.id === route; });
    return !!(item && item.roles.indexOf(role) !== -1);
  }
  function currentRoute() {
    let h = '';
    try { h = location.hash.replace(/^#\/?/, ''); } catch (e) { h = ''; }
    return NAV.some(function (n) { return n.id === h; }) ? h : 'home';
  }
  function allowedNav(role) { return NAV.filter(function (n) { return n.roles.indexOf(role) !== -1; }); }
  function navLabel(item, me) {
    if (item.id === 'people') return me.role === 'trainer' ? 'Мои ученики' : me.role === 'admin' ? 'Ученики' : 'Люди';
    return item.label;
  }
  function pageTitle(route, me) {
    if (route === 'people') return me.role === 'trainer' ? 'Мои ученики' : me.role === 'admin' ? 'Ученики и тренеры центра' : 'Пользователи системы';
    if (route === 'finance') return me.role === 'super_admin' ? 'Финансы · все центры' : 'Финансы центра';
    return ROUTE_TITLES[route] || 'InGear';
  }
  function subtitleFor(route, me) {
    const center = me.center_id ? centerNameOf(me.center_id) : 'Все центры системы';
    if (me.role === 'super_admin') return 'Супер-админ (owner_system) · ' + center;
    return H.ROLE_LABELS[me.role] + ' · ' + center;
  }
  function navBadges(me) {
    const out = {};
    try {
      if (me.role === 'admin' || me.role === 'super_admin') {
        const news = Store.getNews();
        let n = 0;
        if (me.role === 'admin') {
          n = news.filter(function (x) {
            return (x.status === 'needs_revision' && x.admin_id === me.id) || (x.status === 'approved' && x.publisher_id === me.id);
          }).length;
        } else n = news.filter(function (x) { return x.status === 'pending_review'; }).length;
        if (n) out.news = n;
      }
    } catch (e) { /* нет прав или сессии — просто без счётчика */ }
    return out;
  }
  function afterRender(route) {
    if (route === 'chats') {
      const m = document.querySelector('.chat-messages');
      if (m) m.scrollTop = m.scrollHeight;
    }
  }
  function render() {
    const me = Store.session();
    if (!me) { closeModal(); renderLogin(); return; }
    try { centersCache = Store.getCenters(); } catch (e) { centersCache = []; }
    let route = currentRoute();
    if (!isRouteAllowed(route, me.role)) {
      route = 'home';
      if (location.hash !== '#/home') { location.hash = '#/home'; }
    }
    Store.touch();
    const nav = allowedNav(me.role);
    const badges = navBadges(me);
    const scrollY = window.scrollY;
    const sidebar = '<aside class="sidebar" id="sidebar">' +
      '<div class="brand"><div class="brand-dot">🌲</div><div><div class="brand-logo">InGear</div><div class="brand-sub">Robotics School OS</div></div></div>' +
      '<nav class="side-nav">' + nav.map(function (it) {
        return '<a class="side-link ' + (it.id === route ? 'active' : '') + '" href="#/' + it.id + '">' +
          '<span class="side-ico">' + it.icon + '</span><span class="side-label">' + esc(navLabel(it, me)) + '</span>' +
          (badges[it.id] ? '<span class="side-badge">' + badges[it.id] + '</span>' : '') + '</a>';
      }).join('') + '</nav>' +
      '<div class="side-foot"><img class="side-mascot" src="assets/img/маскот-InGear.jpg" alt="Legosaurus — маскот InGear">' +
      '<div class="side-tip"><b>Совет дня</b><span>' + esc(tipOfDay()) + '</span></div></div>' +
      '</aside>';
    const bottom = '<nav class="bottom-nav only-mobile">' + nav.slice(0, 5).map(function (it) {
      return '<a class="bottom-link ' + (it.id === route ? 'active' : '') + '" href="#/' + it.id + '">' +
        '<span>' + it.icon + '</span><small>' + esc(navLabel(it, me).split(' ')[0]) + '</small></a>';
    }).join('') + '</nav>';
    const centerName = me.center_id ? centerNameOf(me.center_id) : 'Все центры';
    app.innerHTML = '<div class="layout ' + (drawerOpen ? 'drawer-open' : '') + '">' +
      sidebar +
      '<div class="drawer-overlay" data-action="closeDrawer"></div>' +
      '<div class="main">' +
      '<header class="topbar">' +
      '<button class="icon-btn only-mobile" data-action="toggleDrawer" aria-label="Меню">☰</button>' +
      '<div class="topbar-title"><h1>' + esc(pageTitle(route, me)) + '</h1><div class="topbar-sub">' + esc(subtitleFor(route, me)) + '</div></div>' +
      '<div class="topbar-right">' +
      '<div class="date-chip">📅 ' + esc(dateShort(todayStr()) + ' ' + new Date().getFullYear()) + '</div>' +
      '<div class="user-chip"><span class="avatar">' + esc(initials(me.name)) + '</span>' +
      '<div class="user-chip-text"><b>' + esc(me.name) + '</b><span>' + esc(H.ROLE_LABELS[me.role]) + (me.center_id ? ' · ' + esc(centerName) : '') + '</span></div></div>' +
      '<button class="icon-btn" data-action="logout" title="Выйти">⎋</button>' +
      '</div></header>' +
      '<main class="page" id="page">' + pageHtml(route, me) + '</main>' +
      '</div>' + bottom + '</div>';
    if (route === lastRoute) window.scrollTo(0, scrollY);
    lastRoute = route;
    afterRender(route);
  }
  function pageHtml(route, me) {
    try {
      if (route === 'home') return homePage(me);
      if (route === 'schedule') return schedulePage(me);
      if (route === 'courses') return coursesPage(me);
      if (route === 'people') return peoplePage(me);
      if (route === 'finance') return financePage(me);
      if (route === 'news') return newsPage(me);
      if (route === 'chats') return chatsPage(me);
      if (route === 'achievements') return achievementsPage(me);
      return '';
    } catch (e) {
      return '<div class="card empty">Ошибка: ' + esc(e && e.message ? e.message : e) + '</div>';
    }
  }

  /* ---------- общие блоки ---------- */
  function statusBadge(v) {
    if (v.status === 'trial') return '<span class="badge amber">Пробное: ' + esc(dateShort(v.trialDate)) + '</span>';
    if (v.status === 'pending_payment') return '<span class="badge gray">Ожидает оплаты</span>';
    if (v.paidCurrent) return '<span class="badge green">Оплачен</span>';
    return '<span class="badge red">Нужна оплата</span>';
  }
  function payBtnHtml(v) {
    if (v.canPay) {
      return '<button class="btn sm primary" data-action="payExisting" data-enrollment="' + v.enrollment_id + '" data-course="' + v.course_id + '">Оплатить</button>';
    }
    return '<span class="hint-inline">' + esc(v.payHint) + '</span>';
  }
  function myCoursesLines(list, me) {
    if (!list.length) return '<div class="empty">Вы ещё не записаны на курсы. <a class="link" href="#/courses">Выбрать курс →</a></div>';
    return list.map(function (v) {
      const needPay = v.status === 'pending_payment' || (v.status === 'active' && !v.paidCurrent);
      const who = (me.role === 'parent' && v.student_id !== me.id) ? '<div class="muted small">Ученик: ' + esc(v.studentName) + '</div>' : '';
      return '<div class="course-line"><div class="course-line-main"><div class="course-line-title">' + esc(v.emoji) + ' ' + esc(v.title) + '</div>' + who +
        '<div class="course-line-meta">' + statusBadge(v) + ' <span class="muted small">' + esc(v.trainerName) + '</span></div></div>' +
        (needPay ? '<div class="course-line-act">' + payBtnHtml(v) + '</div>' : '') + '</div>';
    }).join('');
  }
  function postHtml(p, me) {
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
  function postsCard(me) {
    const posts = Store.getPosts();
    const centerSel = me.role === 'super_admin'
      ? '<select class="input sm" name="centerId">' + centerOptions(ps.postCenter || 'c1') + '</select>' : '';
    const composer = '<form class="composer" data-form="postForm">' +
      '<div class="composer-row"><span class="avatar">' + esc(initials(me.name)) + '</span>' +
      '<textarea class="input" name="text" rows="2" maxlength="2000" placeholder="Поделитесь фото, видео или новостью с центром..."></textarea></div>' +
      '<div class="composer-foot">' +
      '<label class="file-btn">📎 Фото / видео<input type="file" accept="image/*,video/*" data-change="postFile" hidden></label>' +
      '<span class="file-name">' + (pendingMedia ? esc(pendingMedia.name) + ' <button type="button" class="btn xs ghost" data-action="clearMedia">✕</button>' : '') + '</span>' +
      '<span class="composer-spacer"></span>' + centerSel +
      '<button class="btn primary" type="submit">Опубликовать</button></div></form>';
    const feed = posts.length ? posts.map(function (p) { return postHtml(p, me); }).join('') : '<div class="empty">Публикаций пока нет. Будьте первым!</div>';
    return '<div class="card"><div class="card-head"><h3>📸 Публикации</h3><span class="muted small">Фото, видео и комментарии ' + (me.role === 'super_admin' ? 'всех центров' : 'вашего центра') + '</span></div>' + composer + '<div class="feed">' + feed + '</div></div>';
  }

  /* ---------- Главная ---------- */
  function homePage(me) {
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

  function userHome(me, d) {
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

  function trainerHome(me, d) {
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
  function barsHtml(items, max) {
    if (!items.length) return '<div class="empty">Оплат за этот месяц нет.</div>';
    return items.map(function (it) {
      const label = it.title || it.name || '—';
      const pct = Math.max(4, Math.round((it.sum / max) * 100));
      return '<div class="bar-row"><div class="bar-head"><span>' + esc(label) + (it.centerName && it.title ? ' <span class="muted small">· ' + esc(it.centerName) + '</span>' : '') + '</span><b>' + H.fmtSum(it.sum) + '</b></div>' +
        '<div class="bar"><div class="bar-fill" style="width:' + pct + '%"></div></div>' +
        '<div class="muted small">' + it.count + ' оплат' + (it.students != null ? ' · учеников: ' + it.students : '') + '</div></div>';
    }).join('');
  }
  function financeBlockHtml(fin, me, compact) {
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
  function listCard(title, icon, items, render, link) {
    const body = items.length ? items.map(render).join('') : '<div class="empty">Нет данных.</div>';
    return '<div class="card"><div class="card-head"><h3>' + icon + ' ' + esc(title) + '</h3>' + (link ? '<a class="link" href="' + link + '">Все →</a>' : '') + '</div>' + body + '</div>';
  }
  function personLine(title, sub, right) {
    return '<div class="list-row"><div class="list-row-main"><b>' + esc(title) + '</b>' + (sub ? '<span class="muted small">' + esc(sub) + '</span>' : '') + '</div>' + (right || '') + '</div>';
  }
  function bonusesBlockHtml(bonuses, me) {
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
  function onlineBlockHtml(o, d) {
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
  function topTrainersCard(list) {
    const rows = list.length ? list.map(function (t, i) {
      return '<div class="list-row"><div class="rank">' + (i + 1) + '</div><div class="list-row-main"><b>' + esc(t.name) + '</b>' +
        '<span class="muted small">' + t.students + ' учеников · ' + t.courses + ' курсов · ' + t.awarded + ' достижений выдано' + (t.centerName ? ' · ' + t.centerName : '') + '</span></div>' +
        '<button class="btn xs ghost" data-action="bonus" data-trainer="' + t.id + '" data-name="' + esc(t.name) + '">💰 Премия</button></div>';
    }).join('') : '<div class="empty">Курсы тренерам ещё не назначены.</div>';
    return '<div class="card"><div class="card-head"><h3>🧑‍🏫 Топ тренеров</h3></div>' + rows + '</div>';
  }
  function newsQueueCard(list) {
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
  function staffHome(me, d) {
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

  /* ---------- Расписание ---------- */
  function lessonCard(l, me, isCard) {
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
  function schedulePage(me) {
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

  /* ---------- Курсы ---------- */
  function courseCard(c, me, canEdit) {
    const isCard = me.role === 'student' || me.role === 'parent';
    const cover = c.image
      ? '<div class="course-cover has-img" style="background-image:url(\'' + esc(c.image) + '\')"></div>'
      : '<div class="course-cover">' + esc(c.emoji || '📚') + '</div>';
    const badges = (c.trial ? '<span class="badge amber">Пробное бесплатно</span>' : '') +
      (c.certificate ? '<span class="badge soft">Сертификат</span>' : '');
    let actions = '';
    if (canEdit) {
      actions = '<div class="action-line"><button class="btn ghost" data-action="editCourse" data-id="' + c.id + '">✎ Редактировать</button></div>';
    } else if (isCard) {
      const parts = [];
      c.mine.forEach(function (m) {
        if (m.status === 'trial') {
          parts.push('<div class="action-line"><span class="badge amber">' + esc(m.studentName) + ': пробное ' + esc(dateShort(m.trialDate)) + '</span></div>');
        } else if (m.status === 'pending_payment') {
          parts.push('<div class="action-line"><span class="badge gray">' + esc(m.studentName) + ': ожидает оплаты</span>' + payBtnHtml(m) + '</div>');
        } else if (m.status === 'active' && !m.paidCurrent) {
          parts.push('<div class="action-line"><span class="badge red">' + esc(m.studentName) + ': нужна оплата месяца</span>' + payBtnHtml(m) + '</div>');
        } else if (m.status === 'active') {
          parts.push('<div class="action-line"><span class="badge green">✓ ' + esc(m.studentName) + ': оплачено</span></div>');
        }
      });
      if (c.left > 0) {
        parts.push('<div class="action-line btns"><button class="btn primary" data-action="book" data-id="' + c.id + '">Записаться</button>' +
          (c.trial ? '<button class="btn ghost" data-action="bookTrial" data-id="' + c.id + '">Бесплатное пробное</button>' : '') + '</div>');
      } else if (!c.mine.length) {
        parts.push('<div class="action-line"><span class="hint-inline">В группе нет свободных мест</span></div>');
      }
      if (me.role === 'student' && me.age != null && me.age < 15) {
        parts.push('<div class="hint-inline">Запись и оплата для учеников младше 15 лет — через родителя.</div>');
      }
      actions = parts.join('');
    }
    return '<article class="course-card">' + cover +
      '<div class="course-body">' +
      '<div class="course-badges">' + badges + '</div>' +
      '<h3>' + esc(c.title) + '</h3>' +
      '<div class="muted small">' + (me.role === 'super_admin' || me.center_id !== c.center_id ? esc(c.centerName) + ' · ' : '') + 'Тренер: ' + esc(c.trainerName) + '</div>' +
      '<p class="course-desc">' + esc(c.desc) + '</p>' +
      (c.program && c.program.length ? '<details class="program"><summary>Программа курса</summary><ul>' + c.program.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></details>' : '') +
      '<div class="course-meta">' +
      '<div class="price"><b>' + H.fmtSum(c.price) + '</b><span>/ мес</span></div>' +
      '<div>' + c.lessonsPerMonth + ' уроков / мес</div>' +
      '<div>' + c.durationMonths + ' мес</div>' +
      '<div>' + H.DAYS.filter(function (_, i) { return c.days.indexOf(i) !== -1; }).join(', ') + ' · ' + esc(c.time) + '</div>' +
      '</div>' +
      '<div class="seats ' + (c.left > 0 ? 'ok' : 'full') + '">' + (c.left > 0 ? 'Свободно ' + c.left + ' из ' + c.seatsTotal + ' мест' : 'Мест нет') + '</div>' +
      '<div class="course-actions">' + actions + '</div>' +
      '</div></article>';
  }
  function coursesPage(me) {
    const list = Store.getCourses({ centerId: me.role === 'super_admin' ? (ps.coursesCenter || undefined) : undefined });
    const canEdit = me.role === 'admin' || me.role === 'super_admin';
    let hint = 'Управление курсами центра: цена, дни недели, места в группе, пробное занятие.';
    if (me.role === 'student' || me.role === 'parent') hint = 'Выберите курс и оплатите месяц — курс сразу появится в расписании. Пробное занятие — бесплатно, если оно включено.';
    if (me.role === 'trainer') hint = 'Курсы вашего центра (просмотр). Занятия — в разделе «Расписание».';
    const tools = '<div class="page-tools"><p class="muted">' + esc(hint) + '</p><div class="tool-right">' +
      (me.role === 'super_admin' ? '<select class="input sm" data-change="coursesCenter">' + centerOptions(ps.coursesCenter, true) + '</select>' : '') +
      (canEdit ? '<button class="btn primary" data-action="newCourse">＋ Новый курс</button>' : '') +
      '</div></div>';
    return tools + '<div class="courses-grid">' + (list.map(function (c) { return courseCard(c, me, canEdit); }).join('') || '<div class="empty card">Курсов пока нет.</div>') + '</div>';
  }
  function openCourseModal(course, me) {
    const isNew = !course;
    let centerId;
    if (course) centerId = course.center_id;
    else if (me.role === 'admin') centerId = me.center_id;
    else centerId = ps.courseCenter || 'c1';
    let trainers = [];
    try { trainers = Store.getPeople(me.role === 'super_admin' ? { filter: 'trainers', centerId: centerId } : { filter: 'trainers' }); } catch (e) { trainers = []; }
    const centers = me.role === 'super_admin' && isNew ? Store.getCenters() : [];
    const c = course || { emoji: '📚', title: '', desc: '', image: '', program: [], price: 25000, lessonsPerMonth: 8, durationMonths: 8, certificate: true, trial: true, days: [0, 2], time: '16:00', seatsTotal: 6, trainer_id: '' };
    const body =
      (centers.length ? '<div class="field"><label>Учебный центр</label><select class="input" data-change="courseCenter">' + centers.map(function (x) {
        return '<option value="' + x.id + '"' + (x.id === centerId ? ' selected' : '') + '>' + esc(x.name) + '</option>';
      }).join('') + '</select></div>' : '') +
      '<form data-form="courseForm" data-id="' + (course ? course.id : '') + '" data-center-id="' + centerId + '">' +
      '<div class="field-row"><div class="field grow"><label>Название курса</label><input class="input" name="title" value="' + esc(c.title) + '" required></div>' +
      '<div class="field w-emoji"><label>Эмодзи</label><input class="input" name="emoji" value="' + esc(c.emoji) + '" maxlength="4"></div></div>' +
      '<div class="field"><label>Описание</label><textarea class="input" name="desc" rows="2">' + esc(c.desc) + '</textarea></div>' +
      '<div class="field"><label>Картинка (ссылка, необязательно)</label><input class="input" name="image" value="' + esc(c.image || '') + '" placeholder="assets/img/..."></div>' +
      '<div class="field"><label>Программа курса (по одному пункту на строку)</label><textarea class="input" name="program" rows="3">' + esc(c.program.join('\n')) + '</textarea></div>' +
      '<div class="field-row"><div class="field"><label>Стоимость, ₸ / мес</label><input class="input" name="price" type="number" min="1" step="500" value="' + esc(c.price) + '" required></div>' +
      '<div class="field"><label>Уроков в месяц</label><input class="input" name="lessonsPerMonth" type="number" min="1" value="' + esc(c.lessonsPerMonth) + '" required></div>' +
      '<div class="field"><label>Длительность, мес</label><input class="input" name="durationMonths" type="number" min="1" value="' + esc(c.durationMonths) + '" required></div></div>' +
      '<div class="field-row"><div class="field"><label>Мест в группе</label><input class="input" name="seatsTotal" type="number" min="1" value="' + esc(c.seatsTotal) + '" required></div>' +
      '<div class="field"><label>Время занятия</label><input class="input" name="time" type="time" value="' + esc(c.time) + '" required></div>' +
      '<div class="field"><label>Тренер</label><select class="input" name="trainer_id"><option value="">— не назначен —</option>' + trainers.map(function (t) {
        return '<option value="' + t.id + '"' + (t.id === c.trainer_id ? ' selected' : '') + '>' + esc(t.name) + '</option>';
      }).join('') + '</select></div></div>' +
      '<div class="field"><label>Дни недели</label><div class="days-row">' + H.DAYS.map(function (d, i) {
        return '<label class="day-check"><input type="checkbox" name="days" value="' + i + '"' + (c.days.indexOf(i) !== -1 ? ' checked' : '') + '> ' + d + '</label>';
      }).join('') + '</div></div>' +
      '<div class="checks-row"><label class="check"><input type="checkbox" name="certificate"' + (c.certificate ? ' checked' : '') + '> Сертификат по окончании</label>' +
      '<label class="check"><input type="checkbox" name="trial"' + (c.trial ? ' checked' : '') + '> Бесплатное пробное занятие</label></div>' +
      '<div class="modal-actions"><button class="btn primary" type="submit">' + (isNew ? 'Создать курс' : 'Сохранить изменения') + '</button><button class="btn ghost" type="button" data-action="closeModal">Отмена</button></div>' +
      '</form>';
    openModal(isNew ? 'Новый курс' : 'Редактирование курса', body, { wide: true });
  }
  function openPayModal(courseId, enrollmentId) {
    const me = Store.session();
    const course = Store.getCourses({}).find(function (c) { return c.id === courseId; });
    if (!course) { toast('Курс не найден', 'error'); return; }
    let targetField = '';
    if (!enrollmentId && me.role === 'parent') {
      targetField = '<div class="field"><label>Для кого запись</label><select name="studentId" class="input">' + Store.teachingTargets().map(function (t) {
        return '<option value="' + t.id + '">' + esc(t.name) + '</option>';
      }).join('') + '</select></div>';
    }
    const canTrial = !enrollmentId && course.trial && course.left > 0;
    const body = '<form data-form="payForm" data-course="' + course.id + '" data-enrollment="' + (enrollmentId || '') + '">' +
      '<div class="pay-summary"><div class="pay-course">' + esc(course.emoji || '📚') + ' ' + esc(course.title) + '</div>' +
      '<div class="pay-price">' + H.fmtSum(course.price) + ' <span>/ мес · ' + esc(H.monthLabel(H.ymOf(new Date()))) + ' · ' + course.lessonsPerMonth + ' уроков</span></div></div>' +
      targetField +
      '<div class="field"><label>Номер карты</label><input class="input" name="number" data-input="card" inputmode="numeric" placeholder="0000 0000 0000 0000" maxlength="19" autocomplete="off" required></div>' +
      '<div class="field-row"><div class="field"><label>Срок действия</label><input class="input" name="expiry" data-input="exp" placeholder="ММ/ГГ" maxlength="5" required></div>' +
      '<div class="field"><label>CVC</label><input class="input" name="cvc" data-input="cvc" inputmode="numeric" placeholder="123" maxlength="3" required></div></div>' +
      '<div class="field"><label>Владелец карты</label><input class="input" name="holder" placeholder="IVAN IVANOV" required></div>' +
      '<div class="pay-error" data-role="payError"></div>' +
      '<div class="modal-actions"><button class="btn primary big" type="submit">Оплатить ' + H.fmtSum(course.price) + '</button>' +
      (canTrial ? '<button class="btn ghost" type="button" data-action="bookTrial" data-id="' + course.id + '">Бесплатное пробное</button>' : '') + '</div>' +
      '<p class="muted small">Демо-оплата: деньги не списываются. После оплаты курс появится в расписании.</p></form>';
    openModal(enrollmentId ? 'Оплата курса' : 'Запись на курс', body);
  }
  function openAwardModal(userId) {
    const me = Store.session();
    let centerId = ps.awardCenter || 'c1';
    let students = [];
    try {
      if (me.role === 'trainer') students = Store.getPeople({ filter: 'students' });
      else {
        if (userId) {
          const u = Store.getPeople({ filter: 'students' }).find(function (x) { return x.id === userId; });
          if (u) { centerId = u.center_id; ps.awardCenter = centerId; }
        }
        students = Store.getPeople({ filter: 'students', centerId: centerId });
      }
    } catch (e) { students = []; }
    if (!students.length) { openModal('Назначить достижение', '<p>Нет учеников для назначения достижения.</p><div class="modal-actions"><button class="btn ghost" type="button" data-action="closeModal">Закрыть</button></div>'); return; }
    const centerSel = me.role === 'super_admin' ? '<div class="field"><label>Центр</label><select class="input" data-change="awardCenter">' + centerOptions(centerId) + '</select></div>' : '';
    const body = centerSel + '<form data-form="awardForm">' +
      '<div class="field"><label>Ученик</label><select name="userId" class="input" required>' + students.map(function (s) {
        return '<option value="' + s.id + '"' + (s.id === userId ? ' selected' : '') + '>' + esc(s.name) + (s.parentName ? ' (родитель: ' + esc(s.parentName) + ')' : '') + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field"><label>Название достижения</label><input class="input" name="title" maxlength="80" placeholder="Например: Лучший проект месяца" required></div>' +
      '<div class="field"><label>Описание</label><textarea class="input" name="desc" rows="2" maxlength="200"></textarea></div>' +
      '<div class="modal-actions"><button class="btn primary" type="submit">Назначить</button><button class="btn ghost" type="button" data-action="closeModal">Отмена</button></div></form>';
    openModal('Назначить достижение', body);
  }

  /* ---------- Люди ---------- */
  function roleOptions(selected) {
    const opts = [['all', 'Все роли'], ['student', 'Ученики'], ['parent', 'Родители'], ['trainer', 'Тренеры'], ['admin', 'Админы']];
    return opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === selected ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
  }
  function personRow(p, me) {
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
  function peoplePage(me) {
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

  /* ---------- Финансы ---------- */
  function financePage(me) {
    const isSuper = me.role === 'super_admin';
    const fin = Store.getFinance({ month: ps.financeMonth || '', centerId: isSuper ? (ps.financeCenter || undefined) : undefined });
    const monthSel = '<select class="input sm" data-change="financeMonth">' + fin.months.map(function (m) {
      return '<option value="' + m + '"' + (m === fin.month ? ' selected' : '') + '>' + esc(H.monthLabel(m)) + '</option>';
    }).join('') + '</select>';
    const centerSel = isSuper ? '<select class="input sm" data-change="financeCenter">' + centerOptions(ps.financeCenter, true) + '</select>' : '';
    const maxCourse = Math.max.apply(null, fin.byCourse.map(function (c) { return c.sum; }).concat([1]));
    const stats = '<div class="card"><div class="stats-row">' +
      '<div class="stat"><span class="stat-ico">💳</span><div><b>' + H.fmtSum(fin.total) + '</b><span>оплачено за ' + esc(fin.monthLabel.toLowerCase()) + '</span></div></div>' +
      '<div class="stat"><span class="stat-ico">🧾</span><div><b>' + fin.count + '</b><span>оплат</span></div></div>' +
      '<div class="stat"><span class="stat-ico">📊</span><div><b>' + H.fmtSum(fin.avg) + '</b><span>средний чек</span></div></div>' +
      '<div class="stat"><span class="stat-ico">🎓</span><div><b>' + fin.students + '</b><span>учеников оплатили</span></div></div>' +
      '</div></div>';
    const analytics = '<div class="grid cols-2"><div class="card"><div class="card-head"><h3>📈 Оплаты по курсам</h3><span class="muted small">' + esc(fin.monthLabel) + '</span></div>' +
      '<div class="bars">' + barsHtml(fin.byCourse, maxCourse) + '</div></div>' +
      (isSuper && fin.byCenter ? '<div class="card"><div class="card-head"><h3>🏢 Оплаты по центрам</h3></div><div class="bars">' + barsHtml(fin.byCenter, Math.max.apply(null, fin.byCenter.map(function (c) { return c.sum; }).concat([1]))) + '</div></div>' : '' +
        (!isSuper ? '<div class="card"><div class="card-head"><h3>ℹ️ Как считается</h3></div><p class="muted">Финансы центра «' + esc(centerNameOf(me.center_id)) + '»: оплаты учеников и родителей картой за выбранный месяц. Другие центры недоступны.</p></div>' : '')) + '</div>';
    const rows = fin.payments.length ? fin.payments.map(function (p) {
      return '<tr><td class="muted small">' + esc(p.dateLabel) + '</td><td>' + esc(p.studentName) + '</td><td>' + esc(p.courseTitle) + '</td>' +
        (isSuper ? '<td>' + esc(p.centerName) + '</td>' : '') +
        '<td>' + esc(p.payerName) + '</td><td><span class="badge green">Карта</span></td><td class="num"><b>' + H.fmtSum(p.amount) + '</b></td></tr>';
    }).join('') : '<tr><td colspan="7" class="empty">Оплат за этот месяц нет</td></tr>';
    const table = '<div class="card"><div class="card-head"><h3>🧾 Все оплаты</h3><span class="muted small">' + fin.payments.length + ' записей</span></div>' +
      '<div class="table-wrap"><table class="table"><thead><tr><th>Дата</th><th>Ученик</th><th>Курс</th>' + (isSuper ? '<th>Центр</th>' : '') + '<th>Кто платил</th><th>Способ</th><th class="num">Сумма</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
    return '<div class="page-tools"><p class="muted">Аналитика оплат. По умолчанию — текущий месяц, можно выбрать другой месяц и год.</p><div class="tool-right">' + centerSel + monthSel + '</div></div>' + stats + analytics + table;
  }

  /* ---------- Чаты ---------- */
  function chatsPage(me) {
    const chats = Store.getChats();
    let activeId = ps.activeChatId;
    if (activeId && !chats.some(function (c) { return c.id === activeId; })) activeId = null;
    if (!activeId && chats.length && window.innerWidth > 900) activeId = chats[0].id;
    const active = chats.find(function (c) { return c.id === activeId; }) || null;
    const list = '<div class="chat-list card"><div class="card-head"><h3>💬 Чаты</h3><button class="btn sm primary" data-action="newChat">＋ Новый чат</button></div>' +
      (chats.length ? chats.map(function (c) {
        return '<button type="button" class="chat-item ' + (active && active.id === c.id ? 'active' : '') + '" data-action="openChat" data-id="' + c.id + '">' +
          '<span class="avatar sm">' + esc(initials(c.other.name)) + '</span>' +
          '<span class="chat-row-text"><b>' + esc(c.other.name) + (c.other.online ? ' <i class="dot-online"></i>' : '') + '</b>' +
          '<span>' + esc(c.last ? (c.last.mine ? 'Вы: ' : '') + c.last.text : 'Нет сообщений') + '</span></span>' +
          '<span class="chat-time">' + esc(c.last ? c.last.atLabel : '') + '</span></button>';
      }).join('') : '<div class="empty">Чатов пока нет. Начните переписку!</div>') + '</div>';
    let pane;
    if (active) {
      const bubbles = active.messages.length ? active.messages.map(function (m) {
        return '<div class="bubble ' + (m.mine ? 'mine' : '') + '"><div>' + esc(m.text) + '</div><span>' + esc(m.atLabel) + '</span></div>';
      }).join('') : '<div class="empty">Напишите первое сообщение.</div>';
      pane = '<div class="chat-pane card"><div class="chat-head">' +
        '<button type="button" class="btn xs ghost only-mobile" data-action="backToChats">←</button>' +
        '<span class="avatar sm">' + esc(initials(active.other.name)) + '</span>' +
        '<div><b>' + esc(active.other.name) + '</b><div class="muted small">' + esc(active.other.roleLabel) + (active.other.online ? ' · ● онлайн' : ' · офлайн') + ' · ' + esc(active.other.centerName) + '</div></div></div>' +
        '<div class="chat-messages">' + bubbles + '</div>' +
        '<form class="chat-form" data-form="messageForm" data-chat="' + active.id + '"><input class="input" name="text" placeholder="Написать сообщение..." maxlength="1000" autocomplete="off" required>' +
        '<button class="btn primary" type="submit">➤</button></form></div>';
    } else {
      pane = '<div class="chat-pane card empty-pane"><div class="empty">Выберите чат слева или начните новый.</div></div>';
    }
    return '<div class="chats-layout ' + (active && ps.activeChatId ? 'has-active' : '') + '">' + list + pane + '</div>';
  }

  /* ---------- Достижения ---------- */
  function achCard(a, showUser) {
    return '<div class="ach-card"><div class="ach-star">🏅</div><div><b>' + esc(a.title) + '</b>' +
      (a.desc ? '<p>' + esc(a.desc) + '</p>' : '') +
      '<span class="muted small">' + (showUser ? esc(a.userName) + ' · ' : '') + esc(a.dateLabel) + ' · наградил(а): ' + esc(a.byName) + (showUser ? ' · ' + esc(a.centerName) : '') + '</span></div></div>';
  }
  function achievementsPage(me) {
    const isCard = me.role === 'student' || me.role === 'parent';
    if (isCard) {
      const list = Store.getAchievements();
      return '<div class="page-tools"><p class="muted">' + (me.role === 'parent' ? 'Достижения ваших детей. ' : 'Ваши достижения. ' ) + 'Достижения назначают тренеры и супер-админ.</p></div>' +
        '<div class="ach-grid">' + (list.map(function (a) { return achCard(a, me.role === 'parent'); }).join('') || '<div class="empty card">Достижений пока нет.</div>') + '</div>';
    }
    const centerId = me.role === 'super_admin' ? (ps.achCenter || undefined) : undefined;
    const top = Store.getTopByAchievements({ centerId: centerId });
    const list = Store.getAchievements({ centerId: centerId });
    const canAward = me.role === 'trainer' || me.role === 'super_admin';
    const tools = '<div class="page-tools"><p class="muted">' + (me.role === 'admin' ? 'Рейтинг по достижениям вашего центра. Назначают достижения тренеры и супер-админ.' : 'Рейтинг учеников по достижениям.') + '</p><div class="tool-right">' +
      (me.role === 'super_admin' ? '<select class="input sm" data-change="achCenter">' + centerOptions(ps.achCenter, true) + '</select>' : '') +
      (canAward ? '<button class="btn primary" data-action="award">＋ Назначить достижение</button>' : '') + '</div></div>';
    const topHtml = '<div class="card"><div class="card-head"><h3>📊 Топ по достижениям</h3></div>' +
      (top.length ? top.map(function (x, i) {
        return '<div class="list-row"><div class="rank">' + (i + 1) + '</div><div class="list-row-main"><b>' + esc(x.name) + '</b><span class="muted small">' + esc(x.centerName) + '</span></div><span class="badge amber">🏅 ' + x.count + '</span></div>';
      }).join('') : '<div class="empty">Достижений пока нет.</div>') + '</div>';
    const listHtml = '<div class="card"><div class="card-head"><h3>🏆 Все достижения</h3><span class="muted small">' + list.length + '</span></div>' +
      (list.length ? list.map(function (a) { return achCard(a, true); }).join('') : '<div class="empty">Достижений пока нет.</div>') + '</div>';
    return tools + '<div class="grid cols-2">' + topHtml + listHtml + '</div>';
  }

  /* ---------- Новости ---------- */
  function newsPublicCard(n) {
    return '<article class="news-card"><div class="news-top"><span class="badge soft">📰 ' + esc(n.centerName) + '</span><span class="muted small">' + esc(n.publishedAtLabel || '') + '</span></div>' +
      '<h3>' + esc(n.title) + '</h3><p>' + esc(n.body) + '</p>' +
      '<div class="muted small">Автор: ' + esc(n.authorName) + (n.publishedByName ? ' · Опубликовал(а): ' + esc(n.publishedByName) : '') + '</div></article>';
  }
  function adminNewsRow(n, me) {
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
  function adminNews(me) {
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
  function superNewsRow(n, me) {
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
  function superNews(me) {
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
  function newsPage(me) {
    if (me.role === 'student' || me.role === 'parent' || me.role === 'trainer') {
      const list = Store.getNews();
      return '<div class="page-tools"><p class="muted">Новости центра «' + esc(centerNameOf(me.center_id)) + '». Новости публикуют админ и супер-админ.</p></div>' +
        '<div class="news-list">' + (list.map(newsPublicCard).join('') || '<div class="empty card">Новостей пока нет.</div>') + '</div>';
    }
    return me.role === 'admin' ? adminNews(me) : superNews(me);
  }

  /* ---------- Модальные окна ---------- */
  function newsById(id) {
    return Store.getNews().find(function (n) { return n.id === id; }) || null;
  }
  function openNewsModal(news, me) {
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
  function newsCenterAdmins(news) {
    try {
      return Store.getAdmins().filter(function (a) { return a.center_id === news.center_id; });
    } catch (e) { return []; }
  }
  function openApproveModal(news) {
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
  function openRevisionModal(news) {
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
  function openBonusModal(trainerId, trainerName) {
    const body = '<form data-form="bonusForm" data-trainer="' + trainerId + '">' +
      '<div class="pay-summary"><div class="pay-course">💰 Премия тренеру: ' + esc(trainerName) + '</div></div>' +
      '<div class="field"><label>Сумма, ₸</label><input class="input" type="number" name="amount" min="1" step="1000" value="10000" required></div>' +
      '<div class="field"><label>Основание</label><textarea class="input" name="reason" rows="2" maxlength="200" placeholder="Например: лучшие результаты учеников в месяце" required></textarea></div>' +
      '<p class="muted small">Запрос уйдёт на одобрение супер-админу.</p>' +
      '<div class="modal-actions"><button class="btn primary" type="submit">Отправить на одобрение</button><button class="btn ghost" type="button" data-action="closeModal">Отмена</button></div></form>';
    openModal('Предложить премию', body);
  }
  function openAdminModal() {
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
  function openUserDetailModal(userId) {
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
  function attendanceModalHtml() {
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
  function openAttendanceModal(courseId, date) {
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

  /* ==PAGES== */
  /* ---------- действия ---------- */
  actions.toggleDrawer = function () { drawerOpen = true; render(); };
  actions.closeDrawer = function () { drawerOpen = false; render(); };
  actions.modalBackdrop = function (t, e) { if (e.target === t) closeModal(); };
  actions.closeModal = function () { closeModal(); };
  actions.logout = function () {
    Store.logout(); ps.loginNeed2fa = false; ps.fill = null; ps.activeChatId = null; ps.scheduleWeek = null;
    pendingMedia = null; lastRoute = null; drawerOpen = false;
    if (location.hash && location.hash !== '#/') location.hash = '#/home';
    render();
  };
  actions.fillLogin = function (t) { ps.fill = { login: t.dataset.login, pass: t.dataset.pass }; renderLogin(); };
  actions.cancel2fa = function () { ps.loginNeed2fa = false; ps.twofaCode = ''; renderLogin(); };
  actions.resetDemo = function () {
    openConfirm('Сбросить демо-данные к начальному состоянию? Все внесённые изменения исчезнут.', 'confirmReset', {});
  };
  actions.confirmReset = function () { closeModal(); Store.resetDemo(); ps.loginNeed2fa = false; renderLogin(); toast('Демо-данные сброшены', 'success'); };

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

  actions.newCourse = function () { openCourseModal(null, Store.session()); };
  actions.editCourse = function (t) {
    const me = Store.session();
    const c = Store.getCourses({ centerId: me.role === 'super_admin' ? undefined : undefined }).find(function (x) { return x.id === t.dataset.id; });
    if (!c) { toast('Курс не найден', 'error'); return; }
    openCourseModal(c, me);
  };
  actions.book = function (t) {
    const me = Store.session();
    if (me.role === 'student' && me.age != null && me.age < 15) { toast('Запись и оплата для учеников младше 15 лет — через родителя', 'error'); return; }
    openPayModal(t.dataset.id, null);
  };
  actions.bookTrial = function (t) {
    const me = Store.session();
    if (me.role === 'student' && me.age != null && me.age < 15) { toast('Запись и оплата для учеников младше 15 лет — через родителя', 'error'); return; }
    const sel = modalRoot.querySelector('[name="studentId"]');
    const res = Store.startEnrollment({ courseId: t.dataset.id, studentId: sel ? sel.value : undefined, trial: true });
    closeModal();
    toast('Пробное занятие назначено на ' + dateShort(res.enrollment.trialDate) + '. Оно уже в расписании.', 'success');
    render();
  };
  actions.payExisting = function (t) { openPayModal(t.dataset.course, t.dataset.enrollment); };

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

  actions.newChat = function () {
    const cands = Store.getChatCandidates();
    const body = '<form data-form="newChatForm">' +
      '<div class="field"><label>Кому написать</label><select class="input" name="userId" required>' + cands.map(function (c) {
        return '<option value="' + c.id + '">' + esc(c.name) + ' — ' + esc(c.roleLabel) + ' · ' + esc(c.centerName) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="modal-actions"><button class="btn primary" type="submit">Начать чат</button><button class="btn ghost" type="button" data-action="closeModal">Отмена</button></div></form>';
    openModal('Новый чат', body);
  };
  actions.openChat = function (t) {
    ps.activeChatId = t.dataset.id;
    if (currentRoute() === 'chats') render(); else location.hash = '#/chats';
  };
  actions.backToChats = function () { ps.activeChatId = null; render(); };
  actions.clearMedia = function () { pendingMedia = null; const el = document.querySelector('.file-name'); if (el) el.innerHTML = ''; };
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

  /* ---------- формы ---------- */
  forms.login = function (f) {
    const res = Store.login(fv(f, 'login'), fv(f, 'password'));
    if (res.need2fa) { ps.loginNeed2fa = true; ps.twofaCode = res.code; ps.loginUser = res.user; renderLogin(); return; }
    ps.loginNeed2fa = false; ps.fill = null; ps.twofaCode = '';
    toast('Добро пожаловать, ' + firstName(res.user.name) + '!', 'success');
    if (location.hash && location.hash !== '#/' && isRouteAllowed(currentRoute(), res.user.role)) render();
    else location.hash = '#/home';
  };
  forms.twofa = function (f) {
    const u = Store.verify2fa(fv(f, 'code'));
    ps.loginNeed2fa = false; ps.twofaCode = ''; ps.fill = null;
    toast('Добро пожаловать, ' + firstName(u.name) + '!', 'success');
    if (location.hash && location.hash !== '#/' && isRouteAllowed(currentRoute(), u.role)) render();
    else location.hash = '#/home';
  };
  forms.payForm = function (f) {
    const me = Store.session();
    const errEl = f.querySelector('[data-role="payError"]');
    try {
      const card = { number: fv(f, 'number'), expiry: fv(f, 'expiry'), cvc: fv(f, 'cvc'), holder: fv(f, 'holder') };
      let eid = f.dataset.enrollment || '';
      if (!eid) {
        const sel = f.querySelector('[name="studentId"]');
        const res = Store.startEnrollment({ courseId: f.dataset.course, studentId: sel ? sel.value : undefined, trial: false });
        eid = res.enrollment.id;
      }
      const p = Store.payEnrollment({ enrollmentId: eid, card: card });
      closeModal();
      toast('Оплата прошла: ' + H.fmtSum(p.amount) + '. Курс в расписании!', 'success');
      render();
    } catch (err) {
      if (errEl) errEl.textContent = err.message || String(err);
      else toast(err.message || String(err), 'error');
    }
  };
  forms.courseForm = function (f) {
    const days = [];
    f.querySelectorAll('input[name="days"]:checked').forEach(function (cb) { days.push(Number(cb.value)); });
    const cert = f.querySelector('[name="certificate"]');
    const trial = f.querySelector('[name="trial"]');
    Store.saveCourse({
      id: f.dataset.id || undefined, center_id: f.dataset.centerId, title: fv(f, 'title'), desc: fv(f, 'desc'),
      emoji: fv(f, 'emoji'), image: fv(f, 'image'), program: fv(f, 'program'), price: fv(f, 'price'),
      lessonsPerMonth: fv(f, 'lessonsPerMonth'), durationMonths: fv(f, 'durationMonths'), seatsTotal: fv(f, 'seatsTotal'),
      time: fv(f, 'time'), trainer_id: fv(f, 'trainer_id') || null, days: days,
      certificate: !!(cert && cert.checked), trial: !!(trial && trial.checked)
    });
    closeModal(); toast('Курс сохранён', 'success'); render();
  };
  forms.attendanceForm = function () {
    if (!ps.att) return;
    Store.saveAttendance({ courseId: ps.att.courseId, date: ps.att.date, marks: ps.att.draft });
    closeModal(); toast('Посещаемость сохранена', 'success'); render();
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
    render();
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
    render();
  };
  forms.revisionForm = function (f) {
    Store.reviewNews({ id: f.dataset.id, approve: false, comment: fv(f, 'comment'), adminId: fv(f, 'adminId') });
    closeModal(); toast('Новость возвращена на доработку админу', 'success'); render();
  };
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
  forms.postForm = function (f) {
    const centerSel = f.querySelector('[name="centerId"]');
    let media = ''; let mediaType = null;
    if (pendingMedia) { media = pendingMedia.data; mediaType = pendingMedia.type; }
    Store.addPost({ text: fv(f, 'text'), media: media, mediaType: mediaType, centerId: centerSel ? centerSel.value : undefined });
    pendingMedia = null;
    toast('Публикация добавлена', 'success'); render();
  };
  forms.commentForm = function (f) {
    Store.addComment({ postId: f.dataset.post, text: fv(f, 'text') });
    render();
  };
  forms.editPostForm = function (f) {
    Store.updatePost({ postId: f.dataset.id, text: fv(f, 'text') });
    closeModal(); toast('Публикация обновлена', 'success'); render();
  };
  forms.messageForm = function (f) {
    Store.sendMessage({ chatId: f.dataset.chat, text: fv(f, 'text') });
    ps.activeChatId = f.dataset.chat;
    render();
  };
  forms.newChatForm = function (f) {
    const chat = Store.startChat(fv(f, 'userId'));
    ps.activeChatId = chat.id;
    closeModal();
    if (currentRoute() === 'chats') render(); else location.hash = '#/chats';
  };

  /* ---------- изменения полей ---------- */
  changes.postFile = function (el) {
    const file = el.files && el.files[0];
    if (!file) return;
    if (file.size > 800 * 1024) { toast('Файл слишком большой (до 800 КБ для демо)', 'error'); el.value = ''; return; }
    const reader = new FileReader();
    reader.onload = function () {
      pendingMedia = { name: file.name, data: reader.result, type: file.type.indexOf('video') === 0 ? 'video' : 'image' };
      const nameEl = document.querySelector('.file-name');
      if (nameEl) nameEl.innerHTML = esc(file.name) + ' <button type="button" class="btn xs ghost" data-action="clearMedia">✕</button>';
    };
    reader.readAsDataURL(file);
  };
  changes.scheduleCenter = function (el) { ps.scheduleCenter = el.value; render(); };
  changes.coursesCenter = function (el) { ps.coursesCenter = el.value; render(); };
  changes.courseCenter = function (el) { ps.courseCenter = el.value; openCourseModal(null, Store.session()); };
  changes.financeMonth = function (el) { ps.financeMonth = el.value; render(); };
  changes.financeCenter = function (el) { ps.financeCenter = el.value; render(); };
  changes.peopleCenter = function (el) { ps.peopleCenter = el.value; render(); };
  changes.peopleRole = function (el) { ps.peopleRole = el.value; render(); };
  changes.achCenter = function (el) { ps.achCenter = el.value; render(); };
  changes.awardCenter = function (el) { ps.awardCenter = el.value; openAwardModal(); };
  changes.reviewMode = function (el) {
    const f = el.closest('form'); if (!f) return;
    const mode = el.value;
    f.querySelectorAll('.review-block').forEach(function (b) { b.hidden = b.dataset.mode !== mode; });
  };

  /* ==ACTIONS== */

  /* ---------- глобальные обработчики ---------- */
  document.addEventListener('click', function (e) {
    const t = e.target.closest('[data-action]');
    if (!t) return;
    const fn = actions[t.dataset.action];
    if (!fn) return;
    e.preventDefault();
    try { fn(t, e); } catch (err) { toast(err && err.message ? err.message : String(err), 'error'); }
  });
  document.addEventListener('submit', function (e) {
    const f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    const fn = forms[f.dataset.form];
    if (!fn) return;
    try { fn(f, e); } catch (err) { toast(err && err.message ? err.message : String(err), 'error'); }
  });
  document.addEventListener('change', function (e) {
    const el = e.target.closest('[data-change]');
    if (!el) return;
    const fn = changes[el.dataset.change];
    if (!fn) return;
    try { fn(el, e); } catch (err) { toast(err && err.message ? err.message : String(err), 'error'); }
  });
  document.addEventListener('input', function (e) {
    const el = e.target.closest('[data-input]');
    if (!el) return;
    if (el.dataset.input === 'card') {
      el.value = el.value.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');
    } else if (el.dataset.input === 'exp') {
      const v = el.value.replace(/\D/g, '').slice(0, 4);
      el.value = v.length > 2 ? v.slice(0, 2) + '/' + v.slice(2) : v;
    } else if (el.dataset.input === 'cvc') {
      el.value = el.value.replace(/\D/g, '').slice(0, 3);
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (modalRoot.innerHTML) closeModal(); }
  });
  window.addEventListener('hashchange', function () { drawerOpen = false; render(); });

  render();
})();
