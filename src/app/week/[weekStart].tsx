import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Plus, Share } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BackBar } from '../../components/BackBar';
import { SnippetCard } from '../../components/social';
import { Card, ErrorNote, Loading, PrimaryButton, Screen, TextButton } from '../../components/ui';
import { RatingChip, WeekReflectionFields } from '../../components/WeekRating';
import { api, type WeekRating, type WeekReflection } from '../../lib/api';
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
            {w!.status !== 'draft' ? (
              <ReflectionCard key={`${w!.line}-${w!.rating}`} weekStart={weekStart} line={w!.line} rating={w!.rating} />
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

/** How the week was and what made it that way: shown once kept, editable any time after. */
function ReflectionCard({ weekStart, line, rating }: { weekStart: string; line: string | null; rating: WeekRating | null }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<WeekReflection>({ line: line ?? '', rating });
  const save = useMutation({
    mutationFn: () => api.setWeekReflection(weekStart, draft),
    onSuccess: async () => {
      setEditing(false);
      await invalidateSnippets();
    },
  });

  if (!editing && (line || rating)) {
    return (
      <Card style={styles.reflect} onPress={() => setEditing(true)}>
        <View style={styles.reflectHead}>
          {rating ? <RatingChip rating={rating} /> : <Text style={type.small}>Looking back</Text>}
          <Text style={[type.small, { color: colors.accent }]}>Edit</Text>
        </View>
        {line ? <Text style={[type.reflection, { marginTop: 8 }]}>{line}</Text> : null}
      </Card>
    );
  }
  return (
    <Card style={styles.reflect}>
      <WeekReflectionFields
        value={draft}
        onChange={(r) => {
          setDraft(r);
          setEditing(true);
        }}
      />
      {editing ? (
        <View style={styles.reflectActions}>
          <TextButton
            title="Cancel"
            color={colors.ink2}
            onPress={() => {
              setDraft({ line: line ?? '', rating });
              setEditing(false);
            }}
          />
          <TextButton title={save.isPending ? 'Saving…' : 'Save'} onPress={() => save.mutate()} disabled={save.isPending} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  reflect: { padding: 16, marginBottom: 18 },
  reflectHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reflectActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 20, marginTop: 12 },
  add: { height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  addText: { color: colors.accent, fontSize: 17, fontWeight: '500' },
});
