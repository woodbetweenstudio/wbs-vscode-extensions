'use strict';

function isQuote(c) {
  return c === '"';
}

function stripJsonc(text) {
  let out = '';
  let i = 0;
  let inStr = false;
  let escape = false;
  while (i < text.length) {
    const c = text[i];
    const n = text[i + 1];
    if (inStr) {
      out += c;
      if (escape) {
        escape = false;
      } else if (c === '\\') {
        escape = true;
      } else if (isQuote(c)) {
        inStr = false;
      }
      i += 1;
      continue;
    }
    if (isQuote(c)) {
      inStr = true;
      out += c;
      i += 1;
      continue;
    }
    if (c === '/' && n === '/') {
      while (i < text.length && text[i] !== '\n') {
        i += 1;
      }
      continue;
    }
    if (c === '/' && n === '*') {
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) {
        i += 1;
      }
      i += 2;
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

function repairTrailingCommas(text) {
  let out = '';
  let i = 0;
  let inStr = false;
  let escape = false;
  while (i < text.length) {
    const c = text[i];
    if (inStr) {
      out += c;
      if (escape) {
        escape = false;
      } else if (c === '\\') {
        escape = true;
      } else if (isQuote(c)) {
        inStr = false;
      }
      i += 1;
      continue;
    }
    if (isQuote(c)) {
      inStr = true;
      out += c;
      i += 1;
      continue;
    }
    if (c === ',') {
      let j = i + 1;
      while (j < text.length && /[\s]/.test(text[j])) {
        j += 1;
      }
      if (text[j] === '}' || text[j] === ']') {
        i += 1;
        continue;
      }
    }
    out += c;
    i += 1;
  }
  return out;
}

function positionFromIndex(text, index) {
  const safe = Math.max(0, Math.min(index, text.length));
  const lines = text.slice(0, safe).split('\n');
  return { line: lines.length, column: lines[lines.length - 1].length + 1 };
}

function parseJsonError(err, text) {
  const message = err && err.message ? String(err.message) : String(err);
  const m = message.match(/position\s+(\d+)/i);
  if (m) {
    return { ...positionFromIndex(text, Number(m[1])), message };
  }
  return { line: 1, column: 1, message };
}

function prepareJson(text, options = {}) {
  let src = options.jsonc ? stripJsonc(text) : text;
  if (options.repair) {
    src = repairTrailingCommas(src);
  }
  return src;
}

function validateJson(text, options = {}) {
  if (options.jsonl) {
    const lines = String(text).split(/\r?\n/);
    const errors = [];
    let count = 0;
    lines.forEach((line, i) => {
      if (!line.trim()) {
        return;
      }
      try {
        JSON.parse(options.jsonc ? stripJsonc(line) : line);
        count += 1;
      } catch (err) {
        const pos = parseJsonError(err, line);
        errors.push({ line: i + 1, column: pos.column, message: err.message });
      }
    });
    return errors.length ? { ok: false, errors, count } : { ok: true, errors: [], count };
  }
  const src = prepareJson(text, options);
  try {
    const value = JSON.parse(src);
    return { ok: true, errors: [], value };
  } catch (err) {
    const pos = parseJsonError(err, src);
    return { ok: false, errors: [{ ...pos, message: err.message }] };
  }
}

function formatJson(text, indent = 2, options = {}) {
  const src = prepareJson(text, options);
  return `${JSON.stringify(JSON.parse(src), null, indent)}\n`;
}

function minifyJson(text, options = {}) {
  const src = prepareJson(text, options);
  return JSON.stringify(JSON.parse(src));
}

function sortKeysDeep(value) {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (value && typeof value === 'object') {
    return Object.keys(value)
      .sort()
      .reduce((acc, key) => {
        acc[key] = sortKeysDeep(value[key]);
        return acc;
      }, {});
  }
  return value;
}

function sortJsonKeys(text, indent = 2, options = {}) {
  const src = prepareJson(text, options);
  return `${JSON.stringify(sortKeysDeep(JSON.parse(src)), null, indent)}\n`;
}

function flattenValue(value) {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

function csvEscape(value) {
  const text = value == null ? '' : String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function jsonToCsv(text, options = {}) {
  let value = JSON.parse(prepareJson(text, options));
  if (!Array.isArray(value)) {
    value = [value];
  }
  if (value.length === 0) {
    return '';
  }
  if (value.every((row) => Array.isArray(row))) {
    return `${value.map((row) => row.map((cell) => csvEscape(flattenValue(cell))).join(',')).join('\n')}\n`;
  }
  const keys = [];
  const seen = new Set();
  for (const row of value) {
    if (row && typeof row === 'object' && !Array.isArray(row)) {
      for (const key of Object.keys(row)) {
        if (!seen.has(key)) {
          seen.add(key);
          keys.push(key);
        }
      }
    }
  }
  if (keys.length === 0) {
    return `value\n${value.map((row) => csvEscape(flattenValue(row))).join('\n')}\n`;
  }
  const lines = [keys.map(csvEscape).join(',')];
  for (const row of value) {
    const obj = row && typeof row === 'object' && !Array.isArray(row) ? row : {};
    lines.push(keys.map((key) => csvEscape(flattenValue(obj[key]))).join(','));
  }
  return `${lines.join('\n')}\n`;
}

function parseCsv(text) {
  const rows = [];
  const errors = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let line = 1;
  let rowLine = 1;
  const source = String(text);
  for (let i = 0; i < source.length; i += 1) {
    const c = source[i];
    if (inQuotes) {
      if (c === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        if (c === '\n') {
          line += 1;
        }
        field += c;
      }
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      continue;
    }
    if (c === ',') {
      row.push(field);
      field = '';
      continue;
    }
    if (c === '\r') {
      continue;
    }
    if (c === '\n') {
      row.push(field);
      if (!(row.length === 1 && row[0] === '')) {
        rows.push({ line: rowLine, fields: row });
      }
      row = [];
      field = '';
      line += 1;
      rowLine = line;
      continue;
    }
    field += c;
  }
  if (inQuotes) {
    errors.push({ line, message: 'Unclosed quoted field' });
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push({ line: rowLine, fields: row });
  }
  return { rows, errors };
}

function validateCsv(text) {
  const parsed = parseCsv(text);
  const errors = parsed.errors.slice();
  if (parsed.rows.length === 0) {
    return { ok: errors.length === 0, errors, rows: 0, columns: 0 };
  }
  const columns = parsed.rows[0].fields.length;
  parsed.rows.forEach((row, index) => {
    if (row.fields.length !== columns) {
      errors.push({
        line: row.line,
        message: `Expected ${columns} columns (from header), found ${row.fields.length}${index === 0 ? '' : ''}`,
      });
    }
  });
  return {
    ok: errors.length === 0,
    errors,
    rows: parsed.rows.length,
    columns,
  };
}

function formatCsv(text) {
  const parsed = parseCsv(text);
  if (parsed.errors.length) {
    const err = new Error(parsed.errors[0].message);
    err.errors = parsed.errors;
    throw err;
  }
  return `${parsed.rows.map((row) => row.fields.map(csvEscape).join(',')).join('\n')}\n`;
}

function uniqueHeaders(headers) {
  const seen = new Map();
  return headers.map((raw, index) => {
    const base = String(raw || '').trim() || `field_${index + 1}`;
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });
}

function csvToJson(text, indent = 2) {
  const parsed = parseCsv(text);
  if (parsed.errors.length) {
    const err = new Error(parsed.errors[0].message);
    err.errors = parsed.errors;
    throw err;
  }
  if (parsed.rows.length === 0) {
    return '[]\n';
  }
  const headers = uniqueHeaders(parsed.rows[0].fields);
  const records = parsed.rows.slice(1).map((row) => {
    const obj = {};
    headers.forEach((header, i) => {
      obj[header] = row.fields[i] == null ? '' : row.fields[i];
    });
    return obj;
  });
  return `${JSON.stringify(records, null, indent)}\n`;
}

function validateSchema(value, schema, path = '$') {
  const errors = [];
  if (!schema || typeof schema !== 'object') {
    return errors;
  }
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    let actual = typeof value;
    if (value === null) {
      actual = 'null';
    } else if (Array.isArray(value)) {
      actual = 'array';
    }
    if (!types.includes(actual)) {
      errors.push({ path, message: `Expected ${types.join('|')}, got ${actual}` });
    }
  }
  if (Array.isArray(schema.enum) && !schema.enum.some((item) => Object.is(item, value) || JSON.stringify(item) === JSON.stringify(value))) {
    errors.push({ path, message: 'Value is not in the schema enum' });
  }
  if (typeof schema.minimum === 'number' && typeof value === 'number' && value < schema.minimum) {
    errors.push({ path, message: `Value is below minimum ${schema.minimum}` });
  }
  if (typeof schema.maximum === 'number' && typeof value === 'number' && value > schema.maximum) {
    errors.push({ path, message: `Value is above maximum ${schema.maximum}` });
  }
  if (Array.isArray(schema.required) && value && typeof value === 'object' && !Array.isArray(value)) {
    schema.required.forEach((key) => {
      if (!Object.prototype.hasOwnProperty.call(value, key)) {
        errors.push({ path, message: `Missing required property '${key}'` });
      }
    });
  }
  if (schema.properties && value && typeof value === 'object' && !Array.isArray(value)) {
    Object.keys(schema.properties).forEach((key) => {
      if (Object.prototype.hasOwnProperty.call(value, key)) {
        errors.push(...validateSchema(value[key], schema.properties[key], `${path}.${key}`));
      }
    });
  }
  if (schema.items && Array.isArray(value)) {
    value.forEach((item, i) => {
      errors.push(...validateSchema(item, schema.items, `${path}[${i}]`));
    });
  }
  return errors;
}

function jsonDiff(left, right, path = '$') {
  const diffs = [];
  const leftIsArr = Array.isArray(left);
  const rightIsArr = Array.isArray(right);
  if (left === right) {
    return diffs;
  }
  if (left && right && typeof left === 'object' && typeof right === 'object' && leftIsArr === rightIsArr) {
    if (leftIsArr) {
      const n = Math.max(left.length, right.length);
      for (let i = 0; i < n; i += 1) {
        if (i >= left.length) {
          diffs.push({ path: `${path}[${i}]`, left: undefined, right: right[i] });
        } else if (i >= right.length) {
          diffs.push({ path: `${path}[${i}]`, left: left[i], right: undefined });
        } else {
          diffs.push(...jsonDiff(left[i], right[i], `${path}[${i}]`));
        }
      }
      return diffs;
    }
    const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
    keys.forEach((key) => {
      const next = `${path}.${key}`;
      if (!Object.prototype.hasOwnProperty.call(left, key)) {
        diffs.push({ path: next, left: undefined, right: right[key] });
      } else if (!Object.prototype.hasOwnProperty.call(right, key)) {
        diffs.push({ path: next, left: left[key], right: undefined });
      } else {
        diffs.push(...jsonDiff(left[key], right[key], next));
      }
    });
    return diffs;
  }
  diffs.push({ path, left, right });
  return diffs;
}

function inferTsType(value, depth = 0) {
  if (value === null) {
    return 'null';
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return 'unknown[]';
    }
    const inner = [...new Set(value.map((item) => inferTsType(item, depth)))];
    if (inner.length === 1) {
      return `${inner[0]}[]`;
    }
    return `(${inner.join(' | ')})[]`;
  }
  if (typeof value === 'object') {
    const indent = '  '.repeat(depth + 1);
    const closing = '  '.repeat(depth);
    const fields = Object.keys(value)
      .map((key) => `${indent}${/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) ? key : JSON.stringify(key)}: ${inferTsType(value[key], depth + 1)};`)
      .join('\n');
    return `{\n${fields}\n${closing}}`;
  }
  return typeof value;
}

function jsonToTypeScript(text, name = 'Root', options = {}) {
  const value = JSON.parse(prepareJson(text, options));
  const typeName = /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) ? name : 'Root';
  if (Array.isArray(value)) {
    // An interface cannot be an array; emit a type alias instead.
    return `export type ${typeName} = ${inferTsType(value)};\n`;
  }
  if (value === null || typeof value !== 'object') {
    return `export type ${typeName} = ${inferTsType(value)};\n`;
  }
  return `export interface ${typeName} ${inferTsType(value)}\n`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildCsvPreviewHtml(text, options = {}) {
  const parsed = parseCsv(text);
  const maxRows = options.maxRows || 1000;
  const title = options.title || 'CSV table preview';
  const subtitle = options.subtitle || '';
  const rows = parsed.rows.map((row) => row.fields);
  const shown = rows.slice(0, maxRows);
  const header = shown[0] || [];
  const body = shown.slice(1);
  const truncated = rows.length > maxRows;
  const errorLines = (parsed.errors || [])
    .slice(0, 5)
    .map((err) => `<li>${escapeHtml(err.message)} (line ${escapeHtml(err.line)})</li>`)
    .join('');
  const headCells = header.map((cell) => `<th>${escapeHtml(cell)}</th>`).join('');
  const bodyRows = body
    .map((fields) => {
      const cells = fields.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('');
      return `<tr>${cells}</tr>`;
    })
    .join('');
  const metaParts = [];
  if (subtitle) {
    metaParts.push(escapeHtml(subtitle));
  }
  if (rows.length) {
    const dataCount = Math.max(0, rows.length - 1);
    metaParts.push(`${dataCount} data row${dataCount === 1 ? '' : 's'}, ${header.length} column${header.length === 1 ? '' : 's'}`);
  }
  if (truncated) {
    metaParts.push(`Showing the first ${maxRows} rows`);
  }
  const empty = !rows.length
    ? '<p class="empty">No rows to preview.</p>'
    : '';
  const errors = errorLines ? `<ul class="errors">${errorLines}</ul>` : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  :root {
    --bg: #1F3D32;
    --fg: #F4F1EA;
    --gold: #C4A35A;
    --muted: #A8BAB0;
    --row: rgba(244, 241, 234, 0.06);
    --line: rgba(196, 163, 90, 0.28);
    --err: #E8B4B4;
  }
  html, body {
    margin: 0;
    padding: 0;
    background: var(--bg);
    color: var(--fg);
    font-family: "Segoe UI", "DejaVu Sans", sans-serif;
  }
  body { padding: 24px 28px 32px; }
  .brand {
    color: var(--gold);
    letter-spacing: 0.14em;
    font-size: 11px;
    font-weight: 600;
  }
  h1 {
    font-size: 22px;
    font-weight: 650;
    margin: 8px 0 6px;
  }
  .meta {
    color: var(--muted);
    font-size: 13px;
    margin: 0 0 18px;
  }
  table {
    border-collapse: collapse;
    width: 100%;
    background: rgba(0, 0, 0, 0.12);
  }
  th, td {
    padding: 9px 12px;
    text-align: left;
    vertical-align: top;
    border-bottom: 1px solid var(--line);
    font-size: 13px;
  }
  th {
    color: var(--gold);
    font-size: 11px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    border-bottom: 1px solid var(--gold);
  }
  tr:nth-child(even) td { background: var(--row); }
  .empty, .errors { color: var(--err); font-size: 13px; }
  .errors { padding-left: 18px; }
</style>
</head>
<body>
  <div class="brand">WOOD BETWEEN STUDIO</div>
  <h1>${escapeHtml(title)}</h1>
  <p class="meta">${metaParts.join(' · ')}</p>
  ${errors}
  ${empty}
  ${rows.length ? `<table><thead><tr>${headCells}</tr></thead><tbody>${bodyRows}</tbody></table>` : ''}
</body>
</html>
`;
}

module.exports = {
  stripJsonc,
  repairTrailingCommas,
  validateJson,
  formatJson,
  minifyJson,
  sortJsonKeys,
  jsonToCsv,
  csvToJson,
  parseCsv,
  validateCsv,
  formatCsv,
  validateSchema,
  jsonDiff,
  jsonToTypeScript,
  escapeHtml,
  buildCsvPreviewHtml,
};
