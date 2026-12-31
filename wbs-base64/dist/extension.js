"use strict";
// Base64 Encode & Decode (Base64 Bench) by Wood Between Studio.
// Free: encode/decode selections in place, to a new file or to the clipboard; URL-safe Base64;
// decode to a hex dump when the result is binary; inspect a Base64 string.
// Pro extras: encode any file (images, fonts, PDFs) to Base64 or a data URI, decode Base64 to a file,
// batch-encode a folder. Everything runs locally: no network calls, no telemetry.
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
const path = __importStar(require("path"));
const codec_1 = require("./codec");
const pro_1 = require("./pro");
const CFG = 'base64Bench';
const NAME = 'Base64 Bench';
function t(m, ...args) {
    return args.length ? vscode.l10n.t(m, ...args) : vscode.l10n.t(m);
}
const pro = (0, pro_1.createPro)({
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
function encodeOpts(urlSafe) {
    return {
        urlSafe: urlSafe || cfg().get('urlSafe', false),
        padding: cfg().get('padding', true),
        wrap: cfg().get('wrapColumns', 0),
    };
}
/** Selections to act on; an empty selection means the whole document. */
function ranges(editor) {
    const sels = editor.selections;
    if (sels.every((s) => s.isEmpty)) {
        const doc = editor.document;
        return [new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length))];
    }
    return sels.filter((s) => !s.isEmpty).map((s) => new vscode.Range(s.start, s.end));
}
async function output(editor, rs, results, target) {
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
async function encode(urlSafe, target) {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        const text = target === 'clipboard' ? await vscode.env.clipboard.readText() : await vscode.window.showInputBox({ title: t('Text to encode as Base64') });
        if (!text)
            return;
        await output(undefined, [], [(0, codec_1.encodeText)(text, encodeOpts(urlSafe))], target === 'replace' ? 'newFile' : target);
        pro.recordUse();
        return;
    }
    const rs = ranges(editor);
    const results = rs.map((r) => (0, codec_1.encodeText)(editor.document.getText(r), encodeOpts(urlSafe)));
    await output(editor, rs, results, target);
    pro.recordUse();
}
async function decode(target) {
    const editor = vscode.window.activeTextEditor;
    let inputs;
    let rs = [];
    if (!editor) {
        const text = target === 'clipboard' ? await vscode.env.clipboard.readText() : await vscode.window.showInputBox({ title: t('Base64 to decode') });
        if (!text)
            return;
        inputs = [text];
        target = target === 'replace' ? 'newFile' : target;
    }
    else {
        rs = ranges(editor);
        inputs = rs.map((r) => editor.document.getText(r));
    }
    const decoded = inputs.map((s) => (0, codec_1.decodeBase64)(s));
    const bad = decoded.find((d) => !d.ok);
    if (bad) {
        vscode.window.showWarningMessage(t('Base64 Bench: {0}', bad.error || 'Not valid Base64.'));
        return;
    }
    const results = [];
    for (const d of decoded) {
        if (d.text !== undefined) {
            results.push(d.text);
        }
        else {
            // Binary result: never paste raw bytes into a text document; show a hex dump instead.
            results.push((0, codec_1.toHexDump)(d.bytes));
            vscode.window.showInformationMessage(t('Base64 Bench: the decoded data is binary ({0} bytes), so it is shown as a hex dump.', d.bytes.length));
        }
    }
    await output(editor, rs, results, target);
    pro.recordUse();
}
async function inspectSelection() {
    const editor = vscode.window.activeTextEditor;
    let text = editor ? editor.document.getText(ranges(editor)[0]) : await vscode.env.clipboard.readText();
    if (!text.trim())
        text = (await vscode.window.showInputBox({ title: t('Base64 string to inspect') })) || '';
    if (!text.trim())
        return;
    const i = (0, codec_1.inspect)(text);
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
async function pickFile(title) {
    const editor = vscode.window.activeTextEditor;
    const active = editor?.document.uri.scheme === 'file' ? editor.document.uri : undefined;
    const pick = await vscode.window.showOpenDialog({ title, canSelectMany: false, defaultUri: active ? vscode.Uri.file(path.dirname(active.fsPath)) : undefined });
    return pick?.[0];
}
async function deliver(content, suggested) {
    const copy = t('Copy to Clipboard');
    const save = t('Save to File…');
    const open = t('Open in New Editor');
    const pick = await vscode.window.showQuickPick([copy, open, save], { title: t('Base64 Bench Pro: {0} characters encoded', content.length) });
    if (pick === copy) {
        await vscode.env.clipboard.writeText(content);
        vscode.window.setStatusBarMessage(t('$(check) Base64 Bench: copied to clipboard'), 3000);
    }
    else if (pick === open) {
        const doc = await vscode.workspace.openTextDocument({ content, language: 'plaintext' });
        await vscode.window.showTextDocument(doc, { preview: false });
    }
    else if (pick === save) {
        const uri = await vscode.window.showSaveDialog({ defaultUri: suggested });
        if (uri)
            await vscode.workspace.fs.writeFile(uri, Buffer.from(content, 'utf8'));
    }
}
async function encodeFile(dataUri) {
    if (!(await pro.requirePro()))
        return;
    const uri = await pickFile(t('Choose a file to encode as Base64'));
    if (!uri)
        return;
    const bytes = await vscode.workspace.fs.readFile(uri);
    const name = path.basename(uri.fsPath);
    const content = dataUri ? (0, codec_1.toDataUri)(bytes, (0, codec_1.mimeForName)(name)) : (0, codec_1.encodeBytes)(bytes, { wrap: cfg().get('wrapColumns', 0) });
    await deliver(content, vscode.Uri.file(uri.fsPath + (dataUri ? '.datauri.txt' : '.b64')));
}
async function decodeToFile() {
    if (!(await pro.requirePro()))
        return;
    const editor = vscode.window.activeTextEditor;
    let text = '';
    let base = editor?.document.uri.scheme === 'file' ? editor.document.uri.fsPath : path.join(process.cwd(), 'decoded');
    if (editor && !editor.selection.isEmpty)
        text = editor.document.getText(editor.selection);
    else if (editor && editor.document.getText().length < 50_000_000)
        text = editor.document.getText();
    if (!text.trim()) {
        const uri = await pickFile(t('Choose a Base64 text file to decode'));
        if (!uri)
            return;
        text = Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8');
        base = uri.fsPath;
    }
    const d = (0, codec_1.decodeBase64)(text);
    if (!d.ok) {
        vscode.window.showWarningMessage(t('Base64 Bench: {0}', d.error || 'Not valid Base64.'));
        return;
    }
    const mime = /^\s*data:([^;,]+)/.exec(text)?.[1];
    const ext = mime ? mimeToExt(mime) : (0, codec_1.sniffExtension)(d.bytes);
    const target = await vscode.window.showSaveDialog({ defaultUri: vscode.Uri.file(base.replace(/\.[^.\/]+$/, '') + '.decoded.' + ext) });
    if (!target)
        return;
    await vscode.workspace.fs.writeFile(target, d.bytes);
    vscode.window.showInformationMessage(t('Base64 Bench: wrote {0} bytes to {1}', d.bytes.length, path.basename(target.fsPath)));
}
function mimeToExt(mime) {
    const map = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/x-icon': 'ico', 'application/pdf': 'pdf', 'font/woff': 'woff', 'font/woff2': 'woff2', 'font/ttf': 'ttf' };
    return map[mime.toLowerCase()] || 'bin';
}
async function batchFolder() {
    if (!(await pro.requirePro()))
        return;
    const pick = await vscode.window.showOpenDialog({ title: t('Choose a folder to batch-encode'), canSelectFiles: false, canSelectFolders: true, canSelectMany: false });
    if (!pick?.[0])
        return;
    const folder = pick[0];
    const format = await vscode.window.showQuickPick([
        { label: 'JSON manifest', description: 'manifest.base64.json: file name → Base64', id: 'json' },
        { label: 'JSON manifest of data URIs', description: 'manifest.datauri.json: file name → data URI', id: 'datauri' },
        { label: 'CSS custom properties', description: 'manifest.base64.css: --file-name: url("data:…")', id: 'css' },
    ], { title: t('Base64 Bench Pro: batch output') });
    if (!format)
        return;
    const entries = (await vscode.workspace.fs.readDirectory(folder)).filter(([, kind]) => kind === vscode.FileType.File).map(([n]) => n).filter((n) => !n.startsWith('manifest.')).sort();
    if (!entries.length) {
        vscode.window.showInformationMessage(t('Base64 Bench: that folder has no files.'));
        return;
    }
    const out = {};
    for (const n of entries) {
        const bytes = await vscode.workspace.fs.readFile(vscode.Uri.joinPath(folder, n));
        out[n] = format.id === 'json' ? (0, codec_1.encodeBytes)(bytes) : (0, codec_1.toDataUri)(bytes, (0, codec_1.mimeForName)(n));
    }
    let content;
    let outName;
    if (format.id === 'css') {
        outName = 'manifest.base64.css';
        content = ':root {\n' + Object.entries(out).map(([n, v]) => `  --${n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}: url("${v}");`).join('\n') + '\n}\n';
    }
    else {
        outName = format.id === 'json' ? 'manifest.base64.json' : 'manifest.datauri.json';
        content = JSON.stringify(out, null, 2) + '\n';
    }
    const dest = vscode.Uri.joinPath(folder, outName);
    await vscode.workspace.fs.writeFile(dest, Buffer.from(content, 'utf8'));
    const doc = await vscode.workspace.openTextDocument(dest);
    await vscode.window.showTextDocument(doc, { preview: false });
    vscode.window.showInformationMessage(t('Base64 Bench: encoded {0} files into {1}', entries.length, outName));
}
function activate(context) {
    pro.register(context);
    const reg = (id, fn) => context.subscriptions.push(vscode.commands.registerCommand(id, fn));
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
function deactivate() {
    // nothing to clean up
}
