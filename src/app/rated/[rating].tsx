import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BackBar } from '../../components/BackBar';
import { MediaThumb } from '../../components/media';
import { Card, EmptyState, ErrorNote, Loading, Screen } from '../../components/ui';
import { ratingMeta, type WeekRating } from '../../lib/api';
import { useArchive } from '../../lib/queries';
import { formatWeekRange, parseISODate, today } from '../../lib/week';
import { colors, ratingColors, type } from '../../theme';

/** Every week you rated the same ("Good weeks"), newest first, with what you said made it that way. */
export default function RatedWeeks() {
  const params = useLocalSearchParams<{ rating: string }>();
  const rating = Number(params.rating) as WeekRating;
  const meta = ratingMeta(rating);
  const archive = useArchive();
  const thisYear = parseISODate(today()).getFullYear();

  const years = useMemo(() => {
    const weeks = (archive.data ?? [])
      .filter((w) => w.status !== 'draft' && w.rating === rating)
      .sort((a, b) => b.weekStart.localeCompare(a.weekStart));
    const out: { year: number; weeks: typeof weeks }[] = [];
    for (const w of weeks) {
      const y = parseISODate(w.weekStart).getFullYear();
      if (out[out.length - 1]?.year !== y) out.push({ year: y, weeks: [] });
      out[out.length - 1].weeks.push(w);
    }
    return out;
  }, [archive.data, rating]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <BackBar title={meta?.plural} />
      <Screen contentStyle={{ paddingTop: 8 }}>
        {archive.isLoading ? (
          <Loading />
        ) : archive.isError ? (
          <ErrorNote error={archive.error} onRetry={() => archive.refetch()} />
        ) : !years.length || !meta ? (
          <EmptyState title="No weeks here yet" body="Rate a week when you keep it, and it will gather here." />
        ) : (
          years.map(({ year, weeks }) => (
            <View key={year} style={{ marginBottom: 18 }}>
              <Text style={[type.label, { marginBottom: 10 }]}>
                {year === thisYear ? 'This year' : String(year)}
              </Text>
              <View style={{ gap: 10 }}>
                {weeks.map((w) => (
                  <Card
                    key={w.weekStart}
                    style={styles.card}
                    onPress={() => router.push({ pathname: '/week/[weekStart]', params: { weekStart: w.weekStart } })}
                  >
                    <View style={[styles.bar, { backgroundColor: ratingColors[rating] }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={type.cardTitle}>{formatWeekRange(w.weekStart)}</Text>
                      {w.line ? (
                        <Text style={[type.quote, { marginTop: 6 }]}>“{w.line}”</Text>
                      ) : (
                        <Text style={[type.small, { marginTop: 4 }]}>No words for this one.</Text>
                      )}
                      <View style={styles.thumbs}>
                        {w.snippets.slice(0, 3).map((s) =>
                          s.media[0] ? <MediaThumb key={s.id} item={s.media[0]} style={styles.thumb} rounded={8} showPlay={false} /> : null,
                        )}
                      </View>
                    </View>
                  </Card>
                ))}
              </View>
            </View>
          ))
        )}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: 12, padding: 14 },
  bar: { width: 4, borderRadius: 2 },
  thumbs: { flexDirection: 'row', gap: 4, marginTop: 10 },
  thumb: { width: 48, height: 48 },
});
