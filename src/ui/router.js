/**
 * Правила маршрутов и значки навигации.
 */
import { NAV, ROUTE_TITLES } from './config.js';
import { centerNameOf, esc } from './dom.js';
import { homePage } from './pages/home.js';
import { schedulePage } from './pages/schedule.js';
import { coursesPage } from './pages/courses.js';
import { peoplePage } from './pages/people.js';
import { profilePage } from './pages/profile.js';
import { financePage } from './pages/finance.js';
import { newsPage } from './pages/news.js';
import { chatsPage } from './pages/chats.js';
import { achievementsPage } from './pages/achievements.js';
import { H, Store } from './store.js';

export function isRouteAllowed(route, role) {
  const item = NAV.find(function (n) { return n.id === route; });
  return !!(item && item.roles.indexOf(role) !== -1);
}
export function currentRoute() {
  let h = '';
  try { h = location.hash.replace(/^#\/?/, ''); } catch (e) { h = ''; }
  return NAV.some(function (n) { return n.id === h; }) ? h : 'home';
}
export function allowedNav(role) { return NAV.filter(function (n) { return n.roles.indexOf(role) !== -1; }); }
export function navLabel(item, me) {
  if (item.id === 'people') return me.role === 'trainer' ? 'Мои ученики' : me.role === 'admin' ? 'Ученики' : 'Люди';
  return item.label;
}
export function pageTitle(route, me) {
  if (route === 'people') return me.role === 'trainer' ? 'Мои ученики' : me.role === 'admin' ? 'Ученики и тренеры центра' : 'Пользователи системы';
  if (route === 'finance') return me.role === 'super_admin' ? 'Финансы · все центры' : 'Финансы центра';
  return ROUTE_TITLES[route] || 'InGear';
}
export function subtitleFor(route, me) {
  const center = me.center_id ? centerNameOf(me.center_id) : 'Все центры системы';
  if (me.role === 'super_admin') return 'Супер-админ (owner_system) · ' + center;
  return H.ROLE_LABELS[me.role] + ' · ' + center;
}
export function navBadges(me) {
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
export function afterRender(route) {
  if (route === 'chats') {
    const m = document.querySelector('.chat-messages');
    if (m) m.scrollTop = m.scrollHeight;
  }
}

/* ---------- выбор страницы по маршруту ---------- */
const PAGES = {
  home: homePage,
  schedule: schedulePage,
  courses: coursesPage,
  people: peoplePage,
  finance: financePage,
  news: newsPage,
  chats: chatsPage,
  achievements: achievementsPage,
  profile: profilePage
};

/** HTML текущей страницы. Ошибка страницы показывается в карточке, каркас остаётся. */
export function pageHtml(route, me) {
  const page = PAGES[route];
  if (!page) return '';
  try {
    return page(me);
  } catch (e) {
    return '<div class="card empty">Ошибка: ' + esc(e && e.message ? e.message : e) + '</div>';
  }
}
