import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { WeekReflection } from '../lib/api';
import { colors, gutter, radius, type } from '../theme';
import { PrimaryButton, TextButton } from './ui';
import { WeekReflectionFields } from './WeekRating';

/** Sunday's close: a summary, how the week was and what made it that way (both private, optional), then keep. */
export function KeepWeekSheet({
  visible, count, sharedCount, loading, onKeep, onClose, title = 'How was your week?', action = 'Save and share',
}: {
  visible: boolean; count: number; sharedCount: number; loading: boolean; title?: string; action?: string;
  onKeep: (reflection: WeekReflection) => void; onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [reflection, setReflection] = useState<WeekReflection>({ line: '', rating: null });

  const summary = [
    `${count === 1 ? 'Your moment goes' : `Your ${count} moments go`} into your Lookback.`,
    sharedCount === 0
      ? 'All of it is just for you.'
      : `${sharedCount === count ? (count === 1 ? 'It’s' : 'All are') : `${sharedCount} of ${count} are`} shared with friends.`,
    'Then you can see what your friends shared.',
  ].join(' ');

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Not yet" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.grabber} />
          <Text style={type.prompt}>{title}</Text>
          <Text style={[type.secondary, { marginTop: 6 }]}>{summary}</Text>

          <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 22 }}>
            <WeekReflectionFields value={reflection} onChange={setReflection} />
            <Text style={[type.small, { marginTop: 6, color: colors.ink2 }]}>Your rating is just for you. Friends who keep this week see what you write, next to the moments you share.</Text>
          </ScrollView>

          <PrimaryButton title={action} onPress={() => onKeep(reflection)} loading={loading} style={{ marginTop: 22 }} />
          <View style={{ alignItems: 'center', marginTop: 14 }}>
            <TextButton title="Not yet" color={colors.ink2} onPress={onClose} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(46, 41, 38, 0.28)' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.lg + 4,
    borderTopRightRadius: radius.lg + 4,
    paddingHorizontal: gutter,
    paddingTop: 10,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.hairlineStrong,
    marginBottom: 16,
  },
});
