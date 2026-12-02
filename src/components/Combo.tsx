import { Check, ChevronDown, ChevronUp, Plus, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, iconStroke, radius, type } from '../theme';

export type ComboOption = { id: string; label: string; leading?: ReactNode; /** Tints the chosen chip. */ color?: string };

/**
 * A field you can type into or open as a list: suggestions filter as you type, and (with `onCreate`)
 * anything new can be added. Selected items show as chips in the field.
 */
export function Combo({
  options, selected, onToggle, onCreate, multiple = false, placeholder, createVerb = 'Create', max = 6, accessibilityLabel, onFocus, limit,
}: {
  options: ComboOption[];
  selected: string[];
  onToggle: (id: string) => void;
  /** Offer "Create “…”" when the text matches nothing. */
  onCreate?: (text: string) => void;
  multiple?: boolean;
  placeholder: string;
  createVerb?: string;
  /** Most suggestions shown at once. */
  max?: number;
  accessibilityLabel?: string;
  /** Most items that can be chosen (multiple only). */
  limit?: number;
  /** Called when the field is focused, e.g. to scroll it up so the list has room. */
  onFocus?: () => void;
}) {
  const input = useRef<TextInput>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const q = query.trim().toLowerCase();
  const full = multiple && limit != null && selected.length >= limit;

  // Leaving the field: the keyboard's check, tapping outside, or the keyboard going away all close the list.
  const close = () => {
    setOpen(false);
    setQuery('');
    input.current?.blur();
  };
  useEffect(() => {
    if (!open) return;
    const sub = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => sub.remove();
  }, [open]);

  const chosen = selected.map((id) => options.find((o) => o.id === id) ?? { id, label: id });
  const matches = useMemo(() => {
    const pool = multiple ? options.filter((o) => !selected.includes(o.id)) : options;
    if (!q) return pool.slice(0, max);
    const starts = pool.filter((o) => o.label.toLowerCase().startsWith(q));
    const contains = pool.filter((o) => !starts.includes(o) && o.label.toLowerCase().includes(q));
    return [...starts, ...contains].slice(0, max);
  }, [options, selected, multiple, q, max]);
  const exact = options.some((o) => o.label.toLowerCase() === q);

  const pick = (id: string) => {
    onToggle(id);
    setQuery('');
    if (!multiple) close();
  };
  const create = () => {
    onCreate?.(query.trim());
    close();
  };
  // The keyboard's check: take what's typed (best match, or a new one), then leave the field.
  const submit = () => {
    if (q && matches[0]) onToggle(matches[0].id);
    else if (q && onCreate) onCreate(query.trim());
    close();
  };

  return (
    <View>
      <Pressable style={[styles.field, open && styles.fieldOpen]} onPress={() => (open ? close() : input.current?.focus())}>
        {chosen.map((o) => (
          <Pressable
            key={o.id}
            onPress={() => onToggle(o.id)}
            style={[styles.chip, !o.leading && { paddingLeft: 12 }, 'color' in o && o.color ? { backgroundColor: `${o.color}1F` } : null]}
            accessibilityLabel={`Remove ${o.label}`}
            hitSlop={4}
          >
            {o.leading}
            <Text style={[styles.chipText, 'color' in o && o.color ? { color: o.color } : null]} numberOfLines={1}>{o.label}</Text>
            <X size={13} color={('color' in o && o.color) || colors.accent} strokeWidth={2.4} />
          </Pressable>
        ))}
        {full ? (
          <Text style={[type.small, styles.full]}>Up to {limit}</Text>
        ) : multiple || !chosen.length ? (
          <TextInput
            ref={input}
            value={query}
            onChangeText={(t) => {
              setQuery(t);
              setOpen(true);
            }}
            onFocus={() => {
              setOpen(true);
              onFocus?.();
            }}
            // Let a tap on a suggestion land before the list closes.
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onSubmitEditing={submit}
            submitBehavior="blurAndSubmit"
            placeholder={chosen.length ? 'Add another' : placeholder}
            placeholderTextColor={colors.ink3}
            style={styles.input}
            returnKeyType="done"
            autoCorrect={false}
            accessibilityLabel={accessibilityLabel ?? placeholder}
          />
        ) : (
          <View style={{ flex: 1 }} />
        )}
        {open && !full ? (
          <ChevronUp size={18} color={colors.accent} strokeWidth={iconStroke} style={styles.chevron} />
        ) : (
          <ChevronDown size={18} color={colors.ink3} strokeWidth={iconStroke} style={styles.chevron} />
        )}
      </Pressable>

      {open && !full ? (
        // Its own scroll, so you can look through every option without the list closing.
        <ScrollView
          style={styles.list}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator
        >
          {matches.map((o) => {
            const on = selected.includes(o.id);
            return (
              <Pressable
                key={o.id}
                onPress={() => pick(o.id)}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.fill }]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                {o.leading}
                <Text style={[type.body, styles.rowText, on && { color: colors.accent }]} numberOfLines={1}>{o.label}</Text>
                {on ? <Check size={16} color={colors.accent} strokeWidth={2.4} /> : null}
              </Pressable>
            );
          })}
          {onCreate && q && !exact ? (
            <Pressable onPress={create} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.fill }]}>
              <Plus size={16} color={colors.accent} strokeWidth={2.4} />
              <Text style={[type.body, styles.rowText, { color: colors.accent }]} numberOfLines={1}>
                {createVerb} “{query.trim()}”
              </Text>
            </Pressable>
          ) : null}
          {!matches.length && !(onCreate && q) ? (
            <Text style={[type.small, { padding: 12 }]}>No matches</Text>
          ) : null}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6,
    minHeight: 48, paddingLeft: 10, paddingRight: 34, paddingVertical: 7,
    borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.hairlineStrong,
  },
  fieldOpen: { borderColor: colors.accent },
  chevron: { position: 'absolute', right: 12, top: 15 },
  full: { flexGrow: 1, paddingHorizontal: 4, color: colors.ink3 },
  input: { flexGrow: 1, minWidth: 120, fontSize: 16, color: colors.ink, paddingVertical: 6, paddingHorizontal: 4 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%',
    paddingLeft: 4, paddingRight: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.accentSoft,
  },
  chipText: { fontSize: 15, color: colors.accent, fontWeight: '500', flexShrink: 1 },
  list: {
    maxHeight: 232, marginTop: 6, borderRadius: radius.md, backgroundColor: colors.card, overflow: 'hidden',
    borderWidth: 1, borderColor: colors.hairline,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 11 },
  rowText: { flex: 1, fontSize: 16 },
});
