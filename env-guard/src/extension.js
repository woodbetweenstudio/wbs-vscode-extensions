const vscode = require('vscode');
const path = require('path');
const lib = require('./envParse');
const proLib = require('./pro');

const PRODUCT = 'env-guard';
const GUMROAD = 'https://woodbetweenstudio.gumroad.com/l/env-guard-pro';

const pro = proLib.create(vscode, {
  product: PRODUCT,
  name: 'Env Guard',
  cfg: 'envGuard',
  cmd: 'envGuard',
  statePrefix: 'envGuard',
  gumroad: GUMROAD,
  price: 7,
  summary: 'a multi-env matrix report and an HTML comparison report',
  statusText: 'Env Guard Pro',
  features: [
    { label: 'Multi-env matrix report', detail: 'Compare .env, .env.development, .env.production and other .env* files against .env.example in one report.' },
    { label: 'HTML comparison report', detail: 'Export the current comparison as an HTML page you can share.' },
  ],
});
const isPro = pro.isPro;
const requirePro = pro.requirePro;

function isEnvDocument(document) {
  const name = path.basename(document.fileName || '');
  return (
    document.languageId === 'dotenv' ||
    document.languageId === 'env' ||
    /^\.env(\..+)?$/.test(name) ||
    name.endsWith('.env') ||
    name === '.env.example' ||
    name === '.env.sample'
  );
}

async function readWorkspaceFile(relPath) {
  const folders = vscode.workspace.workspaceFolders || [];
  for (const folder of folders) {
    const uri = vscode.Uri.joinPath(folder.uri, relPath);
    try {
      const bytes = await vscode.workspace.fs.readFile(uri);
      return { uri, text: Buffer.from(bytes).toString('utf8'), folder };
    } catch (err) {
      // try next
    }
  }
  return null;
}

async function findExample() {
  const configured = vscode.workspace.getConfiguration('envGuard').get('exampleFile') || '.env.example';
  const found = await readWorkspaceFile(configured);
  if (found) {
    return found;
  }
  return (await readWorkspaceFile('.env.sample')) || (await readWorkspaceFile('.env.template'));
}

function formatComparison(cmp, envLabel, exampleLabel) {
  const lines = [
    `# Env Guard`,
    '',
    `Compared \`${envLabel}\` with \`${exampleLabel}\`.`,
    '',
    `## Missing in ${envLabel} (${cmp.missing.length})`,
    ...(cmp.missing.length ? cmp.missing.map((k) => `- \`${k}\``) : ['- None.']),
    '',
    `## Extra in ${envLabel} (${cmp.extra.length})`,
    ...(cmp.extra.length ? cmp.extra.map((k) => `- \`${k}\``) : ['- None.']),
    '',
    `## Empty values (${cmp.empty.length})`,
    ...(cmp.empty.length ? cmp.empty.map((k) => `- \`${k}\``) : ['- None.']),
    '',
    `## Duplicate keys (${cmp.duplicates.length})`,
    ...(cmp.duplicates.length ? cmp.duplicates.map((k) => `- \`${k}\``) : ['- None.']),
  ];
  const errors = [...(cmp.envErrors || []), ...(cmp.exampleErrors || [])];
  if (errors.length) {
    lines.push('', '## Parse issues', ...errors.map((e) => `- line ${e.line}: ${e.message}`));
  }
  return `${lines.join('\n')}\n`;
}

const maskType = vscode.window.createTextEditorDecorationType({
  opacity: '0.35',
  textDecoration: 'none;',
  after: {
    color: '#888888',
    margin: '0 0 0 4px',
  },
});

function applyMask(editor) {
  if (!editor || !isEnvDocument(editor.document)) {
    return;
  }
  const enabled = vscode.workspace.getConfiguration('envGuard').get('maskValues');
  if (!enabled) {
    editor.setDecorations(maskType, []);
    return;
  }
  const parsed = lib.parseEnv(editor.document.getText());
  const decorations = parsed.entries
    .filter((entry) => entry.value)
    .map((entry) => {
      const line = editor.document.lineAt(entry.line - 1);
      const idx = line.text.indexOf('=');
      if (idx === -1) {
        return null;
      }
      const start = new vscode.Position(entry.line - 1, idx + 1);
      const range = new vscode.Range(start, line.range.end);
      return {
        range,
        renderOptions: { after: { contentText: ` ${lib.maskValue(entry.value)}` } },
      };
    })
    .filter(Boolean);
  editor.setDecorations(maskType, decorations);
}

async function compareActive() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showErrorMessage('Open a .env file first.');
    return;
  }
  const example = await findExample();
  if (!example) {
    vscode.window.showErrorMessage('No .env.example, .env.sample, or .env.template found in the workspace.');
    return;
  }
  const cmp = lib.compareEnv(example.text, editor.document.getText());
  const content = formatComparison(cmp, path.basename(editor.document.fileName), path.basename(example.uri.fsPath));
  const problems = cmp.missing.length + cmp.duplicates.length + (cmp.envErrors || []).length;
  if (problems === 0) {
    vscode.window.showInformationMessage(`Env Guard: ${path.basename(editor.document.fileName)} has no missing or duplicate keys.`);
  } else {
    vscode.window.showWarningMessage(`Env Guard: ${cmp.missing.length} missing, ${cmp.duplicates.length} duplicate, ${(cmp.envErrors || []).length} parse issue(s).`);
  }
  const doc = await vscode.workspace.openTextDocument({ content, language: 'markdown' });
  await vscode.window.showTextDocument(doc, { preview: true, viewColumn: vscode.ViewColumn.Beside });
  pro.recordUse();
}

