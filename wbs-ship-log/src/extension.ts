
import * as vscode from 'vscode';
import { execFile } from 'child_process';
import * as path from 'path';
import { DayKey, localDayKey, prettyDay } from './core/dates';
import { CATEGORIES, Category, Goal, QUARTERS, Quarter, Ship, ShipLogData, emptyData, newId, normalizeData } from './core/model';
import { bumpProgress, filterGoals, groupByCategory, groupByQuarter, isDone, parseProgressInput, setProgress, toggleDone } from './core/goals';
import { activeDays, countsByDay, streakStats } from './core/streaks';
import { gitLogArgs, parseGitLog, selectCommitsForDay } from './core/gitlog';
import { RecapFormat, RecapScope, buildRecap, recapFileName, renderRecap } from './core/recap';
import { BUILTIN_OKR_TEMPLATES, OkrTemplate, fridayDigest, goalsFromTemplate, isFriday, isOkrTemplate, rollupByWorkspace, workWeekOf } from './core/proFeatures';
import { DashboardStrings, renderDashboard } from './dashboard';

// Shared Pro helper and license check (same pattern as the other WBS extensions).
// eslint-disable-next-line @typescript-eslint/no-var-requires
const proLib = require('./pro');

const DATA_KEY = 'shipLog.data.v1';
const FILTER_KEY = 'shipLog.goalFilter';
const GROUP_KEY = 'shipLog.goalGroup';
const SHOW_ARCHIVED_KEY = 'shipLog.showArchived';
const FRIDAY_KEY = 'shipLog.lastFridayDigest';
const GUMROAD = 'https://woodbetweenstudio.gumroad.com/l/ship-log-2027-pro';

const t = (message: string, ...args: (string | number)[]): string => vscode.l10n.t(message, ...args);

interface GoalFilterState {
  quarter?: Quarter;
  category?: Category;
}

export class Store {
  private data: ShipLogData;
  private emitter = new vscode.EventEmitter<void>();
  readonly onDidChange = this.emitter.event;

  constructor(private ctx: vscode.ExtensionContext) {
    this.data = normalizeData(ctx.globalState.get(DATA_KEY));
  }

  get(): ShipLogData {
    return this.data;
  }

  async save(): Promise<void> {
    await this.ctx.globalState.update(DATA_KEY, this.data);
    this.emitter.fire();
  }

  async replace(d: ShipLogData): Promise<void> {
    this.data = d;
    await this.save();
  }
}

function today(): DayKey {
  return localDayKey(new Date());
}

function cfg() {
  return vscode.workspace.getConfiguration('shipLog');
}

function activeWorkspace(): { name?: string; path?: string } {
  const folders = vscode.workspace.workspaceFolders || [];
  if (!folders.length) return {};
  const ed = vscode.window.activeTextEditor;
  const f = (ed && vscode.workspace.getWorkspaceFolder(ed.document.uri)) || folders[0];
  return { name: f.name, path: f.uri.fsPath };
}

function run(cmd: string, args: string[], cwd: string): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { cwd, maxBuffer: 8 * 1024 * 1024, timeout: 15000 }, (err, stdout) => {
      if (err) reject(err);
      else resolve(String(stdout));
    });
  });
}

// ---------------- Tree items ----------------

class Node extends vscode.TreeItem {}

