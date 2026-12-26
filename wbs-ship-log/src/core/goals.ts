import { CATEGORIES, Category, Goal, QUARTERS, Quarter, clampProgress } from './model';
import { DayKey } from './dates';

export interface GoalFilter {
  quarter?: Quarter | 'all';
  category?: Category | 'all';
  includeArchived?: boolean;
  status?: 'all' | 'open' | 'done';
}

export function filterGoals(goals: readonly Goal[], f: GoalFilter = {}): Goal[] {
  return goals.filter((g) => {
    if (g.archived && !f.includeArchived) return false;
    if (f.quarter && f.quarter !== 'all' && g.quarter !== f.quarter) return false;
    if (f.category && f.category !== 'all' && g.category !== f.category) return false;
    if (f.status === 'open' && g.progress >= 100) return false;
    if (f.status === 'done' && g.progress < 100) return false;
    return true;
  });
}

export function isDone(g: Goal): boolean {
  return g.progress >= 100;
}

/** Set progress (clamped). Reaching 100 marks completion on today; dropping below clears it. */
export function setProgress(g: Goal, progress: number, today: DayKey): Goal {
  const p = clampProgress(progress);
  const next: Goal = { ...g, progress: p };
  if (p >= 100) next.completedAt = g.completedAt || today;
  else delete next.completedAt;
  return next;
}

export function bumpProgress(g: Goal, delta: number, today: DayKey): Goal {
  return setProgress(g, g.progress + delta, today);
}

export function toggleDone(g: Goal, today: DayKey): Goal {
  return setProgress(g, isDone(g) ? 0 : 100, today);
}

/** If a goal has key results (Pro OKR), its progress is the average of them. */
export function syncFromKeyResults(g: Goal, today: DayKey): Goal {
  if (!g.keyResults || g.keyResults.length === 0) return g;
  const avg = g.keyResults.reduce((a, k) => a + clampProgress(k.progress), 0) / g.keyResults.length;
  return setProgress(g, avg, today);
}

export interface GoalGroup {
  key: string;
  goals: Goal[];
}

/** Group by quarter Q1–Q4, with untagged goals last under "—". */
export function groupByQuarter(goals: readonly Goal[]): GoalGroup[] {
  const groups: GoalGroup[] = QUARTERS.map((q) => ({ key: q as string, goals: [] as Goal[] }));
  const none: GoalGroup = { key: '—', goals: [] };
  for (const g of goals) {
    const idx = g.quarter ? QUARTERS.indexOf(g.quarter) : -1;
    if (idx >= 0) groups[idx].goals.push(g);
    else none.goals.push(g);
  }
  const out = groups.filter((x) => x.goals.length > 0);
  if (none.goals.length) out.push(none);
  return out;
}

export function groupByCategory(goals: readonly Goal[]): GoalGroup[] {
  const groups: GoalGroup[] = CATEGORIES.map((c) => ({ key: c as string, goals: [] as Goal[] }));
  const none: GoalGroup = { key: '—', goals: [] };
  for (const g of goals) {
    const idx = g.category ? CATEGORIES.indexOf(g.category) : -1;
    if (idx >= 0) groups[idx].goals.push(g);
    else none.goals.push(g);
  }
  const out = groups.filter((x) => x.goals.length > 0);
  if (none.goals.length) out.push(none);
  return out;
}

export interface GoalStats {
  total: number;
  completed: number;
  archived: number;
  averageProgress: number; // of non-archived goals
  byQuarter: Record<Quarter, { total: number; completed: number }>;
}

export function goalStats(goals: readonly Goal[]): GoalStats {
  const active = goals.filter((g) => !g.archived);
  const byQuarter = { Q1: { total: 0, completed: 0 }, Q2: { total: 0, completed: 0 }, Q3: { total: 0, completed: 0 }, Q4: { total: 0, completed: 0 } };
  for (const g of active) {
    if (g.quarter) {
      byQuarter[g.quarter].total++;
      if (isDone(g)) byQuarter[g.quarter].completed++;
    }
  }
  return {
    total: active.length,
    completed: active.filter(isDone).length,
    archived: goals.filter((g) => g.archived).length,
    averageProgress: active.length ? Math.round(active.reduce((a, g) => a + g.progress, 0) / active.length) : 0,
    byQuarter,
  };
}

/** Parse a progress entry like "40", "40%", "+10", "-5". Returns the new absolute progress or undefined. */
export function parseProgressInput(input: string, current: number): number | undefined {
  const s = input.trim().replace(/%$/, '').trim();
  if (!/^[-+]?\d+(\.\d+)?$/.test(s)) return undefined;
  const n = Number(s);
  if (s.startsWith('+') || s.startsWith('-')) return clampProgress(current + n);
  return clampProgress(n);
}
