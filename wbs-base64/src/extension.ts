// Base64 Encode & Decode (Base64 Bench) by Wood Between Studio.
// Free: encode/decode selections in place, to a new file or to the clipboard; URL-safe Base64;
// decode to a hex dump when the result is binary; inspect a Base64 string.
// Pro extras: encode any file (images, fonts, PDFs) to Base64 or a data URI, decode Base64 to a file,
// batch-encode a folder. Everything runs locally: no network calls, no telemetry.

import * as vscode from 'vscode';
import * as path from 'path';
import {
  decodeBase64,
  encodeBytes,
  encodeText,
  inspect,
  mimeForName,
  sniffExtension,
  toDataUri,
  toHexDump,
} from './codec';
import { createPro } from './pro';

const CFG = 'base64Bench';
const NAME = 'Base64 Bench';

function t(m: string, ...args: (string | number | boolean)[]): string {
  return args.length ? vscode.l10n.t(m, ...args) : vscode.l10n.t(m);
}

const pro = createPro({
  product: 'base64-bench-pro',
  name: NAME,
  cfg: CFG,
  cmd: 'base64Bench',
  gumroad: 'https://woodbetweenstudio.gumroad.com/l/base64-bench-pro',
  price: 5,
  features: [
    { label: 'Encode any file to Base64 or a data URI', detail: 'Images, fonts, PDFs and other binary files, copied or saved as .b64 / .txt next to the file.' },
    { label: 'Decode Base64 to a file', detail: 'Turn a Base64 string or data URI (selection or file) back into a PNG, PDF, font or other binary file.' },
    { label: 'Batch-encode a folder', detail: 'Encode every file in a folder to Base64 or data URIs and write a manifest (JSON or CSS custom properties).' },
  ],
  summary: 'file and data-URI encoding, decoding Base64 back to a file, and batch folder encoding',
  statePrefix: 'base64Bench',
  statusText: 'Base64 Bench Pro',
});

function cfg() {
  return vscode.workspace.getConfiguration(CFG);
}

function encodeOpts(urlSafe: boolean) {
  return {
    urlSafe: urlSafe || cfg().get<boolean>('urlSafe', false),
    padding: cfg().get<boolean>('padding', true),
    wrap: cfg().get<number>('wrapColumns', 0),
  };
}

type Target = 'replace' | 'newFile' | 'clipboard';

/** Selections to act on; an empty selection means the whole document. */
function ranges(editor: vscode.TextEditor): vscode.Range[] {
  const sels = editor.selections;
  if (sels.every((s) => s.isEmpty)) {
    const doc = editor.document;
    return [new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length))];
  }
  return sels.filter((s) => !s.isEmpty).map((s) => new vscode.Range(s.start, s.end));
}

async function output(editor: vscode.TextEditor | undefined, rs: vscode.Range[], results: string[], target: Target): Promise<void> {
  if (target === 'clipboard') {
    await vscode.env.clipboard.writeText(results.join('\n'));
    vscode.window.setStatusBarMessage(t('$(check) Base64 Bench: copied to clipboard'), 3000);
    return;
  }
  if (target === 'newFile' || !editor) {
    const doc = await vscode.workspace.openTextDocument({ content: results.join('\n'), language: 'plaintext' });
    await vscode.window.showTextDocument(doc, { preview: false });
    return;
  }
  await editor.edit((b) => rs.forEach((r, i) => b.replace(r, results[i])));
}

async function encode(urlSafe: boolean, target: Target): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    const text = target === 'clipboard' ? await vscode.env.clipboard.readText() : await vscode.window.showInputBox({ title: t('Text to encode as Base64') });
    if (!text) return;
    await output(undefined, [], [encodeText(text, encodeOpts(urlSafe))], target === 'replace' ? 'newFile' : target);
    pro.recordUse();
    return;
  }
  const rs = ranges(editor);
  const results = rs.map((r) => encodeText(editor.document.getText(r), encodeOpts(urlSafe)));
  await output(editor, rs, results, target);
  pro.recordUse();
}

