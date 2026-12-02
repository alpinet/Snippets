import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { onCelebrate, type Celebration } from '../lib/celebrate';
import { colors, type } from '../theme';
import { MediaThumb } from './media';

const SERIF = type.screenTitle.fontFamily;
// The seven Snippets dots, flying out from the photo.
const DOTS: { color?: string; ring?: string; x: number; y: number }[] = [
  { color: colors.accent, x: -95, y: -75 },
  { color: '#E3BE4F', x: 90, y: -85 },
  { color: '#94BE62', x: -105, y: 10 },
  { color: '#7A5CC4', x: 100, y: 20 },
  { color: '#C9466C', x: -45, y: -120 },
  { color: '#24887D', x: 48, y: -115 },
  { ring: '#DDB8A8', x: 0, y: -135 },
];
const TINTS = ['#D9C6B8', '#C9B8C0', '#BFC8C4'];
const HOLD = { moment: 1500, week: 2300, unlock: 2400 };

/**
 * Small, quick celebrations over the app: a moment saved, a week kept, friends' weeks opened.
 * Never blocks touches, and with Reduce Motion on it's just the haptic.
 */
export function CelebrationHost() {
  const [current, setCurrent] = useState<(Celebration & { key: number }) | null>(null);
  const [fade] = useState(() => new Animated.Value(0));

  useEffect(
    () =>
      onCelebrate(async (c) => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        if (await AccessibilityInfo.isReduceMotionEnabled().catch(() => false)) return;
        setCurrent({ ...c, key: Date.now() });
      }),
    [],
  );

  useEffect(() => {
    if (!current) return;
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    const t = setTimeout(
      () => Animated.timing(fade, { toValue: 0, duration: 260, useNativeDriver: true }).start(() => setCurrent(null)),
      HOLD[current.type],
    );
    return () => clearTimeout(t);
  }, [current, fade]);

  if (!current) return null;
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: fade }]}>
      {current.type === 'moment' ? (
        <MomentKept key={current.key} c={current} />
      ) : current.type === 'week' ? (
        <WeekKept key={current.key} c={current} />
      ) : (
        <WeeksOpened key={current.key} c={current} />
      )}
    </Animated.View>
  );
}

const useValue = () => useState(() => new Animated.Value(0))[0];
const spring = (v: Animated.Value, delay = 0) =>
  Animated.sequence([Animated.delay(delay), Animated.spring(v, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true })]);
const timing = (v: Animated.Value, duration: number, delay = 0) =>
  Animated.timing(v, { toValue: 1, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true });

function Caption({ v, title, subtitle }: { v: Animated.Value; title: string; subtitle: string }) {
  return (
    <Animated.View
      style={{
        alignItems: 'center', marginTop: 28, opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
      }}
    >
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </Animated.View>
  );
}

/** The photo pops in like a print, and the seven dots burst out of it. */
function MomentKept({ c }: { c: Extract<Celebration, { type: 'moment' }> }) {
  const pop = useValue();
  const burst = useValue();
  const cap = useValue();
  useEffect(() => {
    Animated.parallel([spring(pop), timing(burst, 800, 180), timing(cap, 350, 380)]).start();
  }, [pop, burst, cap]);
  return (
    <View style={styles.center}>
      <View>
        {DOTS.map((d, i) => (
          <Animated.View
            key={i}
            style={[
              styles.dot,
              d.ring ? { borderWidth: 2, borderColor: d.ring } : { backgroundColor: d.color },
              {
                opacity: burst.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 1, 0] }),
                transform: [
                  { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, d.x] }) },
                  { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, d.y] }) },
                  { scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) },
                ],
              },
            ]}
          />
        ))}
        <Animated.View
          style={[
            styles.print,
            {
              opacity: pop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
              transform: [
                { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-10deg', '-3deg'] }) },
              ],
            },
          ]}
        >
          {c.cover ? (
            <MediaThumb item={c.cover} size="full" showPlay={false} rounded={2} style={styles.printPhoto} />
          ) : (
            <View style={[styles.printPhoto, { backgroundColor: TINTS[0], borderRadius: 2 }]} />
          )}
        </Animated.View>
      </View>
      <Caption v={cap} title="Moment kept" subtitle={c.subtitle} />
    </View>
  );
}

function Envelope({ flap }: { flap: Animated.Value }) {
  return (
    <View style={styles.envelope}>
      <Animated.View
        style={[
          styles.flap,
          { transformOrigin: 'top', transform: [{ perspective: 600 }, { rotateX: flap.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '0deg'] }) }] },
        ]}
      />
    </View>
  );
}

