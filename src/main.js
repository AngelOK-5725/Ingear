/**
 * Точка входа приложения.
 * Здесь только сборка модулей: обработчики событий и первый render().
 */
import './ui/events.js';
import { render } from './ui/shell.js';
import { setRender } from './ui/state.js';

setRender(render);
render();
