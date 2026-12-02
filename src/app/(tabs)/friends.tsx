import { useMutation } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { ChevronLeft, ChevronRight, Search, UserPlus } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { FriendSearch } from '../../components/friends/FriendSearch';
import { RequestsCard } from '../../components/friends/RequestsCard';
import { SharedWeek } from '../../components/friends/SharedWeek';
import { SealedEnvelope, WaitingBoard } from '../../components/friends/WeekStatus';
import { KeepWeekSheet } from '../../components/KeepWeekSheet';
import {
  EmptyState, ErrorNote, Loading, PrimaryButton, Screen, ScreenHeader, TextButton,
} from '../../components/ui';
import { track } from '../../lib/analytics';
import type { WeekReflection } from '../../lib/api';
import { celebrateWeeksOpened } from '../../lib/celebrate';
import { openEditor } from '../../lib/nav';
import {
  invalidateSnippets, keepPastWeek, useArchive, useFriendsWeek, useMe, useMyWeek, useRequests,
} from '../../lib/queries';
import { formatWeekRange, isSunday, keepableWeekStart, socialWeekStart } from '../../lib/week';
import { colors, iconStroke, type } from '../../theme';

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
  const incomingList = requests.data?.filter((r) => r.direction === 'incoming') ?? [];
  const incoming = incomingList.length;

  const all = week.data ?? [];
  const notPosted = all.filter((f) => !f.posted);
  const locked = all.filter((f) => f.posted && !f.unlocked);
  const open = all.filter((f) => f.unlocked && f.snippets.length);
  const keptCount = all.filter((f) => f.posted).length;
  const waitingTitle = sunday ? 'Still to keep theirs' : canKeep ? 'Haven’t kept last week yet' : 'Didn’t keep that week';

  // Keeping your own week (Sunday, or last week through Tuesday) is what opens theirs.
  const [keeping, setKeeping] = useState(false);
  const [searching, setSearching] = useState(false);
  const myMoments = mine.data?.snippets ?? [];
  const keep = useMutation({
    mutationFn: (reflection: WeekReflection) => keepPastWeek(wk, reflection),
    onSuccess: async () => {
      setKeeping(false);
      track('week_kept', { moments: myMoments.length, from: 'friends' });
      await invalidateSnippets();
      await refresh();
      celebrateWeeksOpened(wk, myMoments.length);
    },
  });
  const keepAction = myMoments.length
    ? { title: sunday ? 'Keep your week' : 'Keep last week', run: () => setKeeping(true) }
    : { title: sunday ? 'Add a moment to keep your week' : 'Add a moment to last week', run: () => openEditor({ weekStart: wk }) };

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
          <View style={styles.headerIcons}>
          <Pressable
            onPress={() => setSearching(true)}
            hitSlop={12}
            style={styles.headerIcon}
            accessibilityLabel="Search friends"
          >
            <Search size={23} color={colors.ink} strokeWidth={iconStroke} />
          </Pressable>
          <Pressable
            onPress={() => router.push('/friends/manage')}
            hitSlop={12}
            style={styles.headerIcon}
            accessibilityLabel={incoming ? `Add friends, ${incoming} requests` : 'Add friends'}
          >
            <UserPlus size={24} color={colors.ink} strokeWidth={iconStroke} />
            {incoming ? <View style={styles.dot} /> : null}
          </Pressable>
          </View>
        }
      />

      <FriendSearch open={searching} onClose={() => setSearching(false)}>
      {incomingList.length ? <RequestsCard incoming={incomingList} /> : null}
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
            <>
              {/* The latest week only: nudging about an older one would just be a reminder of a miss. */}
              {idx === 0 ? <WaitingBoard notPosted={notPosted} kept={keptCount} total={all.length} title={waitingTitle} /> : null}
              <SharedWeek
                weekStart={wk}
                open={open}
                notPosted={notPosted}
                sunday={sunday}
                canNudge={idx === 0}
                meId={me.data?.id ?? ''}
              />
            </>
          ) : (
            <>
              <SealedEnvelope locked={locked} canKeep={canKeep} actionTitle={keepAction.title} onAction={keepAction.run} />
              {idx === 0 ? <WaitingBoard notPosted={notPosted} kept={keptCount} total={all.length} title={waitingTitle} /> : null}

              {!locked.length && !(idx === 0 && notPosted.length) ? (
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
      </FriendSearch>
      <KeepWeekSheet
        visible={keeping}
        count={myMoments.length}
        sharedCount={myMoments.filter((x) => x.visibility === 'friends').length}
        loading={keep.isPending}
        onKeep={(reflection) => keep.mutate(reflection)}
        onClose={() => setKeeping(false)}
        title={sunday ? 'How was your week?' : 'How was last week?'}
        action="Keep and open theirs"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: 10 },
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
  weekNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  weekLabel: { flex: 1, textAlign: 'center' },
  navOff: { opacity: 0.25 },
});
