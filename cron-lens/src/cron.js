'use strict';
// Cron expression parser, explainer and next-run calculator. Pure JS, no dependencies, no network.

const MONTHS = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const DAYS = ['SUN','MON','TUE','WED','THU','FRI','SAT'];
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY_NAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const MACROS = {
  '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *',
};
const FIELDS = [
  { key: 'second', min: 0, max: 59 },
  { key: 'minute', min: 0, max: 59 },
  { key: 'hour', min: 0, max: 23 },
  { key: 'dom', min: 1, max: 31 },
  { key: 'month', min: 1, max: 12, names: MONTHS, offset: 1 },
  { key: 'dow', min: 0, max: 7, names: DAYS, offset: 0 },
];

function parseValue(tok, f) {
  if (/^\d+$/.test(tok)) return parseInt(tok, 10);
  if (f.names) {
    const i = f.names.indexOf(tok.toUpperCase());
    if (i >= 0) return i + f.offset;
  }
  throw new Error(`Invalid value "${tok}" in ${f.key} field`);
}

function parseField(text, f) {
  const set = new Set();
  let star = false;
  let wild = false; // contains an unrestricted-looking part (* or ?)
  const parts = text.split(',');
  for (const part of parts) {
    if (part === '') throw new Error(`Empty list item in ${f.key} field`);
    let [range, step] = part.split('/');
    if (part.split('/').length > 2) throw new Error(`Bad step in ${f.key} field`);
    let stepN = 1;
    if (step !== undefined) {
      if (!/^\d+$/.test(step) || parseInt(step, 10) < 1) throw new Error(`Bad step "${step}" in ${f.key} field`);
      stepN = parseInt(step, 10);
    }
    let lo; let hi;
    if (range === '*' || range === '?') {
      lo = f.min; hi = f.key === 'dow' ? 6 : f.max;
      if (step === undefined) { star = true; }
      wild = true;
    } else if (range.includes('-')) {
      const [a, b, ...rest] = range.split('-');
      if (rest.length) throw new Error(`Bad range "${range}" in ${f.key} field`);
      lo = parseValue(a, f); hi = parseValue(b, f);
    } else {
      lo = parseValue(range, f);
      hi = step !== undefined ? (f.key === 'dow' ? 6 : f.max) : lo;
    }
    if (lo < f.min || hi > f.max || lo > hi) throw new Error(`Value out of range in ${f.key} field (${f.min}-${f.max})`);
    for (let v = lo; v <= hi; v += stepN) set.add(f.key === 'dow' && v === 7 ? 0 : v);
  }
  return { set, star, text };
}

// Returns { fields: {second?,minute,hour,dom,month,dow}, hasSeconds, source, macro }
function parse(expr) {
  let src = String(expr).trim().replace(/\s+/g, ' ');
  if (!src) throw new Error('Empty expression');
  let macro = null;
  if (src.startsWith('@')) {
    const m = MACROS[src.toLowerCase()];
    if (!m) {
      if (src.toLowerCase() === '@reboot') throw new Error('@reboot runs once at startup; there is no schedule to explain');
      throw new Error(`Unknown macro ${src}`);
    }
    macro = src.toLowerCase(); src = m;
  }
  const toks = src.split(' ');
  if (toks.length !== 5 && toks.length !== 6) throw new Error(`Expected 5 fields (or 6 with leading seconds), got ${toks.length}`);
  const hasSeconds = toks.length === 6;
  const defs = hasSeconds ? FIELDS : FIELDS.slice(1);
  const fields = {};
  defs.forEach((f, i) => { fields[f.key] = parseField(toks[i], f); });
  if (!hasSeconds) fields.second = { set: new Set([0]), star: false, text: '0' };
  return { fields, hasSeconds, source: src, macro };
}

