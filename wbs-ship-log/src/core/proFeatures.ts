
import { DayKey, addDays, prettyDay, startOfIsoWeek, weekday } from './dates';
import { Goal, Quarter, Ship, ShipLogData, newId } from './model';
import { activeDays, countsByDay, currentStreak, longestStreakInRange } from './streaks';
import { isDone } from './goals';

const BT = String.fromCharCode(96);

// ---------- Multi-workspace rollups (Pro) ----------

export interface WorkspaceRollup {
  workspace: string;
  ships: number;
  activeDays: number;
  currentStreak: number;
  lastShipDay?: DayKey;
  goals: number;
  goalsCompleted: number;
}

export function rollupByWorkspace(data: ShipLogData, today: DayKey, year = 2027): WorkspaceRollup[] {
  const names = new Set<string>();
  const shipsBy = new Map<string, Ship[]>();
  for (const s of data.ships) {
    if (!s.day.startsWith(String(year) + '-')) continue;
    const k = s.workspace || '(no workspace)';
    names.add(k);
    if (!shipsBy.has(k)) shipsBy.set(k, []);
    shipsBy.get(k)!.push(s);
  }
  for (const g of data.goals) if (g.workspace && !g.archived) names.add(g.workspace);
  const out: WorkspaceRollup[] = [];
  for (const name of names) {
    const ships = shipsBy.get(name) || [];
    const days = activeDays(ships);
    const goals = data.goals.filter((g) => !g.archived && g.workspace === name);
    const sorted = Array.from(days).sort();
    const r: WorkspaceRollup = {
      workspace: name,
      ships: ships.length,
      activeDays: days.size,
      currentStreak: currentStreak(days, today),
      goals: goals.length,
      goalsCompleted: goals.filter(isDone).length,
    };
    if (sorted.length) r.lastShipDay = sorted[sorted.length - 1];
    out.push(r);
  }
  return out.sort((a, b) => b.ships - a.ships || a.workspace.localeCompare(b.workspace));
}

// ---------- Quarterly OKR templates (Pro) ----------

export interface OkrTemplate {
  id: string;
  name: string;
  objective: string;
  keyResults: string[];
  category: Goal['category'];
}

export const BUILTIN_OKR_TEMPLATES: OkrTemplate[] = [
  {
    id: 'ship-cadence',
    name: 'Shipping cadence',
    objective: 'Ship small, valuable changes every week',
    keyResults: ['Ship at least 3 improvements per week', 'Keep a 20-day shipping streak', 'Cut release lead time in half'],
    category: 'Shipping',
  },
  {
    id: 'code-quality',
    name: 'Code quality',
    objective: 'Make the codebase easier and safer to change',
    keyResults: ['Raise test coverage to 80%', 'Bring lint and type errors to zero', 'Refactor the two riskiest modules'],
    category: 'Code',
  },
  {
    id: 'learning',
    name: 'Learning & growth',
    objective: 'Grow one skill that compounds all year',
    keyResults: ['Finish one course or book per month', 'Build one side project with the new skill', 'Write 6 learning notes or posts'],
    category: 'Learning',
  },
  {
    id: 'health',
    name: 'Health & focus',
    objective: 'Protect energy so deep work stays sustainable',
    keyResults: ['Exercise 3 times per week', 'Take a real break every 90 minutes of focus', 'Sleep 7+ hours on work nights'],
    category: 'Health/Fitness',
  },
  {
    id: 'career',
    name: 'Career',
    objective: 'Make my work visible and grow my impact',
    keyResults: ['Share a monthly progress update', 'Mentor or pair with someone regularly', 'Lead one project end to end'],
    category: 'Career',
  },
];

export function isOkrTemplate(x: unknown): x is OkrTemplate {
  if (!x || typeof x !== 'object') return false;
  const t = x as Partial<OkrTemplate>;
  return typeof t.name === 'string' && typeof t.objective === 'string' && Array.isArray(t.keyResults) && t.keyResults.every((k) => typeof k === 'string');
}

/** Turn an OKR template into goals: one goal per key result, tagged with the objective and quarter. */
export function goalsFromTemplate(t: OkrTemplate, quarter: Quarter, now = new Date(), workspace?: string): Goal[] {
  return t.keyResults.map((kr) => {
    const g: Goal = {
      id: newId('g'),
      title: kr,
      progress: 0,
      quarter,
      archived: false,
      createdAt: now.toISOString(),
      objective: t.objective,
    };
    if (t.category) g.category = t.category;
    if (workspace) g.workspace = workspace;
    return g;
  });
}

// ---------- Friday retro / standup digest (Pro) ----------

export function isFriday(day: DayKey): boolean {
  return weekday(day) === 5;
}

/** The Monday–Friday work week that ends on the Friday of the week containing "day". */
export function workWeekOf(day: DayKey): { monday: DayKey; friday: DayKey } {
  const monday = startOfIsoWeek(day);
  return { monday, friday: addDays(monday, 4) };
}

function esc(s: string): string {
  return s.replace(/([\\*_\[\]<>|])/g, '\\$1');
}

/**
 * Friday Markdown retro + standup digest for the work week containing "day".
 * Sections: shipped this week, goals moved / completed, streak, and prompts for next week.
 */
export function fridayDigest(data: ShipLogData, day: DayKey): string {
  const { monday, friday } = workWeekOf(day);
  const week = data.ships.filter((s) => s.day >= monday && s.day <= friday);
  const counts = countsByDay(week);
  const L: string[] = [];
  L.push('# Friday Retro — ' + prettyDay(friday), '');
  L.push('_Work week ' + monday + ' to ' + friday + '. Generated locally by Ship Log 2027 Pro._', '');
  L.push('## Standup snapshot', '');
  L.push('- Shipped this week: **' + week.length + '** across **' + counts.size + '** days');
  L.push('- Current streak: **' + currentStreak(activeDays(data.ships), day) + ' days**');
  L.push('- Longest streak this week: **' + longestStreakInRange(activeDays(week), monday, friday) + ' days**', '');
  L.push('## What I shipped', '');
  if (!week.length) L.push('_No ships logged this week yet._');
  for (let d = monday; d <= friday; d = addDays(d, 1)) {
    const items = week.filter((s) => s.day === d).sort((a, b) => a.at.localeCompare(b.at));
    if (!items.length) continue;
    L.push('**' + prettyDay(d) + '**', '');
    for (const s of items) L.push('- ' + esc(s.text) + (s.hash ? ' (' + BT + s.hash.slice(0, 7) + BT + ')' : '') + (s.workspace ? ' · ' + esc(s.workspace) : ''));
    L.push('');
  }
  const goals = data.goals.filter((g) => !g.archived);
  const completedThisWeek = goals.filter((g) => g.completedAt && g.completedAt >= monday && g.completedAt <= friday);
  L.push('## Goals completed this week', '');
  if (!completedThisWeek.length) L.push('_None completed this week._');
  for (const g of completedThisWeek) L.push('- [x] ' + esc(g.title) + (g.quarter ? ' _(' + g.quarter + ')_' : ''));
  L.push('', '## Goals in progress', '');
  const open = goals.filter((g) => !isDone(g)).sort((a, b) => b.progress - a.progress);
  if (!open.length) L.push('_No open goals._');
  for (const g of open) L.push('- [ ] ' + esc(g.title) + ' — ' + g.progress + '%' + (g.quarter ? ' _(' + g.quarter + ')_' : ''));
  L.push('', '## Retro prompts', '');
  L.push('- What went well this week?');
  L.push('- What slowed me down?');
  L.push('- What is the one thing I will ship next week?', '');
  return L.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}
