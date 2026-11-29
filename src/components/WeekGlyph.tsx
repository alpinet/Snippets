import { StyleSheet, Text, View } from 'react-native';
import { addDays, formatWeekRange, parseISODate, toISODate, weekStartOf, type ISODate } from '../lib/week';
import { colors } from '../theme';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/**
 * A small calendar icon for a week: the month's rows as dots, this week's row lit.
 * The glanceable cousin of WeekCalendar, for lists where numbers would be noise.
 */
export function WeekGlyph({ weekStart, color = colors.accent }: { weekStart: ISODate; color?: string }) {
  const d = parseISODate(weekStart);
  const first = toISODate(new Date(d.getFullYear(), d.getMonth(), 1));
  const last = toISODate(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  const rows: ISODate[] = [];
  for (let w = weekStartOf(first); w <= last; w = addDays(w, 7)) rows.push(w);
  return (
    <View style={styles.box} accessible accessibilityLabel={`Week of ${formatWeekRange(weekStart)}`}>
      <View style={[styles.head, { backgroundColor: color }]}>
        <Text style={styles.month}>{MONTHS[d.getMonth()]}</Text>
      </View>
      <View style={styles.grid}>
        {rows.map((w) => {
          const lit = w === weekStart;
          return (
            <View key={w} style={[styles.row, lit && { backgroundColor: `${color}33` }]}>
              {Array.from({ length: 7 }, (_, i) => {
                const day = addDays(w, i);
                const inMonth = day >= first && day <= last;
                return (
                  <View
                    key={day}
                    style={[styles.cell, { backgroundColor: lit ? color : colors.hairlineStrong }, !inMonth && { opacity: 0 }]}
                  />
                );
              })}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: 44,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairlineStrong,
  },
  head: { paddingVertical: 1.5, alignItems: 'center' },
  month: { fontSize: 8, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },
  grid: { padding: 3, gap: 1.5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 1, paddingVertical: 1, borderRadius: 3 },
  cell: { width: 3, height: 3, borderRadius: 1.5 },
});
