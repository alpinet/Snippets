import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { BackBar } from '../../components/BackBar';
import { openFriend } from '../../components/friends/common';
import { Avatar, EmptyState, Loading, PrimaryButton, SecondaryButton } from '../../components/ui';
import { api } from '../../lib/api';
import { invalidateFriends, useMe, useRequests } from '../../lib/queries';
import { colors, gutter, type } from '../../theme';

/** Someone's shared profile link: who they are, and a way to send them a friend request. */
export default function SharedProfile() {
  const { username = '' } = useLocalSearchParams<{ username: string }>();
  const name = username.toLowerCase().replace(/^@/, '');
  const me = useMe();
  const requests = useRequests();
  const found = useQuery({
    queryKey: ['profileByUsername', name],
    queryFn: async () => (await api.searchUsers(name)).find((p) => p.username === name) ?? null,
  });
  const add = useMutation({
    mutationFn: (id: string) => api.sendFriendRequest(id),
    onSuccess: () => {
      invalidateFriends();
      found.refetch();
      requests.refetch();
    },
  });

  const p = found.data;
  const isMe = me.data?.username === name;
  // They asked you first: sending a request back accepts theirs.
  const theyAsked = !!p && !!requests.data?.some((r) => r.direction === 'incoming' && r.profile.id === p.id);
  const nowFriends = add.data === 'accepted';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <BackBar />
      {found.isLoading ? (
        <Loading />
      ) : isMe ? (
        <EmptyState title="That’s you" body="This is the link you share so friends can add you." />
      ) : !p ? (
        <EmptyState title="No one by that name" body={`There’s nobody called @${name} on Snippets.`} />
      ) : (
        <View style={styles.wrap}>
          <Avatar name={p.displayName} url={p.avatarUrl} size={96} />
          <Text style={[type.title, { marginTop: 16 }]}>{p.displayName}</Text>
          <Text style={type.secondary}>@{p.username}</Text>
          <View style={{ alignSelf: 'stretch', marginTop: 28 }}>
            {p.relation === 'friend' || nowFriends ? (
              <SecondaryButton title="You’re friends · See their page" onPress={() => openFriend(p.id)} />
            ) : theyAsked ? (
              <PrimaryButton title="Accept friend request" onPress={() => add.mutate(p.id)} loading={add.isPending} />
            ) : p.relation === 'pending' || add.isSuccess ? (
              <SecondaryButton title="Request sent" disabled />
            ) : (
              <PrimaryButton title="Add friend" onPress={() => add.mutate(p.id)} loading={add.isPending} />
            )}
          </View>
          <Text style={[type.small, { textAlign: 'center', marginTop: 14 }]}>
            Friends see the moments each other choose to share, once they’ve both kept the week.
          </Text>
          {add.isSuccess && !nowFriends ? (
            <View style={{ marginTop: 18 }}>
              <SecondaryButton title="Back to Snippets" onPress={() => router.replace('/')} />
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingHorizontal: gutter, paddingTop: 32 },
});
