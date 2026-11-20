import { StyleSheet, Text, View } from 'react-native';
import { addDays, formatWeekRange, parseISODate, toISODate, weekStartOf, type ISODate } from '../lib/week';
import { colors, radius } from '../theme';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
  'November', 'December'];
const HEAD = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * The month this week sits in, with the week highlighted and today circled, so "Nov 16 – 22"
 * reads as a place on the calendar rather than a string of dates.
 */
export function WeekCalendar({ weekStart, today }: { weekStart: ISODate; today: ISODate }) {
  const d = parseISODate(today);
  const first = toISODate(new Date(d.getFullYear(), d.getMonth(), 1));
  const last = toISODate(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  const rows: ISODate[] = [];
  for (let w = weekStartOf(first); w <= last; w = addDays(w, 7)) rows.push(w);

  return (
    <View style={styles.box} accessible accessibilityLabel={`This week, ${formatWeekRange(weekStart)}`}>
      <Text style={styles.month}>{MONTHS[d.getMonth()]}</Text>
      <View style={styles.row}>
        {HEAD.map((h, i) => (
          <Text key={i} style={[styles.cell, styles.head]}>{h}</Text>
        ))}
      </View>
      {rows.map((w) => {
        const lit = w === weekStart;
        return (
          <View key={w} style={[styles.row, lit && styles.rowLit]}>
            {Array.from({ length: 7 }, (_, i) => {
              const day = addDays(w, i);
              const inMonth = day >= first && day <= last;
              const isToday = day === today;
              return (
                <View key={day} style={styles.cellBox}>
                  <View style={[styles.dayWrap, isToday && styles.todayWrap]}>
                    <Text
                      style={[
                        styles.dayText,
                        !inMonth && { color: 'transparent' },
                        lit && styles.dayLit,
                        isToday && styles.today,
                        lit && day > today && { opacity: 0.6 },
                      ]}
                    >
                      {parseISODate(day).getDate()}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const CELL = 19;

const styles = StyleSheet.create({
  box: {
    width: CELL * 7 + 16,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 6,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  month: { fontSize: 11, fontWeight: '600', color: colors.accent, textAlign: 'center', marginBottom: 3, letterSpacing: 0.3 },
  row: { flexDirection: 'row', height: CELL, alignItems: 'center', borderRadius: CELL / 2 },
  rowLit: { backgroundColor: colors.accentSoft },
  cellBox: { width: CELL, alignItems: 'center' },
  dayWrap: { width: CELL - 2, height: CELL - 2, borderRadius: (CELL - 2) / 2, alignItems: 'center', justifyContent: 'center' },
  todayWrap: { backgroundColor: colors.accent },
  cell: { width: CELL, textAlign: 'center', fontSize: 10, color: colors.ink3, fontVariant: ['tabular-nums'] },
  head: { fontWeight: '600', color: colors.ink2 },
  dayText: { textAlign: 'center', fontSize: 10, color: colors.ink3, fontVariant: ['tabular-nums'] },
  dayLit: { color: colors.accent, fontWeight: '600' },
  today: { color: colors.accentInk, fontWeight: '700' },
});
