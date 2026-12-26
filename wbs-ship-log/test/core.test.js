
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('child_process');
const path = require('path');

const D = require('../dist/core/dates');
const S = require('../dist/core/streaks');
const G = require('../dist/core/gitlog');
const GO = require('../dist/core/goals');
const H = require('../dist/core/heatmap');
const R = require('../dist/core/recap');
const P = require('../dist/core/proFeatures');
const M = require('../dist/core/model');
const L = require('../dist/license');
const DASH = require('../dist/dashboard');

let n = 0;
const ship = (day, text = 'win', extra = {}) => ({ id: 's' + ++n, day, text, at: day + 'T12:00:00.000Z', source: 'manual', ...extra });
const goal = (title, extra = {}) => ({ id: 'g' + ++n, title, progress: 0, archived: false, createdAt: '2027-01-01T00:00:00Z', ...extra });

// ---------- dates ----------
test('localDayKey uses local calendar components', () => {
  const d = new Date(2027, 0, 1, 0, 30);
  assert.equal(D.localDayKey(d), '2027-01-01');
  const e = new Date(2027, 11, 31, 23, 59);
  assert.equal(D.localDayKey(e), '2027-12-31');
});

test('addDays crosses month, year and DST boundaries', () => {
  assert.equal(D.addDays('2027-01-31', 1), '2027-02-01');
  assert.equal(D.addDays('2027-01-01', -1), '2026-12-31');
  assert.equal(D.addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(D.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(D.addDays('2027-03-13', 1), '2027-03-14'); // US DST start 2027
  assert.equal(D.addDays('2027-11-06', 1), '2027-11-07'); // US DST end 2027
  assert.equal(D.diffDays('2027-01-01', '2027-12-31'), 364);
});

test('isDayKey validates real dates', () => {
  assert.ok(D.isDayKey('2027-02-28'));
  assert.ok(!D.isDayKey('2027-02-29'));
  assert.ok(!D.isDayKey('2027-13-01'));
  assert.ok(!D.isDayKey('yesterday'));
});

test('weekday and ISO week helpers', () => {
  assert.equal(D.weekday('2027-01-01'), 5); // Friday
  assert.equal(D.startOfIsoWeek('2027-01-03'), '2026-12-28'); // Sunday -> previous Monday
  assert.equal(D.startOfIsoWeek('2027-01-04'), '2027-01-04');
  assert.deepEqual(D.isoWeek('2027-01-01'), { year: 2026, week: 53 });
  assert.deepEqual(D.isoWeek('2027-01-04'), { year: 2027, week: 1 });
  assert.equal(D.quarterOf('2027-03-31'), 1);
  assert.equal(D.quarterOf('2027-04-01'), 2);
  assert.equal(D.quarterOf('2027-12-31'), 4);
});

// ---------- streaks ----------
test('current streak counts consecutive days ending today', () => {
  const days = ['2027-03-01', '2027-03-02', '2027-03-03'];
  assert.equal(S.currentStreak(days, '2027-03-03'), 3);
});

test('current streak stays alive if today is empty but yesterday shipped', () => {
  const days = ['2027-03-01', '2027-03-02', '2027-03-03'];
  assert.equal(S.currentStreak(days, '2027-03-04'), 3);
  assert.ok(S.streakAtRisk(days, '2027-03-04'));
  assert.equal(S.currentStreak(days, '2027-03-05'), 0);
});

test('current streak breaks on a gap and ignores future days', () => {
  assert.equal(S.currentStreak(['2027-03-01', '2027-03-03', '2027-03-04'], '2027-03-04'), 2);
  assert.equal(S.currentStreak(['2027-03-04', '2027-03-05', '2027-03-06'], '2027-03-04'), 1);
});

test('streak across month/year and DST boundaries', () => {
  assert.equal(S.currentStreak(['2026-12-30', '2026-12-31', '2027-01-01'], '2027-01-01'), 3);
  assert.equal(S.currentStreak(['2027-02-27', '2027-02-28', '2027-03-01'], '2027-03-01'), 3);
  assert.equal(S.currentStreak(['2027-03-13', '2027-03-14', '2027-03-15'], '2027-03-15'), 3);
  assert.equal(S.currentStreak(['2027-11-06', '2027-11-07', '2027-11-08'], '2027-11-08'), 3);
  assert.equal(S.longestStreak(['2027-03-13', '2027-03-14', '2027-03-15', '2027-11-07']), 3);
});

test('duplicate ships on the same day count once for streaks', () => {
  assert.equal(S.currentStreak(['2027-05-01', '2027-05-01', '2027-05-02'], '2027-05-02'), 2);
  assert.equal(S.longestStreak(['2027-05-01', '2027-05-01']), 1);
});

test('longest streak finds the best run anywhere', () => {
  assert.equal(S.longestStreak([]), 0);
  assert.equal(S.longestStreak(['2027-01-05']), 1);
  const days = ['2027-01-01', '2027-01-02', '2027-01-10', '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-20'];
  assert.equal(S.longestStreak(days), 4);
  assert.equal(S.longestStreakInRange(days, '2027-01-01', '2027-01-11'), 2);
});

test('streakStats summarizes ships', () => {
  const ships = [ship('2027-06-01'), ship('2027-06-02'), ship('2027-06-02'), ship('2027-06-03'), ship('2026-12-31')];
  const st = S.streakStats(ships, '2027-06-03');
  assert.equal(st.current, 3);
  assert.equal(st.longest, 3);
  assert.equal(st.todayCount, 1);
  assert.equal(st.totalShips, 5);
  const y = S.streakStats(ships, '2027-06-03', 2027);
  assert.equal(y.totalShips, 4);
  assert.equal(y.activeDays, 3);
});

// Day-boundary behaviour in specific time zones, run in child processes with TZ set.
function inTz(tz, code) {
  const out = execFileSync(process.execPath, ['-e', code], { env: { ...process.env, TZ: tz }, cwd: path.join(__dirname, '..') });
  return JSON.parse(String(out));
}

test('git author dates map to the LOCAL day (Chicago vs Tokyo vs UTC)', () => {
  const code = "const D=require('./dist/core/dates');const G=require('./dist/core/gitlog');" +
    "const line=(h,iso)=>h+'\\x1f'+iso+'\\x1fdev@example.com\\x1fFix';" +
    "const out=[line('aaaaaaa1','2027-03-02T03:30:00Z'),line('aaaaaaa2','2027-03-01T23:30:00-06:00'),line('aaaaaaa3','2027-03-02T00:10:00+09:00')].join('\\n');" +
    "console.log(JSON.stringify(G.parseGitLog(out).map(c=>[c.day,c.time])));";
  assert.deepEqual(inTz('America/Chicago', code), [['2027-03-01', '21:30'], ['2027-03-01', '23:30'], ['2027-03-01', '09:10']]);
  assert.deepEqual(inTz('Asia/Tokyo', code), [['2027-03-02', '12:30'], ['2027-03-02', '14:30'], ['2027-03-02', '00:10']]);
  assert.deepEqual(inTz('UTC', code), [['2027-03-02', '03:30'], ['2027-03-02', '05:30'], ['2027-03-01', '15:10']]);
});

test('late-evening local commits stay on the local day across DST change', () => {
  const code = "const D=require('./dist/core/dates');" +
    "console.log(JSON.stringify([D.localDayOfIso('2027-03-14T04:30:00Z'),D.localDayOfIso('2027-11-07T05:30:00Z'),D.localDayKey(new Date('2027-07-01T04:59:00Z'))]));";
  // Chicago: 2027-03-13 23:30 CDT-before? March 14 2027 DST starts 2am; 04:30Z = 22:30 CST on Mar 13.
  assert.deepEqual(inTz('America/Chicago', code), ['2027-03-13', '2027-11-07', '2027-06-30']);
});

// ---------- git log parser ----------
test('parseGitLog parses unit-separated git output', () => {
  const out = [
    'a1b2c3d4e5f6a7b8\x1f2027-04-05T10:15:00-05:00\x1fdev@example.com\x1fAdd streak heatmap',
    'b2c3d4e5f6a7b8c9\x1f2027-04-05T18:00:00-05:00\x1fother@example.com\x1fFix: handle | pipes \x1f oddly',
    '',
    'not a commit',
  ].join('\n');
  const commits = G.parseGitLog(out);
  assert.equal(commits.length, 2);
  assert.equal(commits[0].shortHash, 'a1b2c3d');
  assert.equal(commits[0].subject, 'Add streak heatmap');
  assert.equal(commits[0].authorEmail, 'dev@example.com');
  assert.equal(commits[1].subject, 'Fix: handle | pipes   oddly');
});

test('parseGitLog handles CRLF and oneline fallback', () => {
  const c = G.parseGitLog('a1b2c3d4\x1f2027-04-05T10:15:00Z\x1fx@y.z\x1fOne\r\nb2c3d4e5\x1f2027-04-05T11:15:00Z\x1fx@y.z\x1fTwo\r\n');
  assert.deepEqual(c.map((x) => x.subject), ['One', 'Two']);
  assert.equal(G.parseGitLog('abc1234 Something shipped').length, 0);
  const fb = G.parseGitLog('abc1234 Something shipped', '2027-04-05');
  assert.equal(fb[0].day, '2027-04-05');
});

test('selectCommitsForDay filters by day, author and already-imported hashes', () => {
  const commits = G.parseGitLog([
    'a1b2c3d4e5f6\x1f2027-04-05T10:15:00Z\x1fMe@Example.com\x1fMine today',
    'b1b2c3d4e5f6\x1f2027-04-05T11:15:00Z\x1fother@example.com\x1fTheirs today',
    'c1b2c3d4e5f6\x1f2027-04-03T11:15:00Z\x1fme@example.com\x1fMine earlier',
    'd1b2c3d4e5f6\x1f2027-04-05T12:15:00Z\x1fme@example.com\x1fMine already imported',
    'a1b2c3d4e5f6\x1f2027-04-05T10:15:00Z\x1fMe@Example.com\x1fDuplicate line',
  ].join('\n'));
  const day = commits[0].day;
  const mine = G.selectCommitsForDay(commits, { day, authorEmail: 'me@example.com', existingHashes: ['d1b2c3d4e5f6'] });
  assert.deepEqual(mine.map((c) => c.subject), ['Mine today']);
  const all = G.selectCommitsForDay(commits, { day });
  assert.equal(all.length, 3);
  assert.deepEqual(G.gitLogArgs().slice(0, 4), ['log', '--no-merges', '-n', '500']);
  assert.ok(!G.gitLogArgs().some((a) => a.startsWith('--since')));
});

// ---------- goals ----------
test('progress is clamped and completion date is tracked', () => {
  let g = goal('Ship weekly');
  g = GO.setProgress(g, 150, '2027-02-01');
  assert.equal(g.progress, 100);
  assert.equal(g.completedAt, '2027-02-01');
  g = GO.setProgress(g, 100, '2027-02-05');
  assert.equal(g.completedAt, '2027-02-01');
  g = GO.bumpProgress(g, -30, '2027-02-06');
  assert.equal(g.progress, 70);
  assert.equal(g.completedAt, undefined);
  g = GO.setProgress(g, -10, '2027-02-06');
  assert.equal(g.progress, 0);
  g = GO.toggleDone(g, '2027-02-07');
  assert.equal(g.progress, 100);
  g = GO.toggleDone(g, '2027-02-07');
  assert.equal(g.progress, 0);
});

test('parseProgressInput accepts absolute and relative values', () => {
  assert.equal(GO.parseProgressInput('40', 10), 40);
  assert.equal(GO.parseProgressInput('40%', 10), 40);
  assert.equal(GO.parseProgressInput('+10', 35), 45);
  assert.equal(GO.parseProgressInput('-5', 3), 0);
  assert.equal(GO.parseProgressInput('+50', 80), 100);
  assert.equal(GO.parseProgressInput('abc', 10), undefined);
});

test('filter goals by quarter Q1–Q4, category, status and archived', () => {
  const goals = [
    goal('a', { quarter: 'Q1', category: 'Code' }),
    goal('b', { quarter: 'Q2', category: 'Learning', progress: 100 }),
    goal('c', { quarter: 'Q1', category: 'Shipping', archived: true }),
    goal('d', { quarter: 'Q4', category: 'Health/Fitness' }),
    goal('e', { category: 'Career' }),
  ];
  assert.deepEqual(GO.filterGoals(goals, { quarter: 'Q1' }).map((g) => g.title), ['a']);
  assert.deepEqual(GO.filterGoals(goals, { quarter: 'Q1', includeArchived: true }).map((g) => g.title), ['a', 'c']);
  assert.deepEqual(GO.filterGoals(goals, { category: 'Learning' }).map((g) => g.title), ['b']);
  assert.deepEqual(GO.filterGoals(goals, { status: 'done' }).map((g) => g.title), ['b']);
  assert.deepEqual(GO.filterGoals(goals, { quarter: 'Q3' }), []);
  assert.equal(GO.filterGoals(goals).length, 4);
  assert.deepEqual(GO.groupByQuarter(GO.filterGoals(goals)).map((x) => x.key), ['Q1', 'Q2', 'Q4', '—']);
  assert.deepEqual(GO.groupByCategory(GO.filterGoals(goals)).map((x) => x.key), ['Code', 'Learning', 'Health/Fitness', 'Career']);
});

test('goalStats counts active goals and per-quarter completion', () => {
  const goals = [goal('a', { quarter: 'Q1', progress: 100 }), goal('b', { quarter: 'Q1', progress: 50 }), goal('c', { archived: true, progress: 100 })];
  const s = GO.goalStats(goals);
  assert.equal(s.total, 2);
  assert.equal(s.completed, 1);
  assert.equal(s.archived, 1);
  assert.equal(s.averageProgress, 75);
  assert.deepEqual(s.byQuarter.Q1, { total: 2, completed: 1 });
});

test('normalizeData survives corrupt persisted data', () => {
  const d = M.normalizeData({ goals: [{ title: 'ok', progress: '55', quarter: 'Q9' }, null, { title: '' }], ships: [{ day: 'bad', text: 'x' }, { day: '2027-01-02', text: 'y' }] });
  assert.equal(d.goals.length, 1);
  assert.equal(d.goals[0].progress, 55);
  assert.equal(d.goals[0].quarter, undefined);
  assert.equal(d.ships.length, 1);
  assert.deepEqual(M.normalizeData(undefined), { version: 1, goals: [], ships: [] });
});

// ---------- heatmap ----------
test('heatmap buckets map counts to levels', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 12].map(H.heatLevel), [0, 1, 2, 2, 3, 3, 4, 4]);
});

