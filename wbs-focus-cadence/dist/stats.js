"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SEASON_END = exports.SEASON_START = void 0;
exports.focusSessions = focusSessions;
exports.addDays = addDays;
exports.dailyMinutes = dailyMinutes;
exports.minutesOn = minutesOn;
exports.currentStreak = currentStreak;
exports.longestStreak = longestStreak;
exports.seasonHours = seasonHours;
exports.completedCount = completedCount;
exports.lastNDays = lastNDays;
exports.byProject = byProject;
exports.weekStart = weekStart;
exports.inWeek = inWeek;
exports.weeklyBudgets = weeklyBudgets;
exports.recentGoals = recentGoals;
// Daily totals, streaks, 2027 hours, per-project aggregation and weekly reports. Pure functions.
const timer_1 = require("./timer");
function focusSessions(sessions) {
    return sessions.filter((s) => s.phase === 'focus' && s.actualMin > 0);
}
function addDays(day, delta) {
    const [y, m, d] = day.split('-').map(Number);
    const dt = new Date(y, m - 1, d + delta, 12, 0, 0);
    return (0, timer_1.localDay)(dt.getTime());
}
function dailyMinutes(sessions) {
    const map = new Map();
    for (const s of focusSessions(sessions)) {
        map.set(s.day, (map.get(s.day) || 0) + s.actualMin);
    }
    for (const [k, v] of map)
        map.set(k, Math.round(v * 100) / 100);
    return map;
}
function minutesOn(sessions, day) {
    return dailyMinutes(sessions).get(day) || 0;
}
/**
 * Current streak of consecutive days that reached the daily target.
 * If today has not reached the target yet, the streak counts back from yesterday
 * (today can still extend it).
 */
function currentStreak(sessions, targetMin, today) {
    const daily = dailyMinutes(sessions);
    const met = (d) => (daily.get(d) || 0) >= targetMin && targetMin > 0;
    let cursor = met(today) ? today : addDays(today, -1);
    let streak = 0;
    while (met(cursor)) {
        streak++;
        cursor = addDays(cursor, -1);
        if (streak > 20000)
            break;
    }
    return streak;
}
function longestStreak(sessions, targetMin) {
    const daily = dailyMinutes(sessions);
    const days = [...daily.keys()].filter((d) => (daily.get(d) || 0) >= targetMin && targetMin > 0).sort();
    let best = 0;
    let run = 0;
    let prev = '';
    for (const d of days) {
        run = prev && addDays(prev, 1) === d ? run + 1 : 1;
        best = Math.max(best, run);
        prev = d;
    }
    return best;
}
/** The 2027 season runs from Dec 1, 2026 (New Year ramp-up) through Dec 31, 2027. */
exports.SEASON_START = '2026-12-01';
exports.SEASON_END = '2027-12-31';
function seasonHours(sessions, start = exports.SEASON_START, end = exports.SEASON_END) {
    const min = focusSessions(sessions)
        .filter((s) => s.day >= start && s.day <= end)
        .reduce((a, s) => a + s.actualMin, 0);
    return Math.round((min / 60) * 100) / 100;
}
function completedCount(sessions) {
    return focusSessions(sessions).filter((s) => s.completed).length;
}
/** Last n days ending today, oldest first. */
function lastNDays(sessions, today, n, targetMin) {
    const daily = dailyMinutes(sessions);
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
        const day = addDays(today, -i);
        const minutes = daily.get(day) || 0;
        out.push({ day, minutes, met: minutes >= targetMin && targetMin > 0 });
    }
    return out;
}
function byProject(sessions, filter) {
    const map = new Map();
    let total = 0;
    for (const s of focusSessions(sessions)) {
        if (filter && !filter(s))
            continue;
        const key = s.project || '(no workspace)';
        const cur = map.get(key) || { minutes: 0, sessions: 0 };
        cur.minutes += s.actualMin;
        cur.sessions++;
        map.set(key, cur);
        total += s.actualMin;
    }
    return [...map.entries()]
        .map(([project, v]) => ({
        project,
        minutes: Math.round(v.minutes * 100) / 100,
        sessions: v.sessions,
        share: total > 0 ? Math.round((v.minutes / total) * 1000) / 10 : 0,
    }))
        .sort((a, b) => b.minutes - a.minutes || a.project.localeCompare(b.project));
}
/** Monday of the week containing day. */
function weekStart(day) {
    const [y, m, d] = day.split('-').map(Number);
    const dow = new Date(y, m - 1, d, 12).getDay(); // 0 Sun
    const back = (dow + 6) % 7;
    return addDays(day, -back);
}
function inWeek(s, monday) {
    const end = addDays(monday, 6);
    return s.day >= monday && s.day <= end;
}
function weeklyBudgets(sessions, budgets, monday) {
    const totals = new Map(byProject(sessions, (s) => inWeek(s, monday)).map((p) => [p.project, p.minutes]));
    return Object.entries(budgets)
        .filter(([, t]) => typeof t === 'number' && t > 0)
        .map(([project, targetMin]) => {
        const actualMin = totals.get(project) || 0;
        return { project, targetMin, actualMin, pct: Math.round((actualMin / targetMin) * 100) };
    })
        .sort((a, b) => a.project.localeCompare(b.project));
}
function recentGoals(sessions, limit = 8) {
    const seen = [];
    for (let i = sessions.length - 1; i >= 0 && seen.length < limit; i--) {
        const g = sessions[i].goal;
        if (sessions[i].phase === 'focus' && g && !seen.includes(g))
            seen.push(g);
    }
    return seen;
}
