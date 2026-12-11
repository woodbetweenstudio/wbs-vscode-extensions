const vscode = require('vscode');
const lib = require('./jsonCsv');
const proLib = require('./pro');

const PRODUCT = 'json-csv-bench';
const GUMROAD = 'https://woodbetweenstudio.gumroad.com/l/json-csv-bench-pro';

function isJsonc(document) {
  const id = document.languageId;
  const name = document.fileName || '';
  return id === 'jsonc' || name.endsWith('.jsonc') || name.endsWith('tsconfig.json') || name.endsWith('jsconfig.json');
}

function isJsonl(document) {
  const name = (document.fileName || '').toLowerCase();
  return document.languageId === 'jsonl' || name.endsWith('.jsonl') || name.endsWith('.ndjson');
}

function isCsv(document) {
  const name = (document.fileName || '').toLowerCase();
  return document.languageId === 'csv' || name.endsWith('.csv') || name.endsWith('.tsv');
}

function optionsFor(document) {
  return { jsonc: isJsonc(document), jsonl: isJsonl(document) };
}

const pro = proLib.create(vscode, {
  product: PRODUCT,
  name: 'JSON & CSV Bench',
  cfg: 'jsonCsvBench',
  cmd: 'jsonCsvBench',
  statePrefix: 'jsonCsvBench',
  gumroad: GUMROAD,
  price: 5,
  summary: 'JSON Schema validation, a JSON diff of two editors, and JSON → TypeScript interfaces',
  statusText: 'JSON & CSV Bench Pro',
  features: [
    { label: 'Validate JSON against a JSON Schema', detail: 'Pick a schema file and see the first issues with their JSON paths.' },
    { label: 'JSON diff of two editors', detail: 'Open two JSON editors side by side and list every difference by path.' },
    { label: 'JSON → TypeScript interfaces', detail: 'Generate interface definitions from the selected JSON.' },
  ],
});
const isPro = pro.isPro;
const requirePro = pro.requirePro;
const maybeOfferPro = () => pro.recordUse();

function showCsvPreview(csvText, title, subtitle) {
  const panel = vscode.window.createWebviewPanel(
    'jsonCsvBench.csvPreview',
    title || 'CSV Table Preview',
    vscode.ViewColumn.Beside,
    { enableScripts: false, retainContextWhenHidden: true },
  );
  panel.webview.html = lib.buildCsvPreviewHtml(csvText, {
    title: title || 'CSV table preview',
    subtitle: subtitle || '',
  });
  return panel;
}

function csvTextForPreview(editor) {
  const text = targetText(editor);
  if (isCsv(editor.document)) {
    return { csv: text, subtitle: 'CSV table preview' };
  }
  const opts = optionsFor(editor.document);
  const looksJson =
    editor.document.languageId === 'json' ||
    isJsonc(editor.document) ||
    isJsonl(editor.document) ||
    /\.jsonl?c?$/i.test(editor.document.fileName || '');
  if (looksJson) {
    return { csv: lib.jsonToCsv(text, opts), subtitle: 'Converted from JSON' };
  }
  try {
    return { csv: lib.jsonToCsv(text, opts), subtitle: 'Converted from JSON' };
  } catch (err) {
    return { csv: text, subtitle: 'CSV table preview' };
  }
}

function targetRange(editor) {
  if (!editor.selection.isEmpty) {
    return editor.selection;
  }
  const doc = editor.document;
  return new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length));
}

function targetText(editor) {
  return editor.document.getText(targetRange(editor));
}

async function replaceTarget(editor, next) {
  const range = targetRange(editor);
  const ok = await editor.edit((builder) => builder.replace(range, next));
  return ok;
}

function indentSize() {
  return vscode.workspace.getConfiguration('jsonCsvBench').get('indent') || 2;
}

