/**
 * Единственная точка доступа интерфейса к данным.
 * Замените этот файл на клиент HTTP API, когда появится бэкенд.
 */
import store from '../services/index.js';

export const Store = store;
export const H = store.helpers;
