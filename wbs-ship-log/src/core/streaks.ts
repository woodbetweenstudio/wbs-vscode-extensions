import { DayKey, addDays, dayNumber, fromDayNumber } from './dates';
import { Ship } from './model';

/** Ships per local day. */
export function countsByDay(ships: readonly Ship[]): Map<DayKey, number> {
  const m = new Map<DayKey, number>();
  for (const s of ships) m.set(s.day, (m.get(s.day) || 0) + 1);
  return m;
}

export function activeDays(ships: readonly Ship[]): Set<DayKey> {
  return new Set(ships.map((s) => s.day));
}

/**
 * Current streak: consecutive active days ending today, or ending yesterday if today
 * has no ship yet (the streak is still alive until today ends). Future days are ignored.
 */
export function currentStreak(days: Iterable<DayKey>, today: DayKey): number {
  const set = new Set<number>();
  const t = dayNumber(today);
  for (const d of days) {
    const n = dayNumber(d);
    if (n <= t) set.add(n);
  }
  let cursor = set.has(t) ? t : t - 1;
  if (!set.has(cursor)) return 0;
  let n = 0;
  while (set.has(cursor)) {
    n++;
    cursor--;
  }
  return n;
}

/** True when today has no ship yet but yesterday's streak is still alive. */
export function streakAtRisk(days: Iterable<DayKey>, today: DayKey): boolean {
  const set = new Set(days);
  return !set.has(today) && set.has(addDays(today, -1));
}

/** Longest run of consecutive active days (any time range). */
export function longestStreak(days: Iterable<DayKey>): number {
  const nums = Array.from(new Set(Array.from(days, dayNumber))).sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev: number | undefined;
  for (const n of nums) {
    run = prev !== undefined && n === prev + 1 ? run + 1 : 1;
    if (run > best) best = run;
    prev = n;
  }
  return best;
}

/** Longest streak within [from, to] inclusive. */
export function longestStreakInRange(days: Iterable<DayKey>, from: DayKey, to: DayKey): number {
  const a = dayNumber(from);
  const b = dayNumber(to);
  return longestStreak(Array.from(days).filter((d) => {
    const n = dayNumber(d);
    return n >= a && n <= b;
  }));
}

export interface StreakStats {
  current: number;
  longest: number;
  todayCount: number;
  activeDays: number;
  totalShips: number;
  atRisk: boolean;
}

export function streakStats(ships: readonly Ship[], today: DayKey, year?: number): StreakStats {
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
export function missedDays(days: Iterable<DayKey>, from: DayKey, to: DayKey): DayKey[] {
  const set = new Set(days);
  const out: DayKey[] = [];
  for (let n = dayNumber(from); n <= dayNumber(to); n++) {
    const k = fromDayNumber(n);
    if (!set.has(k)) out.push(k);
  }
  return out;
}
