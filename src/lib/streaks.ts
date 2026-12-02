import type { Week } from './api';
import { addDays, currentWeekStart, keepableWeekStart, type ISODate } from './week';

export type Streaks = { current: number; best: number; since: ISODate | null };

/**
 * Weeks kept in a row. Weeks that can still be kept (this week, and last week through Tuesday)
 * don't break the streak; they just don't count until they're kept.
 * `since` is the day of your first moment.
 */
export function streaks(
  weeks: Week[], thisWeek: ISODate = currentWeekStart(), stillOpen: ISODate | null = keepableWeekStart(),
): Streaks {
  const kept = new Set(weeks.filter((w) => w.status === 'published').map((w) => w.weekStart));
  let ws = kept.has(thisWeek) ? thisWeek : addDays(thisWeek, -7);
  if (!kept.has(ws) && ws === stillOpen) ws = addDays(ws, -7);
  let current = 0;
  for (; kept.has(ws); ws = addDays(ws, -7)) current++;

  const sorted = [...kept].sort();
  let best = 0;
  let run = 0;
  for (let i = 0; i < sorted.length; i++) {
    run = i > 0 && addDays(sorted[i - 1], 7) === sorted[i] ? run + 1 : 1;
    best = Math.max(best, run);
  }

  const days = weeks.flatMap((w) => w.snippets.map((s) => s.happenedOn)).sort();
  return { current, best, since: days[0] ?? null };
}
