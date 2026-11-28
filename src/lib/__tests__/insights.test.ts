import type { MomentKind, Week, WeekRating } from '../api/types';
import { weekInsights } from '../insights';
import { addDays } from '../week';

const sarah = { id: 'sarah', username: 'sarah', displayName: 'Sarah', avatarUrl: null };
const start = '2026-06-01';
let n = 0;
function week(rating: WeekRating, line: string, opts: { sarah?: boolean; kind?: MomentKind } = {}): Week {
  const weekStart = addDays(start, 7 * n++);
  return {
    weekStart, status: 'published', publishedAt: null, line, rating,
    snippets: [{
      id: weekStart, userId: 'me', weekStart, happenedOn: weekStart, title: '', reflection: '', visibility: 'private',
      kinds: opts.kind ? [opts.kind] : [], tagged: opts.sarah ? [sarah] : [], notes: [], media: [], reactions: [], comments: [],
      createdAt: `${weekStart}T12:00:00Z`,
    }],
  };
}

beforeEach(() => { n = 0; });

test('waits for enough rated weeks', () => {
  const r = weekInsights([week(5, 'great'), week(4, 'good'), week(2, 'meh')]);
  expect(r.ready).toBe(false);
  expect(r.needed).toBe(3);
});

test('finds who, what and which words go with good weeks', () => {
  const weeks = [
    week(5, 'Long walks outside with old friends.', { sarah: true, kind: 'first_time' }),
    week(4, 'Walks every morning.', { sarah: true }),
    week(4, 'Outside a lot, good food.', { sarah: true, kind: 'first_time' }),
    week(2, 'Work ate everything.'),
    week(3, 'Busy at work, but okay.', { kind: 'first_time' }),
    week(4, 'Cooked with friends.'),
    week(1, 'Tired from work.'),
  ];
  const r = weekInsights(weeks);
  expect(r.ready).toBe(true);
  expect(r.patterns.map((p) => p.text)).toContain('Sarah was there in 3 of your 4 good weeks.');
  expect(r.patterns.find((p) => p.id === 'person-sarah')?.weekStarts).toHaveLength(3);
  expect(r.words.map((w) => w.word)).toEqual(expect.arrayContaining(['walks', 'outside', 'friends']));
  expect(r.words.map((w) => w.word)).not.toContain('work');
});

test('says nothing when there is no real difference', () => {
  const r = weekInsights([
    week(5, 'nice', { sarah: true }), week(4, 'nice'), week(4, 'nice', { sarah: true }),
    week(2, 'nice', { sarah: true }), week(3, 'nice'), week(2, 'nice', { sarah: true }),
  ]);
  expect(r.ready).toBe(true);
  expect(r.patterns.some((p) => p.id === 'person-sarah')).toBe(false);
  expect(r.words).toEqual([]);
});

test('notices when a low week is followed by a better one', () => {
  const r = weekInsights([
    week(4, 'a'), week(5, 'b'), week(2, 'c'), week(4, 'd'), week(1, 'e'), week(3, 'f'), week(4, 'g'),
  ]);
  expect(r.patterns.find((p) => p.id === 'after-low')?.text)
    .toBe('After a low or hard week, the next one was better 2 of 2 times.');
});