async function decode(target: Target): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  let inputs: string[];
  let rs: vscode.Range[] = [];
  if (!editor) {
    const text = target === 'clipboard' ? await vscode.env.clipboard.readText() : await vscode.window.showInputBox({ title: t('Base64 to decode') });
    if (!text) return;
    inputs = [text];
    target = target === 'replace' ? 'newFile' : target;
  } else {
    rs = ranges(editor);
    inputs = rs.map((r) => editor.document.getText(r));
  }
  const decoded = inputs.map((s) => decodeBase64(s));
  const bad = decoded.find((d) => !d.ok);
  if (bad) {
    vscode.window.showWarningMessage(t('Base64 Bench: {0}', bad.error || 'Not valid Base64.'));
    return;
  }
  const results: string[] = [];
  for (const d of decoded) {
    if (d.text !== undefined) {
      results.push(d.text);
    } else {
      // Binary result: never paste raw bytes into a text document; show a hex dump instead.
      results.push(toHexDump(d.bytes));
      vscode.window.showInformationMessage(t('Base64 Bench: the decoded data is binary ({0} bytes), so it is shown as a hex dump.', d.bytes.length));
    }
  }
  await output(editor, rs, results, target);
  pro.recordUse();
}

async function inspectSelection(): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  let text = editor ? editor.document.getText(ranges(editor)[0]) : await vscode.env.clipboard.readText();
  if (!text.trim()) text = (await vscode.window.showInputBox({ title: t('Base64 string to inspect') })) || '';
  if (!text.trim()) return;
  const i = inspect(text);
  const lines = [
    t('Valid Base64: {0}', i.valid ? t('yes') : t('no')),
    ...(i.error ? [i.error] : []),
    t('Input characters: {0}', i.inputChars),
    t('Decoded bytes: {0}', i.decodedBytes),
    t('Alphabet: {0}', i.alphabet),
    t('Padding: {0}', i.padded ? t('yes') : t('no')),
    t('Decoded content: {0}', i.utf8Text ? t('UTF-8 text') : t('binary, looks like .{0}', i.detectedType)),
  ];
  const doc = await vscode.workspace.openTextDocument({ content: lines.join('\n') + '\n', language: 'plaintext' });
  await vscode.window.showTextDocument(doc, { preview: true, viewColumn: vscode.ViewColumn.Beside });
}

// ---------------- Pro extras ----------------

async function pickFile(title: string): Promise<vscode.Uri | undefined> {
  const editor = vscode.window.activeTextEditor;
  const active = editor?.document.uri.scheme === 'file' ? editor.document.uri : undefined;
  const pick = await vscode.window.showOpenDialog({ title, canSelectMany: false, defaultUri: active ? vscode.Uri.file(path.dirname(active.fsPath)) : undefined });
  return pick?.[0];
}

async function deliver(content: string, suggested: vscode.Uri): Promise<void> {
  const copy = t('Copy to Clipboard');
  const save = t('Save to File…');
  const open = t('Open in New Editor');
  const pick = await vscode.window.showQuickPick([copy, open, save], { title: t('Base64 Bench Pro: {0} characters encoded', content.length) });
  if (pick === copy) {
    await vscode.env.clipboard.writeText(content);
    vscode.window.setStatusBarMessage(t('$(check) Base64 Bench: copied to clipboard'), 3000);
  } else if (pick === open) {
    const doc = await vscode.workspace.openTextDocument({ content, language: 'plaintext' });
    await vscode.window.showTextDocument(doc, { preview: false });
  } else if (pick === save) {
    const uri = await vscode.window.showSaveDialog({ defaultUri: suggested });
    if (uri) await vscode.workspace.fs.writeFile(uri, Buffer.from(content, 'utf8'));
  }
}

async function encodeFile(dataUri: boolean): Promise<void> {
  if (!(await pro.requirePro())) return;
  const uri = await pickFile(t('Choose a file to encode as Base64'));
  if (!uri) return;
  const bytes = await vscode.workspace.fs.readFile(uri);
  const name = path.basename(uri.fsPath);
  const content = dataUri ? toDataUri(bytes, mimeForName(name)) : encodeBytes(bytes, { wrap: cfg().get<number>('wrapColumns', 0) });
  await deliver(content, vscode.Uri.file(uri.fsPath + (dataUri ? '.datauri.txt' : '.b64')));
}

