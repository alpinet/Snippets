import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { CalendarDays, Check, ChevronRight, Clock, Shuffle, Sparkles } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { CalendarView } from '../../components/CalendarView';
import { MediaThumb } from '../../components/media';
import {
  Avatar, Badge, Card, EmptyState, ErrorNote, Loading, PrimaryButton, Screen, ScreenHeader, TextButton,
} from '../../components/ui';
import { WEEK_RATINGS, kindEmoji, type MonthPicks, type Snippet, type Week } from '../../lib/api';
import { KindTag, kindColor } from '../../components/KindTag';
import { RatingChip } from '../../components/WeekRating';
import {
  aroundLastYear, monthToPick, peopleForYear, threadsForYear, yearInWeeks, type PersonThread, type Thread,
} from '../../lib/lookback';
import { weekInsights } from '../../lib/insights';
import { invalidateSnippets, keepPastWeek, useArchive, useMonthPicks, usePickMonth } from '../../lib/queries';
import {
  addDays, currentWeekStart, formatLongDate, formatMonth, formatWeekRange, monthKey, monthName, parseISODate, today,
} from '../../lib/week';
import { colors, gutter, iconStroke, ratingColors, type } from '../../theme';

type Entry =
  | { kind: 'month'; key: string; label: string; pick?: Snippet }
  | { kind: 'week'; key: string; week: Week }
  | { kind: 'missed'; key: string; weekStart: string }
  | { kind: 'lastMonth'; key: string; week: Week }
  | { kind: 'random'; key: string; snippet: Snippet }
  | { kind: 'lastYear'; key: string; snippet: Snippet };

