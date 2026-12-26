import { DayKey, isDayKey } from './dates';

export const CATEGORIES = ['Code', 'Learning', 'Health/Fitness', 'Shipping', 'Career'] as const;
export type Category = (typeof CATEGORIES)[number];
export const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'] as const;
export type Quarter = (typeof QUARTERS)[number];

export interface KeyResult {
  id: string;
  title: string;
  progress: number; // 0–100
}

export interface Goal {
  id: string;
  title: string;
  progress: number; // 0–100
  quarter?: Quarter;
  category?: Category;
  archived: boolean;
  createdAt: string; // ISO
  completedAt?: DayKey;
  objective?: string; // Pro OKR template: the Objective this goal is a key result of
  keyResults?: KeyResult[]; // Pro OKR template
  workspace?: string; // folder name where the goal was created (Pro rollups)
}

export type ShipSource = 'manual' | 'git';

export interface Ship {
  id: string;
  day: DayKey; // local day
  text: string;
  at: string; // ISO timestamp
  source: ShipSource;
  hash?: string; // git commit hash (dedupe)
  workspace?: string; // workspace folder name
  workspacePath?: string; // workspace folder fsPath
}

export interface ShipLogData {
  version: 1;
  goals: Goal[];
  ships: Ship[];
}

export function emptyData(): ShipLogData {
  return { version: 1, goals: [], ships: [] };
}

export function clampProgress(n: unknown): number {
  const v = typeof n === 'number' ? n : Number(n);
  if (!isFinite(v)) return 0;
  return Math.max(0, Math.min(100, Math.round(v)));
}

export function isCategory(s: unknown): s is Category {
  return typeof s === 'string' && (CATEGORIES as readonly string[]).includes(s);
}

export function isQuarter(s: unknown): s is Quarter {
  return typeof s === 'string' && (QUARTERS as readonly string[]).includes(s);
}

let counter = 0;
export function newId(prefix: string): string {
  counter = (counter + 1) % 1000000;
  return prefix + '_' + Date.now().toString(36) + '_' + counter.toString(36) + Math.random().toString(36).slice(2, 6);
}

/** Defensive normalization of persisted data (never throws on corrupt input). */
export function normalizeData(raw: unknown): ShipLogData {
  const out = emptyData();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as { goals?: unknown; ships?: unknown };
  if (Array.isArray(r.goals)) {
    for (const g of r.goals as Partial<Goal>[]) {
      if (!g || typeof g !== 'object' || typeof g.title !== 'string' || !g.title.trim()) continue;
      const goal: Goal = {
        id: typeof g.id === 'string' ? g.id : newId('g'),
        title: g.title.trim(),
        progress: clampProgress(g.progress),
        archived: !!g.archived,
        createdAt: typeof g.createdAt === 'string' ? g.createdAt : new Date().toISOString(),
      };
      if (isQuarter(g.quarter)) goal.quarter = g.quarter;
      if (isCategory(g.category)) goal.category = g.category;
      if (isDayKey(g.completedAt)) goal.completedAt = g.completedAt;
      if (typeof g.objective === 'string') goal.objective = g.objective;
      if (typeof g.workspace === 'string') goal.workspace = g.workspace;
      if (Array.isArray(g.keyResults)) {
        goal.keyResults = g.keyResults
          .filter((k) => k && typeof k.title === 'string')
          .map((k) => ({ id: typeof k.id === 'string' ? k.id : newId('kr'), title: k.title, progress: clampProgress(k.progress) }));
      }
      out.goals.push(goal);
    }
  }
  if (Array.isArray(r.ships)) {
    for (const s of r.ships as Partial<Ship>[]) {
      if (!s || typeof s !== 'object' || typeof s.text !== 'string' || !isDayKey(s.day)) continue;
      const ship: Ship = {
        id: typeof s.id === 'string' ? s.id : newId('s'),
        day: s.day,
        text: s.text,
        at: typeof s.at === 'string' ? s.at : s.day + 'T12:00:00',
        source: s.source === 'git' ? 'git' : 'manual',
      };
      if (typeof s.hash === 'string') ship.hash = s.hash;
      if (typeof s.workspace === 'string') ship.workspace = s.workspace;
      if (typeof s.workspacePath === 'string') ship.workspacePath = s.workspacePath;
      out.ships.push(ship);
    }
  }
  return out;
}
