// "Whisper-quiet warmth" — see BRIEF.md design tokens.
import { Platform, TextStyle, ViewStyle } from 'react-native';

export const colors = {
  bg: '#FBF5EF', // warm cream, close to the icon's
  card: '#FFFFFF',
  hairline: 'rgba(70, 52, 40, 0.09)',
  hairlineStrong: 'rgba(70, 52, 40, 0.16)',
  ink: '#2E2926', // deep warm charcoal — never pure black
  // Text colors meet WCAG AA (4.5:1) on bg and card; ink3 is for placeholders and icons only, never information.
  ink2: '#6E655E', // warm gray secondary
  ink3: '#8A8078', // placeholders, chevrons, decorative
  accent: '#A85436', // terracotta — used sparingly
  accentSoft: '#F9ECE6',
  accentBorder: 'rgba(168, 84, 54, 0.45)', // dashed "add" outlines
  shadow: '#5A4030',
  accentInk: '#FFFFFF',
  fill: '#F3EAE2', // input / quiet fills, warm
  danger: '#B4483A',
};

/** Week ratings, hard → great: the familiar red-to-green, softened to sit with the warm palette. */
export const ratingColors: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: '#C8564B', // hard: red
  2: '#E58E4F', // low: orange
  3: '#E3BE4F', // okay: yellow
  4: '#94BE62', // good: light green
  5: '#4C9A5E', // great: green
};

export const radius = { sm: 10, md: 16, lg: 20, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };
export const gutter = 20;

const family = Platform.select({ ios: 'System', default: undefined });
// Your own words read like a journal: iOS's New York serif, the platform serif elsewhere.
const serif = Platform.select({ ios: 'ui-serif', default: 'serif' });

/** The whole type scale. Screens pick a size from here instead of inventing one. */
export const fontSize = { caption: 12, small: 13, body: 15, lead: 17, heading: 20, title: 28, display: 38 } as const;

export const type = {
  title: { fontFamily: family, fontSize: fontSize.title, fontWeight: '600', color: colors.ink, letterSpacing: -0.4 },
  // Tab screen titles ("This week", "Lookback"): the serif voice of the wordmark, so they read as headings, not labels.
  screenTitle: { fontFamily: serif, fontSize: 36, fontWeight: '600', color: colors.ink, letterSpacing: -0.6, lineHeight: 42 },
  subline: { fontFamily: family, fontSize: fontSize.body, fontWeight: '400', color: colors.ink2 },
  heading: { fontFamily: family, fontSize: fontSize.heading, fontWeight: '600', color: colors.ink, letterSpacing: -0.3 },
  prompt: { fontFamily: family, fontSize: fontSize.lead, fontWeight: '600', color: colors.ink, letterSpacing: -0.2 },
  cardTitle: { fontFamily: family, fontSize: fontSize.lead, fontWeight: '500', color: colors.ink, letterSpacing: -0.2 },
  body: { fontFamily: family, fontSize: fontSize.body, fontWeight: '400', color: colors.ink, lineHeight: 21 },
  secondary: { fontFamily: family, fontSize: fontSize.body, fontWeight: '400', color: colors.ink2, lineHeight: 20 },
  small: { fontFamily: family, fontSize: fontSize.small, fontWeight: '400', color: colors.ink2 },
  label: { fontFamily: family, fontSize: fontSize.small, fontWeight: '500', color: colors.ink2, letterSpacing: 0.1 },
  caption: { fontFamily: family, fontSize: fontSize.caption, fontWeight: '400', color: colors.ink2 },
  // Your own words, in serif: full size on the moment itself, quote for lines on cards, preview for one-line teasers.
  reflection: { fontFamily: serif, fontSize: fontSize.lead, fontWeight: '400', color: colors.ink, lineHeight: 25 },
  quote: { fontFamily: serif, fontSize: fontSize.body + 1, fontWeight: '400', color: colors.ink, lineHeight: 23 },
  preview: { fontFamily: serif, fontSize: fontSize.body, fontWeight: '400', color: colors.ink2, lineHeight: 21 },
} satisfies Record<string, TextStyle>;

export const cardStyle: ViewStyle = {
  backgroundColor: colors.card,
  borderRadius: radius.lg,
  borderWidth: StyleSheetHairline(),
  borderColor: colors.hairline,
  shadowColor: colors.shadow,
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 3 },
  elevation: 1,
};

function StyleSheetHairline() {
  return Platform.OS === 'ios' ? 0.5 : 1;
}

export const iconStroke = 1.75;
