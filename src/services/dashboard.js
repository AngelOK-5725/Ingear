/**
 * Сводка для Главной.
 */
import { CARD_ROLES, DAYS } from '../core/config.js';
import { db } from '../core/db.js';
import { activeCount, childrenOf, courseById, enrolledStudents, enrollmentView, studentsOfTrainer, userById } from '../core/lookup.js';
import { auth } from '../core/rbac.js';
import { addDays, fmtDate, ymOf, ymd } from '../core/utils.js';
import { getAchievements, getTopByAchievements } from './achievements.js';
import { countOnline, getLeftStudents, getNewStudents, getTopCenters, getTopStudents, getTopTrainers } from './analytics.js';
import { getBonuses } from './bonuses.js';
import { getChats } from './chats.js';
import { getFinance } from './finance.js';
import { annotateNews } from './news.js';

/* ---------- сводка для Главной ---------- */
export function getDashboard() {
  const u = auth();
  const curYm = ymOf(new Date());
  if (CARD_ROLES.indexOf(u.role) !== -1) {
    const ids = [u.id].concat(u.role === 'parent' ? childrenOf(u.id).map(function (c) { return c.id; }) : []);
    const myEns = db.enrollments.filter(function (e) { return ids.indexOf(e.user_id) !== -1; }).map(function (e) { return enrollmentView(u, e); });
    const activeEns = db.enrollments.filter(function (e) { return ids.indexOf(e.user_id) !== -1 && (e.status === 'active' || e.status === 'trial'); });
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const upcoming = [];
    for (let i = 0; i < 14; i++) {
      const d = addDays(today, i);
      const wd = (d.getDay() + 6) % 7;
      const dstr = ymd(d);
      activeEns.forEach(function (e) {
        const c = courseById(e.course_id); if (!c) return;
        const s = userById(e.user_id);
        if (e.status === 'trial') {
          if (e.trialDate === dstr) upcoming.push({ date: dstr, dayLabel: DAYS[wd], dateNum: d.getDate(), time: c.time, title: c.title, emoji: c.emoji, kind: 'trial', studentName: s ? s.name : '', trainerName: userById(c.trainer_id) ? userById(c.trainer_id).name : '—', isToday: i === 0 });
        } else if (c.days.indexOf(wd) !== -1) {
          upcoming.push({ date: dstr, dayLabel: DAYS[wd], dateNum: d.getDate(), time: c.time, title: c.title, emoji: c.emoji, kind: 'active', studentName: s ? s.name : '', trainerName: userById(c.trainer_id) ? userById(c.trainer_id).name : '—', isToday: i === 0 });
        }
      });
    }
    upcoming.sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
    const ach = db.achievements.filter(function (a) { return ids.indexOf(a.user_id) !== -1; })
      .sort(function (a, b) { return new Date(b.date) - new Date(a.date); }).map(function (a) {
        return Object.assign({}, a, { userName: userById(a.user_id) ? userById(a.user_id).name : '—', dateLabel: fmtDate(a.date) });
      });
    const news = db.news.filter(function (n) { return n.center_id === u.center_id && n.status === 'published'; })
      .sort(function (a, b) { return new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt); })
      .slice(0, 3).map(annotateNews);
    return {
      role: u.role, upcoming: upcoming.slice(0, 4), myCourses: myEns, achievements: ach.slice(0, 3), achievementsCount: ach.length,
      news: news, chats: getChats().slice(0, 3), children: u.role === 'parent' ? childrenOf(u.id).map(function (c) { return { id: c.id, name: c.name }; }) : []
    };
  }
  if (u.role === 'trainer') {
    const courses = db.courses.filter(function (c) { return c.trainer_id === u.id; });
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const upcoming = [];
    for (let i = 0; i < 14; i++) {
      const d = addDays(today, i);
      const wd = (d.getDay() + 6) % 7;
      courses.forEach(function (c) {
        if (c.days.indexOf(wd) === -1) return;
        const dstr = ymd(d);
        const students = enrolledStudents(c, dstr);
        upcoming.push({
          date: dstr, dayLabel: DAYS[wd], dateNum: d.getDate(), time: c.time, title: c.title, emoji: c.emoji,
          course_id: c.id, students: students.length, isToday: i === 0, marked: !!db.attendance[c.id + '|' + dstr]
        });
      });
    }
    upcoming.sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
    const myStudents = studentsOfTrainer(u.id);
    return {
      role: 'trainer', upcoming: upcoming.slice(0, 5), studentsCount: myStudents.length,
      courses: courses.map(function (c) {
        return { id: c.id, title: c.title, emoji: c.emoji, daysLabel: c.days.map(function (d) { return DAYS[d]; }).join(', '), time: c.time, students: activeCount(c.id), left: Math.max(0, c.seatsTotal - activeCount(c.id)) };
      }),
      achievementsRecent: getAchievements().slice(0, 3)
    };
  }
  const out = {
    role: u.role,
    finance: getFinance({ month: curYm }),
    newStudents: getNewStudents(), leftStudents: getLeftStudents(),
    topAchievements: getTopByAchievements(), topStudents: getTopStudents(), topTrainers: getTopTrainers(),
    bonuses: getBonuses()
  };
  if (u.role === 'super_admin') {
    const news = db.news;
    out.online = countOnline();
    out.pendingNews = news.filter(function (n) { return n.status === 'pending_review'; }).length;
    out.approvedNews = news.filter(function (n) { return n.status === 'approved'; }).length;
    out.adminsCount = db.users.filter(function (x) { return x.role === 'admin'; }).length;
    out.topCenters = getTopCenters();
  } else {
    out.newsQueue = db.news.filter(function (n) {
      return n.center_id === u.center_id && ['pending_review', 'needs_revision', 'approved'].indexOf(n.status) !== -1;
    }).map(annotateNews);
  }
  return out;
}
