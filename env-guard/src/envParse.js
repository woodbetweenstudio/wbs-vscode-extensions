'use strict';

function parseEnv(text) {
  const entries = [];
  const errors = [];
  const seen = new Map();
  String(text)
    .split(/\r?\n/)
    .forEach((raw, index) => {
      const lineNo = index + 1;
      let line = raw.trim();
      if (!line || line.startsWith('#')) {
        return;
      }
      if (line.startsWith('export ')) {
        line = line.slice(7).trim();
      }
      const eq = line.indexOf('=');
      if (eq === -1) {
        errors.push({ line: lineNo, message: 'Line is not a KEY=VALUE pair' });
        return;
      }
      const key = line.slice(0, eq).trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
        errors.push({ line: lineNo, message: `Invalid key '${key}'` });
      }
      let value = line.slice(eq + 1);
      if (
        (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
        (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
      ) {
        value = value.slice(1, -1);
      } else {
        const hash = value.search(/\s#/);
        if (hash !== -1) {
          value = value.slice(0, hash);
        }
        value = value.trim();
      }
      const duplicate = seen.has(key);
      entries.push({ key, value, line: lineNo, duplicate, raw });
      seen.set(key, lineNo);
    });
  return { entries, errors };
}

function lastByKey(entries) {
  const map = new Map();
  entries.forEach((entry) => {
    map.set(entry.key, entry);
  });
  return map;
}

function compareEnv(exampleText, envText) {
  const example = parseEnv(exampleText);
  const env = parseEnv(envText);
  const exampleMap = lastByKey(example.entries);
  const envMap = lastByKey(env.entries);
  const missing = [...exampleMap.keys()].filter((key) => !envMap.has(key));
  const extra = [...envMap.keys()].filter((key) => !exampleMap.has(key));
  const empty = [...envMap.values()].filter((entry) => entry.value === '').map((entry) => entry.key);
  const duplicates = [...new Set(env.entries.filter((entry) => entry.duplicate).map((entry) => entry.key))];
  return {
    missing,
    extra,
    empty,
    duplicates,
    exampleErrors: example.errors,
    envErrors: env.errors,
    exampleCount: exampleMap.size,
    envCount: envMap.size,
  };
}

function sortEnv(text) {
  const blocks = [];
  let comments = [];
  String(text)
    .split(/\r?\n/)
    .forEach((raw) => {
      const trimmed = raw.trim();
      if (!trimmed) {
        if (comments.length === 0) {
          return;
        }
        comments.push(raw);
        return;
      }
      if (trimmed.startsWith('#')) {
        comments.push(raw);
        return;
      }
      blocks.push({ comments, raw });
      comments = [];
    });
  const trailingComments = comments;
  const keyed = [];
  const invalid = [];
  blocks.forEach((block) => {
    const parsed = parseEnv(block.raw);
    if (parsed.entries.length !== 1) {
      invalid.push(block);
      return;
    }
    keyed.push({ key: parsed.entries[0].key, block });
  });
  keyed.sort((a, b) => a.key.localeCompare(b.key));
  const lines = [];
  keyed.forEach(({ block }) => {
    block.comments.forEach((line) => lines.push(line));
    lines.push(block.raw);
  });
  invalid.forEach((block) => {
    block.comments.forEach((line) => lines.push(line));
    lines.push(block.raw);
  });
  trailingComments.forEach((line) => lines.push(line));
  return lines.length ? `${lines.join('\n')}\n` : '';
}

function maskValue(value) {
  const text = value == null ? '' : String(value);
  if (!text) {
    return '';
  }
  if (text.length <= 2) {
    return '•'.repeat(text.length);
  }
  return `${text[0]}${'•'.repeat(Math.max(2, text.length - 2))}${text[text.length - 1]}`;
}

function gitignoreCoversEnv(gitignoreText) {
  const lines = String(gitignoreText)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && !line.startsWith('!'));
  return lines.some((line) => {
    const normalized = line.replace(/^\//, '');
    return (
      normalized === '.env' ||
      normalized === '.env.*' ||
      normalized === '*.env' ||
      normalized === '.env*' ||
      normalized === '**/.env' ||
      normalized.endsWith('/.env') ||
      normalized.includes('.env')
    );
  });
}

function compareMatrix(exampleText, envFiles) {
  return (envFiles || []).map((file) => ({
    path: file.path,
    ...compareEnv(exampleText, file.text),
  }));
}

function reportMarkdown(comparison, envLabel = '.env') {
  const lines = [`# Env Guard report`, '', `Compared ${envLabel} with .env.example.`, ''];
  const section = (title, items) => {
    lines.push(`## ${title}`, '');
    if (!items.length) {
      lines.push('None.', '');
      return;
    }
    items.forEach((item) => lines.push(`- \`${item}\``));
    lines.push('');
  };
  section('Missing keys', comparison.missing);
  section('Extra keys', comparison.extra);
  section('Empty values', comparison.empty);
  section('Duplicate keys', comparison.duplicates);
  return `${lines.join('\n').trim()}\n`;
}

module.exports = {
  parseEnv,
  compareEnv,
  sortEnv,
  maskValue,
  gitignoreCoversEnv,
  compareMatrix,
  reportMarkdown,
};
