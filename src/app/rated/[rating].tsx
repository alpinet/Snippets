import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { BackBar } from '../../components/BackBar';
import { EmptyState, ErrorNote, Loading, Screen } from '../../components/ui';
import { WeekListItem } from '../../components/WeekListItem';
import { ratingMeta, type WeekRating } from '../../lib/api';
import { useArchive } from '../../lib/queries';
import { parseISODate, today } from '../../lib/week';
import { colors, type } from '../../theme';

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
                  <WeekListItem key={w.weekStart} week={w} />
                ))}
              </View>
            </View>
          ))
        )}
      </Screen>
    </View>
  );
}

