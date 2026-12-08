import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { REACTIONS, type Comment, type FriendWeek, type Snippet } from '../../lib/api';
import { cardStyle, colors, gutter, type } from '../../theme';
import { MediaThumb } from '../media';
import { Avatar } from '../ui';
import { ClosingNote, openFriend, openSnippet, type FriendsLayoutProps } from './common';

const PAD = 12;
const GAP = 3;

/**
 * Friends' weeks, one card each: what they wrote about the week, its moments as a single collage,
 * and a taste of the conversation. Reactions and comments still belong to each photo; tap one to
 * see it and join in.
 */
export function SharedWeek({ open, notPosted, canNudge }: FriendsLayoutProps) {
  return (
    <View style={{ gap: 16 }}>
      {open.map((fw) => (
        <WeekCard key={fw.friend.id} fw={fw} />
      ))}
      <ClosingNote notPosted={notPosted} canNudge={canNudge} />
    </View>
  );
}

function WeekCard({ fw }: { fw: FriendWeek }) {
  const { width } = useWindowDimensions();
  const inner = width - gutter * 2 - PAD * 2;
  const moments = fw.snippets;
  const n = moments.length;

  // A taste of the conversation: the newest couple of comments from any of the week's photos.
  const comments = moments
    .flatMap((s) => s.comments)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const shown = comments.slice(0, 2);
  const kinds = REACTIONS.filter((r) => moments.some((s) => s.reactions.some((x) => x.kind === r.kind)));
  const reactionCount = moments.reduce((sum, s) => sum + s.reactions.length, 0);
  const busiest = [...moments].sort((a, b) => b.comments.length - a.comments.length)[0];

  return (
    <View style={[cardStyle, styles.card]}>
      <Pressable
        onPress={() => openFriend(fw.friend.id)}
        style={styles.head}
        accessibilityLabel={`See ${fw.friend.displayName}’s page`}
      >
        <Avatar name={fw.friend.displayName} url={fw.friend.avatarUrl} size={32} />
        <Text style={[type.body, { flex: 1, fontWeight: '600' }]} numberOfLines={1}>
          {fw.friend.displayName}’s week
        </Text>
        <Text style={type.small}>{n} {n === 1 ? 'moment' : 'moments'}</Text>
      </Pressable>

      {fw.line ? <Text style={styles.line}>{fw.line}</Text> : null}

      <Collage moments={moments} width={inner} />

      {reactionCount || comments.length ? (
        <View style={styles.meta}>
          {kinds.map((r) => (
            <Text key={r.kind} style={{ fontSize: 14 }}>{r.emoji}</Text>
          ))}
          {reactionCount ? <Text style={type.small}>{reactionCount}</Text> : null}
          {reactionCount && comments.length ? <Text style={type.small}>·</Text> : null}
          {comments.length ? (
            <Text style={type.small}>{comments.length} {comments.length === 1 ? 'comment' : 'comments'}</Text>
          ) : null}
        </View>
      ) : null}

      {shown.map((c) => (
        <CommentLine key={c.id} c={c} moment={moments.find((s) => s.id === c.snippetId)} />
      ))}
      {comments.length > shown.length && busiest ? (
        <Pressable onPress={() => openSnippet(busiest)} hitSlop={6} style={{ marginTop: 4 }}>
          <Text style={[type.small, { color: colors.ink2 }]}>View all {comments.length} comments</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function CommentLine({ c, moment }: { c: Comment; moment?: Snippet }) {
  return (
    <Pressable onPress={() => moment && openSnippet(moment)} style={{ marginTop: 6 }} accessibilityRole="button">
      <Text style={styles.comment} numberOfLines={2}>
        <Text style={{ fontWeight: '600', color: colors.ink }}>{c.author.displayName} </Text>
        {c.body}
      </Text>
    </Pressable>
  );
}

/** The week's moments as one picture: one fills it, two side by side, three as one big and two small. */
function Collage({ moments, width }: { moments: Snippet[]; width: number }) {
  const n = Math.min(moments.length, 3);
  if (!n) return null;
  const half = (width - GAP) / 2;
  const small = Math.round((width - GAP) / 3);
  const big = width - GAP - small;
  const tall = small * 2 + GAP;

  const tile = (s: Snippet, w: number, h: number) => (
    <Pressable key={s.id} onPress={() => openSnippet(s)} accessibilityLabel={s.title || 'A moment'}>
      {s.media[0] ? (
        <MediaThumb item={s.media[0]} size="full" rounded={0} style={{ width: w, height: h }} />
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
        tile(moments[0], width, Math.round(width * 0.75))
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
  card: { padding: PAD },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  line: { ...type.quote, fontSize: 17, lineHeight: 23, marginBottom: 12, paddingHorizontal: 2 },
  collage: { borderRadius: 12, overflow: 'hidden' },
  textTile: { backgroundColor: colors.accentSoft, padding: 12, justifyContent: 'flex-end' },
  textTileText: { fontSize: 15, fontWeight: '600', color: colors.ink },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10 },
  comment: { fontSize: 14, lineHeight: 19, color: colors.ink2 },
});
