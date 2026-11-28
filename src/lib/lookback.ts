// Lookback rituals, as plain functions over your archive. No counts to beat, no streaks.
import {
  MOMENT_KINDS, kindThread, type MomentKind, type MonthPicks, type Profile, type Snippet, type Week, type WeekRating,
} from './api/types';
import { addDays, dayIndex, monthKey, parseISODate, toISODate, weekStartOf, type ISODate } from './week';

export type Thread = { kind: MomentKind; title: string; snippets: Snippet[] };

/**
 * "Your firsts this year", "Small joys this year"… one per kind you've used this year, newest moments first.
 * Built-in kinds come first in their usual order, then your own kinds, the most used first.
 */
export function threadsForYear(snippets: Snippet[], year: number): Thread[] {
  const thisYear = snippets
    .filter((s) => s.kinds.length && parseISODate(s.happenedOn).getFullYear() === year)
    .sort((a, b) => b.happenedOn.localeCompare(a.happenedOn));
  const thread = (kind: MomentKind): Thread => ({
    kind,
    title: `${kindThread(kind)} this year`,
    // A moment that's two kinds shows up in both threads.
    snippets: thisYear.filter((s) => s.kinds.includes(kind)),
  });
  const builtins = MOMENT_KINDS.map(({ kind }) => thread(kind));
  const custom = [...new Set(thisYear.flatMap((s) => s.kinds))]
    .filter((k) => !MOMENT_KINDS.some((m) => m.kind === k))
    .map(thread)
    .sort((a, b) => b.snippets.length - a.snippets.length);
  return [...builtins, ...custom].filter((t) => t.snippets.length > 0);
}

export type PersonThread = { person: Profile; snippets: Snippet[] };

/** "Your people this year": everyone you tagged, the friends you shared the most moments with first. */
export function peopleForYear(snippets: Snippet[], year: number): PersonThread[] {
  const byId = new Map<string, PersonThread>();
  const sorted = [...snippets]
    .filter((s) => parseISODate(s.happenedOn).getFullYear() === year)
    .sort((a, b) => b.happenedOn.localeCompare(a.happenedOn));
  for (const s of sorted) {
    for (const p of s.tagged ?? []) {
      if (!byId.has(p.id)) byId.set(p.id, { person: p, snippets: [] });
      byId.get(p.id)!.snippets.push(s);
    }
  }
  // Map keeps first-seen order, so ties go to whoever you were with most recently.
  return [...byId.values()].sort((a, b) => b.snippets.length - a.snippets.length);
}

export type YearWeek = { weekStart: ISODate; week?: Week; rating: WeekRating | null; future: boolean };

/**
 * Every week of `year` (weeks that start in it), oldest first, with how you rated the ones you kept.
 * `counts` is how many weeks got each rating. The week in progress counts as future until it's kept.
 */
export function yearInWeeks(weeks: Week[], year: number, today: ISODate) {
  const byStart = new Map(weeks.map((w) => [w.weekStart, w]));
  let ws = weekStartOf(`${year}-01-01`);
  if (parseISODate(ws).getFullYear() < year) ws = addDays(ws, 7);
  const out: YearWeek[] = [];
  const counts: Record<WeekRating, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const current = weekStartOf(today);
  for (; parseISODate(ws).getFullYear() === year; ws = addDays(ws, 7)) {
    const week = byStart.get(ws);
    const kept = week && week.status !== 'draft';
    const rating = kept ? week.rating : null;
    if (rating) counts[rating] += 1;
    out.push({ weekStart: ws, week, rating, future: ws > current || (ws === current && !kept) });
  }
  return { weeks: out, counts };
}

/** The last Sunday of the month that `month` ("YYYY-MM") names. */
export function lastSundayOfMonth(month: string): ISODate {
  const [y, m] = month.split('-').map(Number);
  const last = toISODate(new Date(y, m, 0));
  return addDays(last, -((dayIndex(last) + 1) % 7));
}

/**
 * "Which moment stood out this month?" Asked from the month's last Sunday onwards, for this month
 * or the one before, never for older months. Needs at least two moments to choose between.
 */
export function monthToPick(
  snippets: Snippet[], picks: MonthPicks, today: ISODate,
): { month: string; snippets: Snippet[] } | null {
  const current = monthKey(today);
  const previous = monthKey(addDays(`${current}-01`, -1));
  for (const month of [current, previous]) {
    if (month === current && today < lastSundayOfMonth(month)) continue;
    if (picks[month]) continue;
    const inMonth = snippets
      .filter((s) => monthKey(s.happenedOn) === month && s.happenedOn <= today)
      .sort((a, b) => a.happenedOn.localeCompare(b.happenedOn));
    if (inMonth.length >= 2) return { month, snippets: inMonth };
  }
  return null;
}

/** A moment from around this time last year (within ten days), if you kept one. */
export function aroundLastYear(snippets: Snippet[], today: ISODate): Snippet | undefined {
  const d = parseISODate(today);
  d.setFullYear(d.getFullYear() - 1);
  const target = toISODate(d);
  const lo = addDays(target, -10);
  const hi = addDays(target, 10);
  const dist = (s: Snippet) => Math.abs(parseISODate(s.happenedOn).getTime() - d.getTime());
  return snippets
    .filter((s) => s.happenedOn >= lo && s.happenedOn <= hi)
    .sort((a, b) => dist(a) - dist(b))[0];
}

/** "Mar 3, 2026 · a year later" style label for when a looking-back note was written. */
export function noteAge(happenedOn: ISODate, writtenOn: ISODate): string {
  const days = Math.round((parseISODate(writtenOn).getTime() - parseISODate(happenedOn).getTime()) / 86_400_000);
  if (days < 1) return 'the same day';
  if (days < 7) return days === 1 ? 'a day later' : `${days} days later`;
  if (days < 30) return Math.round(days / 7) === 1 ? 'a week later' : `${Math.round(days / 7)} weeks later`;
  if (days < 365) return Math.round(days / 30.4) <= 1 ? 'a month later' : `${Math.round(days / 30.4)} months later`;
  const years = Math.floor(days / 365);
  return years === 1 ? 'a year later' : `${years} years later`;
}