function activate(context) {
  pro.register(context);
  const checkGitignore = async () => {
    const gitignore = await readWorkspaceFile('.gitignore');
    const envFile = await readWorkspaceFile('.env');
    if (envFile && gitignore && !lib.gitignoreCoversEnv(gitignore.text)) {
      vscode.window.showWarningMessage('Env Guard: a .env file exists, but .gitignore does not appear to ignore it.');
    }
  };

  context.subscriptions.push(
    maskType,
    vscode.window.onDidChangeActiveTextEditor(applyMask),
    vscode.workspace.onDidChangeTextDocument((event) => {
      const editor = vscode.window.activeTextEditor;
      if (editor && event.document === editor.document) {
        applyMask(editor);
      }
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('envGuard.maskValues') && vscode.window.activeTextEditor) {
        applyMask(vscode.window.activeTextEditor);
      }
    }),
    vscode.commands.registerCommand('envGuard.compareExample', compareActive),
    vscode.commands.registerCommand('envGuard.validate', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        vscode.window.showErrorMessage('Open a .env file first.');
        return;
      }
      const parsed = lib.parseEnv(editor.document.getText());
      const dups = [...new Set(parsed.entries.filter((e) => e.duplicate).map((e) => e.key))];
      if (!parsed.errors.length && !dups.length) {
        vscode.window.showInformationMessage(`Env file is valid (${parsed.entries.length} keys).`);
        pro.recordUse();
        return;
      }
      const first = parsed.errors[0] || { line: 1, message: `Duplicate key '${dups[0]}'` };
      vscode.window.showErrorMessage(`Env Guard: ${first.message} (line ${first.line})`);
      const pos = new vscode.Position(Math.max(0, first.line - 1), 0);
      editor.selection = new vscode.Selection(pos, pos);
      editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenter);
    }),
    vscode.commands.registerCommand('envGuard.sortKeys', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        vscode.window.showErrorMessage('Open a .env file first.');
        return;
      }
      const next = lib.sortEnv(editor.document.getText());
      const full = new vscode.Range(editor.document.positionAt(0), editor.document.positionAt(editor.document.getText().length));
      await editor.edit((builder) => builder.replace(full, next));
      pro.recordUse();
    }),
    vscode.commands.registerCommand('envGuard.toggleMask', async () => {
      const cfg = vscode.workspace.getConfiguration('envGuard');
      await cfg.update('maskValues', !cfg.get('maskValues'), vscode.ConfigurationTarget.Global);
    }),
    vscode.commands.registerCommand('envGuard.checkGitignore', checkGitignore),
    vscode.commands.registerCommand('envGuard.matrixReport', async () => {
      if (!(await requirePro())) {
        return;
      }
      const example = await findExample();
      if (!example) {
        vscode.window.showErrorMessage('No .env.example found in the workspace.');
        return;
      }
      const folders = vscode.workspace.workspaceFolders || [];
      const envFiles = [];
      for (const folder of folders) {
        const found = await vscode.workspace.findFiles(new vscode.RelativePattern(folder, '.env*'), '**/{node_modules,.git}/**', 50);
        for (const uri of found) {
          const name = path.basename(uri.fsPath);
          if (name === '.env.example' || name === '.env.sample' || name === '.env.template') {
            continue;
          }
          const bytes = await vscode.workspace.fs.readFile(uri);
          envFiles.push({
            path: path.relative(folder.uri.fsPath, uri.fsPath).split(path.sep).join('/'),
            text: Buffer.from(bytes).toString('utf8'),
          });
        }
      }
      const reports = lib.compareMatrix(example.text, envFiles);
      const chunks = reports.map((cmp) => formatComparison(cmp, cmp.path, path.basename(example.uri.fsPath)));
      const content = chunks.join('\n---\n\n') || 'No .env files found.\n';
      const doc = await vscode.workspace.openTextDocument({ content, language: 'markdown' });
      await vscode.window.showTextDocument(doc, { preview: false });
    }),
    vscode.commands.registerCommand('envGuard.htmlReport', async () => {
      if (!(await requirePro())) {
        return;
      }
      const editor = vscode.window.activeTextEditor;
      const example = await findExample();
      if (!editor || !example) {
        vscode.window.showErrorMessage('Open a .env file and keep .env.example in the workspace.');
        return;
      }
      const cmp = lib.compareEnv(example.text, editor.document.getText());
      const md = formatComparison(cmp, path.basename(editor.document.fileName), path.basename(example.uri.fsPath));
      const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Env Guard</title>
<style>body{font-family:Georgia,serif;margin:2rem;background:#f4f1ea;color:#1f3d32}pre{white-space:pre-wrap}</style>
</head><body><pre>${md.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</pre></body></html>`;
      const doc = await vscode.workspace.openTextDocument({ content: html, language: 'html' });
      await vscode.window.showTextDocument(doc, { preview: false });
    }),
  );

  if (vscode.window.activeTextEditor) {
    applyMask(vscode.window.activeTextEditor);
  }
  if (vscode.workspace.getConfiguration('envGuard').get('warnMissingGitignore') !== false) {
    checkGitignore();
  }
}

function deactivate() {}

module.exports = { activate, deactivate };
