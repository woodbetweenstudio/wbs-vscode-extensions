import * as vscode from 'vscode';
import * as crypto from 'crypto';
import {
  BUILTIN_PRESETS,
  Preset,
  Session,
  TimerEvent,
  TimerState,
  Transition,
  customPreset,
  formatClock,
  localDay,
  pause,
  progress,
  remainingMs,
  reset,
  restore,
  resume,
  selectPreset,
  skipBreak,
  start,
  stop,
  tick,
  toggle,
} from './timer';
import {
  byProject,
  completedCount,
  currentStreak,
  lastNDays,
  longestStreak,
  minutesOn,
  recentGoals,
  seasonHours,
  weekStart,
  weeklyBudgets,
} from './stats';
import { toCsv, toMarkdown, weeklyReport } from './exportLog';
import { dashboardHtml, DashboardStrings } from './dashboard';
import { createPro } from './pro';

const CFG = 'focusCadence';
const KEY_SESSIONS = 'focusCadence.sessions';
const KEY_TIMER = 'focusCadence.timer';
const KEY_PRESETS = 'focusCadence.customPresets';
const KEY_BUDGETS = 'focusCadence.weeklyBudgets';
const NAME = 'Focus Cadence';

function t(m: string, ...args: (string | number | boolean)[]): string {
  return args.length ? vscode.l10n.t(m, ...args) : vscode.l10n.t(m);
}

let ctx: vscode.ExtensionContext;
let state: TimerState;
let timerItem: vscode.StatusBarItem;
let stopItem: vscode.StatusBarItem;
let interval: NodeJS.Timeout | undefined;
let panel: vscode.WebviewPanel | undefined;

const pro = createPro({
  product: 'focus-cadence-pro',
  name: NAME,
  cfg: CFG,
  cmd: CFG,
  gumroad: 'https://woodbetweenstudio.gumroad.com/l/focus-cadence-pro',
  price: 5,
  features: [
    { label: 'Unlimited named custom presets', detail: 'Save as many focus/break presets as you like (the free custom preset stays free).' },
    { label: 'Per-project weekly time budgets', detail: 'Set a weekly focus-minute target for each workspace and track progress on the dashboard.' },
    { label: 'End-of-week Markdown focus reports', detail: 'A weekly summary with daily totals, projects, budgets and goals, optionally created automatically.' },
  ],
  summary: 'unlimited named presets, per-project weekly budgets and weekly Markdown reports',
  statePrefix: 'focusCadence',
  statusText: 'Focus Cadence Pro',
});

function cfg() {
  return vscode.workspace.getConfiguration(CFG);
}

function dailyTarget(): number {
  const v = cfg().get<number>('dailyGoalMinutes', 120);
  return typeof v === 'number' && v > 0 ? Math.round(v) : 120;
}

function workspaceName(): string {
  const f = vscode.workspace.workspaceFolders;
  if (f && f.length) return f[0].name;
  return '';
}

function sessions(): Session[] {
  const s = ctx.globalState.get<Session[]>(KEY_SESSIONS);
  return Array.isArray(s) ? s : [];
}

async function addSession(s: Session): Promise<void> {
  const all = sessions().slice();
  all.push(s);
  await ctx.globalState.update(KEY_SESSIONS, all);
}

function savedPresets(): Preset[] {
  const raw = ctx.globalState.get<Preset[]>(KEY_PRESETS);
  if (!Array.isArray(raw)) return [];
  return raw.filter((p) => p && typeof p.label === 'string' && typeof p.focusMin === 'number' && typeof p.breakMin === 'number');
}

function budgets(): Record<string, number> {
  const raw = ctx.globalState.get<Record<string, number>>(KEY_BUDGETS);
  return raw && typeof raw === 'object' ? raw : {};
}

