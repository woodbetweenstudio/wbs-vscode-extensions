
'use strict';
// Activation smoke test with a stubbed vscode module, plus a real git import round-trip.
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const pkg = require('../package.json');

const registered = {};
const messages = [];
const trees = {};
let statusItem;
const statusItems = [];
const state = new Map();
const wsState = new Map();
let repoDir;

const disposable = () => ({ dispose() {} });
const stub = () => new Proxy(function () {}, {
  get: (_t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : stub()),
  apply: () => stub(),
  construct: () => stub(),
});

class TreeItem { constructor(label, collapsibleState) { this.label = label; this.collapsibleState = collapsibleState; } }
class EventEmitter { constructor() { this.listeners = []; } get event() { return (l) => { this.listeners.push(l); return disposable(); }; } fire() { this.listeners.forEach((l) => l()); } }
class ThemeIcon { constructor(id) { this.id = id; } }
class MarkdownString { constructor(v) { this.value = v; } }

const config = { get: (k) => undefined, update: async () => {} };

const fake = new Proxy({
  TreeItem, EventEmitter, ThemeIcon, MarkdownString,
  TreeItemCollapsibleState: { None: 0, Collapsed: 1, Expanded: 2 },
  ViewColumn: { Active: -1 },
  StatusBarAlignment: { Left: 1, Right: 2 },
  ConfigurationTarget: { Global: 1 },
  ProgressLocation: { Window: 10 },
  Uri: { parse: (s) => ({ toString: () => s, fsPath: s }), file: (s) => ({ fsPath: s, toString: () => s }) },
  l10n: { t: (m, ...a) => String(m).replace(/\{(\d+)\}/g, (_, i) => (Array.isArray(a[0]) ? a[0][i] : a[i])) },
  commands: { registerCommand: (id, fn) => { registered[id] = fn; return disposable(); }, executeCommand: async (id, ...a) => registered[id] && registered[id](...a) },
  workspace: {
    getConfiguration: () => config,
    get workspaceFolders() { return repoDir ? [{ name: 'demo-repo', uri: { fsPath: repoDir } }] : []; },
    getWorkspaceFolder: () => undefined,
    onDidChangeConfiguration: () => disposable(),
    openTextDocument: async (o) => ({ content: o.content, language: o.language }),
    fs: { writeFile: async () => {} },
  },
  window: {
    activeTextEditor: undefined,
    registerTreeDataProvider: (id, p) => { trees[id] = p; return disposable(); },
    createStatusBarItem: () => { const it = { show() { this.shown = true; }, hide() { this.shown = false; }, dispose() {} }; statusItems.push(it); statusItem = statusItems.find((x) => x.name === 'Ship Log 2027') || it; return it; },
    showInformationMessage: async (m) => { messages.push(m); return undefined; },
    showWarningMessage: async (m) => { messages.push(m); return undefined; },
    showInputBox: async () => undefined,
    showQuickPick: async () => undefined,
    setStatusBarMessage: () => disposable(),
    showTextDocument: async () => {},
    createWebviewPanel: () => ({ webview: { html: '', cspSource: 'x', onDidReceiveMessage: () => disposable() }, onDidDispose: () => disposable(), reveal() {} }),
  },
  env: { openExternal: async () => true, language: 'en', clipboard: { writeText: async () => {} } },
}, { get: (t, k) => (k in t ? t[k] : stub()) });

const orig = Module._load;
Module._load = function (r, ...a) { return r === 'vscode' ? fake : orig.call(this, r, ...a); };

const context = {
  subscriptions: [],
  globalState: { get: (k) => state.get(k), update: async (k, v) => { state.set(k, v); } },
  workspaceState: { get: (k) => wsState.get(k), update: async (k, v) => { wsState.set(k, v); } },
};

test('activation registers every contributed command and both tree views', () => {
  const ext = require('../dist/extension');
  ext.activate(context);
  for (const c of pkg.contributes.commands) assert.ok(registered[c.command], 'missing ' + c.command);
  assert.ok(trees['shipLog.goals']);
  assert.ok(trees['shipLog.daily']);
  assert.match(statusItem.text, /^\$\(flame\) 0d · 0 /);
});

