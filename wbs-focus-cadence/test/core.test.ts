import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  BUILTIN_PRESETS, Session, TimerState, customPreset, formatClock, idleState, localDay,
  pause, progress, remainingMs, reset, restore, resume, skipBreak, start, stop, tick,
} from '../src/timer';
import {
  addDays, byProject, currentStreak, dailyMinutes, lastNDays, longestStreak, minutesOn,
  recentGoals, seasonHours, weekStart, weeklyBudgets,
} from '../src/stats';
import { csvField, toCsv, toMarkdown, weeklyReport } from '../src/exportLog';
import { validateLicense } from '../src/license';
import { dashboardHtml } from '../src/dashboard';

const MIN = 60000;
const T0 = new Date(2027, 0, 4, 9, 0, 0).getTime(); // Mon Jan 4 2027, local time
const classic = BUILTIN_PRESETS[0];
const deep = BUILTIN_PRESETS[1];

function run(s: TimerState, fn: (s: TimerState) => { state: TimerState }): TimerState {
  return fn(s).state;
}

// ---------- Timer state machine ----------

test('idle shows the full preset length', () => {
  const s = idleState(classic);
  assert.equal(s.status, 'idle');
  assert.equal(formatClock(remainingMs(s, T0)), '25:00');
  assert.equal(formatClock(remainingMs(idleState(deep), T0)), '50:00');
  assert.equal(formatClock(remainingMs(idleState(BUILTIN_PRESETS[2]), T0)), '90:00');
});

test('start begins a running focus block with goal and project', () => {
  const s = start(idleState(classic), T0, { preset: deep, goal: '  Finish auth refactor ', project: 'api' }).state;
  assert.equal(s.status, 'running');
  assert.equal(s.phase, 'focus');
  assert.equal(s.goal, 'Finish auth refactor');
  assert.equal(s.project, 'api');
  assert.equal(s.endsAt, T0 + 50 * MIN);
  assert.equal(formatClock(remainingMs(s, T0 + 10 * MIN)), '40:00');
});

test('pause freezes remaining time; resume continues from it', () => {
  let s = start(idleState(classic), T0).state;
  s = pause(s, T0 + 5 * MIN).state;
  assert.equal(s.status, 'paused');
  assert.equal(remainingMs(s, T0 + 60 * MIN), 20 * MIN, 'time does not pass while paused');
  s = resume(s, T0 + 60 * MIN).state;
  assert.equal(s.status, 'running');
  assert.equal(remainingMs(s, T0 + 65 * MIN), 15 * MIN);
});

test('pause when not running and resume when not paused are no-ops', () => {
  const idle = idleState(classic);
  assert.equal(pause(idle, T0).state, idle);
  const running = start(idle, T0).state;
  assert.equal(resume(running, T0).state, running);
});

test('focus completion logs a session and starts the break automatically', () => {
  const s = start(idleState(classic), T0, { goal: '2027 Rust study', project: 'learn' }).state;
  assert.equal(tick(s, T0 + 24 * MIN).events.length, 0);
  const tr = tick(s, T0 + 25 * MIN);
  assert.equal(tr.events.length, 1);
  const e = tr.events[0];
  assert.equal(e.type, 'focusCompleted');
  if (e.type === 'focusCompleted') {
    assert.equal(e.session.actualMin, 25);
    assert.equal(e.session.plannedMin, 25);
    assert.equal(e.session.completed, true);
    assert.equal(e.session.goal, '2027 Rust study');
    assert.equal(e.session.project, 'learn');
    assert.equal(e.session.day, '2027-01-04');
  }
  assert.equal(tr.state.phase, 'break');
  assert.equal(tr.state.status, 'running');
  assert.equal(formatClock(remainingMs(tr.state, T0 + 25 * MIN)), '05:00');
  assert.equal(tr.state.cycle, 1);
});

