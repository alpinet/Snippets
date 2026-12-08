import { Heart } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Comment, Snippet } from '../lib/api';
import { colors, gutter, iconStroke, type } from '../theme';
import { openSnippet } from './friends/common';
import { MediaThumb } from './media';

const GAP = 3;

/**
 * One week, the same everywhere (Lookback, Friends, a friend's page): a header row, the line about
 * the week in serif, its moments as one collage, then a quiet line of reactions and a taste of the
 * comments. Only the header changes between places. No card, no shadow: weeks are separated by
 * a hairline, and the photos carry the colour.
 */
export function WeekBlock({ head, right, onHeadPress, headLabel, line, moments, children, last }: {
  head: ReactNode;
  right?: ReactNode;
  onHeadPress?: () => void;
  headLabel?: string;
  line?: string | null;
  moments: Snippet[];
  children?: ReactNode;
  /** The last block in a list has no divider under it. */
  last?: boolean;
}) {
  const { width } = useWindowDimensions();
  const comments = moments.flatMap((s) => s.comments).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const shown = comments.slice(0, 2);
  const reactions = moments.reduce((n, s) => n + s.reactions.length, 0);
  const busiest = [...moments].sort((a, b) => b.comments.length - a.comments.length)[0];

  return (
    <View style={[styles.block, !last && styles.divider]}>
      <Pressable
        onPress={onHeadPress}
        disabled={!onHeadPress}
        style={({ pressed }) => [styles.head, pressed && { opacity: 0.6 }]}
        accessibilityRole={onHeadPress ? 'button' : undefined}
        accessibilityLabel={headLabel}
      >
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>{head}</View>
        {right}
      </Pressable>

      {line ? <Text style={styles.line}>{line}</Text> : null}

      <Collage moments={moments} width={width - gutter * 2} />

      {reactions || comments.length ? (
        <View style={styles.meta}>
          {reactions ? (
            <>
              <Heart size={14} color={colors.ink2} strokeWidth={iconStroke} />
              <Text style={styles.metaText}>{reactions}</Text>
            </>
          ) : null}
          {reactions && comments.length ? <Text style={styles.metaText}>·</Text> : null}
          {comments.length ? (
            <Text style={styles.metaText}>{comments.length} {comments.length === 1 ? 'comment' : 'comments'}</Text>
          ) : null}
        </View>
      ) : null}
      {shown.map((c) => (
        <CommentLine key={c.id} c={c} moment={moments.find((s) => s.id === c.snippetId)} />
      ))}
      {comments.length > shown.length && busiest ? (
        <Pressable onPress={() => openSnippet(busiest)} hitSlop={6} style={{ marginTop: 4 }}>
          <Text style={styles.metaText}>View all {comments.length} comments</Text>
        </Pressable>
      ) : null}

      {children}
    </View>
  );
}

function CommentLine({ c, moment }: { c: Comment; moment?: Snippet }) {
  return (
    <Pressable onPress={() => moment && openSnippet(moment)} style={{ marginTop: 5 }} accessibilityRole="button">
      <Text style={styles.comment} numberOfLines={2}>
        <Text style={{ fontWeight: '600', color: colors.ink }}>{c.author.displayName} </Text>
        {c.body}
      </Text>
    </Pressable>
  );
}

/** The week's moments as one picture: one fills it, two side by side, three as one big and two small. */
export function Collage({ moments, width }: { moments: Snippet[]; width: number }) {
  const n = Math.min(moments.length, 3);
  if (!n) return null;
  const half = (width - GAP) / 2;
  const small = Math.round((width - GAP) / 3);
  const big = width - GAP - small;
  const tall = small * 2 + GAP;

  const tile = (s: Snippet, w: number, h: number) => (
    <Pressable key={s.id} onPress={() => openSnippet(s)} accessibilityLabel={s.title || 'A moment'}>
      {s.media[0] ? (
        <MediaThumb item={s.media[0]} size="full" rounded={0} showPlay={false} style={{ width: w, height: h }} />
      ) : (
        <View style={[styles.textTile, { width: w, height: h }]}>
          <Text style={styles.textTileText} numberOfLines={4}>{s.title || 'A moment'}</Text>
        </View>
      )}
    </Pressable>
  );

  return (
    <View style={styles.collage}>
      {n === 1 ? (
        // A lone moment without a photo is a short title tile, not a big empty picture.
        tile(moments[0], width, Math.round(width * (moments[0].media[0] ? 0.75 : 0.32)))
      ) : n === 2 ? (
        <View style={{ flexDirection: 'row', gap: GAP }}>{moments.slice(0, 2).map((s) => tile(s, half, Math.round(half * 1.25)))}</View>
      ) : (
        <View style={{ flexDirection: 'row', gap: GAP }}>
          {tile(moments[0], big, tall)}
          <View style={{ gap: GAP }}>{moments.slice(1, 3).map((s) => tile(s, small, small))}</View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { paddingVertical: 18 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairlineStrong },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  line: { ...type.quote, fontSize: 17, lineHeight: 23, marginBottom: 12 },
  collage: { borderRadius: 12, overflow: 'hidden' },
  textTile: { backgroundColor: colors.fill, padding: 12, justifyContent: 'flex-end' },
  textTileText: { fontSize: 15, fontWeight: '600', color: colors.ink },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 },
  metaText: { fontSize: 13, color: colors.ink2 },
  comment: { fontSize: 14, lineHeight: 19, color: colors.ink2 },
});
