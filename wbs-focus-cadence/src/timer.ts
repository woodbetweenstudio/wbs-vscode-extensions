// Pure timer state machine for Focus Cadence. No VS Code dependency, so it is unit-testable.
// Time is always passed in (epoch ms), which keeps tests deterministic.

export type Phase = 'focus' | 'break';
export type Status = 'idle' | 'running' | 'paused';

export interface Preset {
  id: string;
  label: string;
  focusMin: number;
  breakMin: number;
  custom?: boolean;
}

export const BUILTIN_PRESETS: Preset[] = [
  { id: 'classic', label: '25/5 Classic Pomodoro', focusMin: 25, breakMin: 5 },
  { id: 'deep', label: '50/10 Deep Work', focusMin: 50, breakMin: 10 },
  { id: 'ultradian', label: '90/20 Ultradian', focusMin: 90, breakMin: 20 },
];

export interface TimerState {
  status: Status;
  phase: Phase;
  presetId: string;
  presetLabel: string;
  focusMs: number;
  breakMs: number;
  /** Length of the current phase. */
  durationMs: number;
  /** Epoch ms when the current phase started (first start, not counting pauses). */
  phaseStartedAt: number;
  /** Epoch ms when the running phase will end. Only meaningful while running. */
  endsAt: number;
  /** Remaining ms captured at the moment of pausing. */
  pausedRemainingMs: number;
  goal: string;
  project: string;
  /** Completed focus blocks since the last long reset (for the cycle counter). */
  cycle: number;
}

export interface Session {
  id: string;
  /** Local calendar day of the session end, YYYY-MM-DD. */
  day: string;
  start: number;
  end: number;
  phase: Phase;
  preset: string;
  goal: string;
  project: string;
  plannedMin: number;
  actualMin: number;
  completed: boolean;
}

export type TimerEvent =
  | { type: 'focusCompleted'; session: Session }
  | { type: 'breakCompleted'; session: Session }
  | { type: 'breakSkipped' }
  | { type: 'stopped'; session?: Session };

export interface Transition {
  state: TimerState;
  events: TimerEvent[];
}

export function clampMinutes(n: unknown, fallback: number, min = 1, max = 240): number {
  const v = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, Math.round(v)));
}

export function customPreset(focusMin: unknown, breakMin: unknown): Preset {
  const f = clampMinutes(focusMin, 25);
  const b = clampMinutes(breakMin, 5);
  return { id: 'custom', label: `${f}/${b} Custom`, focusMin: f, breakMin: b, custom: true };
}

export function idleState(preset: Preset, project = ''): TimerState {
  return {
    status: 'idle',
    phase: 'focus',
    presetId: preset.id,
    presetLabel: preset.label,
    focusMs: preset.focusMin * 60000,
    breakMs: preset.breakMin * 60000,
    durationMs: preset.focusMin * 60000,
    phaseStartedAt: 0,
    endsAt: 0,
    pausedRemainingMs: 0,
    goal: '',
    project,
    cycle: 0,
  };
}

export function remainingMs(s: TimerState, now: number): number {
  if (s.status === 'running') return Math.max(0, s.endsAt - now);
  if (s.status === 'paused') return Math.max(0, s.pausedRemainingMs);
  return s.durationMs;
}

