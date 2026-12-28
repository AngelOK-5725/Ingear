/**
 * Даты, форматирование и id.
 */
import { MONTHS } from './config.js';

/* ---------- утилиты ---------- */
export function fail(msg) { throw new Error(msg); }
export function pad(n) { return String(n).padStart(2, '0'); }
export function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
export function ymOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
export function parseYmd(s) { const p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
export function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
export function startOfWeek(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); return x; }
export function monthLabel(ym) { const p = ym.split('-').map(Number); return MONTHS[p[1] - 1] + ' ' + p[0]; }
export function shortMonth(m) { return ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'][m]; }
export function fmtDate(iso) { const d = new Date(iso); return pad(d.getDate()) + ' ' + shortMonth(d.getMonth()) + ' ' + d.getFullYear(); }
export function fmtDateTime(iso) { const d = new Date(iso); return fmtDate(iso) + ', ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
export function fmtSum(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₸'; }
export function timeAgo(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 60000) return 'только что';
  if (diff < 3600000) return Math.floor(diff / 60000) + ' мин назад';
  if (diff < 86400000) return Math.floor(diff / 3600000) + ' ч назад';
  if (diff < 7 * 86400000) return Math.floor(diff / 86400000) + ' дн назад';
  return fmtDate(iso);
}
export let seq = 0;
export function nid(p) { seq += 1; return p + '_' + Date.now().toString(36) + seq.toString(36) + Math.floor(Math.random() * 1296).toString(36); }
export function nextOccurrence(course, from) {
  for (let i = 0; i < 21; i++) { const d = addDays(from, i); if (course.days.indexOf((d.getDay() + 6) % 7) !== -1) return d; }
  return null;
}
