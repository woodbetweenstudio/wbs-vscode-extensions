
import { DayKey, prettyDay } from './core/dates';
import { ShipLogData } from './core/model';
import { activeDays, countsByDay, streakStats } from './core/streaks';
import { goalStats, isDone } from './core/goals';
import { buildHeatmap, heatmapSvg } from './core/heatmap';
import { WorkspaceRollup, rollupByWorkspace } from './core/proFeatures';

export interface DashboardStrings {
  title: string;
  subtitle: string;
  currentStreak: string;
  longestStreak: string;
  totalShips: string;
  goalsCompleted: string;
  days: string;
  heatmap: string;
  less: string;
  more: string;
  goals: string;
  noGoals: string;
  done: string;
  recent: string;
  noShips: string;
  quickAdd: string;
  quickAddPlaceholder: string;
  add: string;
  logWin: string;
  importGit: string;
  exportRecap: string;
  addGoal: string;
  today: string;
  rollups: string;
  workspace: string;
  ships: string;
  activeDays: string;
  streak: string;
  localOnly: string;
  atRisk: string;
  shippedToday: string;
}

export const EN_STRINGS: DashboardStrings = {
  title: 'Ship Log 2027',
  subtitle: '2027 goals, streaks & daily ship log',
  currentStreak: 'Current streak',
  longestStreak: 'Longest streak',
  totalShips: 'Total 2027 ships',
  goalsCompleted: 'Goals completed',
  days: 'days',
  heatmap: '2027 shipping heatmap',
  less: 'Less',
  more: 'More',
  goals: '2027 Goals & Resolutions',
  noGoals: 'No goals yet. Add your first 2027 resolution.',
  done: 'Done',
  recent: 'Recent ship log',
  noShips: 'Nothing shipped yet. Log your first win.',
  quickAdd: 'Log a win',
  quickAddPlaceholder: 'What did you ship today?',
  add: 'Add',
  logWin: "Log Today's Win",
  importGit: "Import Today's Git Commits",
  exportRecap: 'Export Recap',
  addGoal: 'Add Goal',
  today: 'Today',
  rollups: 'Workspace rollup (Pro)',
  workspace: 'Workspace',
  ships: 'Ships',
  activeDays: 'Active days',
  streak: 'Streak',
  localOnly: 'Stored locally · no telemetry',
  atRisk: 'Log a win today to keep your streak',
  shippedToday: 'shipped today',
};

export interface DashboardOptions {
  today: DayKey;
  year?: number;
  weekStartsOn?: 0 | 1;
  nonce: string;
  cspSource: string;
  strings?: Partial<DashboardStrings>;
  pro?: boolean;
  locale?: string;
}