async function decodeToFile(): Promise<void> {
  if (!(await pro.requirePro())) return;
  const editor = vscode.window.activeTextEditor;
  let text = '';
  let base = editor?.document.uri.scheme === 'file' ? editor.document.uri.fsPath : path.join(process.cwd(), 'decoded');
  if (editor && !editor.selection.isEmpty) text = editor.document.getText(editor.selection);
  else if (editor && editor.document.getText().length < 50_000_000) text = editor.document.getText();
  if (!text.trim()) {
    const uri = await pickFile(t('Choose a Base64 text file to decode'));
    if (!uri) return;
    text = Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8');
    base = uri.fsPath;
  }
  const d = decodeBase64(text);
  if (!d.ok) {
    vscode.window.showWarningMessage(t('Base64 Bench: {0}', d.error || 'Not valid Base64.'));
    return;
  }
  const mime = /^\s*data:([^;,]+)/.exec(text)?.[1];
  const ext = mime ? mimeToExt(mime) : sniffExtension(d.bytes);
  const target = await vscode.window.showSaveDialog({ defaultUri: vscode.Uri.file(base.replace(/\.[^.\/]+$/, '') + '.decoded.' + ext) });
  if (!target) return;
  await vscode.workspace.fs.writeFile(target, d.bytes);
  vscode.window.showInformationMessage(t('Base64 Bench: wrote {0} bytes to {1}', d.bytes.length, path.basename(target.fsPath)));
}

function mimeToExt(mime: string): string {
  const map: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/x-icon': 'ico', 'application/pdf': 'pdf', 'font/woff': 'woff', 'font/woff2': 'woff2', 'font/ttf': 'ttf' };
  return map[mime.toLowerCase()] || 'bin';
}

async function batchFolder(): Promise<void> {
  if (!(await pro.requirePro())) return;
  const pick = await vscode.window.showOpenDialog({ title: t('Choose a folder to batch-encode'), canSelectFiles: false, canSelectFolders: true, canSelectMany: false });
  if (!pick?.[0]) return;
  const folder = pick[0];
  const format = await vscode.window.showQuickPick(
    [
      { label: 'JSON manifest', description: 'manifest.base64.json: file name → Base64', id: 'json' },
      { label: 'JSON manifest of data URIs', description: 'manifest.datauri.json: file name → data URI', id: 'datauri' },
      { label: 'CSS custom properties', description: 'manifest.base64.css: --file-name: url("data:…")', id: 'css' },
    ],
    { title: t('Base64 Bench Pro: batch output') },
  );
  if (!format) return;
  const entries = (await vscode.workspace.fs.readDirectory(folder)).filter(([, kind]) => kind === vscode.FileType.File).map(([n]) => n).filter((n) => !n.startsWith('manifest.')).sort();
  if (!entries.length) {
    vscode.window.showInformationMessage(t('Base64 Bench: that folder has no files.'));
    return;
  }
  const out: Record<string, string> = {};
  for (const n of entries) {
    const bytes = await vscode.workspace.fs.readFile(vscode.Uri.joinPath(folder, n));
    out[n] = format.id === 'json' ? encodeBytes(bytes) : toDataUri(bytes, mimeForName(n));
  }
  let content: string;
  let outName: string;
  if (format.id === 'css') {
    outName = 'manifest.base64.css';
    content = ':root {\n' + Object.entries(out).map(([n, v]) => `  --${n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}: url("${v}");`).join('\n') + '\n}\n';
  } else {
    outName = format.id === 'json' ? 'manifest.base64.json' : 'manifest.datauri.json';
    content = JSON.stringify(out, null, 2) + '\n';
  }
  const dest = vscode.Uri.joinPath(folder, outName);
  await vscode.workspace.fs.writeFile(dest, Buffer.from(content, 'utf8'));
  const doc = await vscode.workspace.openTextDocument(dest);
  await vscode.window.showTextDocument(doc, { preview: false });
  vscode.window.showInformationMessage(t('Base64 Bench: encoded {0} files into {1}', entries.length, outName));
}

export function activate(context: vscode.ExtensionContext): void {
  pro.register(context);
  const reg = (id: string, fn: (...a: any[]) => unknown) => context.subscriptions.push(vscode.commands.registerCommand(id, fn));
  reg('base64Bench.encode', () => encode(false, 'replace'));
  reg('base64Bench.decode', () => decode('replace'));
  reg('base64Bench.encodeUrlSafe', () => encode(true, 'replace'));
  reg('base64Bench.encodeToNewFile', () => encode(false, 'newFile'));
  reg('base64Bench.decodeToNewFile', () => decode('newFile'));
  reg('base64Bench.encodeCopy', () => encode(false, 'clipboard'));
  reg('base64Bench.decodeCopy', () => decode('clipboard'));
  reg('base64Bench.inspect', inspectSelection);
  reg('base64Bench.encodeFile', () => encodeFile(false));
  reg('base64Bench.fileToDataUri', () => encodeFile(true));
  reg('base64Bench.decodeToFile', decodeToFile);
  reg('base64Bench.batchFolder', batchFolder);
}

export function deactivate(): void {
  // nothing to clean up
}
