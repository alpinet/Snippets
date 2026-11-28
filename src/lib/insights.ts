// "What makes a good week": plain patterns over your own rated weeks, worked out on the device.
// No AI, no scores: a sentence is only shown when the difference is clear and there's enough to back it.
import { kindLabel, type MomentKind, type Week } from './api/types';
import { addDays } from './week';

export type Insight = { id: string; text: string; weekStarts: string[] };
export type WordInsight = { word: string; weekStarts: string[] };
export type WeekInsights = {
  /** Enough rated weeks to say anything. */
  ready: boolean;
  /** How many more rated weeks before patterns show. */
  needed: number;
  patterns: Insight[];
  /** Words you used more about good weeks than other weeks. */
  words: WordInsight[];
};

const MIN_RATED = 6;
const MIN_GOOD = 3;
/** Share of good weeks minus share of other weeks: how much more often something shows up in good weeks. */
const MIN_LIFT = 0.25;

const STOPWORDS = new Set(
  ('the and but for with was were are this that then than what when where who how its it\'s our out all any '
    + 'just got get had has have not too very really much more most some lot lots from into onto over under '
    + 'about after before again also even ever every still yet been being did does doing done one two week '
    + 'weeks day days time thing things kind bit back off only own same such them they their there here you '
    + 'your mine my me myself can could would should will shall may might must let lets make made felt feel '
    // Rating words say how the week was, not what made it so.
    + 'good great okay fine nice bad hard low better best worse wanted').split(' '),
);

function words(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[’]/g, "'")
      .split(/[^a-z']+/)
      .map((w) => w.replace(/^'+|'+$/g, ''))
      .filter((w) => w.length >= 3 && !STOPWORDS.has(w)),
  );
}

const share = (n: number, of: number) => (of ? n / of : 0);
const list = (weeks: Week[]) => weeks.map((w) => w.weekStart).sort((a, b) => b.localeCompare(a));
const kindPhrase = (k: MomentKind) => `“${kindLabel(k)}” moments`;

export function weekInsights(all: Week[]): WeekInsights {
  const rated = all.filter((w) => w.status !== 'draft' && w.rating);
  const good = rated.filter((w) => w.rating! >= 4);
  const rest = rated.filter((w) => w.rating! <= 3);
  const needed = Math.max(0, MIN_RATED - rated.length);
  if (needed || good.length < MIN_GOOD || !rest.length) {
    return { ready: false, needed: Math.max(needed, MIN_GOOD - good.length, rest.length ? 0 : 1), patterns: [], words: [] };
  }

  const candidates: (Insight & { lift: number })[] = [];
  const consider = (id: string, has: (w: Week) => boolean, text: (n: number) => string) => {
    const inGood = good.filter(has);
    const inRest = rest.filter(has);
    const lift = share(inGood.length, good.length) - share(inRest.length, rest.length);
    if (inGood.length >= 2 && share(inGood.length, good.length) >= 0.4 && lift >= MIN_LIFT) {
      candidates.push({ id, text: text(inGood.length), weekStarts: list(inGood), lift });
    }
  };

  // Who was there.
  const people = new Map<string, string>();
  for (const w of rated) for (const s of w.snippets) for (const p of s.tagged ?? []) people.set(p.id, p.displayName);
  for (const [id, name] of people) {
    consider(
      `person-${id}`,
      (w) => w.snippets.some((s) => s.tagged?.some((p) => p.id === id)),
      (n) => `${name} was there in ${n} of your ${good.length} good weeks.`,
    );
  }
  // What kind of moments.
  // Built-in or your own: every kind you used in a rated week.
  const kinds = new Set<MomentKind>();
  for (const w of rated) for (const s of w.snippets) for (const k of s.kinds) kinds.add(k);
  for (const kind of kinds) {
    consider(
      `kind-${kind}`,
      (w) => w.snippets.some((s) => s.kinds.includes(kind)),
      (n) => `${kindPhrase(kind)} came up in ${n} of your ${good.length} good weeks.`,
    );
  }
  // Sharing with friends.
  consider(
    'shared',
    (w) => w.snippets.some((s) => s.visibility === 'friends'),
    (n) => `You shared moments with friends in ${n} of your ${good.length} good weeks.`,
  );

  const patterns: Insight[] = candidates
    .sort((a, b) => b.lift - a.lift)
    .slice(0, 3)
    .map(({ lift: _lift, ...i }) => i);

  // After a low or hard week, was the next one better?
  const byStart = new Map(rated.map((w) => [w.weekStart, w]));
  const lows = rated.filter((w) => w.rating! <= 2);
  const pairs = lows
    .map((w) => [w, byStart.get(addDays(w.weekStart, 7))] as const)
    .filter((p): p is readonly [Week, Week] => !!p[1]);
  const better = pairs.filter(([w, next]) => next.rating! > w.rating!).map(([, next]) => next);
  if (pairs.length >= 2 && better.length >= Math.ceil(pairs.length / 2)) {
    patterns.push({
      id: 'after-low',
      text: `After a low or hard week, the next one was better ${better.length} of ${pairs.length} times.`,
      weekStarts: list(better),
    });
  }

  // Your own words: in more good weeks than other weeks, by share.
  const goodWords = good.map((w) => ({ w, set: words(w.line ?? '') }));
  const restWords = rest.map((w) => words(w.line ?? ''));
  const counts = new Map<string, Week[]>();
  for (const { w, set } of goodWords) for (const word of set) counts.set(word, [...(counts.get(word) ?? []), w]);
  const wordsOut = [...counts.entries()]
    .map(([word, weeks]) => ({
      word,
      weeks,
      lift: share(weeks.length, good.length) - share(restWords.filter((s) => s.has(word)).length, rest.length),
    }))
    .filter((x) => x.weeks.length >= 2 && x.lift > 0)
    .sort((a, b) => b.lift - a.lift || a.word.localeCompare(b.word))
    .slice(0, 5)
    .map(({ word, weeks }) => ({ word, weekStarts: list(weeks) }));

  return { ready: true, needed: 0, patterns, words: wordsOut };
}