export class GoalsProvider implements vscode.TreeDataProvider<Node> {
  private emitter = new vscode.EventEmitter<Node | undefined | void>();
  readonly onDidChangeTreeData = this.emitter.event;
  constructor(private store: Store, private ctx: vscode.ExtensionContext) {
    store.onDidChange(() => this.refresh());
  }
  refresh() {
    this.emitter.fire();
  }
  getTreeItem(e: Node) {
    return e;
  }
  getChildren(e?: Node): Node[] {
    const filter = this.ctx.workspaceState.get<GoalFilterState>(FILTER_KEY) || {};
    const group = this.ctx.workspaceState.get<string>(GROUP_KEY) || 'quarter';
    const showArchived = !!this.ctx.workspaceState.get<boolean>(SHOW_ARCHIVED_KEY);
    const all = this.store.get().goals;
    if (!e) {
      const visible = filterGoals(all, { ...filter, includeArchived: false });
      const out: Node[] = [];
      if (filter.quarter || filter.category) {
        const f = new Node(t('Filter: {0}', [filter.quarter, filter.category].filter(Boolean).join(' · ')), vscode.TreeItemCollapsibleState.None);
        f.iconPath = new vscode.ThemeIcon('filter');
        f.command = { command: 'shipLog.filterGoals', title: t('Filter Goals') };
        out.push(f);
      }
      if (!visible.length && !showArchived) {
        const empty = new Node(t('No goals yet — add your first 2027 resolution'), vscode.TreeItemCollapsibleState.None);
        empty.iconPath = new vscode.ThemeIcon('target');
        empty.command = { command: 'shipLog.addGoal', title: t('Add Goal') };
        out.push(empty);
      }
      if (group === 'none') {
        out.push(...visible.map((g) => this.goalNode(g)));
      } else {
        const groups = group === 'category' ? groupByCategory(visible) : groupByQuarter(visible);
        for (const gr of groups) {
          const done = gr.goals.filter(isDone).length;
          const label = gr.key === '—' ? t('No quarter / category') : gr.key;
          const n = new Node(label, vscode.TreeItemCollapsibleState.Expanded);
          n.description = done + '/' + gr.goals.length;
          n.contextValue = 'group';
          n.iconPath = new vscode.ThemeIcon(group === 'category' ? 'tag' : 'calendar');
          (n as Node & { goals?: Goal[] }).goals = gr.goals;
          out.push(n);
        }
      }
      const archived = all.filter((g) => g.archived);
      if (showArchived && archived.length) {
        const n = new Node(t('Archived'), vscode.TreeItemCollapsibleState.Collapsed);
        n.description = String(archived.length);
        n.iconPath = new vscode.ThemeIcon('archive');
        (n as Node & { goals?: Goal[] }).goals = archived;
        (n as Node & { archivedGroup?: boolean }).archivedGroup = true;
        out.push(n);
      }
      return out;
    }
    const goals = (e as Node & { goals?: Goal[] }).goals || [];
    return goals.map((g) => this.goalNode(g));
  }
  private goalNode(g: Goal): Node {
    const n = new Node((isDone(g) ? '✓ ' : '') + g.title, vscode.TreeItemCollapsibleState.None);
    const tags = [g.quarter, g.category].filter(Boolean).join(' · ');
    n.description = g.progress + '%' + (tags ? '  ' + tags : '');
    n.iconPath = new vscode.ThemeIcon(g.archived ? 'archive' : isDone(g) ? 'pass-filled' : g.progress > 0 ? 'circle-large-outline' : 'circle-outline');
    n.contextValue = g.archived ? 'goalArchived' : isDone(g) ? 'goalDone' : 'goal';
    const kr = g.keyResults && g.keyResults.length ? '\n\n' + g.keyResults.map((k) => '- ' + k.title + ': ' + k.progress + '%').join('\n') : '';
    n.tooltip = new vscode.MarkdownString('**' + g.title + '**\n\n' + t('Progress') + ': ' + g.progress + '%' + (g.objective ? '\n\n' + t('Objective') + ': ' + g.objective : '') + kr + (g.completedAt ? '\n\n' + t('Completed') + ': ' + g.completedAt : ''));
    (n as Node & { goal?: Goal }).goal = g;
    n.command = { command: 'shipLog.editGoalProgress', title: t('Edit Progress'), arguments: [n] };
    return n;
  }
}

