'use strict';

const vscode = require('vscode');
const lib = require('./epoch');
const proLib = require('./pro');

const PRODUCT = 'epoch-lens';
const GUMROAD = 'https://woodbetweenstudio.gumroad.com/l/epoch-lens-pro';
const CFG = 'epochLens';

function cfg() {
  return vscode.workspace.getConfiguration(CFG);
}

const pro = proLib.create(vscode, {
  product: PRODUCT,
  name: 'Epoch Lens',
  cfg: CFG,
  cmd: 'epochLens',
  statePrefix: 'epochLens',
  gumroad: GUMROAD,
  price: 5,
  summary: 'whole-file batch conversion, a timestamp report (Markdown/CSV), extra time zones, and custom formats',
  statusText: 'Epoch Lens Pro',
  features: [
    { label: 'Convert every timestamp in a file or selection', detail: 'Batch epochs → dates, dates → epochs, or both, in one step.' },
    { label: 'Timestamp report (Markdown or CSV)', detail: 'Every timestamp in the file with UTC, local and relative time.' },
    { label: 'Extra time zones in hover and pickers', detail: 'Add IANA zones such as America/New_York or Asia/Tokyo.' },
    { label: 'Custom format presets', detail: 'Insert or convert with your own patterns, e.g. YYYY-MM-DD HH:mm:ss.SSS Z.' },
  ],
});
const isPro = pro.isPro;

function scanOpts() {
  const c = cfg();
  return {
    assumeLocal: c.get('assumeLocalForNaiveDates') === true,
    minYear: c.get('minYear'),
    maxYear: c.get('maxYear'),
  };
}

function convertOpts() {
  const c = cfg();
  return {
    dateFormat: c.get('dateFormat') || 'iso',
    epochUnit: c.get('epochUnit') || 's',
    assumeLocal: c.get('assumeLocalForNaiveDates') === true,
  };
}

function proTimeZones() {
  return isPro() ? (cfg().get('extraTimeZones') || []).filter(lib.isValidTimeZone) : [];
}

function proPresets() {
  return isPro() ? (cfg().get('formatPresets') || []).filter((p) => p && p.pattern) : [];
}

function maybeOfferPro() {
  return pro.recordUse();
}

const requirePro = pro.requirePro;

// Word range for a timestamp token under the cursor.
const TOKEN_RE = /\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:[.,]\d{1,9})?)?(?:Z|[+-]\d{2}:?\d{2})?|\d{4}-\d{2}-\d{2}|\d+(?:\.\d+)?/;

function tokenAt(document, position) {
  const range = document.getWordRangeAtPosition(position, TOKEN_RE);
  return range ? { range, text: document.getText(range) } : null;
}

function hoverMarkdown(ms, original) {
  const rows = lib.representations(ms, { timeZones: proTimeZones(), presets: proPresets() });
  const md = new vscode.MarkdownString();
  md.appendMarkdown(`**Epoch Lens** · \`${original}\`\n\n`);
  md.appendMarkdown('| | |\n| --- | --- |\n');
  for (const r of rows) {
    md.appendMarkdown(`| ${r.label} | \`${r.value}\` |\n`);
  }
  if (!isPro()) {
    md.appendMarkdown('\n_More time zones and custom formats: Epoch Lens Pro._');
  }
  return md;
}

const hoverProvider = {
  provideHover(document, position) {
    if (!cfg().get('hover.enabled')) return undefined;
    const tok = tokenAt(document, position);
    if (!tok) return undefined;
    const parsed = lib.parseAny(tok.text, { assumeLocal: scanOpts().assumeLocal });
    if (!parsed) return undefined;
    if (parsed.kind === 'epoch' && !lib.inYearRange(parsed.ms, scanOpts())) return undefined;
    return new vscode.Hover(hoverMarkdown(parsed.ms, tok.text), tok.range);
  },
};

// ---------- inline annotations (free) ----------

const inlineType = vscode.window.createTextEditorDecorationType({
  after: { color: new vscode.ThemeColor('editorCodeLens.foreground'), margin: '0 0 0 0.6em', fontStyle: 'italic' },
});

const MAX_INLINE = 2000;

function refreshInline(editor) {
  if (!editor) return;
  if (!cfg().get('inline.enabled')) {
    editor.setDecorations(inlineType, []);
    return;
  }
  const langs = cfg().get('inline.languages') || [];
  if (langs.length && !langs.includes('*') && !langs.includes(editor.document.languageId)) {
    editor.setDecorations(inlineType, []);
    return;
  }
  const text = editor.document.getText();
  if (text.length > 2000000) return;
  const hits = lib.scanText(text, scanOpts()).filter((h) => h.kind === 'epoch').slice(0, MAX_INLINE);
  const local = cfg().get('inline.style') === 'local';
  const decos = hits.map((h) => {
    const end = editor.document.positionAt(h.index + h.length);
    const label = local ? lib.toIsoZoned(h.ms, 'local') : lib.toIsoUtc(h.ms);
    return { range: new vscode.Range(end, end), renderOptions: { after: { contentText: `⟶ ${label}` } } };
  });
  editor.setDecorations(inlineType, decos);
}

