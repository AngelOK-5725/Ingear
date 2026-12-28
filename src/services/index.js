/**
 * Публичный API приложения (замена «сервера» в демо-версии).
 * Каждый метод проверяет сессию, роль и center_id и бросает ошибку.
 * Интерфейс совпадает с прежним window.InGearStore, теперь это ES-модуль.
 */
import { DAYS, MONTHS, NEWS_STATUS, ROLE_LABELS } from '../core/config.js';
import {
  addDays, fmtDate, fmtDateTime, fmtSum, monthLabel, parseYmd,
  startOfWeek, timeAgo, ymOf, ymd
} from '../core/utils.js';
import { login, logout, resetDemo, session, touch, verify2fa } from '../core/session.js';
import { teachingTargets } from '../core/lookup.js';
import { getCenters } from './centers.js';
import { getSchedule, saveAttendance } from './schedule.js';
import { getCourses, saveCourse } from './courses.js';
import { payEnrollment, startEnrollment } from './enrollments.js';
import { createAdmin, deleteAdmin, getAdmins, getPeople, getUserActivity } from './people.js';
import { getFinance } from './finance.js';
import { getNews, publishNews, reviewNews, saveNews } from './news.js';
import { addComment, addPost, deleteComment, getPosts, updatePost } from './posts.js';
import { getChatCandidates, getChats, sendMessage, startChat } from './chats.js';
import { awardAchievement, getAchievements, getTopByAchievements } from './achievements.js';
import { decideBonus, getBonuses, proposeBonus } from './bonuses.js';
import {
  countOnline, getLeftStudents, getNewStudents, getTopCenters, getTopStudents, getTopTrainers
} from './analytics.js';
import { getDashboard } from './dashboard.js';

/** Все методы API. UI использует их вместо прямого доступа к данным. */
const store = {
  // auth
  login, verify2fa, logout, session, touch, resetDemo,
  // schedule
  getSchedule, saveAttendance,
  // courses
  getCourses, saveCourse,
  // enrollment & payments
  startEnrollment, payEnrollment,
  // people
  getPeople, getAdmins, createAdmin, deleteAdmin, getUserActivity,
  // finance
  getFinance,
  // news
  getNews, saveNews, reviewNews, publishNews,
  // posts
  getPosts, addPost, addComment, updatePost, deleteComment,
  // chats
  getChats, getChatCandidates, startChat, sendMessage,
  // achievements
  getAchievements, getTopByAchievements, awardAchievement,
  // bonuses
  getBonuses, proposeBonus, decideBonus,
  // analytics
  getTopStudents, getTopTrainers, getNewStudents,
  getLeftStudents, getTopCenters, countOnline,
  getDashboard,
  // helpers
  getCenters, teachingTargets,
  helpers: {
    MONTHS, DAYS, ROLE_LABELS, NEWS_STATUS,
    fmtSum, fmtDate, fmtDateTime, timeAgo,
    monthLabel, ymOf, ymd, parseYmd, addDays, startOfWeek
  }
};

export default store;
