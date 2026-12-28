/**
 * Константы интерфейса: навигация, заголовки, советы.
 */

export const SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
export const ROUTE_TITLES = { home: 'Главная', schedule: 'Расписание', courses: 'Курсы', people: 'Ученики и люди', finance: 'Финансы', news: 'Новости', chats: 'Чаты', achievements: 'Достижения', profile: 'Профиль' };
export const NAV = [
  { id: 'home', label: 'Главная', icon: '🏠', roles: ['student', 'parent', 'trainer', 'admin', 'super_admin'] },
  { id: 'schedule', label: 'Расписание', icon: '📅', roles: ['student', 'parent', 'trainer', 'admin', 'super_admin'] },
  { id: 'courses', label: 'Курсы', icon: '📚', roles: ['student', 'parent', 'trainer', 'admin', 'super_admin'] },
  { id: 'people', label: 'Люди', icon: '👥', roles: ['trainer', 'admin', 'super_admin'] },
  { id: 'finance', label: 'Финансы', icon: '💰', roles: ['admin', 'super_admin'] },
  { id: 'news', label: 'Новости', icon: '📰', roles: ['student', 'parent', 'trainer', 'admin', 'super_admin'] },
  { id: 'chats', label: 'Чаты', icon: '💬', roles: ['student', 'parent', 'trainer', 'admin', 'super_admin'] },
  { id: 'achievements', label: 'Достижения', icon: '🏆', roles: ['student', 'parent', 'trainer', 'admin', 'super_admin'] },
  { id: 'profile', label: 'Профиль', icon: '👤', roles: ['student', 'parent', 'trainer', 'admin', 'super_admin'] }
];
export const TIPS = [
  'Пробное занятие бесплатное — запишитесь из каталога курсов.',
  'Оплатите месяц — и курс сразу появится в расписании.',
  'Загляните в достижения: там все победы учеников.',
  'Публикуйте фото с занятий на Главной — это видят все.',
  'Новости центра всегда доступны на странице «Новости».'
];
