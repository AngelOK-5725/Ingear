/**
 * Чаты.
 */
import { ROLE_LABELS } from '../core/config.js';
import { db, save } from '../core/db.js';
import { centerById, isOnline, userById } from '../core/lookup.js';
import { auth } from '../core/rbac.js';
import { fail, nid, timeAgo } from '../core/utils.js';

/* ---------- чаты ---------- */
export function getChats() {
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

export function getChatCandidates() {
  const u = auth();
  let list = db.users.filter(function (x) { return x.id !== u.id && !x.leftAt && x.role !== 'super_admin'; });
  if (u.role !== 'super_admin') list = list.filter(function (x) { return x.center_id === u.center_id; });
  return list.map(function (x) {
    return { id: x.id, name: x.name, roleLabel: ROLE_LABELS[x.role], centerName: centerById(x.center_id) ? centerById(x.center_id).name : '—' };
  }).sort(function (a, b) { return a.name.localeCompare(b.name, 'ru'); });
}

export function startChat(otherId) {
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

export function sendMessage(data) {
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
