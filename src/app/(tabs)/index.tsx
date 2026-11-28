import { useMutation } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Check, Clock, Lock, Plus, Sparkles, Users } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import { GettingStartedCard, LastWeekCard } from '../../components/HomeCards';
import { KeepWeekSheet } from '../../components/KeepWeekSheet';
import { WeekCalendar } from '../../components/WeekCalendar';
import { MediaThumb } from '../../components/media';
import { KindTag } from '../../components/KindTag';
import { Avatar, Card, ErrorNote, Loading, PrimaryButton, Screen, ScreenHeader } from '../../components/ui';
import { api, type Snippet, type WeekReflection } from '../../lib/api';
import { track } from '../../lib/analytics';
import { openEditor } from '../../lib/nav';
import { invalidateSnippets, useMyWeek } from '../../lib/queries';
import { useOnline } from '../../lib/useOnline';
import { useTick } from '../../lib/useTick';
import {
  DAY_SHORT, currentWeekStart, formatWeekRange, isSunday, today, untilSunday, weekDays, type ISODate,
} from '../../lib/week';
import { colors, iconStroke, type } from '../../theme';

const MAX = 3;

export default function Home() {
  useTick(30_000);
  const wk = currentWeekStart();
  const t = today();
  const sunday = isSunday();
  const week = useMyWeek(wk);
  const online = useOnline();

  const [keeping, setKeeping] = useState(false);
  const publish = useMutation({
    mutationFn: (reflection: WeekReflection) => api.publishWeek(wk, reflection),
    onSuccess: async (_, reflection) => {
      setKeeping(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      track('week_kept', { moments: count, shared: sharedCount, rated: reflection.rating !== null });
      await invalidateSnippets();
    },
  });

  const snippets = week.data?.snippets ?? [];
  const count = snippets.length;
  const sharedCount = snippets.filter((s) => s.visibility === 'friends').length;
  const published = week.data?.status === 'published';
  const canAdd = count < MAX;

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={week.isRefetching} onRefresh={() => week.refetch()} tintColor={colors.ink3} />}
    >
      <Image
        source={require('../../../assets/wordmark.png')}
        style={styles.wordmark}
        contentFit="contain"
        accessibilityLabel="Snippets"
      />
      <ScreenHeader title="This week" subline={formatWeekRange(wk)} right={<WeekCalendar weekStart={wk} today={t} />} />

      <LastWeekCard weekStart={wk} />
      <GettingStartedCard weekStart={wk} momentsThisWeek={count} />
      <PromptCard count={count} sunday={sunday} published={published} line={week.data?.line ?? null} />
      {canAdd && !published ? (
        // No date needed: pick a photo from any day this week and the photo dates the moment.
        <Card dashed onPress={() => openEditor({ weekStart: wk })} style={styles.addAny}>
          <Plus size={18} color={colors.accent} strokeWidth={iconStroke} />
          <Text style={styles.addText}>Add a moment from this week</Text>
        </Card>
      ) : null}

      {week.isLoading ? (
        <Loading />
      ) : week.isError ? (
        <ErrorNote error={week.error} onRetry={() => week.refetch()} />
      ) : (
        <View style={styles.timeline}>
          <View style={styles.rail} />
          {weekDays(wk).map((day, i) => (
            <DayRow
              key={day}
              day={day}
              label={DAY_SHORT[i]}
              isToday={day === t}
              isFuture={day > t}
              snippets={snippets.filter((s) => s.happenedOn === day)}
            />
          ))}
        </View>
      )}

      {!published ? (
        <>
          {/* Always visible so the Sunday ritual is clear; it only opens on Sunday. */}
          <PrimaryButton
            title={sunday ? 'Save and share your week' : 'Save and share on Sunday'}
            onPress={() => setKeeping(true)}
            disabled={!sunday || count === 0 || !online}
            loading={publish.isPending}
            style={[{ marginTop: 20 }, !sunday && styles.waiting]}
          />
          {!sunday ? <SundayCountdown /> : null}
        </>
      ) : null}
      <KeepWeekSheet
        visible={keeping}
        count={count}
        sharedCount={sharedCount}
        loading={publish.isPending}
        onKeep={(reflection) => publish.mutate(reflection)}
        onClose={() => setKeeping(false)}
      />
    </Screen>
  );
}

function PromptCard({ count, sunday, published, line }: {
  count: number; sunday: boolean; published: boolean; line: string | null;
}) {
  let title: string;
  let sub: string;
  if (published) {
    title = 'Your week is kept.';
    sub = 'See it in your Lookback';
  } else if (sunday) {
    title = 'Looking back, what mattered this week?';
    sub = count === 0
      ? 'Add up to 3 moments from any day, then keep your week.'
      : `${count} of 3 moments. Keep your week when you’re ready.`;
  } else {
    title = 'What mattered to you this week?';
    sub = count >= MAX ? 'These are your 3. Tap one to change it.' : 'Up to 3 moments, from any day this week.';
  }
  const Icon = published ? Check : Sparkles;
  return (
    <Card onPress={published ? () => router.navigate('/lookback') : undefined} style={styles.prompt}>
      <Icon size={26} color={colors.accent} strokeWidth={1.5} />
      <View style={{ flex: 1 }}>
        <Text style={type.prompt}>{title}</Text>
        {published && line ? (
          <Text style={[type.quote, { marginTop: 4 }]}>“{line}”</Text>
        ) : null}
        <Text style={[type.secondary, { marginTop: 2 }, published && { color: colors.accent }]}>
          {sub}
          {published ? ' →' : ''}
        </Text>
      </View>
    </Card>
  );
}

