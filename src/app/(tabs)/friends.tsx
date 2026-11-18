import { router, useFocusEffect } from 'expo-router';
import { ChevronLeft, ChevronRight, Lock, UserPlus } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NudgeRow, openFriend } from '../../components/friends/common';
import { SharedWeek } from '../../components/friends/SharedWeek';
import {
  Avatar, Card, EmptyState, ErrorNote, Hairline, Loading, PrimaryButton, Screen, ScreenHeader, TextButton,
} from '../../components/ui';
import { track } from '../../lib/analytics';
import { useArchive, useFriends, useFriendsWeek, useMe, useMyWeek, useRequests } from '../../lib/queries';
import { formatWeekRange, isSunday, keepableWeekStart, socialWeekStart } from '../../lib/week';
import { colors, gutter, iconStroke, type } from '../../theme';

export default function Friends() {
  const current = socialWeekStart();
  const archive = useArchive();
  // Weeks you can page through: the current exchange, then every earlier week you kept
  // (keeping a week is what opens what friends shared in it).
  const weeks = useMemo(() => {
    const kept = (archive.data ?? [])
      .filter((w) => w.status === 'published' && w.weekStart < current)
      .map((w) => w.weekStart)
      .sort((a, b) => b.localeCompare(a));
    return [current, ...kept];
  }, [archive.data, current]);
  const [picked, setPicked] = useState<string | null>(null);
  const idx = Math.max(0, picked ? weeks.indexOf(picked) : 0);
  const wk = weeks[idx];
  const sunday = isSunday() && wk === current;
  // Sunday, or the Monday/Tuesday grace window for the week just ended.
  const canKeep = keepableWeekStart() === wk;
  const me = useMe();
  const week = useFriendsWeek(wk);
  const mine = useMyWeek(wk);
  const requests = useRequests();
  const friendList = useFriends();
  const incoming = requests.data?.filter((r) => r.direction === 'incoming').length ?? 0;

  const all = week.data ?? [];
  const notPosted = all.filter((f) => !f.posted);
  const locked = all.filter((f) => f.posted && !f.unlocked);
  const open = all.filter((f) => f.unlocked && f.snippets.length);

  // Reciprocity metric (§34): did people look at friends' weeks after sharing theirs?
  const hasOpen = open.length > 0;
  useFocusEffect(
    useCallback(() => {
      if (hasOpen) track('friends_viewed');
    }, [hasOpen]),
  );

  const refresh = () => Promise.all([week.refetch(), mine.refetch(), requests.refetch()]);

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={week.isRefetching} onRefresh={refresh} tintColor={colors.ink3} />}
    >
      <ScreenHeader
        title="Friends"
        right={
          <Pressable
            onPress={() => router.push('/friends/manage')}
            hitSlop={12}
            style={styles.headerIcon}
            accessibilityLabel={incoming ? `Add friends, ${incoming} requests` : 'Add friends'}
          >
            <UserPlus size={24} color={colors.ink} strokeWidth={iconStroke} />
            {incoming ? <View style={styles.dot} /> : null}
          </Pressable>
        }
      />

      {friendList.data?.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.people}
          contentContainerStyle={{ gap: 16, paddingHorizontal: gutter }}
        >
          {friendList.data.map((f) => (
            <Pressable
              key={f.id}
              onPress={() => openFriend(f.id)}
              style={({ pressed }) => [styles.person, pressed && { opacity: 0.7 }]}
              accessibilityLabel={`See ${f.displayName}’s page`}
            >
              <Avatar name={f.displayName} url={f.avatarUrl} size={60} />
              <Text style={styles.personName} numberOfLines={1}>{f.displayName}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <View style={styles.weekNav}>
        <Pressable
          onPress={() => setPicked(weeks[idx + 1])}
          disabled={idx >= weeks.length - 1}
          hitSlop={12}
          accessibilityLabel="Earlier week"
          style={idx >= weeks.length - 1 && styles.navOff}
        >
          <ChevronLeft size={22} color={colors.ink} strokeWidth={iconStroke} />
        </Pressable>
        <Text style={[type.subline, styles.weekLabel]}>
          {idx === 0 ? `${isSunday() ? 'This week' : 'Last week'} · ` : 'Week of '}{formatWeekRange(wk)}
        </Text>
        <Pressable
          onPress={() => setPicked(idx <= 1 ? null : weeks[idx - 1])}
          disabled={idx === 0}
          hitSlop={12}
          accessibilityLabel="Later week"
          style={idx === 0 && styles.navOff}
        >
          <ChevronRight size={22} color={colors.ink} strokeWidth={iconStroke} />
        </Pressable>
      </View>

      {week.isLoading || mine.isLoading ? (
        <Loading />
      ) : week.isError ? (
        <ErrorNote error={week.error} onRetry={refresh} />
      ) : all.length === 0 ? (
        <EmptyState
          title="Share a few moments with close friends"
          body="Optional. When you keep your week, you’ll see the moments your friends chose to share."
          action={<PrimaryButton title="Add friends" onPress={() => router.push('/friends/manage')} />}
        />
      ) : (
        <>
          {open.length ? (
            <SharedWeek weekStart={wk} open={open} notPosted={notPosted} sunday={sunday} meId={me.data?.id ?? ''} />
          ) : (
            <>
              {sunday && notPosted.length ? (
                <Card style={styles.listCard}>
                  <Text style={[type.cardTitle, { marginBottom: 6 }]}>Haven’t kept their week yet</Text>
                  {notPosted.map((f) => (
                    <NudgeRow key={f.friend.id} fw={f} />
                  ))}
                </Card>
              ) : null}

              {locked.length ? (
                <Card style={styles.listCard}>
                  <Text style={[type.cardTitle, { marginBottom: 6 }]}>
                    {sunday ? 'Kept their week' : 'Kept that week'}
                  </Text>
                  {locked.map((f) => (
                    <Pressable key={f.friend.id} style={styles.row} onPress={() => openFriend(f.friend.id)}>
                      <Avatar name={f.friend.displayName} url={f.friend.avatarUrl} size={40} />
                      <Text style={[type.body, { flex: 1, fontSize: 17 }]}>{f.friend.displayName}</Text>
                      <Lock size={16} color={colors.ink2} strokeWidth={iconStroke} />
                      <Text style={type.small}>{f.snippetCount ? `${f.snippetCount} shared` : 'kept privately'}</Text>
                    </Pressable>
                  ))}
                  <Hairline style={{ marginVertical: 12 }} />
                  {canKeep ? (
                    <View style={styles.lockedFooter}>
                      <Text style={[type.secondary, { flex: 1 }]}>
                        {sunday ? 'Keep your week to see what they shared.' : 'Keep last week by Tuesday to see what they shared.'}
                      </Text>
                      <TextButton title="Your week" onPress={() => router.navigate('/')} />
                    </View>
                  ) : (
                    <Text style={type.secondary}>
                      That week wasn’t kept, so what they shared stays with them. This Sunday is a fresh start.
                    </Text>
                  )}
                </Card>
              ) : null}

              {!locked.length && !(sunday && notPosted.length) ? (
                <EmptyState
                  title={sunday ? 'Nothing shared yet' : 'A quiet week'}
                  body={sunday ? 'Moments show up here as friends keep their weeks today.' : 'Nobody shared anything that week. Sunday’s a fresh start.'}
                />
              ) : null}

              {idx < weeks.length - 1 ? (
                <View style={{ alignItems: 'center', marginTop: 4 }}>
                  <TextButton title="See an earlier week" onPress={() => setPicked(weeks[idx + 1])} />
                </View>
              ) : null}
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerIcon: { paddingTop: 6, paddingLeft: 12 },
  dot: {
    position: 'absolute',
    top: 4,
    right: -3,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.accent,
    borderWidth: 1.5,
    borderColor: colors.bg,
  },
  people: { marginHorizontal: -gutter, marginBottom: 18 },
  person: { width: 64, alignItems: 'center', gap: 6 },
  personName: { fontSize: 12, color: colors.ink2, maxWidth: 64, textAlign: 'center' },
  weekNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  weekLabel: { flex: 1, textAlign: 'center' },
  navOff: { opacity: 0.25 },
  listCard: { padding: 18, marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 6 },
  lockedFooter: { flexDirection: 'row', alignItems: 'center' },
});
