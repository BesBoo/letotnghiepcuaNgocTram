import { supabase, isSupabaseConfigured } from './supabase';
import type { ChristmasMemory } from '../data/christmasMemories';

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|avif)$/i;
export const MEMORIES_BUCKET = 'memories';

function toReadableDate(iso?: string | null): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString().slice(0, 10);
}

/**
 * Recursively lists image files inside a Supabase Storage bucket (default: `memories`).
 * Works whether files are placed directly at the bucket root OR inside subfolders
 * (e.g. `memories/christmas/photo-01.jpg`).
 *
 * Requires a public SELECT policy on `storage.objects` for `bucket_id = 'memories'`.
 * Falls back gracefully to an empty array so callers can use local fallback photos.
 */
export async function fetchSupabaseMemories(
  bucket: string = MEMORIES_BUCKET,
  maxDepth = 2
): Promise<ChristmasMemory[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [];
  }

  const client = supabase;
  const results: ChristmasMemory[] = [];

  async function scanFolder(prefix: string, depth: number): Promise<void> {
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
        subfolderPromises.push(scanFolder(fullPath, depth + 1));
        continue;
      }

      if (!IMAGE_EXT_REGEX.test(item.name)) continue;

      const { data: pubData } = client.storage.from(bucket).getPublicUrl(fullPath);
      if (!pubData?.publicUrl) continue;

      results.push({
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
    await scanFolder('', 0);
  } catch (err) {
    console.warn('[ChristmasMemories] Không thể tải danh sách ảnh từ Supabase:', err);
    return [];
  }

  return results;
}
