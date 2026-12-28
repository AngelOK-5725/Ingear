/**
 * Каркас приложения: сайдбар, топбар, render().
 */
import { centerNameOf, closeModal, dateShort, esc, initials, tipOfDay, todayStr } from './dom.js';
import { renderLogin } from './login.js';
import { app } from './roots.js';
import { afterRender, allowedNav, currentRoute, isRouteAllowed, navBadges, navLabel, pageHtml, pageTitle, subtitleFor } from './router.js';
import { actions, ui } from './state.js';
import { H, Store } from './store.js';

export function render() {
  const me = Store.session();
  if (!me) { closeModal(); renderLogin(); return; }
  try { ui.centersCache = Store.getCenters(); } catch (e) { ui.centersCache = []; }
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
  app.innerHTML = '<div class="layout ' + (ui.drawerOpen ? 'drawer-open' : '') + '">' +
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
  if (route === ui.lastRoute) window.scrollTo(0, scrollY);
  ui.lastRoute = route;
  afterRender(route);
}
actions.toggleDrawer = function () { ui.drawerOpen = true; render(); };
actions.closeDrawer = function () { ui.drawerOpen = false; render(); };
actions.modalBackdrop = function (t, e) { if (e.target === t) closeModal(); };
actions.closeModal = function () { closeModal(); };
