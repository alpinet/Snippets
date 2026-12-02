import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { ChevronRight, Share2 } from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Avatar, Card, Hairline, Screen, ScreenHeader, SectionLabel } from '../../components/ui';
import { ShareSheet } from '../../components/ShareSheet';
import { track } from '../../lib/analytics';
import { api, demoApi, type Settings } from '../../lib/api';
import { inviteLink, profileLink } from '../../lib/config';
import { inviteMessage } from '../../lib/invite';
import { streaks } from '../../lib/streaks';
import { celebrate } from '../../lib/celebrate';
import { setWalkthroughOnLaunch, walkthroughOnLaunch } from '../../lib/walkthrough';
import { hasMyPhotos } from '../../lib/api/demo';
import { keys, queryClient, useArchive, useFriends, useMe, useSettings } from '../../lib/queries';
import { addDays, currentWeekStart, formatWeekRange, isSunday, parseISODate, setClockOffset } from '../../lib/week';
import { colors, iconStroke, type } from '../../theme';

export default function Profile() {
  const me = useMe();
  const friends = useFriends();
  const settings = useSettings();
  const archive = useArchive();
  const [sharing, setSharing] = useState<'invite' | 'profile' | null>(null);

  const update = useMutation({
    mutationFn: (s: Partial<Settings>) => api.updateSettings(s),
    onMutate: (s) => queryClient.setQueryData<Settings>(keys.settings, (prev) => (prev ? { ...prev, ...s } : prev)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.settings }),
  });

  const del = useMutation({ mutationFn: () => api.deleteAccount() });

  const confirmDelete = () =>
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your profile, every snippet, photo and video, and your friendships. It can’t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: () =>
            Alert.alert('Are you sure?', 'Your archive will be gone for good.', [
              { text: 'Keep my account', style: 'cancel' },
              { text: 'Delete', style: 'destructive', onPress: () => del.mutate() },
            ]),
        },
      ],
    );

  const p = me.data;
  const s = settings.data;
  // Different numbers from Lookback's: how steady you've been, rather than how much.
  const st = useMemo(() => streaks(archive.data ?? []), [archive.data]);
  const stats = [
    { n: String(st.current), label: st.current === 1 ? 'week in a row' : 'weeks in a row' },
    { n: String(st.best), label: 'best run' },
    { n: st.since ? sinceLabel(st.since) : '–', label: 'keeping since' },
  ];
  const profileUrl = p?.username ? profileLink(p.username) : null;

  return (
    <Screen>
      <ScreenHeader title="Profile" />

      {/* Who you are, at a glance. */}
      <Card style={styles.profileCard}>
        <Pressable onPress={() => router.push('/settings/profile')} style={styles.who} accessibilityLabel="Edit profile">
          <Avatar name={p?.displayName ?? ''} url={p?.avatarUrl} size={64} />
          <View style={{ flex: 1 }}>
            <Text style={type.heading}>{p?.displayName}</Text>
            {p?.username ? <Text style={type.secondary}>@{p.username}</Text> : null}
          </View>
        </Pressable>
        <View style={styles.actions}>
          <Pressable onPress={() => router.push('/settings/profile')} style={styles.pill}>
            <Text style={styles.pillText}>Edit profile</Text>
          </Pressable>
          <Pressable onPress={() => profileUrl && setSharing('profile')} disabled={!profileUrl} style={styles.pill}>
            <Text style={styles.pillText}>Share profile</Text>
          </Pressable>
        </View>
        <View style={styles.stats}>
          {stats.map((x, i) => (
            <View key={x.label} style={[styles.stat, i > 0 && styles.statLine]}>
              <Text style={styles.statN}>{x.n}</Text>
              <Text style={type.caption}>{x.label}</Text>
            </View>
          ))}
        </View>
      </Card>

      <SectionLabel style={styles.section}>Friends</SectionLabel>
      <Card style={styles.group}>
        <Item
          label="Your friends"
          value={friends.data ? String(friends.data.length) : undefined}
          onPress={() => router.push('/friends/manage')}
        />
        <Hairline style={styles.sep} />
        <Item label="Invite friends" onPress={() => settings.data && setSharing('invite')} icon={<Share2 size={18} color={colors.accent} strokeWidth={iconStroke} />} />
        <Hairline style={styles.sep} />
        <Item label="Blocked people" onPress={() => router.push('/settings/blocked')} />
      </Card>

      <SectionLabel style={styles.section}>Notifications</SectionLabel>
      <Card style={styles.group}>
        <Toggle
          label="Sunday reminder"
          hint="One gentle note on Sunday evening if you haven’t kept your week."
          value={s?.notifySunday}
          onChange={(v) => update.mutate({ notifySunday: v })}
        />
        <Hairline style={styles.sep} />
        <Toggle label="Nudges from friends" value={s?.notifyNudges} onChange={(v) => update.mutate({ notifyNudges: v })} />
        <Hairline style={styles.sep} />
        <Toggle label="Replies to your moments" value={s?.notifyReplies} onChange={(v) => update.mutate({ notifyReplies: v })} />
        <Hairline style={styles.sep} />
        <Toggle label="When friends share" value={s?.notifyFriendPosted} onChange={(v) => update.mutate({ notifyFriendPosted: v })} />
      </Card>

      <SectionLabel style={styles.section}>Privacy</SectionLabel>
      <Card style={styles.group}>
        <Text style={[type.secondary, { paddingVertical: 14 }]}>
          “Just for me” moments are only ever visible to you. Shared moments go only to friends you approve, after they
          keep their own week. No public profiles, no followers, no ads, no algorithms.
        </Text>
        <Hairline style={styles.sep} />
        <Item label="Privacy policy" onPress={() => router.push('/legal/privacy')} />
        <Hairline style={styles.sep} />
        <Item label="Terms of use" onPress={() => router.push('/legal/terms')} />
      </Card>

      <SectionLabel style={styles.section}>Help</SectionLabel>
      <Card style={styles.group}>
        <Item label="How Snippets works" onPress={() => router.push('/walkthrough')} />
        <Hairline style={styles.sep} />
        <Item label="Contact support" onPress={() => router.push({ pathname: '/settings/feedback', params: { kind: 'support' } })} />
        <Hairline style={styles.sep} />
        <Item label="Request a feature" onPress={() => router.push({ pathname: '/settings/feedback', params: { kind: 'feature' } })} />
      </Card>

      {demoApi ? <DemoTools /> : null}

      <SectionLabel style={styles.section}>Account</SectionLabel>
      <Card style={styles.group}>
        <Item label="Account settings" onPress={() => router.push('/settings/account')} />
        <Hairline style={styles.sep} />
        <Item label="Sign out" onPress={() => api.signOut()} chevron={false} />
        <Hairline style={styles.sep} />
        <Item
          label={del.isPending ? 'Deleting…' : 'Delete account'}
          onPress={confirmDelete}
          color={colors.danger}
          chevron={false}
        />
      </Card>

      <View style={styles.footer}>
        <Text style={[type.small, { color: colors.ink3 }]}>Snippets {Constants.expoConfig?.version} · A few moments from your week.</Text>
      </View>

      {s?.inviteCode ? (
        <ShareSheet
          visible={sharing === 'invite'}
          onClose={() => setSharing(null)}
          title="Invite friends"
          subtitle="Snippets is best with a few close friends."
          message={inviteMessage(s.inviteCode)}
          link={inviteLink(s.inviteCode)}
          onSent={(via) => track('invite_sent', { via })}
        />
      ) : null}
      {profileUrl ? (
        <ShareSheet
          visible={sharing === 'profile'}
          onClose={() => setSharing(null)}
          title="Share your profile"
          subtitle="Anyone with the link can find you and send a friend request."
          message={`Add me on Snippets, where we share a few moments from our weeks: ${profileUrl}`}
          link={profileUrl}
          onSent={(via) => track('profile_shared', { via })}
        />
      ) : null}
    </Screen>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const sinceLabel = (d: string) => `${MONTHS[parseISODate(d).getMonth()]} ’${String(parseISODate(d).getFullYear()).slice(2)}`;

function Item({ label, value, onPress, color, chevron = true, icon }: {
  label: string; value?: string; onPress: () => void; color?: string; chevron?: boolean; icon?: ReactNode;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}>
      {icon}
      <Text style={[type.body, { flex: 1, fontSize: 17 }, color ? { color } : null]}>{label}</Text>
      {value ? <Text style={type.secondary}>{value}</Text> : null}
      {chevron ? <ChevronRight size={18} color={colors.ink3} strokeWidth={iconStroke} /> : null}
    </Pressable>
  );
}