// ---------- free commands ----------

async function convertSelection() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) return;
  const opts = convertOpts();
  const edits = [];
  for (const sel of editor.selections) {
    let range = sel;
    if (sel.isEmpty) {
      const tok = tokenAt(editor.document, sel.active);
      if (!tok) continue;
      range = tok.range;
    }
    const rep = lib.toggleConvert(editor.document.getText(range), opts);
    if (rep !== null) edits.push({ range, rep });
  }
  if (!edits.length) {
    vscode.window.showWarningMessage('Epoch Lens: select a Unix timestamp (s/ms/µs/ns) or a date such as 2024-05-01T12:00:00Z.');
    return;
  }
  await editor.edit((eb) => edits.forEach((e) => eb.replace(e.range, e.rep)));
  maybeOfferPro();
}

async function switchUnit() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) return;
  const edits = [];
  for (const sel of editor.selections) {
    const range = sel.isEmpty ? (tokenAt(editor.document, sel.active) || {}).range : sel;
    if (!range) continue;
    const rep = lib.switchUnit(editor.document.getText(range));
    if (rep !== null) edits.push({ range, rep });
  }
  if (!edits.length) {
    vscode.window.showWarningMessage('Epoch Lens: select a Unix timestamp to switch between seconds and milliseconds.');
    return;
  }
  await editor.edit((eb) => edits.forEach((e) => eb.replace(e.range, e.rep)));
  maybeOfferPro();
}

function nowChoices() {
  const ms = Date.now();
  const rows = lib.representations(ms, { timeZones: proTimeZones(), presets: proPresets(), now: ms })
    .filter((r) => r.label !== 'Relative');
  return rows.map((r) => ({ label: r.value, description: r.label }));
}

async function insertNow() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) return;
  const pick = await vscode.window.showQuickPick(nowChoices(), { placeHolder: 'Insert current timestamp as…' });
  if (!pick) return;
  await editor.edit((eb) => editor.selections.forEach((s) => eb.replace(s, pick.label)));
  maybeOfferPro();
}

async function copyNow() {
  const unit = cfg().get('epochUnit') || 's';
  const value = lib.toEpoch(Date.now(), unit);
  await vscode.env.clipboard.writeText(value);
  vscode.window.setStatusBarMessage(`Epoch Lens: copied ${value}`, 3000);
  maybeOfferPro();
}

async function convertInput() {
  const editor = vscode.window.activeTextEditor;
  let initial = '';
  if (editor && !editor.selection.isEmpty) initial = editor.document.getText(editor.selection).trim();
  const value = await vscode.window.showInputBox({
    prompt: 'Unix timestamp (s, ms, µs, ns) or a date (ISO 8601, RFC 2822, "YYYY-MM-DD HH:mm:ss")',
    value: initial,
    validateInput: (v) => (!v || lib.parseAny(v, { assumeLocal: scanOpts().assumeLocal }) ? undefined : 'Not a recognised timestamp or date.'),
  });
  if (!value) return;
  const parsed = lib.parseAny(value, { assumeLocal: scanOpts().assumeLocal });
  if (!parsed) return;
  const rows = lib.representations(parsed.ms, { timeZones: proTimeZones(), presets: proPresets() });
  const pick = await vscode.window.showQuickPick(
    rows.map((r) => ({ label: r.value, description: r.label })),
    { placeHolder: `${value} — pick a value to copy` },
  );
  if (pick) {
    await vscode.env.clipboard.writeText(pick.label);
    vscode.window.setStatusBarMessage(`Epoch Lens: copied ${pick.label}`, 3000);
    maybeOfferPro();
  }
}

async function toggleInline() {
  const current = cfg().get('inline.enabled') === true;
  await cfg().update('inline.enabled', !current, vscode.ConfigurationTarget.Global);
  vscode.window.setStatusBarMessage(`Epoch Lens: inline dates ${current ? 'off' : 'on'}`, 3000);
}

// ---------- Pro extras ----------

