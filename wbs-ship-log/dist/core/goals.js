"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.filterGoals = filterGoals;
exports.isDone = isDone;
exports.setProgress = setProgress;
exports.bumpProgress = bumpProgress;
exports.toggleDone = toggleDone;
exports.syncFromKeyResults = syncFromKeyResults;
exports.groupByQuarter = groupByQuarter;
exports.groupByCategory = groupByCategory;
exports.goalStats = goalStats;
exports.parseProgressInput = parseProgressInput;
const model_1 = require("./model");
function filterGoals(goals, f = {}) {
    return goals.filter((g) => {
        if (g.archived && !f.includeArchived)
            return false;
        if (f.quarter && f.quarter !== 'all' && g.quarter !== f.quarter)
            return false;
        if (f.category && f.category !== 'all' && g.category !== f.category)
            return false;
        if (f.status === 'open' && g.progress >= 100)
            return false;
        if (f.status === 'done' && g.progress < 100)
            return false;
        return true;
    });
}
function isDone(g) {
    return g.progress >= 100;
}
/** Set progress (clamped). Reaching 100 marks completion on today; dropping below clears it. */
function setProgress(g, progress, today) {
    const p = (0, model_1.clampProgress)(progress);
    const next = { ...g, progress: p };
    if (p >= 100)
        next.completedAt = g.completedAt || today;
    else
        delete next.completedAt;
    return next;
}
function bumpProgress(g, delta, today) {
    return setProgress(g, g.progress + delta, today);
}
function toggleDone(g, today) {
    return setProgress(g, isDone(g) ? 0 : 100, today);
}
/** If a goal has key results (Pro OKR), its progress is the average of them. */
function syncFromKeyResults(g, today) {
    if (!g.keyResults || g.keyResults.length === 0)
        return g;
    const avg = g.keyResults.reduce((a, k) => a + (0, model_1.clampProgress)(k.progress), 0) / g.keyResults.length;
    return setProgress(g, avg, today);
}
/** Group by quarter Q1–Q4, with untagged goals last under "—". */
function groupByQuarter(goals) {
    const groups = model_1.QUARTERS.map((q) => ({ key: q, goals: [] }));
    const none = { key: '—', goals: [] };
    for (const g of goals) {
        const idx = g.quarter ? model_1.QUARTERS.indexOf(g.quarter) : -1;
        if (idx >= 0)
            groups[idx].goals.push(g);
        else
            none.goals.push(g);
    }
    const out = groups.filter((x) => x.goals.length > 0);
    if (none.goals.length)
        out.push(none);
    return out;
}
function groupByCategory(goals) {
    const groups = model_1.CATEGORIES.map((c) => ({ key: c, goals: [] }));
    const none = { key: '—', goals: [] };
    for (const g of goals) {
        const idx = g.category ? model_1.CATEGORIES.indexOf(g.category) : -1;
        if (idx >= 0)
            groups[idx].goals.push(g);
        else
            none.goals.push(g);
    }
    const out = groups.filter((x) => x.goals.length > 0);
    if (none.goals.length)
        out.push(none);
    return out;
}
function goalStats(goals) {
    const active = goals.filter((g) => !g.archived);
    const byQuarter = { Q1: { total: 0, completed: 0 }, Q2: { total: 0, completed: 0 }, Q3: { total: 0, completed: 0 }, Q4: { total: 0, completed: 0 } };
    for (const g of active) {
        if (g.quarter) {
            byQuarter[g.quarter].total++;
            if (isDone(g))
                byQuarter[g.quarter].completed++;
        }
    }
    return {
        total: active.length,
        completed: active.filter(isDone).length,
        archived: goals.filter((g) => g.archived).length,
        averageProgress: active.length ? Math.round(active.reduce((a, g) => a + g.progress, 0) / active.length) : 0,
        byQuarter,
    };
}
/** Parse a progress entry like "40", "40%", "+10", "-5". Returns the new absolute progress or undefined. */
function parseProgressInput(input, current) {
    const s = input.trim().replace(/%$/, '').trim();
    if (!/^[-+]?\d+(\.\d+)?$/.test(s))
        return undefined;
    const n = Number(s);
    if (s.startsWith('+') || s.startsWith('-'))
        return (0, model_1.clampProgress)(current + n);
    return (0, model_1.clampProgress)(n);
}
