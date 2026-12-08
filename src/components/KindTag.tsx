import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import { isBuiltinKind, kindEmoji, kindLabel, type BuiltinKind, type MomentKind } from '../lib/api';

// One color per kind, so a glance at a card says what kind of moment it was.
const BUILTIN: Record<BuiltinKind, string> = {
  small_joy: '#C98A12', // amber
  first_time: '#7A5CC4', // violet
  people: '#C9466C', // rose
  proud_of: '#3B78BE', // blue
  adventure: '#24887D', // teal
  funny: '#D4652A', // orange
  grateful: '#4F8F3D', // green
  made_something: '#A64C92', // plum
  quiet: '#5F8293', // slate blue
  hard_but_worth_it: '#86613F', // brown
};
// Your own kinds take one of these, always the same one for the same name.
const CUSTOM = ['#4B5DBA', '#7F8530', '#C9574D', '#835080', '#56707E', '#A56E21'];

export function kindColor(k: MomentKind): string {
  if (isBuiltinKind(k)) return BUILTIN[k];
  const hash = [...k.toLowerCase()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return CUSTOM[hash % CUSTOM.length];
}

/** A light wash of the kind's color, for backgrounds. */
export const kindTint = (k: MomentKind) => `${kindColor(k)}1F`;

/**
 * A small, quiet tag: the emoji carries the kind, the name is plain grey on a neutral fill.
 * (The interface stays neutral so the photos carry the colour; kindColor is kept for charts.)
 */
export function KindTag({ kind }: { kind: MomentKind }) {
  return (
    <View style={styles.tag}>
      <Text style={styles.emoji}>{kindEmoji(kind)}</Text>
      <Text style={styles.label} numberOfLines={1}>{kindLabel(kind)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: '100%',
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: colors.fill,
  },
  emoji: { fontSize: 10 },
  label: { fontSize: 11.5, fontWeight: '600', flexShrink: 1, color: colors.ink2 },
});
