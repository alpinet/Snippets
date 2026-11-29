import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { CalendarDays, ChevronDown, ChevronRight, ChevronUp, Clock, Sparkles } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { CalendarView } from '../../components/CalendarView';
import { MediaThumb } from '../../components/media';
import { KeepWeekSheet } from '../../components/KeepWeekSheet';
import { MomentCard } from '../../components/MomentCard';
import { WeekGlyph } from '../../components/WeekGlyph';
import {
  Avatar, Card, EmptyState, ErrorNote, Loading, PrimaryButton, Screen, ScreenHeader, TextButton,
} from '../../components/ui';
import { WEEK_RATINGS, kindEmoji, ratingMeta, type Week, type WeekReflection } from '../../lib/api';
import { kindColor } from '../../components/KindTag';
import {
  peopleForYear, threadsForYear, yearInWeeks, type PersonThread, type Thread,
} from '../../lib/lookback';
import { weekInsights } from '../../lib/insights';
import { invalidateSnippets, keepPastWeek, useArchive } from '../../lib/queries';
import {
  addDays, currentWeekStart, formatDay, formatMonth, formatWeekRange, monthKey, parseISODate, today,
} from '../../lib/week';
import { colors, gutter, iconStroke, ratingColors, type } from '../../theme';

type Entry =
  | { kind: 'month'; key: string; label: string }
  | { kind: 'week'; key: string; week: Week }
  | { kind: 'missed'; key: string; from: string; until: string };

