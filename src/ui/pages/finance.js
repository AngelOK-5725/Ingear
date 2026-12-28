/**
 * Финансы.
 */
import { centerNameOf, centerOptions, esc } from '../dom.js';
import { barsHtml } from './home.js';
import { changes, ps, render } from '../state.js';
import { H, Store } from '../store.js';

/* ---------- Финансы ---------- */
export function financePage(me) {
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

changes.financeMonth = function (el) { ps.financeMonth = el.value; render(); };
changes.financeCenter = function (el) { ps.financeCenter = el.value; render(); };
