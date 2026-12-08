'use strict';

// Core, VS Code-free logic for Epoch Lens. Everything runs locally.

const MIN_MS = Date.UTC(1973, 0, 1); // 9-digit seconds start around 1973
const MAX_MS = Date.UTC(2286, 10, 20);

const UNITS = ['s', 'ms', 'us', 'ns'];

/**
 * Parse a Unix epoch string. Unit is auto-detected from the digit count
 * (9-10 digits = seconds, 12-13 = milliseconds, 15-16 = microseconds,
 * 18-19 = nanoseconds) unless `unit` is given. Seconds may have a fraction.
 * Returns { ms, unit } or null.
 */
function parseEpoch(input, unit) {
  if (input === undefined || input === null) return null;
  const s = String(input).trim().replace(/_/g, '');
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) return null;
  const neg = m[1] === '-';
  const intPart = m[2];
  const frac = m[3];
  let u = unit;
  if (!u || u === 'auto') {
    const len = intPart.replace(/^0+/, '').length;
    if (len >= 9 && len <= 10) u = 's';
    else if (len >= 12 && len <= 13) u = 'ms';
    else if (len >= 15 && len <= 16) u = 'us';
    else if (len >= 18 && len <= 19) u = 'ns';
    else return null;
    if (frac && u !== 's') return null;
  }
  if (!UNITS.includes(u)) return null;
  let ms;
  if (u === 's') ms = Number(`${intPart}${frac ? `.${frac}` : ''}`) * 1000;
  else if (u === 'ms') ms = Number(intPart);
  else if (u === 'us') ms = Number(BigInt(intPart) / 1000n) + Number(BigInt(intPart) % 1000n) / 1000;
  else ms = Number(BigInt(intPart) / 1000000n);
  if (neg) ms = -ms;
  if (!Number.isFinite(ms)) return null;
  if (!unit || unit === 'auto') {
    if (ms < MIN_MS || ms > MAX_MS) return null;
  }
  return { ms: Math.round(ms * 1000) / 1000, unit: u };
}

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?)?\s*(Z|z|UTC|[+-]\d{2}(?::?\d{2})?)?$/;

/**
 * Parse a human date string: ISO 8601 / RFC 3339, "YYYY-MM-DD HH:mm:ss",
 * RFC 2822 / HTTP dates. A date-time without an offset is read as UTC
 * unless assumeLocal is true. Returns epoch ms or null.
 */
