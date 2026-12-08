'use strict';

const vscode = require('vscode');
const cron = require('./cron');
const proLib = require('./pro');

const PRODUCT = 'cron-lens';
const GUMROAD = 'https://woodbetweenstudio.gumroad.com/l/cron-lens-pro';
const CFG = 'cronLens';
const FREE_RUNS = 5;
const PRO_RUNS = 25;

function cfg() { return vscode.workspace.getConfiguration(CFG); }
const pro = proLib.create(vscode, {
  product: PRODUCT,
  name: 'Cron Lens',
  cfg: CFG,
  cmd: 'cronLens',
  statePrefix: 'cronLens',
  gumroad: GUMROAD,
  price: 5,
  summary: 'a whole-file cron report (Markdown/CSV), 25 upcoming runs, extra time zones, and systemd OnCalendar conversion',
  statusText: 'Cron Lens Pro',
  features: [
    { label: 'Whole-file cron report (Markdown or CSV)', detail: 'Line, expression, plain-English meaning and next run for every cron expression in the file.' },
    { label: '25 upcoming runs (free shows 5)', detail: 'Copy the next 25 run times instead of 5.' },
    { label: 'Extra time zones side by side', detail: 'Show next runs in zones such as America/New_York, Europe/London or Asia/Tokyo.' },
    { label: 'systemd OnCalendar conversion', detail: 'Turn a cron expression into an OnCalendar= line or a ready [Timer] block.' },
  ],
});
const isPro = pro.isPro;
function proZones() { return isPro() ? (cfg().get('extraTimeZones') || []).filter(cron.isValidTimeZone) : []; }
function mainZone() {
  const z = cfg().get('timeZone') || 'UTC';
  return cron.isValidTimeZone(z) ? z : 'UTC';
}

function fmt(date, tz) {
  const zone = tz === 'local' ? undefined : tz;
  const s = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'short', timeZoneName: 'short',
  }).format(date);
  return s.replace(',', '');
}

function maybeOfferPro() { return pro.recordUse(); }
const requirePro = pro.requirePro;

function zonesToShow() {
  return [mainZone(), ...proZones().filter((z) => z !== mainZone())];
}

function hoverMarkdown(hit) {
  const md = new vscode.MarkdownString();
  md.appendMarkdown(`**Cron Lens** · \`${hit.text}\`\n\n`);
  md.appendMarkdown(`${cron.explain(hit.parsed)}\n\n`);
  const zones = zonesToShow();
  for (const z of zones) {
    const runs = cron.nextRuns(hit.parsed, 3, new Date(), z);
    md.appendMarkdown(`Next runs (${z}):\n\n`);
    if (!runs.length) md.appendMarkdown('_none in the next 9 years_\n\n');
    runs.forEach((r) => md.appendMarkdown(`- \`${fmt(r, z)}\`\n`));
    md.appendMarkdown('\n');
  }
  if (!isPro()) md.appendMarkdown('_More time zones, 25 runs and OnCalendar: Cron Lens Pro._');
  return md;
}

function hitAt(document, position) {
  const line = document.lineAt(position.line).text;
  if (line.length > 5000) return null;
  for (const h of cron.findExpressions(line)) {
    if (position.character >= h.index && position.character <= h.index + h.length) {
      return { ...h, range: new vscode.Range(position.line, h.index, position.line, h.index + h.length) };
    }
  }
  return null;
}

const hoverProvider = {
  provideHover(document, position) {
    if (!cfg().get('hover.enabled')) return undefined;
    const hit = hitAt(document, position);
    return hit ? new vscode.Hover(hoverMarkdown(hit), hit.range) : undefined;
  },
};

// ---------- inline explanations (free) ----------
const inlineType = vscode.window.createTextEditorDecorationType({
  after: { color: new vscode.ThemeColor('editorCodeLens.foreground'), margin: '0 0 0 1.2em', fontStyle: 'italic' },
  isWholeLine: false,
});

