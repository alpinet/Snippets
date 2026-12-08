import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { WEEK_RATINGS, ratingMeta, type WeekRating, type WeekReflection } from '../lib/api';
import { colors, radius, ratingColors, type } from '../theme';

const LOW_TO_HIGH = [...WEEK_RATINGS].reverse();

/** Hard · Low · Okay · Good · Great. Tap again to clear. */
export function RatingPicker({ value, onChange }: { value: WeekRating | null; onChange: (r: WeekRating | null) => void }) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {LOW_TO_HIGH.map(({ value: v, label }) => {
        const on = value === v;
        const c = ratingColors[v];
        return (
          <Pressable
            key={v}
            onPress={() => onChange(on ? null : v)}
            style={({ pressed }) => [
              styles.pill,
              on && { borderColor: c, backgroundColor: `${c}22` },
              pressed && { opacity: 0.8 },
            ]}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${label} week`}
          >
            <View style={[styles.dot, { backgroundColor: c }, on && styles.dotOn]} />
            <Text style={[styles.pillText, on && { color: colors.ink, fontWeight: '600' }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** "Good week", with its colour. */
export function RatingChip({ rating }: { rating: WeekRating | null }) {
  const meta = ratingMeta(rating);
  if (!meta || !rating) return null;
  return (
    <View style={styles.chip}>
      <View style={[styles.dot, { backgroundColor: ratingColors[rating] }]} />
      <Text style={type.small}>{meta.label} week</Text>
    </View>
  );
}

/** The whole-week reflection: how it was, then what made it that way (the question follows the rating). */
export function WeekReflectionFields({ value, onChange }: { value: WeekReflection; onChange: (r: WeekReflection) => void }) {
  return (
    <>
      <Text style={[type.label, { marginBottom: 10 }]}>How was this week?</Text>
      <RatingPicker value={value.rating} onChange={(rating) => onChange({ ...value, rating })} />
      <Text style={[type.label, { marginTop: 20, marginBottom: 8 }]}>
        {ratingMeta(value.rating)?.prompt ?? 'What will you remember about this week?'}{' '}
        <Text style={{ color: colors.ink3, fontWeight: '400' }}>Optional</Text>
      </Text>
      <TextInput
        value={value.line}
        onChangeText={(line) => onChange({ ...value, line })}
        placeholder="A few words about your week."
        placeholderTextColor={colors.ink3}
        style={[styles.input, type.reflection]}
        multiline
        maxLength={600}
        textAlignVertical="top"
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  pill: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: radius.md - 4,
    backgroundColor: colors.card,
    borderWidth: 1.25,
    borderColor: colors.hairlineStrong,
  },
  pillText: { fontSize: 13, color: colors.ink2, fontWeight: '500' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotOn: { width: 14, height: 14, borderRadius: 7 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  input: {
    minHeight: 84,
    backgroundColor: colors.card,
    borderRadius: radius.md - 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairlineStrong,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
  },
});