test('focus completion returns to idle when auto-start break is off', () => {
  const s = start(idleState(classic), T0).state;
  const tr = tick(s, T0 + 30 * MIN, false);
  assert.equal(tr.events[0].type, 'focusCompleted');
  assert.equal(tr.state.status, 'idle');
  assert.equal(tr.state.phase, 'focus');
});

test('break completion logs the break and returns to idle focus', () => {
  let s = start(idleState(classic), T0).state;
  s = tick(s, T0 + 25 * MIN).state;
  const tr = tick(s, T0 + 30 * MIN);
  assert.equal(tr.events[0].type, 'breakCompleted');
  if (tr.events[0].type === 'breakCompleted') assert.equal(tr.events[0].session.phase, 'break');
  assert.equal(tr.state.status, 'idle');
  assert.equal(tr.state.phase, 'focus');
  assert.equal(formatClock(remainingMs(tr.state, T0)), '25:00');
});

test('a late tick completes the phase at its scheduled end time', () => {
  const s = start(idleState(deep), T0).state;
  const tr = tick(s, T0 + 80 * MIN);
  if (tr.events[0].type === 'focusCompleted') assert.equal(tr.events[0].session.end, T0 + 50 * MIN);
  assert.equal(remainingMs(tr.state, T0 + 80 * MIN), 0, 'break that also elapsed shows 0 until next tick');
});

test('paused timers never complete', () => {
  const s = pause(start(idleState(classic), T0).state, T0 + MIN).state;
  assert.equal(tick(s, T0 + 999 * MIN).state.status, 'paused');
});

test('skip break returns to idle without logging', () => {
  let s = start(idleState(classic), T0).state;
  s = tick(s, T0 + 25 * MIN).state;
  const tr = skipBreak(s, T0 + 26 * MIN);
  assert.equal(tr.events[0].type, 'breakSkipped');
  assert.equal(tr.state.status, 'idle');
  assert.equal(skipBreak(start(idleState(classic), T0).state, T0).events.length, 0, 'no-op during focus');
});

test('stopping early logs partial focus of at least one minute', () => {
  const s = pause(start(idleState(classic), T0, { goal: 'g' }).state, T0 + 12 * MIN).state;
  const tr = stop(s, T0 + 40 * MIN);
  assert.equal(tr.events[0].type, 'stopped');
  const e = tr.events[0];
  if (e.type === 'stopped' && e.session) {
    assert.equal(e.session.actualMin, 12);
    assert.equal(e.session.completed, false);
  } else assert.fail('expected partial session');
  assert.equal(tr.state.status, 'idle');
});

test('stopping within the first minute logs nothing', () => {
  const s = start(idleState(classic), T0).state;
  const tr = stop(s, T0 + 30000);
  assert.deepEqual(tr.events, [{ type: 'stopped' }]);
});

test('reset pauses the phase at full length', () => {
  const s = start(idleState(classic), T0).state;
  const r = reset(s, T0 + 10 * MIN).state;
  assert.equal(r.status, 'paused');
  assert.equal(remainingMs(r, T0 + 99 * MIN), 25 * MIN);
});

test('progress goes from 0 to 1', () => {
  const s = start(idleState(classic), T0).state;
  assert.equal(progress(s, T0), 0);
  assert.equal(progress(s, T0 + 12.5 * MIN), 0.5);
  assert.equal(progress(idleState(classic), T0), 0);
});

test('custom preset clamps invalid minutes', () => {
  assert.deepEqual([customPreset(45, 15).focusMin, customPreset(45, 15).breakMin], [45, 15]);
  assert.equal(customPreset(-3, 'abc').focusMin, 1);
  assert.equal(customPreset(-3, 'abc').breakMin, 5);
  assert.equal(customPreset(9999, 2).focusMin, 240);
});

test('restore keeps a running timer and rejects garbage', () => {
  const s = start(idleState(deep), T0).state;
  const r = restore(JSON.parse(JSON.stringify(s)), classic);
  assert.equal(r.endsAt, s.endsAt);
  assert.equal(restore({ status: 'weird' }, classic).status, 'idle');
  assert.equal(restore(undefined, classic).presetId, 'classic');
});

