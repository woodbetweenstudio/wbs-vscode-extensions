
import { DayKey, addDays, isoWeek, prettyDay, startOfIsoWeek } from './dates';
import { Goal, Ship, ShipLogData } from './model';
import { activeDays, countsByDay, currentStreak, longestStreakInRange } from './streaks';
import { goalStats, isDone } from './goals';

export type RecapScope = 'week' | 'year';
export type RecapFormat = 'markdown' | 'json';

const BT = String.fromCharCode(96);

export interface RecapRange {
  from: DayKey;
  to: DayKey;
  label: string;
}

export function recapRange(scope: RecapScope, today: DayKey, year = 2027): RecapRange {
  if (scope === 'week') {
    const from = startOfIsoWeek(today);
    const to = addDays(from, 6);
    const w = isoWeek(today);
    return { from, to, label: 'Week ' + w.week + ', ' + w.year + ' (' + from + ' to ' + to + ')' };
  }
  return { from: year + '-01-01', to: year + '-12-31', label: String(year) };
}

export interface RecapDay {
  day: DayKey;
  ships: { text: string; source: string; hash?: string; workspace?: string }[];
}

export interface Recap {
  title: string;
  scope: RecapScope;
  range: RecapRange;
  generatedOn: DayKey;
  summary: {
    totalShips: number;
    activeDays: number;
    currentStreak: number;
    longestStreakInRange: number;
    goalsTotal: number;
    goalsCompleted: number;
    averageGoalProgress: number;
  };
  days: RecapDay[];
  goals: { title: string; progress: number; quarter?: string; category?: string; done: boolean; objective?: string }[];
  byWorkspace?: Record<string, number>;
}

export interface RecapOptions {
  includeWorkspace?: boolean; // Pro rollups annotate workspace names
}

export function buildRecap(data: ShipLogData, scope: RecapScope, today: DayKey, opts: RecapOptions = {}, year = 2027): Recap {
  const range = recapRange(scope, today, year);
  const inRange = data.ships.filter((s) => s.day >= range.from && s.day <= range.to);
  const byDay = new Map<DayKey, Ship[]>();
  for (const s of inRange) {
    if (!byDay.has(s.day)) byDay.set(s.day, []);
    byDay.get(s.day)!.push(s);
  }
  const days: RecapDay[] = Array.from(byDay.keys()).sort().map((day) => ({
    day,
    ships: byDay.get(day)!.slice().sort((a, b) => a.at.localeCompare(b.at)).map((s) => {
      const o: RecapDay['ships'][number] = { text: s.text, source: s.source };
      if (s.hash) o.hash = s.hash.slice(0, 7);
      if (opts.includeWorkspace && s.workspace) o.workspace = s.workspace;
      return o;
    }),
  }));
  const gs = goalStats(data.goals);
  const goals = data.goals.filter((g) => !g.archived).map((g: Goal) => {
    const o: Recap['goals'][number] = { title: g.title, progress: g.progress, done: isDone(g) };
    if (g.quarter) o.quarter = g.quarter;
    if (g.category) o.category = g.category;
    if (g.objective) o.objective = g.objective;
    return o;
  });
  const recap: Recap = {
    title: scope === 'week' ? 'Ship Log — Weekly Recap, ' + range.label : 'Ship Log ' + year + ' — Year Recap',
    scope,
    range,
    generatedOn: today,
    summary: {
      totalShips: inRange.length,
      activeDays: activeDays(inRange).size,
      currentStreak: currentStreak(activeDays(data.ships), today),
      longestStreakInRange: longestStreakInRange(activeDays(inRange), range.from, range.to),
      goalsTotal: gs.total,
      goalsCompleted: gs.completed,
      averageGoalProgress: gs.averageProgress,
    },
    days,
    goals,
  };
  if (opts.includeWorkspace) {
    const bw: Record<string, number> = {};
    for (const s of inRange) {
      const k = s.workspace || '(no workspace)';
      bw[k] = (bw[k] || 0) + 1;
    }
    recap.byWorkspace = bw;
  }
  return recap;
}

function mdEscape(s: string): string {
  return s.replace(/([\\*_\[\]<>|])/g, '\\$1').replace(new RegExp(BT, 'g'), '\\' + BT);
}

function bar(p: number, width = 10): string {
  const filled = Math.round((p / 100) * width);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

export function recapToMarkdown(r: Recap): string {
  const L: string[] = [];
  L.push('# ' + r.title, '');
  L.push('_Generated ' + prettyDay(r.generatedOn) + ' by Ship Log 2027 (Wood Between Studio). All data stays on your machine._', '');
  L.push('## Summary', '');
  L.push('| Metric | Value |', '| --- | --- |');
  L.push('| Ships logged | ' + r.summary.totalShips + ' |');
  L.push('| Active shipping days | ' + r.summary.activeDays + ' |');
  L.push('| Current streak | ' + r.summary.currentStreak + ' days |');
  L.push('| Longest streak in range | ' + r.summary.longestStreakInRange + ' days |');
  L.push('| Goals completed | ' + r.summary.goalsCompleted + ' / ' + r.summary.goalsTotal + ' |');
  L.push('| Average goal progress | ' + r.summary.averageGoalProgress + '% |', '');
  if (r.byWorkspace) {
    L.push('## By workspace', '');
    for (const [k, v] of Object.entries(r.byWorkspace).sort((a, b) => b[1] - a[1])) L.push('- ' + mdEscape(k) + ': ' + v);
    L.push('');
  }
  L.push('## Goals', '');
  if (!r.goals.length) L.push('_No goals yet._');
  for (const g of r.goals) {
    const tags = [g.quarter, g.category].filter(Boolean).join(', ');
    L.push('- [' + (g.done ? 'x' : ' ') + '] ' + mdEscape(g.title) + ' — ' + BT + bar(g.progress) + BT + ' ' + g.progress + '%' + (tags ? ' _(' + tags + ')_' : '') + (g.objective ? ' · Objective: ' + mdEscape(g.objective) : ''));
  }
  L.push('', '## Ship log', '');
  if (!r.days.length) L.push('_Nothing logged in this range yet._');
  for (const d of r.days) {
    L.push('### ' + prettyDay(d.day), '');
    for (const s of d.ships) {
      L.push('- ' + mdEscape(s.text) + (s.hash ? ' (' + BT + s.hash + BT + ')' : '') + (s.workspace ? ' · ' + mdEscape(s.workspace) : ''));
    }
    L.push('');
  }
  return L.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

export function recapToJson(r: Recap): string {
  return JSON.stringify(r, null, 2) + '\n';
}

export function renderRecap(r: Recap, format: RecapFormat): string {
  return format === 'json' ? recapToJson(r) : recapToMarkdown(r);
}

export function recapFileName(r: Recap, format: RecapFormat): string {
  const ext = format === 'json' ? 'json' : 'md';
  if (r.scope === 'week') {
    const w = isoWeek(r.range.from);
    return 'ship-log-' + w.year + '-W' + String(w.week).padStart(2, '0') + '.' + ext;
  }
  return 'ship-log-' + r.range.from.slice(0, 4) + '-recap.' + ext;
}

export { countsByDay };
