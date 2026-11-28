import { Image } from 'expo-image';
import { presentPermissionsPicker, usePermissions } from 'expo-media-library';
import { Images, Play } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LocalMedia } from '../lib/api/types';
import { photosBetween, toLocalMedia, type LibraryPhoto } from '../lib/weekPhotos';
import { addDays, formatDayLong, formatWeekRange, today, weekDays, type ISODate } from '../lib/week';
import { colors, gutter, iconStroke, radius, type } from '../theme';
import { PrimaryButton, TextButton } from './ui';

const COLS = 4;
const GAP = 3;

/**
 * Your camera roll, one week at a time, laid out by day: the week you're adding to first,
 * with earlier weeks a tap away. "All photos" falls back to the system picker.
 * Mount it fresh for each opening (give it a new `key`) so selection starts empty.
 */
export function WeekPhotoPicker({ visible = true, inline = false, weekStart, limit, onDone, onClose, onBrowseAll }: {
  visible?: boolean;
  /** Render in place (the first step of a new moment) instead of as a sheet. */
  inline?: boolean;
  weekStart: ISODate;
  limit: number;
  onDone: (media: LocalMedia[], takenOn: ISODate) => void;
  onClose: () => void;
  onBrowseAll: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const tile = Math.floor((width - gutter * 2 - GAP * (COLS - 1)) / COLS);
  const [permission, requestPermission] = usePermissions();
  // How many weeks back from `weekStart` to show (1 = just this week).
  const [weeks, setWeeks] = useState(1);
  const [loaded, setLoaded] = useState<{ range: string; photos: LibraryPhoto[] } | null>(null);
  const [picked, setPicked] = useState<LibraryPhoto[]>([]);
  const [busy, setBusy] = useState(false);
  const t = today();
  const from = addDays(weekStart, -7 * (weeks - 1));
  const granted = permission?.granted ?? false;

  // Loaded photos are tagged with the range they cover, so a wider range shows a spinner until it arrives.
  const range = `${from}/${weekStart}`;
  useEffect(() => {
    if (!visible || !granted) return;
    let live = true;
    photosBetween(from, addDays(weekStart, 7))
      .then((p) => live && setLoaded({ range, photos: p }))
      .catch(() => live && setLoaded({ range, photos: [] }));
    return () => {
      live = false;
    };
  }, [visible, granted, from, weekStart, range]);
  const photos = loaded?.range === range ? loaded.photos : null;

  // Day sections, newest first, never in the future. Days without photos still show, so the week reads as a week.
  const sections = useMemo(() => {
    const days: ISODate[] = [];
    for (let w = 0; w < weeks; w++) days.push(...weekDays(addDays(weekStart, -7 * w)));
    return days
      .filter((d) => d <= t)
      .sort((a, b) => b.localeCompare(a))
      .map((day) => ({ day, items: (photos ?? []).filter((p) => p.day === day) }));
  }, [photos, weeks, weekStart, t]);

  const toggle = (p: LibraryPhoto) =>
    setPicked((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : prev.length >= limit ? prev : [...prev, p],
    );

  const done = async () => {
    if (!picked.length) return;
    setBusy(true);
    try {
      onDone(await toLocalMedia(picked), picked[0].day);
    } finally {
      setBusy(false);
    }
  };

  const dayLabel = (d: ISODate) => (d === t ? 'Today' : d === addDays(t, -1) ? 'Yesterday' : formatDayLong(d).split(',')[0]);

  const body = (
      <View style={[styles.sheet, { paddingBottom: inline ? 0 : insets.bottom }]}>
        <View style={styles.bar}>
          <TextButton title="Cancel" color={colors.ink2} onPress={onClose} style={{ width: 88 }} />
          <View style={{ alignItems: 'center' }}>
            <Text style={[type.cardTitle, { fontSize: 17 }]}>Your photos</Text>
            <Text style={type.small}>{weeks === 1 ? formatWeekRange(weekStart) : `${formatWeekRange(from).split(' – ')[0]} – ${formatWeekRange(weekStart).split(' – ')[1]}`}</Text>
          </View>
          <TextButton title="All photos" onPress={onBrowseAll} style={{ width: 88, alignItems: 'flex-end' }} />
        </View>

        {!permission ? (
          <ActivityIndicator style={{ marginTop: 40 }} color={colors.ink3} />
        ) : !granted ? (
          <View style={styles.ask}>
            <Images size={36} color={colors.accent} strokeWidth={iconStroke} />
            <Text style={[type.heading, { textAlign: 'center' }]}>See this week’s photos</Text>
            <Text style={[type.secondary, { textAlign: 'center' }]}>
              Snippets can show what you took each day this week, so picking a moment is quick. Photos stay on your phone
              until you choose one. You can also allow only some photos.
            </Text>
            {permission.canAskAgain ? (
              <PrimaryButton title="Show my photos" onPress={() => requestPermission()} style={{ alignSelf: 'stretch' }} />
            ) : (
              <PrimaryButton title="Open Settings" onPress={() => Linking.openSettings()} style={{ alignSelf: 'stretch' }} />
            )}
            <TextButton title="Choose from all photos instead" onPress={onBrowseAll} />
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 120 }}>
            {permission.accessPrivileges === 'limited' ? (
              <View style={styles.limited}>
                <Text style={[type.small, { flex: 1, color: colors.ink }]}>Showing only the photos you’ve allowed.</Text>
                <TextButton title="Allow more" onPress={() => presentPermissionsPicker().catch(() => {})} />
              </View>
            ) : null}
            {photos === null ? (
              <ActivityIndicator style={{ marginTop: 40 }} color={colors.ink3} />
            ) : (
              sections.map(({ day, items }) => (
                <View key={day} style={styles.section}>
                  <View style={styles.dayHead}>
                    <Text style={type.label}>{dayLabel(day)}</Text>
                    <Text style={type.small}>{formatDayLong(day).split(', ')[1]}</Text>
                  </View>
                  {items.length ? (
                    <View style={styles.grid}>
                      {items.map((p) => {
                        const n = picked.indexOf(p);
                        return (
                          <Pressable
                            key={p.asset.id}
                            onPress={() => toggle(p)}
                            style={({ pressed }) => [{ width: tile, height: tile }, pressed && { opacity: 0.8 }]}
                            accessibilityLabel={`${p.kind === 'video' ? 'Video' : 'Photo'} from ${dayLabel(day)}${n >= 0 ? ', selected' : ''}`}
                          >
                            <Image source={{ uri: p.previewUri }} style={styles.thumb} contentFit="cover" recyclingKey={p.asset.id} />
                            {p.kind === 'video' ? (
                              <View style={styles.video}>
                                <Play size={10} color="#fff" fill="#fff" />
                                <Text style={styles.videoText}>{Math.round((p.durationMs ?? 0) / 1000)}s</Text>
                              </View>
                            ) : null}
                            {n >= 0 ? <View style={styles.pickedRing} /> : null}
                            <View style={[styles.check, n >= 0 && styles.checkOn]}>
                              {n >= 0 ? <Text style={styles.checkText}>{n + 1}</Text> : null}
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : (
                    <Text style={[type.small, { color: colors.ink3 }]}>No photos</Text>
                  )}
                </View>
              ))
            )}
            {photos !== null ? (
              <View style={{ alignItems: 'center', marginTop: 8 }}>
                <TextButton title="Show the week before" onPress={() => setWeeks((w) => w + 1)} />
              </View>
            ) : null}
          </ScrollView>
        )}

        {granted ? (
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Text style={[type.small, { flex: 1 }]}>
              {picked.length ? `${picked.length} of ${limit} chosen` : `Choose up to ${limit}`}
            </Text>
            <PrimaryButton
              title={picked.length > 1 ? `Add ${picked.length}` : 'Add'}
              disabled={!picked.length}
              loading={busy}
              onPress={done}
              style={{ minWidth: 120 }}
            />
          </View>
        ) : null}
      </View>
  );
  if (inline) return body;
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {body}
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.bg },
  bar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: gutter, paddingTop: 14, paddingBottom: 12,
  },
  ask: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: gutter * 1.5, paddingBottom: 80 },
  limited: {
    flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, marginBottom: 8,
    borderRadius: radius.md, backgroundColor: colors.accentSoft,
  },
  section: { marginTop: 14 },
  dayHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  thumb: { width: '100%', height: '100%', borderRadius: 4, backgroundColor: colors.fill },
  video: {
    position: 'absolute', left: 5, bottom: 5, flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 5, paddingVertical: 2, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.45)',
  },
  videoText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  pickedRing: { ...StyleSheet.absoluteFill, borderRadius: 4, borderWidth: 3, borderColor: colors.accent },
  check: {
    position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11,
    borderWidth: 1.5, borderColor: '#fff', backgroundColor: 'rgba(0,0,0,0.15)', alignItems: 'center', justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  footer: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline, backgroundColor: colors.bg,
  },
});