test('logging a win updates the status bar and the daily tree', async () => {
  await registered['shipLog.logToday']('Shipped the dashboard');
  await registered['shipLog.logToday']('Wrote tests');
  assert.match(statusItem.text, /^\$\(flame\) 1d · 2 /);
  const roots = trees['shipLog.daily'].getChildren();
  assert.equal(roots.length, 1);
  const kids = trees['shipLog.daily'].getChildren(roots[0]);
  assert.deepEqual(kids.map((k) => k.label), ['Shipped the dashboard', 'Wrote tests']);
  const data = state.get('shipLog.data.v1');
  assert.equal(data.ships.length, 2);
});

test('goals tree groups stored goals by quarter', async () => {
  const data = state.get('shipLog.data.v1');
  data.goals.push({ id: 'g1', title: 'Launch v2', progress: 40, quarter: 'Q1', category: 'Shipping', archived: false, createdAt: '2027-01-01' });
  data.goals.push({ id: 'g2', title: 'Run a 10k', progress: 100, quarter: 'Q2', category: 'Health/Fitness', archived: false, createdAt: '2027-01-01' });
  await registered['shipLog.toggleGoal']({ goal: data.goals[0] });
  const roots = trees['shipLog.goals'].getChildren();
  assert.deepEqual(roots.map((r) => r.label), ['Q1', 'Q2']);
  const q1 = trees['shipLog.goals'].getChildren(roots[0]);
  assert.equal(q1[0].label, '✓ Launch v2');
  await registered['shipLog.archiveGoal']({ goal: data.goals[1] });
  assert.deepEqual(trees['shipLog.goals'].getChildren().map((r) => r.label), ['Q1']);
});

test('Import Today\'s Git Commits pulls today\'s local commits once', async () => {
  repoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shiplog-'));
  const git = (...a) => execFileSync('git', a, { cwd: repoDir, env: { ...process.env, GIT_AUTHOR_NAME: 'Demo', GIT_AUTHOR_EMAIL: 'demo@example.com', GIT_COMMITTER_NAME: 'Demo', GIT_COMMITTER_EMAIL: 'demo@example.com' } });
  git('init', '-q');
  git('config', 'user.email', 'demo@example.com');
  fs.writeFileSync(path.join(repoDir, 'a.txt'), 'a');
  git('add', '.');
  git('commit', '-q', '-m', 'Add onboarding flow');
  fs.writeFileSync(path.join(repoDir, 'b.txt'), 'b');
  git('add', '.');
  git('commit', '-q', '-m', 'Polish settings page');
  // An old commit must not be imported.
  fs.writeFileSync(path.join(repoDir, 'c.txt'), 'c');
  git('add', '.');
  execFileSync('git', ['commit', '-q', '-m', 'Old work'], { cwd: repoDir, env: { ...process.env, GIT_AUTHOR_NAME: 'Demo', GIT_AUTHOR_EMAIL: 'demo@example.com', GIT_COMMITTER_NAME: 'Demo', GIT_COMMITTER_EMAIL: 'demo@example.com', GIT_AUTHOR_DATE: '2025-01-01T12:00:00', GIT_COMMITTER_DATE: '2025-01-01T12:00:00' } });

  await registered['shipLog.importGit']();
  let ships = state.get('shipLog.data.v1').ships;
  const gitShips = ships.filter((s) => s.source === 'git');
  assert.deepEqual(gitShips.map((s) => s.text).sort(), ['Add onboarding flow', 'Polish settings page']);
  assert.ok(gitShips.every((s) => s.workspace === 'demo-repo' && s.hash));
  await registered['shipLog.importGit']();
  ships = state.get('shipLog.data.v1').ships;
  assert.equal(ships.filter((s) => s.source === 'git').length, 2, 'second import must not duplicate');
  assert.match(statusItem.text, /^\$\(flame\) 1d · 4 /);
  fs.rmSync(repoDir, { recursive: true, force: true });
});

test('package.json uses %placeholders% that exist in every nls bundle', () => {
  const raw = fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8');
  const used = Array.from(raw.matchAll(/%([\w.]+)%/g), (m) => m[1]);
  assert.ok(used.length > 30);
  for (const f of ['package.nls.json', 'package.nls.de.json', 'package.nls.es.json', 'package.nls.fr.json']) {
    const b = JSON.parse(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
    for (const k of used) assert.ok(k in b, f + ' missing ' + k);
  }
});
