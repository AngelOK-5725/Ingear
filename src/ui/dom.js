/**
 * Мелкие помощники DOM: экранирование, тосты, модальные окна.
 */
import { SHORT, TIPS } from './config.js';
import { modalRoot, toastRoot } from './roots.js';
import { actions, ps, ui } from './state.js';
import { H } from './store.js';

/* ---------- мелкие помощники ---------- */
export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).slice(0, 2);
  const out = parts.map(function (w) { return w[0] || ''; }).join('').toUpperCase();
  return out || '?';
}
export function firstName(name) { return String(name || '').trim().split(/\s+/)[0] || ''; }
export function dateShort(ymdStr) {
  if (!ymdStr) return '';
  const p = String(ymdStr).split('-').map(Number);
  return p[2] + ' ' + SHORT[p[1] - 1];
}
export function fv(form, name) { const el = form.elements[name]; return el ? el.value : ''; }
export function todayStr() { return H.ymd(new Date()); }
export function centerNameOf(id) {
  const c = ui.centersCache.find(function (x) { return x.id === id; });
  return c ? c.name : '—';
}
export function centerOptions(selected, withAll) {
  let html = withAll ? '<option value="">Все центры</option>' : '';
  html += ui.centersCache.map(function (c) {
    return '<option value="' + c.id + '"' + (c.id === selected ? ' selected' : '') + '>' + esc(c.name) + '</option>';
  }).join('');
  return html;
}
export function toast(msg, type) {
  const el = document.createElement('div');
  el.className = 'toast ' + (type || 'info');
  el.textContent = msg;
  toastRoot.appendChild(el);
  setTimeout(function () { el.classList.add('out'); }, 3200);
  setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3700);
}
export function modalHtml(title, body, opts) {
  return '<div class="modal-backdrop" data-action="modalBackdrop"><div class="modal ' + (opts && opts.wide ? 'wide' : '') + '">' +
    '<div class="modal-head"><h3>' + esc(title) + '</h3><button type="button" class="icon-btn" data-action="closeModal" aria-label="Закрыть">✕</button></div>' +
    '<div class="modal-body">' + body + '</div></div></div>';
}
export function openModal(title, body, opts) {
  modalRoot.innerHTML = modalHtml(title, body, opts);
  document.body.classList.add('modal-open');
}
export function closeModal() {
  modalRoot.innerHTML = '';
  document.body.classList.remove('modal-open');
  ps.att = null;
}
export function openConfirm(text, actionName, data) {
  let extra = '';
  Object.keys(data || {}).forEach(function (k) { extra += ' data-' + k + '="' + esc(data[k]) + '"'; });
  openModal('Подтвердите действие',
    '<p>' + esc(text) + '</p><div class="modal-actions">' +
    '<button type="button" class="btn danger" data-action="' + actionName + '"' + extra + '>Подтвердить</button>' +
    '<button type="button" class="btn ghost" data-action="closeModal">Отмена</button></div>');
}
export function tipOfDay() {
  const start = new Date(new Date().getFullYear(), 0, 0);
  const day = Math.floor((Date.now() - start.getTime()) / 86400000);
  return TIPS[day % TIPS.length];
}