function Toggle({ label, hint, value, onChange }: { label: string; hint?: string; value?: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable style={styles.item} onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: !!value }}>
      <View style={{ flex: 1 }}>
        <Text style={[type.body, { fontSize: 17 }]}>{label}</Text>
        {hint ? <Text style={[type.small, { marginTop: 2 }]}>{hint}</Text> : null}
      </View>
      <Switch
        value={!!value}
        onValueChange={onChange}
        trackColor={{ true: colors.accent, false: colors.fill }}
        ios_backgroundColor={colors.fill}
      />
    </Pressable>
  );
}

/** Demo: play each celebration in turn, using real moments for the photos. */
async function previewCelebrations() {
  const weeks = await api.myArchive();
  const covers = weeks.flatMap((w) => w.snippets.map((x) => x.media[0])).filter(Boolean);
  const wk = weeks[0]?.weekStart ?? currentWeekStart();
  celebrate({ type: 'moment', cover: covers[0], subtitle: '2 of 3 this week' });
  setTimeout(() => celebrate({ type: 'week', subtitle: `${formatWeekRange(wk)} · 3 moments`, streak: 3 }), 2200);
  setTimeout(
    () => celebrate({ type: 'unlock', title: 'Mike and Sarah', subtitle: '4 moments, opened', covers: covers.slice(1, 4) }),
    5000,
  );
}

