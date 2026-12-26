// Daily totals, streaks, 2027 hours, per-project aggregation and weekly reports. Pure functions.
import { Session, localDay } from './timer';

export function focusSessions(sessions: Session[]): Session[] {
  return sessions.filter((s) => s.phase === 'focus' && s.actualMin > 0);
}

export function addDays(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta, 12, 0, 0);
  return localDay(dt.getTime());
}

export function dailyMinutes(sessions: Session[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const s of focusSessions(sessions)) {
    map.set(s.day, (map.get(s.day) || 0) + s.actualMin);
  }
  for (const [k, v] of map) map.set(k, Math.round(v * 100) / 100);
  return map;
}

export function minutesOn(sessions: Session[], day: string): number {
  return dailyMinutes(sessions).get(day) || 0;
}

/**
 * Current streak of consecutive days that reached the daily target.
 * If today has not reached the target yet, the streak counts back from yesterday
 * (today can still extend it).
 */
export function currentStreak(sessions: Session[], targetMin: number, today: string): number {
  const daily = dailyMinutes(sessions);
  const met = (d: string) => (daily.get(d) || 0) >= targetMin && targetMin > 0;
  let cursor = met(today) ? today : addDays(today, -1);
  let streak = 0;
  while (met(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
    if (streak > 20000) break;
  }
  return streak;
}

export function longestStreak(sessions: Session[], targetMin: number): number {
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
export const SEASON_START = '2026-12-01';
export const SEASON_END = '2027-12-31';

export function seasonHours(sessions: Session[], start = SEASON_START, end = SEASON_END): number {
  const min = focusSessions(sessions)
    .filter((s) => s.day >= start && s.day <= end)
    .reduce((a, s) => a + s.actualMin, 0);
  return Math.round((min / 60) * 100) / 100;
}

export function completedCount(sessions: Session[]): number {
  return focusSessions(sessions).filter((s) => s.completed).length;
}

export interface DayBar {
  day: string;
  minutes: number;
  met: boolean;
}

/** Last n days ending today, oldest first. */
export function lastNDays(sessions: Session[], today: string, n: number, targetMin: number): DayBar[] {
  const daily = dailyMinutes(sessions);
  const out: DayBar[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const minutes = daily.get(day) || 0;
    out.push({ day, minutes, met: minutes >= targetMin && targetMin > 0 });
  }
  return out;
}

export interface ProjectTotal {
  project: string;
  minutes: number;
  sessions: number;
  share: number;
}

export function byProject(sessions: Session[], filter?: (s: Session) => boolean): ProjectTotal[] {
  const map = new Map<string, { minutes: number; sessions: number }>();
  let total = 0;
  for (const s of focusSessions(sessions)) {
    if (filter && !filter(s)) continue;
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
export function weekStart(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const dow = new Date(y, m - 1, d, 12).getDay(); // 0 Sun
  const back = (dow + 6) % 7;
  return addDays(day, -back);
}

export function inWeek(s: Session, monday: string): boolean {
  const end = addDays(monday, 6);
  return s.day >= monday && s.day <= end;
}

export interface BudgetRow {
  project: string;
  targetMin: number;
  actualMin: number;
  pct: number;
}

export function weeklyBudgets(sessions: Session[], budgets: Record<string, number>, monday: string): BudgetRow[] {
  const totals = new Map(byProject(sessions, (s) => inWeek(s, monday)).map((p) => [p.project, p.minutes]));
  return Object.entries(budgets)
    .filter(([, t]) => typeof t === 'number' && t > 0)
    .map(([project, targetMin]) => {
      const actualMin = totals.get(project) || 0;
      return { project, targetMin, actualMin, pct: Math.round((actualMin / targetMin) * 100) };
    })
    .sort((a, b) => a.project.localeCompare(b.project));
}

export function recentGoals(sessions: Session[], limit = 8): string[] {
  const seen: string[] = [];
  for (let i = sessions.length - 1; i >= 0 && seen.length < limit; i--) {
    const g = sessions[i].goal;
    if (sessions[i].phase === 'focus' && g && !seen.includes(g)) seen.push(g);
  }
  return seen;
}
