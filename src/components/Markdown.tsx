import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, type } from '../theme';

/** Inline **bold** and _italic_ within a line of text. */
function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('**') ? (
          <Text key={i} style={{ fontWeight: '600', color: colors.ink }}>{p.slice(2, -2)}</Text>
        ) : p.startsWith('_') && p.endsWith('_') ? (
          <Text key={i} style={{ fontStyle: 'italic' }}>{p.slice(1, -1)}</Text>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

type Block = { kind: 'h2'; text: string } | { kind: 'list'; items: string[] } | { kind: 'p'; text: string };

/** Lines into blocks: a heading, a run of bullets, or a paragraph (consecutive lines). */
function parse(source: string): Block[] {
  const out: Block[] = [];
  for (const line of source.split('\n')) {
    const last = out[out.length - 1];
    if (!line.trim()) {
      out.push({ kind: 'p', text: '' });
    } else if (line.startsWith('## ')) {
      out.push({ kind: 'h2', text: line.slice(3) });
    } else if (line.startsWith('- ')) {
      if (last?.kind === 'list') last.items.push(line.slice(2));
      else out.push({ kind: 'list', items: [line.slice(2)] });
    } else if (last?.kind === 'p' && last.text) {
      last.text += ` ${line}`;
    } else {
      out.push({ kind: 'p', text: line });
    }
  }
  return out.filter((b) => b.kind !== 'p' || b.text);
}

/** Just enough Markdown for the legal pages: ## headings, - bullets, paragraphs, bold and italic. */
export function Markdown({ source }: { source: string }) {
  return (
    <View>
      {parse(source).map((b, i) =>
        b.kind === 'h2' ? (
          <Text key={i} style={styles.h2}>{b.text}</Text>
        ) : b.kind === 'list' ? (
          <View key={i} style={styles.list}>
            {b.items.map((item, j) => (
              <View key={j} style={styles.bulletRow}>
                <Text style={styles.bullet}>•</Text>
                <Text style={[styles.p, { flex: 1, marginBottom: 0 }]}><Inline text={item} /></Text>
              </View>
            ))}
          </View>
        ) : (
          <Text key={i} style={styles.p}><Inline text={b.text} /></Text>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  h2: { ...type.cardTitle, fontSize: 18, marginTop: 22, marginBottom: 8 },
  p: { fontSize: 15, lineHeight: 22, color: colors.ink2, marginBottom: 10 },
  list: { marginBottom: 10, gap: 6 },
  bulletRow: { flexDirection: 'row', gap: 8 },
  bullet: { fontSize: 15, lineHeight: 22, color: colors.accent },
});
