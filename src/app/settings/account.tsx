import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { BackBar } from '../../components/BackBar';
import { Card, Hairline, Loading, PrimaryButton, Screen, SectionLabel } from '../../components/ui';
import { api } from '../../lib/api';
import { queryClient } from '../../lib/queries';
import { colors, radius, type } from '../../theme';

const PROVIDER = { email: 'Email and password', apple: 'Sign in with Apple', google: 'Sign in with Google' } as const;

/** How you sign in, and (for email accounts) changing your email or password. */
export default function AccountSettings() {
  const account = useQuery({ queryKey: ['account'], queryFn: () => api.account() });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  const changeEmail = useMutation({
    mutationFn: () => api.updateEmail(email),
    onSuccess: ({ needsConfirmation }) => {
      setEmail('');
      queryClient.invalidateQueries({ queryKey: ['account'] });
      Alert.alert(
        needsConfirmation ? 'Check your inbox' : 'Email updated',
        needsConfirmation ? 'We sent a link to your new address. Your email changes once you open it.' : undefined,
      );
    },
    onError: (e) => Alert.alert('Couldn’t change your email', e instanceof Error ? e.message : String(e)),
  });
  const changePassword = useMutation({
    mutationFn: () => api.updatePassword(password),
    onSuccess: () => {
      setPassword('');
      setConfirm('');
      Alert.alert('Password updated');
    },
    onError: (e) => Alert.alert('Couldn’t change your password', e instanceof Error ? e.message : String(e)),
  });

  const a = account.data;
  const mismatch = !!confirm && confirm !== password;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <BackBar />
      <Screen contentStyle={{ paddingTop: 8 }}>
        <Text style={[type.title, { marginBottom: 18 }]}>Account</Text>
        {!a ? (
          <Loading />
        ) : (
          <>
            <Card style={styles.group}>
              <View style={styles.row}>
                <Text style={styles.label}>Signed in with</Text>
                <Text style={type.secondary}>{PROVIDER[a.provider]}</Text>
              </View>
              <Hairline />
              <View style={styles.row}>
                <Text style={styles.label}>Email</Text>
                <Text style={[type.secondary, { flexShrink: 1 }]} numberOfLines={1}>{a.email ?? 'Hidden'}</Text>
              </View>
            </Card>

            {a.provider === 'email' ? (
              <>
                <SectionLabel style={styles.section}>Change email</SectionLabel>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="New email address"
                  placeholderTextColor={colors.ink3}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="emailAddress"
                  style={styles.input}
                />
                <PrimaryButton
                  title="Change email"
                  onPress={() => changeEmail.mutate()}
                  loading={changeEmail.isPending}
                  disabled={!email.includes('@')}
                  style={{ marginTop: 10 }}
                />

                <SectionLabel style={styles.section}>Change password</SectionLabel>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="New password (8+ characters)"
                  placeholderTextColor={colors.ink3}
                  secureTextEntry
                  textContentType="newPassword"
                  style={styles.input}
                />
                <TextInput
                  value={confirm}
                  onChangeText={setConfirm}
                  placeholder="Type it again"
                  placeholderTextColor={colors.ink3}
                  secureTextEntry
                  textContentType="newPassword"
                  style={[styles.input, { marginTop: 8 }]}
                />
                {mismatch ? <Text style={[type.small, { color: colors.danger, marginTop: 6 }]}>Those don’t match yet.</Text> : null}
                <PrimaryButton
                  title="Change password"
                  onPress={() => changePassword.mutate()}
                  loading={changePassword.isPending}
                  disabled={password.length < 8 || password !== confirm}
                  style={{ marginTop: 10 }}
                />
              </>
            ) : (
              <Text style={[type.small, { marginTop: 14 }]}>
                Your email and password are managed by {a.provider === 'apple' ? 'Apple' : 'Google'}, so there’s nothing to change here.
              </Text>
            )}
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  group: { paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 52 },
  label: { ...type.body, fontSize: 17 },
  section: { marginTop: 26 },
  input: {
    height: 48,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairlineStrong,
    fontSize: 16,
    color: colors.ink,
  },
});