export default function Lookback() {
  const archive = useArchive();
  const [view, setView] = useState<Tab>('timeline');

  const past = useMemo(
    () => (archive.data ?? []).filter((w) => w.weekStart < currentWeekStart()),
    [archive.data],
  );

  const all = useMemo(() => (archive.data ?? []).flatMap((w) => w.snippets), [archive.data]);
  const threads = useMemo(() => threadsForYear(all, parseISODate(today()).getFullYear()), [all]);
  const people = useMemo(() => peopleForYear(all, parseISODate(today()).getFullYear()), [all]);

  const entries = useMemo(() => {
    const out: Entry[] = [];
    // Walk every week from last week back to your first saved one, so missed weeks
    // appear in place with a way to backfill them (§15).
    const byWeek = new Map(past.map((w) => [w.weekStart, w]));
    const earliest = past.length ? past[past.length - 1].weekStart : null;
    let lastMonthKey = '';
    for (let ws = addDays(currentWeekStart(), -7); earliest && ws >= earliest; ws = addDays(ws, -7)) {
      const mk = monthKey(ws);
      if (mk !== lastMonthKey) {
        out.push({ kind: 'month', key: `m-${mk}`, label: formatMonth(ws) });
        lastMonthKey = mk;
      }
      const w = byWeek.get(ws);
      if (!w) {
        // A run of empty weeks is one quiet line, not a stack of boxes.
        const prev = out[out.length - 1];
        if (prev?.kind === 'missed') prev.from = ws;
        else out.push({ kind: 'missed', key: `missed-${ws}`, from: ws, until: ws });
        continue;
      }
      out.push({ kind: 'week', key: ws, week: w });
    }
    return out;
  }, [past]);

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
              <View style={styles.timeline}>
                <View style={styles.rail} />
                {entries.map((e) => (
                  <TimelineEntry key={e.key} entry={e} />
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
  return (parseISODate(a).getTime() - parseISODate(b).getTime()) / 86_400_000;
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

function TimelineEntry({ entry }: { entry: Entry }) {
  switch (entry.kind) {
    case 'month':
      return (
        <View style={[styles.row, { marginTop: 10, marginBottom: 8 }]}>
          <Text style={type.label}>{entry.label}</Text>
        </View>
      );
    case 'week':
      return (
        <Row>
          <WeekEntry week={entry.week} />
        </Row>
      );
    case 'missed': {
      const weeks = Math.round(daysBetween(entry.until, entry.from) / 7) + 1;
      return (
        <View style={styles.missedRow}>
          <View style={styles.missedDot} />
          <Text style={[type.small, { flex: 1 }]}>
            {weeks === 1 ? formatWeekRange(entry.from) : `${formatWeekRange(entry.from).split(' – ')[0]} – ${formatWeekRange(entry.until).split(' – ')[1]}`}
            {weeks > 1 ? ` · ${weeks} quiet weeks` : ' · a quiet week'}
          </Text>
          <TextButton
            title="Add"
            onPress={() => router.push({ pathname: '/week/[weekStart]', params: { weekStart: entry.until } })}
            style={{ fontSize: 14 }}
          />
        </View>
      );
    }
  }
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

/**
 * A week on the timeline, as one summary card: a small calendar, the dates, how you said it went
 * (tinted in the week's colour), and its photos. The moments themselves open underneath on tap.
 */
function WeekEntry({ week }: { week: Week }) {
  const [sheet, setSheet] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const backfill = useMutation({
    mutationFn: (reflection?: WeekReflection) => keepPastWeek(week.weekStart, reflection),
    onSuccess: async () => {
      setSheet(false);
      await invalidateSnippets();
    },
  });
  const moments = useMemo(
    () => [...week.snippets].sort((a, b) => a.happenedOn.localeCompare(b.happenedOn)),
    [week.snippets],
  );
  const n = moments.length;
  const shared = moments.filter((s) => s.visibility === 'friends').length;
  const unshared = week.status === 'draft';
  const meta = ratingMeta(week.rating);
  const tint = week.rating ? ratingColors[week.rating] : colors.accent;
  const covers = moments.map((s) => s.media[0]).filter(Boolean);
  const Chevron = expanded ? ChevronUp : ChevronDown;

  return (
    <View style={{ flex: 1 }}>
      <Card style={styles.weekCard} onPress={() => setExpanded((e) => !e)}>
        <View style={styles.weekHead}>
          <WeekGlyph weekStart={week.weekStart} color={tint} />
          <View style={{ flex: 1 }}>
            <Text style={styles.weekTitle}>{formatWeekRange(week.weekStart)}</Text>
            <Text style={[type.small, { marginTop: 1 }]}>
              {meta ? <Text style={{ color: tint, fontWeight: '600' }}>{meta.label} week · </Text> : null}
              {n} {n === 1 ? 'moment' : 'moments'}
              {unshared ? ' · not kept yet' : ''}
            </Text>
          </View>
        </View>

        {week.line ? (
          <View style={[styles.summary, { backgroundColor: `${tint}1A`, borderLeftColor: tint }]}>
            <Text style={[type.quote, styles.summaryText]} numberOfLines={3}>“{week.line}”</Text>
          </View>
        ) : null}

        <View style={styles.footer}>
          <View style={styles.covers}>
            {(expanded ? [] : covers.slice(0, 3)).map((m, i) => (
              <View key={m.id} style={[styles.cover, i > 0 && { marginLeft: -10 }]}>
                <MediaThumb item={m} style={styles.coverImg} rounded={8} showPlay={false} />
              </View>
            ))}
          </View>
          <View style={styles.toggle}>
            <Text style={styles.toggleText}>{expanded ? 'Hide' : n === 1 ? 'Show moment' : `Show ${n} moments`}</Text>
            <Chevron size={15} color={colors.accent} strokeWidth={2} />
          </View>
        </View>
      </Card>

      {expanded ? (
        <View style={styles.moments}>
          {moments.map((s) => (
            <MomentCard key={s.id} snippet={s} day={formatDay(s.happenedOn)} onPress={() => openMoment(s.id)} />
          ))}
          <TextButton
            title="Open the week"
            onPress={() => router.push({ pathname: '/week/[weekStart]', params: { weekStart: week.weekStart } })}
            style={{ fontSize: 15, alignSelf: 'flex-start' }}
          />
        </View>
      ) : null}

      {unshared ? (
        <View style={{ alignItems: 'flex-start', marginTop: 6 }}>
          <TextButton title="Keep this week" onPress={() => setSheet(true)} disabled={backfill.isPending} style={{ fontSize: 15 }} />
        </View>
      ) : null}
      <KeepWeekSheet
        visible={sheet}
        count={n}
        sharedCount={shared}
        loading={backfill.isPending}
        title={`How was ${formatWeekRange(week.weekStart)}?`}
        action="Keep this week"
        onKeep={(reflection) => backfill.mutate(reflection)}
        onClose={() => setSheet(false)}
      />
    </View>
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
  row: { marginBottom: 22, position: 'relative' },
  dot: {
    position: 'absolute',
    left: -26 + RAIL_X - 3.25,
    top: 30,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(120, 100, 88, 0.55)',
  },
  weekCard: { padding: 14 },
  weekHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  weekTitle: { fontSize: 17, fontWeight: '600', color: colors.ink },
  // The week's own summary: a tinted strip in the week's colour, so it never reads as another moment.
  summary: { borderLeftWidth: 3, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 10, marginTop: 12 },
  summaryText: { fontSize: 16, lineHeight: 21 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  covers: { flexDirection: 'row' },
  cover: { borderRadius: 10, borderWidth: 2, borderColor: colors.card },
  coverImg: { width: 40, height: 40 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  toggleText: { fontSize: 14, fontWeight: '500', color: colors.accent },
  moments: { gap: 8, marginTop: 8, paddingLeft: 12 },
  missedRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18, position: 'relative' },
  missedDot: {
    position: 'absolute',
    left: -26 + RAIL_X - 2.5,
    width: 6,
    height: 6,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: 'rgba(120, 100, 88, 0.45)',
    backgroundColor: colors.bg,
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
});
