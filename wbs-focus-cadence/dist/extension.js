"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const crypto = __importStar(require("crypto"));
const timer_1 = require("./timer");
const stats_1 = require("./stats");
const exportLog_1 = require("./exportLog");
const dashboard_1 = require("./dashboard");
const pro_1 = require("./pro");
const CFG = 'focusCadence';
const KEY_SESSIONS = 'focusCadence.sessions';
const KEY_TIMER = 'focusCadence.timer';
const KEY_PRESETS = 'focusCadence.customPresets';
const KEY_BUDGETS = 'focusCadence.weeklyBudgets';
const NAME = 'Focus Cadence';
function t(m, ...args) {
    return args.length ? vscode.l10n.t(m, ...args) : vscode.l10n.t(m);
}
let ctx;
let state;
let timerItem;
let stopItem;
let interval;
let panel;
const pro = (0, pro_1.createPro)({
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
function dailyTarget() {
    const v = cfg().get('dailyGoalMinutes', 120);
    return typeof v === 'number' && v > 0 ? Math.round(v) : 120;
}
function workspaceName() {
    const f = vscode.workspace.workspaceFolders;
    if (f && f.length)
        return f[0].name;
    return '';
}
function sessions() {
    const s = ctx.globalState.get(KEY_SESSIONS);
    return Array.isArray(s) ? s : [];
}
async function addSession(s) {
    const all = sessions().slice();
    all.push(s);
    await ctx.globalState.update(KEY_SESSIONS, all);
}
function savedPresets() {
    const raw = ctx.globalState.get(KEY_PRESETS);
    if (!Array.isArray(raw))
        return [];
    return raw.filter((p) => p && typeof p.label === 'string' && typeof p.focusMin === 'number' && typeof p.breakMin === 'number');
}
function budgets() {
    const raw = ctx.globalState.get(KEY_BUDGETS);
    return raw && typeof raw === 'object' ? raw : {};
}
function allPresets() {
    const list = [
        { ...timer_1.BUILTIN_PRESETS[0], label: t('25/5 Classic Pomodoro') },
        { ...timer_1.BUILTIN_PRESETS[1], label: t('50/10 Deep Work') },
        { ...timer_1.BUILTIN_PRESETS[2], label: t('90/20 Ultradian') },
        (0, timer_1.customPreset)(cfg().get('customFocusMinutes', 25), cfg().get('customBreakMinutes', 5)),
    ];
    list[3].label = t('{0}/{1} Custom', list[3].focusMin, list[3].breakMin);
    if (pro.isPro()) {
        for (const p of savedPresets())
            list.push({ ...p, custom: true });
    }
    return list;
}
function presetById(id) {
    return allPresets().find((p) => p.id === id);
}
function defaultPreset() {
    return presetById(cfg().get('defaultPreset', 'classic')) || allPresets()[0];
}
function persistTimer() {
    void ctx.globalState.update(KEY_TIMER, state);
}
function phaseName(s) {
    if (s.phase === 'break')
        return t('Break');
    if (s.presetId === 'deep')
        return t('Deep Work');
    return t('Focus');
}
function renderStatusBar() {
    const now = Date.now();
    const clock = (0, timer_1.formatClock)((0, timer_1.remainingMs)(state, now));
    if (state.status === 'idle') {
        timerItem.text = `$(watch) ${clock} · ${state.presetLabel}`;
        timerItem.tooltip = t('Focus Cadence: click to start a focus block');
        timerItem.command = `${CFG}.start`;
        timerItem.backgroundColor = undefined;
        stopItem.hide();
    }
    else if (state.status === 'paused') {
        timerItem.text = `$(debug-pause) ${clock} · ${t('Paused')}`;
        timerItem.tooltip = t('Focus Cadence: paused. Click to resume.');
        timerItem.command = `${CFG}.toggle`;
        timerItem.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
        stopItem.show();
    }
    else if (state.phase === 'break') {
        timerItem.text = `$(coffee) ${clock} · ${t('Break')}`;
        timerItem.tooltip = t('Focus Cadence: break. Click to pause.');
        timerItem.command = `${CFG}.toggle`;
        timerItem.backgroundColor = undefined;
        stopItem.show();
    }
    else {
        const label = state.goal ? `${phaseName(state)}: ${state.goal}` : phaseName(state);
        timerItem.text = `$(watch) ${clock} · ${label}`;
        timerItem.tooltip = t('Focus Cadence: {0}. Click to pause.', state.presetLabel);
        timerItem.command = `${CFG}.toggle`;
        timerItem.backgroundColor = undefined;
        stopItem.show();
    }
    const today = (0, timer_1.localDay)(now);
    const all = sessions();
    const md = new vscode.MarkdownString();
    md.appendMarkdown(`**${NAME}**\n\n`);
    md.appendMarkdown(`${t('Today')}: ${Math.round((0, stats_1.minutesOn)(all, today))} / ${dailyTarget()} min  \n`);
    md.appendMarkdown(`${t('Streak')}: ${(0, stats_1.currentStreak)(all, dailyTarget(), today)}  \n`);
    md.appendMarkdown(`${t('Click the timer to pause or resume; use the commands for everything else.')}`);
    if (state.status !== 'idle')
        timerItem.tooltip = md;
}
async function handleEvents(events) {
    for (const e of events) {
        if (e.type === 'focusCompleted') {
            await addSession(e.session);
            pro.recordUse();
            if (cfg().get('notifyOnComplete', true)) {
                const mins = Math.round(e.session.actualMin);
                const brk = Math.round(state.breakMs / 60000);
                const msg = state.phase === 'break'
                    ? t('Focus block complete: {0} min. Break time: {1} min.', mins, brk)
                    : t('Focus block complete: {0} min.', mins);
                void vscode.window.showInformationMessage(`${NAME}: ${msg}`);
            }
        }
        else if (e.type === 'breakCompleted') {
            await addSession(e.session);
            if (cfg().get('notifyOnComplete', true)) {
                const again = t('Start Focus');
                void vscode.window.showInformationMessage(`${NAME}: ${t('Break over. Ready for the next focus block?')}`, again).then((p) => {
                    if (p === again)
                        void vscode.commands.executeCommand(`${CFG}.start`);
                });
            }
        }
        else if (e.type === 'stopped' && e.session) {
            await addSession(e.session);
        }
    }
}
async function apply(tr) {
    state = tr.state;
    if (tr.events.length)
        await handleEvents(tr.events);
    persistTimer();
    refresh();
}
function refresh() {
    renderStatusBar();
    postDashboard();
    void maybeAutoWeeklyReport();
}
async function onTick() {
    if (state.status !== 'running')
        return;
    const tr = (0, timer_1.tick)(state, Date.now(), cfg().get('autoStartBreak', true) !== false);
    if (tr.events.length || tr.state !== state)
        await apply(tr);
    else {
        renderStatusBar();
        postDashboard();
    }
}
async function askGoal() {
    if (cfg().get('askForGoal', true) === false)
        return '';
    const items = [{ label: t('$(circle-slash) No goal'), tag: 'none' }, { label: t('$(edit) Type a goal…'), tag: 'new' }];
    for (const g of (0, stats_1.recentGoals)(sessions()))
        items.push({ label: `$(history) ${g}`, tag: 'recent' });
    const pick = await vscode.window.showQuickPick(items, { title: t('{0}: Session goal (optional)', NAME), placeHolder: t('What will you focus on?') });
    if (!pick)
        return undefined;
    if (pick.tag === 'none')
        return '';
    if (pick.tag === 'recent')
        return pick.label.replace(/^\$\(history\) /, '');
    const typed = await vscode.window.showInputBox({
        title: t('{0}: Session goal', NAME),
        prompt: t('Optional label, e.g. "Finish auth refactor" or "2027 Rust study"'),
        ignoreFocusOut: true,
    });
    return typed === undefined ? undefined : typed;
}
async function startFocus(presetId, goal) {
    let preset = presetId ? presetById(presetId) : undefined;
    if (!preset) {
        if (state.status !== 'idle' && state.phase === 'focus') {
            vscode.window.showInformationMessage(`${NAME}: ${t('A focus block is already running.')}`);
            return;
        }
        const items = allPresets().map((p) => ({
            label: p.label,
            description: t('{0} min focus · {1} min break', p.focusMin, p.breakMin),
            id: p.id,
        }));
        const def = defaultPreset();
        items.sort((a, b) => (a.id === def.id ? -1 : b.id === def.id ? 1 : 0));
        const pick = await vscode.window.showQuickPick(items, { title: t('{0}: Start focus block', NAME), placeHolder: t('Choose a preset') });
        if (!pick)
            return;
        preset = presetById(pick.id);
    }
    if (!preset)
        return;
    let g = goal;
    if (g === undefined) {
        g = await askGoal();
        if (g === undefined)
            return;
    }
    await apply((0, timer_1.start)(state, Date.now(), { preset, goal: g, project: workspaceName() }));
}
async function exportLog() {
    const pick = await vscode.window.showQuickPick([
        { label: '$(file) CSV', description: t('RFC 4180, opens in any spreadsheet'), fmt: 'csv' },
        { label: '$(markdown) Markdown', description: t('Summary, projects and session table'), fmt: 'md' },
    ], { title: t('{0}: Export Focus Log', NAME) });
    if (!pick)
        return;
    const all = sessions();
    const today = (0, timer_1.localDay)(Date.now());
    const content = pick.fmt === 'csv' ? (0, exportLog_1.toCsv)(all) : (0, exportLog_1.toMarkdown)(all, { today, targetMin: dailyTarget() });
    const uri = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(`focus-cadence-log-${today}.${pick.fmt}`),
        filters: pick.fmt === 'csv' ? { CSV: ['csv'] } : { Markdown: ['md'] },
        saveLabel: t('Export'),
    });
    if (!uri)
        return;
    await vscode.workspace.fs.writeFile(uri, Buffer.from(content, 'utf8'));
    const open = t('Open');
    const p = await vscode.window.showInformationMessage(`${NAME}: ${t('Exported {0} sessions.', all.length)}`, open);
    if (p === open)
        await vscode.window.showTextDocument(uri);
}
async function setDailyGoal() {
    const v = await vscode.window.showInputBox({
        title: t('{0}: Daily focus goal (minutes)', NAME),
        value: String(dailyTarget()),
        validateInput: (s) => (/^\d+$/.test(s.trim()) && Number(s) >= 1 && Number(s) <= 1440 ? undefined : t('Enter a whole number of minutes between 1 and 1440.')),
    });
    if (v === undefined)
        return;
    await cfg().update('dailyGoalMinutes', Number(v.trim()), vscode.ConfigurationTarget.Global);
    refresh();
}
// ---- Pro extras ----
async function managePresets() {
    if (!(await pro.requirePro()))
        return;
    const items = [{ label: t('$(add) Save a new preset…'), action: 'add' }];
    for (const p of savedPresets())
        items.push({ label: `$(trash) ${p.label}`, description: t('Delete'), action: 'delete', id: p.id });
    const pick = await vscode.window.showQuickPick(items, { title: t('{0}: Custom presets (Pro)', NAME) });
    if (!pick)
        return;
    if (pick.action === 'delete') {
        await ctx.globalState.update(KEY_PRESETS, savedPresets().filter((p) => p.id !== pick.id));
        refresh();
        return;
    }
    const label = await vscode.window.showInputBox({ title: t('Preset name'), prompt: t('e.g. "Morning writing"'), ignoreFocusOut: true });
    if (!label || !label.trim())
        return;
    const f = await vscode.window.showInputBox({ title: t('Focus minutes'), value: '45', ignoreFocusOut: true, validateInput: (s) => (/^\d+$/.test(s) && +s >= 1 && +s <= 240 ? undefined : t('Enter 1–240.')) });
    if (f === undefined)
        return;
    const b = await vscode.window.showInputBox({ title: t('Break minutes'), value: '10', ignoreFocusOut: true, validateInput: (s) => (/^\d+$/.test(s) && +s >= 1 && +s <= 240 ? undefined : t('Enter 1–240.')) });
    if (b === undefined)
        return;
    const list = savedPresets();
    list.push({ id: `saved-${Date.now().toString(36)}`, label: `${+f}/${+b} ${label.trim().slice(0, 40)}`, focusMin: +f, breakMin: +b, custom: true });
    await ctx.globalState.update(KEY_PRESETS, list);
    refresh();
}
async function setBudget() {
    if (!(await pro.requirePro()))
        return;
    const projects = new Set((0, stats_1.byProject)(sessions()).map((p) => p.project));
    const ws = workspaceName();
    if (ws)
        projects.add(ws);
    for (const k of Object.keys(budgets()))
        projects.add(k);
    const items = [...projects].map((p) => ({ label: p, description: budgets()[p] ? t('{0} min/week', budgets()[p]) : undefined }));
    items.push({ label: t('$(edit) Other project…') });
    const pick = await vscode.window.showQuickPick(items, { title: t('{0}: Weekly project budget (Pro)', NAME) });
    if (!pick)
        return;
    let project = pick.project ?? (pick.label.startsWith('$(edit)') ? undefined : pick.label);
    if (project === undefined) {
        project = await vscode.window.showInputBox({ title: t('Project / workspace name'), ignoreFocusOut: true });
        if (!project)
            return;
    }
    const v = await vscode.window.showInputBox({
        title: t('Weekly focus target for {0} (minutes, 0 to remove)', project),
        value: String(budgets()[project] || 300),
        ignoreFocusOut: true,
        validateInput: (s) => (/^\d+$/.test(s.trim()) ? undefined : t('Enter a whole number of minutes.')),
    });
    if (v === undefined)
        return;
    const next = { ...budgets() };
    if (Number(v) === 0)
        delete next[project];
    else
        next[project] = Number(v);
    await ctx.globalState.update(KEY_BUDGETS, next);
    refresh();
}
async function weeklyReportCommand(day = (0, timer_1.localDay)(Date.now())) {
    if (!(await pro.requirePro()))
        return;
    const md = (0, exportLog_1.weeklyReport)(sessions(), { day, targetMin: dailyTarget(), budgets: budgets() });
    const doc = await vscode.workspace.openTextDocument({ content: md, language: 'markdown' });
    await vscode.window.showTextDocument(doc, { preview: false });
}
async function maybeAutoWeeklyReport() {
    if (!pro.isPro() || cfg().get('autoWeeklyReport', false) !== true)
        return;
    const now = new Date();
    const dow = now.getDay();
    // From Sunday through Tuesday, offer the report for the week that just ended (Monday-Sunday).
    if (dow !== 0 && dow !== 1 && dow !== 2)
        return;
    const today = (0, timer_1.localDay)(now.getTime());
    const thisMonday = (0, stats_1.weekStart)(today);
    const prevMonday = (0, timer_1.localDay)(new Date(new Date(thisMonday + 'T12:00:00').getTime() - 7 * 86400000).getTime());
    const key = 'focusCadence.lastAutoReport';
    if (ctx.globalState.get(key) === prevMonday)
        return;
    if (!sessions().some((x) => x.day >= prevMonday && x.day < thisMonday)) {
        await ctx.globalState.update(key, prevMonday);
        return;
    }
    await ctx.globalState.update(key, prevMonday);
    const md = (0, exportLog_1.weeklyReport)(sessions(), { day: prevMonday, targetMin: dailyTarget(), budgets: budgets() });
    const doc = await vscode.workspace.openTextDocument({ content: md, language: 'markdown' });
    await vscode.window.showTextDocument(doc, { preview: true, preserveFocus: true });
}
// ---- Dashboard ----
function dashboardStrings() {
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
function hhmm(ms) {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
function postDashboard() {
    if (!panel)
        return;
    const now = Date.now();
    const today = (0, timer_1.localDay)(now);
    const all = sessions();
    const target = dailyTarget();
    const locale = vscode.env.language || 'en';
    const week = (0, stats_1.lastNDays)(all, today, 7, target).map((d) => {
        const [y, m, dd] = d.day.split('-').map(Number);
        let label = d.day.slice(5);
        try {
            label = new Date(y, m - 1, dd, 12).toLocaleDateString(locale, { weekday: 'short' });
        }
        catch {
            /* keep fallback */
        }
        return { ...d, label };
    });
    panel.webview.postMessage({
        type: 'state',
        timer: {
            status: state.status,
            phase: state.phase,
            clock: (0, timer_1.formatClock)((0, timer_1.remainingMs)(state, now)),
            progress: (0, timer_1.progress)(state, now),
            presetId: state.presetId,
            presetLabel: state.presetLabel,
            goal: state.status !== 'idle' && state.phase === 'focus' ? state.goal : '',
            cycle: state.cycle,
        },
        presets: allPresets().map((p) => ({ id: p.id, label: p.label })),
        kpi: {
            todayMin: (0, stats_1.minutesOn)(all, today),
            targetMin: target,
            streak: (0, stats_1.currentStreak)(all, target, today),
            longest: (0, stats_1.longestStreak)(all, target),
            seasonHours: (0, stats_1.seasonHours)(all),
            completed: (0, stats_1.completedCount)(all),
        },
        project: workspaceName(),
        week,
        projects: (0, stats_1.byProject)(all).slice(0, 8),
        budgets: pro.isPro() ? (0, stats_1.weeklyBudgets)(all, budgets(), (0, stats_1.weekStart)(today)) : [],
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
function openDashboard() {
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
    panel.webview.html = (0, dashboard_1.dashboardHtml)(nonce, panel.webview.cspSource, dashboardStrings());
    panel.webview.onDidReceiveMessage(async (msg) => {
        switch (msg.type) {
            case 'ready':
                postDashboard();
                break;
            case 'start':
                await startFocus(msg.presetId, (msg.goal || '').trim());
                break;
            case 'toggle':
                await apply((0, timer_1.toggle)(state, Date.now()));
                break;
            case 'reset':
                await apply((0, timer_1.reset)(state, Date.now()));
                break;
            case 'skipBreak':
                await apply((0, timer_1.skipBreak)(state, Date.now()));
                break;
            case 'stop':
                await apply((0, timer_1.stop)(state, Date.now()));
                break;
            case 'preset': {
                const p = msg.presetId ? presetById(msg.presetId) : undefined;
                if (p && state.status === 'idle') {
                    state = (0, timer_1.selectPreset)(state, p);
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
async function exportDirect(fmt) {
    const all = sessions();
    const today = (0, timer_1.localDay)(Date.now());
    const content = fmt === 'csv' ? (0, exportLog_1.toCsv)(all) : (0, exportLog_1.toMarkdown)(all, { today, targetMin: dailyTarget() });
    const uri = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(`focus-cadence-log-${today}.${fmt}`),
        filters: fmt === 'csv' ? { CSV: ['csv'] } : { Markdown: ['md'] },
        saveLabel: t('Export'),
    });
    if (!uri)
        return;
    await vscode.workspace.fs.writeFile(uri, Buffer.from(content, 'utf8'));
    vscode.window.showInformationMessage(`${NAME}: ${t('Exported {0} sessions.', all.length)}`);
}
async function menu() {
    const items = [];
    if (state.status === 'idle')
        items.push({ label: `$(play) ${t('Start focus block…')}`, cmd: 'start' });
    if (state.status === 'running')
        items.push({ label: `$(debug-pause) ${t('Pause')}`, cmd: 'pause' });
    if (state.status === 'paused')
        items.push({ label: `$(play) ${t('Resume')}`, cmd: 'resume' });
    if (state.status !== 'idle')
        items.push({ label: `$(debug-stop) ${t('Stop')}`, cmd: 'stop' }, { label: `$(discard) ${t('Reset current phase')}`, cmd: 'reset' });
    if (state.status !== 'idle' && state.phase === 'break')
        items.push({ label: `$(debug-step-over) ${t('Skip Break')}`, cmd: 'skipBreak' });
    items.push({ label: `$(dashboard) ${t('Open Dashboard')}`, cmd: 'openDashboard' }, { label: `$(target) ${t('Set daily focus goal…')}`, cmd: 'setDailyGoal' }, { label: `$(export) ${t('Export Focus Log…')}`, cmd: 'exportLog' }, { label: `$(star) ${t('Get Pro / See What Pro Adds…')}`, cmd: 'getPro' });
    const pick = await vscode.window.showQuickPick(items, { title: NAME });
    if (pick)
        await vscode.commands.executeCommand(`${CFG}.${pick.cmd}`);
}
function activate(context) {
    ctx = context;
    state = (0, timer_1.restore)(ctx.globalState.get(KEY_TIMER), defaultPreset());
    if (state.status === 'idle')
        state = (0, timer_1.selectPreset)(state, defaultPreset());
    timerItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 50);
    timerItem.name = NAME;
    stopItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 49);
    stopItem.name = `${NAME} Stop`;
    stopItem.text = '$(debug-stop)';
    stopItem.tooltip = t('Focus Cadence: stop the current block');
    stopItem.command = `${CFG}.stop`;
    timerItem.show();
    context.subscriptions.push(timerItem, stopItem);
    const reg = (id, fn) => context.subscriptions.push(vscode.commands.registerCommand(`${CFG}.${id}`, fn));
    reg('start', () => startFocus());
    reg('pause', () => apply((0, timer_1.pause)(state, Date.now())));
    reg('resume', () => apply((0, timer_1.resume)(state, Date.now())));
    reg('toggle', async () => {
        if (state.status === 'idle')
            return startFocus();
        return apply((0, timer_1.toggle)(state, Date.now()));
    });
    reg('stop', () => apply((0, timer_1.stop)(state, Date.now())));
    reg('reset', () => apply((0, timer_1.reset)(state, Date.now())));
    reg('skipBreak', () => apply((0, timer_1.skipBreak)(state, Date.now())));
    reg('menu', () => menu());
    reg('openDashboard', () => openDashboard());
    reg('exportLog', () => exportLog());
    reg('setDailyGoal', () => setDailyGoal());
    reg('managePresets', () => managePresets());
    reg('setProjectBudget', () => setBudget());
    reg('weeklyReport', () => weeklyReportCommand());
    pro.register(context);
    context.subscriptions.push(vscode.workspace.onDidChangeConfiguration((e) => {
        if (!e.affectsConfiguration(CFG))
            return;
        if (state.status === 'idle') {
            const p = presetById(state.presetId) || defaultPreset();
            state = (0, timer_1.selectPreset)(state, p);
        }
        refresh();
    }));
    interval = setInterval(() => {
        void onTick();
    }, 1000);
    context.subscriptions.push({ dispose: () => interval && clearInterval(interval) });
    // Catch up if a phase ended while VS Code was closed.
    void onTick();
    refresh();
}
function deactivate() {
    if (interval)
        clearInterval(interval);
    if (ctx)
        persistTimer();
}
