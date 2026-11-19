import { StyleSheet, Text, View } from 'react-native';
import { addDays, formatWeekRange, parseISODate, toISODate, weekStartOf, type ISODate } from '../lib/week';
import { colors } from '../theme';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/**
 * A calendar-icon-sized glance at the month, with the week in `weekStart` lit up and today a
 * slightly larger dot. Says where you are in the month without another line of text.
 */
export function MiniCalendar({ weekStart, today }: { weekStart: ISODate; today: ISODate }) {
  const d = parseISODate(today);
  const first = toISODate(new Date(d.getFullYear(), d.getMonth(), 1));
  const last = toISODate(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  const rows: ISODate[] = [];
  for (let w = weekStartOf(first); w <= last; w = addDays(w, 7)) rows.push(w);

  return (
    <View
      style={styles.box}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Week of ${formatWeekRange(weekStart)}`}
    >
      <View style={styles.band}>
        <Text style={styles.month}>{MONTHS[d.getMonth()]}</Text>
      </View>
      <View style={styles.grid}>
        {rows.map((w) => {
          const lit = w === weekStart;
          return (
            <View key={w} style={[styles.row, lit && styles.rowLit]}>
              {Array.from({ length: 7 }, (_, i) => {
                const day = addDays(w, i);
                const inMonth = day >= first && day <= last;
                const isToday = day === today;
                return (
                  <View key={day} style={styles.cell}>
                    {inMonth ? (
                      <View
                        style={[
                          styles.dot,
                          lit && { backgroundColor: colors.accentInk },
                          isToday && styles.today,
                          lit && day > today && { opacity: 0.55 },
                        ]}
                      />
                    ) : null}
                  </View>
                );
              })}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const CELL = 6;

const styles = StyleSheet.create({
  box: {
    width: CELL * 7 + 10,
    borderRadius: 9,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairlineStrong,
    overflow: 'hidden',
  },
  band: { backgroundColor: colors.accent, height: 14, alignItems: 'center', justifyContent: 'center' },
  month: { color: colors.accentInk, fontSize: 8.5, fontWeight: '700', letterSpacing: 0.6 },
  grid: { paddingHorizontal: 3, paddingVertical: 4, gap: 1 },
  row: { flexDirection: 'row', height: CELL + 1, borderRadius: 4, paddingHorizontal: 1 },
  rowLit: { backgroundColor: colors.accent },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: colors.hairlineStrong },
  today: { width: 5, height: 5, borderRadius: 2.5 },
});
