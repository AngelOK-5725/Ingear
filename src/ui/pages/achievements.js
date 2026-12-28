/**
 * Достижения.
 */
import { centerOptions, esc } from '../dom.js';
import { openAwardModal } from './courses.js';
import { changes, ps, render } from '../state.js';
import { Store } from '../store.js';

/* ---------- Достижения ---------- */
export function achCard(a, showUser) {
  return '<div class="ach-card"><div class="ach-star">🏅</div><div><b>' + esc(a.title) + '</b>' +
    (a.desc ? '<p>' + esc(a.desc) + '</p>' : '') +
    '<span class="muted small">' + (showUser ? esc(a.userName) + ' · ' : '') + esc(a.dateLabel) + ' · наградил(а): ' + esc(a.byName) + (showUser ? ' · ' + esc(a.centerName) : '') + '</span></div></div>';
}
export function achievementsPage(me) {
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

changes.achCenter = function (el) { ps.achCenter = el.value; render(); };
changes.awardCenter = function (el) { ps.awardCenter = el.value; openAwardModal(); };