function allPresets(): Preset[] {
  const list: Preset[] = [
    { ...BUILTIN_PRESETS[0], label: t('25/5 Classic Pomodoro') },
    { ...BUILTIN_PRESETS[1], label: t('50/10 Deep Work') },
    { ...BUILTIN_PRESETS[2], label: t('90/20 Ultradian') },
    customPreset(cfg().get('customFocusMinutes', 25), cfg().get('customBreakMinutes', 5)),
  ];
  list[3].label = t('{0}/{1} Custom', list[3].focusMin, list[3].breakMin);
  if (pro.isPro()) {
    for (const p of savedPresets()) list.push({ ...p, custom: true });
  }
  return list;
}

function presetById(id: string): Preset | undefined {
  return allPresets().find((p) => p.id === id);
}

function defaultPreset(): Preset {
  return presetById(cfg().get<string>('defaultPreset', 'classic')) || allPresets()[0];
}

function persistTimer(): void {
  void ctx.globalState.update(KEY_TIMER, state);
}

function phaseName(s: TimerState): string {
  if (s.phase === 'break') return t('Break');
  if (s.presetId === 'deep') return t('Deep Work');
  return t('Focus');
}

function renderStatusBar(): void {
  const now = Date.now();
  const clock = formatClock(remainingMs(state, now));
  if (state.status === 'idle') {
    timerItem.text = `$(watch) ${clock} · ${state.presetLabel}`;
    timerItem.tooltip = t('Focus Cadence: click to start a focus block');
    timerItem.command = `${CFG}.start`;
    timerItem.backgroundColor = undefined;
    stopItem.hide();
  } else if (state.status === 'paused') {
    timerItem.text = `$(debug-pause) ${clock} · ${t('Paused')}`;
    timerItem.tooltip = t('Focus Cadence: paused. Click to resume.');
    timerItem.command = `${CFG}.toggle`;
    timerItem.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
    stopItem.show();
  } else if (state.phase === 'break') {
    timerItem.text = `$(coffee) ${clock} · ${t('Break')}`;
    timerItem.tooltip = t('Focus Cadence: break. Click to pause.');
    timerItem.command = `${CFG}.toggle`;
    timerItem.backgroundColor = undefined;
    stopItem.show();
  } else {
    const label = state.goal ? `${phaseName(state)}: ${state.goal}` : phaseName(state);
    timerItem.text = `$(watch) ${clock} · ${label}`;
    timerItem.tooltip = t('Focus Cadence: {0}. Click to pause.', state.presetLabel);
    timerItem.command = `${CFG}.toggle`;
    timerItem.backgroundColor = undefined;
    stopItem.show();
  }
  const today = localDay(now);
  const all = sessions();
  const md = new vscode.MarkdownString();
  md.appendMarkdown(`**${NAME}**\n\n`);
  md.appendMarkdown(`${t('Today')}: ${Math.round(minutesOn(all, today))} / ${dailyTarget()} min  \n`);
  md.appendMarkdown(`${t('Streak')}: ${currentStreak(all, dailyTarget(), today)}  \n`);
  md.appendMarkdown(`${t('Click the timer to pause or resume; use the commands for everything else.')}`);
  if (state.status !== 'idle') timerItem.tooltip = md;
}

async function handleEvents(events: TimerEvent[]): Promise<void> {
  for (const e of events) {
    if (e.type === 'focusCompleted') {
      await addSession(e.session);
      pro.recordUse();
      if (cfg().get('notifyOnComplete', true)) {
        const mins = Math.round(e.session.actualMin);
        const brk = Math.round(state.breakMs / 60000);
        const msg =
          state.phase === 'break'
            ? t('Focus block complete: {0} min. Break time: {1} min.', mins, brk)
            : t('Focus block complete: {0} min.', mins);
        void vscode.window.showInformationMessage(`${NAME}: ${msg}`);
      }
    } else if (e.type === 'breakCompleted') {
      await addSession(e.session);
      if (cfg().get('notifyOnComplete', true)) {
        const again = t('Start Focus');
        void vscode.window.showInformationMessage(`${NAME}: ${t('Break over. Ready for the next focus block?')}`, again).then((p) => {
          if (p === again) void vscode.commands.executeCommand(`${CFG}.start`);
        });
      }
    } else if (e.type === 'stopped' && e.session) {
      await addSession(e.session);
    }
  }
}

