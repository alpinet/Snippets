import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api, type FriendRequest } from '../../lib/api';
import { invalidateFriends } from '../../lib/queries';
import { colors, type } from '../../theme';
import { Avatar, TextButton } from '../ui';

/** Incoming friend requests, at the top of Friends, answerable right there. */
export function RequestsCard({ incoming }: { incoming: FriendRequest[] }) {
  const respond = useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) => api.respondToRequest(id, accept),
    onSuccess: invalidateFriends,
  });
  const shown = incoming.slice(0, 3);
  return (
    <View style={styles.requests}>
      <View style={styles.requestsHead}>
        <Text style={styles.label}>
          {incoming.length === 1 ? 'FRIEND REQUEST' : `FRIEND REQUESTS · ${incoming.length}`}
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
            hitSlop={8}
            accessibilityLabel={`Decline ${r.profile.displayName}`}
          >
            <Text style={styles.declineText}>Decline</Text>
          </Pressable>
          <Pressable
            onPress={() => respond.mutate({ id: r.id, accept: true })}
            disabled={respond.isPending}
            hitSlop={8}
            accessibilityLabel={`Accept ${r.profile.displayName}`}
          >
            <Text style={styles.acceptText}>Accept</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  requests: {
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairlineStrong,
  },
  requestsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  label: { fontSize: 12, fontWeight: '600', color: colors.ink2, letterSpacing: 1.2 },
  requestRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  declineText: { fontSize: 15, color: colors.ink2, marginRight: 8 },
  acceptText: { fontSize: 15, color: colors.accent, fontWeight: '600' },
});