export function esc(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function dashboardModel(data: ShipLogData, today: DayKey, year = 2027) {
  const yearShips = data.ships.filter((s) => s.day.startsWith(String(year) + '-'));
  const stats = streakStats(data.ships, today);
  const gs = goalStats(data.goals);
  return {
    current: stats.current,
    longest: stats.longest,
    totalShips: yearShips.length,
    todayCount: countsByDay(data.ships).get(today) || 0,
    atRisk: stats.atRisk,
    goalsCompleted: gs.completed,
    goalsTotal: gs.total,
    activeDays: activeDays(yearShips).size,
  };
}

const CSS = [
":root { color-scheme: light dark; }",
"body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); background: var(--vscode-editor-background); margin: 0; padding: 0 0 40px; }",
".sl-wrap { max-width: 1180px; margin: 0 auto; padding: 22px 26px; }",
".sl-hero { display: flex; align-items: center; gap: 16px; padding: 20px 22px; border-radius: 14px; background: linear-gradient(120deg, #1F3D32 0%, #234a3b 55%, #2d5a45 100%); color: #F4EFE3; border: 1px solid rgba(196,163,90,.35); box-shadow: 0 8px 28px rgba(0,0,0,.18); }",
".sl-logo { width: 52px; height: 52px; border-radius: 12px; flex: none; }",
".sl-hero h1 { margin: 0; font-size: 24px; letter-spacing: -.2px; font-weight: 700; }",
".sl-hero p { margin: 3px 0 0; opacity: .82; font-size: 13px; }",
".sl-hero .sl-actions { margin-left: auto; display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }",
".sl-pill { font-size: 11px; padding: 3px 9px; border-radius: 999px; background: rgba(196,163,90,.18); color: #E8CF8F; border: 1px solid rgba(196,163,90,.4); margin-left: 8px; vertical-align: middle; }",
"button { font-family: inherit; cursor: pointer; border-radius: 7px; border: 1px solid transparent; padding: 6px 12px; font-size: 12.5px; }",
".sl-btn { background: #C4A35A; color: #1B2A22; font-weight: 600; }",
".sl-btn:hover { background: #d4b46c; }",
".sl-btn-ghost { background: rgba(255,255,255,.08); color: #F4EFE3; border-color: rgba(255,255,255,.22); }",
".sl-btn-ghost:hover { background: rgba(255,255,255,.15); }",
".sl-btn-sm { background: var(--vscode-button-secondaryBackground, rgba(127,127,127,.18)); color: var(--vscode-button-secondaryForeground, var(--vscode-foreground)); padding: 3px 8px; font-size: 11.5px; }",
".sl-btn-sm:hover { filter: brightness(1.12); }",
".sl-btn-sm.primary { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }",
".sl-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin: 18px 0; }",
".sl-kpi { position: relative; overflow: hidden; padding: 16px 18px; border-radius: 12px; background: var(--vscode-sideBar-background, rgba(127,127,127,.06)); border: 1px solid var(--vscode-panel-border, rgba(127,127,127,.2)); }",
".sl-kpi::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: var(--accent, #C4A35A); }",
".sl-kpi .lbl { font-size: 11.5px; text-transform: uppercase; letter-spacing: .7px; opacity: .72; }",
".sl-kpi .val { font-size: 32px; font-weight: 700; margin-top: 6px; line-height: 1; }",
".sl-kpi .sub { font-size: 12px; opacity: .7; margin-top: 6px; }",
".sl-card { padding: 16px 18px; border-radius: 12px; background: var(--vscode-sideBar-background, rgba(127,127,127,.06)); border: 1px solid var(--vscode-panel-border, rgba(127,127,127,.2)); margin-bottom: 16px; }",
".sl-card h2 { margin: 0 0 12px; font-size: 15px; font-weight: 650; display: flex; align-items: center; gap: 8px; }",
".sl-card h2 .sp { margin-left: auto; }",
".sl-hm-scroll { overflow-x: auto; padding-bottom: 4px; }",".sl-hm-scroll svg { display: block; width: 100%; height: auto; min-width: 640px; }",
".sl-hm-month, .sl-hm-dow { font-size: 9.5px; fill: var(--vscode-descriptionForeground, #999); font-family: var(--vscode-font-family); }",
".sl-hm-cell { stroke: rgba(127,127,127,.12); stroke-width: .5; }",
".sl-hm-future { opacity: .45; }",
".sl-legend { display: flex; align-items: center; gap: 5px; justify-content: flex-end; font-size: 11px; opacity: .75; margin-top: 6px; }",
".sl-legend i { width: 11px; height: 11px; border-radius: 2.5px; display: inline-block; }",
".sl-grid2 { display: grid; grid-template-columns: 1.15fr 1fr; gap: 16px; }",
"@media (max-width: 860px) { .sl-grid2 { grid-template-columns: 1fr; } .sl-kpis { grid-template-columns: repeat(2, 1fr); } }",
".sl-goal { padding: 9px 0; border-bottom: 1px solid var(--vscode-panel-border, rgba(127,127,127,.15)); }",
".sl-goal:last-child { border-bottom: 0; }",
".sl-goal .row { display: flex; align-items: center; gap: 8px; }",
".sl-goal .t { flex: 1; font-size: 13px; }",
".sl-goal.done .t { opacity: .7; }",
".sl-goal .pct { font-variant-numeric: tabular-nums; font-size: 12px; width: 40px; text-align: right; opacity: .85; }",
".sl-tag { font-size: 10.5px; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--vscode-panel-border, rgba(127,127,127,.3)); opacity: .85; }",
".sl-bar { height: 7px; border-radius: 999px; background: rgba(127,127,127,.18); margin-top: 7px; overflow: hidden; }",
".sl-bar > i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #3E8E63, #C4A35A); }",
".sl-bar.done > i { background: linear-gradient(90deg, #3E8E63, #5FBF8A); }",
".sl-feed { list-style: none; margin: 0; padding: 0; }",
".sl-feed li { display: flex; gap: 10px; padding: 7px 0; border-bottom: 1px solid var(--vscode-panel-border, rgba(127,127,127,.12)); font-size: 13px; }",
".sl-feed li:last-child { border-bottom: 0; }",
".sl-feed .d { flex: none; width: 86px; font-size: 11.5px; opacity: .7; padding-top: 1px; }",
".sl-feed .src { font-size: 10.5px; opacity: .65; margin-left: 6px; }",
".sl-quick { display: flex; gap: 8px; margin-bottom: 12px; }",
".sl-quick input { flex: 1; padding: 7px 10px; border-radius: 7px; border: 1px solid var(--vscode-input-border, rgba(127,127,127,.3)); background: var(--vscode-input-background); color: var(--vscode-input-foreground); font-family: inherit; font-size: 13px; }",
".sl-quick input:focus { outline: 1px solid var(--vscode-focusBorder); }",
".sl-empty { opacity: .65; font-size: 12.5px; padding: 8px 0; }",
".sl-foot { text-align: center; font-size: 11.5px; opacity: .6; margin-top: 8px; }",
"table.sl-roll { width: 100%; border-collapse: collapse; font-size: 12.5px; }",
"table.sl-roll th, table.sl-roll td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--vscode-panel-border, rgba(127,127,127,.15)); }",
"table.sl-roll td.n, table.sl-roll th.n { text-align: right; font-variant-numeric: tabular-nums; }",
"body { --sl-heat-0: #22302a; --sl-heat-1: #2f5d45; --sl-heat-2: #3E8E63; --sl-heat-3: #7fae6a; --sl-heat-4: #C4A35A; }",
"body.vscode-light, body.vscode-high-contrast-light { --sl-heat-0: #e6ebe7; --sl-heat-1: #b9d8c3; --sl-heat-2: #7fbb93; --sl-heat-3: #3E8E63; --sl-heat-4: #A9853A; }",
].join('\n');

const LOGO = '<svg class="sl-logo" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#173026"/><path d="M18 12h22l8 8v32H18z" fill="#F4EFE3"/><path d="M40 12v8h8" fill="#C4A35A"/><path d="M24 28h18M24 34h18M24 40h11" stroke="#1F3D32" stroke-width="3" stroke-linecap="round"/><path d="M45 40c0-5 4-6 3-11 4 3 7 6 7 11a5 5 0 0 1-10 0z" fill="#E07A3F"/><path d="M48.5 42.5c0-2.3 1.6-3 1.3-5.2 1.8 1.5 3 2.9 3 5.2a2.2 2.2 0 0 1-4.3 0z" fill="#F2C14E"/></svg>';

export function renderDashboard(data: ShipLogData, opts: DashboardOptions): string {
  const s: DashboardStrings = { ...EN_STRINGS, ...(opts.strings || {}) };
  const year = opts.year || 2027;
  const m = dashboardModel(data, opts.today, year);
  const hm = buildHeatmap(countsByDay(data.ships), year, opts.weekStartsOn || 0, opts.today);
  const goals = data.goals.filter((g) => !g.archived).sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || (a.quarter || 'Q9').localeCompare(b.quarter || 'Q9'));
  const recent = data.ships.slice().sort((a, b) => (b.day + b.at).localeCompare(a.day + a.at)).slice(0, 12);

  const goalHtml = goals.length
    ? goals.map((g) => {
        const done = isDone(g);
        return '<div class="sl-goal' + (done ? ' done' : '') + '" data-id="' + esc(g.id) + '"><div class="row">' +
          '<span class="t">' + (done ? '✓ ' : '') + esc(g.title) + '</span>' +
          (g.quarter ? '<span class="sl-tag">' + esc(g.quarter) + '</span>' : '') +
          (g.category ? '<span class="sl-tag">' + esc(g.category) + '</span>' : '') +
          '<span class="pct">' + g.progress + '%</span>' +
          (done ? '' : '<button class="sl-btn-sm" data-act="bump" data-id="' + esc(g.id) + '">+10%</button><button class="sl-btn-sm primary" data-act="complete" data-id="' + esc(g.id) + '">' + esc(s.done) + '</button>') +
          '</div><div class="sl-bar' + (done ? ' done' : '') + '"><i style="width:' + g.progress + '%"></i></div></div>';
      }).join('')
    : '<div class="sl-empty">' + esc(s.noGoals) + '</div>';

  const feedHtml = recent.length
    ? '<ul class="sl-feed">' + recent.map((x) => '<li><span class="d">' + esc(x.day === opts.today ? s.today : x.day) + '</span><span>' + esc(x.text) +
        (x.source === 'git' ? '<span class="src">git' + (x.hash ? ' ' + esc(x.hash.slice(0, 7)) : '') + '</span>' : '') + '</span></li>').join('') + '</ul>'
    : '<div class="sl-empty">' + esc(s.noShips) + '</div>';

  let rollHtml = '';
  if (opts.pro) {
    const rolls: WorkspaceRollup[] = rollupByWorkspace(data, opts.today, year);
    if (rolls.length) {
      rollHtml = '<div class="sl-card"><h2>' + esc(s.rollups) + '</h2><table class="sl-roll"><tr><th>' + esc(s.workspace) + '</th><th class="n">' + esc(s.ships) + '</th><th class="n">' + esc(s.activeDays) + '</th><th class="n">' + esc(s.streak) + '</th></tr>' +
        rolls.map((r) => '<tr><td>' + esc(r.workspace) + '</td><td class="n">' + r.ships + '</td><td class="n">' + r.activeDays + '</td><td class="n">' + r.currentStreak + '</td></tr>').join('') + '</table></div>';
    }
  }

  const legend = '<div class="sl-legend"><span>' + esc(s.less) + '</span>' + [0, 1, 2, 3, 4].map((l) => '<i style="background:var(--sl-heat-' + l + ')"></i>').join('') + '<span>' + esc(s.more) + '</span></div>';

  return '<!DOCTYPE html><html lang="' + esc(opts.locale || 'en') + '"><head><meta charset="UTF-8">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src ' + opts.cspSource + ' data:; style-src ' + opts.cspSource + ' \'unsafe-inline\'; script-src \'nonce-' + opts.nonce + '\';">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0"><title>' + esc(s.title) + '</title><style>' + CSS + '</style></head><body>' +
    '<div class="sl-wrap">' +
    '<div class="sl-hero">' + LOGO + '<div><h1>' + esc(s.title) + '<span class="sl-pill">' + year + '</span></h1><p>' + esc(s.subtitle) + ' · ' + esc(prettyDay(opts.today)) + '</p></div>' +
    '<div class="sl-actions"><button class="sl-btn" data-act="logWin">' + esc(s.logWin) + '</button><button class="sl-btn-ghost" data-act="importGit">' + esc(s.importGit) + '</button><button class="sl-btn-ghost" data-act="export">' + esc(s.exportRecap) + '</button></div></div>' +
    '<div class="sl-kpis">' +
    '<div class="sl-kpi" style="--accent:#E07A3F"><div class="lbl">🔥 ' + esc(s.currentStreak) + '</div><div class="val">' + m.current + '</div><div class="sub">' + esc(m.atRisk ? s.atRisk : s.days) + '</div></div>' +
    '<div class="sl-kpi" style="--accent:#C4A35A"><div class="lbl">' + esc(s.longestStreak) + '</div><div class="val">' + m.longest + '</div><div class="sub">' + esc(s.days) + '</div></div>' +
    '<div class="sl-kpi" style="--accent:#3E8E63"><div class="lbl">' + esc(s.totalShips) + '</div><div class="val">' + m.totalShips + '</div><div class="sub">' + m.todayCount + ' ' + esc(s.shippedToday) + '</div></div>' +
    '<div class="sl-kpi" style="--accent:#5FBF8A"><div class="lbl">' + esc(s.goalsCompleted) + '</div><div class="val">' + m.goalsCompleted + '<span style="font-size:18px;opacity:.6"> / ' + m.goalsTotal + '</span></div><div class="sub">' + m.activeDays + ' ' + esc(s.activeDays.toLowerCase()) + '</div></div>' +
    '</div>' +
    '<div class="sl-card"><h2>' + esc(s.heatmap) + '</h2><div class="sl-hm-scroll">' + heatmapSvg(hm, { cell: 13, gap: 3 }) + '</div>' + legend + '</div>' +
    '<div class="sl-grid2">' +
    '<div class="sl-card"><h2>' + esc(s.goals) + '<span class="sp"><button class="sl-btn-sm" data-act="addGoal">+ ' + esc(s.addGoal) + '</button></span></h2>' + goalHtml + '</div>' +
    '<div class="sl-card"><h2>' + esc(s.recent) + '</h2><div class="sl-quick"><input id="sl-quick" type="text" maxlength="300" placeholder="' + esc(s.quickAddPlaceholder) + '" aria-label="' + esc(s.quickAdd) + '"><button class="sl-btn-sm primary" data-act="quickAdd">' + esc(s.add) + '</button></div>' + feedHtml + '</div>' +
    '</div>' + rollHtml +
    '<div class="sl-foot">Wood Between Studio · ' + esc(s.localOnly) + '</div>' +
    '</div>' +
    '<script nonce="' + opts.nonce + '">(function(){var vs=acquireVsCodeApi();' +
    'function send(a,extra){vs.postMessage(Object.assign({type:a},extra||{}));}' +
    'document.addEventListener("click",function(e){var b=e.target.closest("[data-act]");if(!b)return;var a=b.getAttribute("data-act");' +
    'if(a==="quickAdd"){var i=document.getElementById("sl-quick");if(i&&i.value.trim()){send("quickAdd",{text:i.value.trim()});i.value="";}return;}' +
    'send(a,{id:b.getAttribute("data-id")});});' +
    'document.addEventListener("keydown",function(e){if(e.key==="Enter"&&e.target&&e.target.id==="sl-quick"){var i=e.target;if(i.value.trim()){send("quickAdd",{text:i.value.trim()});i.value="";}}});' +
    '})();<\/script></body></html>';
}