async function apply(tr: Transition): Promise<void> {
  state = tr.state;
  if (tr.events.length) await handleEvents(tr.events);
  persistTimer();
  refresh();
}

function refresh(): void {
  renderStatusBar();
  postDashboard();
  void maybeAutoWeeklyReport();
}

async function onTick(): Promise<void> {
  if (state.status !== 'running') return;
  const tr = tick(state, Date.now(), cfg().get<boolean>('autoStartBreak', true) !== false);
  if (tr.events.length || tr.state !== state) await apply(tr);
  else {
    renderStatusBar();
    postDashboard();
  }
}

async function askGoal(): Promise<string | undefined> {
  if (cfg().get<boolean>('askForGoal', true) === false) return '';
  type Item = vscode.QuickPickItem & { tag: 'none' | 'recent' | 'new' };
  const items: Item[] = [{ label: t('$(circle-slash) No goal'), tag: 'none' }, { label: t('$(edit) Type a goal…'), tag: 'new' }];
  for (const g of recentGoals(sessions())) items.push({ label: `$(history) ${g}`, tag: 'recent' });
  const pick = await vscode.window.showQuickPick<Item>(items, { title: t('{0}: Session goal (optional)', NAME), placeHolder: t('What will you focus on?') });
  if (!pick) return undefined;
  if (pick.tag === 'none') return '';
  if (pick.tag === 'recent') return pick.label.replace(/^\$\(history\) /, '');
  const typed = await vscode.window.showInputBox({
    title: t('{0}: Session goal', NAME),
    prompt: t('Optional label, e.g. "Finish auth refactor" or "2027 Rust study"'),
    ignoreFocusOut: true,
  });
  return typed === undefined ? undefined : typed;
}

async function startFocus(presetId?: string, goal?: string): Promise<void> {
  let preset: Preset | undefined = presetId ? presetById(presetId) : undefined;
  if (!preset) {
    if (state.status !== 'idle' && state.phase === 'focus') {
      vscode.window.showInformationMessage(`${NAME}: ${t('A focus block is already running.')}`);
      return;
    }
    type Item = vscode.QuickPickItem & { id: string };
    const items: Item[] = allPresets().map((p) => ({
      label: p.label,
      description: t('{0} min focus · {1} min break', p.focusMin, p.breakMin),
      id: p.id,
    }));
    const def = defaultPreset();
    items.sort((a, b) => (a.id === def.id ? -1 : b.id === def.id ? 1 : 0));
    const pick = await vscode.window.showQuickPick(items, { title: t('{0}: Start focus block', NAME), placeHolder: t('Choose a preset') });
    if (!pick) return;
    preset = presetById(pick.id);
  }
  if (!preset) return;
  let g = goal;
  if (g === undefined) {
    g = await askGoal();
    if (g === undefined) return;
  }
  await apply(start(state, Date.now(), { preset, goal: g, project: workspaceName() }));
}

async function exportLog(): Promise<void> {
  type Item = vscode.QuickPickItem & { fmt: 'csv' | 'md' };
  const pick = await vscode.window.showQuickPick<Item>(
    [
      { label: '$(file) CSV', description: t('RFC 4180, opens in any spreadsheet'), fmt: 'csv' },
      { label: '$(markdown) Markdown', description: t('Summary, projects and session table'), fmt: 'md' },
    ],
    { title: t('{0}: Export Focus Log', NAME) },
  );
  if (!pick) return;
  const all = sessions();
  const today = localDay(Date.now());
  const content = pick.fmt === 'csv' ? toCsv(all) : toMarkdown(all, { today, targetMin: dailyTarget() });
  const uri = await vscode.window.showSaveDialog({
    defaultUri: vscode.Uri.file(`focus-cadence-log-${today}.${pick.fmt}`),
    filters: pick.fmt === 'csv' ? { CSV: ['csv'] } : { Markdown: ['md'] },
    saveLabel: t('Export'),
  });
  if (!uri) return;
  await vscode.workspace.fs.writeFile(uri, Buffer.from(content, 'utf8'));
  const open = t('Open');
  const p = await vscode.window.showInformationMessage(`${NAME}: ${t('Exported {0} sessions.', all.length)}`, open);
  if (p === open) await vscode.window.showTextDocument(uri);
}

