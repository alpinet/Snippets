import Constants from 'expo-constants';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { BackBar } from '../../components/BackBar';
import { PrimaryButton, Screen } from '../../components/ui';
import { SUPPORT_EMAIL } from '../../lib/legal';
import { colors, radius, type } from '../../theme';

const COPY = {
  support: {
    title: 'Contact support',
    intro: 'Something not working, or a question about your account? Tell us what happened and we’ll get back to you by email.',
    placeholder: 'What happened, and what were you trying to do?',
    subject: 'Snippets support',
  },
  feature: {
    title: 'Request a feature',
    intro: 'What would make Snippets better for you? Big or small, we read every one.',
    placeholder: 'I wish Snippets could…',
    subject: 'Snippets feature request',
  },
} as const;

/** Write to support, or suggest a feature. Sends through your own mail app, with the app version attached. */
export default function Feedback() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const c = COPY[kind === 'feature' ? 'feature' : 'support'];
  const [text, setText] = useState('');

  const send = async () => {
    const version = Constants.expoConfig?.version ?? '';
    const body = `${text.trim()}\n\n—\nSnippets ${version} · ${Platform.OS} ${Platform.Version}`;
    const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(c.subject)}&body=${encodeURIComponent(body)}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('No mail app found', `You can write to us at ${SUPPORT_EMAIL}.`);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <BackBar />
      <Screen contentStyle={{ paddingTop: 8 }}>
        <Text style={[type.title, { marginBottom: 8 }]}>{c.title}</Text>
        <Text style={type.secondary}>{c.intro}</Text>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={c.placeholder}
          placeholderTextColor={colors.ink3}
          multiline
          autoFocus
          style={styles.input}
          textAlignVertical="top"
        />
        <PrimaryButton title="Send" onPress={send} disabled={!text.trim()} style={{ marginTop: 16 }} />
        <View style={{ marginTop: 14 }}>
          <Text style={[type.small, { textAlign: 'center' }]}>Opens your mail app. Or write to {SUPPORT_EMAIL}.</Text>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 160,
    marginTop: 18,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairlineStrong,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
  },
});
