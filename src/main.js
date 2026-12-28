/**
 * Точка входа приложения.
 * Здесь только сборка модулей: обработчики событий и первый render().
 */
import './ui/events.js';
import { render } from './ui/shell.js';
import { setRender } from './ui/state.js';

const BOOT_STARTED = performance.now();

/** Убирает экран-лоадер после первой отрисовки. */
function hideBootLoader() {
  const loader = document.getElementById('boot-loader');
  if (!loader) return;
  const wait = Math.max(0, 700 - (performance.now() - BOOT_STARTED));
  setTimeout(() => {
    loader.classList.add('is-hidden');
    setTimeout(() => loader.remove(), 400);
  }, wait);
}

setRender(render);
render();
hideBootLoader();
