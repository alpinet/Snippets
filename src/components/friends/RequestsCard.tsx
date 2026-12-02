import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api, type FriendRequest } from '../../lib/api';
import { invalidateFriends } from '../../lib/queries';
import { colors, iconStroke, type } from '../../theme';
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

const styles = StyleSheet.create({
  requests: { marginBottom: 16, padding: 16, borderRadius: 20, backgroundColor: colors.accentSoft },
  requestsHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: colors.accentInk, fontSize: 12, fontWeight: '700' },
  requestRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  decline: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  accept: { paddingHorizontal: 14, height: 34, borderRadius: 17, backgroundColor: colors.accent, justifyContent: 'center' },
  acceptText: { color: colors.accentInk, fontSize: 14, fontWeight: '600' },
});