function showJsonErrors(editor, result, title) {
  if (result.ok) {
    const extra = typeof result.count === 'number' ? ` (${result.count} records)` : '';
    vscode.window.showInformationMessage(`${title}: valid${extra}.`);
    return;
  }
  const first = result.errors[0];
  const message = `${title}: ${first.message} (line ${first.line}, column ${first.column})`;
  vscode.window.showErrorMessage(message);
  if (editor && first.line) {
    const pos = new vscode.Position(Math.max(0, first.line - 1), Math.max(0, (first.column || 1) - 1));
    editor.selection = new vscode.Selection(pos, pos);
    editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenter);
  }
}

async function withEditor(callback) {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showErrorMessage('Open a file first.');
    return;
  }
  try {
    await callback(editor);
  } catch (err) {
    vscode.window.showErrorMessage(err.message || String(err));
  }
}

function activate(context) {
  pro.register(context);
  // Alias so "JSON & CSV Bench: Get Pro / Enter License" opens the same Free vs Pro
  // picker, which offers both the Pro page and "Enter license key".
  context.subscriptions.push(
    vscode.commands.registerCommand('jsonCsvBench.getProEnterLicense', () => pro.showPro()),
  );
  const commands = [
    vscode.commands.registerCommand('jsonCsvBench.formatJson', () =>
      withEditor(async (editor) => {
        const text = targetText(editor);
        const opts = { ...optionsFor(editor.document), repair: false };
        await replaceTarget(editor, lib.formatJson(text, indentSize(), opts));
        maybeOfferPro();
      }),
    ),
    vscode.commands.registerCommand('jsonCsvBench.minifyJson', () =>
      withEditor(async (editor) => {
        await replaceTarget(editor, lib.minifyJson(targetText(editor), optionsFor(editor.document)));
        maybeOfferPro();
      }),
    ),
    vscode.commands.registerCommand('jsonCsvBench.validateJson', () =>
      withEditor(async (editor) => {
        const result = lib.validateJson(targetText(editor), optionsFor(editor.document));
        showJsonErrors(editor, result, 'JSON');
        maybeOfferPro();
      }),
    ),
    vscode.commands.registerCommand('jsonCsvBench.repairCommas', () =>
      withEditor(async (editor) => {
        const text = targetText(editor);
        const opts = { ...optionsFor(editor.document), repair: true };
        await replaceTarget(editor, lib.formatJson(text, indentSize(), opts));
        maybeOfferPro();
      }),
    ),
    vscode.commands.registerCommand('jsonCsvBench.sortKeys', () =>
      withEditor(async (editor) => {
        await replaceTarget(
          editor,
          lib.sortJsonKeys(targetText(editor), indentSize(), optionsFor(editor.document)),
        );
        maybeOfferPro();
      }),
    ),
    vscode.commands.registerCommand('jsonCsvBench.jsonToCsv', () =>
      withEditor(async (editor) => {
        const csv = lib.jsonToCsv(targetText(editor), optionsFor(editor.document));
        const doc = await vscode.workspace.openTextDocument({ content: csv, language: 'csv' });
        await vscode.window.showTextDocument(doc, { preview: false });
        maybeOfferPro();
      }),
    ),
    vscode.commands.registerCommand('jsonCsvBench.csvToJson', () =>
      withEditor(async (editor) => {
        const json = lib.csvToJson(targetText(editor), indentSize());
        const doc = await vscode.workspace.openTextDocument({ content: json, language: 'json' });
        await vscode.window.showTextDocument(doc, { preview: false });
        maybeOfferPro();
      }),
    ),
    vscode.commands.registerCommand('jsonCsvBench.previewCsv', () =>
      withEditor(async (editor) => {
        const prepared = csvTextForPreview(editor);
        const result = lib.validateCsv(prepared.csv);
        if (!result.ok && result.rows === 0) {
          const first = result.errors[0];
          vscode.window.showErrorMessage(`CSV preview: ${first.message} (line ${first.line})`);
          return;
        }
        showCsvPreview(prepared.csv, 'CSV Table Preview', prepared.subtitle);
        maybeOfferPro();
      }),
    ),
    vscode.commands.registerCommand('jsonCsvBench.validateCsv', () =>
      withEditor(async (editor) => {
        const result = lib.validateCsv(targetText(editor));
        if (result.ok) {
          vscode.window.showInformationMessage(`CSV is valid (${result.rows} rows, ${result.columns} columns).`);
          maybeOfferPro();
          return;
        }
        const first = result.errors[0];
        vscode.window.showErrorMessage(`CSV: ${first.message} (line ${first.line})`);
        const pos = new vscode.Position(Math.max(0, first.line - 1), 0);
        editor.selection = new vscode.Selection(pos, pos);
        editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenter);
      }),
    ),
    vscode.commands.registerCommand('jsonCsvBench.formatCsv', () =>
      withEditor(async (editor) => {
        await replaceTarget(editor, lib.formatCsv(targetText(editor)));
        maybeOfferPro();
      }),
    ),
    vscode.commands.registerCommand('jsonCsvBench.validateSchema', () =>
      withEditor(async (editor) => {
        if (!(await requirePro())) {
          return;
        }
        const schemaUri = await vscode.window.showOpenDialog({
          canSelectMany: false,
          filters: { JSON: ['json', 'jsonc'] },
          title: 'Choose a JSON Schema file',
        });
        if (!schemaUri || !schemaUri[0]) {
          return;
        }
        const schemaText = (await vscode.workspace.fs.readFile(schemaUri[0])).toString();
        const schemaResult = lib.validateJson(schemaText, { jsonc: true });
        if (!schemaResult.ok) {
          vscode.window.showErrorMessage(`Schema is not valid JSON: ${schemaResult.errors[0].message}`);
          return;
        }
        const data = lib.validateJson(targetText(editor), optionsFor(editor.document));
        if (!data.ok) {
          showJsonErrors(editor, data, 'JSON');
          return;
        }
        const errors = lib.validateSchema(data.value, schemaResult.value);
        if (!errors.length) {
          vscode.window.showInformationMessage('JSON matches the schema.');
          return;
        }
        vscode.window.showErrorMessage(`${errors.length} schema issue(s). First: ${errors[0].path}: ${errors[0].message}`);
      }),
    ),
    vscode.commands.registerCommand('jsonCsvBench.diffJson', async () => {
      if (!(await requirePro())) {
        return;
      }
      const editors = vscode.window.visibleTextEditors.filter((ed) => ed.document && !ed.document.isUntitled || true);
      const visible = vscode.window.visibleTextEditors;
      if (visible.length < 2) {
        vscode.window.showErrorMessage('Open two JSON editors side by side, then run JSON Diff.');
        return;
      }
      const left = lib.validateJson(visible[0].document.getText(), optionsFor(visible[0].document));
      const right = lib.validateJson(visible[1].document.getText(), optionsFor(visible[1].document));
      if (!left.ok || !right.ok) {
        vscode.window.showErrorMessage('Both visible editors need to contain valid JSON.');
        return;
      }
      const diffs = lib.jsonDiff(left.value, right.value);
      const content = diffs.length
        ? diffs.map((d) => `${d.path}\n  left:  ${JSON.stringify(d.left)}\n  right: ${JSON.stringify(d.right)}`).join('\n\n')
        : 'No differences.';
      const doc = await vscode.workspace.openTextDocument({ content: `${content}\n`, language: 'plaintext' });
      await vscode.window.showTextDocument(doc, { preview: false });
    }),
    vscode.commands.registerCommand('jsonCsvBench.toTypeScript', () =>
      withEditor(async (editor) => {
        if (!(await requirePro())) {
          return;
        }
        const name = await vscode.window.showInputBox({ prompt: 'Interface name', value: 'Root' });
        if (!name) {
          return;
        }
        const ts = lib.jsonToTypeScript(targetText(editor), name, optionsFor(editor.document));
        const doc = await vscode.workspace.openTextDocument({ content: ts, language: 'typescript' });
        await vscode.window.showTextDocument(doc, { preview: false });
      }),
    ),
  ];
  context.subscriptions.push(...commands);
}

function deactivate() {}

module.exports = { activate, deactivate };
