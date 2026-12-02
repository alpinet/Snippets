import * as Sharing from 'expo-sharing';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
  Alert, Image, PixelRatio, ScrollView, StyleSheet, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { BackBar } from '../components/BackBar';
import { MediaThumb } from '../components/media';
import { Loading, PrimaryButton } from '../components/ui';
import { track } from '../lib/analytics';
import { kindEmoji, kindLabel, type Snippet } from '../lib/api';
import { useArchive } from '../lib/queries';
import { parseISODate } from '../lib/week';
import { colors, gutter, type } from '../theme';

const CREAM = '#FBF3EC';
const TERRA = colors.accent;
const INK = colors.ink;
const SERIF = type.screenTitle.fontFamily;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Shareable story cards (9:16, exported at 1080×1920) for any date range: a week, a month, a year.
 * Three looks to swipe between, all in Snippets' own style. Params: from, to (inclusive), title.
 * Only titles, cover photos and counts go on a card — never reflections, comments or names.
 */
export default function Recap() {
  const { from, to, title } = useLocalSearchParams<{ from: string; to: string; title: string }>();
  const archive = useArchive();
  const { width, height } = useWindowDimensions();
  const ref0 = useRef<View>(null);
  const ref1 = useRef<View>(null);
  const ref2 = useRef<View>(null);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);

  const moments = useMemo(
    () =>
      (archive.data ?? [])
        .flatMap((w) => w.snippets)
        .filter((s) => s.happenedOn >= from && s.happenedOn <= to)
        .sort((a, b) => a.happenedOn.localeCompare(b.happenedOn)),
    [archive.data, from, to],
  );

  // "My November 2026" → eyebrow "My month", headline "November 2026"; "My week · Nov 16 – 22" → "My week", "Nov 16 – 22".
  const isWeek = /week/i.test(title);
  const eyebrow = isWeek ? 'My week' : from.slice(0, 7) === to.slice(0, 7) ? 'My month' : 'My year';
  const headline = title.replace(/^My\s+(week\s*·\s*)?/i, '');

  const W = Math.min(width - gutter * 2 - 24, Math.floor(((height - 300) * 9) / 16));
  const H = Math.round((W * 16) / 9);
  const GAP = 14;

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setPage(Math.round(e.nativeEvent.contentOffset.x / (W + GAP)));

  const share = async () => {
    setBusy(true);
    try {
      const uri = await captureRef([ref0, ref1, ref2][page], { format: 'png', quality: 1, width: 1080 / PixelRatio.get(), height: 1920 / PixelRatio.get(), result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share your snippets' });
      track('recap_shared', { moments: moments.length, card: page });
    } catch (e) {
      Alert.alert('Couldn’t make the image', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const props = { moments, eyebrow, headline, W, H };
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <BackBar modal title="Share" />
      {archive.isLoading ? (
        <Loading />
      ) : (
        <View style={{ flex: 1, paddingTop: 12 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={W + GAP}
            decelerationRate="fast"
            onMomentumScrollEnd={onScroll}
            contentContainerStyle={{ paddingHorizontal: (width - W) / 2, gap: GAP }}
            style={{ flexGrow: 0 }}
          >
            <View ref={ref0} collapsable={false}><CollageCard {...props} /></View>
            <View ref={ref1} collapsable={false}><NumbersCard {...props} /></View>
            <View ref={ref2} collapsable={false}><HighlightsCard {...props} /></View>
          </ScrollView>
          <View style={styles.pager}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={[styles.pagerDot, i === page && styles.pagerDotOn]} />
            ))}
          </View>
          <View style={{ paddingHorizontal: gutter }}>
            <PrimaryButton title="Share image" onPress={share} loading={busy} disabled={moments.length === 0} style={{ marginTop: 14 }} />
            <Text style={[type.small, { textAlign: 'center', marginTop: 10, color: colors.ink2 }]}>
              Only titles, photos and counts. Never your reflections or who was there.
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

type CardProps = { moments: Snippet[]; eyebrow: string; headline: string; W: number; H: number };

/** Seven dots, the Snippets mark: open, filled, open… */
function Dots({ u, filled, open }: { u: number; filled: string; open: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 7 * u, alignItems: 'center' }}>
      {Array.from({ length: 7 }, (_, i) => (
        <View
          key={i}
          style={{
            width: 9 * u, height: 9 * u, borderRadius: 5 * u,
            ...(i % 2 ? { backgroundColor: filled } : { borderWidth: 2 * u, borderColor: open }),
          }}
        />
      ))}
    </View>
  );
}

function Brand({ u, light }: { u: number; light?: boolean }) {
  return (
    <Image
      source={light ? require('../../assets/wordmark-light.png') : require('../../assets/wordmark-terracotta.png')}
      style={{ width: 96 * u, height: (96 * u * 472) / 1222 }}
      resizeMode="contain"
    />
  );
}

const photosOf = (moments: Snippet[]) => moments.filter((m) => m.media[0]);
const shortDate = (d: string) => `${MONTHS[parseISODate(d).getMonth()]} ${parseISODate(d).getDate()}`;

/** Cream, with the period's photos as a loose stack of prints. */
function CollageCard({ moments, eyebrow, headline, W, H }: CardProps) {
  const u = W / 360;
  const pics = photosOf(moments).slice(0, 4);
  const tile = (W - 48 * u - 14 * u) / 2;
  const tilts = [-3, 2.5, 2, -2.5];
  return (
    <View style={[styles.card, { width: W, height: H, backgroundColor: CREAM, padding: 24 * u }]}>
      <Brand u={u} />
      <Text style={[styles.eyebrow, { color: TERRA, fontSize: 12 * u, marginTop: 26 * u, letterSpacing: 2 * u }]}>
        {eyebrow.toUpperCase()}
      </Text>
      <Text style={[styles.headline, { color: INK, fontSize: 38 * u, lineHeight: 42 * u }]} numberOfLines={2}>
        {headline}
      </Text>
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 14 * u, alignContent: 'center', justifyContent: 'center' }}>
        {pics.map((m, i) => (
          <View
            key={m.id}
            style={{
              padding: 5 * u, paddingBottom: 18 * u, backgroundColor: '#fff', borderRadius: 4 * u,
              transform: [{ rotate: `${tilts[i]}deg` }], ...styles.shadow,
            }}
          >
            <MediaThumb item={m.media[0]} size="full" showPlay={false} rounded={2 * u}
              style={{ width: pics.length === 1 ? W * 0.62 : tile - 10 * u, height: (pics.length === 1 ? W * 0.62 : tile - 10 * u) * 1.12 }} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: SERIF, fontSize: 17 * u, color: INK }}>
          {moments.length} {moments.length === 1 ? 'moment' : 'moments'} kept
        </Text>
        <Dots u={u} filled={TERRA} open="#DDB8A8" />
      </View>
    </View>
  );
}

/** Terracotta, the period in a few big numbers. */
function NumbersCard({ moments, eyebrow, headline, W, H }: CardProps) {
  const u = W / 360;
  const people = new Set(moments.flatMap((m) => m.tagged.map((t) => t.id))).size;
  const days = new Set(moments.map((m) => m.happenedOn)).size;
  const kinds = new Map<string, number>();
  for (const m of moments) for (const k of m.kinds) kinds.set(k, (kinds.get(k) ?? 0) + 1);
  // Only say "mostly" when one kind clearly leads.
  const ranked = [...kinds].sort((a, b) => b[1] - a[1]);
  const top = ranked[0] && ranked[0][1] > 1 && ranked[0][1] > (ranked[1]?.[1] ?? 0) ? ranked[0][0] : undefined;
  const firsts = kinds.get('first_time') ?? 0;
  const stats = [
    { n: moments.length, label: moments.length === 1 ? 'moment kept' : 'moments kept' },
    { n: days, label: days === 1 ? 'day worth remembering' : 'days worth remembering' },
    people ? { n: people, label: people === 1 ? 'person by my side' : 'people by my side' } : null,
    firsts ? { n: firsts, label: firsts === 1 ? 'first time' : 'first times' } : null,
  ].filter(Boolean).slice(0, 3) as { n: number; label: string }[];
  return (
    <View style={[styles.card, { width: W, height: H, backgroundColor: TERRA, padding: 24 * u }]}>
      <Brand u={u} light />
      <Text style={[styles.eyebrow, { color: '#F3D9CC', fontSize: 12 * u, marginTop: 26 * u, letterSpacing: 2 * u }]}>
        {eyebrow.toUpperCase()} IN NUMBERS
      </Text>
      <Text style={[styles.headline, { color: CREAM, fontSize: 34 * u, lineHeight: 38 * u }]} numberOfLines={2}>
        {headline}
      </Text>
      <View style={{ flex: 1, justifyContent: 'center', gap: 18 * u }}>
        {stats.map((s) => (
          <View key={s.label}>
            <Text style={{ fontFamily: SERIF, fontSize: 64 * u, lineHeight: 68 * u, fontWeight: '600', color: CREAM }}>{s.n}</Text>
            <Text style={{ fontSize: 16 * u, color: '#F3D9CC', marginTop: -2 * u }}>{s.label}</Text>
          </View>
        ))}
      </View>
      {top ? (
        <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(251,243,236,0.35)', paddingTop: 14 * u, marginBottom: 16 * u }}>
          <Text style={{ fontSize: 12 * u, color: '#F3D9CC', letterSpacing: 1.5 * u }}>MOSTLY</Text>
          <Text style={{ fontFamily: SERIF, fontSize: 24 * u, color: CREAM, marginTop: 2 * u }}>
            {kindEmoji(top)} {kindLabel(top)}
          </Text>
        </View>
      ) : null}
      <Dots u={u} filled={CREAM} open="rgba(251,243,236,0.55)" />
    </View>
  );
}

/** Charcoal, one big photo and the list of what you kept. */
function HighlightsCard({ moments, eyebrow, headline, W, H }: CardProps) {
  const u = W / 360;
  const hero = photosOf(moments).sort((a, b) => b.tagged.length - a.tagged.length)[0];
  const list = moments.slice(-6).reverse();
  return (
    <View style={[styles.card, { width: W, height: H, backgroundColor: INK, padding: 24 * u }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Brand u={u} light />
        <Text style={[styles.eyebrow, { color: '#C9BCB3', fontSize: 11 * u, letterSpacing: 2 * u }]}>{eyebrow.toUpperCase()}</Text>
      </View>
      {hero ? (
        <MediaThumb item={hero.media[0]} size="full" showPlay={false} rounded={14 * u}
          style={{ width: W - 48 * u, height: (W - 48 * u) * 0.82, marginTop: 22 * u }} />
      ) : null}
      <Text style={[styles.headline, { color: CREAM, fontSize: 30 * u, lineHeight: 34 * u, marginTop: 20 * u }]} numberOfLines={1}>
        {headline}
      </Text>
      <View style={{ flex: 1, marginTop: 10 * u, gap: 8 * u }}>
        {list.map((m) => (
          <View key={m.id} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 * u }}>
            <Text style={{ width: 50 * u, fontSize: 12 * u, color: '#E0A58C', fontWeight: '600' }}>{shortDate(m.happenedOn)}</Text>
            <Text style={{ flex: 1, fontSize: 16 * u, color: CREAM }} numberOfLines={1}>{m.title || 'A moment'}</Text>
          </View>
        ))}
        {moments.length > list.length ? (
          <Text style={{ fontSize: 13 * u, color: '#C9BCB3' }}>+ {moments.length - list.length} more</Text>
        ) : null}
      </View>
      <Dots u={u} filled={TERRA} open="#7A6A60" />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, overflow: 'hidden' },
  eyebrow: { fontWeight: '700' },
  headline: { fontFamily: SERIF, fontWeight: '600', letterSpacing: -0.5, marginTop: 4 },
  shadow: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } },
  pager: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 14 },
  pagerDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.hairlineStrong },
  pagerDotOn: { backgroundColor: colors.accent, width: 18 },
});