export class LogProvider implements vscode.TreeDataProvider<Node> {
  private emitter = new vscode.EventEmitter<Node | undefined | void>();
  readonly onDidChangeTreeData = this.emitter.event;
  constructor(private store: Store) {
    store.onDidChange(() => this.refresh());
  }
  refresh() {
    this.emitter.fire();
  }
  getTreeItem(e: Node) {
    return e;
  }
  getChildren(e?: Node): Node[] {
    const ships = this.store.get().ships;
    if (!e) {
      const counts = countsByDay(ships);
      const days = Array.from(counts.keys()).sort().reverse();
      const td = today();
      const out: Node[] = [];
      if (!counts.has(td)) {
        const n = new Node(t('Today — nothing logged yet'), vscode.TreeItemCollapsibleState.None);
        n.iconPath = new vscode.ThemeIcon('add');
        n.command = { command: 'shipLog.logToday', title: t("Log Today's Win") };
        out.push(n);
      }
      if (!days.length && counts.has(td)) return out;
      for (const d of days) {
        const n = new Node(d === td ? t('Today') : prettyDay(d), d === td ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed);
        n.description = (d === td ? d + '  ' : '') + counts.get(d) + ' ' + (counts.get(d) === 1 ? t('ship') : t('ships'));
        n.iconPath = new vscode.ThemeIcon(d === td ? 'flame' : 'calendar');
        n.contextValue = 'day';
        (n as Node & { day?: DayKey }).day = d;
        out.push(n);
      }
      return out;
    }
    const day = (e as Node & { day?: DayKey }).day;
    return ships
      .filter((s) => s.day === day)
      .sort((a, b) => a.at.localeCompare(b.at))
      .map((s) => {
        const n = new Node(s.text, vscode.TreeItemCollapsibleState.None);
        const time = new Date(s.at);
        n.description = (isNaN(time.getTime()) ? '' : String(time.getHours()).padStart(2, '0') + ':' + String(time.getMinutes()).padStart(2, '0')) + (s.source === 'git' ? '  git' : '') + (s.workspace ? '  ' + s.workspace : '');
        n.iconPath = new vscode.ThemeIcon(s.source === 'git' ? 'git-commit' : 'rocket');
        n.contextValue = 'ship';
        n.tooltip = s.text + (s.hash ? '\n' + s.hash : '');
        (n as Node & { ship?: Ship }).ship = s;
        return n;
      });
  }
}

function goalOf(arg: unknown, store: Store): Goal | undefined {
  if (!arg) return undefined;
  if (typeof arg === 'string') return store.get().goals.find((g) => g.id === arg);
  const n = arg as Node & { goal?: Goal };
  return n.goal;
}

// ---------------- Activation ----------------

