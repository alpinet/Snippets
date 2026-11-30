import { Pressable, StyleSheet, Text, View } from 'react-native';
import { shareInvite } from '../lib/invite';
import { openEditor } from '../lib/nav';
import { useArchive, useFriends, useSettings } from '../lib/queries';
import type { ISODate } from '../lib/week';
import { cardStyle, colors, type } from '../theme';

/** A brand-new account: start with one moment of your own; friends are optional and come second. */
export function GettingStartedCard({ weekStart, momentsThisWeek }: { weekStart: ISODate; momentsThisWeek: number }) {
  const archive = useArchive();
  const friends = useFriends();
  const settings = useSettings();
  const isNew = momentsThisWeek === 0 && archive.data?.length === 0;
  const noFriends = friends.data?.length === 0;
  if (!isNew && !noFriends) return null;
  if (!archive.data || !friends.data) return null;

  return (
    <View style={[cardStyle, styles.card, { alignItems: 'flex-start' }]}>
      <View style={{ flex: 1, gap: 8 }}>
        <Text style={[type.body, { fontWeight: '500' }]}>{isNew ? 'Start with one moment' : 'When you’re ready'}</Text>
        {isNew ? (
          <Step label="What’s one thing from this week you want to keep?" onPress={() => openEditor({ weekStart })} />
        ) : null}
        {noFriends ? (
          <Step
            label="Optional: share weeks with a close friend"
            onPress={() => settings.data && shareInvite(settings.data.inviteCode)}
          />
        ) : null}
      </View>
    </View>
  );
}

function Step({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.step, pressed && { opacity: 0.6 }]}>
      <View style={styles.stepDot} />
      <Text style={[type.secondary, { color: colors.accent }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16, marginBottom: 12 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 2 },
  stepDot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: colors.accent },
});
