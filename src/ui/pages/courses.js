/**
 * Курсы, запись и оплата.
 */
import { payBtnHtml } from '../components.js';
import { centerOptions, closeModal, dateShort, esc, fv, openModal, toast } from '../dom.js';
import { modalRoot } from '../roots.js';
import { actions, changes, forms, ps, render } from '../state.js';
import { H, Store } from '../store.js';

/* ---------- Курсы ---------- */
export function courseCard(c, me, canEdit) {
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
export function coursesPage(me) {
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
export function openCourseModal(course, me) {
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
export function openPayModal(courseId, enrollmentId) {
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
export function openAwardModal(userId) {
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
};
actions.payExisting = function (t) { openPayModal(t.dataset.course, t.dataset.enrollment); };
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
changes.coursesCenter = function (el) { ps.coursesCenter = el.value; render(); };
changes.courseCenter = function (el) { ps.courseCenter = el.value; openCourseModal(null, Store.session()); };
