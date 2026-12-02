import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { BackBar } from '../components/BackBar';
import { EmptyState, ErrorNote, Loading, Screen } from '../components/ui';
import { WeekListItem } from '../components/WeekListItem';
import { useArchive } from '../lib/queries';
import { colors, type } from '../theme';

/** The weeks behind one insight ("Mike was there in 9 of your 11 good weeks"), newest first. */
export default function InsightWeeks() {
  const { title, note, ids } = useLocalSearchParams<{ title?: string; note?: string; ids?: string }>();
  const archive = useArchive();
  const weeks = useMemo(() => {
    const wanted = new Set((ids ?? '').split(',').filter(Boolean));
    return (archive.data ?? [])
      .filter((w) => wanted.has(w.weekStart))
      .sort((a, b) => b.weekStart.localeCompare(a.weekStart));
  }, [archive.data, ids]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <BackBar title={title} />
      <Screen contentStyle={{ paddingTop: 8 }}>
        {note ? <Text style={[type.secondary, { marginBottom: 14 }]}>{note}</Text> : null}
        {archive.isLoading ? (
          <Loading />
        ) : archive.isError ? (
          <ErrorNote error={archive.error} onRetry={() => archive.refetch()} />
        ) : !weeks.length ? (
          <EmptyState title="No weeks here" body="These weeks may have changed since." />
        ) : (
          <View style={{ gap: 10 }}>
            {weeks.map((w) => <WeekListItem key={w.weekStart} week={w} showRating />)}
          </View>
        )}
      </Screen>
    </View>
  );
}
