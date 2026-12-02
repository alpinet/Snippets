import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import type { Week } from '../lib/api';
import { formatWeekRange } from '../lib/week';
import { colors, ratingColors, type } from '../theme';
import { MediaThumb } from './media';
import { Card } from './ui';
import { RatingChip } from './WeekRating';

/** One week in a list: its range, rating, what you wrote, and a few photos. Opens the week. */
export function WeekListItem({ week, showRating = false }: { week: Week; showRating?: boolean }) {
  return (
    <Card
      style={styles.card}
      onPress={() => router.push({ pathname: '/week/[weekStart]', params: { weekStart: week.weekStart } })}
    >
      <View style={[styles.bar, { backgroundColor: week.rating ? ratingColors[week.rating] : colors.hairlineStrong }]} />
      <View style={{ flex: 1 }}>
        <Text style={type.cardTitle}>{formatWeekRange(week.weekStart)}</Text>
        {showRating && week.rating ? <View style={{ marginTop: 4 }}><RatingChip rating={week.rating} /></View> : null}
        {week.line ? (
          <Text style={[type.quote, { marginTop: 6 }]}>“{week.line}”</Text>
        ) : (
          <Text style={[type.small, { marginTop: 4 }]}>No words for this one.</Text>
        )}
        <View style={styles.thumbs}>
          {week.snippets.slice(0, 3).map((s) =>
            s.media[0] ? <MediaThumb key={s.id} item={s.media[0]} style={styles.thumb} rounded={8} showPlay={false} /> : null,
          )}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: 12, padding: 14 },
  bar: { width: 4, borderRadius: 2 },
  thumbs: { flexDirection: 'row', gap: 4, marginTop: 10 },
  thumb: { width: 48, height: 48 },
});
