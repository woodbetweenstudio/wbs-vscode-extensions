import { test } from 'node:test';
import * as assert from 'node:assert/strict';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const Module: any = require('module');
import * as fs from 'fs';
import * as path from 'path';

/* eslint-disable @typescript-eslint/no-explicit-any */
const commands: Record<string, (...a: unknown[]) => unknown> = {};
const state: Record<string, unknown> = {};
const settings: Record<string, unknown> = { proLicense: '' };
const info: string[] = [];
const written: Record<string, string> = {};
const statusItems: any[] = [];
let panelHtml = '';
let panelHandler: ((m: unknown) => unknown) | undefined;
const posted: any[] = [];
let nextQuickPick: ((items: any[]) => any) | undefined;
let savePath = '/tmp/focus-cadence-test-export';

const fake: any = {
  StatusBarAlignment: { Left: 1, Right: 2 },
  ConfigurationTarget: { Global: 1 },
  ViewColumn: { Active: -1 },
  ThemeColor: class { constructor(public id: string) {} },
  MarkdownString: class { value = ''; appendMarkdown(s: string) { this.value += s; } },
  Uri: { parse: (s: string) => ({ fsPath: s, toString: () => s }), file: (s: string) => ({ fsPath: s }) },
  l10n: { t: (m: string, ...a: unknown[]) => m.replace(/\{(\d+)\}/g, (_x, i) => String(a[Number(i)])) },
  window: {
    createStatusBarItem: () => { const it: any = { show() { it.visible = true; }, hide() { it.visible = false; }, dispose() {} }; statusItems.push(it); return it; },
    showInformationMessage: async (m: string) => { info.push(m); return undefined; },
    showErrorMessage: async (m: string) => { info.push(m); return undefined; },
    showQuickPick: async (items: any[]) => (nextQuickPick ? nextQuickPick(items) : items[0]),
    showInputBox: async (o: any) => o.value ?? '',
    showSaveDialog: async (o: any) => ({ fsPath: savePath + path.extname(o.defaultUri.fsPath) }),
    showTextDocument: async () => ({}),
    createWebviewPanel: () => {
      const p: any = {
        webview: {
          cspSource: 'vscode-resource:',
          set html(v: string) { panelHtml = v; },
          get html() { return panelHtml; },
          onDidReceiveMessage: (h: (m: unknown) => unknown) => { panelHandler = h; return { dispose() {} }; },
          postMessage: async (m: unknown) => { posted.push(m); return true; },
        },
        reveal() {},
        onDidDispose: () => ({ dispose() {} }),
      };
      return p;
    },
  },
  workspace: {
    workspaceFolders: [{ name: 'api-service' }],
    getConfiguration: () => ({
      get: (k: string, d?: unknown) => (k in settings ? settings[k] : d),
      update: async (k: string, v: unknown) => { settings[k] = v; },
    }),
    onDidChangeConfiguration: () => ({ dispose() {} }),
    fs: { writeFile: async (u: any, b: Uint8Array) => { written[u.fsPath] = Buffer.from(b).toString('utf8'); } },
    openTextDocument: async (o: any) => ({ content: o.content }),
  },
  commands: {
    registerCommand: (id: string, fn: (...a: unknown[]) => unknown) => { commands[id] = fn; return { dispose() {} }; },
    executeCommand: async (id: string) => commands[id] && commands[id](),
  },
  env: { openExternal: async () => true, language: 'en' },
};

const orig = Module._load;
Module._load = function (req: string, ...a: unknown[]) {
  return req === 'vscode' ? fake : orig.call(this, req, ...a);
};

const root = path.resolve(__dirname, '..', '..');

test('extension activates, registers every contributed command, and drives the timer', async () => {
  const ext = require('../src/extension');
  const context: any = { subscriptions: [], globalState: { get: (k: string) => state[k], update: async (k: string, v: unknown) => { state[k] = v; } } };
  ext.activate(context);
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  for (const c of pkg.contributes.commands) assert.ok(commands[c.command], 'missing ' + c.command);
  assert.ok(statusItems[0].visible, 'timer status bar item is visible');
  assert.match(statusItems[0].text, /^\$\(watch\) 25:00/);

  // Start classic with no goal (first quick pick item after presets is chosen by nextQuickPick)
  let calls = 0;
  nextQuickPick = (items) => { calls++; return calls === 1 ? items.find((i) => i.id === 'classic') : items.find((i) => i.tag === 'none'); };
  await commands['focusCadence.start']();
  assert.match(statusItems[0].text, /^\$\(watch\) (25:00|24:59) · Focus/);
  assert.equal(statusItems[0].command, 'focusCadence.toggle');

  await commands['focusCadence.pause']();
  assert.match(statusItems[0].text, /^\$\(debug-pause\)/);
  await commands['focusCadence.toggle']();
  assert.match(statusItems[0].text, /^\$\(watch\)/);

  // Dashboard
  await commands['focusCadence.openDashboard']();
  assert.ok(panelHtml.includes('<svg class="ring"'));
  assert.ok(panelHandler);
  await panelHandler!({ type: 'ready' });
  const last = posted[posted.length - 1];
  assert.equal(last.type, 'state');
  assert.equal(last.timer.status, 'running');
  assert.equal(last.presets.length, 4, 'three built-ins plus free custom preset');
  assert.equal(last.project, 'api-service');
  await panelHandler!({ type: 'toggle' });
  assert.equal(posted[posted.length - 1].timer.status, 'paused');

  // Pro commands are gated without a key
  info.length = 0;
  await commands['focusCadence.weeklyReport']();
  assert.ok(info.some((m) => m.includes('Pro extra')), info.join('|'));

  await commands['focusCadence.stop']();
  assert.equal(statusItems[0].command, 'focusCadence.start');

  // Seed sessions and export
  const day = new Date();
  const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  state['focusCadence.sessions'] = [
    { id: '1', day: key, start: Date.now() - 1500000, end: Date.now(), phase: 'focus', preset: '25/5 Classic Pomodoro', goal: 'Ship, "now"', project: 'api-service', plannedMin: 25, actualMin: 25, completed: true },
  ];
  nextQuickPick = (items) => items[0];
  await commands['focusCadence.exportLog']();
  assert.ok(written['/tmp/focus-cadence-test-export.csv'].includes('"Ship, ""now"""'));
  nextQuickPick = (items) => items[1];
  await commands['focusCadence.exportLog']();
  assert.ok(written['/tmp/focus-cadence-test-export.md'].includes('# Focus Cadence — Focus Log'));

  // Pro unlocked: saved presets appear
  settings.proLicense = 'ABCD1234-ABCD1234-ABCD1234-ABCD1234';
  state['focusCadence.customPresets'] = [{ id: 'saved-1', label: '45/10 Writing', focusMin: 45, breakMin: 10 }];
  await panelHandler!({ type: 'ready' });
  assert.equal(posted[posted.length - 1].presets.length, 5);

  ext.deactivate();
  for (const s of context.subscriptions) s.dispose && s.dispose();
});
