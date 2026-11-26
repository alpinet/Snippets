import { DemoApi } from '../api/demo';
import type { MyManifest } from '../api/myPhotos';
import { addDays, currentWeekStart } from '../week';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories must be synchronous
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../api/supabase', () => ({}));

const manifest: MyManifest = {
  profile: { displayName: 'Sam', username: 'sam' },
  people: [{ id: 'mom', displayName: 'Mom' }],
  moments: [
    { photos: [{ file: 'a.jpg', width: 900, height: 1200 }], date: '2026-09-02', title: 'Beach', reflection: 'Warm.', kind: 'adventure', tagged: ['mom', 'nobody'] },
    { photos: [], date: '2026-09-09', title: 'Quiet night', reflection: '', kind: 'quiet', tagged: [], private: true },
    { photos: [{ file: 'b.jpg', width: 900, height: 1200 }], date: '2026-10-01', title: 'Not yet', reflection: '', kind: null, tagged: [] },
  ],
  weeks: [{ date: '2026-09-03', rating: 5, line: 'Sun and family.' }],
  notes: [{ title: 'Beach', body: 'Still think about it.', daysAfter: 10 }],
  picks: ['Beach'],
};
jest.mock('../api/myPhotos', () => ({
  MINE_PREFIX: 'mine:',
  myManifest: () => manifest,
  resolveMine: (url: string) => `resolved/${url.slice(5)}`,
}));

beforeEach(() => jest.useFakeTimers({ advanceTimers: true, now: new Date('2026-09-30T12:00:00') }));
afterEach(() => jest.useRealTimers());

test('"My photos" swaps in your own moments, dated by when the photos were taken', async () => {
  const api = new DemoApi();
  await api.reset('mine');
  await api.signInWithEmail('a@b.co', 'secret1');
  expect(await api.photoSet()).toBe('mine');
  expect((await api.me()).displayName).toBe('Sam');

  const archive = await api.myArchive();
  const moments = archive.flatMap((w) => w.snippets);
  // Future-dated moments are left out; nothing from the stock sample set remains.
  expect(moments.map((s) => s.title).sort()).toEqual(['Beach', 'Quiet night']);

  const beach = moments.find((s) => s.title === 'Beach')!;
  expect(beach.weekStart).toBe('2026-08-31');
  expect(beach.media[0].url).toBe('resolved/a.jpg');
  expect(beach.tagged.map((p) => p.displayName)).toEqual(['Mom']);
  expect(beach.notes[0].body).toBe('Still think about it.');

  const week = archive.find((w) => w.weekStart === '2026-08-31')!;
  expect(week.status).toBe('published');
  expect(week).toMatchObject({ rating: 5, line: 'Sun and family.' });
  expect(moments.find((s) => s.title === 'Quiet night')!.visibility).toBe('private');

  // Friends' sample weeks are still there, and Mom is a friend you can tag.
  expect((await api.friends()).map((f) => f.displayName)).toContain('Mom');
  expect((await api.friendsWeek(addDays(currentWeekStart(), -7))).length).toBeGreaterThan(0);

  // Reset keeps the set you're on; switching back restores the stock sample.
  await api.reset();
  expect(await api.photoSet()).toBe('mine');
  await api.reset('sample');
  expect(await api.photoSet()).toBe('sample');
  expect((await api.myArchive()).flatMap((w) => w.snippets).some((s) => s.title === 'Beach')).toBe(false);
});
