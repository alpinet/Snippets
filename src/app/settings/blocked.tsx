import { useMutation, useQuery } from '@tanstack/react-query';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { BackBar } from '../../components/BackBar';
import { Avatar, Card, EmptyState, Hairline, Loading, Screen, TextButton } from '../../components/ui';
import { api, type Profile } from '../../lib/api';
import { queryClient } from '../../lib/queries';
import { colors, type } from '../../theme';

/** Everyone you've blocked. Unblocking doesn't make you friends again; they'd need a new request. */
export default function BlockedPeople() {
  const blocked = useQuery({ queryKey: ['blocked'], queryFn: () => api.blockedUsers() });
  const unblock = useMutation({
    mutationFn: (id: string) => api.unblockUser(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['blocked'] }),
  });
  const confirm = (p: Profile) =>
    Alert.alert(`Unblock ${p.displayName}?`, 'They’ll be able to find you and send you a friend request again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Unblock', onPress: () => unblock.mutate(p.id) },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <BackBar />
      <Screen contentStyle={{ paddingTop: 8 }}>
        <Text style={[type.title, { marginBottom: 6 }]}>Blocked people</Text>
        <Text style={[type.secondary, { marginBottom: 18 }]}>
          People you block can’t find you, add you or see anything of yours. They aren’t told.
        </Text>
        {blocked.isLoading ? (
          <Loading />
        ) : !blocked.data?.length ? (
          <EmptyState title="Nobody’s blocked" body="You can block someone from their page or from a moment of theirs." />
        ) : (
          <Card style={styles.group}>
            {blocked.data.map((p, i) => (
              <View key={p.id}>
                {i > 0 ? <Hairline /> : null}
                <View style={styles.row}>
                  <Avatar name={p.displayName} url={p.avatarUrl} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={[type.body, { fontSize: 17 }]}>{p.displayName}</Text>
                    {p.username ? <Text style={type.small}>@{p.username}</Text> : null}
                  </View>
                  <TextButton title="Unblock" onPress={() => confirm(p)} disabled={unblock.isPending} />
                </View>
              </View>
            ))}
          </Card>
        )}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
});
