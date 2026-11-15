import { useMutation } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { ImagePlus, Lock, Shuffle, Users } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActionSheetIOS, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MediaThumb } from '../../components/media';
import { PrimaryButton, TextButton } from '../../components/ui';
import {
  MOMENT_KINDS, api, type DraftMedia, type MediaItem, type MomentKind, type Visibility,
} from '../../lib/api';
import { track } from '../../lib/analytics';
import { pickMedia } from '../../lib/media';
import { useOnline } from '../../lib/useOnline';
import { invalidateSnippets, useMyWeek } from '../../lib/queries';
import {
  DAY_SHORT, currentWeekStart, formatWeekRange, keepableWeekStart, parseISODate, today, weekDays, weekStartOf, type ISODate,
} from '../../lib/week';
import { colors, gutter, iconStroke, radius, type } from '../../theme';

// Reflection, not a caption: questions you'd ask yourself, never "what would you tell people".
const PROMPTS = [
  'Why did this matter to you?',
  'What do you want to remember about this?',
  'What did you appreciate about it?',
  'What was new for you here?',
  'What did it take to get here?',
  'What would future you want to know about this?',
];

const AUDIENCES: { value: Visibility; title: string; Icon: typeof Lock }[] = [
  { value: 'private', title: 'Just for me', Icon: Lock },
  { value: 'friends', title: 'Share with friends', Icon: Users },
];

const MAX_MEDIA = 3;

function asItem(m: DraftMedia): MediaItem {
  if (!m.local) return m;
  return {
    id: m.uri, kind: m.kind, url: m.uri, thumbUrl: null, cacheKey: m.uri,
    width: m.width, height: m.height, durationMs: m.durationMs,
  };
}

