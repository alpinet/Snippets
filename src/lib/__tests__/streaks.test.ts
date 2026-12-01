import type { Week } from '../api';
import { streaks } from '../streaks';

const wk = (weekStart: string, status: Week['status'] = 'published', days: string[] = []): Week =>
  ({ weekStart, status, publishedAt: null, line: null, rating: null, snippets: days.map((d) => ({ happenedOn: d })) }) as unknown as Week;

test('current streak counts back from last week while this week is open', () => {
  const weeks = [wk('2026-11-23'), wk('2026-11-16'), wk('2026-11-02'), wk('2026-11-30', 'draft')];
  expect(streaks(weeks, '2026-11-30', null).current).toBe(2);
});

test('last week still open through Tuesday does not break the streak', () => {
  const weeks = [wk('2026-11-16'), wk('2026-11-09'), wk('2026-11-23', 'draft')];
  expect(streaks(weeks, '2026-11-30', '2026-11-23').current).toBe(2);
  expect(streaks(weeks, '2026-11-30', null).current).toBe(0);
});

test('this week counts once it is kept', () => {
  expect(streaks([wk('2026-11-30'), wk('2026-11-23')], '2026-11-30', null).current).toBe(2);
});

test('best streak is the longest run, and since is the first moment', () => {
  const weeks = [wk('2026-10-05', 'published', ['2026-10-06']), wk('2026-10-12'), wk('2026-10-19'), wk('2026-11-16', 'published', ['2026-11-17'])];
  const s = streaks(weeks, '2026-11-30', null);
  expect(s.best).toBe(3);
  expect(s.current).toBe(0);
  expect(s.since).toBe('2026-10-06');
});