/** The envelope closes, gets a seal, and the streak ticks up. */
function WeekKept({ c }: { c: Extract<Celebration, { type: 'week' }> }) {
  const env = useValue();
  const flap = useValue();
  const seal = useValue();
  const cap = useValue();
  const streak = useValue();
  useEffect(() => {
    Animated.parallel([
      timing(env, 380),
      timing(flap, 420, 380),
      spring(seal, 820),
      timing(cap, 350, 900),
      spring(streak, 1250),
    ]).start();
  }, [env, flap, seal, cap, streak]);
  return (
    <View style={styles.center}>
      <Animated.View
        style={{ opacity: env, transform: [{ translateY: env.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }] }}
      >
        <Envelope flap={flap} />
        <Animated.View
          style={[
            styles.seal,
            {
              opacity: seal.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
              transform: [{ scale: seal.interpolate({ inputRange: [0, 1], outputRange: [2.2, 1] }) }],
            },
          ]}
        >
          <Text style={styles.sealMark}>✓</Text>
        </Animated.View>
      </Animated.View>
      <Caption v={cap} title="Your week is kept" subtitle={c.subtitle} />
      {c.streak >= 2 ? (
        <Animated.View
          style={{
            alignItems: 'center', marginTop: 18, opacity: streak.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
            transform: [{ scale: streak.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }],
          }}
        >
          <Text style={styles.streakN}>{c.streak}</Text>
          <Text style={styles.subtitle}>weeks in a row</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

/** The envelope opens and your friends' photos fan out of it. */
function WeeksOpened({ c }: { c: Extract<Celebration, { type: 'unlock' }> }) {
  const flap = useValue();
  const fan = [useValue(), useValue(), useValue()];
  const cap = useValue();
  useEffect(() => {
    flap.setValue(1);
    Animated.parallel([
      Animated.timing(flap, { toValue: 0, duration: 420, delay: 250, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      ...fan.map((v, i) => spring(v, 650 + i * 110)),
      timing(cap, 350, 1000),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const spots = [
    { x: -78, y: -80, r: '-12deg' },
    { x: 0, y: -108, r: '2deg' },
    { x: 78, y: -80, r: '12deg' },
  ];
  return (
    <View style={styles.center}>
      <View style={{ marginTop: 90 }}>
        {spots.map((s, i) => (
          <Animated.View
            key={i}
            style={[
              styles.fanTile,
              {
                opacity: fan[i].interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
                transform: [
                  { translateX: fan[i].interpolate({ inputRange: [0, 1], outputRange: [0, s.x] }) },
                  { translateY: fan[i].interpolate({ inputRange: [0, 1], outputRange: [20, s.y] }) },
                  { rotate: fan[i].interpolate({ inputRange: [0, 1], outputRange: ['0deg', s.r] }) },
                  { scale: fan[i].interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
                ],
              },
            ]}
          >
            {c.covers[i] ? (
              <MediaThumb item={c.covers[i]} showPlay={false} rounded={6} style={StyleSheet.absoluteFill} />
            ) : (
              <View style={[StyleSheet.absoluteFill, { backgroundColor: TINTS[i], borderRadius: 6 }]} />
            )}
          </Animated.View>
        ))}
        <Envelope flap={flap} />
      </View>
      <Caption v={cap} title={c.title} subtitle={c.subtitle} />
    </View>
  );
}

const ENV_W = 168;
const ENV_H = 112;

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(250, 248, 245, 0.92)', zIndex: 1000, elevation: 1000 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: SERIF, fontSize: 24, fontWeight: '600', color: colors.ink },
  subtitle: { fontSize: 14, color: colors.ink2, marginTop: 3 },
  dot: { position: 'absolute', left: 64, top: 70, width: 11, height: 11, borderRadius: 6 },
  print: {
    width: 140, padding: 8, paddingBottom: 28, backgroundColor: '#fff', borderRadius: 4,
    shadowColor: colors.shadow, shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 },
  },
  printPhoto: { width: 124, height: 124 },
  envelope: {
    width: ENV_W, height: ENV_H, borderRadius: 12, backgroundColor: '#FBF3EC', borderWidth: 1.5, borderColor: '#E2C6B6',
    overflow: 'visible',
  },
  // A downward triangle made of borders: the closed flap.
  flap: {
    position: 'absolute', top: -1.5, left: -1.5, width: 0, height: 0,
    borderLeftWidth: ENV_W / 2, borderRightWidth: ENV_W / 2, borderTopWidth: ENV_H * 0.55,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: '#EFD9CB',
  },
  seal: {
    position: 'absolute', left: ENV_W / 2 - 20, top: ENV_H * 0.55 - 26, width: 40, height: 40, borderRadius: 20,
    backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center',
  },
  sealMark: { color: colors.accentInk, fontSize: 20, fontWeight: '700' },
  streakN: { fontFamily: SERIF, fontSize: 56, lineHeight: 60, fontWeight: '600', color: colors.accent },
  fanTile: {
    position: 'absolute', left: ENV_W / 2 - 38, top: 6, width: 76, height: 96, borderRadius: 8,
    borderWidth: 3, borderColor: '#fff', overflow: 'hidden', backgroundColor: '#fff',
  },
});
