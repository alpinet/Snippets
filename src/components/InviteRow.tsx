import * as Clipboard from 'expo-clipboard';
import { Check, Link2, MessageCircle, MessagesSquare, MoreHorizontal, Send } from 'lucide-react-native';
import { useState, type ComponentType } from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { track } from '../lib/analytics';
import { inviteLink } from '../lib/config';
import { inviteMessage, shareInvite } from '../lib/invite';
import { colors, iconStroke } from '../theme';

type Target = {
  key: string;
  label: string;
  bg: string;
  Icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  open: (code: string) => Promise<void>;
};

const enc = encodeURIComponent;

/** Open another app with the invite filled in; if it isn't installed, fall back to the share sheet. */
async function openOr(url: string, code: string, app: string) {
  try {
    await Linking.openURL(url);
    track('invite_sent', { via: app });
  } catch {
    await shareInvite(code);
  }
}

const TARGETS: Target[] = [
  {
    key: 'messages', label: 'Messages', bg: '#34C759', Icon: MessageCircle,
    open: (code) => openOr(`sms:${Platform.OS === 'ios' ? '&' : '?'}body=${enc(inviteMessage(code))}`, code, 'messages'),
  },
  {
    key: 'whatsapp', label: 'WhatsApp', bg: '#25D366', Icon: Send,
    open: (code) => openOr(`whatsapp://send?text=${enc(inviteMessage(code))}`, code, 'whatsapp'),
  },
  {
    key: 'messenger', label: 'Messenger', bg: '#0A7CFF', Icon: MessageCircle,
    open: (code) => openOr(`fb-messenger://share?link=${enc(inviteLink(code))}`, code, 'messenger'),
  },
  {
    // WeChat can't be handed a message, so copy it first and open WeChat to paste.
    key: 'wechat', label: 'WeChat', bg: '#07C160', Icon: MessagesSquare,
    open: async (code) => {
      await Clipboard.setStringAsync(inviteMessage(code));
      try {
        await Linking.openURL('weixin://');
        track('invite_sent', { via: 'wechat' });
      } catch {
        Alert.alert('Invite copied', 'WeChat isn’t installed, but your invite is copied. Paste it anywhere.');
      }
    },
  },
];

/** One-tap invites straight into the apps people actually talk in, plus copy and the full share sheet. */
export function InviteRow({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await Clipboard.setStringAsync(inviteLink(code));
    track('invite_sent', { via: 'copy' });
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <View style={styles.row}>
      {TARGETS.map((t) => (
        <Tile key={t.key} label={t.label} bg={t.bg} Icon={t.Icon} onPress={() => t.open(code)} />
      ))}
      <Tile label={copied ? 'Copied' : 'Copy link'} bg={colors.fill} fg={colors.ink} Icon={copied ? Check : Link2} onPress={copy} />
      <Tile label="More" bg={colors.fill} fg={colors.ink} Icon={MoreHorizontal} onPress={() => shareInvite(code)} />
    </View>
  );
}

function Tile({ label, bg, fg = '#FFFFFF', Icon, onPress }: {
  label: string; bg: string; fg?: string; Icon: Target['Icon']; onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.6 }]} accessibilityLabel={`Invite with ${label}`}>
      <View style={[styles.icon, { backgroundColor: bg }]}>
        <Icon size={22} color={fg} strokeWidth={iconStroke} />
      </View>
      <Text style={styles.label} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  tile: { width: '33.33%', alignItems: 'center', gap: 6 },
  icon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, color: '#5E544D' },
});