// ---------- explanation ----------
function pad(n) { return String(n).padStart(2, '0'); }
function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd']; const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
function listJoin(a) {
  if (a.length <= 1) return a.join('');
  if (a.length === 2) return a.join(' and ');
  return a.slice(0, -1).join(', ') + ', and ' + a[a.length - 1];
}
function sorted(set) { return [...set].sort((a, b) => a - b); }
function isStep(vals, f, text) {
  return /^(\*|\d+-\d+|\d+)\/\d+$/.test(text) && vals.length > 1;
}
function runs(vals) { // compress consecutive runs
  const out = []; let s = vals[0]; let p = vals[0];
  for (let i = 1; i <= vals.length; i++) {
    if (vals[i] === p + 1) { p = vals[i]; continue; }
    out.push([s, p]); s = vals[i]; p = vals[i];
  }
  return out;
}

function describeTime(p) {
  const { second, minute, hour } = p.fields;
  const mv = sorted(minute.set); const hv = sorted(hour.set); const sv = sorted(second.set);
  const fmt = (h, m, s) => pad(h) + ':' + pad(m) + (p.hasSeconds && s ? ':' + pad(s) : '');
  const single = (v) => v.length === 1;
  let out;
  if (p.hasSeconds && !single(sv)) {
    if (sv.length === 60) out = 'every second';
    else if (second.text.includes('/')) out = `every ${second.text.split('/')[1]} seconds`;
    else out = `at second ${listJoin(sv)}`;
    if (!(minute.star && hour.star)) out += ' of ';
    else return out;
  } else out = '';
  const secPrefix = out;
  // Minute+hour
  let body;
  if (single(mv) && single(hv)) {
    body = `at ${fmt(hv[0], mv[0], sv[0])}`;
  } else if (hour.star && minute.star) {
    body = p.hasSeconds ? 'every minute' : 'every minute';
  } else if (hour.star && single(mv)) {
    body = mv[0] === 0 ? 'at the start of every hour' : `at minute ${mv[0]} of every hour`;
  } else if (hour.star) {
    if (minute.text.includes('/') && isStep(mv, FIELDS[1], minute.text)) body = `every ${minute.text.split('/')[1]} minutes`;
    else body = `at minutes ${listJoin(mv)} of every hour`;
  } else if (minute.star) {
    body = `every minute during ${hourSpan(hv, hour.text)}`;
  } else if (single(mv)) {
    if (hour.text.includes('/') && isStep(hv, FIELDS[2], hour.text)) {
      body = `at minute ${mv[0]} past every ${ordinal(+hour.text.split('/')[1])} hour`;
      if (mv[0] === 0) body = `every ${hour.text.split('/')[1]} hours, on the hour`;
    } else body = `at ${listJoin(hv.map((h) => fmt(h, mv[0], sv[0])))}`;
  } else {
    let m;
    if (minute.text.includes('/') && isStep(mv, FIELDS[1], minute.text)) m = `every ${minute.text.split('/')[1]} minutes`;
    else m = `at minutes ${listJoin(mv)}`;
    body = `${m}, during ${hourSpan(hv, hour.text)}`;
  }
  return secPrefix ? secPrefix + body.replace(/^at /, '') : body;
}
function hourSpan(hv, text) {
  if (hv.length === 1) return `the ${pad(hv[0])}:00 hour`;
  const r = runs(hv);
  if (!text.includes('/') && !text.includes(',') && r.length === 1) return `${pad(r[0][0])}:00 through ${pad(r[0][1])}:59`;
  return 'hours ' + listJoin(hv.map(pad));
}