function DayRow({ label, isToday, isFuture, snippets }: {
  day: ISODate; label: string; isToday: boolean; isFuture: boolean; snippets: Snippet[];
}) {
  return (
    <View style={styles.dayRow}>
      <View style={styles.labelCol}>
        <Text
          style={[
            styles.dayLabel,
            isToday && { color: colors.accent, fontWeight: '500' },
            isFuture && { color: colors.ink3 },
          ]}
        >
          {label}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 10 }}>
        {snippets.map((s) => (
          <MomentCard key={s.id} snippet={s} onPress={() => openEditor({ weekStart: s.weekStart, id: s.id })} />
        ))}
        {!snippets.length ? (
          <View style={styles.emptyDay}>{!isFuture ? <View style={styles.dash} /> : null}</View>
        ) : null}
      </View>
    </View>
  );
}

/** "Opens in 1d 4h 12m": ticks down to Sunday (the screen re-renders every 30s). */
function SundayCountdown() {
  const { days, hours, minutes } = untilSunday();
  const parts = [days ? `${days}d` : null, days || hours ? `${hours}h` : null, `${String(minutes).padStart(days || hours ? 2 : 1, '0')}m`];
  const left = parts.filter(Boolean).join(' ');
  return (
    <View style={styles.countdown} accessibilityLabel={`Opens on Sunday, in ${days} days ${hours} hours ${minutes} minutes`}>
      <Clock size={13} color={colors.accent} strokeWidth={iconStroke} />
      <Text style={styles.countdownText}>
        Opens in <Text style={styles.countdownTime}>{left}</Text>
      </Text>
    </View>
  );
}

/** "Dad", "Dad and Sarah", "Dad, Sarah and 2 others" */
function withNames(names: string[]) {
  if (names.length <= 2) return names.join(' and ');
  return `${names[0]}, ${names[1]} and ${names.length - 2} other${names.length > 3 ? 's' : ''}`;
}

function MomentCard({ snippet, onPress }: { snippet: Snippet; onPress: () => void }) {
  const cover = snippet.media[0];
  const shared = snippet.visibility === 'friends';
  const AudienceIcon = shared ? Users : Lock;
  const people = snippet.tagged;
  return (
    <Card onPress={onPress} style={styles.moment}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={type.cardTitle} numberOfLines={2}>{snippet.title || 'Untitled moment'}</Text>
        {snippet.reflection ? (
          <Text style={[type.preview, styles.reflection]} numberOfLines={3}>
            {snippet.reflection}
          </Text>
        ) : null}
        {snippet.kinds.length ? (
          <View style={styles.kinds}>
            {snippet.kinds.map((k) => <KindTag key={k} kind={k} />)}
          </View>
        ) : null}
        {people.length ? (
          <View style={styles.people}>
            <View style={styles.faces}>
              {people.slice(0, 3).map((p, i) => (
                <View key={p.id} style={[styles.face, i > 0 && { marginLeft: -6 }]}>
                  <Avatar name={p.displayName} url={p.avatarUrl} size={18} />
                </View>
              ))}
            </View>
            <Text style={styles.peopleText} numberOfLines={1}>with {withNames(people.map((p) => p.displayName))}</Text>
          </View>
        ) : null}
        <View style={styles.audience}>
          <AudienceIcon size={12} color={colors.ink3} strokeWidth={iconStroke} />
          <Text style={styles.audienceText}>{shared ? 'Shared with friends' : 'Just for me'}</Text>
        </View>
      </View>
      {cover ? <MediaThumb item={cover} style={styles.thumb} rounded={12} /> : null}
    </Card>
  );
}

const LABEL_W = 52;

const styles = StyleSheet.create({
  // The wordmark is 1287×439.
  wordmark: { width: 112, height: 112 * (439 / 1287), alignSelf: 'center', marginTop: 4, marginBottom: 4 },
  prompt: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, marginBottom: 22 },
  timeline: { position: 'relative' },
  rail: {
    position: 'absolute',
    left: LABEL_W / 2 - 0.5,
    top: 6,
    bottom: 6,
    width: 1,
    backgroundColor: colors.hairlineStrong,
  },
  dayRow: { flexDirection: 'row', alignItems: 'stretch', marginBottom: 12, minHeight: 34 },
  labelCol: { width: LABEL_W, marginRight: 12, alignItems: 'center', justifyContent: 'center' },
  dayLabel: {
    fontSize: 17,
    color: colors.ink2,
    backgroundColor: colors.bg,
    paddingVertical: 4,
    textAlign: 'center',
    minWidth: 40,
  },
  moment: { flexDirection: 'row', alignItems: 'flex-start', padding: 14, paddingLeft: 16 },
  thumb: { width: 64, height: 64 },
  // Up to three tight lines, so a thought reads as a thought rather than a few cut-off words.
  reflection: { marginTop: 3, fontSize: 15, lineHeight: 19 },
  countdown: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 10 },
  countdownText: { fontSize: 14, color: colors.ink2 },
  countdownTime: { color: colors.accent, fontWeight: '600', fontVariant: ['tabular-nums'] },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 7 },
  people: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 7 },
  faces: { flexDirection: 'row' },
  face: { borderRadius: 10, borderWidth: 1.5, borderColor: colors.card },
  peopleText: { flex: 1, fontSize: 12, color: colors.ink2 },
  audience: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  audienceText: { fontSize: 12, color: colors.ink2 },
  addText: { color: colors.accent, fontSize: 17, fontWeight: '500' },
  addAny: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: -8, marginBottom: 22 },
  waiting: { backgroundColor: colors.ink3, opacity: 0.55 },
  emptyDay: { flex: 1, justifyContent: 'center' },
  dash: { width: 14, height: 1, backgroundColor: colors.hairlineStrong },
});