export function activate(context: vscode.ExtensionContext) {
  const store = new Store(context);
  const goalsProvider = new GoalsProvider(store, context);
  const logProvider = new LogProvider(store);

  const pro = proLib.create(vscode, {
    product: 'ship-log-2027-pro',
    name: 'Ship Log 2027',
    cfg: 'shipLog',
    cmd: 'shipLog',
    gumroad: GUMROAD,
    price: 7,
    statePrefix: 'shipLog',
    statusText: 'Ship Log Pro',
    summary: t('multi-workspace rollups, quarterly OKR templates, and Friday retro digests'),
    features: [
      { label: t('Multi-workspace rollups'), detail: t('See ships, active days and streaks per workspace on the dashboard and in recaps.') },
      { label: t('Quarterly OKR templates'), detail: t('Start a quarter from ready-made Objectives & Key Results, or your own templates.') },
      { label: t('Friday retro & standup digest'), detail: t('A Markdown retro of the work week, offered automatically on Fridays.') },
    ],
  });
  pro.register(context);

  context.subscriptions.push(
    vscode.window.registerTreeDataProvider('shipLog.goals', goalsProvider),
    vscode.window.registerTreeDataProvider('shipLog.daily', logProvider),
  );

  // Status bar streak indicator
  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 50);
  status.name = 'Ship Log 2027';
  status.command = 'shipLog.openDashboard';
  context.subscriptions.push(status);
  const refreshStatus = () => {
    if (cfg().get('showStatusBar') === false) {
      status.hide();
      return;
    }
    const st = streakStats(store.get().ships, today());
    status.text = '$(flame) ' + st.current + 'd · ' + st.todayCount + ' ' + t('shipped today');
    status.tooltip = t('Ship Log 2027 — current streak {0} days, longest {1} days. Click to open the dashboard.', st.current, st.longest);
    status.show();
  };
  store.onDidChange(refreshStatus);
  refreshStatus();

  let dashboard: vscode.WebviewPanel | undefined;
  const dashStrings = (): Partial<DashboardStrings> => ({
    subtitle: t('2027 goals, streaks & daily ship log'),
    currentStreak: t('Current streak'),
    longestStreak: t('Longest streak'),
    totalShips: t('Total 2027 ships'),
    goalsCompleted: t('Goals completed'),
    days: t('days'),
    heatmap: t('2027 shipping heatmap'),
    less: t('Less'),
    more: t('More'),
    goals: t('2027 Goals & Resolutions'),
    noGoals: t('No goals yet. Add your first 2027 resolution.'),
    done: t('Done'),
    recent: t('Recent ship log'),
    noShips: t('Nothing shipped yet. Log your first win.'),
    quickAdd: t('Log a win'),
    quickAddPlaceholder: t('What did you ship today?'),
    add: t('Add'),
    logWin: t("Log Today's Win"),
    importGit: t("Import Today's Git Commits"),
    exportRecap: t('Export Recap'),
    addGoal: t('Add Goal'),
    today: t('Today'),
    rollups: t('Workspace rollup (Pro)'),
    workspace: t('Workspace'),
    ships: t('Ships'),
    activeDays: t('Active days'),
    streak: t('Streak'),
    localOnly: t('Stored locally · no telemetry'),
    atRisk: t('Log a win today to keep your streak'),
    shippedToday: t('shipped today'),
  });
  const renderDash = () => {
    if (!dashboard) return;
    const nonce = Array.from({ length: 24 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
    dashboard.webview.html = renderDashboard(store.get(), {
      today: today(),
      weekStartsOn: cfg().get('weekStartsOn') === 'monday' ? 1 : 0,
      nonce,
      cspSource: dashboard.webview.cspSource,
      strings: dashStrings(),
      pro: pro.isPro(),
      locale: vscode.env.language,
    });
  };
  store.onDidChange(renderDash);

  const addShip = async (text: string, extra: Partial<Ship> = {}) => {
    const ws = activeWorkspace();
    const now = new Date();
    const ship: Ship = { id: newId('s'), day: localDayKey(now), text: text.trim(), at: now.toISOString(), source: 'manual', ...extra };
    if (ws.name && !ship.workspace) {
      ship.workspace = ws.name;
      ship.workspacePath = ws.path;
    }
    store.get().ships.push(ship);
    await store.save();
  };

  const updateGoal = async (id: string, fn: (g: Goal) => Goal) => {
    const d = store.get();
    d.goals = d.goals.map((g) => (g.id === id ? fn(g) : g));
    await store.save();
  };

  const reg = (id: string, fn: (...a: any[]) => unknown) => context.subscriptions.push(vscode.commands.registerCommand(id, fn));

  reg('shipLog.openDashboard', () => {
    if (dashboard) {
      dashboard.reveal(vscode.ViewColumn.Active);
      renderDash();
      return;
    }
    dashboard = vscode.window.createWebviewPanel('shipLog.dashboard', t('Ship Log 2027 Dashboard'), vscode.ViewColumn.Active, { enableScripts: true, retainContextWhenHidden: true });
    dashboard.onDidDispose(() => (dashboard = undefined));
    dashboard.webview.onDidReceiveMessage(async (msg: { type: string; id?: string; text?: string }) => {
      switch (msg.type) {
        case 'quickAdd':
          if (msg.text && msg.text.trim()) {
            await addShip(msg.text);
            pro.recordUse();
          }
          break;
        case 'bump':
          if (msg.id) await updateGoal(msg.id, (g) => bumpProgress(g, 10, today()));
          break;
        case 'complete':
          if (msg.id) await updateGoal(msg.id, (g) => setProgress(g, 100, today()));
          break;
        case 'logWin':
          await vscode.commands.executeCommand('shipLog.logToday');
          break;
        case 'importGit':
          await vscode.commands.executeCommand('shipLog.importGit');
          break;
        case 'export':
          await vscode.commands.executeCommand('shipLog.exportRecap');
          break;
        case 'addGoal':
          await vscode.commands.executeCommand('shipLog.addGoal');
          break;
      }
    });
    renderDash();
  });

  reg('shipLog.refresh', () => {
    goalsProvider.refresh();
    logProvider.refresh();
    refreshStatus();
    renderDash();
  });

  // ----- Goals -----
  reg('shipLog.addGoal', async () => {
    const title = await vscode.window.showInputBox({ title: t('Add 2027 Goal'), prompt: t('What do you want to achieve in 2027?'), ignoreFocusOut: true, validateInput: (v) => (v.trim() ? undefined : t('Enter a goal title.')) });
    if (!title || !title.trim()) return;
    const q = await vscode.window.showQuickPick(['Q1', 'Q2', 'Q3', 'Q4', t('No quarter')], { title: t('Quarter (optional)'), placeHolder: t('Tag this goal with a 2027 quarter') });
    if (q === undefined) return;
    const c = await vscode.window.showQuickPick([...CATEGORIES, t('No category')], { title: t('Category (optional)') });
    if (c === undefined) return;
    const g: Goal = { id: newId('g'), title: title.trim(), progress: 0, archived: false, createdAt: new Date().toISOString() };
    if ((QUARTERS as readonly string[]).includes(q)) g.quarter = q as Quarter;
    if ((CATEGORIES as readonly string[]).includes(c)) g.category = c as Category;
    const ws = activeWorkspace();
    if (ws.name) g.workspace = ws.name;
    store.get().goals.push(g);
    await store.save();
    pro.recordUse();
  });

  reg('shipLog.toggleGoal', async (arg?: unknown) => {
    const g = goalOf(arg, store);
    if (!g) return;
    await updateGoal(g.id, (x) => toggleDone(x, today()));
  });

  reg('shipLog.editGoalProgress', async (arg?: unknown) => {
    let g = goalOf(arg, store);
    if (!g) {
      const pick = await vscode.window.showQuickPick(store.get().goals.filter((x) => !x.archived).map((x) => ({ label: x.title, description: x.progress + '%', goal: x })), { title: t('Edit Progress') });
      if (!pick) return;
      g = pick.goal;
    }
    const goal = g;
    const v = await vscode.window.showInputBox({
      title: t('Progress for "{0}"', goal.title),
      prompt: t('Enter 0–100, or +10 / -5 to adjust.'),
      value: String(goal.progress),
      validateInput: (x) => (parseProgressInput(x, goal.progress) === undefined ? t('Enter a number like 40, 40%, +10 or -5.') : undefined),
    });
    if (v === undefined) return;
    const p = parseProgressInput(v, goal.progress);
    if (p === undefined) return;
    await updateGoal(goal.id, (x) => setProgress(x, p, today()));
  });

  reg('shipLog.editGoalTitle', async (arg?: unknown) => {
    const g = goalOf(arg, store);
    if (!g) return;
    const v = await vscode.window.showInputBox({ title: t('Rename Goal'), value: g.title, validateInput: (x) => (x.trim() ? undefined : t('Enter a goal title.')) });
    if (!v || !v.trim()) return;
    await updateGoal(g.id, (x) => ({ ...x, title: v.trim() }));
  });

  reg('shipLog.tagGoal', async (arg?: unknown) => {
    const g = goalOf(arg, store);
    if (!g) return;
    const q = await vscode.window.showQuickPick(['Q1', 'Q2', 'Q3', 'Q4', t('No quarter')], { title: t('Quarter'), placeHolder: g.quarter || t('No quarter') });
    if (q === undefined) return;
    const c = await vscode.window.showQuickPick([...CATEGORIES, t('No category')], { title: t('Category'), placeHolder: g.category || t('No category') });
    if (c === undefined) return;
    await updateGoal(g.id, (x) => {
      const n: Goal = { ...x };
      if ((QUARTERS as readonly string[]).includes(q)) n.quarter = q as Quarter;
      else delete n.quarter;
      if ((CATEGORIES as readonly string[]).includes(c)) n.category = c as Category;
      else delete n.category;
      return n;
    });
  });

  reg('shipLog.archiveGoal', async (arg?: unknown) => {
    const g = goalOf(arg, store);
    if (g) await updateGoal(g.id, (x) => ({ ...x, archived: true }));
  });
  reg('shipLog.unarchiveGoal', async (arg?: unknown) => {
    const g = goalOf(arg, store);
    if (g) await updateGoal(g.id, (x) => ({ ...x, archived: false }));
  });
  reg('shipLog.deleteGoal', async (arg?: unknown) => {
    const g = goalOf(arg, store);
    if (!g) return;
    const ok = await vscode.window.showWarningMessage(t('Delete goal "{0}"?', g.title), { modal: true }, t('Delete'));
    if (ok !== t('Delete')) return;
    store.get().goals = store.get().goals.filter((x) => x.id !== g.id);
    await store.save();
  });
  reg('shipLog.toggleArchived', async () => {
    await context.workspaceState.update(SHOW_ARCHIVED_KEY, !context.workspaceState.get<boolean>(SHOW_ARCHIVED_KEY));
    goalsProvider.refresh();
  });
  reg('shipLog.filterGoals', async () => {
    const cur = context.workspaceState.get<GoalFilterState>(FILTER_KEY) || {};
    const q = await vscode.window.showQuickPick([t('All quarters'), 'Q1', 'Q2', 'Q3', 'Q4'], { title: t('Filter by quarter'), placeHolder: cur.quarter || t('All quarters') });
    if (q === undefined) return;
    const c = await vscode.window.showQuickPick([t('All categories'), ...CATEGORIES], { title: t('Filter by category'), placeHolder: cur.category || t('All categories') });
    if (c === undefined) return;
    const next: GoalFilterState = {};
    if ((QUARTERS as readonly string[]).includes(q)) next.quarter = q as Quarter;
    if ((CATEGORIES as readonly string[]).includes(c)) next.category = c as Category;
    await context.workspaceState.update(FILTER_KEY, next);
    goalsProvider.refresh();
  });
  reg('shipLog.groupGoals', async () => {
    const pick = await vscode.window.showQuickPick(
      [
        { label: t('Group by quarter'), value: 'quarter' },
        { label: t('Group by category'), value: 'category' },
        { label: t('No grouping'), value: 'none' },
      ],
      { title: t('Group Goals') },
    );
    if (!pick) return;
    await context.workspaceState.update(GROUP_KEY, pick.value);
    goalsProvider.refresh();
  });

  // ----- Ship log -----
  reg('shipLog.logToday', async (preset?: unknown) => {
    let text = typeof preset === 'string' ? preset : undefined;
    if (!text) {
      text = await vscode.window.showInputBox({ title: t("Log Today's Win"), prompt: t('What did you ship today?'), placeHolder: t('e.g. Released the checkout fix'), ignoreFocusOut: true });
    }
    if (!text || !text.trim()) return;
    await addShip(text);
    const st = streakStats(store.get().ships, today());
    vscode.window.setStatusBarMessage(t('Logged! {0}-day streak · {1} shipped today', st.current, st.todayCount), 4000);
    pro.recordUse();
  });

  reg('shipLog.deleteShip', async (arg?: unknown) => {
    const s = (arg as Node & { ship?: Ship })?.ship;
    if (!s) return;
    store.get().ships = store.get().ships.filter((x) => x.id !== s.id);
    await store.save();
  });

  reg('shipLog.browseDay', async () => {
    const counts = countsByDay(store.get().ships);
    const days = Array.from(counts.keys()).sort().reverse();
    if (!days.length) {
      vscode.window.showInformationMessage(t('No ship log entries yet.'));
      return;
    }
    const pick = await vscode.window.showQuickPick(days.map((d) => ({ label: prettyDay(d), description: counts.get(d) + ' ' + t('ships'), day: d })), { title: t('Browse Past Days') });
    if (!pick) return;
    const items = store.get().ships.filter((s) => s.day === pick.day).sort((a, b) => a.at.localeCompare(b.at));
    const chosen = await vscode.window.showQuickPick(items.map((s) => ({ label: (s.source === 'git' ? '$(git-commit) ' : '$(rocket) ') + s.text, description: s.workspace })), { title: pick.label });
    if (chosen) await vscode.env.clipboard.writeText(chosen.label.replace(/^\$\([^)]+\)\s/, ''));
  });

  reg('shipLog.importGit', async () => {
    const folders = vscode.workspace.workspaceFolders || [];
    if (!folders.length) {
      vscode.window.showWarningMessage(t('Open a folder with a git repository to import commits.'));
      return;
    }
    const ws = activeWorkspace();
    const td = today();
    const onlyMine = cfg().get('importOnlyMyCommits') !== false;
    let imported = 0;
    let repos = 0;
    const errors: string[] = [];
    for (const f of folders) {
      const cwd = f.uri.fsPath;
      let out: string;
      try {
        out = await run('git', gitLogArgs(), cwd);
      } catch (e) {
        errors.push(f.name);
        continue;
      }
      repos++;
      let email = '';
      if (onlyMine) {
        try {
          email = (await run('git', ['config', 'user.email'], cwd)).trim();
        } catch {
          email = '';
        }
      }
      const commits = parseGitLog(out);
      const existing = store.get().ships.filter((s) => s.hash).map((s) => s.hash!) ;
      const picked = selectCommitsForDay(commits, { day: td, authorEmail: email, existingHashes: existing });
      for (const c of picked) {
        store.get().ships.push({
          id: newId('s'),
          day: td,
          text: c.subject,
          at: new Date(c.authorDate).toISOString(),
          source: 'git',
          hash: c.hash,
          workspace: f.name,
          workspacePath: cwd,
        });
        imported++;
      }
    }
    if (imported) await store.save();
    if (!repos) {
      vscode.window.showWarningMessage(t('Could not read git history in {0}. Is git installed and is the folder a repository?', errors.join(', ') || ws.name || ''));
      return;
    }
    vscode.window.showInformationMessage(imported ? t('Imported {0} commit(s) into today\'s ship log.', imported) : t('No new commits from today to import.'));
    if (imported) pro.recordUse();
  });

  // ----- Export -----
  const writeOut = async (content: string, fileName: string, language: string) => {
    const folders = vscode.workspace.workspaceFolders || [];
    const pick = await vscode.window.showQuickPick(
      [
        { label: '$(open-preview) ' + t('Open in a new editor'), value: 'open' },
        { label: '$(save) ' + t('Save to file…'), value: 'save' },
        { label: '$(copy) ' + t('Copy to clipboard'), value: 'copy' },
      ],
      { title: t('Export Recap') },
    );
    if (!pick) return;
    if (pick.value === 'open') {
      const doc = await vscode.workspace.openTextDocument({ content, language });
      await vscode.window.showTextDocument(doc, { preview: false });
    } else if (pick.value === 'copy') {
      await vscode.env.clipboard.writeText(content);
      vscode.window.setStatusBarMessage(t('Recap copied to clipboard'), 3000);
    } else {
      const uri = await vscode.window.showSaveDialog({ defaultUri: folders.length ? vscode.Uri.file(path.join(folders[0].uri.fsPath, fileName)) : undefined, filters: language === 'json' ? { JSON: ['json'] } : { Markdown: ['md'] } });
      if (!uri) return;
      await vscode.workspace.fs.writeFile(uri, Buffer.from(content, 'utf8'));
      vscode.window.showInformationMessage(t('Saved {0}', path.basename(uri.fsPath)));
    }
  };

  reg('shipLog.exportRecap', async () => {
    const scopePick = await vscode.window.showQuickPick(
      [
        { label: t('This week'), value: 'week' as RecapScope },
        { label: t('Full 2027 recap'), value: 'year' as RecapScope },
      ],
      { title: t('Export Recap: range') },
    );
    if (!scopePick) return;
    const fmtPick = await vscode.window.showQuickPick(
      [
        { label: 'Markdown', value: 'markdown' as RecapFormat },
        { label: 'JSON', value: 'json' as RecapFormat },
      ],
      { title: t('Export Recap: format') },
    );
    if (!fmtPick) return;
    const r = buildRecap(store.get(), scopePick.value, today(), { includeWorkspace: pro.isPro() });
    await writeOut(renderRecap(r, fmtPick.value), recapFileName(r, fmtPick.value), fmtPick.value === 'json' ? 'json' : 'markdown');
    pro.recordUse();
  });

  // ----- Pro -----
  reg('shipLog.proRollup', async () => {
    if (!(await pro.requirePro())) return;
    const rolls = rollupByWorkspace(store.get(), today());
    if (!rolls.length) {
      vscode.window.showInformationMessage(t('No ships logged yet.'));
      return;
    }
    const lines = ['# ' + t('Ship Log 2027 — Workspace Rollup'), '', '| ' + t('Workspace') + ' | ' + t('Ships') + ' | ' + t('Active days') + ' | ' + t('Streak') + ' | ' + t('Goals completed') + ' |', '| --- | --- | --- | --- | --- |'];
    for (const r of rolls) lines.push('| ' + r.workspace + ' | ' + r.ships + ' | ' + r.activeDays + ' | ' + r.currentStreak + ' | ' + r.goalsCompleted + '/' + r.goals + ' |');
    const doc = await vscode.workspace.openTextDocument({ content: lines.join('\n') + '\n', language: 'markdown' });
    await vscode.window.showTextDocument(doc, { preview: false });
  });

  reg('shipLog.proOkrTemplates', async () => {
    if (!(await pro.requirePro())) return;
    const custom = (cfg().get<unknown[]>('okrTemplates') || []).filter(isOkrTemplate) as OkrTemplate[];
    const all = [...BUILTIN_OKR_TEMPLATES, ...custom];
    const pick = await vscode.window.showQuickPick(all.map((x) => ({ label: x.name, description: x.objective, detail: x.keyResults.join(' · '), tpl: x })), { title: t('Quarterly OKR Template'), matchOnDetail: true });
    if (!pick) return;
    const q = await vscode.window.showQuickPick([...QUARTERS], { title: t('Which quarter?') });
    if (!q) return;
    const ws = activeWorkspace();
    store.get().goals.push(...goalsFromTemplate(pick.tpl, q as Quarter, new Date(), ws.name));
    await store.save();
    vscode.window.showInformationMessage(t('Added {0} key results for {1}.', pick.tpl.keyResults.length, q));
  });

  const showFridayDigest = async () => {
    const md = fridayDigest(store.get(), today());
    const doc = await vscode.workspace.openTextDocument({ content: md, language: 'markdown' });
    await vscode.window.showTextDocument(doc, { preview: false });
  };

  reg('shipLog.proFridayDigest', async () => {
    if (!(await pro.requirePro())) return;
    await showFridayDigest();
  });

  // Automated Friday digest: once per Friday, only for Pro, only if enabled, and only as a dismissible offer.
  const maybeFriday = async () => {
    const td = today();
    if (!isFriday(td) || !pro.isPro()) return;
    if (cfg().get('fridayDigest.auto') === false) return;
    if (context.globalState.get<string>(FRIDAY_KEY) === td) return;
    await context.globalState.update(FRIDAY_KEY, td);
    const { friday } = workWeekOf(td);
    const pick = await vscode.window.showInformationMessage(t('It\'s Friday ({0}). Open your Ship Log retro & standup digest?', friday), t('Open Digest'), t('Not this week'));
    if (pick === t('Open Digest')) await showFridayDigest();
  };
  const fridayTimer = setTimeout(() => void maybeFriday(), 8000);
  if (typeof fridayTimer.unref === 'function') fridayTimer.unref();

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('shipLog')) {
        refreshStatus();
        renderDash();
      }
    }),
  );

  // Midnight rollover: refresh streak/today labels when the local day changes.
  let lastDay = today();
  const timer = setInterval(() => {
    if (today() !== lastDay) {
      lastDay = today();
      goalsProvider.refresh();
      logProvider.refresh();
      refreshStatus();
      renderDash();
      void maybeFriday();
    }
  }, 60 * 1000);
  if (typeof timer.unref === 'function') timer.unref();
  context.subscriptions.push({ dispose: () => clearInterval(timer) });

  return { store };
}

export function deactivate() {}

export { emptyData, activeDays };
