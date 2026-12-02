import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { CalendarDays, ChevronRight, Clock, Lightbulb, Sparkles } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View,
  type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalendarView } from '../../components/CalendarView';
import { MediaThumb } from '../../components/media';
import { KeepWeekSheet } from '../../components/KeepWeekSheet';
import {
  Avatar, Card, EmptyState, ErrorNote, Loading, PrimaryButton, Screen, ScreenHeader, TextButton,
} from '../../components/ui';
import { WEEK_RATINGS, kindEmoji, kindLabel, ratingMeta, type Week, type WeekReflection } from '../../lib/api';
import { kindColor } from '../../components/KindTag';
import {
  peopleForYear, threadsForYear, yearInWeeks, type PersonThread, type Thread,
} from '../../lib/lookback';
import { celebrateWeekKept } from '../../lib/celebrate';
import { weekInsights } from '../../lib/insights';
import { invalidateSnippets, keepPastWeek, useArchive } from '../../lib/queries';
import {
  addDays, currentWeekStart, formatWeekRange, monthKey, monthName, parseISODate, today,
} from '../../lib/week';
import { colors, gutter, iconStroke, ratingColors, type } from '../../theme';

type Entry =
  | { kind: 'month'; key: string; label: string; full: string }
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
        out.push({ kind: 'month', key: `m-${mk}`, label: monthDividerLabel(ws), full: `${MONTH_ABBR[parseISODate(ws).getMonth()]} ${parseISODate(ws).getFullYear()}` });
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

  // While you scroll the timeline, a small label rides beside the scroll bar saying which month
  // you're in ("Oct 2026"), then fades once you stop.
  const insets = useSafeAreaInsets();
  const timelineY = useRef(0);
  const monthYs = useRef(new Map<string, number>());
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [fade] = useState(() => new Animated.Value(0));
  const [thumbY] = useState(() => new Animated.Value(0));
  useEffect(() => () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
  }, []);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (view !== 'timeline') return;
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    // Follow the scroll indicator: same fraction of the way down the visible track.
    const range = Math.max(1, contentSize.height - layoutMeasurement.height);
    const p = Math.min(1, Math.max(0, contentOffset.y / range));
    const trackTop = insets.top + 8;
    const trackH = layoutMeasurement.height - trackTop - 100 - STICKY_H;
    const labelY = trackTop + p * trackH;
    // Name the month of whatever is beside the label, not at the top of the screen.
    const at = contentOffset.y + labelY + STICKY_H / 2;
    let label: string | null = null;
    for (const en of entries) {
      if (en.kind !== 'month') continue;
      const my = monthYs.current.get(en.key);
      if (my === undefined) continue;
      if (timelineY.current + my <= at) label = en.full;
      else break;
    }
    if (label !== current) setCurrent(label);
    if (!label) {
      Animated.timing(fade, { toValue: 0, duration: 150, useNativeDriver: true }).start();
      return;
    }
    thumbY.setValue(labelY);
    Animated.timing(fade, { toValue: 1, duration: 120, useNativeDriver: true }).start();
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(
      () => Animated.timing(fade, { toValue: 0, duration: 300, useNativeDriver: true }).start(),
      1200,
    );
  };

  return (
    <View style={{ flex: 1 }}>
    <Screen
      onScroll={onScroll}
      scrollEventThrottle={32}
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
              <YearRecap weeks={archive.data ?? []} moments={all} people={people.length} />
              <Text style={[type.label, { marginTop: 26, marginBottom: 10 }]}>Gathered this year</Text>
              {threads.length ? (
                <Threads threads={threads} />
              ) : (
                <Text style={type.secondary}>
                  Mark a moment as a first time, a small joy or another kind, and they’ll gather here.
                </Text>
              )}
              <Text style={[type.label, { marginTop: 26, marginBottom: 10 }]}>Who you were with</Text>
              {people.length ? (
                <People people={people} />
              ) : (
                <Text style={type.secondary}>Tag who was there in a moment, and they’ll gather here.</Text>
              )}
            </>
          ) : view === 'insights' ? (
            <>
              <YearInWeeks weeks={archive.data ?? []} />
              <GoodWeekPatterns weeks={archive.data ?? []} />
              <WhatYouKeep moments={all} />
            </>
          ) : view === 'calendar' ? (
            <CalendarView snippets={all} />
          ) : (
            <>
              <View onLayout={(ev) => (timelineY.current = ev.nativeEvent.layout.y)}>
                {entries.map((e) => (
                  <TimelineEntry
                    key={e.key}
                    entry={e}
                    onLayout={e.kind === 'month' ? (ev) => monthYs.current.set(e.key, ev.nativeEvent.layout.y) : undefined}
                  />
                ))}
              </View>
            </>
          )}
          {view === 'timeline' || view === 'calendar' ? (
            <View style={{ alignItems: 'center', marginTop: 18 }}>
              <TextButton title="Add a past week" onPress={() => router.push('/backfill')} />
            </View>
          ) : null}
        </>
      )}
    </Screen>
      <Animated.View
        pointerEvents="none"
        style={[styles.stickyWrap, { opacity: view === 'timeline' ? fade : 0, transform: [{ translateY: thumbY }] }]}
      >
        <View style={styles.sticky}>
          <Text style={styles.stickyText}>{current}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