test('2027 heatmap covers the full year in week columns', () => {
  const counts = new Map([['2027-01-01', 2], ['2027-12-31', 7], ['2027-06-15', 1]]);
  const hm = H.buildHeatmap(counts, 2027, 0, '2027-06-20');
  const cells = hm.weeks.flat().filter((c) => c.inYear);
  assert.equal(cells.length, 365);
  assert.ok(hm.weeks.every((w) => w.length === 7));
  assert.equal(hm.weeks.length, 53); // Jan 1 2027 is Friday; grid spans 53 Sunday-start weeks
  assert.equal(hm.weeks[0][5].day, '2027-01-01');
  assert.equal(cells.find((c) => c.day === '2027-01-01').level, 2);
  assert.equal(cells.find((c) => c.day === '2027-12-31').level, 4);
  assert.equal(cells.find((c) => c.day === '2027-06-21').future, true);
  assert.equal(cells.find((c) => c.day === '2027-06-15').future, false);
  assert.equal(hm.total, 10);
  assert.equal(hm.activeDays, 3);
  assert.equal(hm.months.length, 12);
  assert.equal(hm.months[0].label, 'Jan');
  const mon = H.buildHeatmap(counts, 2027, 1);
  assert.equal(mon.weeks[0][4].day, '2027-01-01');
  const svg = H.heatmapSvg(hm);
  assert.equal((svg.match(/<rect /g) || []).length, 365);
  assert.match(svg, /2027-12-31: 7 ships/);
});

