import { useMutation } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Check, ImagePlus, Lock, Plus, Users } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { GettingStartedCard, LastWeekCard } from '../../components/HomeCards';
import { KeepWeekSheet } from '../../components/KeepWeekSheet';
import { MiniCalendar } from '../../components/MiniCalendar';
import { MediaThumb } from '../../components/media';
import { Card, ErrorNote, Loading, PrimaryButton, Screen, ScreenHeader } from '../../components/ui';
import { api, kindLabel, type Snippet } from '../../lib/api';
import { track } from '../../lib/analytics';
import { openEditor } from '../../lib/nav';
import { invalidateSnippets, useMyWeek } from '../../lib/queries';
import { useOnline } from '../../lib/useOnline';
import { useTick } from '../../lib/useTick';
import {
  DAY_SHORT, currentWeekStart, dayIndex, isSunday, today, weekDays, type ISODate,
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
    mutationFn: (line: string) => api.publishWeek(wk, line),
    onSuccess: async () => {
      setKeeping(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      track('week_kept', { moments: count, shared: sharedCount });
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
      <ScreenHeader
        title="This week"
        right={
          <Pressable
            onPress={() => router.navigate('/lookback')}
            hitSlop={8}
            style={({ pressed }) => [{ marginTop: 4 }, pressed && { opacity: 0.7 }]}
          >
            <MiniCalendar weekStart={wk} today={t} />
          </Pressable>
        }
      />

      <LastWeekCard weekStart={wk} />
      <GettingStartedCard weekStart={wk} momentsThisWeek={count} />
      <PromptCard
        count={count}
        sunday={sunday}
        published={published}
        line={week.data?.line ?? null}
        onAdd={() => openEditor({ weekStart: wk })}
      />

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
              canAdd={canAdd && !published}
              onAdd={() => openEditor({ weekStart: wk, day })}
            />
          ))}
        </View>
      )}

      {sunday && !published ? (
        <PrimaryButton
          title="Keep your week"
          onPress={() => setKeeping(true)}
          disabled={count === 0 || !online}
          loading={publish.isPending}
          style={{ marginTop: 20 }}
        />
      ) : null}
      {!sunday && !published ? <KeepOnSunday /> : null}
      <KeepWeekSheet
        visible={keeping}
        count={count}
        sharedCount={sharedCount}
        loading={publish.isPending}
        onKeep={(line) => publish.mutate(line)}
        onClose={() => setKeeping(false)}
      />
    </Screen>
  );
}

function PromptCard({ count, sunday, published, line, onAdd }: {
  count: number; sunday: boolean; published: boolean; line: string | null; onAdd: () => void;
}) {
  if (published) {
    return (
      <Card onPress={() => router.navigate('/lookback')} style={styles.prompt}>
        <Check size={26} color={colors.accent} strokeWidth={1.5} />
        <View style={{ flex: 1 }}>
          <Text style={type.prompt}>Your week is kept.</Text>
          {line ? <Text style={[type.quote, { marginTop: 4 }]}>“{line}”</Text> : null}
          <Text style={[type.secondary, { marginTop: 2, color: colors.accent }]}>See it in your Lookback →</Text>
        </View>
      </Card>
    );
  }
  const full = count >= MAX;
  return (
    <Card style={styles.prompt}>
      <View style={{ flex: 1, gap: 12 }}>
        <View style={styles.promptHead}>
          <Text style={[type.prompt, { flex: 1 }]}>
            {full ? 'These are your 3.' : sunday ? 'Looking back, what mattered?' : 'What mattered this week?'}
          </Text>
          <View style={styles.slots} accessible accessibilityLabel={`${count} of ${MAX} moments`}>
            {Array.from({ length: MAX }, (_, i) => (
              <View key={i} style={[styles.slot, i < count && styles.slotOn]} />
            ))}
          </View>
        </View>
        {full ? (
          <Text style={type.secondary}>Tap one to change it.</Text>
        ) : (
          // Photo first: you know what happened from your photos, and the photo knows the day.
          <Pressable
            onPress={onAdd}
            accessibilityRole="button"
            style={({ pressed }) => [styles.addPhotos, pressed && { opacity: 0.85 }]}
          >
            <ImagePlus size={20} color={colors.accentInk} strokeWidth={iconStroke} />
            <Text style={styles.addPhotosText}>Add from your photos</Text>
          </Pressable>
        )}
      </View>
    </Card>
  );
}

