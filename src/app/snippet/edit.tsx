import { useMutation } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { ImagePlus, Lock, Users } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActionSheetIOS, Alert, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Combo } from '../../components/Combo';
import { kindColor } from '../../components/KindTag';
import { MediaThumb } from '../../components/media';
import { WeekPhotoPicker } from '../../components/WeekPhotoPicker';
import { Avatar, PrimaryButton, TextButton } from '../../components/ui';
import {
  MAX_KINDS, MOMENT_KINDS, api, kindEmoji, kindLabel, kindPrompt as promptForKind, normalizeKind, type DraftMedia, type MediaItem,
  type MomentKind, type Visibility,
} from '../../lib/api';
import { track } from '../../lib/analytics';
import { celebrate } from '../../lib/celebrate';
import { pickMedia, type PickResult } from '../../lib/media';
import { useOnline } from '../../lib/useOnline';
import { invalidateSnippets, useArchive, useFriends, useMyWeek } from '../../lib/queries';
import {
  DAY_SHORT, addDays, currentWeekStart, formatDay, formatLongDate, formatWeekRange, keepableWeekStart, parseISODate, today, weekDays, weekStartOf,
  type ISODate,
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
  const openedOn = params.weekStart ?? currentWeekStart();
  // A new moment follows its photo: picking one taken in an earlier week moves the moment there.
  const [weekStart, setWeekStart] = useState<ISODate>(openedOn);
  const week = useMyWeek(weekStart);
  const existing = params.id ? week.data?.snippets.find((s) => s.id === params.id) : undefined;
  const isEdit = !!params.id;
  const t = today();
  const isPastWeek = weekStart < currentWeekStart();
  const defaultDay = params.day ?? (weekStartOf(t) === openedOn ? t : openedOn);

  const [media, setMedia] = useState<DraftMedia[]>([]);
  const [happenedOn, setHappenedOn] = useState<ISODate>(defaultDay);
  const [title, setTitle] = useState('');
  const [reflection, setReflection] = useState('');
  // Deliberately no default: every moment is a choice between keeping it and sharing it.
  const [visibility, setVisibility] = useState<Visibility | null>(null);
  // Optional, up to 3. The first kind chosen puts its question first among the prompt chips.
  const [chosenKinds, setChosenKinds] = useState<MomentKind[]>([]);
  const [kindPrompt, setKindPrompt] = useState<string | null>(null);
  /** The question picked from the chips, if any. Only a nudge: nothing is saved with it. */
  const [prompt, setPrompt] = useState<string | null>(null);
  // The kind's own question first, then the general ones.
  const prompts = useMemo(() => [...new Set([...(kindPrompt ? [kindPrompt] : []), ...PROMPTS])], [kindPrompt]);
  const [tagged, setTagged] = useState<string[]>([]);
  /** Set when the day (and maybe the week) came from the photo, so the editor can say so. */
  const [fromPhoto, setFromPhoto] = useState<{ movedFrom?: ISODate; full?: ISODate; offer?: ISODate } | null>(null);
  const friends = useFriends();
  const archive = useArchive();
  // Built-in kinds and your own, the ones you reach for most first.
  const kindOptions = useMemo(() => {
    const used = new Map<MomentKind, number>();
    for (const w of archive.data ?? []) for (const x of w.snippets) for (const k of x.kinds) used.set(k, (used.get(k) ?? 0) + 1);
    const all = [...new Set<MomentKind>([...MOMENT_KINDS.map((m) => m.kind), ...used.keys()])];
    return all
      .sort((a, b) => (used.get(b) ?? 0) - (used.get(a) ?? 0))
      .map((k) => ({
        id: k, label: kindLabel(k)!, color: kindColor(k), leading: <Text style={{ fontSize: 17 }}>{kindEmoji(k)}</Text>,
      }));
  }, [archive.data]);
  const [progress, setProgress] = useState<number | null>(null);
  const [keyboardUp, setKeyboardUp] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardUp(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardUp(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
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
    setChosenKinds(existing.kinds);
    setTagged(existing.tagged.map((p) => p.id));
  }, [existing]);

  function toggleTag(id: string) {
    dirty.current = true;
    setTagged((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleKind(k: MomentKind | null) {
    if (!k) return;
    dirty.current = true;
    const next = chosenKinds.includes(k)
      ? chosenKinds.filter((x) => x !== k)
      : chosenKinds.length < MAX_KINDS ? [...chosenKinds, k] : chosenKinds;
    setChosenKinds(next);
    // Only steer the question while nothing is written yet; never pull it out from under someone mid-thought.
    if (!reflection.trim()) setKindPrompt(next.map(promptForKind).find((p) => p) ?? null);
  }

  // The kind and people fields open a list below them; scroll them near the top so it isn't under the keyboard.
  const scroller = useRef<ScrollView>(null);
  const fieldY = useRef<{ kind?: number; people?: number }>({});
  const scrollToField = (f: 'kind' | 'people') => {
    const y = fieldY.current[f];
    if (y != null) setTimeout(() => scroller.current?.scrollTo({ y: Math.max(0, y - 44), animated: true }), 50);
  };

  // A new moment starts with your photos from the week (step 1); the form comes once you've picked.
  const [step, setStep] = useState<'pick' | 'form'>(isEdit ? 'form' : 'pick');

  // Adding photos starts from this week's camera roll, laid out by day; "All photos" opens the system picker.
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerKey, setPickerKey] = useState(0);
  function addMedia() {
    setPickerKey((k) => k + 1);
    setPickerOpen(true);
  }

  async function browseAllFirst() {
    const res = await pickMedia(MAX_MEDIA);
    if (res) await applyPicked(res);
  }

  function browseAll() {
    setPickerOpen(false);
    // Let the sheet finish closing first; iOS drops a picker presented mid-dismissal.
    setTimeout(async () => {
      const res = await pickMedia(MAX_MEDIA - media.length);
      if (res) await applyPicked(res);
    }, 600);
  }

  async function applyPicked(res: PickResult) {
    if (!res.media.length) return;
    dirty.current = true;
    setStep('form');
    setMedia((prev) => [...prev, ...res.media].slice(0, MAX_MEDIA));
    // The photo dates the moment: you know what happened from the photo, not the calendar.
    // The first dated photo decides; later ones don't move a day that's already set.
    const taken = res.takenOn;
    if (isEdit || fromPhoto || !taken || taken > t) return;
    const photoWeek = weekStartOf(taken);
    if (photoWeek === weekStart) {
      setHappenedOn(taken);
      setFromPhoto({});
    } else {
      const target = await api.myWeek(photoWeek).catch(() => null);
      if (!target || target.snippets.length >= 3) setFromPhoto({ full: taken });
      // Recent weeks follow the photo on their own; an old photo asks first.
      else if (photoWeek >= addDays(currentWeekStart(), -7 * 8)) moveTo(taken);
      else setFromPhoto({ offer: taken });
    }
  }

  function moveTo(day: ISODate) {
    setWeekStart(weekStartOf(day));
    setHappenedOn(day);
    setFromPhoto({ movedFrom: openedOn });
  }

  function undoMove() {
    setWeekStart(openedOn);
    setHappenedOn(defaultDay);
    setFromPhoto(null);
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
        { id: params.id, weekStart, happenedOn, title, reflection, visibility: visibility!, kinds: chosenKinds, taggedIds: tagged, media },
        (f) => setProgress(f),
      );
      // Backfilling a past week puts it straight into the archive — no separate "save" step.
      if (isPastWeek && weekStart !== keepableWeekStart() && week.data?.status !== 'published' && week.data?.status !== 'backfilled') {
        await api.backfillWeek(weekStart);
      }
      return saved;
    },
    onSuccess: async () => {
      if (isEdit) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      else {
        const n = (week.data?.snippets.length ?? 0) + 1;
        celebrate({
          type: 'moment',
          cover: media[0] ? asItem(media[0]) : undefined,
          subtitle: isPastWeek ? `Added to ${formatWeekRange(weekStart)}` : `${n} of 3 this week`,
        });
      }
      track('moment_saved', {
        media: media.length, backfill: isPastWeek, edit: isEdit, shared: visibility === 'friends', tagged: tagged.length,
      });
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

  if (step === 'pick') {
    return (
      <WeekPhotoPicker
        inline
        weekStart={weekStart}
        limit={MAX_MEDIA}
        onClose={() => router.back()}
        onBrowseAll={browseAllFirst}
        onDone={(picked, takenOn) => applyPicked({ media: picked, takenOn })}
      />
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <WeekPhotoPicker
        key={pickerKey}
        visible={pickerOpen}
        weekStart={weekStart}
        limit={MAX_MEDIA - media.length}
        onClose={() => setPickerOpen(false)}
        onBrowseAll={browseAll}
        onDone={(picked, takenOn) => {
          setPickerOpen(false);
          applyPicked({ media: picked, takenOn });
        }}
      />
      <View style={[styles.bar, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10 }]}>
        <TextButton title="Cancel" color={colors.ink2} onPress={cancel} style={{ width: 52 }} />
        <Text style={[type.cardTitle, { fontSize: 17 }]}>{isEdit ? 'Edit moment' : 'New moment'}</Text>
        <View style={{ width: 52 }} />
      </View>

      <ScrollView ref={scroller} contentContainerStyle={{ padding: gutter, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        {fromPhoto?.movedFrom ? (
          <View style={styles.note}>
            <Text style={[type.small, { flex: 1, color: colors.ink }]}>
              Taken {formatDay(happenedOn)}, so it goes in the week of {formatWeekRange(weekStart)}.
            </Text>
            <TextButton title="Keep it here" onPress={undoMove} />
          </View>
        ) : fromPhoto?.offer ? (
          <View style={styles.note}>
            <Text style={[type.small, { flex: 1, color: colors.ink }]}>Taken {formatLongDate(fromPhoto.offer)}.</Text>
            <TextButton title="Move it to that week" onPress={() => moveTo(fromPhoto.offer!)} />
          </View>
        ) : fromPhoto?.full ? (
          <View style={styles.note}>
            <Text style={[type.small, { flex: 1, color: colors.ink }]}>
              Taken {formatDay(fromPhoto.full)}, in a week that already has 3 moments. It’ll go in this week instead.
            </Text>
          </View>
        ) : isPastWeek ? (
          <Text style={[type.small, { marginBottom: 12 }]}>Adding to the week of {formatWeekRange(weekStart)}</Text>
        ) : null}

        <Text style={[type.label, { marginBottom: 8 }]}>Give it a name</Text>
        <TextInput
          value={title}
          onChangeText={(v) => {
            dirty.current = true;
            setTitle(v);
          }}
          placeholder="e.g. Philly day trip"
          placeholderTextColor={colors.ink3}
          style={[styles.input, { fontSize: 17, marginBottom: 18 }]}
          maxLength={80}
          returnKeyType="next"
        />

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
        <View onLayout={(e) => (fieldY.current.kind = e.nativeEvent.layout.y)}>
        <Combo
          onFocus={() => scrollToField('kind')}
          multiple
          limit={MAX_KINDS}
          // Every kind is listed; the list scrolls with the form.
          max={100}
          options={kindOptions}
          selected={chosenKinds}
          onToggle={toggleKind}
          onCreate={(text) => toggleKind(normalizeKind(text, kindOptions.map((k) => k.id)))}
          placeholder="Small joy, First time, or your own…"
          accessibilityLabel="What kind of moment"
        />
        </View>

        {friends.data?.length ? (
          <>
            <Text style={[type.label, styles.label]}>
              Who was there? <Text style={{ color: colors.ink3, fontWeight: '400' }}>Optional</Text>
            </Text>
            <View onLayout={(e) => (fieldY.current.people = e.nativeEvent.layout.y)}>
            <Combo
              onFocus={() => scrollToField('people')}
              multiple
              options={friends.data.map((f) => ({
                id: f.id, label: f.displayName, leading: <Avatar name={f.displayName} url={f.avatarUrl} size={24} />,
              }))}
              selected={tagged}
              onToggle={toggleTag}
              placeholder="Search your friends"
              accessibilityLabel="Who was there"
            />
            </View>
            {tagged.length && visibility === 'private' ? (
              <Text style={[type.small, { marginTop: 6 }]}>Just for you, so they won’t see it.</Text>
            ) : null}
          </>
        ) : null}

        <Text style={[type.label, styles.label]}>
          A line about it <Text style={{ color: colors.ink3, fontWeight: '400' }}>Optional</Text>
        </Text>
        {/* A few questions to start from; pick one, or just write. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={{ marginHorizontal: -gutter, marginBottom: 10 }}
          contentContainerStyle={{ paddingHorizontal: gutter, gap: 8 }}
        >
          {prompts.map((p) => {
            const on = p === prompt;
            return (
              <Pressable
                key={p}
                onPress={() => setPrompt(on ? null : p)}
                style={({ pressed }) => [styles.promptChip, on && styles.promptChipOn, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.promptChipText, on && { color: colors.accentInk }]}>{p}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {prompt ? <Text style={[type.prompt, { marginBottom: 8 }]}>{prompt}</Text> : null}
        <TextInput
          value={reflection}
          onChangeText={(v) => {
            dirty.current = true;
            setReflection(v);
          }}
          placeholder={prompt ? 'A line or two is plenty.' : 'Write it for yourself, or skip it.'}
          placeholderTextColor={colors.ink3}
          style={[styles.input, styles.multiline, type.reflection]}
          multiline
          maxLength={1000}
          textAlignVertical="top"
        />

        <Text style={[type.label, styles.label]}>
          Which day?{' '}
          {fromPhoto && !fromPhoto.full && !fromPhoto.offer ? (
            <Text style={{ color: colors.ink3, fontWeight: '400' }}>From your photo</Text>
          ) : null}
        </Text>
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
                  if (fromPhoto && !fromPhoto.movedFrom) setFromPhoto(null);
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
        {/* While you're typing or picking people and kinds, only Save stays; the audience comes back after. */}
        {keyboardUp ? null : (
        <>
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
        </>
        )}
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
  promptChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairlineStrong,
  },
  promptChipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  promptChipText: { fontSize: 14, color: colors.ink },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.md - 2,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 14,
  },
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