function describeDays(p) {
  const { dom, month, dow } = p.fields;
  const parts = [];
  if (month.set.size === 1 && dom.set.size === 1 && dow.set.size === 7) return `on ${MONTH_NAMES[[...month.set][0] - 1]} ${ordinal([...dom.set][0])}`;
  const domAll = dom.set.size === 31; const dowAll = dow.set.size === 7;
  const domR = !domAll; const dowR = !dowAll;
  if (domR && dowR) {
    parts.push(`on ${domText(dom)} and on ${dowText(dow)} (either match triggers a run)`);
  } else if (domR) parts.push('on ' + domText(dom));
  else if (dowR) parts.push('on ' + dowText(dow));
  else parts.push('every day');
  if (month.set.size !== 12) {
    const mv = sorted(month.set);
    parts.push('in ' + (month.text.includes('-') && !month.text.includes(',') && runs(mv).length === 1
      ? `${MONTH_NAMES[mv[0] - 1]} through ${MONTH_NAMES[mv[mv.length - 1] - 1]}`
      : listJoin(mv.map((m) => MONTH_NAMES[m - 1]))));
  }
  return parts.join(' ');
}
function domText(dom) {
  const v = sorted(dom.set);
  if (dom.text.includes('/') && v.length > 1 && /^(\*|\d+-\d+|\d+)\/\d+$/.test(dom.text)) return `every ${dom.text.split('/')[1]} days of the month`;
  if (v.length === 1) return `day ${v[0]} of the month`;
  const r = runs(v);
  if (!dom.text.includes(',') && r.length === 1) return `days ${v[0]} through ${v[v.length - 1]} of the month`;
  return `the ${listJoin(v.map(ordinal))} of the month`;
}
function dowText(dow) {
  const v = sorted(dow.set);
  if (v.join() === '1,2,3,4,5') return 'weekdays (Monday through Friday)';
  if (v.join() === '0,6') return 'weekends (Saturday and Sunday)';
  const r = runs(v);
  if (!dow.text.includes(',') && r.length === 1 && v.length > 2) return `${DAY_NAMES[v[0]]} through ${DAY_NAMES[v[v.length - 1]]}`;
  return listJoin(v.map((d) => DAY_NAMES[d] + 's'));
}

function explain(expr) {
  const p = typeof expr === 'string' ? parse(expr) : expr;
  const f = p.fields;
  if (f.second.set.size === 60 && f.minute.set.size === 60 && f.hour.set.size === 24 && f.dom.set.size === 31 && f.month.set.size === 12 && f.dow.set.size === 7) return 'Every second';
  let t = describeTime(p);
  const d = describeDays(p);
  let s = `${t}, ${d}`;
  if (t.startsWith('every minute') && d === 'every day') s = 'every minute';
  if (/^every \d+ (minutes|seconds|hours)/.test(t) && d === 'every day') s = t;
  if (d === 'every day' && /^at \d\d:\d\d(:\d\d)?$/.test(t)) s = `${t}, every day`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------- next runs (wall-clock in a given IANA zone, or UTC / local) ----------
function partsInZone(ms, tz) {
  if (tz === 'UTC') {
    const d = new Date(ms);
    return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds(), dow: d.getUTCDay() };
  }
  if (!tz || tz === 'local') {
    const d = new Date(ms);
    return { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes(), s: d.getSeconds(), dow: d.getDay() };
  }
  const dtf = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short' });
  const o = {}; dtf.formatToParts(new Date(ms)).forEach((x) => { o[x.type] = x.value; });
  return { y: +o.year, mo: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second, dow: DAYS.findIndex((n) => n.slice(0, 3) === o.weekday.slice(0, 3).toUpperCase()) };
}
function isValidTimeZone(tz) {
  if (tz === 'UTC' || tz === 'local') return true;
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch (e) { return false; }
}
function dayMatches(p, y, mo, d, dow) {
  const f = p.fields;
  const domOk = f.dom.set.has(d); const dowOk = f.dow.set.has(dow);
  const domStar = f.dom.set.size === 31; const dowStar = f.dow.set.size === 7;
  if (!f.month.set.has(mo)) return false;
  if (domStar && dowStar) return true;
  if (domStar) return dowOk;
  if (dowStar) return domOk;
  return domOk || dowOk; // classic cron: OR when both restricted
}
// Walk forward second-by-second-ish using field skipping, on a wall-clock "naive UTC" timeline,
// then map each wall time to a real instant for the zone.
function wallToInstant(w, tz) {
  const naive = Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi, w.s);
  if (tz === 'UTC') return naive;
  let guess = naive;
  for (let i = 0; i < 3; i++) {
    const q = partsInZone(guess, tz);
    const gotNaive = Date.UTC(q.y, q.mo - 1, q.d, q.h, q.mi, q.s);
    guess += naive - gotNaive;
  }
  const q = partsInZone(guess, tz);
  if (q.h !== w.h || q.mi !== w.mi) return null; // wall time skipped by DST
  return guess;
}
function nextRuns(expr, count, from, tz) {
  const p = typeof expr === 'string' ? parse(expr) : expr;
  const zone = tz || 'UTC';
  const start = partsInZone((from instanceof Date ? from.getTime() : from) + 1000, zone);
  let y = start.y; let mo = start.mo; let d = start.d;
  const out = []; let first = true;
  const sv = sorted(p.fields.second.set); const mv = sorted(p.fields.minute.set); const hv = sorted(p.fields.hour.set);
  const limitY = start.y + 9;
  while (out.length < count && y <= limitY) {
    const dow = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
    if (dayMatches(p, y, mo, d, dow)) {
      for (const h of hv) for (const mi of mv) for (const s of sv) {
        if (first && (h < start.h || (h === start.h && (mi < start.mi || (mi === start.mi && s < start.s))))) continue;
        const inst = wallToInstant({ y, mo, d, h, mi, s }, zone);
        if (inst !== null) { out.push(new Date(inst)); if (out.length >= count) return out; }
      }
    }
    first = false;
    const nd = new Date(Date.UTC(y, mo - 1, d + 1));
    y = nd.getUTCFullYear(); mo = nd.getUTCMonth() + 1; d = nd.getUTCDate();
  }
  return out;
}

