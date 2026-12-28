/**
 * Глобальные обработчики событий (делегирование).
 */
import { closeModal, toast } from './dom.js';
import { modalRoot } from './roots.js';
import { actions, changes, forms, render, ui } from './state.js';

document.addEventListener('click', function (e) {
  const t = e.target.closest('[data-action]');
  if (!t) return;
  const fn = actions[t.dataset.action];
  if (!fn) return;
  e.preventDefault();
  try { fn(t, e); } catch (err) { toast(err && err.message ? err.message : String(err), 'error'); }
});
document.addEventListener('submit', function (e) {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  const fn = forms[f.dataset.form];
  if (!fn) return;
  try { fn(f, e); } catch (err) { toast(err && err.message ? err.message : String(err), 'error'); }
});
document.addEventListener('change', function (e) {
  const el = e.target.closest('[data-change]');
  if (!el) return;
  const fn = changes[el.dataset.change];
  if (!fn) return;
  try { fn(el, e); } catch (err) { toast(err && err.message ? err.message : String(err), 'error'); }
});
document.addEventListener('input', function (e) {
  const el = e.target.closest('[data-input]');
  if (!el) return;
  if (el.dataset.input === 'card') {
    el.value = el.value.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');
  } else if (el.dataset.input === 'exp') {
    const v = el.value.replace(/\D/g, '').slice(0, 4);
    el.value = v.length > 2 ? v.slice(0, 2) + '/' + v.slice(2) : v;
  } else if (el.dataset.input === 'cvc') {
    el.value = el.value.replace(/\D/g, '').slice(0, 3);
  }
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') { if (modalRoot.innerHTML) closeModal(); }
});
window.addEventListener('hashchange', function () { ui.drawerOpen = false; render(); });