export default function EditSnippet() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ weekStart: string; day?: string; id?: string }>();
  const weekStart = params.weekStart ?? currentWeekStart();
  const week = useMyWeek(weekStart);
  const existing = params.id ? week.data?.snippets.find((s) => s.id === params.id) : undefined;
  const isEdit = !!params.id;
  const t = today();
  const isPastWeek = weekStart < currentWeekStart();
  const defaultDay = params.day ?? (weekStartOf(t) === weekStart ? t : weekStart);

  const [media, setMedia] = useState<DraftMedia[]>([]);
  const [happenedOn, setHappenedOn] = useState<ISODate>(defaultDay);
  const [title, setTitle] = useState('');
  const [reflection, setReflection] = useState('');
  // Deliberately no default: every moment is a choice between keeping it and sharing it.
  const [visibility, setVisibility] = useState<Visibility | null>(null);
  // Optional. Choosing a kind asks that kind's question; the shuffle still cycles the general ones.
  const [kind, setKind] = useState<MomentKind | null>(null);
  const [promptIdx, setPromptIdx] = useState(() => Math.floor(Math.random() * PROMPTS.length));
  const [kindPrompt, setKindPrompt] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const hydrated = useRef(false);
  const dirty = useRef(false);

  useEffect(() => {
    if (hydrated.current || !existing) return;
    hydrated.current = true;
    setMedia(existing.media);
    setHappenedOn(existing.happenedOn);
    setTitle(existing.title);
    setReflection(existing.reflection);
    setVisibility(existing.visibility);
    setKind(existing.kind);
  }, [existing]);

  function chooseKind(next: MomentKind) {
    dirty.current = true;
    const k = kind === next ? null : next;
    setKind(k);
    // Only steer the question while nothing is written yet; never pull it out from under someone mid-thought.
    if (!reflection.trim()) setKindPrompt(k ? MOMENT_KINDS.find((m) => m.kind === k)!.prompt : null);
  }

  // New moment: go straight to the camera roll (step 1).
  // Wait for the modal to finish presenting; iOS drops a picker presented mid-transition.
  useEffect(() => {
    if (isEdit) return;
    const t = setTimeout(addMedia, 550);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addMedia() {
    const res = await pickMedia(MAX_MEDIA - media.length);
    if (!res?.media.length) return;
    dirty.current = true;
    setMedia((prev) => [...prev, ...res.media].slice(0, MAX_MEDIA));
    // Pin to the day the photo was taken if it falls within this week.
    if (!isEdit && !params.day && res.takenOn && weekStartOf(res.takenOn) === weekStart && res.takenOn <= t) {
      setHappenedOn(res.takenOn);
    }
  }

  function editMedia(index: number) {
    const move = (delta: number) =>
      setMedia((prev) => {
        const next = [...prev];
        const [m] = next.splice(index, 1);
        next.splice(index + delta, 0, m);
        return next;
      });
    const remove = () => setMedia((prev) => prev.filter((_, i) => i !== index));
    const actions: { label: string; run: () => void; destructive?: boolean }[] = [];
    if (index > 0) actions.push({ label: 'Move earlier', run: () => move(-1) });
    if (index < media.length - 1) actions.push({ label: 'Move later', run: () => move(1) });
    actions.push({ label: 'Remove', run: remove, destructive: true });
    const done = (i: number) => {
      if (i < actions.length) {
        dirty.current = true;
        actions[i].run();
      }
    };
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: [...actions.map((a) => a.label), 'Cancel'],
          destructiveButtonIndex: actions.findIndex((a) => a.destructive),
          cancelButtonIndex: actions.length,
        },
        done,
      );
    } else {
      Alert.alert('Photo', undefined, [
        ...actions.map((a, i) => ({ text: a.label, style: a.destructive ? ('destructive' as const) : ('default' as const), onPress: () => done(i) })),
        { text: 'Cancel', style: 'cancel' as const },
      ]);
    }
  }

  const save = useMutation({
    mutationFn: async () => {
      const saved = await api.saveSnippet(
        { id: params.id, weekStart, happenedOn, title, reflection, visibility: visibility!, kind, media },
        (f) => setProgress(f),
      );
      // Backfilling a past week puts it straight into the archive — no separate "save" step.
      if (isPastWeek && weekStart !== keepableWeekStart() && week.data?.status !== 'published' && week.data?.status !== 'backfilled') {
        await api.backfillWeek(weekStart);
      }
      return saved;
    },
    onSuccess: async () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      track('moment_saved', { media: media.length, backfill: isPastWeek, edit: isEdit, shared: visibility === 'friends' });
      await invalidateSnippets();
      router.back();
    },
    onSettled: () => setProgress(null),
  });

  const del = useMutation({
    mutationFn: () => api.deleteSnippet(params.id!),
    onSuccess: async () => {
      await invalidateSnippets();
      router.back();
    },
  });

  const confirmDelete = () =>
    Alert.alert('Delete this moment?', 'Its photos and videos will be removed from Snippets.', [
      { text: 'Keep', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => del.mutate() },
    ]);

  const cancel = () => {
    if (!dirty.current || save.isPending) return router.back();
    Alert.alert('Discard this moment?', undefined, [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => router.back() },
    ]);
  };

  const days = useMemo(() => weekDays(weekStart), [weekStart]);
  const online = useOnline();
  const canSave = media.length > 0 && visibility !== null && !save.isPending && online;
  const kept = week.data?.status === 'published' || week.data?.status === 'backfilled';
  const saveLabel = save.isPending
    ? progress !== null && progress < 1 ? `Saving ${Math.round(progress * 100)}%` : 'Saving…'
    : 'Save';

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.bar, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10 }]}>
        <TextButton title="Cancel" color={colors.ink2} onPress={cancel} style={{ width: 52 }} />
        <Text style={[type.cardTitle, { fontSize: 17 }]}>{isEdit ? 'Edit moment' : 'New moment'}</Text>
        <View style={{ width: 52 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: gutter, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        {isPastWeek ? (
          <Text style={[type.small, { marginBottom: 12 }]}>Adding to the week of {formatWeekRange(weekStart)}</Text>
        ) : null}

        <View style={styles.mediaRow}>
          {media.map((m, i) => (
            <Pressable key={m.local ? m.uri : m.id} onPress={() => editMedia(i)} accessibilityLabel={`Photo ${i + 1}, options`}>
              <MediaThumb item={asItem(m)} style={styles.mediaTile} rounded={radius.md} />
            </Pressable>
          ))}
          {media.length < MAX_MEDIA ? (
            <Pressable onPress={addMedia} style={({ pressed }) => [styles.mediaTile, styles.addTile, pressed && { opacity: 0.7 }]}>
              <ImagePlus size={24} color={colors.accent} strokeWidth={iconStroke} />
              <Text style={[type.small, { color: colors.accent, marginTop: 6 }]}>
                {media.length ? 'Add more' : 'Choose photos'}
              </Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={[type.small, { marginTop: 8, color: colors.ink2 }]}>
          Up to 3 photos or short videos (15s) you already took.
        </Text>

        <Text style={[type.label, styles.label]}>What kind of moment? <Text style={{ color: colors.ink3, fontWeight: '400' }}>Optional</Text></Text>
        <View style={styles.kinds}>
          {MOMENT_KINDS.map((k) => {
            const selected = kind === k.kind;
            return (
              <Pressable
                key={k.kind}
                onPress={() => chooseKind(k.kind)}
                style={({ pressed }) => [styles.kind, selected && styles.kindSelected, pressed && { opacity: 0.8 }]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.kindText, selected && { color: colors.accent }]}>{k.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.promptRow, styles.label]}>
          <Text style={[type.prompt, { flex: 1 }]}>{kindPrompt ?? PROMPTS[promptIdx]}</Text>
          <Pressable
            hitSlop={10}
            onPress={() => {
              if (kindPrompt) setKindPrompt(null);
              else setPromptIdx((i) => (i + 1) % PROMPTS.length);
            }}
            accessibilityLabel="Ask a different question"
          >
            <Shuffle size={18} color={colors.ink2} strokeWidth={iconStroke} />
          </Pressable>
        </View>
        <TextInput
          value={reflection}
          onChangeText={(v) => {
            dirty.current = true;
            setReflection(v);
          }}
          placeholder="Write it for yourself. A line or two is plenty."
          placeholderTextColor={colors.ink3}
          style={[styles.input, styles.multiline, type.reflection]}
          multiline
          maxLength={1000}
          textAlignVertical="top"
        />

        <Text style={[type.label, styles.label]}>Give it a name</Text>
        <TextInput
          value={title}
          onChangeText={(v) => {
            dirty.current = true;
            setTitle(v);
          }}
          placeholder="e.g. Philly day trip"
          placeholderTextColor={colors.ink3}
          style={[styles.input, { fontSize: 17 }]}
          maxLength={80}
          returnKeyType="next"
        />

        <Text style={[type.label, styles.label]}>Which day?</Text>
        <View style={styles.days}>
          {days.map((d, i) => {
            const disabled = d > t;
            const selected = d === happenedOn;
            return (
              <Pressable
                key={d}
                disabled={disabled}
                onPress={() => {
                  dirty.current = true;
                  setHappenedOn(d);
                }}
                style={[styles.day, selected && styles.daySelected, disabled && { opacity: 0.35 }]}
                accessibilityState={{ selected, disabled }}
              >
                <Text style={[styles.dayName, selected && { color: colors.accentInk }]}>{DAY_SHORT[i]}</Text>
                <Text style={[styles.dayNum, selected && { color: colors.accentInk }]}>{parseISODate(d).getDate()}</Text>
              </Pressable>
            );
          })}
        </View>

        {isEdit ? (
          <View style={{ marginTop: 36, alignItems: 'center' }}>
            <TextButton title="Delete this moment" color={colors.danger} onPress={confirmDelete} disabled={del.isPending} />
          </View>
        ) : null}
      </ScrollView>

      {/* The one required choice sits right beside Save, never below the fold. */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.audiences} accessibilityRole="radiogroup">
          {AUDIENCES.map(({ value, title: label, Icon }) => {
            const selected = visibility === value;
            return (
              <Pressable
                key={value}
                onPress={() => {
                  dirty.current = true;
                  setVisibility(value);
                }}
                style={({ pressed }) => [styles.audience, selected && styles.audienceSelected, pressed && { opacity: 0.8 }]}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
              >
                <Icon size={18} color={selected ? colors.accent : colors.ink2} strokeWidth={iconStroke} />
                <Text style={[type.body, { fontWeight: '500' }, selected && { color: colors.accent }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[type.small, { marginTop: 8, marginBottom: 12, textAlign: 'center' }]}>
          {media.length === 0
            ? 'Start with a photo or short video.'
            : visibility === null
              ? 'Choose who this moment is for.'
              : visibility === 'private'
                ? 'Only you will ever see it.'
                : kept
                  ? 'This week is kept, so friends can see it right away.'
                  : isPastWeek && weekStart !== keepableWeekStart()
                    ? 'Friends who kept that week will see it.'
                    : 'Friends see it once you and they keep the week.'}
        </Text>
        <PrimaryButton title={saveLabel} onPress={() => save.mutate()} disabled={!canSave} />
      </View>
    </KeyboardAvoidingView>
  );
}

const TILE = 100;

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: gutter,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairlineStrong,
  },
  mediaRow: { flexDirection: 'row', gap: 10 },
  mediaTile: { width: TILE, height: TILE * 1.25 },
  addTile: {
    borderRadius: radius.md,
    borderWidth: 1.25,
    borderStyle: 'dashed',
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { marginTop: 26, marginBottom: 10 },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: {
    width: 44,
    paddingVertical: 8,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairlineStrong,
  },
  daySelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  dayName: { fontSize: 12, color: colors.ink2 },
  dayNum: { fontSize: 17, color: colors.ink, fontWeight: '500', marginTop: 2 },
  input: {
    backgroundColor: colors.card,
    borderRadius: radius.md - 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairlineStrong,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    color: colors.ink,
  },
  multiline: { minHeight: 120, lineHeight: 22 },
  promptRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kind: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairlineStrong,
  },
  kindSelected: { borderColor: colors.accent, borderWidth: 1.25, backgroundColor: colors.accentSoft },
  kindText: { fontSize: 15, color: colors.ink2 },
  footer: {
    paddingHorizontal: gutter,
    paddingTop: 12,
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairlineStrong,
  },
  audiences: { flexDirection: 'row', gap: 10 },
  audience: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: radius.md - 2,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairlineStrong,
  },
  audienceSelected: { borderColor: colors.accent, borderWidth: 1.25, backgroundColor: colors.accentSoft },
});