export default function Lookback() {
  const archive = useArchive();
  const picks = useMonthPicks();
  const [shuffle, setShuffle] = useState(0);
  const [view, setView] = useState<Tab>('timeline');

  const past = useMemo(
    () => (archive.data ?? []).filter((w) => w.weekStart < currentWeekStart()),
    [archive.data],
  );

  const all = useMemo(() => (archive.data ?? []).flatMap((w) => w.snippets), [archive.data]);
  const threads = useMemo(() => threadsForYear(all, parseISODate(today()).getFullYear()), [all]);
  const people = useMemo(() => peopleForYear(all, parseISODate(today()).getFullYear()), [all]);
  const toPick = useMemo(() => monthToPick(all, picks.data ?? {}, today()), [all, picks.data]);

  const entries = useMemo(() => {
    const out: Entry[] = [];
    const byId = new Map(past.flatMap((w) => w.snippets).map((s) => [s.id, s]));
    const pickOf = (mk: string) => byId.get((picks.data ?? ({} as MonthPicks))[mk] ?? '');
    const lastYear = aroundLastYear(past.flatMap((w) => w.snippets), today());
    // "Around this time last month": the saved week nearest to four weeks ago (within a week).
    const target = addDays(today(), -28);
    const lastMonth = past
      .filter((w) => Math.abs(daysBetween(w.weekStart, target)) <= 10 && w.weekStart <= target)
      .sort((a, b) => Math.abs(daysBetween(a.weekStart, target)) - Math.abs(daysBetween(b.weekStart, target)))[0];

    const pool = past.flatMap((w) => w.snippets).filter((s) => s.weekStart < addDays(currentWeekStart(), -14));
    const random = pool.length ? pool[(hash(shuffle) + pool.length) % pool.length] : undefined;

    // Walk every week from last week back to your first saved one, so missed weeks
    // appear in place with a way to backfill them (§15).
    const byWeek = new Map(past.map((w) => [w.weekStart, w]));
    const earliest = past.length ? past[past.length - 1].weekStart : null;
    let lastMonthKey = '';
    let saved = 0;
    for (let ws = addDays(currentWeekStart(), -7); earliest && ws >= earliest; ws = addDays(ws, -7)) {
      const mk = monthKey(ws);
      if (mk !== lastMonthKey) {
        out.push({ kind: 'month', key: `m-${mk}`, label: formatMonth(ws), pick: pickOf(mk) });
        lastMonthKey = mk;
      }
      const w = byWeek.get(ws);
      if (!w) {
        out.push({ kind: 'missed', key: `missed-${ws}`, weekStart: ws });
        continue;
      }
      out.push({ kind: 'week', key: ws, week: w });
      // One memory at a time, after the most recent week: last year, else last month, else a random one.
      if (saved === 0) {
        if (lastYear) out.push({ kind: 'lastYear', key: 'last-year', snippet: lastYear });
        else if (lastMonth && lastMonth.weekStart !== ws) out.push({ kind: 'lastMonth', key: 'last-month', week: lastMonth });
        else if (random) out.push({ kind: 'random', key: 'random', snippet: random });
      }
      saved += 1;
    }
    return out;
  }, [past, shuffle, picks.data]);

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={archive.isRefetching} onRefresh={() => archive.refetch()} tintColor={colors.ink3} />}
    >
      <ScreenHeader title="Lookback" subline="Your weeks so far" />

      {archive.isLoading ? (
        <Loading />
      ) : archive.isError ? (
        <ErrorNote error={archive.error} onRetry={() => archive.refetch()} />
      ) : past.length === 0 ? (
        <EmptyState
          title="Your weeks will collect here"
          body="Every week you keep collects here. Missed one? You can add it anytime."
          action={<PrimaryButton title="Add a past week" onPress={() => router.push('/backfill')} />}
        />
      ) : (
        <>
          <Tabs value={view} onChange={setView} />
          {view === 'threads' ? (
            <>
              <YearInWeeks weeks={archive.data ?? []} />
              <GoodWeekPatterns weeks={archive.data ?? []} />
              <Text style={[type.label, { marginTop: 26, marginBottom: 10 }]}>This year</Text>
              {threads.length ? (
                <Threads threads={threads} />
              ) : (
                <Text style={type.secondary}>
                  Mark a moment as a first time, a small joy or another kind, and they’ll gather here.
                </Text>
              )}
              <Text style={[type.label, { marginTop: 26, marginBottom: 10 }]}>Who you were with this year</Text>
              {people.length ? (
                <People people={people} />
              ) : (
                <Text style={type.secondary}>Tag who was there in a moment, and they’ll gather here.</Text>
              )}
            </>
          ) : view === 'calendar' ? (
            <CalendarView snippets={all} />
          ) : (
            <>
              {toPick ? <MonthPickCard month={toPick.month} snippets={toPick.snippets} /> : null}
              <View style={styles.timeline}>
                <View style={styles.rail} />
                {entries.map((e) => (
                  <TimelineEntry key={e.key} entry={e} onShuffle={() => setShuffle((n) => n + 1)} />
                ))}
              </View>
            </>
          )}
          {view !== 'threads' ? (
            <View style={{ alignItems: 'center', marginTop: 18 }}>
              <TextButton title="Add a past week" onPress={() => router.push('/backfill')} />
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function daysBetween(a: string, b: string) {
  return (new Date(a).getTime() - new Date(b).getTime()) / 86_400_000;
}
function hash(n: number) {
  // Stable per shuffle press, different per day so it feels fresh.
  const seed = Number(today().replace(/-/g, '')) + n * 7919;
  return Math.abs((seed * 2654435761) % 2 ** 31);
}

function Row({ dot = true, children }: { dot?: boolean; children: ReactNode }) {
  return (
    <View style={styles.row}>
      {dot ? <View style={styles.dot} /> : null}
      {children}
    </View>
  );
}

const openMoment = (id: string, note = false) =>
  router.push({ pathname: '/snippet/[id]', params: note ? { id, note: '1' } : { id } });

function TimelineEntry({ entry, onShuffle }: { entry: Entry; onShuffle: () => void }) {
  switch (entry.kind) {
    case 'month':
      return (
        <View style={[styles.row, { marginTop: 10, marginBottom: 8 }]}>
          <Text style={type.label}>{entry.label}</Text>
          {entry.pick ? (
            <Pressable onPress={() => openMoment(entry.pick!.id)} hitSlop={6}>
              <Text style={[type.small, { marginTop: 3 }]} numberOfLines={1}>
                Stood out: <Text style={{ color: colors.ink }}>{entry.pick.title || 'a moment'}</Text>
              </Text>
            </Pressable>
          ) : null}
        </View>
      );
    case 'week':
      return (
        <Row>
          <WeekCard week={entry.week} />
        </Row>
      );
    case 'missed':
      return (
        <Row>
          <Pressable
            onPress={() => router.push({ pathname: '/week/[weekStart]', params: { weekStart: entry.weekStart } })}
            style={({ pressed }) => [styles.missed, pressed && { opacity: 0.6 }]}
          >
            <Text style={[type.body, { flex: 1, color: colors.ink2 }]}>{formatWeekRange(entry.weekStart)}</Text>
            <Text style={[type.small, { color: colors.accent, fontWeight: '500' }]}>Add moments</Text>
          </Pressable>
        </Row>
      );
    case 'lastMonth':
      return (
        <Row>
          <View style={{ gap: 8, flex: 1 }}>
            <Badge label="Around this time last month" />
            <WeekCard week={entry.week} showTitle={false} />
            {entry.week.snippets[0] ? <NoticePrompt snippetId={entry.week.snippets[0].id} /> : null}
          </View>
        </Row>
      );
    case 'lastYear':
      return (
        <Row>
          <View style={{ gap: 8, flex: 1 }}>
            <Badge label="Around this time last year" />
            <ResurfacedMoment snippet={entry.snippet} />
          </View>
        </Row>
      );
    case 'random':
      return (
        <Row>
          <View style={{ gap: 8, flex: 1 }}>
            <Badge
              label="Random memory"
              variant="outline"
              onPress={onShuffle}
              icon={<Shuffle size={14} color={colors.accent} strokeWidth={iconStroke} />}
            />
            <ResurfacedMoment snippet={entry.snippet} />
          </View>
        </Row>
      );
  }
}

/** Resurfacing asks a question instead of only showing photos. */
function NoticePrompt({ snippetId }: { snippetId: string }) {
  return (
    <View style={styles.notice}>
      <Text style={[type.preview, { flex: 1 }]}>
        Looking back, what do you notice?
      </Text>
      <TextButton title="Add a note" onPress={() => openMoment(snippetId, true)} style={{ fontSize: 15 }} />
    </View>
  );
}

function ResurfacedMoment({ snippet }: { snippet: Snippet }) {
  const latest = snippet.notes[snippet.notes.length - 1];
  return (
    <>
      <Card style={styles.randomCard} onPress={() => openMoment(snippet.id)}>
        {snippet.media[0] ? <MediaThumb item={snippet.media[0]} style={styles.randomThumb} rounded={12} /> : null}
        <View style={{ flex: 1 }}>
          <Text style={type.cardTitle} numberOfLines={2}>{snippet.title || 'A moment'}</Text>
          <Text style={[type.small, { marginTop: 3 }]}>{formatLongDate(snippet.happenedOn)}</Text>
          {snippet.kinds.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
            {snippet.kinds.map((k) => <KindTag key={k} kind={k} />)}
            </View>
          ) : null}
          {latest ? (
            <Text style={[type.preview, { marginTop: 6 }]} numberOfLines={2}>
              “{latest.body}”
            </Text>
          ) : null}
        </View>
      </Card>
      <NoticePrompt snippetId={snippet.id} />
    </>
  );
}

/** "Your firsts this year": one card per kind you've used, two to a row. Never a number to beat. */
function Threads({ threads }: { threads: Thread[] }) {
  const { width } = useWindowDimensions();
  const cardW = Math.floor((width - gutter * 2 - GRID_GAP) / 2);
  return (
    <View style={styles.threadGrid}>
      {threads.map((t) => (
        <Card
          key={t.kind}
          style={[styles.thread, { width: cardW }, { borderTopWidth: 3, borderTopColor: kindColor(t.kind) }]}
          onPress={() => router.push({ pathname: '/thread/[kind]', params: { kind: t.kind } })}
        >
          <View style={styles.threadThumbs}>
            {t.snippets.slice(0, 3).map((s) =>
              s.media[0] ? (
                <MediaThumb key={s.id} item={s.media[0]} style={styles.threadThumb} rounded={8} showPlay={false} />
              ) : null,
            )}
          </View>
          <Text style={[type.cardTitle, { fontSize: 15, marginTop: 10 }]} numberOfLines={2}>
            {kindEmoji(t.kind)} {t.title.replace(/ this year$/, '')}
          </Text>
        </Card>
      ))}
    </View>
  );
}

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * "Your year in weeks": a row per month (weeks belong to the month they start in), January to June
 * on the left and July to December on the right, each week coloured by how you rated it.
 * Below, how many weeks of each kind; each opens those weeks and what you said made them that way.
 */
function YearInWeeks({ weeks }: { weeks: Week[] }) {
  const { width } = useWindowDimensions();
  const t = today();
  const year = parseISODate(t).getFullYear();
  const { weeks: grid, counts } = useMemo(() => yearInWeeks(weeks, year, t), [weeks, year, t]);
  const months = useMemo(() => {
    const out: (typeof grid)[] = Array.from({ length: 12 }, () => []);
    for (const g of grid) out[parseISODate(g.weekStart).getMonth()].push(g);
    return out;
  }, [grid]);
  const colW = (width - gutter * 2 - 32 - COL_GAP) / 2;
  const cell = Math.min(24, Math.floor((colW - LABEL_W - CELL_GAP * 4) / 5));
  const rated = WEEK_RATINGS.filter((r) => counts[r.value] > 0);
  const thisMonth = parseISODate(t).getMonth();

  const renderMonth = (m: number) => (
    <View key={m} style={styles.monthRow}>
      <Text style={[styles.monthLabel, m === thisMonth && { color: colors.accent }]}>{MONTH_ABBR[m]}</Text>
      {months[m].map((g) => {
        const kept = g.week && g.week.status !== 'draft';
        return (
          <Pressable
            key={g.weekStart}
            disabled={!g.week}
            onPress={() => router.push({ pathname: '/week/[weekStart]', params: { weekStart: g.weekStart } })}
            accessibilityLabel={`Week of ${formatWeekRange(g.weekStart)}`}
            style={[
              { width: cell, height: cell, borderRadius: 6 },
              g.rating
                ? { backgroundColor: ratingColors[g.rating] }
                : kept
                  ? { backgroundColor: colors.hairlineStrong }
                  : g.future
                    ? { borderWidth: 1, borderColor: colors.hairline, borderStyle: 'dashed' }
                    : { backgroundColor: colors.fill },
            ]}
          />
        );
      })}
    </View>
  );

  return (
    <Card style={styles.year}>
      <Text style={type.cardTitle}>Your {year} in weeks</Text>
      <View style={styles.yearCols}>
        <View style={{ flex: 1, gap: CELL_GAP + 2 }}>{[0, 1, 2, 3, 4, 5].map(renderMonth)}</View>
        <View style={{ flex: 1, gap: CELL_GAP + 2 }}>{[6, 7, 8, 9, 10, 11].map(renderMonth)}</View>
      </View>
      {rated.length ? (
        <View style={styles.counts}>
          {rated.map((r) => (
            <Pressable
              key={r.value}
              onPress={() => router.push({ pathname: '/rated/[rating]', params: { rating: String(r.value) } })}
              style={({ pressed }) => [styles.count, pressed && { opacity: 0.7 }]}
              accessibilityLabel={`${counts[r.value]} ${r.label.toLowerCase()} weeks`}
            >
              <View style={[styles.countDot, { backgroundColor: ratingColors[r.value] }]} />
              <Text style={styles.countText}>
                {counts[r.value]} {r.label.toLowerCase()}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text style={[type.small, { marginTop: 12 }]}>
          Rate a week when you keep it, and your year fills in here.
        </Text>
      )}
    </Card>
  );
}

/**
 * "What makes a good week": patterns from your own rated weeks (who was there, what kind of moments,
 * your own words), worked out on this phone. Each one opens the weeks behind it.
 */
function GoodWeekPatterns({ weeks }: { weeks: Week[] }) {
  const insights = useMemo(() => weekInsights(weeks), [weeks]);
  const open = (title: string, weekStarts: string[], note?: string) =>
    router.push({ pathname: '/weeks', params: { title, ids: weekStarts.join(','), note } });

  return (
    <Card style={styles.patterns}>
      <Text style={type.cardTitle}>What makes a good week</Text>
      {!insights.ready ? (
        <Text style={[type.small, { marginTop: 8 }]}>
          Rate {insights.needed === 1 ? 'one more week' : `${insights.needed} more weeks`} and patterns will start to show here.
        </Text>
      ) : !insights.patterns.length && !insights.words.length ? (
        <Text style={[type.small, { marginTop: 8 }]}>No clear patterns yet. Your good weeks are all different, and that’s fine.</Text>
      ) : (
        <>
          {insights.patterns.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => open('Those weeks', p.weekStarts, p.text)}
              style={({ pressed }) => [styles.pattern, pressed && { opacity: 0.6 }]}
              accessibilityRole="button"
            >
              <Text style={[type.body, { flex: 1 }]}>{p.text}</Text>
              <ChevronRight size={16} color={colors.ink3} strokeWidth={iconStroke} />
            </Pressable>
          ))}
          {insights.words.length ? (
            <>
              <Text style={[type.label, { marginTop: 14, marginBottom: 8 }]}>In your words, about good weeks</Text>
              <View style={styles.wordRow}>
                {insights.words.map((w) => (
                  <Pressable
                    key={w.word}
                    onPress={() => open(`“${w.word}”`, w.weekStarts, `Good weeks where you wrote “${w.word}”.`)}
                    style={({ pressed }) => [styles.word, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={styles.wordText}>{w.word}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
        </>
      )}
      <Text style={[type.caption, { marginTop: 14, color: colors.ink3 }]}>Worked out on your phone, from weeks you rated.</Text>
    </Card>
  );
}

const LABEL_W = 34;
const COL_GAP = 18;
const CELL_GAP = 4;

/** Friends you tagged this year, the ones you were with most first. Tap for every moment with them. */
function People({ people }: { people: PersonThread[] }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.threads}
      contentContainerStyle={{ gap: 8, paddingHorizontal: gutter }}
    >
      {people.map(({ person, snippets }) => (
        <Pressable
          key={person.id}
          onPress={() => router.push({ pathname: '/thread/[kind]', params: { kind: 'with', person: person.id } })}
          style={({ pressed }) => [styles.person, pressed && { opacity: 0.7 }]}
          accessibilityLabel={`${snippets.length} moments with ${person.displayName}`}
        >
          <Avatar name={person.displayName} url={person.avatarUrl} size={56} />
          <Text style={styles.personName} numberOfLines={1}>{person.displayName}</Text>
          <Text style={type.caption} numberOfLines={1}>{snippets.length} together</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** "Which moment stood out this month?" Pick one, or let it pass. */
function MonthPickCard({ month, snippets }: { month: string; snippets: Snippet[] }) {
  const pick = usePickMonth();
  const [chosen, setChosen] = useState<string | null>(null);
  const isThisMonth = month === monthKey(today());
  return (
    <Card style={styles.monthPick}>
      <Text style={type.prompt}>
        Which moment stood out {isThisMonth ? 'this month' : `in ${monthName(`${month}-01`)}`}?
      </Text>
      <Text style={[type.secondary, { marginTop: 2 }]}>Pick one to remember the month by.</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, marginTop: 14 }}>
        {snippets.map((s) => {
          const selected = chosen === s.id;
          return (
            <Pressable
              key={s.id}
              onPress={() => setChosen(selected ? null : s.id)}
              style={{ width: 92 }}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={s.title || formatLongDate(s.happenedOn)}
            >
              <View style={[styles.pickThumb, selected && styles.pickThumbOn]}>
                {s.media[0] ? <MediaThumb item={s.media[0]} style={{ width: 86, height: 86 }} rounded={10} showPlay={false} /> : null}
                {selected ? (
                  <View style={styles.pickCheck}>
                    <Check size={14} color={colors.accentInk} strokeWidth={2.5} />
                  </View>
                ) : null}
              </View>
              <Text style={[type.small, { marginTop: 6, color: colors.ink }]} numberOfLines={2}>{s.title || 'A moment'}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ alignItems: 'flex-end', marginTop: 8 }}>
        <TextButton
          title="This one"
          disabled={!chosen || pick.isPending}
          onPress={() => chosen && pick.mutate({ month, snippetId: chosen })}
        />
      </View>
    </Card>
  );
}

function WeekCard({ week, showTitle = true }: { week: Week; showTitle?: boolean }) {
  const backfill = useMutation({ mutationFn: () => keepPastWeek(week.weekStart), onSuccess: invalidateSnippets });
  const covers = week.snippets.map((s) => s.media[0]).filter(Boolean).slice(0, 3);
  const n = week.snippets.length;
  // Your archive counts your moments, never other people's replies.
  const justForMe = week.snippets.filter((s) => s.visibility === 'private').length;
  const unshared = week.status === 'draft';

  return (
    <Card
      style={styles.weekCard}
      onPress={() => router.push({ pathname: '/week/[weekStart]', params: { weekStart: week.weekStart } })}
    >
      {showTitle ? <Text style={[type.cardTitle, { fontSize: 17, marginBottom: 10 }]}>{formatWeekRange(week.weekStart)}</Text> : null}
      {week.rating ? <View style={{ marginBottom: 8 }}><RatingChip rating={week.rating} /></View> : null}
      {week.line ? (
        <Text style={[type.quote, { marginBottom: 10 }]} numberOfLines={3}>“{week.line}”</Text>
      ) : null}
      <View style={styles.strip}>
        {covers.map((m) => (
          <MediaThumb key={m.id} item={m} style={styles.stripThumb} rounded={10} showPlay={false} />
        ))}
      </View>
      <View style={styles.meta}>
        <Text style={type.small}>
          {n} {n === 1 ? 'moment' : 'moments'}
          {unshared ? ' · not kept yet' : justForMe ? ` · ${justForMe === n ? 'all' : justForMe} just for you` : ''}
        </Text>
        {unshared ? (
          <TextButton title="Keep this week" onPress={() => backfill.mutate()} disabled={backfill.isPending} style={{ fontSize: 15 }} />
        ) : null}
      </View>
    </Card>
  );
}

type Tab = 'timeline' | 'threads' | 'calendar';
const TABS: { value: Tab; label: string; Icon: typeof Clock }[] = [
  { value: 'timeline', label: 'Timeline', Icon: Clock },
  { value: 'threads', label: 'Threads', Icon: Sparkles },
  { value: 'calendar', label: 'Calendar', Icon: CalendarDays },
];

/** Three ways into your weeks, like a profile's tabs: the timeline, what gathered into threads, and the calendar. */
function Tabs({ value, onChange }: { value: Tab; onChange: (v: Tab) => void }) {
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {TABS.map(({ value: v, label, Icon }) => {
        const on = value === v;
        return (
          <Pressable
            key={v}
            onPress={() => onChange(v)}
            style={styles.tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Icon size={22} color={on ? colors.ink : colors.ink3} strokeWidth={on ? 2 : iconStroke} />
            <Text style={[styles.tabText, on && styles.tabTextOn]}>{label}</Text>
            <View style={[styles.tabBar, on && styles.tabBarOn]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const GRID_GAP = 10;
const RAIL_X = 6;

const styles = StyleSheet.create({
  timeline: { position: 'relative', paddingLeft: 26 },
  rail: {
    position: 'absolute',
    left: RAIL_X,
    top: 8,
    bottom: 8,
    width: 1.5,
    borderRadius: 1,
    backgroundColor: 'rgba(120, 100, 88, 0.35)',
  },
  row: { marginBottom: 14, position: 'relative' },
  dot: {
    position: 'absolute',
    left: -26 + RAIL_X - 3.25,
    top: 22,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(120, 100, 88, 0.55)',
  },
  weekCard: { padding: 16 },
  missed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.hairlineStrong,
  },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: -gutter,
    marginBottom: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairlineStrong,
  },
  tab: { flex: 1, alignItems: 'center', gap: 4, paddingTop: 4 },
  tabText: { fontSize: 13, fontWeight: '500', color: colors.ink2 },
  tabTextOn: { color: colors.ink, fontWeight: '600' },
  tabBar: { alignSelf: 'stretch', marginHorizontal: 18, height: 2.5, borderRadius: 2, marginTop: 6 },
  tabBarOn: { backgroundColor: colors.accent },
  strip: { flexDirection: 'row', gap: 10 },
  stripThumb: { width: 84, height: 84 },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  randomCard: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14 },
  randomThumb: { width: 72, height: 72 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  threads: { marginHorizontal: -gutter },
  person: { width: 76, alignItems: 'center', gap: 4 },
  personName: { fontSize: 13, color: colors.ink, maxWidth: 76, textAlign: 'center', marginTop: 2 },
  year: { padding: 16 },
  patterns: { padding: 16, marginTop: 14 },
  pattern: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  wordRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  word: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.accentSoft },
  wordText: { fontFamily: type.quote.fontFamily, fontSize: 15, color: colors.accent },
  yearCols: { flexDirection: 'row', gap: COL_GAP, marginTop: 14 },
  monthRow: { flexDirection: 'row', alignItems: 'center', gap: CELL_GAP },
  monthLabel: { width: LABEL_W - CELL_GAP, fontSize: 12, color: colors.ink2, fontWeight: '500' },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  count: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.fill,
  },
  countDot: { width: 9, height: 9, borderRadius: 5 },
  countText: { fontSize: 13, color: colors.ink, fontWeight: '500' },
  threadGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
  thread: { padding: 12 },
  threadThumbs: { flexDirection: 'row', gap: 4 },
  threadThumb: { flex: 1, aspectRatio: 1 },
  monthPick: { padding: 18, marginBottom: 20 },
  pickThumb: { width: 92, height: 92, borderRadius: 13, padding: 3, borderWidth: 1.5, borderColor: 'transparent' },
  pickThumbOn: { borderColor: colors.accent },
  pickCheck: {
    position: 'absolute',
    right: 6,
    top: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