async function setDailyGoal(): Promise<void> {
  const v = await vscode.window.showInputBox({
    title: t('{0}: Daily focus goal (minutes)', NAME),
    value: String(dailyTarget()),
    validateInput: (s) => (/^\d+$/.test(s.trim()) && Number(s) >= 1 && Number(s) <= 1440 ? undefined : t('Enter a whole number of minutes between 1 and 1440.')),
  });
  if (v === undefined) return;
  await cfg().update('dailyGoalMinutes', Number(v.trim()), vscode.ConfigurationTarget.Global);
  refresh();
}

// ---- Pro extras ----

async function managePresets(): Promise<void> {
  if (!(await pro.requirePro())) return;
  type Item = vscode.QuickPickItem & { action: 'add' | 'delete'; id?: string };
  const items: Item[] = [{ label: t('$(add) Save a new preset…'), action: 'add' }];
  for (const p of savedPresets()) items.push({ label: `$(trash) ${p.label}`, description: t('Delete'), action: 'delete', id: p.id });
  const pick = await vscode.window.showQuickPick(items, { title: t('{0}: Custom presets (Pro)', NAME) });
  if (!pick) return;
  if (pick.action === 'delete') {
    await ctx.globalState.update(KEY_PRESETS, savedPresets().filter((p) => p.id !== pick.id));
    refresh();
    return;
  }
  const label = await vscode.window.showInputBox({ title: t('Preset name'), prompt: t('e.g. "Morning writing"'), ignoreFocusOut: true });
  if (!label || !label.trim()) return;
  const f = await vscode.window.showInputBox({ title: t('Focus minutes'), value: '45', ignoreFocusOut: true, validateInput: (s) => (/^\d+$/.test(s) && +s >= 1 && +s <= 240 ? undefined : t('Enter 1–240.')) });
  if (f === undefined) return;
  const b = await vscode.window.showInputBox({ title: t('Break minutes'), value: '10', ignoreFocusOut: true, validateInput: (s) => (/^\d+$/.test(s) && +s >= 1 && +s <= 240 ? undefined : t('Enter 1–240.')) });
  if (b === undefined) return;
  const list = savedPresets();
  list.push({ id: `saved-${Date.now().toString(36)}`, label: `${+f}/${+b} ${label.trim().slice(0, 40)}`, focusMin: +f, breakMin: +b, custom: true });
  await ctx.globalState.update(KEY_PRESETS, list);
  refresh();
}

async function setBudget(): Promise<void> {
  if (!(await pro.requirePro())) return;
  const projects = new Set<string>(byProject(sessions()).map((p) => p.project));
  const ws = workspaceName();
  if (ws) projects.add(ws);
  for (const k of Object.keys(budgets())) projects.add(k);
  type Item = vscode.QuickPickItem & { project?: string };
  const items: Item[] = [...projects].map((p) => ({ label: p, description: budgets()[p] ? t('{0} min/week', budgets()[p]) : undefined }));
  items.push({ label: t('$(edit) Other project…') });
  const pick = await vscode.window.showQuickPick(items, { title: t('{0}: Weekly project budget (Pro)', NAME) });
  if (!pick) return;
  let project = pick.project ?? (pick.label.startsWith('$(edit)') ? undefined : pick.label);
  if (project === undefined) {
    project = await vscode.window.showInputBox({ title: t('Project / workspace name'), ignoreFocusOut: true });
    if (!project) return;
  }
  const v = await vscode.window.showInputBox({
    title: t('Weekly focus target for {0} (minutes, 0 to remove)', project),
    value: String(budgets()[project] || 300),
    ignoreFocusOut: true,
    validateInput: (s) => (/^\d+$/.test(s.trim()) ? undefined : t('Enter a whole number of minutes.')),
  });
  if (v === undefined) return;
  const next = { ...budgets() };
  if (Number(v) === 0) delete next[project];
  else next[project] = Number(v);
  await ctx.globalState.update(KEY_BUDGETS, next);
  refresh();
}