function refreshInline(editor) {
  if (!editor) return;
  if (!cfg().get('inline.enabled')) { editor.setDecorations(inlineType, []); return; }
  const doc = editor.document;
  if (doc.lineCount > 20000) return;
  const decos = [];
  for (let i = 0; i < doc.lineCount && decos.length < 500; i++) {
    const line = doc.lineAt(i).text;
    if (line.length > 2000) continue;
    const hits = cron.findExpressions(line);
    if (!hits.length) continue;
    const h = hits[0];
    const end = new vscode.Position(i, line.length);
    decos.push({ range: new vscode.Range(end, end), renderOptions: { after: { contentText: `⟶ ${cron.explain(h.parsed)}` } } });
  }
  editor.setDecorations(inlineType, decos);
}

// ---------- free commands ----------
function selectedOrCursorExpression(editor) {
  const sel = editor.selection;
  if (!sel.isEmpty) return editor.document.getText(sel).trim();
  const hit = hitAt(editor.document, sel.active);
  return hit ? hit.text : '';
}

function nextRunLines(expr, n, zone) {
  return cron.nextRuns(expr, n, new Date(), zone).map((d) => fmt(d, zone));
}

async function explainSelection() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) return;
  const expr = selectedOrCursorExpression(editor);
  if (!expr) { vscode.window.showWarningMessage('Cron Lens: put the cursor on a cron expression or select one, e.g. */15 9-17 * * 1-5.'); return; }
  await explainExpr(expr);
}

async function explainExpr(expr) {
  let p;
  try { p = cron.parse(expr); } catch (e) { vscode.window.showWarningMessage(`Cron Lens: ${e.message}`); return; }
  const zone = mainZone();
  const items = [
    { label: cron.explain(p), description: 'copy explanation', copy: cron.explain(p) },
    ...nextRunLines(p, FREE_RUNS, zone).map((l) => ({ label: l, description: `next run (${zone})`, copy: l })),
  ];
  const pick = await vscode.window.showQuickPick(items, { placeHolder: `${expr}: pick a line to copy` });
  if (pick) {
    await vscode.env.clipboard.writeText(pick.copy);
    vscode.window.setStatusBarMessage('Cron Lens: copied', 3000);
    maybeOfferPro();
  }
}

async function explainInput() {
  const editor = vscode.window.activeTextEditor;
  const initial = editor ? selectedOrCursorExpression(editor) : '';
  const value = await vscode.window.showInputBox({
    prompt: 'Cron expression (5 fields, or 6 with seconds) or a macro like @daily',
    value: initial,
    validateInput: (v) => { if (!v) return undefined; try { cron.parse(v); return undefined; } catch (e) { return e.message; } },
  });
  if (value) await explainExpr(value);
}

async function insertExplainComment() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) return;
  const expr = selectedOrCursorExpression(editor);
  if (!expr) { vscode.window.showWarningMessage('Cron Lens: put the cursor on a cron expression first.'); return; }
  let text;
  try { text = cron.explain(expr); } catch (e) { vscode.window.showWarningMessage(`Cron Lens: ${e.message}`); return; }
  const line = editor.selection.active.line;
  const indent = editor.document.lineAt(line).text.match(/^\s*/)[0];
  const hash = ['javascript', 'typescript', 'java', 'c', 'cpp', 'csharp', 'go', 'rust', 'php', 'kotlin', 'swift'].includes(editor.document.languageId) ? '// ' : '# ';
  await editor.edit((eb) => eb.insert(new vscode.Position(line, 0), `${indent}${hash}${text}\n`));
  maybeOfferPro();
}

async function copyNextRuns() {
  const editor = vscode.window.activeTextEditor;
  const expr = editor ? selectedOrCursorExpression(editor) : '';
  if (!expr) { vscode.window.showWarningMessage('Cron Lens: put the cursor on a cron expression first.'); return; }
  try {
    const n = isPro() ? PRO_RUNS : FREE_RUNS;
    const out = [];
    for (const z of zonesToShow()) out.push(`# ${z}`, ...nextRunLines(expr, n, z));
    await vscode.env.clipboard.writeText(out.join('\n'));
    vscode.window.setStatusBarMessage(`Cron Lens: copied next ${n} runs`, 3000);
    maybeOfferPro();
  } catch (e) { vscode.window.showWarningMessage(`Cron Lens: ${e.message}`); }
}

async function toggleInline() {
  const cur = cfg().get('inline.enabled') === true;
  await cfg().update('inline.enabled', !cur, vscode.ConfigurationTarget.Global);
  vscode.window.setStatusBarMessage(`Cron Lens: inline explanations ${cur ? 'off' : 'on'}`, 3000);
}