// ---------- Stats ----------

let sid = 0;
function sess(day: string, min: number, project = 'api', extra: Partial<Session> = {}): Session {
  const [y, m, d] = day.split('-').map(Number);
  const st = new Date(y, m - 1, d, 9, 0).getTime();
  return {
    id: String(++sid), day, start: st, end: st + min * MIN, phase: 'focus', preset: '25/5 Classic Pomodoro',
    goal: '', project, plannedMin: min, actualMin: min, completed: true, ...extra,
  };
}

test('daily minutes sum focus sessions only', () => {
  const list = [sess('2027-01-04', 25), sess('2027-01-04', 50), sess('2027-01-04', 5, 'api', { phase: 'break' }), sess('2027-01-05', 30)];
  assert.equal(minutesOn(list, '2027-01-04'), 75);
  assert.equal(dailyMinutes(list).get('2027-01-05'), 30);
});

test('streak counts consecutive days meeting the target, across month boundaries', () => {
  const list = [sess('2026-12-30', 120), sess('2026-12-31', 130), sess('2027-01-01', 125), sess('2027-01-02', 200)];
  assert.equal(currentStreak(list, 120, '2027-01-02'), 4);
});

test('streak is kept while today is still in progress', () => {
  const list = [sess('2027-01-01', 125), sess('2027-01-02', 200), sess('2027-01-03', 40)];
  assert.equal(currentStreak(list, 120, '2027-01-03'), 2);
  assert.equal(currentStreak(list, 120, '2027-01-04'), 0, 'yesterday missed breaks the streak');
});

test('a missed day breaks the streak; partial sessions count toward the target', () => {
  const list = [sess('2027-01-01', 130), sess('2027-01-03', 100), sess('2027-01-03', 20, 'api', { completed: false })];
  assert.equal(currentStreak(list, 120, '2027-01-03'), 1);
  assert.equal(longestStreak([sess('2027-01-01', 130), sess('2027-01-02', 130), sess('2027-01-05', 130)], 120), 2);
});

test('2027 season hours include the December 2026 ramp-up only', () => {
  const list = [sess('2026-11-30', 600), sess('2026-12-26', 90), sess('2027-06-01', 150), sess('2028-01-01', 60)];
  assert.equal(seasonHours(list), 4);
});

test('last 7 days returns oldest first with goal flags', () => {
  const bars = lastNDays([sess('2027-01-04', 130)], '2027-01-04', 7, 120);
  assert.equal(bars.length, 7);
  assert.equal(bars[0].day, '2026-12-29');
  assert.equal(bars[6].day, '2027-01-04');
  assert.equal(bars[6].met, true);
  assert.equal(bars[5].minutes, 0);
});

test('per-project aggregation totals, counts and shares', () => {
  const list = [sess('2027-01-04', 50, 'api'), sess('2027-01-04', 25, 'web'), sess('2027-01-05', 25, 'api'), sess('2027-01-05', 5, 'api', { phase: 'break' })];
  const p = byProject(list);
  assert.deepEqual(p.map((x) => [x.project, x.minutes, x.sessions, x.share]), [['api', 75, 2, 75], ['web', 25, 1, 25]]);
  assert.equal(byProject([sess('2027-01-04', 10, '')])[0].project, '(no workspace)');
});

test('week start is Monday; weekly budgets compare against that week only', () => {
  assert.equal(weekStart('2027-01-10'), '2027-01-04'); // Sunday
  assert.equal(weekStart('2027-01-04'), '2027-01-04');
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
  const list = [sess('2027-01-05', 100, 'api'), sess('2027-01-12', 300, 'api')];
  const rows = weeklyBudgets(list, { api: 200, web: 60 }, '2027-01-04');
  assert.deepEqual(rows.map((r) => [r.project, r.actualMin, r.pct]), [['api', 100, 50], ['web', 0, 0]]);
});

