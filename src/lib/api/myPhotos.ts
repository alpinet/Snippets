/// <reference types="expo/types" />
// ↑ Types for require.context. expo-env.d.ts adds the same reference but is git-ignored, so CI needs it here.
// The "My photos" demo set: your own pictures and moments, kept in assets/demo-mine/ (git-ignored).
// moments.json there describes each moment; see the README note in profile's Demo mode section.
import { Image } from 'react-native';
import type { MomentKind, WeekRating } from './types';

export type MyPhoto = { file: string; width: number; height: number };
export type MyManifest = {
  profile: { displayName: string; username: string };
  /** Extra people to add as friends (family, say), so they can be tagged. */
  people: { id: string; displayName: string }[];
  moments: {
    photos: MyPhoto[]; date: string; title: string; reflection: string;
    /** One kind (older manifests) or several. */
    kind?: MomentKind | null; kinds?: MomentKind[]; tagged: string[]; private?: boolean;
  }[];
  /** Ratings and reflections; `date` is any day in the week. */
  weeks: { date: string; rating: WeekRating; line: string }[];
  notes: { title: string; body: string; daysAfter: number }[];
  /** Titles of moments to pick as their month's standout. */
  picks: string[];
};

type Ctx = { (id: string): unknown; keys(): string[] };
let ctx: Ctx | null | undefined;

function folder(): Ctx | null {
  if (ctx !== undefined) return ctx;
  try {
    // Static so Metro bundles whatever is in the folder; absent under Jest.
    ctx = require.context('../../../assets/demo-mine', false, /\.(jpg|json)$/) as Ctx;
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Your manifest, or null when the folder has no moments.json. */
export function myManifest(): MyManifest | null {
  const c = folder();
  if (!c || !c.keys().includes('./moments.json')) return null;
  return c('./moments.json') as MyManifest;
}

export const MINE_PREFIX = 'mine:';

/** "mine:p01.jpg" → a URL the image views can load (re-resolved every launch). */
export function resolveMine(url: string): string {
  const c = folder();
  const file = `./${url.slice(MINE_PREFIX.length)}`;
  if (!c || !c.keys().includes(file)) return url;
  return Image.resolveAssetSource(c(file) as number)?.uri ?? url;
}
