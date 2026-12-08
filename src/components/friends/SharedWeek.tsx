import { Text, View } from 'react-native';
import { type } from '../../theme';
import { Avatar } from '../ui';
import { WeekBlock } from '../WeekBlock';
import { ClosingNote, openFriend, type FriendsLayoutProps } from './common';

/**
 * Friends' weeks, one block each, the same block as your own weeks in Lookback: their name, what
 * they wrote about the week, the week's moments as one collage, and a taste of the comments.
 * Reactions and comments stay on each photo; tap one to see it and join in.
 */
export function SharedWeek({ open, notPosted, canNudge }: FriendsLayoutProps) {
  return (
    <View>
      {open.map((fw, i) => {
        const n = fw.snippets.length;
        return (
          <WeekBlock
            key={fw.friend.id}
            head={
              <>
                <Avatar name={fw.friend.displayName} url={fw.friend.avatarUrl} size={28} />
                <Text style={[type.body, { fontSize: 16, fontWeight: '600', flexShrink: 1 }]} numberOfLines={1}>
                  {fw.friend.displayName}
                </Text>
              </>
            }
            right={<Text style={type.small}>{n} {n === 1 ? 'moment' : 'moments'}</Text>}
            onHeadPress={() => openFriend(fw.friend.id)}
            headLabel={`See ${fw.friend.displayName}’s page`}
            line={fw.line}
            moments={fw.snippets}
            last={i === open.length - 1}
          />
        );
      })}
      <ClosingNote notPosted={notPosted} canNudge={canNudge} />
    </View>
  );
}
