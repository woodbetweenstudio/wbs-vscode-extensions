"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CSV_HEADER = void 0;
exports.csvField = csvField;
exports.toCsv = toCsv;
exports.toMarkdown = toMarkdown;
exports.weeklyReport = weeklyReport;
const stats_1 = require("./stats");
exports.CSV_HEADER = ['date', 'start', 'end', 'phase', 'preset', 'goal', 'project', 'planned_minutes', 'actual_minutes', 'completed'];
/** RFC 4180: quote fields containing comma, double quote, CR or LF; double embedded quotes. */
function csvField(value) {
    const s = String(value);
    if (/[",\r\n]/.test(s))
        return '"' + s.replace(/"/g, '""') + '"';
    return s;
}
function hhmm(ms) {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
function toCsv(sessions) {
    const rows = [exports.CSV_HEADER.join(',')];
    for (const s of sessions) {
        rows.push([s.day, hhmm(s.start), hhmm(s.end), s.phase, s.preset, s.goal, s.project, s.plannedMin, s.actualMin, s.completed ? 'yes' : 'no']
            .map(csvField)
            .join(','));
    }
    return rows.join('\r\n') + '\r\n';
}
function mdCell(s) {
    return s.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}
function fmtMin(n) {
    const r = Math.round(n * 10) / 10;
    return Number.isInteger(r) ? String(r) : r.toFixed(1);
}
function toMarkdown(sessions, opts) {
    const daily = (0, stats_1.dailyMinutes)(sessions);
    const totalMin = (0, stats_1.focusSessions)(sessions).reduce((a, s) => a + s.actualMin, 0);
    const lines = [];
    lines.push('# Focus Cadence — Focus Log', '');
    lines.push(`Exported ${opts.today} · Wood Between Studio`, '');
    lines.push('| Summary | Value |', '| --- | ---: |');
    lines.push(`| Total focus minutes | ${fmtMin(totalMin)} |`);
    lines.push(`| Total focus hours | ${(Math.round((totalMin / 60) * 100) / 100).toFixed(2)} |`);
    lines.push(`| Focus sessions completed | ${(0, stats_1.completedCount)(sessions)} |`);
    lines.push(`| Days logged | ${daily.size} |`);
    lines.push(`| Current streak (goal ${opts.targetMin} min/day) | ${(0, stats_1.currentStreak)(sessions, opts.targetMin, opts.today)} |`);
    lines.push(`| 2027 season hours | ${(0, stats_1.seasonHours)(sessions).toFixed(2)} |`, '');
    const projects = (0, stats_1.byProject)(sessions);
    if (projects.length) {
        lines.push('## Focus by project', '', '| Project | Minutes | Sessions | Share |', '| --- | ---: | ---: | ---: |');
        for (const p of projects)
            lines.push(`| ${mdCell(p.project)} | ${fmtMin(p.minutes)} | ${p.sessions} | ${p.share}% |`);
        lines.push('');
    }
    lines.push('## Sessions', '');
    if (!sessions.length) {
        lines.push('_No sessions logged yet._', '');
    }
    else {
        lines.push('| Date | Start | End | Phase | Preset | Goal | Project | Minutes | Completed |');
        lines.push('| --- | --- | --- | --- | --- | --- | --- | ---: | --- |');
        for (const s of sessions) {
            lines.push(`| ${s.day} | ${hhmm(s.start)} | ${hhmm(s.end)} | ${s.phase} | ${mdCell(s.preset)} | ${mdCell(s.goal)} | ${mdCell(s.project)} | ${fmtMin(s.actualMin)} | ${s.completed ? 'yes' : 'partial'} |`);
        }
        lines.push('');
    }
    return lines.join('\n');
}
function weeklyReport(sessions, opts) {
    const monday = (0, stats_1.weekStart)(opts.day);
    const sunday = (0, stats_1.addDays)(monday, 6);
    const week = sessions.filter((s) => (0, stats_1.inWeek)(s, monday));
    const focus = (0, stats_1.focusSessions)(week);
    const daily = (0, stats_1.dailyMinutes)(week);
    const total = focus.reduce((a, s) => a + s.actualMin, 0);
    const daysMet = [...daily.values()].filter((m) => m >= opts.targetMin).length;
    const lines = [];
    lines.push(`# Focus Cadence — Weekly Focus Report`, '');
    lines.push(`Week of ${monday} to ${sunday} · Wood Between Studio`, '');
    lines.push('| Metric | Value |', '| --- | ---: |');
    lines.push(`| Focus minutes | ${fmtMin(total)} (${(Math.round((total / 60) * 10) / 10).toFixed(1)} h) |`);
    lines.push(`| Focus sessions completed | ${(0, stats_1.completedCount)(week)} |`);
    lines.push(`| Days meeting the ${opts.targetMin} min daily goal | ${daysMet} / 7 |`);
    lines.push(`| Streak at end of week | ${(0, stats_1.currentStreak)(sessions, opts.targetMin, sunday)} |`, '');
    lines.push('## Daily', '', '| Day | Minutes | Goal met |', '| --- | ---: | --- |');
    for (let i = 0; i < 7; i++) {
        const d = (0, stats_1.addDays)(monday, i);
        const m = daily.get(d) || 0;
        lines.push(`| ${d} | ${fmtMin(m)} | ${m >= opts.targetMin ? 'yes' : 'no'} |`);
    }
    lines.push('');
    const projects = (0, stats_1.byProject)(week);
    lines.push('## By project', '');
    if (projects.length) {
        lines.push('| Project | Minutes | Sessions | Share |', '| --- | ---: | ---: | ---: |');
        for (const p of projects)
            lines.push(`| ${mdCell(p.project)} | ${fmtMin(p.minutes)} | ${p.sessions} | ${p.share}% |`);
    }
    else {
        lines.push('_No focus sessions this week._');
    }
    lines.push('');
    if (opts.budgets && Object.keys(opts.budgets).length) {
        const rows = (0, stats_1.weeklyBudgets)(sessions, opts.budgets, monday);
        if (rows.length) {
            lines.push('## Weekly project budgets', '', '| Project | Target (min) | Actual (min) | Progress |', '| --- | ---: | ---: | ---: |');
            for (const r of rows)
                lines.push(`| ${mdCell(r.project)} | ${r.targetMin} | ${fmtMin(r.actualMin)} | ${r.pct}% |`);
            lines.push('');
        }
    }
    const goals = new Map();
    for (const s of focus)
        if (s.goal)
            goals.set(s.goal, (goals.get(s.goal) || 0) + s.actualMin);
    if (goals.size) {
        lines.push('## Goals worked on', '');
        for (const [g, m] of [...goals.entries()].sort((a, b) => b[1] - a[1]))
            lines.push(`- ${mdCell(g)} — ${fmtMin(m)} min`);
        lines.push('');
    }
    return lines.join('\n');
}