// ---------- Pro ----------
async function scanReport() {
  if (!(await requirePro())) return;
  const editor = vscode.window.activeTextEditor;
  if (!editor) return;
  const fmtPick = await vscode.window.showQuickPick(['Markdown', 'CSV'], { placeHolder: 'Cron report format' });
  if (!fmtPick) return;
  const rows = [];
  const doc = editor.document;
  const zone = mainZone();
  for (let i = 0; i < doc.lineCount; i++) {
    for (const h of cron.findExpressions(doc.lineAt(i).text)) {
      const nx = cron.nextRuns(h.parsed, 1, new Date(), zone)[0];
      rows.push({ line: i + 1, expr: h.text, text: cron.explain(h.parsed), next: nx ? fmt(nx, zone) : 'never' });
    }
  }
  if (!rows.length) { vscode.window.showInformationMessage('Cron Lens: no cron expressions found.'); return; }
  const name = doc.fileName.split(/[\\/]/).pop();
  const esc = (s) => `"${String(s).replace(/"/g, '""')}"`;
  const content = fmtPick === 'CSV'
    ? ['line,expression,meaning,next_run_' + zone, ...rows.map((r) => [r.line, esc(r.expr), esc(r.text), esc(r.next)].join(','))].join('\n') + '\n'
    : [`# Cron expressions in ${name}`, '', `| Line | Expression | Meaning | Next run (${zone}) |`, '| --- | --- | --- | --- |',
      ...rows.map((r) => `| ${r.line} | \`${r.expr}\` | ${r.text} | ${r.next} |`)].join('\n') + '\n';
  const out = await vscode.workspace.openTextDocument({ content, language: fmtPick === 'CSV' ? 'csv' : 'markdown' });
  await vscode.window.showTextDocument(out, { preview: false });
}

async function convertOnCalendar() {
  if (!(await requirePro())) return;
  const editor = vscode.window.activeTextEditor;
  if (!editor) return;
  const expr = selectedOrCursorExpression(editor);
  if (!expr) { vscode.window.showWarningMessage('Cron Lens: put the cursor on a cron expression first.'); return; }
  try {
    const cal = cron.toOnCalendar(expr);
    const pick = await vscode.window.showQuickPick([
      { label: `OnCalendar=${cal}`, description: 'copy systemd timer line' },
      { label: `[Timer]\nOnCalendar=${cal}\nPersistent=true`.replace(/\n/g, ' ⏎ '), description: 'copy [Timer] block', block: `[Timer]\nOnCalendar=${cal}\nPersistent=true\n` },
    ], { placeHolder: 'systemd OnCalendar equivalent' });
    if (pick) await vscode.env.clipboard.writeText(pick.block || pick.label);
  } catch (e) { vscode.window.showWarningMessage(`Cron Lens: ${e.message}`); }
}

function activate(context) {
  pro.register(context);
  const reg = (id, fn) => context.subscriptions.push(vscode.commands.registerCommand(id, fn));
  reg('cronLens.explainSelection', explainSelection);
  reg('cronLens.explainInput', explainInput);
  reg('cronLens.insertComment', insertExplainComment);
  reg('cronLens.copyNextRuns', copyNextRuns);
  reg('cronLens.toggleInline', toggleInline);
  reg('cronLens.scanReport', scanReport);
  reg('cronLens.toOnCalendar', convertOnCalendar);
  context.subscriptions.push(vscode.languages.registerHoverProvider({ scheme: '*' }, hoverProvider));

  let timer;
  const schedule = (editor) => { clearTimeout(timer); timer = setTimeout(() => refreshInline(editor || vscode.window.activeTextEditor), 300); };
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((e) => schedule(e)),
    vscode.workspace.onDidChangeTextDocument((e) => { const ed = vscode.window.activeTextEditor; if (ed && e.document === ed.document) schedule(ed); }),
    vscode.workspace.onDidChangeConfiguration((e) => { if (e.affectsConfiguration(CFG)) schedule(); }),
    { dispose: () => clearTimeout(timer) },
  );
  schedule();
}
function deactivate() {}
module.exports = { activate, deactivate };