/** 0 at phase start, 1 when the phase is finished. */
export function progress(s: TimerState, now: number): number {
  if (s.status === 'idle' || s.durationMs <= 0) return 0;
  return Math.min(1, Math.max(0, 1 - remainingMs(s, now) / s.durationMs));
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function localDay(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

let counter = 0;
function sessionId(now: number): string {
  counter = (counter + 1) % 100000;
  return `${now.toString(36)}-${counter.toString(36)}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function makeSession(s: TimerState, endAt: number, completed: boolean): Session {
  const elapsed = completed ? s.durationMs : Math.max(0, s.durationMs - remainingMs(s, endAt));
  return {
    id: sessionId(endAt),
    day: localDay(endAt),
    start: s.phaseStartedAt,
    end: endAt,
    phase: s.phase,
    preset: s.presetLabel,
    goal: s.phase === 'focus' ? s.goal : '',
    project: s.project,
    plannedMin: round2(s.durationMs / 60000),
    actualMin: round2(elapsed / 60000),
    completed,
  };
}

function beginPhase(s: TimerState, phase: Phase, now: number): TimerState {
  const durationMs = phase === 'focus' ? s.focusMs : s.breakMs;
  return {
    ...s,
    status: 'running',
    phase,
    durationMs,
    phaseStartedAt: now,
    endsAt: now + durationMs,
    pausedRemainingMs: 0,
  };
}

/** Start a focus block. Allowed from idle, or from a break (which is then abandoned). */
export function start(s: TimerState, now: number, opts: { preset?: Preset; goal?: string; project?: string } = {}): Transition {
  let base = s;
  if (opts.preset) {
    const p = opts.preset;
    base = { ...base, presetId: p.id, presetLabel: p.label, focusMs: p.focusMin * 60000, breakMs: p.breakMin * 60000 };
  }
  if (opts.project !== undefined) base = { ...base, project: opts.project };
  base = { ...base, goal: (opts.goal || '').trim().slice(0, 120) };
  return { state: beginPhase(base, 'focus', now), events: [] };
}

export function pause(s: TimerState, now: number): Transition {
  if (s.status !== 'running') return { state: s, events: [] };
  return { state: { ...s, status: 'paused', pausedRemainingMs: remainingMs(s, now) }, events: [] };
}

export function resume(s: TimerState, now: number): Transition {
  if (s.status !== 'paused') return { state: s, events: [] };
  return { state: { ...s, status: 'running', endsAt: now + s.pausedRemainingMs, pausedRemainingMs: 0 }, events: [] };
}

export function toggle(s: TimerState, now: number): Transition {
  if (s.status === 'running') return pause(s, now);
  if (s.status === 'paused') return resume(s, now);
  return { state: s, events: [] };
}

/** Minimum elapsed focus time (ms) for an early stop to be logged. */
export const MIN_LOG_MS = 60000;

export function stop(s: TimerState, now: number): Transition {
  if (s.status === 'idle') return { state: s, events: [] };
  const events: TimerEvent[] = [];
  if (s.phase === 'focus') {
    const elapsed = s.durationMs - remainingMs(s, now);
    if (elapsed >= MIN_LOG_MS) events.push({ type: 'stopped', session: makeSession(s, now, false) });
    else events.push({ type: 'stopped' });
  } else {
    events.push({ type: 'stopped' });
  }
  const idle = idleState({ id: s.presetId, label: s.presetLabel, focusMin: s.focusMs / 60000, breakMin: s.breakMs / 60000 }, s.project);
  return { state: { ...idle, cycle: 0 }, events };
}

/** Reset the current phase to its full length and pause it (or return to idle when idle). */
export function reset(s: TimerState, _now: number): Transition {
  if (s.status === 'idle') return { state: s, events: [] };
  return { state: { ...s, status: 'paused', pausedRemainingMs: s.durationMs, endsAt: 0 }, events: [] };
}

export function skipBreak(s: TimerState, _now: number): Transition {
  if (s.phase !== 'break' || s.status === 'idle') return { state: s, events: [] };
  const next: TimerState = {
    ...s,
    status: 'idle',
    phase: 'focus',
    durationMs: s.focusMs,
    endsAt: 0,
    pausedRemainingMs: 0,
    goal: '',
  };
  return { state: next, events: [{ type: 'breakSkipped' }] };
}

/**
 * Advance the clock. When a running phase has reached its end, complete it:
 * focus -> logged session, then break starts automatically (if autoStartBreak);
 * break -> logged session, then idle.
 * Handles the case where VS Code was suspended across several phase ends by
 * completing at most the current phase at its scheduled end time.
 */
export function tick(s: TimerState, now: number, autoStartBreak = true): Transition {
  if (s.status !== 'running' || now < s.endsAt) return { state: s, events: [] };
  const endAt = s.endsAt;
  const session = makeSession(s, endAt, true);
  if (s.phase === 'focus') {
    const after: TimerState = { ...s, cycle: s.cycle + 1 };
    if (autoStartBreak) {
      return { state: beginPhase(after, 'break', endAt), events: [{ type: 'focusCompleted', session }] };
    }
    return {
      state: { ...after, status: 'idle', phase: 'focus', durationMs: s.focusMs, endsAt: 0 },
      events: [{ type: 'focusCompleted', session }],
    };
  }
  return {
    state: { ...s, status: 'idle', phase: 'focus', durationMs: s.focusMs, endsAt: 0, goal: '' },
    events: [{ type: 'breakCompleted', session }],
  };
}

/** Switch preset while idle. While running/paused the preset applies to the next start. */
export function selectPreset(s: TimerState, preset: Preset): TimerState {
  const next = { ...s, presetId: preset.id, presetLabel: preset.label, focusMs: preset.focusMin * 60000, breakMs: preset.breakMin * 60000 };
  if (s.status === 'idle') {
    next.phase = 'focus';
    next.durationMs = next.focusMs;
  }
  return next;
}

/** Restore a persisted state after a reload; a running timer keeps its absolute end time. */
export function restore(raw: unknown, fallback: Preset): TimerState {
  const idle = idleState(fallback);
  if (!raw || typeof raw !== 'object') return idle;
  const r = raw as Partial<TimerState>;
  if (r.status !== 'running' && r.status !== 'paused' && r.status !== 'idle') return idle;
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  return {
    status: r.status,
    phase: r.phase === 'break' ? 'break' : 'focus',
    presetId: typeof r.presetId === 'string' ? r.presetId : idle.presetId,
    presetLabel: typeof r.presetLabel === 'string' ? r.presetLabel : idle.presetLabel,
    focusMs: num(r.focusMs, idle.focusMs),
    breakMs: num(r.breakMs, idle.breakMs),
    durationMs: num(r.durationMs, idle.durationMs),
    phaseStartedAt: num(r.phaseStartedAt, 0),
    endsAt: num(r.endsAt, 0),
    pausedRemainingMs: num(r.pausedRemainingMs, 0),
    goal: typeof r.goal === 'string' ? r.goal : '',
    project: typeof r.project === 'string' ? r.project : '',
    cycle: num(r.cycle, 0),
  };
}
