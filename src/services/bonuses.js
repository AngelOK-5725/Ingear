/**
 * Запросы на премию.
 */
import { db, save } from '../core/db.js';
import { centerById, userById } from '../core/lookup.js';
import { auth, requireCenter, requireRole } from '../core/rbac.js';
import { fail, fmtSum, monthLabel, nid, ymOf } from '../core/utils.js';

/* ---------- премии ---------- */
export function getBonuses() {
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

export function proposeBonus(data) {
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

export function decideBonus(data) {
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
