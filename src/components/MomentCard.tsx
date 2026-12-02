import { Lock, Users } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import type { Snippet } from '../lib/api';
import { colors, iconStroke, type } from '../theme';
import { KindTag } from './KindTag';
import { MediaThumb } from './media';
import { Avatar, Card } from './ui';

/** "Dad", "Dad and Sarah", "Dad, Sarah and 2 others" */
export function withNames(names: string[]) {
  if (names.length <= 2) return names.join(' and ');
  return `${names[0]}, ${names[1]} and ${names.length - 2} other${names.length > 3 ? 's' : ''}`;
}

/**
 * One moment as a card: title, what you wrote, its kinds, who was there and who sees it,
 * with the photo beside. The same card on This week and in Lookback.
 */
export function MomentCard({ snippet, onPress, day }: { snippet: Snippet; onPress: () => void; day?: string }) {
  const cover = snippet.media[0];
  const shared = snippet.visibility === 'friends';
  const AudienceIcon = shared ? Users : Lock;
  const people = snippet.tagged;
  return (
    <Card onPress={onPress} style={styles.moment}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        {day ? <Text style={styles.day}>{day}</Text> : null}
        <Text style={type.cardTitle} numberOfLines={2}>{snippet.title || 'Untitled moment'}</Text>
        {snippet.reflection ? (
          <Text style={[type.preview, styles.reflection]} numberOfLines={3}>
            {snippet.reflection}
          </Text>
        ) : null}
        {snippet.kinds.length ? (
          <View style={styles.kinds}>
            {snippet.kinds.map((k) => <KindTag key={k} kind={k} />)}
          </View>
        ) : null}
        {people.length ? (
          <View style={styles.people}>
            <View style={styles.faces}>
              {people.slice(0, 3).map((p, i) => (
                <View key={p.id} style={[styles.face, i > 0 && { marginLeft: -6 }]}>
                  <Avatar name={p.displayName} url={p.avatarUrl} size={18} />
                </View>
              ))}
            </View>
            <Text style={styles.peopleText} numberOfLines={1}>with {withNames(people.map((p) => p.displayName))}</Text>
          </View>
        ) : null}
        <View style={styles.audience}>
          <AudienceIcon size={12} color={colors.ink3} strokeWidth={iconStroke} />
          <Text style={styles.audienceText}>{shared ? 'Shared with friends' : 'Just for me'}</Text>
        </View>
      </View>
      {cover ? <MediaThumb item={cover} style={styles.thumb} rounded={12} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  moment: { flexDirection: 'row', alignItems: 'flex-start', padding: 14, paddingLeft: 16 },
  thumb: { width: 64, height: 64 },
  day: { fontSize: 12, fontWeight: '500', color: colors.ink3, marginBottom: 2 },
  // Up to three tight lines, so a thought reads as a thought rather than a few cut-off words.
  reflection: { marginTop: 3, fontSize: 15, lineHeight: 19 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 7 },
  people: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 7 },
  faces: { flexDirection: 'row' },
  face: { borderRadius: 10, borderWidth: 1.5, borderColor: colors.card },
  peopleText: { flex: 1, fontSize: 12, color: colors.ink2 },
  audience: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  audienceText: { fontSize: 12, color: colors.ink2 },
});
