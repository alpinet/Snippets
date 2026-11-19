import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight, MoreHorizontal } from 'lucide-react-native';
import { useMemo } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BackBar } from '../../components/BackBar';
import { MediaThumb } from '../../components/media';
import { Avatar, Card, EmptyState, Loading, Screen } from '../../components/ui';
import { api, type Snippet } from '../../lib/api';
import { invalidateFriends, useArchive, useFriendHistory, useFriends } from '../../lib/queries';
import { blockUser, reportContent } from '../../lib/safety';
import { formatMonth, monthKey } from '../../lib/week';
import { colors, gutter, iconStroke, type } from '../../theme';

const GAP = 3;

/** A friend's page: who they are, then every moment they've shared with you as a photo grid, newest first. */
export default function FriendProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const friends = useFriends();
  const friend = friends.data?.find((f) => f.id === id);
  const history = useFriendHistory(id);
  const { width } = useWindowDimensions();
  const tile = Math.floor((width - gutter * 2 - GAP * 2) / 3);

  const moments = useMemo(
    () =>
      (history.data ?? [])
        .flatMap((w) => w.snippets)
        .sort((a, b) => b.happenedOn.localeCompare(a.happenedOn) || b.createdAt.localeCompare(a.createdAt)),
    [history.data],
  );
  const months = useMemo(() => {
    const out: { key: string; label: string; items: Snippet[] }[] = [];
    for (const s of moments) {
      const mk = monthKey(s.happenedOn);
      if (out[out.length - 1]?.key !== mk) out.push({ key: mk, label: formatMonth(s.happenedOn), items: [] });
      out[out.length - 1].items.push(s);
    }
    return out;
  }, [moments]);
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
            <Avatar name={friend.displayName} url={friend.avatarUrl} size={88} />
            <View style={{ flex: 1 }}>
              <Text style={type.heading}>{friend.displayName}</Text>
              {friend.username ? <Text style={type.secondary}>@{friend.username}</Text> : null}
              {moments.length ? (
                <Text style={[type.small, { marginTop: 6 }]}>
                  {moments.length} {moments.length === 1 ? 'moment' : 'moments'} shared with you · {weeks}{' '}
                  {weeks === 1 ? 'week' : 'weeks'}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {friend && together.length ? (
          <Card
            style={styles.together}
            onPress={() => router.push({ pathname: '/thread/[kind]', params: { kind: 'with', person: id } })}
          >
            <View style={styles.togetherThumbs}>
              {together.slice(0, 4).map((s) =>
                s.media[0] ? <MediaThumb key={s.id} item={s.media[0]} style={styles.togetherThumb} rounded={8} showPlay={false} /> : null,
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={type.cardTitle}>Moments together</Text>
              <Text style={type.small}>
                {together.length} of yours with {friend.displayName}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.ink3} strokeWidth={iconStroke} />
          </Card>
        ) : null}

        {history.isLoading ? (
          <Loading />
        ) : !moments.length ? (
          <EmptyState
            title="Nothing here yet"
            body="Moments they share in weeks you both keep will collect here."
          />
        ) : (
          months.map((m) => (
            <View key={m.key} style={{ marginBottom: 18 }}>
              <Text style={[type.label, { marginBottom: 8 }]}>{m.label}</Text>
              <View style={styles.grid}>
                {m.items.map((s) => (
                  <Pressable
                    key={s.id}
                    onPress={() => router.push({ pathname: '/snippet/[id]', params: { id: s.id } })}
                    style={({ pressed }) => [{ width: tile, height: tile }, pressed && { opacity: 0.8 }]}
                    accessibilityLabel={s.title || 'A moment'}
                  >
                    {s.media[0] ? (
                      <MediaThumb item={s.media[0]} style={{ width: tile, height: tile }} rounded={4} />
                    ) : (
                      <View style={[styles.noPhoto, { width: tile, height: tile }]}>
                        <Text style={type.small} numberOfLines={3}>{s.title || 'A moment'}</Text>
                      </View>
                    )}
                  </Pressable>
                ))}
              </View>
            </View>
          ))
        )}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 18, marginBottom: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  together: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginBottom: 22 },
  togetherThumbs: { flexDirection: 'row', gap: 3 },
  togetherThumb: { width: 36, height: 36 },
  noPhoto: { borderRadius: 4, backgroundColor: colors.fill, padding: 8, justifyContent: 'flex-end' },
});
