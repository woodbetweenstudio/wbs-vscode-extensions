"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GIT_FORMAT = void 0;
exports.parseGitLog = parseGitLog;
exports.selectCommitsForDay = selectCommitsForDay;
exports.gitLogArgs = gitLogArgs;
const dates_1 = require("./dates");
/** Field separator used in the git format string (unit separator, never in subjects). */
exports.GIT_FORMAT = '%H%x1f%aI%x1f%ae%x1f%s';
/**
 * Parse the output of: git log --pretty=format:%H%x1f%aI%x1f%ae%x1f%s
 * Also accepts a plain "git log --oneline" style "abc1234 subject" line as a fallback;
 * then the day is unknown and the commit is skipped unless fallbackDay is given.
 */
function parseGitLog(output, fallbackDay) {
    const out = [];
    if (!output)
        return out;
    for (const line of output.split(/\r?\n/)) {
        if (!line.trim())
            continue;
        const parts = line.split('\x1f');
        if (parts.length >= 4) {
            const [hash, iso, email, ...rest] = parts;
            const subject = rest.join(' ').trim();
            const day = (0, dates_1.localDayOfIso)(iso.trim());
            if (!/^[0-9a-f]{7,64}$/i.test(hash.trim()) || !day)
                continue;
            out.push({
                hash: hash.trim(),
                shortHash: hash.trim().slice(0, 7),
                authorDate: iso.trim(),
                authorEmail: email.trim(),
                subject,
                day,
                time: (0, dates_1.localTimeOfIso)(iso.trim()),
            });
            continue;
        }
        const m = /^([0-9a-f]{7,64})\s+(.*)$/i.exec(line.trim());
        if (m && fallbackDay) {
            out.push({ hash: m[1], shortHash: m[1].slice(0, 7), authorDate: '', authorEmail: '', subject: m[2].trim(), day: fallbackDay, time: '' });
        }
    }
    return out;
}
/** Commits that belong to the day, match the author filter, and are not imported yet. */
function selectCommitsForDay(commits, opts) {
    const existing = new Set(Array.from(opts.existingHashes || [], (h) => h.toLowerCase()));
    const email = (opts.authorEmail || '').trim().toLowerCase();
    const seen = new Set();
    const out = [];
    for (const c of commits) {
        if (c.day !== opts.day)
            continue;
        if (email && c.authorEmail.toLowerCase() !== email)
            continue;
        const h = c.hash.toLowerCase();
        if (existing.has(h) || existing.has(c.shortHash.toLowerCase()))
            continue;
        if (seen.has(h))
            continue;
        seen.add(h);
        out.push(c);
    }
    return out;
}
/**
 * Arguments for git log. We deliberately do NOT use --since: git stops walking history at the first
 * commit older than the cutoff, so a back-dated or rebased HEAD commit would hide newer commits.
 * Instead read the most recent commits and filter by local author day in selectCommitsForDay.
 */
function gitLogArgs(limit = 500) {
    return ['log', '--no-merges', '-n', String(limit), '--date=iso-strict', '--pretty=format:' + exports.GIT_FORMAT];
}
