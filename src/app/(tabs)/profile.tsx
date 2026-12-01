import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { ChevronRight, X } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Avatar, Card, Hairline, Screen, ScreenHeader, SectionLabel, TextButton } from '../../components/ui';
import { InviteRow } from '../../components/InviteRow';
import { api, demoApi, type FriendRequest, type Settings } from '../../lib/api';
import { hasMyPhotos } from '../../lib/api/demo';
import { invalidateFriends, keys, queryClient, useArchive, useFriends, useMe, useRequests, useSettings } from '../../lib/queries';
import { addDays, currentWeekStart, isSunday, parseISODate, setClockOffset } from '../../lib/week';
import { colors, iconStroke, type } from '../../theme';

export default function Profile() {
  const me = useMe();
  const friends = useFriends();
  const settings = useSettings();
  const archive = useArchive();
  const requests = useRequests();
  const incoming = requests.data?.filter((r) => r.direction === 'incoming') ?? [];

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
  const weeks = archive.data ?? [];
  const stats = [
    { n: weeks.reduce((n, w) => n + w.snippets.length, 0), label: 'moments', onPress: () => router.navigate('/lookback') },
    { n: weeks.filter((w) => w.status === 'published').length, label: 'weeks kept', onPress: () => router.navigate('/lookback') },
    { n: friends.data?.length ?? 0, label: 'friends', onPress: () => router.push('/friends/manage') },
  ];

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
          <View style={styles.editPill}>
            <Text style={styles.editText}>Edit</Text>
          </View>
        </Pressable>
        <View style={styles.stats}>
          {stats.map((x, i) => (
            <Pressable key={x.label} onPress={x.onPress} style={[styles.stat, i > 0 && styles.statLine]}>
              <Text style={styles.statN}>{x.n}</Text>
              <Text style={type.caption}>{x.label}</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      {/* Friend requests waiting for you: right at the top, with the buttons to answer them. */}
      {incoming.length ? <RequestsCard incoming={incoming} /> : null}

      <Card style={styles.inviteCard}>
        <Text style={type.cardTitle}>Invite friends</Text>
        <Text style={[type.small, { marginTop: 2, marginBottom: 16 }]}>Snippets is best with a few close friends.</Text>
        {s?.inviteCode ? <InviteRow code={s.inviteCode} /> : null}
      </Card>

      <SectionLabel style={styles.section}>Friends</SectionLabel>
      <Card style={styles.group}>
        <Item
          label="Your friends"
          value={friends.data ? String(friends.data.length) : undefined}
          onPress={() => router.push('/friends/manage')}
        />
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
        <Item label="Contact support" onPress={() => router.push({ pathname: '/settings/feedback', params: { kind: 'support' } })} />
        <Hairline style={styles.sep} />
        <Item label="Request a feature" onPress={() => router.push({ pathname: '/settings/feedback', params: { kind: 'feature' } })} />
      </Card>

      {demoApi ? <DemoTools /> : null}

      <SectionLabel style={styles.section}>Account</SectionLabel>
      <Card style={styles.group}>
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
    </Screen>
  );
}

/** Incoming friend requests, answerable right here. */
function RequestsCard({ incoming }: { incoming: FriendRequest[] }) {
  const respond = useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) => api.respondToRequest(id, accept),
    onSuccess: invalidateFriends,
  });
  const shown = incoming.slice(0, 3);
  return (
    <View style={styles.requests}>
      <View style={styles.requestsHead}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{incoming.length}</Text>
        </View>
        <Text style={[type.cardTitle, { flex: 1 }]}>
          {incoming.length === 1 ? 'Friend request' : 'Friend requests'}
        </Text>
        {incoming.length > shown.length ? (
          <TextButton title="See all" onPress={() => router.push('/friends/manage')} />
        ) : null}
      </View>
      {shown.map((r) => (
        <View key={r.id} style={styles.requestRow}>
          <Avatar name={r.profile.displayName} url={r.profile.avatarUrl} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={[type.body, { fontSize: 16, fontWeight: '500' }]}>{r.profile.displayName}</Text>
            <Text style={type.small}>{r.profile.username ? `@${r.profile.username} · ` : ''}wants to be friends</Text>
          </View>
          <Pressable
            onPress={() => respond.mutate({ id: r.id, accept: false })}
            disabled={respond.isPending}
            style={styles.decline}
            accessibilityLabel={`Decline ${r.profile.displayName}`}
          >
            <X size={16} color={colors.ink2} strokeWidth={iconStroke} />
          </Pressable>
          <Pressable
            onPress={() => respond.mutate({ id: r.id, accept: true })}
            disabled={respond.isPending}
            style={styles.accept}
            accessibilityLabel={`Accept ${r.profile.displayName}`}
          >
            <Text style={styles.acceptText}>Accept</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

function Item({ label, value, onPress, color, chevron = true }: {
  label: string; value?: string; onPress: () => void; color?: string; chevron?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}>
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

function DemoTools(): ReactNode {
  const [sunday, setSunday] = useState(isSunday());
  const [mine, setMine] = useState(false);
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
        {hasMyPhotos() ? (
          <>
            <Hairline style={styles.sep} />
            <Toggle label="Use my photos" value={mine} onChange={switchSet} />
          </>
        ) : null}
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
  editPill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.fill },
  editText: { fontSize: 14, fontWeight: '500', color: colors.ink },
  stats: { flexDirection: 'row', marginTop: 16, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  stat: { flex: 1, alignItems: 'center' },
  statLine: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.hairline },
  statN: { fontFamily: type.screenTitle.fontFamily, fontSize: 22, fontWeight: '600', color: colors.ink },
  requests: { marginTop: 14, padding: 16, borderRadius: 20, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: '#EAD7CB' },
  requestsHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: colors.accentInk, fontSize: 12, fontWeight: '700' },
  requestRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  decline: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  accept: { paddingHorizontal: 14, height: 34, borderRadius: 17, backgroundColor: colors.accent, justifyContent: 'center' },
  acceptText: { color: colors.accentInk, fontSize: 14, fontWeight: '600' },
  inviteCard: { padding: 16, marginTop: 14 },
  section: { marginTop: 26 },
  group: { paddingHorizontal: 16 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 8 },
  sep: { marginLeft: 0 },
  footer: { alignItems: 'center', marginTop: 24 },
});
