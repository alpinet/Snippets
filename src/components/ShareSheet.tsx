import * as Clipboard from 'expo-clipboard';
import { Check, Link2, MessageCircle, MessagesSquare, MoreHorizontal, Send } from 'lucide-react-native';
import { useState, type ComponentType } from 'react';
import { Alert, Linking, Modal, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, gutter, iconStroke, radius, type } from '../theme';

type IconT = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
const enc = encodeURIComponent;

/**
 * A small share popup: straight into Messages, WhatsApp, Messenger or WeChat with the text filled in,
 * copy the link, or the system share sheet for anything else. `onSent` gets which way it went.
 */
export function ShareSheet({ visible, onClose, title, subtitle, message, link, onSent }: {
  visible: boolean; onClose: () => void; title: string; subtitle?: string;
  message: string; link: string; onSent?: (via: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [copied, setCopied] = useState(false);

  const done = (via: string) => {
    onSent?.(via);
    onClose();
  };
  const more = async () => {
    const res = await Share.share({ message });
    if (res.action === Share.sharedAction) done('more');
  };
  // Open another app with the text filled in; if it isn't installed, fall back to the share sheet.
  const openOr = async (url: string, via: string) => {
    try {
      await Linking.openURL(url);
      done(via);
    } catch {
      await more();
    }
  };
  const targets: { label: string; bg: string; Icon: IconT; run: () => void }[] = [
    { label: 'Messages', bg: '#34C759', Icon: MessageCircle, run: () => openOr(`sms:${Platform.OS === 'ios' ? '&' : '?'}body=${enc(message)}`, 'messages') },
    { label: 'WhatsApp', bg: '#25D366', Icon: Send, run: () => openOr(`whatsapp://send?text=${enc(message)}`, 'whatsapp') },
    { label: 'Messenger', bg: '#0A7CFF', Icon: MessageCircle, run: () => openOr(`fb-messenger://share?link=${enc(link)}`, 'messenger') },
    {
      // WeChat can't be handed text, so copy it first and open WeChat to paste.
      label: 'WeChat', bg: '#07C160', Icon: MessagesSquare,
      run: async () => {
        await Clipboard.setStringAsync(message);
        try {
          await Linking.openURL('weixin://');
          done('wechat');
        } catch {
          Alert.alert('Copied', 'WeChat isn’t installed, but the message is copied. Paste it anywhere.');
        }
      },
    },
  ];
  const copy = async () => {
    await Clipboard.setStringAsync(link);
    onSent?.('copy');
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.grabber} />
        <Text style={type.cardTitle}>{title}</Text>
        {subtitle ? <Text style={[type.small, { marginTop: 2 }]}>{subtitle}</Text> : null}
        <View style={styles.row}>
          {targets.map((t) => (
            <Tile key={t.label} label={t.label} bg={t.bg} Icon={t.Icon} onPress={t.run} />
          ))}
        </View>
        <View style={styles.row}>
          <Tile label={copied ? 'Copied' : 'Copy link'} bg={colors.fill} fg={colors.ink} Icon={copied ? Check : Link2} onPress={copy} />
          <Tile label="More" bg={colors.fill} fg={colors.ink} Icon={MoreHorizontal} onPress={more} />
          <View style={styles.tile} />
          <View style={styles.tile} />
        </View>
      </View>
    </Modal>
  );
}

function Tile({ label, bg, fg = '#FFFFFF', Icon, onPress }: { label: string; bg: string; fg?: string; Icon: IconT; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.6 }]} accessibilityLabel={label}>
      <View style={[styles.icon, { backgroundColor: bg }]}>
        <Icon size={22} color={fg} strokeWidth={iconStroke} />
      </View>
      <Text style={styles.label} numberOfLines={1}>{label}</Text>
    </Pressable>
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
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: colors.hairlineStrong, marginBottom: 16 },
  row: { flexDirection: 'row', marginTop: 18 },
  tile: { flex: 1, alignItems: 'center', gap: 6 },
  icon: { width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, color: colors.ink2 },
});
