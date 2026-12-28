/**
 * Демо-данные (сид).
 */
import { addDays, nextOccurrence, startOfWeek, ymOf, ymd } from './utils.js';

/* ---------- демо-данные ---------- */
export function seed() {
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
