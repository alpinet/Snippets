// Reads your photo library a week at a time, so adding a moment starts from what you took that week.
// The system picker (lib/media.ts pickMedia) stays as the "all photos" fallback and needs no permission.
import { AssetField, MediaType, Query, type Asset } from 'expo-media-library';
import type { LocalMedia } from './api/types';
import { MAX_VIDEO_MS } from './media';
import { addDays, parseISODate, toISODate, type ISODate } from './week';

export type LibraryPhoto = {
  asset: Asset;
  /** Displayable by expo-image (ph:// on iOS, content:// on Android). */
  previewUri: string;
  day: ISODate;
  takenAt: number;
  kind: 'image' | 'video';
  width: number;
  height: number;
  durationMs: number | null;
};

const MAX_PER_WEEK = 500;

const previewUri = (id: string) => (id.includes('://') ? id : `ph://${id}`);

/** Photos and short videos taken from `from` up to (not including) `until`, newest first. */
export async function photosBetween(from: ISODate, until: ISODate): Promise<LibraryPhoto[]> {
  const assets = await new Query()
    .gte(AssetField.CREATION_TIME, parseISODate(from).getTime())
    .lt(AssetField.CREATION_TIME, parseISODate(until).getTime())
    .within(AssetField.MEDIA_TYPE, [MediaType.IMAGE, MediaType.VIDEO])
    .orderBy({ key: AssetField.CREATION_TIME, ascending: false })
    .limit(MAX_PER_WEEK)
    .exe();
  const out = await Promise.all(
    assets.map(async (asset): Promise<LibraryPhoto | null> => {
      const [takenAt, type, width, height, duration] = await Promise.all([
        asset.getCreationTime(), asset.getMediaType(), asset.getWidth(), asset.getHeight(), asset.getDuration(),
      ]);
      if (takenAt == null) return null;
      const kind = type === MediaType.VIDEO ? 'video' : 'image';
      // Long videos can't be added (15s max), so they aren't offered.
      if (kind === 'video' && (duration ?? 0) > MAX_VIDEO_MS + 500) return null;
      return {
        asset, previewUri: previewUri(asset.id), day: toISODate(new Date(takenAt)), takenAt, kind, width, height,
        durationMs: kind === 'video' ? Math.round(duration ?? 0) : null,
      };
    }),
  );
  return out.filter((p): p is LibraryPhoto => p !== null);
}

/** The photos of one week (Monday to Sunday). */
export const photosOfWeek = (weekStart: ISODate) => photosBetween(weekStart, addDays(weekStart, 7));

/** Turn chosen library photos into draft media the editor can save (resolves a local file for each). */
export async function toLocalMedia(photos: LibraryPhoto[]): Promise<LocalMedia[]> {
  return Promise.all(
    photos.map(async (p) => {
      const info = await p.asset.getInfo();
      const name = (info.filename ?? '').toLowerCase();
      const mimeType = p.kind === 'video'
        ? name.endsWith('.mov') ? 'video/quicktime' : 'video/mp4'
        : name.endsWith('.png') ? 'image/png' : name.endsWith('.heic') ? 'image/heic' : 'image/jpeg';
      return {
        local: true as const, uri: info.uri || p.previewUri, kind: p.kind,
        width: p.width, height: p.height, durationMs: p.durationMs, mimeType,
      };
    }),
  );
}
