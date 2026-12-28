/**
 * Состояние интерфейса и реестры обработчиков.
 * Каждый модуль страницы сам добавляет свои действия в actions / forms / changes.
 */

/** Параметры экранов (выбранная неделя, месяц, вкладка и т. д.). */
export const ps = {
  fill: null, loginNeed2fa: false, twofaCode: '', loginUser: null,
  scheduleWeek: null, scheduleCenter: '',
  financeMonth: '', financeCenter: '',
  coursesCenter: '', courseCenter: null,
  peopleTabAdmin: 'students', peopleTabSuper: 'users', peopleRole: 'all', peopleCenter: '',
  activeChatId: null, newsCenter: '', achCenter: '', awardCenter: 'c1', postCenter: '',
  att: null
};

/** Мелкое состояние каркаса: ящик, черновик файла, кэш центров, прошлый маршрут. */
export const ui = {
  drawerOpen: false,
  pendingMedia: null,
  centersCache: [],
  lastRoute: null
};

/** Обработчики data-action="..." */
export const actions = {};
/** Обработчики отправки форм data-form="..." */
export const forms = {};
/** Обработчики data-change="..." */
export const changes = {};

let renderImpl = null;

/** Связать ленивую render() с реализацией из shell.js (вызывается один раз при старте). */
export function setRender(fn) {
  renderImpl = fn;
}

/** Перерисовать текущий экран. */
export function render() {
  if (renderImpl) renderImpl();
}
