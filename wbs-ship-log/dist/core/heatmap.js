"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.heatLevel = heatLevel;
exports.buildHeatmap = buildHeatmap;
exports.heatmapSvg = heatmapSvg;
const dates_1 = require("./dates");
/** Bucket a daily count into 5 intensity levels (0 = none). */
function heatLevel(count) {
    if (count <= 0)
        return 0;
    if (count === 1)
        return 1;
    if (count <= 3)
        return 2;
    if (count <= 5)
        return 3;
    return 4;
}
/**
 * Build a GitHub-style year grid: one column per week, 7 rows per week.
 * The grid starts on the week containing Jan 1 and ends on the week containing Dec 31.
 */
function buildHeatmap(counts, year = 2027, weekStartsOn = 0, today) {
    const get = (k) => (counts instanceof Map ? counts.get(k) || 0 : counts[k] || 0);
    const jan1 = year + '-01-01';
    const dec31 = year + '-12-31';
    const offset = ((0, dates_1.weekday)(jan1) - weekStartsOn + 7) % 7;
    const start = (0, dates_1.addDays)(jan1, -offset);
    const endOffset = ((0, dates_1.weekday)(dec31) - weekStartsOn + 7) % 7;
    const end = (0, dates_1.addDays)(dec31, 6 - endOffset);
    const weeks = [];
    const months = [];
    let max = 0;
    let total = 0;
    let activeDays = 0;
    let lastMonth = -1;
    const startN = (0, dates_1.dayNumber)(start);
    const endN = (0, dates_1.dayNumber)(end);
    const todayN = today ? (0, dates_1.dayNumber)(today) : undefined;
    for (let n = startN; n <= endN; n++) {
        const day = (0, dates_1.fromDayNumber)(n);
        const idx = n - startN;
        const week = Math.floor(idx / 7);
        const dow = idx % 7;
        const inYear = day.startsWith(String(year) + '-');
        const count = inYear ? get(day) : 0;
        if (inYear) {
            total += count;
            if (count > 0)
                activeDays++;
            if (count > max)
                max = count;
            const mo = Number(day.slice(5, 7)) - 1;
            if (mo !== lastMonth && (day.endsWith('-01') || day === jan1)) {
                if (!(months.length && months[months.length - 1].week === week))
                    months.push({ label: (0, dates_1.monthShort)(mo), week });
                lastMonth = mo;
            }
        }
        if (!weeks[week])
            weeks[week] = [];
        weeks[week].push({ day, count, level: heatLevel(count), inYear, week, dow, future: todayN !== undefined && n > todayN });
    }
    return { year, weekStartsOn, weeks, months, max, total, activeDays };
}
/** Render the heatmap as standalone SVG (used by the dashboard and by tests). */
function heatmapSvg(h, opts = {}) {
    const cell = opts.cell || 12;
    const gap = opts.gap || 3;
    const step = cell + gap;
    const left = 30;
    const top = 18;
    const colors = opts.colors || ['var(--sl-heat-0)', 'var(--sl-heat-1)', 'var(--sl-heat-2)', 'var(--sl-heat-3)', 'var(--sl-heat-4)'];
    const w = left + h.weeks.length * step + 4;
    const hgt = top + 7 * step + 4;
    const parts = [];
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + hgt + '" width="' + w + '" height="' + hgt + '" role="img" aria-label="' + h.year + ' shipping heatmap">');
    for (const m of h.months) {
        parts.push('<text x="' + (left + m.week * step) + '" y="11" class="sl-hm-month">' + m.label + '</text>');
    }
    const rowLabels = h.weekStartsOn === 1 ? [[0, 'Mon'], [2, 'Wed'], [4, 'Fri']] : [[1, 'Mon'], [3, 'Wed'], [5, 'Fri']];
    for (const [row, label] of rowLabels) {
        parts.push('<text x="0" y="' + (top + row * step + cell - 2) + '" class="sl-hm-dow">' + label + '</text>');
    }
    for (const col of h.weeks) {
        for (const c of col) {
            if (!c.inYear)
                continue;
            const x = left + c.week * step;
            const y = top + c.dow * step;
            const cls = 'sl-hm-cell' + (c.future ? ' sl-hm-future' : '');
            const title = c.day + ': ' + c.count + (c.count === 1 ? ' ship' : ' ships');
            parts.push('<rect class="' + cls + '" data-day="' + c.day + '" x="' + x + '" y="' + y + '" width="' + cell + '" height="' + cell + '" rx="2.5" fill="' + colors[c.level] + '"><title>' + title + '</title></rect>');
        }
    }
    parts.push('</svg>');
    return parts.join('');
}
