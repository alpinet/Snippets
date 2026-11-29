import { StyleSheet, Text, View } from 'react-native';
import { addDays, formatWeekRange, parseISODate, toISODate, weekStartOf, type ISODate } from '../lib/week';
import { colors, radius } from '../theme';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/**
 * The month this week sits in, with the week highlighted and today circled, so "Nov 16 – 22"
 * reads as a place on the calendar rather than a string of dates.
 */
export function WeekCalendar({ weekStart, today, label }: { weekStart: ISODate; today: ISODate; label?: string }) {
  // The month that holds today when today is in this week, otherwise the month the week starts in.
  const inWeek = today >= weekStart && today <= addDays(weekStart, 6);
  const d = parseISODate(inWeek ? today : weekStart);
  const first = toISODate(new Date(d.getFullYear(), d.getMonth(), 1));
  const last = toISODate(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  const rows: ISODate[] = [];
  for (let w = weekStartOf(first); w <= last; w = addDays(w, 7)) rows.push(w);

  return (
    <View style={styles.box} accessible accessibilityLabel={label ?? `This week, ${formatWeekRange(weekStart)}`}>
      <Text style={styles.month}>{MONTHS[d.getMonth()]}</Text>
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

const CELL = 13;
const ROW = 10.5;

const styles = StyleSheet.create({
  box: {
    width: CELL * 7 + 12,
    paddingHorizontal: 6,
    paddingTop: 5,
    paddingBottom: 5,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  month: { fontSize: 9, fontWeight: '700', color: colors.accent, textAlign: 'center', marginBottom: 1, letterSpacing: 0.4 },
  row: { flexDirection: 'row', height: ROW, alignItems: 'center', borderRadius: ROW / 2 },
  rowLit: { backgroundColor: colors.accentSoft },
  cellBox: { width: CELL, alignItems: 'center' },
  dayWrap: { width: ROW + 1, height: ROW + 1, borderRadius: (ROW + 1) / 2, alignItems: 'center', justifyContent: 'center' },
  todayWrap: { backgroundColor: colors.accent },
  dayText: { textAlign: 'center', fontSize: 7, color: colors.ink3, fontVariant: ['tabular-nums'] },
  dayLit: { color: colors.accent, fontWeight: '600' },
  today: { color: colors.accentInk, fontWeight: '700' },
});