/** Keeping happens on Sunday. Until then the button is there, quietly waiting, so the ritual is visible. */
function KeepOnSunday() {
  const days = 6 - dayIndex(today());
  const when = days === 1 ? 'Opens tomorrow' : `Opens in ${days} days`;
  return (
    <View style={{ marginTop: 20 }}>
      <View style={styles.keepWaiting} accessibilityRole="button" accessibilityState={{ disabled: true }}>
        <Lock size={16} color={colors.ink3} strokeWidth={iconStroke} />
        <Text style={styles.keepWaitingText}>Keep your week on Sunday</Text>
      </View>
      <Text style={[type.caption, styles.footnote]}>{when} · or by Tuesday</Text>
    </View>
  );
}

function DayRow({ day, label, isToday, isFuture, snippets, canAdd, onAdd }: {
  day: ISODate; label: string; isToday: boolean; isFuture: boolean;
  snippets: Snippet[]; canAdd: boolean; onAdd: () => void;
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
        {/* Each open day keeps a quiet "+", for a moment without a photo to date it. */}
        {!snippets.length ? (
          !isFuture && canAdd ? (
            <Pressable
              onPress={onAdd}
              accessibilityRole="button"
              accessibilityLabel={`Add a moment on ${label}`}
              hitSlop={{ top: 8, bottom: 8 }}
              style={({ pressed }) => [styles.emptyDay, styles.addDay, pressed && { opacity: 0.6 }]}
            >
              <View style={[styles.plus, isToday && styles.plusToday]}>
                <Plus size={13} color={isToday ? colors.accent : colors.ink3} strokeWidth={2} />
              </View>
            </Pressable>
          ) : (
            <View style={styles.emptyDay}>{!isFuture ? <View style={styles.dash} /> : null}</View>
          )
        ) : null}
      </View>
    </View>
  );
}

function MomentCard({ snippet, onPress }: { snippet: Snippet; onPress: () => void }) {
  const cover = snippet.media[0];
  const shared = snippet.visibility === 'friends';
  const AudienceIcon = shared ? Users : Lock;
  return (
    <Card onPress={onPress} style={styles.moment}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={type.cardTitle} numberOfLines={2}>{snippet.title || 'Untitled moment'}</Text>
        {snippet.reflection ? (
          <Text style={[type.preview, { marginTop: 3 }]} numberOfLines={1}>
            {snippet.reflection}
          </Text>
        ) : null}
        <View style={styles.audience}>
          <AudienceIcon size={12} color={colors.ink3} strokeWidth={iconStroke} />
          <Text style={styles.audienceText}>
            {shared ? 'Shared with friends' : 'Just for me'}
            {kindLabel(snippet.kind) ? ` · ${kindLabel(snippet.kind)}` : ''}
          </Text>
        </View>
      </View>
      {cover ? <MediaThumb item={cover} style={styles.thumb} rounded={12} /> : null}
    </Card>
  );
}

const LABEL_W = 52;

const styles = StyleSheet.create({
  prompt: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, marginBottom: 22 },
  promptHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  slots: { flexDirection: 'row', gap: 5 },
  slot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.25, borderColor: colors.accentBorder },
  slotOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  addPhotos: {
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  addPhotosText: { color: colors.accentInk, fontSize: 17, fontWeight: '500' },
  keepWaiting: {
    height: 54,
    borderRadius: 16,
    backgroundColor: colors.fill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairlineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  keepWaitingText: { color: colors.ink2, fontSize: 17, fontWeight: '500' },
  plus: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusToday: { borderColor: colors.accentBorder, backgroundColor: colors.accentSoft },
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
  moment: { flexDirection: 'row', alignItems: 'center', padding: 14, paddingLeft: 16 },
  thumb: { width: 64, height: 64 },
  audience: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  audienceText: { fontSize: 12, color: colors.ink2 },
  emptyDay: { flex: 1, justifyContent: 'center' },
  addDay: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 4 },
  dash: { width: 14, height: 1, backgroundColor: colors.hairlineStrong },
  footnote: { textAlign: 'center', marginTop: 8 },
});
