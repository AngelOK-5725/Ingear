/**
 * Чаты.
 */
import { closeModal, esc, fv, initials, openModal } from '../dom.js';
import { currentRoute } from '../router.js';
import { actions, forms, ps, render } from '../state.js';
import { Store } from '../store.js';

/* ---------- Чаты ---------- */
export function chatsPage(me) {
  const chats = Store.getChats();
  let activeId = ps.activeChatId;
  if (activeId && !chats.some(function (c) { return c.id === activeId; })) activeId = null;
  if (!activeId && chats.length && window.innerWidth > 900) activeId = chats[0].id;
  const active = chats.find(function (c) { return c.id === activeId; }) || null;
  const list = '<div class="chat-list card"><div class="card-head"><h3>💬 Чаты</h3><button class="btn sm primary" data-action="newChat">＋ Новый чат</button></div>' +
    (chats.length ? chats.map(function (c) {
      return '<button type="button" class="chat-item ' + (active && active.id === c.id ? 'active' : '') + '" data-action="openChat" data-id="' + c.id + '">' +
        '<span class="avatar sm">' + esc(initials(c.other.name)) + '</span>' +
        '<span class="chat-row-text"><b>' + esc(c.other.name) + (c.other.online ? ' <i class="dot-online"></i>' : '') + '</b>' +
        '<span>' + esc(c.last ? (c.last.mine ? 'Вы: ' : '') + c.last.text : 'Нет сообщений') + '</span></span>' +
        '<span class="chat-time">' + esc(c.last ? c.last.atLabel : '') + '</span></button>';
    }).join('') : '<div class="empty">Чатов пока нет. Начните переписку!</div>') + '</div>';
  let pane;
  if (active) {
    const bubbles = active.messages.length ? active.messages.map(function (m) {
      return '<div class="bubble ' + (m.mine ? 'mine' : '') + '"><div>' + esc(m.text) + '</div><span>' + esc(m.atLabel) + '</span></div>';
    }).join('') : '<div class="empty">Напишите первое сообщение.</div>';
    pane = '<div class="chat-pane card"><div class="chat-head">' +
      '<button type="button" class="btn xs ghost only-mobile" data-action="backToChats">←</button>' +
      '<span class="avatar sm">' + esc(initials(active.other.name)) + '</span>' +
      '<div><b>' + esc(active.other.name) + '</b><div class="muted small">' + esc(active.other.roleLabel) + (active.other.online ? ' · ● онлайн' : ' · офлайн') + ' · ' + esc(active.other.centerName) + '</div></div></div>' +
      '<div class="chat-messages">' + bubbles + '</div>' +
      '<form class="chat-form" data-form="messageForm" data-chat="' + active.id + '"><input class="input" name="text" placeholder="Написать сообщение..." maxlength="1000" autocomplete="off" required>' +
      '<button class="btn primary" type="submit">➤</button></form></div>';
  } else {
    pane = '<div class="chat-pane card empty-pane"><div class="empty">Выберите чат слева или начните новый.</div></div>';
  }
  return '<div class="chats-layout ' + (active && ps.activeChatId ? 'has-active' : '') + '">' + list + pane + '</div>';
}

actions.newChat = function () {
  const cands = Store.getChatCandidates();
  const body = '<form data-form="newChatForm">' +
    '<div class="field"><label>Кому написать</label><select class="input" name="userId" required>' + cands.map(function (c) {
      return '<option value="' + c.id + '">' + esc(c.name) + ' — ' + esc(c.roleLabel) + ' · ' + esc(c.centerName) + '</option>';
    }).join('') + '</select></div>' +
    '<div class="modal-actions"><button class="btn primary" type="submit">Начать чат</button><button class="btn ghost" type="button" data-action="closeModal">Отмена</button></div></form>';
  openModal('Новый чат', body);
};
actions.openChat = function (t) {
  ps.activeChatId = t.dataset.id;
  if (currentRoute() === 'chats') render(); else location.hash = '#/chats';
};
actions.backToChats = function () { ps.activeChatId = null; render(); };
forms.messageForm = function (f) {
  Store.sendMessage({ chatId: f.dataset.chat, text: fv(f, 'text') });
  ps.activeChatId = f.dataset.chat;
};
forms.newChatForm = function (f) {
  const chat = Store.startChat(fv(f, 'userId'));
  ps.activeChatId = chat.id;
  closeModal();
  if (currentRoute() === 'chats') render(); else location.hash = '#/chats';
};