async function convertAllInFile() {
  if (!(await requirePro())) return;
  const editor = vscode.window.activeTextEditor;
  if (!editor) return;
  const which = await vscode.window.showQuickPick(
    [
      { label: 'Epochs → dates', only: 'epoch' },
      { label: 'Dates → epochs', only: 'date' },
      { label: 'Both directions (toggle each)', only: undefined },
    ],
    { placeHolder: 'Convert every timestamp in the selection (or whole file)' },
  );
  if (!which) return;
  const sel = editor.selection;
  const range = sel.isEmpty
    ? new vscode.Range(editor.document.positionAt(0), editor.document.positionAt(editor.document.getText().length))
    : sel;
  const res = lib.convertAll(editor.document.getText(range), { ...convertOpts(), ...scanOpts(), only: which.only });
  if (!res.count) {
    vscode.window.showInformationMessage('Epoch Lens: no timestamps found.');
    return;
  }
  await editor.edit((eb) => eb.replace(range, res.text));
  vscode.window.showInformationMessage(`Epoch Lens: converted ${res.count} timestamp(s).`);
}

async function exportReport() {
  if (!(await requirePro())) return;
  const editor = vscode.window.activeTextEditor;
  if (!editor) return;
  const fmt = await vscode.window.showQuickPick(['Markdown', 'CSV'], { placeHolder: 'Timestamp report format' });
  if (!fmt) return;
  const sel = editor.selection;
  const text = sel.isEmpty ? editor.document.getText() : editor.document.getText(sel);
  const hits = lib.scanText(text, scanOpts());
  if (!hits.length) {
    vscode.window.showInformationMessage('Epoch Lens: no timestamps found.');
    return;
  }
  const tz = (cfg().get('extraTimeZones') || []).find(lib.isValidTimeZone) || 'local';
  const rows = lib.reportRows(hits, { timeZone: tz });
  const name = editor.document.fileName.split(/[\\/]/).pop();
  const content = fmt === 'CSV' ? lib.reportCsv(rows) : lib.reportMarkdown(rows, `Timestamps in ${name}`);
  const doc = await vscode.workspace.openTextDocument({ content, language: fmt === 'CSV' ? 'csv' : 'markdown' });
  await vscode.window.showTextDocument(doc, { preview: false });
}

async function insertPreset() {
  if (!(await requirePro())) return;
  const editor = vscode.window.activeTextEditor;
  if (!editor) return;
  const presets = proPresets();
  if (!presets.length) {
    const pick = await vscode.window.showInformationMessage(
      'Add presets in the epochLens.formatPresets setting, e.g. { "name": "Log", "pattern": "YYYY-MM-DD HH:mm:ss.SSS Z", "timeZone": "UTC" }.',
      'Open Settings',
    );
    if (pick) await vscode.commands.executeCommand('workbench.action.openSettings', 'epochLens.formatPresets');
    return;
  }
  const items = presets.map((p) => ({ label: p.name || p.pattern, description: lib.formatPattern(Date.now(), p.pattern, p.timeZone || 'local'), preset: p }));
  const pick = await vscode.window.showQuickPick(items, { placeHolder: 'Insert now, or convert the selected timestamps, with a preset' });
  if (!pick) return;
  await editor.edit((eb) => {
    for (const s of editor.selections) {
      const parsed = s.isEmpty ? null : lib.parseAny(editor.document.getText(s), { assumeLocal: scanOpts().assumeLocal });
      const ms = parsed ? parsed.ms : Date.now();
      eb.replace(s, lib.formatPattern(ms, pick.preset.pattern, pick.preset.timeZone || 'local'));
    }
  });
}

function activate(context) {
  pro.register(context);
  const reg = (id, fn) => context.subscriptions.push(vscode.commands.registerCommand(id, fn));
  reg('epochLens.convertSelection', convertSelection);
  reg('epochLens.convertInput', convertInput);
  reg('epochLens.insertNow', insertNow);
  reg('epochLens.copyNow', copyNow);
  reg('epochLens.switchUnit', switchUnit);
  reg('epochLens.toggleInline', toggleInline);
  reg('epochLens.convertAll', convertAllInFile);
  reg('epochLens.exportReport', exportReport);
  reg('epochLens.insertPreset', insertPreset);

  context.subscriptions.push(vscode.languages.registerHoverProvider({ scheme: '*' }, hoverProvider));

  let timer;
  const schedule = (editor) => {
    clearTimeout(timer);
    timer = setTimeout(() => refreshInline(editor || vscode.window.activeTextEditor), 250);
  };
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((e) => schedule(e)),
    vscode.workspace.onDidChangeTextDocument((e) => {
      const ed = vscode.window.activeTextEditor;
      if (ed && e.document === ed.document) schedule(ed);
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration(CFG)) schedule();
    }),
    { dispose: () => clearTimeout(timer) },
  );
  schedule();
}

function deactivate() {}

module.exports = { activate, deactivate };