// ---------- recap export ----------
test('weekly and yearly recaps export to Markdown and JSON', () => {
  const data = {
    version: 1,
    goals: [goal('Release v2', { quarter: 'Q1', category: 'Shipping', progress: 60 }), goal('Old', { archived: true })],
    ships: [ship('2027-03-01', 'Earlier'), ship('2027-03-08', 'Fix login bug'), ship('2027-03-10', 'Add export', { source: 'git', hash: 'abcdef1234567' }), ship('2027-03-14', 'Next week')],
  };
  const wk = R.buildRecap(data, 'week', '2027-03-10');
  assert.equal(wk.range.from, '2027-03-08');
  assert.equal(wk.range.to, '2027-03-14');
  assert.equal(wk.summary.totalShips, 3);
  assert.equal(wk.goals.length, 1);
  const md = R.renderRecap(wk, 'markdown');
  assert.match(md, /^# Ship Log — Weekly Recap/);
  assert.match(md, /Fix login bug/);
  assert.match(md, /abcdef1/);
  assert.match(md, /Release v2/);
  assert.doesNotMatch(md, /Earlier/);
  const json = JSON.parse(R.renderRecap(wk, 'json'));
  assert.equal(json.summary.totalShips, 3);
  assert.equal(json.days.length, 3);
  assert.equal(R.recapFileName(wk, 'json'), 'ship-log-2027-W10.json');
  const yr = R.buildRecap(data, 'year', '2027-03-10');
  assert.equal(yr.summary.totalShips, 4);
  assert.equal(R.recapFileName(yr, 'markdown'), 'ship-log-2027-recap.md');
  assert.match(R.renderRecap(yr, 'markdown'), /Year Recap/);
});

test('recap escapes Markdown in ship text', () => {
  const data = { version: 1, goals: [], ships: [ship('2027-03-08', 'Use *bold* and [link]')] };
  const md = R.renderRecap(R.buildRecap(data, 'week', '2027-03-10'), 'markdown');
  assert.match(md, /Use \\\*bold\\\* and \\\[link\\\]/);
});

// ---------- Pro features ----------
test('workspace rollup aggregates per workspace', () => {
  const data = { version: 1, goals: [goal('g', { workspace: 'api', progress: 100 })], ships: [
    ship('2027-05-01', 'a', { workspace: 'web' }), ship('2027-05-02', 'b', { workspace: 'web' }), ship('2027-05-02', 'c', { workspace: 'api' }),
  ] };
  const r = P.rollupByWorkspace(data, '2027-05-02');
  assert.equal(r[0].workspace, 'web');
  assert.equal(r[0].ships, 2);
  assert.equal(r[0].currentStreak, 2);
  const api = r.find((x) => x.workspace === 'api');
  assert.equal(api.goalsCompleted, 1);
});

test('OKR templates create quarter-tagged key result goals', () => {
  const tpl = P.BUILTIN_OKR_TEMPLATES[0];
  assert.ok(P.isOkrTemplate(tpl));
  assert.ok(!P.isOkrTemplate({ name: 'x' }));
  const goals = P.goalsFromTemplate(tpl, 'Q2', new Date('2027-04-01T00:00:00Z'));
  assert.equal(goals.length, tpl.keyResults.length);
  assert.ok(goals.every((g) => g.quarter === 'Q2' && g.objective === tpl.objective && g.progress === 0));
});

test('Friday digest covers the Monday–Friday work week', () => {
  assert.ok(P.isFriday('2027-03-12'));
  assert.ok(!P.isFriday('2027-03-11'));
  assert.deepEqual(P.workWeekOf('2027-03-12'), { monday: '2027-03-08', friday: '2027-03-12' });
  const data = { version: 1, goals: [goal('Done goal', { progress: 100, completedAt: '2027-03-10' }), goal('Open goal', { progress: 40 })], ships: [
    ship('2027-03-07', 'Sunday before'), ship('2027-03-09', 'Tuesday ship'),
  ] };
  const md = P.fridayDigest(data, '2027-03-12');
  assert.match(md, /# Friday Retro/);
  assert.match(md, /Tuesday ship/);
  assert.doesNotMatch(md, /Sunday before/);
  assert.match(md, /\[x\] Done goal/);
  assert.match(md, /Open goal — 40%/);
});

test('license format check matches the shared WBS pattern', () => {
  assert.ok(L.validateLicense('ABCD1234-EFGH5678-IJKL9012-MNOP3456'));
  assert.ok(L.validateLicense('  abcd1234-efgh5678-ijkl9012-mnop3456 '));
  assert.ok(!L.validateLicense('ABCD1234-EFGH5678'));
  assert.ok(!L.validateLicense(''));
});

// ---------- dashboard ----------
test('dashboard renders KPIs, heatmap, goals and escapes user text', () => {
  const data = { version: 1, goals: [goal('<script>x<\/script>', { progress: 30, quarter: 'Q1' })], ships: [ship('2027-03-09', 'A & B')] };
  const html = DASH.renderDashboard(data, { today: '2027-03-10', nonce: 'abc', cspSource: 'vscode-resource:' });
  assert.match(html, /Current streak/);
  assert.match(html, /Longest streak/);
  assert.match(html, /Total 2027 ships/);
  assert.match(html, /Goals completed/);
  assert.equal((html.match(/<rect class="sl-hm-cell/g) || []).length, 365);
  assert.match(html, /\+10%/);
  assert.match(html, /&lt;script&gt;x&lt;\/script&gt;/);
  assert.match(html, /A &amp; B/);
  assert.match(html, /nonce-abc/);
  assert.doesNotMatch(html, /Workspace rollup/);
  const pro = DASH.renderDashboard({ ...data, ships: [ship('2027-03-09', 'x', { workspace: 'web' })] }, { today: '2027-03-10', nonce: 'abc', cspSource: 'x', pro: true });
  assert.match(pro, /Workspace rollup/);
});