async function weeklyReportCommand(day = localDay(Date.now())): Promise<void> {
  if (!(await pro.requirePro())) return;
  const md = weeklyReport(sessions(), { day, targetMin: dailyTarget(), budgets: budgets() });
  const doc = await vscode.workspace.openTextDocument({ content: md, language: 'markdown' });
  await vscode.window.showTextDocument(doc, { preview: false });
}

async function maybeAutoWeeklyReport(): Promise<void> {
  if (!pro.isPro() || cfg().get<boolean>('autoWeeklyReport', false) !== true) return;
  const now = new Date();
  const dow = now.getDay();
  // From Sunday through Tuesday, offer the report for the week that just ended (Monday-Sunday).
  if (dow !== 0 && dow !== 1 && dow !== 2) return;
  const today = localDay(now.getTime());
  const thisMonday = weekStart(today);
  const prevMonday = localDay(new Date(new Date(thisMonday + 'T12:00:00').getTime() - 7 * 86400000).getTime());
  const key = 'focusCadence.lastAutoReport';
  if (ctx.globalState.get<string>(key) === prevMonday) return;
  if (!sessions().some((x) => x.day >= prevMonday && x.day < thisMonday)) {
    await ctx.globalState.update(key, prevMonday);
    return;
  }
  await ctx.globalState.update(key, prevMonday);
  const md = weeklyReport(sessions(), { day: prevMonday, targetMin: dailyTarget(), budgets: budgets() });
  const doc = await vscode.workspace.openTextDocument({ content: md, language: 'markdown' });
  await vscode.window.showTextDocument(doc, { preview: true, preserveFocus: true });
}

// ---- Dashboard ----

function dashboardStrings(): DashboardStrings {
  return {
    title: t('Focus & 2027 Habit Dashboard'),
    focus: t('Focus'),
    breakLabel: t('Break'),
    paused: t('Paused'),
    idle: t('Ready'),
    start: t('Start'),
    pause: t('Pause'),
    resume: t('Resume'),
    reset: t('Reset'),
    skipBreak: t('Skip Break'),
    stop: t('Stop'),
    preset: t('Preset'),
    goalPlaceholder: t('Session goal (optional), e.g. Finish auth refactor'),
    todayMinutes: t("Today's focus minutes"),
    ofGoal: t('of {0} min goal'),
    streak: t('Current focus streak'),
    days: t('days · best {0}'),
    seasonHours: t('Total 2027 hours'),
    completed: t('Sessions completed'),
    last7: t('Last 7 days'),
    byProject: t('Focus by project'),
    history: t('Recent sessions'),
    noSessions: t('No sessions yet. Start your first focus block.'),
    noProjects: t('No project data yet.'),
    exportCsv: t('Export CSV'),
    exportMd: t('Export Markdown'),
    dailyGoal: t('Set daily goal'),
    budgets: t('Weekly budgets'),
    weeklyReport: t('Weekly report'),
    proTag: 'Pro',
    privacy: t('100% local · no telemetry'),
    colDate: t('Date'),
    colTime: t('Time'),
    colPhase: t('Phase'),
    colGoal: t('Goal'),
    colProject: t('Project'),
    colMinutes: t('Minutes'),
    partial: t('partial'),
    cycle: t('{0} focus blocks completed in this cycle'),
  };
}

