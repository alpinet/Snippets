import { api, type MediaItem } from './api';
import { streaks } from './streaks';
import { formatWeekRange, type ISODate } from './week';

/** The few moments worth a small celebration. */
export type Celebration =
  | { type: 'moment'; cover?: MediaItem; subtitle: string }
  | { type: 'week'; subtitle: string; streak: number }
  | { type: 'unlock'; title: string; subtitle: string; covers: MediaItem[] };

type Listener = (c: Celebration) => void;
const listeners = new Set<Listener>();

/** Play a celebration over whatever screen is showing. Fire and forget. */
export function celebrate(c: Celebration) {
  listeners.forEach((l) => l(c));
}

export function onCelebrate(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** "Your week is kept", with the streak as it stands now that it's kept. */
export async function celebrateWeekKept(weekStart: ISODate, moments: number) {
  const archive = await api.myArchive().catch(() => []);
  celebrate({
    type: 'week',
    subtitle: `${formatWeekRange(weekStart)} · ${moments} ${moments === 1 ? 'moment' : 'moments'}`,
    streak: streaks(archive).current,
  });
}

/** After keeping a week from Friends: open the envelope on what they shared, or just mark the week kept. */
export async function celebrateWeeksOpened(weekStart: ISODate, myMoments: number) {
  const week = await api.friendsWeek(weekStart).catch(() => []);
  const open = week.filter((f) => f.unlocked && f.snippets.length);
  if (!open.length) return celebrateWeekKept(weekStart, myMoments);
  const names = open.map((f) => f.friend.displayName);
  const shared = open.reduce((n, f) => n + f.snippets.length, 0);
  celebrate({
    type: 'unlock',
    title: names.length === 1 ? `${names[0]}’s week` : `${names.slice(0, 2).join(' and ')}${names.length > 2 ? ' and others' : ''}`,
    subtitle: `${shared} ${shared === 1 ? 'moment' : 'moments'}, opened`,
    covers: open.flatMap((f) => f.snippets.map((s) => s.media[0]).filter(Boolean)).slice(0, 3),
  });
}
