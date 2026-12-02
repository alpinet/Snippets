import { Search, X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFriends } from '../../lib/queries';
import { colors, iconStroke, type } from '../../theme';
import { Avatar } from '../ui';
import { openFriend } from './common';

/**
 * Opened from the search icon in the header: a field for jumping straight to a friend's page.
 * While it's open, the matches replace the week below (`children`); Cancel brings the week back.
 */
export function FriendSearch({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const friends = useFriends();
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);
  const close = () => {
    setQ('');
    onClose();
  };
  const needle = q.trim().toLowerCase();
  const matches = (friends.data ?? []).filter(
    (f) => !needle || f.displayName.toLowerCase().includes(needle) || f.username?.toLowerCase().includes(needle),
  );

  if (!open) return <>{children}</>;
  return (
    <>
      <View style={styles.bar}>
      <View style={[styles.field, focused && styles.fieldOn]}>
        <Search size={17} color={colors.ink3} strokeWidth={iconStroke} />
        <TextInput
          value={q}
          onChangeText={setQ}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Search friends"
          placeholderTextColor={colors.ink3}
          style={styles.input}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          autoFocus
          accessibilityLabel="Search friends"
        />
        {q ? (
          <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityLabel="Clear search">
            <X size={16} color={colors.ink3} strokeWidth={iconStroke} />
          </Pressable>
        ) : null}
      </View>
      <Pressable onPress={close} hitSlop={8} accessibilityRole="button">
        <Text style={styles.cancel}>Cancel</Text>
      </Pressable>
      </View>
      {open ? (
        <View style={styles.results}>
          {matches.length ? (
            matches.map((f, i) => (
              <Pressable
                key={f.id}
                onPress={() => openFriend(f.id)}
                style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && { opacity: 0.6 }]}
                accessibilityLabel={`See ${f.displayName}’s page`}
              >
                <Avatar name={f.displayName} url={f.avatarUrl} size={36} />
                <View style={{ flex: 1 }}>
                  <Text style={[type.body, { fontSize: 16 }]}>{f.displayName}</Text>
                  {f.username ? <Text style={type.small}>@{f.username}</Text> : null}
                </View>
              </Pressable>
            ))
          ) : (
            <Text style={[type.secondary, { padding: 14 }]}>No friends match “{q.trim()}”.</Text>
          )}
        </View>
      ) : (
        children
      )}
    </>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  cancel: { fontSize: 16, color: colors.accent },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.fill,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  fieldOn: { borderColor: colors.hairlineStrong, backgroundColor: colors.card },
  input: { flex: 1, fontSize: 16, color: colors.ink, paddingVertical: 0 },
  results: { backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 14, marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
});
