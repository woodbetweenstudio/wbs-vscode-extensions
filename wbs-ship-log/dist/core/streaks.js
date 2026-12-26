"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.countsByDay = countsByDay;
exports.activeDays = activeDays;
exports.currentStreak = currentStreak;
exports.streakAtRisk = streakAtRisk;
exports.longestStreak = longestStreak;
exports.longestStreakInRange = longestStreakInRange;
exports.streakStats = streakStats;
exports.missedDays = missedDays;
const dates_1 = require("./dates");
/** Ships per local day. */
function countsByDay(ships) {
    const m = new Map();
    for (const s of ships)
        m.set(s.day, (m.get(s.day) || 0) + 1);
    return m;
}
function activeDays(ships) {
    return new Set(ships.map((s) => s.day));
}
/**
 * Current streak: consecutive active days ending today, or ending yesterday if today
 * has no ship yet (the streak is still alive until today ends). Future days are ignored.
 */
function currentStreak(days, today) {
    const set = new Set();
    const t = (0, dates_1.dayNumber)(today);
    for (const d of days) {
        const n = (0, dates_1.dayNumber)(d);
        if (n <= t)
            set.add(n);
    }
    let cursor = set.has(t) ? t : t - 1;
    if (!set.has(cursor))
        return 0;
    let n = 0;
    while (set.has(cursor)) {
        n++;
        cursor--;
    }
    return n;
}
/** True when today has no ship yet but yesterday's streak is still alive. */
function streakAtRisk(days, today) {
    const set = new Set(days);
    return !set.has(today) && set.has((0, dates_1.addDays)(today, -1));
}
/** Longest run of consecutive active days (any time range). */
function longestStreak(days) {
    const nums = Array.from(new Set(Array.from(days, dates_1.dayNumber))).sort((a, b) => a - b);
    let best = 0;
    let run = 0;
    let prev;
    for (const n of nums) {
        run = prev !== undefined && n === prev + 1 ? run + 1 : 1;
        if (run > best)
            best = run;
        prev = n;
    }
    return best;
}
/** Longest streak within [from, to] inclusive. */
function longestStreakInRange(days, from, to) {
    const a = (0, dates_1.dayNumber)(from);
    const b = (0, dates_1.dayNumber)(to);
    return longestStreak(Array.from(days).filter((d) => {
        const n = (0, dates_1.dayNumber)(d);
        return n >= a && n <= b;
    }));
}
function streakStats(ships, today, year) {
    const scoped = year ? ships.filter((s) => s.day.startsWith(String(year) + '-')) : ships;
    const days = activeDays(scoped);
    const counts = countsByDay(scoped);
    return {
        current: currentStreak(days, today),
        longest: longestStreak(days),
        todayCount: counts.get(today) || 0,
        activeDays: days.size,
        totalShips: scoped.length,
        atRisk: streakAtRisk(days, today),
    };
}
/** Days from "from" to "to" inclusive that have no ships. */
function missedDays(days, from, to) {
    const set = new Set(days);
    const out = [];
    for (let n = (0, dates_1.dayNumber)(from); n <= (0, dates_1.dayNumber)(to); n++) {
        const k = (0, dates_1.fromDayNumber)(n);
        if (!set.has(k))
            out.push(k);
    }
    return out;
}
