export interface ChristmasMemory {
  id: string;
  src: string;
  /** Optional thumbnail URL for faster sphere texture loading (falls back to `src`) */
  thumbnail?: string;
  date?: string;
  caption?: string;
  alt?: string;
}

export const CHRISTMAS_PALETTE = {
  midnightEmerald: '#071C19',
  deepForest: '#103C32',
  champagneGold: '#E8C982',
  warmIvory: '#FFF4DC',
  crystalSilver: '#DCE8EF',
  rubyRed: '#9F2438',
} as const;

export const CHRISTMAS_CONFIG = {
  title: 'Christmas Memory Wonderland',
  tagline: 'A Year of Beautiful Moments',
  teaserLabel: 'A Special Bonus Chapter',
  teaserButton: 'Mở món quà Giáng Sinh ',
  transitionEyebrow: 'A LITTLE CHRISTMAS SURPRISE',
  transitionTitle: 'One More Beautiful Chapter ',
  transitionMessage: 'Và đây là món quà nhỏ dành cho bi ♡',
  transitionButton: 'Discover Our Memories',
  transitionSubtitle: 'A year worth remembering ♡',
  wonderlandTitle: 'OUR YEAR IN MOMENTS',
  wonderlandSubtitle: 'Every picture tells a story. Every moment is worth remembering.',
  wonderlandFooter: 'Thank you for being part of this beautiful journey ♡',
  sphere: {
    desktopTileCount: 340,
    tabletTileCount: 240,
    mobileTileCount: 168,
    lowPerfTileCount: 132,
    radius: 3.25,
    thumbnailSize: 256,
  },
} as const;

/**
 * =====================================================================
 * CHRISTMAS MEMORY PHOTO CONFIGURATION
 * =====================================================================
 * Cách thêm ảnh mới mà KHÔNG cần chỉnh code 3D:
 * 1. Bỏ file ảnh (.jpg, .jpeg, .png, .webp) vào thư mục:
 *    public/christmas-memories/
 * 2. Thêm object mới vào mảng `CHRISTMAS_MEMORIES` bên dưới.
 *    (Đặt đường dẫn `src: "/christmas-memories/ten-anh.jpg"`)
 * 3. Hệ thống sẽ tự động phân bố đều lên quả cầu 3D Fibonacci Sphere!
 *
 * Mẹo tối ưu khi có hàng trăm ảnh:
 * - Có thể cung cấp thêm `thumbnail` (ảnh 300-400px) để load quả cầu cực nhanh,
 *   ảnh gốc `src` chỉ tải khi người dùng click xem phóng to.
 * =====================================================================
 */
export const CHRISTMAS_MEMORIES: ChristmasMemory[] = [
  // Fallback public Supabase URLs (used only if storage.objects SELECT listing returns empty).
  // Once the public SELECT policy is enabled on bucket `memories`, ALL images uploaded inside
  // `memories/christmas/` are automatically loaded without editing this file.
  {
    id: 'memory-001',
    src: 'https://agvvlhblinnizpwxduab.supabase.co/storage/v1/object/public/memories/memory-01.png',
    date: '2026-01-18',
    caption: 'A beautiful beginning',
    alt: 'Kỷ niệm 1',
  },
  {
    id: 'memory-002',
    src: 'https://agvvlhblinnizpwxduab.supabase.co/storage/v1/object/public/memories/memory-02.png',
    date: '2026-02-14',
    caption: 'A moment worth keeping forever',
    alt: 'Kỷ niệm 2',
  },
  {
    id: 'memory-003',
    src: 'https://agvvlhblinnizpwxduab.supabase.co/storage/v1/object/public/memories/memory-03.png',
    date: '2026-03-22',
    caption: 'Sunlit laughter & warm days',
    alt: 'Kỷ niệm 3',
  },
  {
    id: 'memory-004',
    src: 'https://agvvlhblinnizpwxduab.supabase.co/storage/v1/object/public/memories/moment-01.png',
    date: '2026-05-09',
    caption: 'Little moments that became everything',
    alt: 'Kỷ niệm 4',
  },
  {
    id: 'memory-005',
    src: 'https://agvvlhblinnizpwxduab.supabase.co/storage/v1/object/public/memories/moment-02.png',
    date: '2026-06-27',
    caption: 'Golden hours with favorite people',
    alt: 'Kỷ niệm 5',
  },
  {
    id: 'memory-006',
    src: 'https://agvvlhblinnizpwxduab.supabase.co/storage/v1/object/public/memories/moment-03.jpg',
    date: '2026-08-15',
    caption: 'Stories written in smiles',
    alt: 'Kỷ niệm 6',
  },
  {
    id: 'memory-007',
    src: 'https://agvvlhblinnizpwxduab.supabase.co/storage/v1/object/public/memories/moment-04.jpg',
    date: '2026-10-03',
    caption: 'Thank you for every memory',
    alt: 'Kỷ niệm 7',
  },
  {
    id: 'memory-008',
    src: 'https://agvvlhblinnizpwxduab.supabase.co/storage/v1/object/public/memories/moment-05.png',
    date: '2026-11-07',
    caption: 'The brightest chapter of our year',
    alt: 'Kỷ niệm 8',
  },
];

/**
 * Builds the ordered list of photo slots mapped onto the Fibonacci sphere.
 * - If you provide >= targetCount photos, every slot displays a unique photo.
 *   If you provide MORE than targetCount photos, all of them are distributed
 *   across an expanded sphere up to maxCount for performance safety.
 * - If fewer than targetCount photos are currently configured, they are woven
 *   across the sphere with staggered offsets so adjacent tiles feel varied.
 */
export function buildSphereMemorySlots(
  memories: ChristmasMemory[],
  targetCount: number,
  maxCount = 480
): { slots: ChristmasMemory[]; totalUnique: number } {
  if (!memories.length) {
    return { slots: [], totalUnique: 0 };
  }

  const uniqueCount = memories.length;
  const finalCount =
    uniqueCount > targetCount ? Math.min(uniqueCount, maxCount) : targetCount;

  if (uniqueCount >= finalCount) {
    return { slots: memories.slice(0, finalCount), totalUnique: uniqueCount };
  }

  // Deterministic pseudo-random shuffle per cycle so adjacent tiles across
  // the dense Fibonacci sphere stay varied without visible bands or stripes.
  const slots: ChristmasMemory[] = new Array(finalCount);
  const coprimeStep = findCoprimeStep(uniqueCount);
  let lastIdx = -1;

  for (let i = 0; i < finalCount; i++) {
    const hash = Math.abs(Math.sin((i + 1) * 12.9898 + 78.233) * 43758.5453);
    const jitter = Math.floor((hash - Math.floor(hash)) * uniqueCount);
    let idx = (i * coprimeStep + jitter) % uniqueCount;
    if (uniqueCount > 1 && idx === lastIdx) {
      idx = (idx + 1) % uniqueCount;
    }
    slots[i] = memories[idx];
    lastIdx = idx;
  }

  return { slots, totalUnique: uniqueCount };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

function findCoprimeStep(n: number): number {
  if (n <= 2) return 1;
  const candidate = Math.max(2, Math.floor(n * 0.37));
  for (let offset = 0; offset < n; offset++) {
    const step = candidate + offset;
    if (step < n && gcd(step, n) === 1) return step;
  }
  return 1;
}
