import { DayKey, localDayOfIso, localTimeOfIso } from './dates';

export interface GitCommit {
  hash: string;
  shortHash: string;
  authorDate: string; // ISO with offset, as git %aI prints it
  authorEmail: string;
  subject: string;
  day: DayKey; // local day of the author date
  time: string; // local HH:MM
}

/** Field separator used in the git format string (unit separator, never in subjects). */
export const GIT_FORMAT = '%H%x1f%aI%x1f%ae%x1f%s';

/**
 * Parse the output of: git log --pretty=format:%H%x1f%aI%x1f%ae%x1f%s
 * Also accepts a plain "git log --oneline" style "abc1234 subject" line as a fallback;
 * then the day is unknown and the commit is skipped unless fallbackDay is given.
 */
export function parseGitLog(output: string, fallbackDay?: DayKey): GitCommit[] {
  const out: GitCommit[] = [];
  if (!output) return out;
  for (const line of output.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const parts = line.split('\x1f');
    if (parts.length >= 4) {
      const [hash, iso, email, ...rest] = parts;
      const subject = rest.join(' ').trim();
      const day = localDayOfIso(iso.trim());
      if (!/^[0-9a-f]{7,64}$/i.test(hash.trim()) || !day) continue;
      out.push({
        hash: hash.trim(),
        shortHash: hash.trim().slice(0, 7),
        authorDate: iso.trim(),
        authorEmail: email.trim(),
        subject,
        day,
        time: localTimeOfIso(iso.trim()),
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

export interface ImportOptions {
  day: DayKey;
  /** Only commits by this author email (case-insensitive). Empty = everyone. */
  authorEmail?: string;
  /** Hashes already imported (full or short). */
  existingHashes?: Iterable<string>;
}

/** Commits that belong to the day, match the author filter, and are not imported yet. */
export function selectCommitsForDay(commits: readonly GitCommit[], opts: ImportOptions): GitCommit[] {
  const existing = new Set(Array.from(opts.existingHashes || [], (h) => h.toLowerCase()));
  const email = (opts.authorEmail || '').trim().toLowerCase();
  const seen = new Set<string>();
  const out: GitCommit[] = [];
  for (const c of commits) {
    if (c.day !== opts.day) continue;
    if (email && c.authorEmail.toLowerCase() !== email) continue;
    const h = c.hash.toLowerCase();
    if (existing.has(h) || existing.has(c.shortHash.toLowerCase())) continue;
    if (seen.has(h)) continue;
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
export function gitLogArgs(limit = 500): string[] {
  return ['log', '--no-merges', '-n', String(limit), '--date=iso-strict', '--pretty=format:' + GIT_FORMAT];
}