function monthDividerLabel(ws: string) {
  const d = parseISODate(ws);
  const name = monthName(ws);
  return d.getFullYear() === parseISODate(today()).getFullYear() ? name : `${name} ${d.getFullYear()}`;
}

function daysBetween(a: string, b: string) {
  return (parseISODate(a).getTime() - parseISODate(b).getTime()) / 86_400_000;
}

const openMoment = (id: string) => router.push({ pathname: '/snippet/[id]', params: { id } });

function TimelineEntry({ entry, onLayout }: { entry: Entry; onLayout?: (e: LayoutChangeEvent) => void }) {
  switch (entry.kind) {
    case 'month':
      return (
        <View style={styles.monthDivider} onLayout={onLayout}>
          <Text style={styles.monthName}>{entry.label}</Text>
          <View style={styles.monthRule} />
        </View>
      );
    case 'week':
      return <WeekEntry week={entry.week} />;
    case 'missed': {
      const weeks = Math.round(daysBetween(entry.until, entry.from) / 7) + 1;
      const range = weeks === 1
        ? formatWeekRange(entry.from)
        : `${formatWeekRange(entry.from).split(' – ')[0]} – ${formatWeekRange(entry.until).split(' – ')[1]}`;
      return (
        <Pressable
          onPress={() => router.push({ pathname: '/week/[weekStart]', params: { weekStart: entry.until } })}
          style={({ pressed }) => [styles.quiet, pressed && { opacity: 0.6 }]}
          accessibilityLabel={`${range}, ${weeks > 1 ? `${weeks} quiet weeks` : 'a quiet week'}. Add moments`}
        >
          <Text style={styles.quietText}>
            {range} · {weeks > 1 ? `${weeks} quiet weeks` : 'a quiet week'} · <Text style={styles.quietAdd}>Add</Text>
          </Text>
        </Pressable>
      );
    }
  }
}

/** "Your firsts this year": one card per kind you've used, two to a row. Never a number to beat. */
/**
 * Recap collections: each kind you used this year as a collage card, the newest moments up front.
 * Tap one for every moment in it.
 */