function DemoTools(): ReactNode {
  const [sunday, setSunday] = useState(isSunday());
  const [mine, setMine] = useState(false);
  const [walkthrough, setWalkthrough] = useState(false);
  useEffect(() => {
    walkthroughOnLaunch().then(setWalkthrough);
  }, []);
  const toggleWalkthrough = (v: boolean) => {
    setWalkthrough(v);
    setWalkthroughOnLaunch(v);
  };
  useEffect(() => {
    demoApi?.photoSet().then((s) => setMine(s === 'mine'));
  }, []);
  const switchSet = async (v: boolean) => {
    setMine(v);
    await demoApi!.reset(v ? 'mine' : 'sample');
    queryClient.invalidateQueries();
  };
  const togglePretendSunday = (v: boolean) => {
    if (v) {
      const sundayNoon = parseISODate(addDays(currentWeekStart(), 6));
      sundayNoon.setHours(12);
      setClockOffset(Math.max(0, sundayNoon.getTime() - Date.now()));
    } else {
      setClockOffset(0);
    }
    setSunday(isSunday());
    queryClient.invalidateQueries();
  };
  return (
    <>
      <SectionLabel style={styles.section}>Demo mode</SectionLabel>
      <Card style={styles.group}>
        <Text style={[type.small, { paddingTop: 12 }]}>
          No backend is configured, so the app is running on local sample data. Set EXPO_PUBLIC_SUPABASE_URL to go live.
        </Text>
        <Toggle label="Pretend it’s Sunday" value={sunday} onChange={togglePretendSunday} />
        <Hairline style={styles.sep} />
        <Toggle
          label="Show walkthrough on launch"
          hint="Opens “How Snippets works” each time the app starts."
          value={walkthrough}
          onChange={toggleWalkthrough}
        />
        {hasMyPhotos() ? (
          <>
            <Hairline style={styles.sep} />
            <Toggle label="Use my photos" value={mine} onChange={switchSet} />
          </>
        ) : null}
        <Hairline style={styles.sep} />
        <Item label="Preview celebrations" onPress={previewCelebrations} />
        <Hairline style={styles.sep} />
        <Item
          label="Reset sample data"
          onPress={async () => {
            setClockOffset(0);
            setSunday(isSunday());
            await demoApi!.reset();
            queryClient.invalidateQueries();
          }}
        />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  profileCard: { padding: 16 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 14 },
  pill: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 12, backgroundColor: colors.fill },
  pillText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  stats: { flexDirection: 'row', marginTop: 16, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  stat: { flex: 1, alignItems: 'center' },
  statLine: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.hairline },
  statN: { fontFamily: type.screenTitle.fontFamily, fontSize: 22, fontWeight: '600', color: colors.ink },
  section: { marginTop: 26 },
  group: { paddingHorizontal: 16 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 8 },
  sep: { marginLeft: 0 },
  footer: { alignItems: 'center', marginTop: 24 },
});
