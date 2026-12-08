import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { MoreHorizontal } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BackBar } from '../../components/BackBar';
import { MediaThumb } from '../../components/media';
import { Avatar, EmptyState, Loading, Screen } from '../../components/ui';
import { WeekBlock } from '../../components/WeekBlock';
import { api, type Snippet } from '../../lib/api';
import { invalidateFriends, useArchive, useFriendHistory, useFriends } from '../../lib/queries';
import { blockUser, reportContent } from '../../lib/safety';
import { formatWeekRange } from '../../lib/week';
import { colors, gutter, iconStroke, type } from '../../theme';

const GAP = 3;

/**
 * A friend's page: who they are, then what they've shared with you. Grid is a photo per moment, a row
 * per week; Weeks is the same week block as everywhere else; Together is your moments with them.
 */
export default function FriendProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const friends = useFriends();
  const friend = friends.data?.find((f) => f.id === id);
  const history = useFriendHistory(id);
  const { width } = useWindowDimensions();
  const [view, setView] = useState<View_>('grid');
  const tile = Math.floor((width - gutter * 2 - GAP * 2) / 3);

  const moments = useMemo(
    () =>
      (history.data ?? [])
        .flatMap((w) => w.snippets)
        .sort((a, b) => b.happenedOn.localeCompare(a.happenedOn) || b.createdAt.localeCompare(a.createdAt)),
    [history.data],
  );
  const weeks = history.data?.length ?? 0;
  // Your own moments where you tagged them: "Moments together".
  const archive = useArchive();
  const together = useMemo(
    () =>
      (archive.data ?? [])
        .flatMap((w) => w.snippets)
        .filter((s) => s.tagged.some((p) => p.id === id))
        .sort((a, b) => b.happenedOn.localeCompare(a.happenedOn)),
    [archive.data, id],
  );

  const remove = useMutation({
    mutationFn: () => api.removeFriend(id),
    onSuccess: async () => {
      await invalidateFriends();
      router.back();
    },
  });

  const confirmRemove = () =>
    Alert.alert(`Remove ${friend?.displayName}?`, 'You’ll stop seeing each other’s weeks. They won’t be notified.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => remove.mutate() },
    ]);

  const more = () => {
    if (!friend) return;
    const actions = [
      { title: 'Remove friend', run: confirmRemove, destructive: true },
      { title: 'Report', run: () => reportContent({ userId: id }, 'person') },
      { title: 'Block', run: () => blockUser(id, friend.displayName, () => router.back()), destructive: true },
    ];
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: [...actions.map((a) => a.title), 'Cancel'],
          cancelButtonIndex: actions.length,
          destructiveButtonIndex: actions.flatMap((a, i) => (a.destructive ? [i] : [])),
        },
        (i) => actions[i]?.run(),
      );
    } else {
      Alert.alert(friend.displayName, undefined, [
        ...actions.map((a) => ({ text: a.title, onPress: a.run, style: a.destructive ? ('destructive' as const) : undefined })),
        { text: 'Cancel', style: 'cancel' as const },
      ]);
    }
  };

  const weekRows = (history.data ?? [])
    .filter((w) => w.snippets.length)
    .sort((a, b) => b.weekStart.localeCompare(a.weekStart));
  const tabs: { value: View_; label: string }[] = [
    { value: 'grid', label: 'Grid' },
    { value: 'weeks', label: 'Weeks' },
    ...(together.length ? [{ value: 'together' as const, label: 'Together' }] : []),
  ];

  const gridOf = (items: Snippet[]) => (
    <View style={styles.grid}>
      {items.map((s) => (
        <Pressable
          key={s.id}
          onPress={() => router.push({ pathname: '/snippet/[id]', params: { id: s.id } })}
          style={({ pressed }) => [{ width: tile, height: tile }, pressed && { opacity: 0.8 }]}
          accessibilityLabel={s.title || 'A moment'}
        >
          {s.media[0] ? (
            <MediaThumb item={s.media[0]} style={{ width: tile, height: tile }} rounded={0} showPlay={false} />
          ) : (
            <View style={[styles.noPhoto, { width: tile, height: tile }]}>
              <Text style={styles.noPhotoText} numberOfLines={4}>{s.title || 'A moment'}</Text>
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <BackBar
        right={
          friend ? (
            <Pressable onPress={more} hitSlop={12} accessibilityLabel="More options">
              <MoreHorizontal size={24} color={colors.ink} strokeWidth={iconStroke} />
            </Pressable>
          ) : undefined
        }
      />
      <Screen contentStyle={{ paddingTop: 0 }}>
        {friend ? (
          <View style={styles.head}>
            <Avatar name={friend.displayName} url={friend.avatarUrl} size={72} />
            <View style={{ flex: 1 }}>
              <Text style={type.heading}>{friend.displayName}</Text>
              <Text style={type.small}>
                {[
                  friend.username ? `@${friend.username}` : null,
                  weeks ? `${weeks} ${weeks === 1 ? 'week' : 'weeks'}` : null,
                  together.length ? `${together.length} together` : null,
                ].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </View>
        ) : null}

        <View style={styles.tabs} accessibilityRole="tablist">
          {tabs.map((t) => (
            <Pressable
              key={t.value}
              onPress={() => setView(t.value)}
              style={[styles.tab, view === t.value && styles.tabOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: view === t.value }}
            >
              <Text style={[styles.tabText, view === t.value && styles.tabTextOn]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>

        {history.isLoading ? (
          <Loading />
        ) : view === 'together' ? (
          gridOf(together)
        ) : !moments.length ? (
          <EmptyState
            title="Nothing here yet"
            body="Moments they share in weeks you both keep will collect here."
          />
        ) : view === 'weeks' ? (
          weekRows.map((w, i) => (
            <WeekBlock
              key={w.weekStart}
              head={<Text style={styles.weekDates}>{formatWeekRange(w.weekStart)}</Text>}
              moments={w.snippets}
              last={i === weekRows.length - 1}
            />
          ))
        ) : (
          weekRows.map((w) => (
            <View key={w.weekStart} style={{ marginBottom: 14 }}>
              <Text style={styles.rowLabel}>{formatWeekRange(w.weekStart)}</Text>
              {gridOf(w.snippets)}
            </View>
          ))
        )}
      </Screen>
    </View>
  );
}

type View_ = 'grid' | 'weeks' | 'together';

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 14 },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: -gutter,
    marginBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairlineStrong,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.ink },
  tabText: { fontSize: 14, color: colors.ink2, fontWeight: '500' },
  tabTextOn: { color: colors.ink, fontWeight: '600' },
  rowLabel: { fontSize: 12, color: colors.ink2, marginBottom: 6 },
  weekDates: { fontSize: 16, fontWeight: '600', color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  noPhoto: { backgroundColor: colors.fill, padding: 8, justifyContent: 'flex-end' },
  noPhotoText: { fontSize: 13, fontWeight: '600', color: colors.ink },
});