function Threads({ threads }: { threads: Thread[] }) {
  const { width } = useWindowDimensions();
  const cardW = Math.floor((width - gutter * 2 - GRID_GAP) / 2);
  // The fullest threads first, so the recap opens on what you did most.
  const sorted = [...threads].sort((a, b) => b.snippets.length - a.snippets.length);
  return (
    <View style={styles.threadGrid}>
      {sorted.map((t) => {
        const months = [...new Set(t.snippets.map((x) => monthName(x.happenedOn).slice(0, 3)))];
        const span = months.length > 1 ? `${months[months.length - 1]} – ${months[0]}` : months[0];
        return (
          <Pressable
            key={t.kind}
            onPress={() => router.push({ pathname: '/thread/[kind]', params: { kind: t.kind } })}
            style={({ pressed }) => [{ width: cardW }, pressed && { opacity: 0.85 }]}
            accessibilityLabel={`${t.title}, ${t.snippets.length} moments`}
          >
            <Collage moments={t.snippets} size={cardW} color={kindColor(t.kind)} />
            <Text style={styles.threadTitle} numberOfLines={1}>
              {kindEmoji(t.kind)} {t.title.replace(/ this year$/, '')}
            </Text>
            <Text style={styles.threadCount}>
              {t.snippets.length} {t.snippets.length === 1 ? 'moment' : 'moments'} · {span}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A square of up to four photos: one fills it, two split it, three are one big and two small, four a grid. */
function Collage({ moments, size, color }: { moments: Week['snippets']; size: number; color: string }) {
  const photos = moments.filter((x) => x.media[0]).slice(0, 4);
  const g = 3;
  const half = (size - g) / 2;
  if (!photos.length) return <View style={[styles.collage, { width: size, height: size, backgroundColor: `${color}26` }]} />;
  const tile = (x: Week['snippets'][number], w: number, h: number) => (
    <MediaThumb key={x.id} item={x.media[0]} style={{ width: w, height: h }} rounded={0} showPlay={false} />
  );
  return (
    <View style={[styles.collage, { width: size, height: size }]}>
      {photos.length === 1 ? (
        tile(photos[0], size, size)
      ) : photos.length === 2 ? (
        <View style={{ flexDirection: 'row', gap: g }}>{photos.map((x) => tile(x, half, size))}</View>
      ) : photos.length === 3 ? (
        <View style={{ flexDirection: 'row', gap: g }}>
          {tile(photos[0], half, size)}
          <View style={{ gap: g }}>{photos.slice(1).map((x) => tile(x, half, half))}</View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: g }}>{photos.map((x) => tile(x, half, half))}</View>
      )}
    </View>
  );
}

/** The year so far in three numbers: moments kept, weeks kept, people you were with. */
function YearRecap({ weeks, moments, people }: { weeks: Week[]; moments: Week['snippets']; people: number }) {
  const year = parseISODate(today()).getFullYear();
  const inYear = (d: string) => parseISODate(d).getFullYear() === year;
  const stats = [
    { n: moments.filter((m) => inYear(m.happenedOn)).length, label: 'moments' },
    { n: weeks.filter((w) => w.status !== 'draft' && inYear(w.weekStart)).length, label: 'weeks kept' },
    { n: people, label: people === 1 ? 'person' : 'people' },
  ];
  return (
    <View>
      <Text style={styles.recapTitle}>Your {year} so far</Text>
      <View style={styles.recapRow}>
        {stats.map((x) => (
          <View key={x.label} style={styles.recapStat}>
            <Text style={styles.recapN}>{x.n}</Text>
            <Text style={styles.recapLabel}>{x.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** What kinds of moments you keep most this year, as bars. */
function WhatYouKeep({ moments }: { moments: Week['snippets'] }) {
  const year = parseISODate(today()).getFullYear();
  const counts = new Map<string, number>();
  for (const m of moments) {
    if (parseISODate(m.happenedOn).getFullYear() !== year) continue;
    for (const k of m.kinds) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const max = top[0]?.[1] ?? 1;
  return (
    <Card style={styles.patterns}>
      <Text style={type.cardTitle}>What you keep most</Text>
      {top.length ? (
        <>
          <Text style={[type.small, { marginTop: 4 }]}>
            {top[1] && top[1][1] === top[0][1]
              ? 'The kinds of moments you saved this year.'
              : `You saved more “${kindLabel(top[0][0])}” moments than any other kind.`}
          </Text>
          <View style={{ gap: 10, marginTop: 14 }}>
            {top.map(([k, n]) => (
              <Pressable
                key={k}
                onPress={() => router.push({ pathname: '/thread/[kind]', params: { kind: k } })}
                style={styles.barRow}
                accessibilityLabel={`${n} ${kindLabel(k)} moments`}
              >
                <Text style={styles.barLabel} numberOfLines={1}>
                  {kindEmoji(k)} {kindLabel(k)}
                </Text>
                <View style={styles.barTrack}>
                  <View style={[styles.bar, { width: `${(n / max) * 100}%`, backgroundColor: kindColor(k) }]} />
                </View>
                <Text style={styles.barN}>{n}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <Text style={[type.small, { marginTop: 8 }]}>Mark what kind of moment each one is, and you’ll see what you keep most.</Text>
      )}
    </Card>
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
 * A week on the timeline: its dates as the heading with how it was beside them, your line about the
 * week, then its moments as a row of photos. Each photo opens its moment; the dates open the week.
 */
function WeekEntry({ week }: { week: Week }) {
  const { width } = useWindowDimensions();
  const [sheet, setSheet] = useState(false);
  const backfill = useMutation({
    mutationFn: (reflection?: WeekReflection) => keepPastWeek(week.weekStart, reflection),
    onSuccess: async () => {
      setSheet(false);
      await invalidateSnippets();
      celebrateWeekKept(week.weekStart, week.snippets.length);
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
  const edge = week.rating ? ratingColors[week.rating] : colors.hairlineStrong;
  const inner = width - gutter * 2 - EDGE_W - EDGE_PAD;

  return (
    <View style={[styles.week, { borderLeftColor: edge }]}>
      <Pressable
        onPress={() => router.push({ pathname: '/week/[weekStart]', params: { weekStart: week.weekStart } })}
        style={({ pressed }) => [styles.weekHead, pressed && { opacity: 0.6 }]}
        accessibilityRole="button"
        accessibilityLabel={`Week of ${formatWeekRange(week.weekStart)}${meta ? `, ${meta.label.toLowerCase()} week` : ''}`}
      >
        <Text style={styles.weekDates}>{formatWeekRange(week.weekStart)}</Text>
        {meta && week.rating ? (
          <View style={styles.rating}>
            <View style={[styles.ratingDot, { backgroundColor: ratingColors[week.rating] }]} />
            <Text style={styles.ratingText}>{meta.label}</Text>
          </View>
        ) : unshared ? (
          <Text style={styles.ratingText}>Not kept yet</Text>
        ) : null}
      </Pressable>
      {week.line ? <Text style={styles.line}>{week.line}</Text> : null}

      <WeekPhotos moments={moments} width={inner} />

      {unshared ? (
        <TextButton
          title="Keep this week"
          onPress={() => setSheet(true)}
          disabled={backfill.isPending}
          style={{ fontSize: 15, marginTop: 10, alignSelf: 'flex-start' }}
        />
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

/**
 * A week's photos filling the width: one goes wide, two split in half, three make a mosaic
 * (the first large, the other two stacked beside it). Each opens its moment.
 */
function WeekPhotos({ moments, width }: { moments: Week['snippets']; width: number }) {
  const g = PHOTO_GAP;
  let boxes: { w: number; h: number }[];
  if (moments.length === 1) boxes = [{ w: width, h: Math.round(width * 0.62) }];
  else if (moments.length === 2) {
    const w = (width - g) / 2;
    boxes = [{ w, h: w }, { w, h: w }];
  } else {
    const small = (width - g) / 3;
    const big = width - g - small;
    boxes = [{ w: big, h: small * 2 + g }, { w: small, h: small }, { w: small, h: small }];
  }
  const tile = (i: number) => {
    const s = moments[i];
    const { w, h } = boxes[i];
    return (
      <Pressable
        key={s.id}
        onPress={() => openMoment(s.id)}
        style={({ pressed }) => [{ width: w, height: h }, pressed && { opacity: 0.85 }]}
        accessibilityLabel={s.title || 'A moment'}
      >
        {s.media[0] ? (
          <MediaThumb item={s.media[0]} style={{ width: w, height: h }} rounded={10} showPlay={false} />
        ) : (
          <View style={[styles.noPhoto, { width: w, height: h }]}>
            <Text style={styles.noPhotoText} numberOfLines={3}>{s.title || 'A moment'}</Text>
          </View>
        )}
      </Pressable>
    );
  };
  if (!moments.length) return null;
  if (moments.length >= 3) {
    return (
      <View style={[styles.photos, { flexWrap: 'nowrap' }]}>
        {tile(0)}
        <View style={{ gap: g }}>{[1, 2].map(tile)}</View>
      </View>
    );
  }
  return <View style={styles.photos}>{moments.map((_, i) => tile(i))}</View>;
}

type Tab = 'timeline' | 'threads' | 'insights' | 'calendar';
const TABS: { value: Tab; label: string; Icon: typeof Clock }[] = [
  { value: 'timeline', label: 'Timeline', Icon: Clock },
  { value: 'threads', label: 'Threads', Icon: Sparkles },
  { value: 'insights', label: 'Insights', Icon: Lightbulb },
  { value: 'calendar', label: 'Calendar', Icon: CalendarDays },
];

/** Four ways into your weeks: the timeline, recaps gathered into threads, what your weeks say about you, and the calendar. */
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
const STICKY_H = 34;
const PHOTO_GAP = 5;
const EDGE_W = 3;
const EDGE_PAD = 12;

const styles = StyleSheet.create({
  // Month names as quiet dividers between the weeks.
  monthDivider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8, marginBottom: 16 },
  monthName: { fontFamily: type.screenTitle.fontFamily, fontSize: 26, fontWeight: '600', color: colors.ink, letterSpacing: -0.3 },
  stickyWrap: { position: 'absolute', top: 0, right: 12 },
  sticky: {
    height: STICKY_H,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.card,
    shadowColor: colors.shadow,
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  stickyText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  monthRule: { flex: 1, height: 1, backgroundColor: colors.accent, opacity: 0.35 },
  // The rating colour runs down the week's edge; the gap between weeks is larger than any gap inside one.
  week: { borderLeftWidth: EDGE_W, paddingLeft: EDGE_PAD, paddingVertical: 2, marginBottom: 30 },
  weekHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  weekDates: { fontSize: 17, fontWeight: '600', color: colors.ink },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ratingDot: { width: 8, height: 8, borderRadius: 4 },
  ratingText: { fontSize: 14, color: colors.ink2 },
  line: { fontFamily: type.quote.fontFamily, fontSize: 17, lineHeight: 23, color: colors.ink, marginTop: 4 },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: PHOTO_GAP, marginTop: 12 },
  noPhoto: { borderRadius: 10, backgroundColor: colors.fill, padding: 10, justifyContent: 'flex-end' },
  noPhotoText: { fontSize: 13, fontWeight: '500', color: colors.ink2 },
  // Quiet weeks are a centred marker, a different shape from a week, so they never read as a caption.
  quiet: {
    alignSelf: 'center',
    marginTop: -6,
    marginBottom: 30,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.hairlineStrong,
  },
  quietText: { fontSize: 13, color: colors.ink3 },
  quietAdd: { color: colors.accent, fontWeight: '500' },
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
  threadGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GRID_GAP, rowGap: 18 },
  collage: { borderRadius: 14, overflow: 'hidden' },
  threadTitle: { fontSize: 15, fontWeight: '600', color: colors.ink, marginTop: 8 },
  threadCount: { fontSize: 13, color: colors.ink3, marginTop: 2 },
  recapTitle: { fontFamily: type.screenTitle.fontFamily, fontSize: 24, fontWeight: '600', color: colors.ink },
  recapRow: { flexDirection: 'row', gap: GRID_GAP, marginTop: 12 },
  recapStat: { flex: 1, paddingVertical: 14, paddingHorizontal: 12, borderRadius: 14, backgroundColor: colors.accentSoft },
  recapN: { fontFamily: type.screenTitle.fontFamily, fontSize: 28, fontWeight: '600', color: colors.accent },
  recapLabel: { fontSize: 13, color: colors.ink2, marginTop: 2 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barLabel: { width: 128, fontSize: 14, color: colors.ink },
  barTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.fill, overflow: 'hidden' },
  bar: { height: 10, borderRadius: 5 },
  barN: { width: 22, textAlign: 'right', fontSize: 13, color: colors.ink2, fontVariant: ['tabular-nums'] },
});