test('recent goals are unique, newest first', () => {
  const list = [sess('2027-01-01', 25, 'a', { goal: 'A' }), sess('2027-01-02', 25, 'a', { goal: 'B' }), sess('2027-01-03', 25, 'a', { goal: 'A' })];
  assert.deepEqual(recentGoals(list), ['A', 'B']);
});

// ---------- Export ----------

test('CSV fields follow RFC 4180', () => {
  assert.equal(csvField('plain'), 'plain');
  assert.equal(csvField('a,b'), '"a,b"');
  assert.equal(csvField('say "hi"'), '"say ""hi"""');
  assert.equal(csvField('line1\nline2'), '"line1\nline2"');
  assert.equal(csvField('crlf\r\nx'), '"crlf\r\nx"');
});

test('CSV export has header, CRLF endings and escaped goals', () => {
  const csv = toCsv([sess('2027-01-04', 25, 'api, v2', { goal: 'Ship "login", then tests' }), sess('2027-01-04', 10, 'web', { completed: false })]);
  const lines = csv.split('\r\n');
  assert.equal(lines[0], 'date,start,end,phase,preset,goal,project,planned_minutes,actual_minutes,completed');
  assert.ok(lines[1].includes('"Ship ""login"", then tests","api, v2"'), lines[1]);
  assert.ok(lines[2].endsWith(',no'));
  assert.ok(csv.endsWith('\r\n'));
  assert.equal(lines.length, 4);
});

test('Markdown export escapes pipes and includes summary and projects', () => {
  const md = toMarkdown([sess('2027-01-04', 130, 'api', { goal: 'a | b' })], { today: '2027-01-04', targetMin: 120 });
  assert.ok(md.startsWith('# Focus Cadence — Focus Log'));
  assert.ok(md.includes('| Current streak (goal 120 min/day) | 1 |'));
  assert.ok(md.includes('a \\| b'));
  assert.ok(md.includes('## Focus by project'));
  assert.ok(toMarkdown([], { today: '2027-01-04', targetMin: 120 }).includes('_No sessions logged yet._'));
});

test('weekly report covers Monday to Sunday with budgets and goals', () => {
  const list = [sess('2027-01-04', 120, 'api', { goal: 'Auth' }), sess('2027-01-06', 60, 'web'), sess('2027-01-12', 500, 'api')];
  const md = weeklyReport(list, { day: '2027-01-07', targetMin: 120, budgets: { api: 240 } });
  assert.ok(md.includes('Week of 2027-01-04 to 2027-01-10'));
  assert.ok(md.includes('| Focus minutes | 180 (3.0 h) |'));
  assert.ok(md.includes('| api | 240 | 120 | 50% |'));
  assert.ok(md.includes('- Auth — 120 min'));
  assert.ok(!md.includes('500'));
});

// ---------- License & dashboard ----------

test('license format check matches the shared WBS pattern', () => {
  assert.equal(validateLicense('ABCD1234-ABCD1234-ABCD1234-ABCD1234'), true);
  assert.equal(validateLicense('  abcd1234-abcd1234-abcd1234-abcd1234 '), true);
  assert.equal(validateLicense('ABCD1234-ABCD1234'), false);
  assert.equal(validateLicense(''), false);
});

test('dashboard HTML has a nonce CSP and safely embeds strings', () => {
  const strings = { title: '</script><b>', start: '<!--<script>' } as never;
  const html = dashboardHtml('abc123', 'vscode-resource:', strings);
  assert.ok(html.includes("script-src 'nonce-abc123'"));
  assert.ok(html.includes('<script nonce="abc123">'));
  assert.ok(!html.includes('<title></script>'));
  assert.ok(!html.includes('__NONCE__'));
  assert.ok(!html.includes('__CSP__'));
  assert.ok(!html.includes('__STRINGS__'));
  assert.ok(html.includes('\\u003c/script>'), 'strings JSON escapes <');
  assert.equal(localDay(T0), '2027-01-04');
  void run;
});
