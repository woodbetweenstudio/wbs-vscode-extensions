'use strict';

const DEFAULT_TAGS = ['TODO', 'FIXME', 'HACK', 'NOTE', 'XXX', 'BUG'];

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeTags(tags) {
  const source = Array.isArray(tags) && tags.length ? tags : DEFAULT_TAGS;
  const seen = new Set();
  const out = [];
  source.forEach((tag) => {
    const clean = String(tag || '').trim();
    if (!clean) {
      return;
    }
    const key = clean.toUpperCase();
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    out.push(clean);
  });
  return out.length ? out : DEFAULT_TAGS.slice();
}

function scanText(text, filePath, tags = DEFAULT_TAGS) {
  const list = normalizeTags(tags);
  const alt = list
    .slice()
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .join('|');
  const pattern = new RegExp(`\\b(${alt})\\b(?:\\(([^)]{0,80})\\))?\\s*:?\\s*(.*)$`);
  const items = [];
  String(text)
    .split(/\r?\n/)
    .forEach((line, index) => {
      const match = line.match(pattern);
      if (!match) {
        return;
      }
      items.push({
        file: filePath,
        line: index + 1,
        tag: match[1].toUpperCase(),
        assignee: (match[2] || '').trim().replace(/^@/, '') || null,
        text: (match[3] || '').trim(),
        raw: line.trim(),
      });
    });
  return items;
}

function scanFiles(files, tags = DEFAULT_TAGS) {
  const items = [];
  (files || []).forEach((file) => {
    items.push(...scanText(file.text, file.path, tags));
  });
  return items;
}

function groupBy(items, key) {
  const groups = new Map();
  items.forEach((item) => {
    const value = item[key] || 'Ungrouped';
    if (!groups.has(value)) {
      groups.set(value, []);
    }
    groups.get(value).push(item);
  });
  return groups;
}

function toMarkdown(items) {
  if (!items.length) {
    return '# Todo Digest\n\nNo matching tags found.\n';
  }
  const groups = groupBy(items, 'tag');
  const parts = ['# Todo Digest', ''];
  [...groups.keys()]
    .sort()
    .forEach((tag) => {
      parts.push(`## ${tag}`, '');
      groups.get(tag).forEach((item) => {
        const who = item.assignee ? ` (@${item.assignee})` : '';
        const detail = item.text ? ` ${item.text}` : '';
        parts.push(`- [ ] \`${item.file}:${item.line}\`${who}:${detail}`.replace(/:$/, ''));
      });
      parts.push('');
    });
  return `${parts.join('\n').trim()}\n`;
}

function toCsv(items) {
  const escape = (value) => {
    const text = value == null ? '' : String(value);
    if (/[",\r\n]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  };
  const lines = ['file,line,tag,assignee,text'];
  items.forEach((item) => {
    lines.push(
      [item.file, item.line, item.tag, item.assignee || '', item.text]
        .map(escape)
        .join(','),
    );
  });
  return `${lines.join('\n')}\n`;
}

function toJson(items) {
  return `${JSON.stringify(items, null, 2)}\n`;
}

function toGitHubIssues(items) {
  if (!items.length) {
    return '# Issues from Todo Digest\n\nNo matching tags found.\n';
  }
  const groups = groupBy(items, 'tag');
  const parts = ['# Issues from Todo Digest', ''];
  [...groups.keys()]
    .sort()
    .forEach((tag) => {
      parts.push(`## ${tag}`, '');
      groups.get(tag).forEach((item) => {
        const who = item.assignee ? ` — @${item.assignee}` : '';
        const detail = item.text || item.raw;
        parts.push(`- [ ] ${detail} (${item.file}:${item.line})${who}`);
      });
      parts.push('');
    });
  return `${parts.join('\n').trim()}\n`;
}

function toHtml(items) {
  const escape = (value) =>
    String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const rows = items
    .map(
      (item) =>
        `<tr><td>${escape(item.tag)}</td><td>${escape(item.file)}</td><td>${item.line}</td><td>${escape(item.assignee || '')}</td><td>${escape(item.text)}</td></tr>`,
    )
    .join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Todo Digest</title>
  <style>
    body { font-family: Georgia, serif; margin: 2rem; color: #1f3d32; background: #f4f1ea; }
    h1 { font-weight: 600; }
    table { border-collapse: collapse; width: 100%; background: #fff; }
    th, td { border: 1px solid #d5cbb8; padding: 0.5rem 0.7rem; text-align: left; }
    th { background: #1f3d32; color: #f4f1ea; }
  </style>
</head>
<body>
  <h1>Todo Digest</h1>
  <p>${items.length} item${items.length === 1 ? '' : 's'}.</p>
  <table>
    <thead><tr><th>Tag</th><th>File</th><th>Line</th><th>Assignee</th><th>Text</th></tr></thead>
    <tbody>
${rows}
    </tbody>
  </table>
</body>
</html>
`;
}

module.exports = {
  DEFAULT_TAGS,
  normalizeTags,
  scanText,
  scanFiles,
  toMarkdown,
  toCsv,
  toJson,
  toGitHubIssues,
  toHtml,
};
