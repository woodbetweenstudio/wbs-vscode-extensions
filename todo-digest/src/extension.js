const vscode = require('vscode');
const path = require('path');
const lib = require('./todoScan');
const proLib = require('./pro');

const PRODUCT = 'todo-digest';
const GUMROAD = 'https://woodbetweenstudio.gumroad.com/l/todo-digest-pro';
const EXCLUDE =
  '**/{node_modules,.git,dist,build,out,vendor,.venv,venv,coverage,.next,.cache,*.min.js,*.map,*.lock,package-lock.json,pnpm-lock.yaml,yarn.lock}';

const pro = proLib.create(vscode, {
  product: PRODUCT,
  name: 'Todo Digest',
  cfg: 'todoDigest',
  cmd: 'todoDigest',
  statePrefix: 'todoDigest',
  gumroad: GUMROAD,
  price: 7,
  summary: 'a GitHub-style issue checklist export and an HTML report',
  statusText: 'Todo Digest Pro',
  features: [
    { label: 'GitHub-style issue checklist export', detail: 'Turn every TODO/FIXME into a Markdown task list, grouped by tag, ready to paste into an issue.' },
    { label: 'HTML report', detail: 'A shareable HTML table of every comment with tag, file, line and assignee.' },
  ],
});
const isPro = pro.isPro;
const requirePro = pro.requirePro;

function tagsFromConfig() {
  const extra = vscode.workspace.getConfiguration('todoDigest').get('tags') || [];
  return lib.normalizeTags([...(lib.DEFAULT_TAGS), ...extra]);
}

async function collectItems() {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders || !folders.length) {
    return [];
  }
  const include = vscode.workspace.getConfiguration('todoDigest').get('include') || '**/*.{js,jsx,ts,tsx,mjs,cjs,json,md,php,py,rb,go,rs,java,kt,cs,cpp,c,h,hpp,swift,css,scss,html,vue,svelte,yml,yaml,toml,sh,bash,zsh,env,txt}';
  const maxBytes = vscode.workspace.getConfiguration('todoDigest').get('maxFileBytes') || 1048576;
  const tags = tagsFromConfig();
  const items = [];
  for (const folder of folders) {
    const files = await vscode.workspace.findFiles(new vscode.RelativePattern(folder, include), EXCLUDE, 4000);
    for (const uri of files) {
      try {
        const stat = await vscode.workspace.fs.stat(uri);
        if (stat.size > maxBytes) {
          continue;
        }
        const bytes = await vscode.workspace.fs.readFile(uri);
        const text = Buffer.from(bytes).toString('utf8');
        if (text.includes('\u0000')) {
          continue;
        }
        const rel = path.relative(folder.uri.fsPath, uri.fsPath).split(path.sep).join('/');
        items.push(...lib.scanText(text, rel, tags));
      } catch (err) {
        // Skip unreadable files.
      }
    }
  }
  items.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  return items;
}

class TodoDigestProvider {
  constructor() {
    this._onDidChangeTreeData = new vscode.EventEmitter();
    this.onDidChangeTreeData = this._onDidChangeTreeData.event;
    this.items = [];
    this.groupBy = 'tag';
  }

  refresh(items) {
    this.items = items;
    this._onDidChangeTreeData.fire();
  }

  getTreeItem(element) {
    return element;
  }

  getChildren(element) {
    if (element && element.contextValue === 'group') {
      return element.children;
    }
    const groups = new Map();
    this.items.forEach((item) => {
      const key = this.groupBy === 'file' ? item.file : item.tag;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key).push(item);
    });
    return [...groups.keys()].sort().map((key) => {
      const children = groups.get(key).map((item) => {
        const tree = new vscode.TreeItem(
          `${item.file}:${item.line} ${item.text || item.tag}`,
          vscode.TreeItemCollapsibleState.None,
        );
        tree.tooltip = item.raw;
        tree.description = item.assignee ? `@${item.assignee}` : item.tag;
        tree.command = {
          command: 'todoDigest.openItem',
          title: 'Open',
          arguments: [item],
        };
        tree.contextValue = 'item';
        return tree;
      });
      const group = new vscode.TreeItem(`${key} (${children.length})`, vscode.TreeItemCollapsibleState.Expanded);
      group.contextValue = 'group';
      group.children = children;
      return group;
    });
  }
}

async function openItem(item) {
  const folders = vscode.workspace.workspaceFolders || [];
  for (const folder of folders) {
    const uri = vscode.Uri.joinPath(folder.uri, item.file);
    try {
      const doc = await vscode.workspace.openTextDocument(uri);
      const editor = await vscode.window.showTextDocument(doc, { preview: true });
      const pos = new vscode.Position(Math.max(0, item.line - 1), 0);
      editor.selection = new vscode.Selection(pos, pos);
      editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenter);
      return;
    } catch (err) {
      // try next folder
    }
  }
  vscode.window.showErrorMessage(`Could not open ${item.file}`);
}

async function exportItems(items, format, context) {
  let content;
  let language = 'markdown';
  if (format === 'csv') {
    content = lib.toCsv(items);
    language = 'csv';
  } else if (format === 'json') {
    content = lib.toJson(items);
    language = 'json';
  } else if (format === 'github') {
    if (!(await requirePro())) {
      return;
    }
    content = lib.toGitHubIssues(items);
  } else if (format === 'html') {
    if (!(await requirePro())) {
      return;
    }
    content = lib.toHtml(items);
    language = 'html';
  } else {
    content = lib.toMarkdown(items);
  }
  const doc = await vscode.workspace.openTextDocument({ content, language });
  await vscode.window.showTextDocument(doc, { preview: false });
  if (format === 'markdown' || format === 'csv' || format === 'json') {
    pro.recordUse();
  }
}

function activate(context) {
  pro.register(context);
  const provider = new TodoDigestProvider();
  const tree = vscode.window.createTreeView('todoDigest', {
    treeDataProvider: provider,
    showCollapseAll: true,
  });

  const refresh = async () => {
    const items = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Window, title: 'Scanning comments…' },
      () => collectItems(),
    );
    provider.refresh(items);
    return items;
  };

  context.subscriptions.push(
    tree,
    vscode.commands.registerCommand('todoDigest.refresh', refresh),
    vscode.commands.registerCommand('todoDigest.openItem', openItem),
    vscode.commands.registerCommand('todoDigest.exportMarkdown', async () => {
      const items = provider.items.length ? provider.items : await refresh();
      await exportItems(items, 'markdown', context);
    }),
    vscode.commands.registerCommand('todoDigest.exportCsv', async () => {
      const items = provider.items.length ? provider.items : await refresh();
      await exportItems(items, 'csv', context);
    }),
    vscode.commands.registerCommand('todoDigest.exportJson', async () => {
      const items = provider.items.length ? provider.items : await refresh();
      await exportItems(items, 'json', context);
    }),
    vscode.commands.registerCommand('todoDigest.exportGitHub', async () => {
      const items = provider.items.length ? provider.items : await refresh();
      await exportItems(items, 'github', context);
    }),
    vscode.commands.registerCommand('todoDigest.exportHtml', async () => {
      const items = provider.items.length ? provider.items : await refresh();
      await exportItems(items, 'html', context);
    }),
    vscode.commands.registerCommand('todoDigest.groupByTag', () => {
      provider.groupBy = 'tag';
      provider.refresh(provider.items);
    }),
    vscode.commands.registerCommand('todoDigest.groupByFile', () => {
      provider.groupBy = 'file';
      provider.refresh(provider.items);
    }),
  );

  refresh();
}

function deactivate() {}

module.exports = { activate, deactivate, collectItems };
