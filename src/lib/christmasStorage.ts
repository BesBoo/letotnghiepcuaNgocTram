import { supabase, isSupabaseConfigured } from './supabase';
import type { ChristmasMemory } from '../data/christmasMemories';

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|avif)$/i;
export const MEMORIES_BUCKET = 'memories';
export const CHRISTMAS_SUBFOLDER = 'christmas';

function toReadableDate(iso?: string | null): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString().slice(0, 10);
}

/**
 * Loads image files from Supabase Storage bucket `memories`.
 *
 * Priority:
 * 1. Scans `memories/christmas/` first so only curated Christmas memories appear on
 *    the 3D disco sphere (without mixing in graduation stickers/assets from bucket root).
 * 2. If `christmas/` is empty, falls back to scanning the `memories/` bucket recursively.
 *
 * Requires a public SELECT policy on `storage.objects` for `bucket_id = 'memories'`.
 * Returns `[]` gracefully on error/empty so callers can fall back to local placeholder photos.
 */
export async function fetchSupabaseMemories(
  bucket: string = MEMORIES_BUCKET,
  preferredSubfolder: string = CHRISTMAS_SUBFOLDER,
  maxDepth = 2
): Promise<ChristmasMemory[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [];
  }

  const client = supabase;

  async function scanFolder(prefix: string, depth: number, out: ChristmasMemory[]): Promise<void> {
    if (depth > maxDepth) return;

    const { data, error } = await client.storage.from(bucket).list(prefix, {
      limit: 1000,
      sortBy: { column: 'created_at', order: 'asc' },
    });

    if (error || !data || data.length === 0) {
      return;
    }

    const subfolderPromises: Promise<void>[] = [];

    for (const item of data) {
      if (!item.name || item.name.startsWith('.')) continue;

      const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
      // Supabase Storage represents folders as entries with `id === null`
      if (item.id === null) {
        subfolderPromises.push(scanFolder(fullPath, depth + 1, out));
        continue;
      }

      if (!IMAGE_EXT_REGEX.test(item.name)) continue;

      const { data: pubData } = client.storage.from(bucket).getPublicUrl(fullPath);
      if (!pubData?.publicUrl) continue;

      out.push({
        id: `sb-${fullPath}`,
        src: pubData.publicUrl,
        date: toReadableDate(item.created_at),
        caption: '',
        alt: item.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' '),
      });
    }

    if (subfolderPromises.length > 0) {
      await Promise.all(subfolderPromises);
    }
  }

  try {
    if (preferredSubfolder) {
      const christmasResults: ChristmasMemory[] = [];
      await scanFolder(preferredSubfolder, 0, christmasResults);
      if (christmasResults.length > 0) {
        return christmasResults;
      }
    }

    const fallbackResults: ChristmasMemory[] = [];
    await scanFolder('', 0, fallbackResults);
    return fallbackResults;
  } catch (err) {
    console.warn('[ChristmasMemories] Không thể tải danh sách ảnh từ Supabase:', err);
    return [];
  }
}
