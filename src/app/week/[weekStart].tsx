import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Plus, Share } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BackBar } from '../../components/BackBar';
import { SnippetCard } from '../../components/social';
import { Card, ErrorNote, Loading, PrimaryButton, Screen } from '../../components/ui';
import { openEditor, openRecap } from '../../lib/nav';
import { invalidateSnippets, keepPastWeek, useMe, useMyWeek } from '../../lib/queries';
import { addDays, currentWeekStart, formatWeekRange, keepableWeekStart } from '../../lib/week';
import { colors, iconStroke, type } from '../../theme';

export default function MyWeek() {
  const { weekStart } = useLocalSearchParams<{ weekStart: string }>();
  const week = useMyWeek(weekStart);
  const me = useMe();
  const backfill = useMutation({ mutationFn: () => keepPastWeek(weekStart), onSuccess: invalidateSnippets });

  const w = week.data;
  const n = w?.snippets.length ?? 0;
  const isPast = weekStart < currentWeekStart();
  const status =
    w?.status === 'published' ? 'Kept on Sunday'
      : w?.status === 'backfilled' ? 'Kept in your Lookback'
        : n ? 'Not kept yet. Only you can see this.' : 'Nothing from this week yet';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <BackBar
        title={formatWeekRange(weekStart)}
        right={
          n ? (
            <Pressable
              hitSlop={12}
              accessibilityLabel="Share this week as an image"
              onPress={() =>
                openRecap({ from: weekStart, to: addDays(weekStart, 6), title: `My week · ${formatWeekRange(weekStart)}` })
              }
            >
              <Share size={22} color={colors.ink} strokeWidth={iconStroke} />
            </Pressable>
          ) : null
        }
      />
      <Screen contentStyle={{ paddingTop: 8 }}>
        {week.isLoading ? (
          <Loading />
        ) : week.isError ? (
          <ErrorNote error={week.error} onRetry={() => week.refetch()} />
        ) : (
          <>
            <Text style={[type.secondary, { marginBottom: 16 }]}>{status}</Text>
            {w!.line ? (
              <Text style={[type.reflection, { marginTop: -6, marginBottom: 18 }]}>“{w!.line}”</Text>
            ) : null}
            <View style={{ gap: 16 }}>
              {w!.snippets.map((s) => (
                <SnippetCard key={s.id} snippet={s} meId={me.data?.id ?? ''} commentLimit={3} social={w!.status !== 'draft' && s.visibility === 'friends'} />
              ))}
            </View>
            {n < 3 ? (
              <Card dashed onPress={() => openEditor({ weekStart })} style={[styles.add, n ? { marginTop: 16 } : null]}>
                <Plus size={18} color={colors.accent} strokeWidth={iconStroke} />
                <Text style={styles.addText}>{n ? 'Add another moment' : 'Add a moment from this week'}</Text>
              </Card>
            ) : null}
            {isPast && w!.status === 'draft' && n ? (
              <>
                <PrimaryButton
                  title="Keep this week"
                  onPress={() => backfill.mutate()}
                  loading={backfill.isPending}
                  style={{ marginTop: 24 }}
                />
                <Text style={[type.small, { textAlign: 'center', marginTop: 10, color: colors.ink2 }]}>
                  {weekStart === keepableWeekStart()
                    ? 'Still in time: keeping it now also opens what friends shared that week.'
                    : 'It goes into your Lookback. Friends see only the moments you marked to share.'}
                </Text>
              </>
            ) : null}
          </>
        )}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  add: { height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  addText: { color: colors.accent, fontSize: 17, fontWeight: '500' },
});