function parseDate(input, assumeLocal) {
  if (!input) return null;
  const s = String(input).trim().replace(/^["'`]|["'`]$/g, '');
  const m = ISO_RE.exec(s);
  if (m) {
    const [, y, mo, d, h = '0', mi = '0', sec = '0', fracRaw, zone] = m;
    const msPart = fracRaw ? Number(`0.${fracRaw}`) * 1000 : 0;
    const Y = +y, M = +mo - 1, D = +d, H = +h, MI = +mi, S = +sec;
    if (M > 11 || D < 1 || D > 31 || H > 23 || MI > 59 || S > 60) return null;
    let ms;
    if (zone && !/^(Z|UTC)$/i.test(zone)) {
      const zm = /^([+-])(\d{2}):?(\d{2})?$/.exec(zone);
      const off = (zm[1] === '-' ? -1 : 1) * (+zm[2] * 60 + +(zm[3] || 0));
      ms = Date.UTC(Y, M, D, H, MI, S) - off * 60000;
    } else if (!zone && assumeLocal) {
      ms = new Date(Y, M, D, H, MI, S).getTime();
    } else {
      ms = Date.UTC(Y, M, D, H, MI, S);
    }
    const check = new Date(Date.UTC(Y, M, D));
    if (check.getUTCDate() !== D) return null; // e.g. Feb 30
    return Math.round((ms + msPart) * 1000) / 1000;
  }
  // RFC 2822 / HTTP-date, e.g. "Tue, 14 Nov 2023 22:13:20 GMT"
  if (/^(?:[A-Za-z]{3},?\s+)?\d{1,2}\s+[A-Za-z]{3}\s+\d{4}\s+\d{2}:\d{2}(?::\d{2})?\s*(?:GMT|UTC|[+-]\d{4})?$/.test(s) ||
      /^[A-Za-z]{3}\s+[A-Za-z]{3}\s+\d{1,2}\s+\d{4}\s+\d{2}:\d{2}:\d{2}/.test(s)) {
    const t = Date.parse(s);
    return Number.isNaN(t) ? null : t;
  }
  return null;
}

/** Parse either an epoch or a date string. Returns { ms, kind, unit? } or null. */
function parseAny(input, opts = {}) {
  const e = parseEpoch(input, opts.unit);
  if (e) return { ms: e.ms, kind: 'epoch', unit: e.unit };
  const d = parseDate(input, opts.assumeLocal);
  if (d !== null) return { ms: d, kind: 'date' };
  return null;
}

function pad(n, w = 2) {
  return String(Math.trunc(Math.abs(n))).padStart(w, '0');
}

function toIsoUtc(ms) {
  return new Date(Math.floor(ms)).toISOString();
}

function offsetString(minutes) {
  const sign = minutes >= 0 ? '+' : '-';
  const a = Math.abs(minutes);
  return `${sign}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
}

/** Wall-clock parts of `ms` in an IANA time zone (or local when tz is empty). */
function zonedParts(ms, tz) {
  const d = new Date(Math.floor(ms));
  if (!tz || tz === 'local') {
    return {
      year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(),
      hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds(),
      millisecond: d.getMilliseconds(), offset: -d.getTimezoneOffset(),
      weekday: d.getDay(),
    };
  }
  if (/^utc$/i.test(tz)) {
    return {
      year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(),
      hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds(),
      millisecond: d.getUTCMilliseconds(), offset: 0, weekday: d.getUTCDay(),
    };
  }
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short',
  });
  const p = {};
  for (const part of fmt.formatToParts(d)) p[part.type] = part.value;
  const wall = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  const offset = Math.round((wall - (Math.floor(ms / 1000) * 1000)) / 60000);
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return {
    year: +p.year, month: +p.month, day: +p.day, hour: +p.hour % 24, minute: +p.minute,
    second: +p.second, millisecond: d.getUTCMilliseconds(), offset, weekday: wd,
  };
}

function isValidTimeZone(tz) {
  if (!tz) return false;
  if (/^(utc|local)$/i.test(tz)) return true;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch (e) {
    return false;
  }
}

/** ISO 8601 with numeric offset in a zone, e.g. 2023-11-14T16:13:20-06:00 */
function toIsoZoned(ms, tz) {
  const p = zonedParts(ms, tz);
  const frac = p.millisecond ? `.${pad(p.millisecond, 3)}` : '';
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}${frac}${offsetString(p.offset)}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Format with tokens: YYYY YY MM M DD D HH H hh h mm ss SSS A a ddd MMM ZZ Z X x.
 * Text inside [brackets] is literal.
 */
function formatPattern(ms, pattern, tz) {
  const p = zonedParts(ms, tz);
  const h12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  const map = {
    YYYY: String(p.year), YY: pad(p.year % 100), MMM: MONTHS[p.month - 1], MM: pad(p.month), M: String(p.month),
    DD: pad(p.day), D: String(p.day), ddd: DAYS[p.weekday], HH: pad(p.hour), H: String(p.hour),
    hh: pad(h12), h: String(h12), mm: pad(p.minute), ss: pad(p.second), SSS: pad(p.millisecond, 3),
    A: p.hour < 12 ? 'AM' : 'PM', a: p.hour < 12 ? 'am' : 'pm',
    ZZ: offsetString(p.offset).replace(':', ''), Z: offsetString(p.offset),
    X: String(Math.floor(ms / 1000)), x: String(Math.floor(ms)),
  };
  return String(pattern).replace(/\[([^\]]*)\]|YYYY|YY|MMM|MM|M|DD|D|ddd|HH|H|hh|h|mm|ss|SSS|A|a|ZZ|Z|X|x/g,
    (tok, lit) => (lit !== undefined ? lit : map[tok]));
}

function toRfc2822(ms) {
  return new Date(Math.floor(ms)).toUTCString();
}

function toEpoch(ms, unit) {
  switch (unit) {
    case 'ms': return String(Math.floor(ms));
    case 'us': return String(Math.round(ms * 1000));
    case 'ns': return (BigInt(Math.round(ms * 1000)) * 1000n).toString();
    default: return String(Math.floor(ms / 1000));
  }
}

/** "3 hours ago" / "in 2 days" */
function relative(ms, now = Date.now()) {
  const diff = ms - now;
  const a = Math.abs(diff);
  const steps = [
    [60 * 1000, 1000, 'second'], [60 * 60 * 1000, 60 * 1000, 'minute'], [24 * 3600 * 1000, 3600 * 1000, 'hour'],
    [30 * 86400 * 1000, 86400 * 1000, 'day'], [365 * 86400 * 1000, 30 * 86400 * 1000, 'month'],
    [Infinity, 365 * 86400 * 1000, 'year'],
  ];
  if (a < 1000) return 'just now';
  for (const [limit, size, name] of steps) {
    if (a < limit) {
      const n = Math.floor(a / size);
      const label = `${n} ${name}${n === 1 ? '' : 's'}`;
      return diff < 0 ? `${label} ago` : `in ${label}`;
    }
  }
  return '';
}

/** Human duration between two instants, e.g. "1h 2m 3.5s". */
function duration(msDelta) {
  let a = Math.abs(msDelta);
  const neg = msDelta < 0 ? '-' : '';
  const d = Math.floor(a / 86400000); a -= d * 86400000;
  const h = Math.floor(a / 3600000); a -= h * 3600000;
  const m = Math.floor(a / 60000); a -= m * 60000;
  const s = Math.round(a) / 1000;
  const parts = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (s || !parts.length) parts.push(`${s}s`);
  return neg + parts.join(' ');
}

/** All standard representations of an instant. */
function representations(ms, opts = {}) {
  const now = opts.now === undefined ? Date.now() : opts.now;
  const rows = [
    { label: 'ISO 8601 (UTC)', value: toIsoUtc(ms) },
    { label: 'ISO 8601 (local)', value: toIsoZoned(ms, 'local') },
    { label: 'Unix seconds', value: toEpoch(ms, 's') },
    { label: 'Unix milliseconds', value: toEpoch(ms, 'ms') },
    { label: 'RFC 2822 / HTTP', value: toRfc2822(ms) },
    { label: 'Relative', value: relative(ms, now) },
  ];
  for (const tz of opts.timeZones || []) {
    if (isValidTimeZone(tz)) rows.push({ label: tz, value: toIsoZoned(ms, tz) });
  }
  for (const preset of opts.presets || []) {
    if (preset && preset.pattern) {
      rows.push({ label: preset.name || preset.pattern, value: formatPattern(ms, preset.pattern, preset.timeZone || 'local') });
    }
  }
  return rows;
}

/**
 * Convert a token in place: epoch -> date (ISO UTC by default), date -> epoch.
 * opts.dateFormat: 'iso' | 'isoLocal' | 'rfc2822' ; opts.epochUnit: 's'|'ms'.
 * opts.keepUnit: when converting an ISO date back, use the unit of `unitHint`.
 */
function toggleConvert(text, opts = {}) {
  const parsed = parseAny(text, { assumeLocal: opts.assumeLocal });
  if (!parsed) return null;
  if (parsed.kind === 'epoch') {
    if (opts.dateFormat === 'isoLocal') return toIsoZoned(parsed.ms, 'local');
    if (opts.dateFormat === 'rfc2822') return toRfc2822(parsed.ms);
    if (opts.dateFormat && opts.dateFormat.startsWith('pattern:')) {
      return formatPattern(parsed.ms, opts.dateFormat.slice(8), opts.timeZone || 'local');
    }
    return toIsoUtc(parsed.ms);
  }
  return toEpoch(parsed.ms, opts.epochUnit || 's');
}

/** Switch an epoch between seconds and milliseconds. */
function switchUnit(text) {
  const e = parseEpoch(text);
  if (!e) return null;
  if (e.unit === 's') return toEpoch(e.ms, 'ms');
  return toEpoch(e.ms, 's');
}

const SCAN_RE = /(?<![\w.\-:])(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:[.,]\d{1,9})?)?(?:Z|[+-]\d{2}:?\d{2})?|\d{9,10}(?:\.\d{1,9})?|\d{12,13}|\d{15,16}|\d{18,19})(?![\w\-:]|\.\d)/g;

/** Epoch plausibility window for scanning/hover (defaults 1990-2100). */
function inYearRange(ms, opts = {}) {
  const y = new Date(Math.floor(ms)).getUTCFullYear();
  const min = Number.isFinite(opts.minYear) ? opts.minYear : 1990;
  const max = Number.isFinite(opts.maxYear) ? opts.maxYear : 2100;
  return y >= min && y <= max;
}

/**
 * Find every timestamp (epoch or ISO date-time) in a text.
 * Returns [{ index, length, text, ms, kind, unit, line, column }].
 */
function scanText(text, opts = {}) {
  const out = [];
  const lineStarts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') lineStarts.push(i + 1);
  SCAN_RE.lastIndex = 0;
  let m;
  while ((m = SCAN_RE.exec(text))) {
    const parsed = parseAny(m[1], { assumeLocal: opts.assumeLocal });
    if (!parsed) continue;
    if (parsed.kind === 'epoch' && !inYearRange(parsed.ms, opts)) continue;
    let lo = 0, hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid] <= m.index) lo = mid; else hi = mid - 1;
    }
    out.push({
      index: m.index, length: m[1].length, text: m[1], ms: parsed.ms, kind: parsed.kind,
      unit: parsed.unit, line: lo, column: m.index - lineStarts[lo],
    });
  }
  return out;
}

/** Replace every timestamp in text using toggleConvert (Pro batch). */
function convertAll(text, opts = {}) {
  const hits = scanText(text, opts).filter((h) => !opts.only || h.kind === opts.only);
  let result = '';
  let last = 0;
  let count = 0;
  for (const h of hits) {
    const rep = toggleConvert(h.text, opts);
    if (rep === null) continue;
    result += text.slice(last, h.index) + rep;
    last = h.index + h.length;
    count++;
  }
  result += text.slice(last);
  return { text: result, count };
}

function csvCell(v) {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Timestamp report rows with deltas from the previous hit (Pro export). */
function reportRows(hits, opts = {}) {
  const now = opts.now === undefined ? Date.now() : opts.now;
  return hits.map((h, i) => ({
    line: h.line + 1,
    original: h.text,
    iso: toIsoUtc(h.ms),
    local: toIsoZoned(h.ms, opts.timeZone || 'local'),
    epoch: toEpoch(h.ms, 's'),
    relative: relative(h.ms, now),
    delta: i === 0 ? '' : duration(h.ms - hits[i - 1].ms),
  }));
}

function reportCsv(rows) {
  const head = ['line', 'original', 'iso_utc', 'local', 'unix_seconds', 'relative', 'delta_from_previous'];
  const body = rows.map((r) => [r.line, r.original, r.iso, r.local, r.epoch, r.relative, r.delta].map(csvCell).join(','));
  return `${[head.join(','), ...body].join('\n')}\n`;
}

function reportMarkdown(rows, title = 'Timestamps') {
  const esc = (s) => String(s).replace(/\|/g, '\\|');
  const lines = [
    `# ${title}`, '',
    '| Line | Original | ISO 8601 (UTC) | Local | Unix s | Relative | Δ previous |',
    '| ---: | --- | --- | --- | ---: | --- | --- |',
    ...rows.map((r) => `| ${r.line} | \`${esc(r.original)}\` | ${r.iso} | ${r.local} | ${r.epoch} | ${esc(r.relative)} | ${r.delta} |`),
  ];
  if (rows.length > 1) {
    const ms = rows.map((r) => Date.parse(r.iso));
    lines.push('', `Span: ${toIsoUtc(Math.min(...ms))} → ${toIsoUtc(Math.max(...ms))} (${duration(Math.max(...ms) - Math.min(...ms))})`);
  }
  return `${lines.join('\n')}\n`;
}

module.exports = {
  parseEpoch, parseDate, parseAny, toIsoUtc, toIsoZoned, toRfc2822, toEpoch, formatPattern,
  relative, duration, representations, toggleConvert, switchUnit, scanText, convertAll,
  reportRows, reportCsv, reportMarkdown, isValidTimeZone, zonedParts, inYearRange,
};