// ---------- finding cron expressions in text ----------
const TOKEN = '(?:\\*|\\?|[0-9]{1,2}|[A-Za-z]{3})(?:-(?:[0-9]{1,2}|[A-Za-z]{3}))?(?:\\/[0-9]{1,2})?';
const FIELD = `${TOKEN}(?:,${TOKEN})*`;
const EXPR_RE = new RegExp(`(?<![\\w*/.-])(?:@(?:yearly|annually|monthly|weekly|daily|midnight|hourly)|(?:${FIELD})(?: +(?:${FIELD})){4,5})(?![\\w*/-])`, 'gi');
function findExpressions(text) {
  const out = [];
  EXPR_RE.lastIndex = 0;
  let m;
  while ((m = EXPR_RE.exec(text))) {
    const s = m[0];
    try {
      const p = parse(s);
      // avoid prose false positives: need at least one digit/star/macro cue
      if (!s.startsWith('@') && !/[*?\d]/.test(s)) continue;
      if (!s.startsWith('@') && /^[A-Za-z]/.test(s)) continue;
      out.push({ index: m.index, length: s.length, text: s, parsed: p });
    } catch (e) { /* not a cron expression */ }
  }
  return out;
}

// ---------- Pro: systemd OnCalendar ----------
function toOnCalendar(expr) {
  const p = typeof expr === 'string' ? parse(expr) : expr;
  const f = p.fields;
  const fld = (x, w, max) => {
    if (x.set.size === (max || 0) + 0 && false) return '*';
    return null;
  };
  void fld;
  const conv = (x, min, max, w, text) => {
    if (x.set.size === max - min + 1) return '*';
    const m = /^(\*|\d+)\/(\d+)$/.exec(text);
    if (m) return `${m[1] === '*' ? min : m[1]}/${m[2]}`.replace(/^(\d+)\/(\d+)$/, (a, b, c) => `${w ? String(b).padStart(2, '0') : b}/${c}`);
    return sorted(x.set).map((v) => (w ? String(v).padStart(2, '0') : String(v))).join(',');
  };
  if (f.dom.set.size !== 31 && f.dow.set.size !== 7) throw new Error('systemd cannot express cron\'s "day-of-month OR day-of-week" rule in one OnCalendar line');
  const dow = f.dow.set.size === 7 ? '' : sorted(f.dow.set).map((d) => DAY_NAMES[d].slice(0, 3)).join(',') + ' ';
  const date = `*-${conv(f.month, 1, 12, true, f.month.text)}-${conv(f.dom, 1, 31, true, f.dom.text)}`;
  const time = `${conv(f.hour, 0, 23, true, f.hour.text)}:${conv(f.minute, 0, 59, true, f.minute.text)}:${conv(f.second, 0, 59, true, f.second.text)}`;
  return `${dow}${date} ${time}`;
}

module.exports = { parse, explain, nextRuns, findExpressions, isValidTimeZone, toOnCalendar, partsInZone, MACROS };
