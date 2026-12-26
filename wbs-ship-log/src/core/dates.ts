// Local-calendar date helpers. All "day keys" are YYYY-MM-DD in the user's LOCAL time zone,
// so streaks follow the developer's own day boundaries, not UTC.

export type DayKey = string;

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function pad2(n: number): string {
  return n < 10 ? '0' + n : String(n);
}

/** Local calendar day of a Date (uses local getters, so DST and offsets are respected). */
export function localDayKey(d: Date): DayKey {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

export function isDayKey(s: unknown): s is DayKey {
  if (typeof s !== 'string') return false;
  const m = DAY_RE.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Day number (days since 1970-01-01) of a day key, computed in UTC so DST never shifts it. */
export function dayNumber(key: DayKey): number {
  const m = DAY_RE.exec(key);
  if (!m) throw new Error('Invalid day key: ' + key);
  return Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
}

export function fromDayNumber(n: number): DayKey {
  const d = new Date(n * 86400000);
  return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
}

export function addDays(key: DayKey, n: number): DayKey {
  return fromDayNumber(dayNumber(key) + n);
}

/** b - a in whole calendar days. */
export function diffDays(a: DayKey, b: DayKey): number {
  return dayNumber(b) - dayNumber(a);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(key: DayKey): number {
  return new Date(dayNumber(key) * 86400000).getUTCDay();
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInYear(y: number): number {
  return isLeapYear(y) ? 366 : 365;
}

/** Local day key for an ISO-8601 timestamp with offset (e.g. git %aI), in the runtime's local zone. */
export function localDayOfIso(iso: string): DayKey | undefined {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return undefined;
  return localDayKey(d);
}

/** Local HH:MM for an ISO timestamp. */
export function localTimeOfIso(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

/** Quarter (1–4) of a day key. */
export function quarterOf(key: DayKey): 1 | 2 | 3 | 4 {
  const mo = Number(key.slice(5, 7));
  return (Math.floor((mo - 1) / 3) + 1) as 1 | 2 | 3 | 4;
}

/** Monday of the ISO week containing key. */
export function startOfIsoWeek(key: DayKey): DayKey {
  const wd = weekday(key); // 0 Sun
  const back = wd === 0 ? 6 : wd - 1;
  return addDays(key, -back);
}

/** ISO-8601 week number. */
export function isoWeek(key: DayKey): { year: number; week: number } {
  const n = dayNumber(key);
  const wd = weekday(key) === 0 ? 7 : weekday(key);
  const thursday = n + (4 - wd);
  const t = new Date(thursday * 86400000);
  const year = t.getUTCFullYear();
  const jan1 = Math.round(Date.UTC(year, 0, 1) / 86400000);
  const week = Math.floor((thursday - jan1) / 7) + 1;
  return { year, week };
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Human label like "Fri, Dec 25, 2026" (English, locale-independent for exports). */
export function prettyDay(key: DayKey): string {
  const mo = Number(key.slice(5, 7));
  const d = Number(key.slice(8, 10));
  return WEEKDAYS_EN[weekday(key)] + ', ' + MONTHS_EN[mo - 1] + ' ' + d + ', ' + key.slice(0, 4);
}

export function monthShort(monthIndex0: number): string {
  return MONTHS_EN[monthIndex0] || '';
}
