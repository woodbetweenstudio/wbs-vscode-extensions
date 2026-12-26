"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QUARTERS = exports.CATEGORIES = void 0;
exports.emptyData = emptyData;
exports.clampProgress = clampProgress;
exports.isCategory = isCategory;
exports.isQuarter = isQuarter;
exports.newId = newId;
exports.normalizeData = normalizeData;
const dates_1 = require("./dates");
exports.CATEGORIES = ['Code', 'Learning', 'Health/Fitness', 'Shipping', 'Career'];
exports.QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];
function emptyData() {
    return { version: 1, goals: [], ships: [] };
}
function clampProgress(n) {
    const v = typeof n === 'number' ? n : Number(n);
    if (!isFinite(v))
        return 0;
    return Math.max(0, Math.min(100, Math.round(v)));
}
function isCategory(s) {
    return typeof s === 'string' && exports.CATEGORIES.includes(s);
}
function isQuarter(s) {
    return typeof s === 'string' && exports.QUARTERS.includes(s);
}
let counter = 0;
function newId(prefix) {
    counter = (counter + 1) % 1000000;
    return prefix + '_' + Date.now().toString(36) + '_' + counter.toString(36) + Math.random().toString(36).slice(2, 6);
}
/** Defensive normalization of persisted data (never throws on corrupt input). */
function normalizeData(raw) {
    const out = emptyData();
    if (!raw || typeof raw !== 'object')
        return out;
    const r = raw;
    if (Array.isArray(r.goals)) {
        for (const g of r.goals) {
            if (!g || typeof g !== 'object' || typeof g.title !== 'string' || !g.title.trim())
                continue;
            const goal = {
                id: typeof g.id === 'string' ? g.id : newId('g'),
                title: g.title.trim(),
                progress: clampProgress(g.progress),
                archived: !!g.archived,
                createdAt: typeof g.createdAt === 'string' ? g.createdAt : new Date().toISOString(),
            };
            if (isQuarter(g.quarter))
                goal.quarter = g.quarter;
            if (isCategory(g.category))
                goal.category = g.category;
            if ((0, dates_1.isDayKey)(g.completedAt))
                goal.completedAt = g.completedAt;
            if (typeof g.objective === 'string')
                goal.objective = g.objective;
            if (typeof g.workspace === 'string')
                goal.workspace = g.workspace;
            if (Array.isArray(g.keyResults)) {
                goal.keyResults = g.keyResults
                    .filter((k) => k && typeof k.title === 'string')
                    .map((k) => ({ id: typeof k.id === 'string' ? k.id : newId('kr'), title: k.title, progress: clampProgress(k.progress) }));
            }
            out.goals.push(goal);
        }
    }
    if (Array.isArray(r.ships)) {
        for (const s of r.ships) {
            if (!s || typeof s !== 'object' || typeof s.text !== 'string' || !(0, dates_1.isDayKey)(s.day))
                continue;
            const ship = {
                id: typeof s.id === 'string' ? s.id : newId('s'),
                day: s.day,
                text: s.text,
                at: typeof s.at === 'string' ? s.at : s.day + 'T12:00:00',
                source: s.source === 'git' ? 'git' : 'manual',
            };
            if (typeof s.hash === 'string')
                ship.hash = s.hash;
            if (typeof s.workspace === 'string')
                ship.workspace = s.workspace;
            if (typeof s.workspacePath === 'string')
                ship.workspacePath = s.workspacePath;
            out.ships.push(ship);
        }
    }
    return out;
}
