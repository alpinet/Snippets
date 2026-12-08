import { Lock } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { FriendWeek } from '../../lib/api';
import { useNudge } from '../../lib/queries';
import { colors, iconStroke, type } from '../../theme';
import { Avatar, PrimaryButton } from '../ui';
import { listNames, openFriend } from './common';

// Muted stand-ins for photos you can't see yet: a hint of how much is waiting, never the photos themselves.
// Soft warm stand-ins for photos you can't see yet, like prints face down.
const SEALED_TINTS = ['#E8CDBB', '#E2C9C4', '#EAD9BF', '#DCCFC2', '#E6C8B6', '#DDD0C9'];

/**
 * Everyone who kept the week, in one sealed envelope: their faces, how many moments are waiting,
 * and (while you still can) the way to open them, which is keeping your own week.
 */
export function SealedEnvelope({ locked, canKeep, actionTitle, onAction }: {
  locked: FriendWeek[]; canKeep: boolean; actionTitle: string; onAction: () => void;
}) {
  if (!locked.length) return null;
  const names = locked.map((f) => f.friend.displayName);
  const sealed = locked.reduce((n, f) => n + f.snippetCount, 0);
  const tiles = Math.min(sealed, 4);
  const title = locked.length === 1 ? `${names[0]} kept their week` : `${listNames(names.slice(0, 3))}${names.length > 3 ? ` and ${names.length - 3} more` : ''} kept theirs`;
  const sub = !sealed
    ? 'Kept privately this time.'
    : !canKeep
      ? 'That week wasn’t kept, so what they shared stays with them.'
      : `${sealed} ${sealed === 1 ? 'moment' : 'moments'} sealed until you keep yours`;

  return (
    <View style={styles.envelope}>
      <View style={styles.faces}>
        {locked.slice(0, 5).map((f, i) => (
          <Pressable
            key={f.friend.id}
            onPress={() => openFriend(f.friend.id)}
            style={[styles.keptRing, i > 0 && { marginLeft: -12 }]}
            accessibilityLabel={`See ${f.friend.displayName}’s page`}
          >
            <Avatar name={f.friend.displayName} url={f.friend.avatarUrl} size={44} />
          </Pressable>
        ))}
      </View>
      <Text style={styles.envTitle}>{title}</Text>
      <Text style={styles.envSub}>{sub}</Text>
      {tiles && canKeep ? (
        <View style={styles.tiles}>
          {Array.from({ length: tiles }, (_, i) => (
            <View key={i} style={[styles.tile, { backgroundColor: SEALED_TINTS[i % SEALED_TINTS.length] }]}>
              {i === tiles - 1 ? <Lock size={16} color="#FFFFFF" strokeWidth={iconStroke} /> : null}
            </View>
          ))}
        </View>
      ) : null}
      {canKeep ? <PrimaryButton title={actionTitle} onPress={onAction} style={{ marginTop: tiles ? 0 : 14 }} /> : null}
    </View>
  );
}

/**
 * Who hasn't kept the week yet, as a board of dashed rings with a gentle nudge under each.
 * The bar on top is how many of your friends have kept it.
 */
export function WaitingBoard({ notPosted, kept, total, title }: {
  notPosted: FriendWeek[]; kept: number; total: number; title: string;
}) {
  if (!notPosted.length) return null;
  return (
    <View style={styles.board}>
      <View style={styles.boardHead}>
        <Text style={[type.body, { fontWeight: '600' }]}>{title}</Text>
        <Text style={type.caption}>{kept} of {total} kept</Text>
      </View>
      <Text style={[type.small, { marginTop: 4 }]}>A nudge lets them know you care how their week went.</Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${(kept / Math.max(1, total)) * 100}%` }]} />
      </View>
      <View style={styles.ringGrid}>
        {notPosted.map((f) => (
          <WaitingFriend key={f.friend.id} fw={f} />
        ))}
      </View>
    </View>
  );
}

function WaitingFriend({ fw }: { fw: FriendWeek }) {
  const nudge = useNudge();
  const done = fw.nudged || nudge.isSuccess;
  return (
    <View style={styles.waiting}>
      <Pressable
        onPress={() => openFriend(fw.friend.id)}
        style={styles.waitRing}
        accessibilityLabel={`See ${fw.friend.displayName}’s page`}
      >
        <Avatar name={fw.friend.displayName} url={fw.friend.avatarUrl} size={44} />
      </Pressable>
      <Text style={styles.waitName} numberOfLines={1}>{fw.friend.displayName}</Text>
      <Pressable
        onPress={() => nudge.mutate(fw.friend.id)}
        disabled={done || nudge.isPending}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={done ? `Nudged ${fw.friend.displayName}` : `Nudge ${fw.friend.displayName}`}
      >
        <Text style={[styles.nudge, done && { color: colors.ink3, fontWeight: '400' }]}>{done ? 'Nudged' : 'Nudge'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  envelope: {
    paddingTop: 8,
    paddingBottom: 22,
    marginBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairlineStrong,
  },
  faces: { flexDirection: 'row', justifyContent: 'center', marginBottom: 12 },
  keptRing: { borderRadius: 26, borderWidth: 2, borderColor: colors.ink, padding: 1.5, backgroundColor: colors.bg },
  envTitle: { fontSize: 18, fontWeight: '600', color: colors.ink, textAlign: 'center' },
  envSub: { fontSize: 13, color: colors.ink2, textAlign: 'center', marginTop: 4 },
  tiles: { flexDirection: 'row', gap: 5, marginVertical: 14 },
  tile: { flex: 1, aspectRatio: 3 / 4, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  board: { paddingVertical: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairlineStrong },
  boardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.fill, marginTop: 12, marginBottom: 14, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.ink },
  ringGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  waiting: { width: '25%', alignItems: 'center' },
  waitRing: { borderRadius: 26, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.hairlineStrong, padding: 2.5 },
  waitName: { fontSize: 12, color: colors.ink, marginTop: 6, maxWidth: 72 },
  nudge: { fontSize: 12, color: colors.accent, fontWeight: '600', marginTop: 2 },
});