function hhmm(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function postDashboard(): void {
  if (!panel) return;
  const now = Date.now();
  const today = localDay(now);
  const all = sessions();
  const target = dailyTarget();
  const locale = vscode.env.language || 'en';
  const week = lastNDays(all, today, 7, target).map((d) => {
    const [y, m, dd] = d.day.split('-').map(Number);
    let label = d.day.slice(5);
    try {
      label = new Date(y, m - 1, dd, 12).toLocaleDateString(locale, { weekday: 'short' });
    } catch {
      /* keep fallback */
    }
    return { ...d, label };
  });
  panel.webview.postMessage({
    type: 'state',
    timer: {
      status: state.status,
      phase: state.phase,
      clock: formatClock(remainingMs(state, now)),
      progress: progress(state, now),
      presetId: state.presetId,
      presetLabel: state.presetLabel,
      goal: state.status !== 'idle' && state.phase === 'focus' ? state.goal : '',
      cycle: state.cycle,
    },
    presets: allPresets().map((p) => ({ id: p.id, label: p.label })),
    kpi: {
      todayMin: minutesOn(all, today),
      targetMin: target,
      streak: currentStreak(all, target, today),
      longest: longestStreak(all, target),
      seasonHours: seasonHours(all),
      completed: completedCount(all),
    },
    project: workspaceName(),
    week,
    projects: byProject(all).slice(0, 8),
    budgets: pro.isPro() ? weeklyBudgets(all, budgets(), weekStart(today)) : [],
    history: all
      .slice(-25)
      .reverse()
      .map((s) => ({
        day: s.day,
        time: `${hhmm(s.start)}–${hhmm(s.end)}`,
        phase: s.phase,
        goal: s.goal,
        project: s.project,
        minutes: Math.round(s.actualMin * 10) / 10,
        completed: s.completed,
      })),
  });
}

function openDashboard(): void {
  if (panel) {
    panel.reveal();
    postDashboard();
    return;
  }
  panel = vscode.window.createWebviewPanel('focusCadence.dashboard', `${NAME}: ${t('Dashboard')}`, vscode.ViewColumn.Active, {
    enableScripts: true,
    retainContextWhenHidden: true,
  });
  const nonce = crypto.randomBytes(16).toString('hex');
  panel.webview.html = dashboardHtml(nonce, panel.webview.cspSource, dashboardStrings());
  panel.webview.onDidReceiveMessage(async (msg: { type: string; presetId?: string; goal?: string }) => {
    switch (msg.type) {
      case 'ready':
        postDashboard();
        break;
      case 'start':
        await startFocus(msg.presetId, (msg.goal || '').trim());
        break;
      case 'toggle':
        await apply(toggle(state, Date.now()));
        break;
      case 'reset':
        await apply(reset(state, Date.now()));
        break;
      case 'skipBreak':
        await apply(skipBreak(state, Date.now()));
        break;
      case 'stop':
        await apply(stop(state, Date.now()));
        break;
      case 'preset': {
        const p = msg.presetId ? presetById(msg.presetId) : undefined;
        if (p && state.status === 'idle') {
          state = selectPreset(state, p);
          persistTimer();
          refresh();
        }
        break;
      }
      case 'exportCsv':
      case 'exportMd':
        await exportDirect(msg.type === 'exportCsv' ? 'csv' : 'md');
        break;
      case 'dailyGoal':
        await setDailyGoal();
        break;
      case 'budgets':
        await setBudget();
        break;
      case 'weeklyReport':
        await weeklyReportCommand();
        break;
    }
  });
  panel.onDidDispose(() => {
    panel = undefined;
  });
}

async function exportDirect(fmt: 'csv' | 'md'): Promise<void> {
  const all = sessions();
  const today = localDay(Date.now());
  const content = fmt === 'csv' ? toCsv(all) : toMarkdown(all, { today, targetMin: dailyTarget() });
  const uri = await vscode.window.showSaveDialog({
    defaultUri: vscode.Uri.file(`focus-cadence-log-${today}.${fmt}`),
    filters: fmt === 'csv' ? { CSV: ['csv'] } : { Markdown: ['md'] },
    saveLabel: t('Export'),
  });
  if (!uri) return;
  await vscode.workspace.fs.writeFile(uri, Buffer.from(content, 'utf8'));
  vscode.window.showInformationMessage(`${NAME}: ${t('Exported {0} sessions.', all.length)}`);
}

async function menu(): Promise<void> {
  type Item = vscode.QuickPickItem & { cmd: string };
  const items: Item[] = [];
  if (state.status === 'idle') items.push({ label: `$(play) ${t('Start focus block…')}`, cmd: 'start' });
  if (state.status === 'running') items.push({ label: `$(debug-pause) ${t('Pause')}`, cmd: 'pause' });
  if (state.status === 'paused') items.push({ label: `$(play) ${t('Resume')}`, cmd: 'resume' });
  if (state.status !== 'idle') items.push({ label: `$(debug-stop) ${t('Stop')}`, cmd: 'stop' }, { label: `$(discard) ${t('Reset current phase')}`, cmd: 'reset' });
  if (state.status !== 'idle' && state.phase === 'break') items.push({ label: `$(debug-step-over) ${t('Skip Break')}`, cmd: 'skipBreak' });
  items.push(
    { label: `$(dashboard) ${t('Open Dashboard')}`, cmd: 'openDashboard' },
    { label: `$(target) ${t('Set daily focus goal…')}`, cmd: 'setDailyGoal' },
    { label: `$(export) ${t('Export Focus Log…')}`, cmd: 'exportLog' },
    { label: `$(star) ${t('Get Pro / See What Pro Adds…')}`, cmd: 'getPro' },
  );
  const pick = await vscode.window.showQuickPick(items, { title: NAME });
  if (pick) await vscode.commands.executeCommand(`${CFG}.${pick.cmd}`);
}

export function activate(context: vscode.ExtensionContext): void {
  ctx = context;
  state = restore(ctx.globalState.get(KEY_TIMER), defaultPreset());
  if (state.status === 'idle') state = selectPreset(state, defaultPreset());

  timerItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 50);
  timerItem.name = NAME;
  stopItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 49);
  stopItem.name = `${NAME} Stop`;
  stopItem.text = '$(debug-stop)';
  stopItem.tooltip = t('Focus Cadence: stop the current block');
  stopItem.command = `${CFG}.stop`;
  timerItem.show();
  context.subscriptions.push(timerItem, stopItem);

  const reg = (id: string, fn: (...a: unknown[]) => unknown) => context.subscriptions.push(vscode.commands.registerCommand(`${CFG}.${id}`, fn));
  reg('start', () => startFocus());
  reg('pause', () => apply(pause(state, Date.now())));
  reg('resume', () => apply(resume(state, Date.now())));
  reg('toggle', async () => {
    if (state.status === 'idle') return startFocus();
    return apply(toggle(state, Date.now()));
  });
  reg('stop', () => apply(stop(state, Date.now())));
  reg('reset', () => apply(reset(state, Date.now())));
  reg('skipBreak', () => apply(skipBreak(state, Date.now())));
  reg('menu', () => menu());
  reg('openDashboard', () => openDashboard());
  reg('exportLog', () => exportLog());
  reg('setDailyGoal', () => setDailyGoal());
  reg('managePresets', () => managePresets());
  reg('setProjectBudget', () => setBudget());
  reg('weeklyReport', () => weeklyReportCommand());
  pro.register(context);

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (!e.affectsConfiguration(CFG)) return;
      if (state.status === 'idle') {
        const p = presetById(state.presetId) || defaultPreset();
        state = selectPreset(state, p);
      }
      refresh();
    }),
  );

  interval = setInterval(() => {
    void onTick();
  }, 1000);
  context.subscriptions.push({ dispose: () => interval && clearInterval(interval) });

  // Catch up if a phase ended while VS Code was closed.
  void onTick();
  refresh();
}

export function deactivate(): void {
  if (interval) clearInterval(interval);
  if (ctx) persistTimer();
}
