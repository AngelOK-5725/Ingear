/* InGear Store — данные и «серверная» проверка прав (RBAC) для демо-версии.
   Все методы проверяют роль и center_id на «сервере», UI-скрытие кнопок — только удобство. */
window.InGearStore = (function () {
  'use strict';

  const LS_KEY = 'ingear_db_v1';
  const SESSION_KEY = 'ingear_session_v1';
  const ONLINE_MS = 5 * 60 * 1000;
  const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const ROLE_LABELS = { student: 'Ученик', parent: 'Родитель', trainer: 'Тренер', admin: 'Админ', super_admin: 'Супер-админ' };
  const NEWS_STATUS = { draft: 'Черновик', pending_review: 'На одобрении', needs_revision: 'На доработку', approved: 'Одобрено', published: 'Опубликовано' };
  const CARD_ROLES = ['student', 'parent'];

  let db = null;
  let pending2fa = null;

  /* ---------- утилиты ---------- */
  function fail(msg) { throw new Error(msg); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function ymOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function parseYmd(s) { const p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function startOfWeek(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); return x; }
  function monthLabel(ym) { const p = ym.split('-').map(Number); return MONTHS[p[1] - 1] + ' ' + p[0]; }
  function shortMonth(m) { return ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'][m]; }
  function fmtDate(iso) { const d = new Date(iso); return pad(d.getDate()) + ' ' + shortMonth(d.getMonth()) + ' ' + d.getFullYear(); }
  function fmtDateTime(iso) { const d = new Date(iso); return fmtDate(iso) + ', ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function fmtSum(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₸'; }
  function timeAgo(iso) {
    if (!iso) return '';
    const diff = Date.now() - new Date(iso).getTime();
    if (diff < 60000) return 'только что';
    if (diff < 3600000) return Math.floor(diff / 60000) + ' мин назад';
    if (diff < 86400000) return Math.floor(diff / 3600000) + ' ч назад';
    if (diff < 7 * 86400000) return Math.floor(diff / 86400000) + ' дн назад';
    return fmtDate(iso);
  }
  let seq = 0;
  function nid(p) { seq += 1; return p + '_' + Date.now().toString(36) + seq.toString(36) + Math.floor(Math.random() * 1296).toString(36); }
  function nextOccurrence(course, from) {
    for (let i = 0; i < 21; i++) { const d = addDays(from, i); if (course.days.indexOf((d.getDay() + 6) % 7) !== -1) return d; }
    return null;
  }

  /* ---------- демо-данные ---------- */
  function seed() {
    const now = new Date();
    const isoMinAgo = function (m) { return new Date(now.getTime() - m * 60000).toISOString(); };
    const isoDaysAgo = function (n) { return new Date(now.getTime() - n * 86400000).toISOString(); };
    const isoInDays = function (n) { return new Date(now.getTime() + n * 86400000).toISOString(); };
    const cur = ymOf(now);
    const prev1 = ymOf(new Date(now.getFullYear(), now.getMonth() - 1, 15));
    const prev2 = ymOf(new Date(now.getFullYear(), now.getMonth() - 2, 15));
    const payDate = function (month) {
      if (month === cur) return isoDaysAgo(2);
      const p = month.split('-').map(Number);
      return new Date(p[0], p[1] - 1, 5, 12, 0).toISOString();
    };
    const monthDay = function (month, day, h) {
      const p = month.split('-').map(Number);
      return new Date(p[0], p[1] - 1, day, h || 10, 0).toISOString();
    };

    const centers = [
      { id: 'c1', name: 'InGear Алматы', address: 'ул. Абая 123, Алматы' },
      { id: 'c2', name: 'InGear Астана', address: 'пр. Республики 45, Астана' }
    ];

    const U = function (id, login, pass, name, role, center, opts) {
      opts = opts || {};
      return {
        id: id, login: login, password: pass, name: name, role: role, center_id: center,
        age: opts.age == null ? null : opts.age, parent_id: opts.parent_id || null,
        phone: opts.phone || '', createdAt: opts.createdAt || isoDaysAgo(120),
        leftAt: opts.leftAt || null, lastSeen: opts.lastSeen || isoMinAgo(300)
      };
    };

    const users = [
      U('u_owner', 'owner', 'owner', 'Алексей Воронов', 'super_admin', null, { lastSeen: isoMinAgo(0), createdAt: '2025-09-01T09:00:00.000Z' }),
      U('u_admin1', 'admin', 'admin', 'Мария Соколова', 'admin', 'c1', { lastSeen: isoMinAgo(1), createdAt: '2025-10-01T09:00:00.000Z' }),
      U('u_admin2', 'admin2', 'admin2', 'Данияр Ахметов', 'admin', 'c2', { lastSeen: isoMinAgo(55), createdAt: '2025-11-15T09:00:00.000Z' }),
      U('u_trainer1', 'trainer', 'trainer', 'Игорь Петров', 'trainer', 'c1', { lastSeen: isoMinAgo(2), createdAt: '2025-10-05T09:00:00.000Z' }),
      U('u_trainer2', 'trainer2', 'trainer2', 'Айгуль Серикова', 'trainer', 'c1', { lastSeen: isoMinAgo(180), createdAt: '2025-10-10T09:00:00.000Z' }),
      U('u_trainer3', 'trainer3', 'trainer3', 'Сергей Волков', 'trainer', 'c1', { lastSeen: isoMinAgo(2000), createdAt: '2025-11-01T09:00:00.000Z' }),
      U('u_trainer4', 'trainer4', 'trainer4', 'Нурлан Беков', 'trainer', 'c2', { lastSeen: isoMinAgo(3), createdAt: '2025-11-20T09:00:00.000Z' }),
      U('u_student', 'student', 'student', 'Тимур Касымов', 'student', 'c1', { age: 16, lastSeen: isoMinAgo(0), createdAt: isoDaysAgo(110), phone: '+7 701 111 2233' }),
      U('u_parent', 'parent', 'parent', 'Елена Касымова', 'parent', 'c1', { lastSeen: isoMinAgo(4), createdAt: isoDaysAgo(110), phone: '+7 701 111 2200' }),
      U('u_child', 'child', 'child', 'Аня Касымова', 'student', 'c1', { age: 11, parent_id: 'u_parent', lastSeen: isoMinAgo(150), createdAt: isoDaysAgo(105) }),
      U('u_kirill', 'kirill', '1234', 'Кирилл Смирнов', 'student', 'c1', { age: 13, lastSeen: isoMinAgo(3), createdAt: isoDaysAgo(130) }),
      U('u_alisa', 'alisa', '1234', 'Алиса Нурова', 'student', 'c1', { age: 10, lastSeen: isoMinAgo(2), createdAt: isoDaysAgo(100) }),
      U('u_maxim', 'maxim', '1234', 'Максим Орлов', 'student', 'c1', { age: 17, lastSeen: isoMinAgo(300), createdAt: isoDaysAgo(95) }),
      U('u_sofia', 'sofia', '1234', 'София Ли', 'student', 'c1', { age: 14, lastSeen: isoMinAgo(400), createdAt: isoDaysAgo(90) }),
      U('u_artem', 'artem', '1234', 'Артём Баев', 'student', 'c1', { age: 9, lastSeen: isoMinAgo(260), createdAt: isoDaysAgo(70) }),
      U('u_new1', 'polina', '1234', 'Полина Гурова', 'student', 'c1', { age: 12, lastSeen: isoMinAgo(600), createdAt: isoDaysAgo(10) }),
      U('u_new2', 'roman', '1234', 'Роман Дьяков', 'student', 'c1', { age: 14, lastSeen: isoMinAgo(40), createdAt: isoDaysAgo(6) }),
      U('u_left1', 'oleg', '1234', 'Олег Зайцев', 'student', 'c1', { age: 15, lastSeen: isoDaysAgo(25), createdAt: isoDaysAgo(200), leftAt: isoDaysAgo(20) }),
      U('u_left2', 'vera', '1234', 'Вера Соколова', 'student', 'c1', { age: 12, lastSeen: isoDaysAgo(50), createdAt: isoDaysAgo(180), leftAt: isoDaysAgo(45) }),
      U('u_danil', 'danil', '1234', 'Данил Ким', 'student', 'c2', { age: 12, lastSeen: isoMinAgo(4), createdAt: isoDaysAgo(100) }),
      U('u_leyla', 'leyla', '1234', 'Лейла Ахмет', 'student', 'c2', { age: 15, lastSeen: isoMinAgo(420), createdAt: isoDaysAgo(90) }),
      U('u_egor', 'egor', '1234', 'Егор Титов', 'student', 'c2', { age: 16, lastSeen: isoMinAgo(1), createdAt: isoDaysAgo(85) }),
      U('u_new_c2', 'marat', '1234', 'Марат Оспанов', 'student', 'c2', { age: 13, lastSeen: isoMinAgo(700), createdAt: isoDaysAgo(8) }),
      U('u_left_c2', 'irina', '1234', 'Ирина Ким', 'student', 'c2', { age: 11, lastSeen: isoDaysAgo(30), createdAt: isoDaysAgo(150), leftAt: isoDaysAgo(15) })
    ];

    const courses = [
      {
        id: 'k1', center_id: 'c1', emoji: '🤖', image: '', title: 'LEGO-робототехника: уровень 1',
        desc: 'Первый шаг в робототехнике: собираем модели из LEGO, подключаем моторы и датчики, пишем первые программы.',
        program: ['Сборка базовых моделей', 'Моторы и датчики', 'Первая программа для робота', 'Мини-проект и защита'],
        price: 35000, lessonsPerMonth: 8, durationMonths: 9, certificate: true, trial: true,
        days: [0, 2], time: '16:00', seatsTotal: 6, trainer_id: 'u_trainer1', active: true
      },
      {
        id: 'k2', center_id: 'c1', emoji: '🎮', image: '', title: 'Scratch: первые программы',
        desc: 'Программирование в игровой форме: мультфильмы, игры и простые алгоритмы на Scratch.',
        program: ['Знакомство со Scratch', 'Циклы и условия', 'Своя мини-игра', 'Защита проекта'],
        price: 32000, lessonsPerMonth: 8, durationMonths: 6, certificate: true, trial: true,
        days: [1, 3], time: '17:00', seatsTotal: 5, trainer_id: 'u_trainer2', active: true
      },
      {
        id: 'k3', center_id: 'c1', emoji: '⚡', image: '', title: 'Arduino и электроника',
        desc: 'Учимся читать схемы, собирать устройства на Arduino и управлять ими кодом.',
        program: ['Основы электричества', 'Схемы и макетная плата', 'Датчики и светодиоды', 'Умное устройство своими руками'],
        price: 40000, lessonsPerMonth: 8, durationMonths: 8, certificate: true, trial: true,
        days: [0, 4], time: '18:00', seatsTotal: 4, trainer_id: 'u_trainer1', active: true
      },
      {
        id: 'k4', center_id: 'c1', emoji: '🐍', image: '', title: 'Python для юных инженеров',
        desc: 'Первый текстовый язык программирования: от простых скриптов до управления роботом.',
        program: ['Переменные и циклы', 'Функции и списки', 'Мини-боты на Python', 'Итоговый проект'],
        price: 42000, lessonsPerMonth: 8, durationMonths: 9, certificate: true, trial: false,
        days: [2, 5], time: '15:00', seatsTotal: 8, trainer_id: 'u_trainer3', active: true
      },
      {
        id: 'k5', center_id: 'c1', emoji: '🏆', image: '', title: 'Соревновательная робототехника',
        desc: 'Подготовка к турнирам: трассы, задания на скорость и точность, командная работа.',
        program: ['Регламенты соревнований', 'Трассы и препятствия', 'Оптимизация программы', 'Тренировочные заезды'],
        price: 45000, lessonsPerMonth: 4, durationMonths: 6, certificate: true, trial: false,
        days: [5], time: '11:00', seatsTotal: 4, trainer_id: 'u_trainer1', active: true
      },
      {
        id: 'k6', center_id: 'c2', emoji: '🤖', image: '', title: 'LEGO-робототехника: уровень 1',
        desc: 'Первый шаг в робототехнике: собираем модели из LEGO, подключаем моторы и датчики.',
        program: ['Сборка базовых моделей', 'Моторы и датчики', 'Первая программа', 'Мини-проект'],
        price: 32000, lessonsPerMonth: 8, durationMonths: 9, certificate: true, trial: true,
        days: [0, 2], time: '16:00', seatsTotal: 6, trainer_id: 'u_trainer4', active: true
      },
      {
        id: 'k7', center_id: 'c2', emoji: '🖨️', image: '', title: '3D-моделирование и печать',
        desc: 'Проектируем детали в 3D-редакторе и печатаем их на 3D-принтере.',
        program: ['Основы 3D-моделирования', 'Подготовка модели к печати', 'Печать и постобработка', 'Свой проект'],
        price: 38000, lessonsPerMonth: 8, durationMonths: 7, certificate: true, trial: true,
        days: [1, 3], time: '16:00', seatsTotal: 5, trainer_id: 'u_trainer4', active: true
      }
    ];

    const enrollments = [];
    const payments = [];
    let ec = 0;
    const enrollSpec = [
      ['u_student', 'k1', 'c1', 'u_student', [cur, prev1, prev2]],
      ['u_student', 'k3', 'c1', 'u_student', [cur, prev1]],
      ['u_child', 'k2', 'c1', 'u_parent', [cur, prev1, prev2]],
      ['u_kirill', 'k1', 'c1', 'u_kirill', [cur, prev1]],
      ['u_alisa', 'k1', 'c1', 'u_alisa', [cur, prev1]],
      ['u_maxim', 'k3', 'c1', 'u_maxim', [cur]],
      ['u_sofia', 'k4', 'c1', 'u_sofia', [cur, prev1]],
      ['u_artem', 'k2', 'c1', 'u_artem', [cur]],
      ['u_danil', 'k6', 'c2', 'u_danil', [cur, prev1]],
      ['u_leyla', 'k6', 'c2', 'u_leyla', [cur]],
      ['u_egor', 'k7', 'c2', 'u_egor', [cur, prev1]],
      ['u_egor', 'k6', 'c2', 'u_egor', [cur]]
    ];
    enrollSpec.forEach(function (spec) {
      ec += 1;
      const eid = 'e' + ec;
      enrollments.push({
        id: eid, user_id: spec[0], course_id: spec[1], center_id: spec[2], status: 'active',
        payer_id: spec[3], trialDate: null, createdAt: monthDay(prev2, 1, 9)
      });
      const course = courses.find(function (c) { return c.id === spec[1]; });
      spec[4].forEach(function (month, i) {
        payments.push({
          id: 'p' + (payments.length + 1), enrollment_id: eid, student_id: spec[0], payer_id: spec[3],
          course_id: spec[1], center_id: spec[2], amount: course.price, month: month,
          date: payDate(month === cur ? month : month), method: 'card'
        });
      });
    });

    // пробное занятие и заявка «ожидает оплаты» у Тимура
    const k2 = courses.find(function (c) { return c.id === 'k2'; });
    const nextTrial = nextOccurrence(k2, addDays(now, 1));
    enrollments.push({
      id: 'e_trial', user_id: 'u_student', course_id: 'k2', center_id: 'c1', status: 'trial',
      payer_id: 'u_student', trialDate: ymd(nextTrial), createdAt: isoDaysAgo(1)
    });
    enrollments.push({
      id: 'e_pending', user_id: 'u_student', course_id: 'k5', center_id: 'c1', status: 'pending_payment',
      payer_id: 'u_student', trialDate: null, createdAt: isoDaysAgo(1)
    });

    const achievements = [
      { id: 'a1', user_id: 'u_student', center_id: 'c1', title: 'Первый собранный робот', desc: 'Собрал и запрограммировал робота-вездехода', by: 'u_trainer1', date: isoDaysAgo(20) },
      { id: 'a2', user_id: 'u_student', center_id: 'c1', title: 'Призёр мини-олимпиады', desc: '2 место среди групп первого уровня', by: 'u_trainer1', date: isoDaysAgo(6) },
      { id: 'a3', user_id: 'u_kirill', center_id: 'c1', title: 'Лучший чертёж', desc: 'Самая точная схема механизма', by: 'u_trainer2', date: isoDaysAgo(12) },
      { id: 'a4', user_id: 'u_alisa', center_id: 'c1', title: 'Самая аккуратная сборка', desc: 'Ни одного потерянного винта', by: 'u_trainer2', date: isoDaysAgo(15) },
      { id: 'a5', user_id: 'u_sofia', center_id: 'c1', title: 'Идея для стартапа', desc: 'Придумала умную кормушку для животных', by: 'u_trainer3', date: isoDaysAgo(9) },
      { id: 'a6', user_id: 'u_child', center_id: 'c1', title: 'Лучший проект месяца', desc: 'Мультфильм на Scratch про робота-динозавра', by: 'u_trainer2', date: isoDaysAgo(4) },
      { id: 'a7', user_id: 'u_artem', center_id: 'c1', title: 'Быстрый старт', desc: 'Освоил Scratch за первую неделю', by: 'u_trainer1', date: isoDaysAgo(18) },
      { id: 'a8', user_id: 'u_kirill', center_id: 'c1', title: 'Наставник для новичков', desc: 'Помог новым ученикам на первом занятии', by: 'u_trainer1', date: isoDaysAgo(3) },
      { id: 'a9', user_id: 'u_danil', center_id: 'c2', title: 'Первая программа', desc: 'Робот поехал по линии', by: 'u_trainer4', date: isoDaysAgo(8) },
      { id: 'a10', user_id: 'u_egor', center_id: 'c2', title: 'Победитель турнира', desc: '1 место на локальном турнире', by: 'u_trainer4', date: isoDaysAgo(2) },
      { id: 'a11', user_id: 'u_leyla', center_id: 'c2', title: 'Творческий проект', desc: 'Напечатала модель своего робота', by: 'u_trainer4', date: isoDaysAgo(14) }
    ];

    const posts = [
      {
        id: 'p1', user_id: 'u_admin1', center_id: 'c1',
        text: 'Новый семестр стартует в январе! Места в группах уже открыты — успейте записаться 🌲',
        media: 'assets/img/mailo.png', mediaType: 'image', at: isoDaysAgo(2),
        comments: [
          { id: 'c1', user_id: 'u_student', text: 'Круто! А LEGO уровень 2 будет?', at: isoDaysAgo(1.5) },
          { id: 'c2', user_id: 'u_admin1', text: 'Да, с февраля!', at: isoDaysAgo(1.4) }
        ]
      },
      {
        id: 'p2', user_id: 'u_student', center_id: 'c1',
        text: 'Мой робот наконец проехал полосу препятствий без ошибок! 🤖',
        media: 'assets/img/маскот-InGear.jpg', mediaType: 'image', at: isoDaysAgo(1),
        comments: [{ id: 'c3', user_id: 'u_trainer1', text: 'Отличная работа, Тимур!', at: isoDaysAgo(0.9) }]
      },
      {
        id: 'p3', user_id: 'u_trainer1', center_id: 'c1',
        text: 'Поздравляю команду с удачным выступлением на городской олимпиаде 🏆',
        media: '', mediaType: null, at: isoDaysAgo(5), comments: []
      },
      {
        id: 'p4', user_id: 'u_admin2', center_id: 'c2',
        text: 'В Астане открылась новая группа по 3D-моделированию и печати.',
        media: '', mediaType: null, at: isoDaysAgo(3), comments: []
      }
    ];

    const news = [
      {
        id: 'n1', center_id: 'c1', title: 'Открыт набор на зимний семестр',
        body: 'С 15 января стартуют новые группы по LEGO-робототехнике, Arduino и Scratch. Количество мест ограничено — запись открыта в личном кабинете.',
        status: 'published', author_id: 'u_admin1', reviewer_id: 'u_owner', reviewComment: '',
        admin_id: null, publisher_id: 'u_admin1', publishAt: null, instruction: '',
        publishedBy: 'u_admin1', publishedAt: isoDaysAgo(2), createdAt: isoDaysAgo(4), updatedAt: isoDaysAgo(2)
      },
      {
        id: 'n2', center_id: 'c1', title: 'Наша команда на городской олимпиаде',
        body: 'Ученики InGear Алматы выступили на городской олимпиаде по робототехнике и заняли призовые места в двух категориях. Поздравляем ребят и тренеров!',
        status: 'published', author_id: 'u_admin1', reviewer_id: 'u_owner', reviewComment: '',
        admin_id: null, publisher_id: 'u_admin1', publishAt: null, instruction: '',
        publishedBy: 'u_admin1', publishedAt: isoDaysAgo(20), createdAt: isoDaysAgo(22), updatedAt: isoDaysAgo(20)
      },
      {
        id: 'n3', center_id: 'c1', title: 'Новогодний мастер-класс',
        body: 'Приглашаем учеников и родителей на новогодний мастер-класс по сборке светящегося робота. Участие бесплатное, запись у администратора.',
        status: 'pending_review', author_id: 'u_admin1', reviewer_id: null, reviewComment: '',
        admin_id: null, publisher_id: null, publishAt: null, instruction: '',
        publishedBy: null, publishedAt: null, createdAt: isoDaysAgo(1), updatedAt: isoDaysAgo(1)
      },
      {
        id: 'n4', center_id: 'c1', title: 'Летний лагерь: как это было',
        body: 'Рассказываем о летнем лагере робототехники.',
        status: 'needs_revision', author_id: 'u_admin1', reviewer_id: 'u_owner',
        reviewComment: 'Добавьте расписание смен и стоимость путёвки.',
        admin_id: 'u_admin1', publisher_id: null, publishAt: null, instruction: '',
        publishedBy: null, publishedAt: null, createdAt: isoDaysAgo(5), updatedAt: isoDaysAgo(4)
      },
      {
        id: 'n5', center_id: 'c1', title: 'День открытых дверей',
        body: 'Черновик анонса дня открытых дверей. Нужно добавить дату и время.',
        status: 'draft', author_id: 'u_admin1', reviewer_id: null, reviewComment: '',
        admin_id: null, publisher_id: null, publishAt: null, instruction: '',
        publishedBy: null, publishedAt: null, createdAt: isoDaysAgo(3), updatedAt: isoDaysAgo(3)
      },
      {
        id: 'n6', center_id: 'c1', title: 'Итоги декабря',
        body: 'Подводим итоги месяца: 12 новых учеников, 2 призовых места на олимпиаде и 8 отличных проектов.',
        status: 'approved', author_id: 'u_admin1', reviewer_id: 'u_owner', reviewComment: '',
        admin_id: null, publisher_id: 'u_admin1', publishAt: isoDaysAgo(1), instruction: 'Проверьте список победителей перед публикацией.',
        publishedBy: null, publishedAt: null, createdAt: isoDaysAgo(2), updatedAt: isoDaysAgo(1)
      },
      {
        id: 'n7', center_id: 'c2', title: 'Набор в Астане',
        body: 'В филиале InGear Астана открыт набор на LEGO-робототехнику и 3D-моделирование. Ждём ребят от 8 до 16 лет.',
        status: 'published', author_id: 'u_admin2', reviewer_id: 'u_owner', reviewComment: '',
        admin_id: null, publisher_id: 'u_admin2', publishAt: null, instruction: '',
        publishedBy: 'u_admin2', publishedAt: isoDaysAgo(10), createdAt: isoDaysAgo(12), updatedAt: isoDaysAgo(10)
      },
      {
        id: 'n8', center_id: 'c2', title: 'Турнир роботов в Астане',
        body: 'В субботу пройдёт открытый турнир по робототехнике среди учеников филиала. Вход для зрителей свободный.',
        status: 'pending_review', author_id: 'u_admin2', reviewer_id: null, reviewComment: '',
        admin_id: null, publisher_id: null, publishAt: null, instruction: '',
        publishedBy: null, publishedAt: null, createdAt: isoDaysAgo(1), updatedAt: isoDaysAgo(1)
      }
    ];

    const chats = [
      {
        id: 'ch1', center_id: 'c1', members: ['u_student', 'u_parent'], messages: [
          { id: 'm1', user_id: 'u_parent', text: 'Не забудь сменную обувь на занятие', at: isoMinAgo(130) },
          { id: 'm2', user_id: 'u_student', text: 'Хорошо, мам 👍', at: isoMinAgo(120) }
        ]
      },
      {
        id: 'ch2', center_id: 'c1', members: ['u_student', 'u_trainer1'], messages: [
          { id: 'm3', user_id: 'u_trainer1', text: 'Тимур, не забудь доделать программу к среде', at: isoMinAgo(24 * 60) },
          { id: 'm4', user_id: 'u_student', text: 'Хорошо, Игорь Сергеевич!', at: isoMinAgo(23 * 60) }
        ]
      },
      {
        id: 'ch3', center_id: 'c1', members: ['u_parent', 'u_admin1'], messages: [
          { id: 'm5', user_id: 'u_parent', text: 'Здравствуйте! Можно перенести оплату за январь?', at: isoMinAgo(30) },
          { id: 'm6', user_id: 'u_admin1', text: 'Здравствуйте! Да, до 10 января.', at: isoMinAgo(25) }
        ]
      },
      {
        id: 'ch4', center_id: 'c2', members: ['u_danil', 'u_trainer4'], messages: [
          { id: 'm7', user_id: 'u_trainer4', text: 'Отличная работа на уроке!', at: isoMinAgo(300) }
        ]
      }
    ];

    const bonuses = [
      {
        id: 'b1', trainer_id: 'u_trainer1', center_id: 'c1', amount: 15000,
        reason: 'Лучшие результаты учеников в декабре', month: cur, status: 'pending',
        createdBy: 'u_admin1', decidedBy: null, createdAt: isoDaysAgo(1)
      },
      {
        id: 'b2', trainer_id: 'u_trainer2', center_id: 'c1', amount: 10000,
        reason: 'За организацию внутреннего турнира', month: prev1, status: 'approved',
        createdBy: 'u_admin1', decidedBy: 'u_owner', createdAt: monthDay(prev1, 20, 10)
      }
    ];

    const attendance = {};
    const ws = startOfWeek(now);
    const key = function (cid, d) { return cid + '|' + ymd(d); };
    attendance[key('k1', addDays(ws, 0))] = { u_student: 'present', u_kirill: 'present', u_alisa: 'absent' };
    if (addDays(ws, 2).getTime() <= now.getTime()) {
      attendance[key('k1', addDays(ws, 2))] = { u_student: 'present', u_kirill: 'absent', u_alisa: 'present' };
    }

    return { version: 1, centers: centers, users: users, courses: courses, enrollments: enrollments, payments: payments, achievements: achievements, posts: posts, news: news, chats: chats, bonuses: bonuses, attendance: attendance };
  }

  /* ---------- хранилище ---------- */
  function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(db)); } catch (e) { /* переполнение хранилища — не критично */ } }
  function init() {
    let ok = false;
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) { db = JSON.parse(raw); ok = db && db.version === 1; }
    } catch (e) { ok = false; }
    if (!ok) { db = seed(); save(); }
  }
  init();

  function getCenters() {
    auth();
    return db.centers.map(function (c) { return { id: c.id, name: c.name, address: c.address }; });
  }

  /* ---------- сессия и права ---------- */
  function currentUser() {
    let id = null;
    try { id = localStorage.getItem(SESSION_KEY); } catch (e) { return null; }
    if (!id) return null;
    const u = db.users.find(function (x) { return x.id === id; });
    if (!u || u.leftAt) return null;
    return u;
  }
  function auth() { const u = currentUser(); if (!u) fail('Нужно войти в систему'); return u; }
  function requireRole(u, roles) { if (roles.indexOf(u.role) === -1) fail('Недостаточно прав для этого действия'); }
  function requireCenter(u, centerId) {
    if (u.role === 'super_admin') return;
    if (!u.center_id || u.center_id !== centerId) fail('Нет доступа к данным другого центра');
  }
  function publicUser(u) {
    if (!u) return null;
    const copy = {};
    Object.keys(u).forEach(function (k) { if (k !== 'password') copy[k] = u[k]; });
    return copy;
  }
  function touch() {
    const u = currentUser(); if (!u) return;
    u.lastSeen = new Date().toISOString();
    save();
  }
  function login(loginName, password) {
    const name = String(loginName || '').trim().toLowerCase();
    const u = db.users.find(function (x) { return x.login.toLowerCase() === name; });
    if (!u || u.password !== password) fail('Неверный логин или пароль');
    if (u.leftAt) fail('Учётная запись деактивирована');
    if (u.role === 'super_admin') {
      pending2fa = { userId: u.id, code: '246810' };
      return { need2fa: true, code: pending2fa.code, user: publicUser(u) };
    }
    localStorage.setItem(SESSION_KEY, u.id);
    touch();
    return { need2fa: false, user: publicUser(u) };
  }
  function verify2fa(code) {
    if (!pending2fa) fail('Подтверждение входа истекло, попробуйте снова');
    if (String(code || '').trim() !== pending2fa.code) fail('Неверный код подтверждения');
    const u = db.users.find(function (x) { return x.id === pending2fa.userId; });
    pending2fa = null;
    localStorage.setItem(SESSION_KEY, u.id);
    touch();
    return publicUser(u);
  }
  function logout() { try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* noop */ } pending2fa = null; }
  function resetDemo() { db = seed(); save(); logout(); }
  function session() { const u = currentUser(); return u ? publicUser(u) : null; }

  /* ---------- внутренние помощники ---------- */
  function userById(id) { return db.users.find(function (u) { return u.id === id; }); }
  function centerById(id) { return db.centers.find(function (c) { return c.id === id; }); }
  function courseById(id) { return db.courses.find(function (c) { return c.id === id; }); }
  function isOnline(u) { return !!(u && !u.leftAt && Date.now() - new Date(u.lastSeen).getTime() <= ONLINE_MS); }
  function childrenOf(parentId) { return db.users.filter(function (u) { return u.parent_id === parentId && !u.leftAt; }); }
  function isSeatTaking(e) { return e.status === 'active' || e.status === 'trial'; }
  function activeCount(courseId) { return db.enrollments.filter(function (e) { return e.course_id === courseId && isSeatTaking(e); }).length; }
  function isPayerAllowed(actorUser, targetUser) {
    if (!targetUser) return false;
    if (targetUser.age != null && targetUser.age < 15) {
      return actorUser.role === 'parent' && targetUser.parent_id === actorUser.id;
    }
    return actorUser.id === targetUser.id || (actorUser.role === 'parent' && targetUser.parent_id === actorUser.id);
  }
  function payHintFor(actorUser, targetUser) {
    if (isPayerAllowed(actorUser, targetUser)) return '';
    const par = targetUser.parent_id ? userById(targetUser.parent_id) : null;
    return 'Запись и оплата через родителя' + (par ? ': ' + par.name : '');
  }
  function studentsOfTrainer(trainerId) {
    const ids = {};
    db.courses.filter(function (c) { return c.trainer_id === trainerId; }).forEach(function (c) {
      db.enrollments.filter(function (e) { return e.course_id === c.id && isSeatTaking(e); }).forEach(function (e) { ids[e.user_id] = true; });
    });
    return db.users.filter(function (u) { return ids[u.id] && !u.leftAt; });
  }
  function enrolledStudents(course, dateStr) {
    const marks = db.attendance[course.id + '|' + dateStr] || {};
    const seen = {};
    const out = [];
    db.enrollments.forEach(function (e) {
      if (e.course_id !== course.id) return;
      if (e.status === 'active') { /* ok */ }
      else if (e.status === 'trial' && e.trialDate === dateStr) { /* ok */ }
      else return;
      if (seen[e.user_id]) return;
      const s = userById(e.user_id); if (!s) return;
      seen[e.user_id] = true;
      out.push({ id: e.user_id, name: s.name, status: marks[e.user_id] || null, trial: e.status === 'trial' });
    });
    return out.sort(function (a, b) { return a.name.localeCompare(b.name, 'ru'); });
  }
  function enrollmentView(u, e) {
    const c = courseById(e.course_id) || {};
    const s = userById(e.user_id) || {};
    const curYm = ymOf(new Date());
    const paidCurrent = db.payments.some(function (p) { return p.enrollment_id === e.id && p.month === curYm; });
    return {
      enrollment_id: e.id, course_id: e.course_id, title: c.title || '—', emoji: c.emoji || '📚', price: c.price || 0,
      status: e.status, paidCurrent: paidCurrent, trialDate: e.trialDate || null,
      student_id: s.id, studentName: s.name || '—', canPay: isPayerAllowed(u, s), payHint: payHintFor(u, s),
      trainerName: userById(c.trainer_id) ? userById(c.trainer_id).name : '—', centerName: centerById(c.center_id) ? centerById(c.center_id).name : ''
    };
  }
  function teachingTargets() {
    const u = auth();
    if (u.role === 'parent') {
      const kids = childrenOf(u.id).map(function (c) { return { id: c.id, name: c.name }; });
      kids.push({ id: u.id, name: u.name + ' (вы)' });
      return kids;
    }
    return [{ id: u.id, name: u.name }];
  }
  function scopeStudents(u, includeLeft) {
    return db.users.filter(function (x) {
      if (CARD_ROLES.indexOf(x.role) === -1) return false;
      if (!includeLeft && x.leftAt) return false;
      if (u.role !== 'super_admin' && x.center_id !== u.center_id) return false;
      return true;
    });
  }
  function scopeTrainers(u) {
    return db.users.filter(function (x) {
      if (x.role !== 'trainer' || x.leftAt) return false;
      if (u.role !== 'super_admin' && x.center_id !== u.center_id) return false;
      return true;
    });
  }
  function getMonthsList() {
    const set = {};
    db.payments.forEach(function (p) { set[p.month] = true; });
    set[ymOf(new Date())] = true;
    return Object.keys(set).sort().reverse();
  }
  function validateCard(card) {
    card = card || {};
    const num = String(card.number || '').replace(/\D/g, '');
    if (num.length !== 16) fail('Номер карты должен содержать 16 цифр');
    const exp = String(card.expiry || '').trim();
    const m = exp.match(/^(\d{2})\s*\/\s*(\d{2})$/);
    if (!m) fail('Срок действия укажите в формате ММ/ГГ');
    const mm = Number(m[1]); const yy = Number(m[2]);
    if (mm < 1 || mm > 12) fail('Неверный месяц срока действия');
    const now = new Date();
    const expEnd = new Date(2000 + yy, mm, 1);
    if (expEnd <= now) fail('Срок действия карты истёк');
    if (!/^\d{3,4}$/.test(String(card.cvc || ''))) fail('CVC должен содержать 3 цифры');
    if (String(card.holder || '').trim().length < 3) fail('Укажите имя владельца карты');
    return true;
  }

  /* ---------- расписание ---------- */
  function getSchedule(opts) {
    opts = opts || {};
    const u = auth();
    const ws = startOfWeek(opts.weekStart ? parseYmd(opts.weekStart) : new Date());
    const todayStr = ymd(new Date());
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(ws, i);
      days.push({ date: ymd(d), weekday: i, isToday: ymd(d) === todayStr, lessons: [] });
    }
    const isCard = CARD_ROLES.indexOf(u.role) !== -1;
    let targetIds = [u.id];
    if (u.role === 'parent') targetIds = targetIds.concat(childrenOf(u.id).map(function (c) { return c.id; }));
    const myEnrollments = isCard ? db.enrollments.filter(function (e) {
      return targetIds.indexOf(e.user_id) !== -1 && (e.status === 'active' || e.status === 'trial');
    }) : [];
    let scopeCourses;
    if (u.role === 'student' || u.role === 'parent') {
      scopeCourses = db.courses.filter(function (c) {
        return myEnrollments.some(function (e) { return e.course_id === c.id; });
      });
    } else if (u.role === 'trainer') {
      scopeCourses = db.courses.filter(function (c) { return c.trainer_id === u.id; });
    } else if (u.role === 'admin') {
      scopeCourses = db.courses.filter(function (c) { return c.center_id === u.center_id; });
    } else {
      scopeCourses = db.courses.slice();
      if (opts.centerId) scopeCourses = scopeCourses.filter(function (c) { return c.center_id === opts.centerId; });
    }

    scopeCourses.forEach(function (c) {
      const center = centerById(c.center_id) || {};
      const trainerName = userById(c.trainer_id) ? userById(c.trainer_id).name : 'Не назначен';
      for (let i = 0; i < 7; i++) {
        const d = addDays(ws, i);
        const dstr = ymd(d);
        if (c.days.indexOf(i) === -1) continue;
        let kind = 'active';
        let studentNames = [];
        if (isCard) {
          const mine = myEnrollments.filter(function (e) { return e.course_id === c.id && (e.status === 'active' || (e.status === 'trial' && e.trialDate === dstr)); });
          if (!mine.length) continue;
          kind = mine.some(function (e) { return e.status === 'trial'; }) && !mine.some(function (e) { return e.status === 'active'; }) ? 'trial' : 'active';
          studentNames = mine.filter(function (e) { return e.status === 'active' || e.trialDate === dstr; }).map(function (e) { return userById(e.user_id).name; });
        }
        const students = enrolledStudents(c, dstr);
        const marks = db.attendance[c.id + '|' + dstr] || null;
        const markedCount = marks ? students.filter(function (s) { return marks[s.id]; }).length : 0;
        const lesson = {
          id: c.id + '|' + dstr, course_id: c.id, date: dstr, title: c.title, emoji: c.emoji, time: c.time,
          center_id: c.center_id, centerName: center.name || '—', place: center.address || '',
          trainerName: trainerName, trainer_id: c.trainer_id, kind: kind,
          students: isCard ? [] : students, studentCount: students.length,
          studentNames: studentNames, myStudents: isCard ? studentNames : null,
          attendanceMarked: markedCount > 0, markedCount: markedCount,
          canMark: u.role === 'trainer' && c.trainer_id === u.id,
          myAttendance: isCard ? students.filter(function (s) { return targetIds.indexOf(s.id) !== -1 && s.status; }).map(function (s) {
            return { name: s.name, status: s.status };
          }) : []
        };
        days[i].lessons.push(lesson);
      }
    });
    days.forEach(function (d) {
      d.lessons.sort(function (a, b) { return String(a.time).localeCompare(String(b.time)); });
    });

    // заявки, ожидающие оплаты (у ученика/родителя)
    let pending = [];
    if (isCard) {
      pending = db.enrollments.filter(function (e) {
        return targetIds.indexOf(e.user_id) !== -1 && (e.status === 'pending_payment' ||
          (e.status === 'active' && !db.payments.some(function (p) { return p.enrollment_id === e.id && p.month === ymOf(new Date()); })));
      }).map(function (e) {
        const v = enrollmentView(u, e);
        v.reason = e.status === 'pending_payment' ? 'Заявка не оплачена — курс не добавлен в расписание' : 'Не внесена оплата за текущий месяц';
        return v;
      });
    }
    return { weekStart: ymd(ws), weekEnd: ymd(addDays(ws, 6)), days: days, pending: pending };
  }

  function saveAttendance(data) {
    const u = auth();
    requireRole(u, ['trainer', 'super_admin']);
    const c = courseById(data.courseId); if (!c) fail('Курс не найден');
    if (u.role === 'trainer' && c.trainer_id !== u.id) fail('Отмечать посещаемость можно только на своих курсах');
    requireCenter(u, c.center_id);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data.date || ''))) fail('Некорректная дата занятия');
    const marks = {};
    const allowed = {};
    enrolledStudents(c, data.date).forEach(function (s) { allowed[s.id] = true; });
    Object.keys(data.marks || {}).forEach(function (sid) {
      if (!allowed[sid]) return;
      const st = data.marks[sid];
      if (st === 'present' || st === 'absent') marks[sid] = st;
    });
    db.attendance[c.id + '|' + data.date] = marks;
    save();
    return marks;
  }

  /* ---------- курсы ---------- */
  function getCourses(opts) {
    opts = opts || {};
    const u = auth();
    let list = db.courses.slice();
    if (u.role !== 'super_admin') list = list.filter(function (c) { return c.center_id === u.center_id; });
    else if (opts.centerId) list = list.filter(function (c) { return c.center_id === opts.centerId; });
    const isCard = CARD_ROLES.indexOf(u.role) !== -1;
    let targetIds = [u.id];
    if (u.role === 'parent') targetIds = targetIds.concat(childrenOf(u.id).map(function (c) { return c.id; }));
    return list.map(function (c) {
      const enrolled = activeCount(c.id);
      const mine = isCard ? db.enrollments.filter(function (e) {
        return e.course_id === c.id && targetIds.indexOf(e.user_id) !== -1 && e.status !== 'cancelled';
      }).map(function (e) { return enrollmentView(u, e); }) : [];
      const trainer = userById(c.trainer_id);
      return Object.assign({}, c, {
        centerName: centerById(c.center_id) ? centerById(c.center_id).name : '—',
        trainerName: trainer ? trainer.name : 'Не назначен',
        enrolledCount: enrolled, left: Math.max(0, c.seatsTotal - enrolled), mine: mine
      });
    });
  }

  function saveCourse(data) {
    const u = auth();
    requireRole(u, ['admin', 'super_admin']);
    let c;
    if (data.id) {
      c = courseById(data.id); if (!c) fail('Курс не найден');
      requireCenter(u, c.center_id);
    } else {
      const centerId = u.role === 'admin' ? u.center_id : data.center_id;
      if (!centerById(centerId)) fail('Выберите учебный центр');
      c = { id: nid('k'), center_id: centerId, active: true };
      db.courses.push(c);
    }
    const title = String(data.title || '').trim();
    if (!title) fail('Укажите название курса');
    const price = Number(data.price);
    if (!price || price <= 0) fail('Укажите стоимость за месяц');
    const lpm = Number(data.lessonsPerMonth);
    if (!lpm || lpm < 1) fail('Укажите количество уроков в месяц');
    const dur = Number(data.durationMonths);
    if (!dur || dur < 1) fail('Укажите длительность курса в месяцах');
    const days = (data.days || []).map(Number).filter(function (n) { return n >= 0 && n <= 6; });
    if (!days.length) fail('Выберите дни недели');
    if (!/^\d{2}:\d{2}$/.test(String(data.time || ''))) fail('Укажите время занятия в формате ЧЧ:ММ');
    const seats = Number(data.seatsTotal);
    const enrolled = activeCount(c.id);
    if (!seats || seats < 1) fail('Укажите количество мест в группе');
    if (seats < enrolled) fail('Мест не может быть меньше, чем уже записано учеников (' + enrolled + ')');
    let trainerId = data.trainer_id || null;
    if (trainerId) {
      const t = userById(trainerId);
      if (!t || t.role !== 'trainer') fail('Тренер не найден');
      if (t.center_id !== c.center_id) fail('Тренер относится к другому центру');
    }
    c.title = title;
    c.desc = String(data.desc || '').trim();
    c.emoji = String(data.emoji || '📚').trim().slice(0, 4) || '📚';
    c.image = String(data.image || '').trim();
    c.program = Array.isArray(data.program) ? data.program.filter(Boolean) : String(data.program || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    c.price = price; c.lessonsPerMonth = lpm; c.durationMonths = dur;
    c.certificate = !!data.certificate; c.trial = !!data.trial;
    c.days = days; c.time = data.time; c.seatsTotal = seats; c.trainer_id = trainerId;
    c.updatedAt = new Date().toISOString();
    save();
    return c;
  }

  /* ---------- запись и оплата ---------- */
  function startEnrollment(data) {
    const u = auth();
    if (CARD_ROLES.indexOf(u.role) === -1) fail('Запись на курсы доступна ученикам и родителям');
    const course = courseById(data.courseId);
    if (!course || !course.active) fail('Курс не найден');
    const target = data.studentId ? userById(data.studentId) : u;
    if (!target || target.leftAt) fail('Ученик не найден');
    if (target.id !== u.id && !(u.role === 'parent' && target.parent_id === u.id)) fail('Можно записать только себя или своего ребёнка');
    if (target.center_id !== course.center_id) fail('Курс относится к другому учебному центру');
    if (!isPayerAllowed(u, target)) fail(payHintFor(u, target));

    const existing = db.enrollments.find(function (e) {
      return e.user_id === target.id && e.course_id === course.id && e.status !== 'cancelled';
    });
    const curYm = ymOf(new Date());
    if (existing) {
      if (existing.status === 'active') {
        const paid = db.payments.some(function (p) { return p.enrollment_id === existing.id && p.month === curYm; });
        if (paid) fail('Вы уже записаны на этот курс и оплатили текущий месяц');
        return { mode: 'payment', enrollment: existing };
      }
      if (existing.status === 'pending_payment') return { mode: 'payment', enrollment: existing };
      if (existing.status === 'trial') fail('Пробное занятие на этот курс уже назначено');
    }
    if (data.trial) {
      if (!course.trial) fail('Для этого курса нет бесплатного пробного занятия');
      if (activeCount(course.id) >= course.seatsTotal) fail('В группе нет свободных мест');
      const d = nextOccurrence(course, addDays(new Date(), 1));
      if (!d) fail('Не удалось подобрать дату пробного занятия');
      const e = {
        id: nid('e'), user_id: target.id, course_id: course.id, center_id: course.center_id,
        status: 'trial', payer_id: u.id, trialDate: ymd(d), createdAt: new Date().toISOString()
      };
      db.enrollments.push(e); save();
      return { mode: 'trial', enrollment: e };
    }
    if (activeCount(course.id) >= course.seatsTotal) fail('В группе нет свободных мест');
    const e = {
      id: nid('e'), user_id: target.id, course_id: course.id, center_id: course.center_id,
      status: 'pending_payment', payer_id: u.id, trialDate: null, createdAt: new Date().toISOString()
    };
    db.enrollments.push(e); save();
    return { mode: 'payment', enrollment: e };
  }

  function payEnrollment(data) {
    const u = auth();
    if (CARD_ROLES.indexOf(u.role) === -1) fail('Оплата доступна ученикам и родителям');
    const e = db.enrollments.find(function (x) { return x.id === data.enrollmentId; });
    if (!e) fail('Заявка не найдена');
    const target = userById(e.user_id);
    if (!target) fail('Ученик не найден');
    if (!(u.id === target.id || (u.role === 'parent' && target.parent_id === u.id))) fail('Нет доступа к этой оплате');
    if (!isPayerAllowed(u, target)) fail(payHintFor(u, target));
    const course = courseById(e.course_id);
    if (!course) fail('Курс не найден');
    validateCard(data.card);
    const curYm = ymOf(new Date());
    if (db.payments.some(function (p) { return p.enrollment_id === e.id && p.month === curYm; })) fail('Этот курс уже оплачен за текущий месяц');
    if (e.status === 'pending_payment' && activeCount(course.id) >= course.seatsTotal) fail('В группе нет свободных мест');
    const p = {
      id: nid('p'), enrollment_id: e.id, student_id: target.id, payer_id: u.id, course_id: course.id,
      center_id: course.center_id, amount: course.price, month: curYm, date: new Date().toISOString(), method: 'card'
    };
    db.payments.push(p);
    if (e.status === 'pending_payment') e.status = 'active';
    save();
    return p;
  }

  /* ---------- люди и пользователи ---------- */
  function getPeople(opts) {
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

  function getAdmins() {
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

  function createAdmin(data) {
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

  function deleteAdmin(id) {
    const u = auth();
    requireRole(u, ['super_admin']);
    const target = userById(id);
    if (!target) fail('Пользователь не найден');
    if (target.role !== 'admin') fail('Этот пользователь не является админом');
    if (target.id === u.id) fail('Нельзя удалить самого себя');
    db.users = db.users.filter(function (x) { return x.id !== id; });
    save();
  }

  function getUserActivity(userId) {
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

  /* ---------- финансы ---------- */
  function getFinance(opts) {
    opts = opts || {};
    const u = auth();
    requireRole(u, ['admin', 'super_admin']);
    const month = opts.month || ymOf(new Date());
    let center = null;
    if (u.role === 'admin') {
      if (opts.centerId && opts.centerId !== u.center_id) fail('Нет доступа к данным другого центра');
      center = u.center_id;
    } else if (opts.centerId) {
      if (!centerById(opts.centerId)) fail('Центр не найден');
      center = opts.centerId;
    }
    const payments = db.payments.filter(function (p) {
      return p.month === month && (!center || p.center_id === center);
    }).map(function (p) {
      return Object.assign({}, p, {
        studentName: userById(p.student_id) ? userById(p.student_id).name : '—',
        payerName: userById(p.payer_id) ? userById(p.payer_id).name : '—',
        courseTitle: courseById(p.course_id) ? courseById(p.course_id).title : '—',
        centerName: centerById(p.center_id) ? centerById(p.center_id).name : '—',
        dateLabel: fmtDateTime(p.date)
      });
    }).sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
    const byCourseMap = {};
    const byCenterMap = {};
    let total = 0;
    const studentSet = {};
    payments.forEach(function (p) {
      total += p.amount;
      studentSet[p.student_id] = true;
      if (!byCourseMap[p.course_id]) byCourseMap[p.course_id] = { id: p.course_id, title: p.courseTitle, centerName: p.centerName, sum: 0, count: 0 };
      byCourseMap[p.course_id].sum += p.amount; byCourseMap[p.course_id].count += 1;
      if (!byCenterMap[p.center_id]) byCenterMap[p.center_id] = { id: p.center_id, name: p.centerName, sum: 0, count: 0 };
      byCenterMap[p.center_id].sum += p.amount; byCenterMap[p.center_id].count += 1;
    });
    return {
      month: month, monthLabel: monthLabel(month), total: total, count: payments.length,
      avg: payments.length ? Math.round(total / payments.length) : 0,
      students: Object.keys(studentSet).length,
      byCourse: Object.keys(byCourseMap).map(function (k) { return byCourseMap[k]; }).sort(function (a, b) { return b.sum - a.sum; }),
      byCenter: u.role === 'super_admin' && !center ? Object.keys(byCenterMap).map(function (k) { return byCenterMap[k]; }).sort(function (a, b) { return b.sum - a.sum; }) : null,
      payments: payments, months: getMonthsList()
    };
  }

  /* ---------- новости ---------- */
  function annotateNews(n) {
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

  function getNews(opts) {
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

  function saveNews(data) {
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

  function reviewNews(data) {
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

  function publishNews(id) {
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

  /* ---------- публикации на Главной ---------- */
  function getPosts() {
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

  function addPost(data) {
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

  function addComment(data) {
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

  function updatePost(data) {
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

  function deleteComment(data) {
    const u = auth();
    requireRole(u, ['super_admin']);
    const p = db.posts.find(function (x) { return x.id === data.postId; });
    if (!p) fail('Публикация не найдена');
    p.comments = p.comments.filter(function (c) { return c.id !== data.commentId; });
    save();
    return p;
  }

  /* ---------- чаты ---------- */
  function getChats() {
    const u = auth();
    return db.chats.filter(function (c) { return c.members.indexOf(u.id) !== -1; }).map(function (c) {
      const otherId = c.members.find(function (m) { return m !== u.id; });
      const other = userById(otherId) || { id: otherId, name: 'Удалённый пользователь', role: 'student' };
      const last = c.messages.length ? c.messages[c.messages.length - 1] : null;
      return {
        id: c.id, center_id: c.center_id,
        other: {
          id: other.id, name: other.name, role: other.role, roleLabel: ROLE_LABELS[other.role] || '',
          online: isOnline(other), centerName: centerById(other.center_id) ? centerById(other.center_id).name : ''
        },
        last: last ? { text: last.text, at: last.at, mine: last.user_id === u.id, atLabel: timeAgo(last.at) } : null,
        messages: c.messages.map(function (m) {
          return { id: m.id, text: m.text, mine: m.user_id === u.id, at: m.at, atLabel: timeAgo(m.at) };
        })
      };
    }).sort(function (a, b) {
      return new Date(b.last ? b.last.at : 0) - new Date(a.last ? a.last.at : 0);
    });
  }

  function getChatCandidates() {
    const u = auth();
    let list = db.users.filter(function (x) { return x.id !== u.id && !x.leftAt && x.role !== 'super_admin'; });
    if (u.role !== 'super_admin') list = list.filter(function (x) { return x.center_id === u.center_id; });
    return list.map(function (x) {
      return { id: x.id, name: x.name, roleLabel: ROLE_LABELS[x.role], centerName: centerById(x.center_id) ? centerById(x.center_id).name : '—' };
    }).sort(function (a, b) { return a.name.localeCompare(b.name, 'ru'); });
  }

  function startChat(otherId) {
    const u = auth();
    const other = userById(otherId);
    if (!other) fail('Пользователь не найден');
    if (other.id === u.id) fail('Нельзя начать чат с самим собой');
    if (other.leftAt) fail('Пользователь деактивирован');
    if (u.role !== 'super_admin' && u.center_id !== other.center_id) fail('Пользователь из другого учебного центра');
    let chat = db.chats.find(function (c) {
      return c.members.length === 2 && c.members.indexOf(u.id) !== -1 && c.members.indexOf(other.id) !== -1;
    });
    if (chat) return chat;
    chat = { id: nid('ch'), center_id: other.center_id || u.center_id, members: [u.id, other.id], messages: [] };
    db.chats.push(chat); save();
    return chat;
  }

  function sendMessage(data) {
    const u = auth();
    const ch = db.chats.find(function (c) { return c.id === data.chatId; });
    if (!ch) fail('Чат не найден');
    if (ch.members.indexOf(u.id) === -1) fail('Вы не участник этого чата');
    const text = String(data.text || '').trim();
    if (!text) fail('Введите сообщение');
    if (text.length > 1000) fail('Сообщение слишком длинное');
    ch.messages.push({ id: nid('m'), user_id: u.id, text: text, at: new Date().toISOString() });
    save();
    return ch;
  }

  /* ---------- достижения ---------- */
  function getAchievements(opts) {
    opts = opts || {};
    const u = auth();
    let list = db.achievements.slice();
    if (CARD_ROLES.indexOf(u.role) !== -1) {
      const ids = [u.id].concat(u.role === 'parent' ? childrenOf(u.id).map(function (c) { return c.id; }) : []);
      list = list.filter(function (a) { return ids.indexOf(a.user_id) !== -1; });
    } else if (u.role === 'trainer' || u.role === 'admin') {
      list = list.filter(function (a) { return a.center_id === u.center_id; });
    } else if (opts.centerId) {
      list = list.filter(function (a) { return a.center_id === opts.centerId; });
    }
    list.sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
    return list.map(function (a) {
      return Object.assign({}, a, {
        userName: userById(a.user_id) ? userById(a.user_id).name : '—',
        byName: userById(a.by) ? userById(a.by).name : '—',
        centerName: centerById(a.center_id) ? centerById(a.center_id).name : '—',
        dateLabel: fmtDate(a.date)
      });
    });
  }

  function getTopByAchievements(opts) {
    opts = opts || {};
    const u = auth();
    requireRole(u, ['trainer', 'admin', 'super_admin']);
    let scoped = scopeStudents(u);
    if (u.role === 'super_admin' && opts.centerId) scoped = scoped.filter(function (s) { return s.center_id === opts.centerId; });
    if (u.role === 'trainer') {
      const mine = studentsOfTrainer(u.id).map(function (s) { return s.id; });
      scoped = scoped.filter(function (s) { return mine.indexOf(s.id) !== -1; });
    }
    return scoped.map(function (s) {
      return {
        id: s.id, name: s.name, centerName: centerById(s.center_id) ? centerById(s.center_id).name : '—',
        count: db.achievements.filter(function (a) { return a.user_id === s.id; }).length
      };
    }).filter(function (x) { return x.count > 0; }).sort(function (a, b) { return b.count - a.count; }).slice(0, 10);
  }

  function awardAchievement(data) {
    const u = auth();
    requireRole(u, ['trainer', 'super_admin']);
    const target = userById(data.userId);
    if (!target || CARD_ROLES.indexOf(target.role) === -1) fail('Достижение назначается ученику');
    if (target.leftAt) fail('Ученик деактивирован');
    if (u.role === 'trainer') {
      if (target.center_id !== u.center_id) fail('Ученик из другого центра');
      const mine = studentsOfTrainer(u.id).some(function (s) { return s.id === target.id; });
      if (!mine) fail('Ученик не записан на ваши курсы');
    }
    const title = String(data.title || '').trim();
    if (title.length < 2) fail('Укажите название достижения');
    const a = {
      id: nid('a'), user_id: target.id, center_id: target.center_id, title: title,
      desc: String(data.desc || '').trim(), by: u.id, date: new Date().toISOString()
    };
    db.achievements.push(a); save();
    return a;
  }

  /* ---------- премии ---------- */
  function getBonuses() {
    const u = auth();
    requireRole(u, ['admin', 'super_admin']);
    let list = db.bonuses.slice();
    if (u.role === 'admin') list = list.filter(function (b) { return b.center_id === u.center_id; });
    return list.sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); }).map(function (b) {
      return Object.assign({}, b, {
        trainerName: userById(b.trainer_id) ? userById(b.trainer_id).name : '—',
        centerName: centerById(b.center_id) ? centerById(b.center_id).name : '—',
        createdByName: userById(b.createdBy) ? userById(b.createdBy).name : '—',
        decidedByName: b.decidedBy && userById(b.decidedBy) ? userById(b.decidedBy).name : null,
        monthLabel: monthLabel(b.month),
        amountLabel: fmtSum(b.amount),
        statusLabel: b.status === 'pending' ? 'На одобрении' : b.status === 'approved' ? 'Одобрена' : 'Отклонена'
      });
    });
  }

  function proposeBonus(data) {
    const u = auth();
    requireRole(u, ['admin', 'super_admin']);
    const t = userById(data.trainerId);
    if (!t || t.role !== 'trainer') fail('Тренер не найден');
    requireCenter(u, t.center_id);
    const amount = Number(data.amount);
    if (!amount || amount <= 0) fail('Укажите сумму премии');
    const reason = String(data.reason || '').trim();
    if (reason.length < 3) fail('Укажите основание для премии');
    const b = {
      id: nid('b'), trainer_id: t.id, center_id: t.center_id, amount: amount, reason: reason,
      month: ymOf(new Date()), status: 'pending', createdBy: u.id, decidedBy: null, createdAt: new Date().toISOString()
    };
    db.bonuses.push(b); save();
    return b;
  }

  function decideBonus(data) {
    const u = auth();
    requireRole(u, ['super_admin']);
    const b = db.bonuses.find(function (x) { return x.id === data.id; });
    if (!b) fail('Запрос не найден');
    if (b.status !== 'pending') fail('Запрос уже рассмотрен');
    b.status = data.approve ? 'approved' : 'rejected';
    b.decidedBy = u.id; b.decidedAt = new Date().toISOString();
    save();
    return b;
  }

  /* ---------- топы и новые/ушедшие ---------- */
  function getTopStudents() {
    const u = auth();
    requireRole(u, ['admin', 'super_admin', 'trainer']);
    return scopeStudents(u).map(function (s) {
      const ach = db.achievements.filter(function (a) { return a.user_id === s.id; }).length;
      const courses = db.enrollments.filter(function (e) { return e.user_id === s.id && e.status === 'active'; }).length;
      const paid = db.payments.filter(function (p) { return p.student_id === s.id; }).reduce(function (sum, p) { return sum + p.amount; }, 0);
      return {
        id: s.id, name: s.name, centerName: centerById(s.center_id) ? centerById(s.center_id).name : '—',
        achievements: ach, courses: courses, paid: paid, score: ach * 10 + courses * 3
      };
    }).filter(function (x) { return x.achievements > 0 || x.courses > 0; })
      .sort(function (a, b) { return b.score - a.score || b.paid - a.paid; }).slice(0, 5);
  }

  function getTopTrainers() {
    const u = auth();
    requireRole(u, ['admin', 'super_admin']);
    return scopeTrainers(u).map(function (t) {
      const courses = db.courses.filter(function (c) { return c.trainer_id === t.id; });
      const courseIds = courses.map(function (c) { return c.id; });
      const students = {};
      db.enrollments.forEach(function (e) {
        if (courseIds.indexOf(e.course_id) !== -1 && e.status === 'active') students[e.user_id] = true;
      });
      const awarded = db.achievements.filter(function (a) { return a.by === t.id; }).length;
      const studentCount = Object.keys(students).length;
      return {
        id: t.id, name: t.name, centerName: centerById(t.center_id) ? centerById(t.center_id).name : '—',
        courses: courses.length, students: studentCount, awarded: awarded,
        score: studentCount * 5 + awarded * 2 + courses.length
      };
    }).filter(function (x) { return x.courses > 0; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 5);
  }

  function getNewStudents() {
    const u = auth();
    requireRole(u, ['admin', 'super_admin']);
    const curYm = ymOf(new Date());
    return scopeStudents(u).filter(function (x) {
      return ymOf(new Date(x.createdAt)) === curYm || Date.now() - new Date(x.createdAt).getTime() < 31 * 86400000;
    }).map(function (x) {
      return {
        id: x.id, name: x.name, roleLabel: ROLE_LABELS[x.role],
        centerName: centerById(x.center_id) ? centerById(x.center_id).name : '—',
        createdAt: x.createdAt, createdAtLabel: fmtDate(x.createdAt)
      };
    }).sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); }).slice(0, 5);
  }

  function getLeftStudents() {
    const u = auth();
    requireRole(u, ['admin', 'super_admin']);
    return scopeStudents(u, true).filter(function (x) { return !!x.leftAt; }).map(function (x) {
      return {
        id: x.id, name: x.name, roleLabel: ROLE_LABELS[x.role],
        centerName: centerById(x.center_id) ? centerById(x.center_id).name : '—',
        leftAtLabel: fmtDate(x.leftAt)
      };
    }).sort(function (a, b) { return new Date(b.leftAt) - new Date(a.leftAt); }).slice(0, 5);
  }

  function getTopCenters() {
    const u = auth();
    requireRole(u, ['super_admin']);
    const curYm = ymOf(new Date());
    return db.centers.map(function (c) {
      const pays = db.payments.filter(function (p) { return p.center_id === c.id && p.month === curYm; });
      const students = db.users.filter(function (x) { return x.center_id === c.id && CARD_ROLES.indexOf(x.role) !== -1 && !x.leftAt; });
      const online = students.filter(isOnline).length;
      return {
        id: c.id, name: c.name, content: c.address,
        sum: pays.reduce(function (s, p) { return s + p.amount; }, 0),
        payments: pays.length, students: students.length, online: online
      };
    }).sort(function (a, b) { return b.sum - a.sum; });
  }

  function countOnline() {
    const u = auth();
    requireRole(u, ['super_admin']);
    const active = db.users.filter(function (x) { return !x.leftAt && x.role !== 'super_admin'; });
    const ofRole = function (roles) {
      const all = active.filter(function (x) { return roles.indexOf(x.role) !== -1; });
      return { online: all.filter(isOnline).length, total: all.length };
    };
    return {
      users: ofRole(['student', 'parent']),
      trainers: ofRole(['trainer']),
      admins: ofRole(['admin']),
      totalOnline: active.filter(isOnline).length
    };
  }

  /* ---------- сводка для Главной ---------- */
  function getDashboard() {
    const u = auth();
    const curYm = ymOf(new Date());
    if (CARD_ROLES.indexOf(u.role) !== -1) {
      const ids = [u.id].concat(u.role === 'parent' ? childrenOf(u.id).map(function (c) { return c.id; }) : []);
      const myEns = db.enrollments.filter(function (e) { return ids.indexOf(e.user_id) !== -1; }).map(function (e) { return enrollmentView(u, e); });
      const activeEns = db.enrollments.filter(function (e) { return ids.indexOf(e.user_id) !== -1 && (e.status === 'active' || e.status === 'trial'); });
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const upcoming = [];
      for (let i = 0; i < 14; i++) {
        const d = addDays(today, i);
        const wd = (d.getDay() + 6) % 7;
        const dstr = ymd(d);
        activeEns.forEach(function (e) {
          const c = courseById(e.course_id); if (!c) return;
          const s = userById(e.user_id);
          if (e.status === 'trial') {
            if (e.trialDate === dstr) upcoming.push({ date: dstr, dayLabel: DAYS[wd], dateNum: d.getDate(), time: c.time, title: c.title, emoji: c.emoji, kind: 'trial', studentName: s ? s.name : '', trainerName: userById(c.trainer_id) ? userById(c.trainer_id).name : '—', isToday: i === 0 });
          } else if (c.days.indexOf(wd) !== -1) {
            upcoming.push({ date: dstr, dayLabel: DAYS[wd], dateNum: d.getDate(), time: c.time, title: c.title, emoji: c.emoji, kind: 'active', studentName: s ? s.name : '', trainerName: userById(c.trainer_id) ? userById(c.trainer_id).name : '—', isToday: i === 0 });
          }
        });
      }
      upcoming.sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
      const ach = db.achievements.filter(function (a) { return ids.indexOf(a.user_id) !== -1; })
        .sort(function (a, b) { return new Date(b.date) - new Date(a.date); }).map(function (a) {
          return Object.assign({}, a, { userName: userById(a.user_id) ? userById(a.user_id).name : '—', dateLabel: fmtDate(a.date) });
        });
      const news = db.news.filter(function (n) { return n.center_id === u.center_id && n.status === 'published'; })
        .sort(function (a, b) { return new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt); })
        .slice(0, 3).map(annotateNews);
      return {
        role: u.role, upcoming: upcoming.slice(0, 4), myCourses: myEns, achievements: ach.slice(0, 3), achievementsCount: ach.length,
        news: news, chats: getChats().slice(0, 3), children: u.role === 'parent' ? childrenOf(u.id).map(function (c) { return { id: c.id, name: c.name }; }) : []
      };
    }
    if (u.role === 'trainer') {
      const courses = db.courses.filter(function (c) { return c.trainer_id === u.id; });
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const upcoming = [];
      for (let i = 0; i < 14; i++) {
        const d = addDays(today, i);
        const wd = (d.getDay() + 6) % 7;
        courses.forEach(function (c) {
          if (c.days.indexOf(wd) === -1) return;
          const dstr = ymd(d);
          const students = enrolledStudents(c, dstr);
          upcoming.push({
            date: dstr, dayLabel: DAYS[wd], dateNum: d.getDate(), time: c.time, title: c.title, emoji: c.emoji,
            course_id: c.id, students: students.length, isToday: i === 0, marked: !!db.attendance[c.id + '|' + dstr]
          });
        });
      }
      upcoming.sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
      const myStudents = studentsOfTrainer(u.id);
      return {
        role: 'trainer', upcoming: upcoming.slice(0, 5), studentsCount: myStudents.length,
        courses: courses.map(function (c) {
          return { id: c.id, title: c.title, emoji: c.emoji, daysLabel: c.days.map(function (d) { return DAYS[d]; }).join(', '), time: c.time, students: activeCount(c.id), left: Math.max(0, c.seatsTotal - activeCount(c.id)) };
        }),
        achievementsRecent: getAchievements().slice(0, 3)
      };
    }
    const out = {
      role: u.role,
      finance: getFinance({ month: curYm }),
      newStudents: getNewStudents(), leftStudents: getLeftStudents(),
      topAchievements: getTopByAchievements(), topStudents: getTopStudents(), topTrainers: getTopTrainers(),
      bonuses: getBonuses()
    };
    if (u.role === 'super_admin') {
      const news = db.news;
      out.online = countOnline();
      out.pendingNews = news.filter(function (n) { return n.status === 'pending_review'; }).length;
      out.approvedNews = news.filter(function (n) { return n.status === 'approved'; }).length;
      out.adminsCount = db.users.filter(function (x) { return x.role === 'admin'; }).length;
      out.topCenters = getTopCenters();
    } else {
      out.newsQueue = db.news.filter(function (n) {
        return n.center_id === u.center_id && ['pending_review', 'needs_revision', 'approved'].indexOf(n.status) !== -1;
      }).map(annotateNews);
    }
    return out;
  }

  return {
    // auth
    login: login, verify2fa: verify2fa, logout: logout, session: session, touch: touch, resetDemo: resetDemo,
    // schedule
    getSchedule: getSchedule, saveAttendance: saveAttendance,
    // courses
    getCourses: getCourses, saveCourse: saveCourse,
    // enrollment & payments
    startEnrollment: startEnrollment, payEnrollment: payEnrollment,
    // people
    getPeople: getPeople, getAdmins: getAdmins, createAdmin: createAdmin, deleteAdmin: deleteAdmin, getUserActivity: getUserActivity,
    // finance
    getFinance: getFinance,
    // news
    getNews: getNews, saveNews: saveNews, reviewNews: reviewNews, publishNews: publishNews,
    // posts
    getPosts: getPosts, addPost: addPost, addComment: addComment, updatePost: updatePost, deleteComment: deleteComment,
    // chats
    getChats: getChats, getChatCandidates: getChatCandidates, startChat: startChat, sendMessage: sendMessage,
    // achievements
    getAchievements: getAchievements, getTopByAchievements: getTopByAchievements, awardAchievement: awardAchievement,
    // bonuses
    getBonuses: getBonuses, proposeBonus: proposeBonus, decideBonus: decideBonus,
    // analytics
    getTopStudents: getTopStudents, getTopTrainers: getTopTrainers, getNewStudents: getNewStudents,
    getLeftStudents: getLeftStudents, getTopCenters: getTopCenters, countOnline: countOnline,
    getDashboard: getDashboard,
    // helpers
    getCenters: getCenters, teachingTargets: teachingTargets,
    helpers: {
      MONTHS: MONTHS, DAYS: DAYS, ROLE_LABELS: ROLE_LABELS, NEWS_STATUS: NEWS_STATUS,
      fmtSum: fmtSum, fmtDate: fmtDate, fmtDateTime: fmtDateTime, timeAgo: timeAgo,
      monthLabel: monthLabel, ymOf: ymOf, ymd: ymd, parseYmd: parseYmd, addDays: addDays, startOfWeek: startOfWeek
    }
  };
})();
