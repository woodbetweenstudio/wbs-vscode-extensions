"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.countsByDay = void 0;
exports.recapRange = recapRange;
exports.buildRecap = buildRecap;
exports.recapToMarkdown = recapToMarkdown;
exports.recapToJson = recapToJson;
exports.renderRecap = renderRecap;
exports.recapFileName = recapFileName;
const dates_1 = require("./dates");
const streaks_1 = require("./streaks");
Object.defineProperty(exports, "countsByDay", { enumerable: true, get: function () { return streaks_1.countsByDay; } });
const goals_1 = require("./goals");
const BT = String.fromCharCode(96);
function recapRange(scope, today, year = 2027) {
    if (scope === 'week') {
        const from = (0, dates_1.startOfIsoWeek)(today);
        const to = (0, dates_1.addDays)(from, 6);
        const w = (0, dates_1.isoWeek)(today);
        return { from, to, label: 'Week ' + w.week + ', ' + w.year + ' (' + from + ' to ' + to + ')' };
    }
    return { from: year + '-01-01', to: year + '-12-31', label: String(year) };
}
function buildRecap(data, scope, today, opts = {}, year = 2027) {
    const range = recapRange(scope, today, year);
    const inRange = data.ships.filter((s) => s.day >= range.from && s.day <= range.to);
    const byDay = new Map();
    for (const s of inRange) {
        if (!byDay.has(s.day))
            byDay.set(s.day, []);
        byDay.get(s.day).push(s);
    }
    const days = Array.from(byDay.keys()).sort().map((day) => ({
        day,
        ships: byDay.get(day).slice().sort((a, b) => a.at.localeCompare(b.at)).map((s) => {
            const o = { text: s.text, source: s.source };
            if (s.hash)
                o.hash = s.hash.slice(0, 7);
            if (opts.includeWorkspace && s.workspace)
                o.workspace = s.workspace;
            return o;
        }),
    }));
    const gs = (0, goals_1.goalStats)(data.goals);
    const goals = data.goals.filter((g) => !g.archived).map((g) => {
        const o = { title: g.title, progress: g.progress, done: (0, goals_1.isDone)(g) };
        if (g.quarter)
            o.quarter = g.quarter;
        if (g.category)
            o.category = g.category;
        if (g.objective)
            o.objective = g.objective;
        return o;
    });
    const recap = {
        title: scope === 'week' ? 'Ship Log — Weekly Recap, ' + range.label : 'Ship Log ' + year + ' — Year Recap',
        scope,
        range,
        generatedOn: today,
        summary: {
            totalShips: inRange.length,
            activeDays: (0, streaks_1.activeDays)(inRange).size,
            currentStreak: (0, streaks_1.currentStreak)((0, streaks_1.activeDays)(data.ships), today),
            longestStreakInRange: (0, streaks_1.longestStreakInRange)((0, streaks_1.activeDays)(inRange), range.from, range.to),
            goalsTotal: gs.total,
            goalsCompleted: gs.completed,
            averageGoalProgress: gs.averageProgress,
        },
        days,
        goals,
    };
    if (opts.includeWorkspace) {
        const bw = {};
        for (const s of inRange) {
            const k = s.workspace || '(no workspace)';
            bw[k] = (bw[k] || 0) + 1;
        }
        recap.byWorkspace = bw;
    }
    return recap;
}
function mdEscape(s) {
    return s.replace(/([\\*_\[\]<>|])/g, '\\$1').replace(new RegExp(BT, 'g'), '\\' + BT);
}
function bar(p, width = 10) {
    const filled = Math.round((p / 100) * width);
    return '█'.repeat(filled) + '░'.repeat(width - filled);
}
function recapToMarkdown(r) {
    const L = [];
    L.push('# ' + r.title, '');
    L.push('_Generated ' + (0, dates_1.prettyDay)(r.generatedOn) + ' by Ship Log 2027 (Wood Between Studio). All data stays on your machine._', '');
    L.push('## Summary', '');
    L.push('| Metric | Value |', '| --- | --- |');
    L.push('| Ships logged | ' + r.summary.totalShips + ' |');
    L.push('| Active shipping days | ' + r.summary.activeDays + ' |');
    L.push('| Current streak | ' + r.summary.currentStreak + ' days |');
    L.push('| Longest streak in range | ' + r.summary.longestStreakInRange + ' days |');
    L.push('| Goals completed | ' + r.summary.goalsCompleted + ' / ' + r.summary.goalsTotal + ' |');
    L.push('| Average goal progress | ' + r.summary.averageGoalProgress + '% |', '');
    if (r.byWorkspace) {
        L.push('## By workspace', '');
        for (const [k, v] of Object.entries(r.byWorkspace).sort((a, b) => b[1] - a[1]))
            L.push('- ' + mdEscape(k) + ': ' + v);
        L.push('');
    }
    L.push('## Goals', '');
    if (!r.goals.length)
        L.push('_No goals yet._');
    for (const g of r.goals) {
        const tags = [g.quarter, g.category].filter(Boolean).join(', ');
        L.push('- [' + (g.done ? 'x' : ' ') + '] ' + mdEscape(g.title) + ' — ' + BT + bar(g.progress) + BT + ' ' + g.progress + '%' + (tags ? ' _(' + tags + ')_' : '') + (g.objective ? ' · Objective: ' + mdEscape(g.objective) : ''));
    }
    L.push('', '## Ship log', '');
    if (!r.days.length)
        L.push('_Nothing logged in this range yet._');
    for (const d of r.days) {
        L.push('### ' + (0, dates_1.prettyDay)(d.day), '');
        for (const s of d.ships) {
            L.push('- ' + mdEscape(s.text) + (s.hash ? ' (' + BT + s.hash + BT + ')' : '') + (s.workspace ? ' · ' + mdEscape(s.workspace) : ''));
        }
        L.push('');
    }
    return L.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}
function recapToJson(r) {
    return JSON.stringify(r, null, 2) + '\n';
}
function renderRecap(r, format) {
    return format === 'json' ? recapToJson(r) : recapToMarkdown(r);
}
function recapFileName(r, format) {
    const ext = format === 'json' ? 'json' : 'md';
    if (r.scope === 'week') {
        const w = (0, dates_1.isoWeek)(r.range.from);
        return 'ship-log-' + w.year + '-W' + String(w.week).padStart(2, '0') + '.' + ext;
    }
    return 'ship-log-' + r.range.from.slice(0, 4) + '-recap.' + ext;
}
