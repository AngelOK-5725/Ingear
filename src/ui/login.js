/**
 * Экран входа и 2FA.
 */
import { closeModal, esc, firstName, fv, openConfirm, toast } from './dom.js';
import { app } from './roots.js';
import { currentRoute, isRouteAllowed } from './router.js';
import { actions, forms, ps, render, ui } from './state.js';
import { Store } from './store.js';

/* ---------- вход ---------- */
export const DEMO = [
  ['Владелец (супер-админ)', 'owner', 'owner'],
  ['Админ · InGear Алматы', 'admin', 'admin'],
  ['Админ · InGear Астана', 'admin2', 'admin2'],
  ['Тренер · InGear Алматы', 'trainer', 'trainer'],
  ['Ученик (16 лет)', 'student', 'student'],
  ['Родитель', 'parent', 'parent'],
  ['Ученик (11 лет, оплата через родителя)', 'child', 'child']
];
export function renderLogin() {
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
actions.logout = function () {
  Store.logout(); ps.loginNeed2fa = false; ps.fill = null; ps.activeChatId = null; ps.scheduleWeek = null;
  ui.pendingMedia = null; ui.lastRoute = null; ui.drawerOpen = false;
  if (location.hash && location.hash !== '#/') location.hash = '#/home';
};
actions.fillLogin = function (t) { ps.fill = { login: t.dataset.login, pass: t.dataset.pass }; renderLogin(); };
actions.cancel2fa = function () { ps.loginNeed2fa = false; ps.twofaCode = ''; renderLogin(); };
actions.resetDemo = function () {
  openConfirm('Сбросить демо-данные к начальному состоянию? Все внесённые изменения исчезнут.', 'confirmReset', {});
};
actions.confirmReset = function () { closeModal(); Store.resetDemo(); ps.loginNeed2fa = false; renderLogin(); toast('Демо-данные сброшены', 'success'); };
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
