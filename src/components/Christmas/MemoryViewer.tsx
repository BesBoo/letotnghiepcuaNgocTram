import { useEffect, useState, useCallback } from 'react';
import { X, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import type { ChristmasMemory } from '../../data/christmasMemories';
import styles from './Christmas.module.css';

interface MemoryViewerProps {
  memory: ChristmasMemory;
  index: number;
  total: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

function formatMemoryDate(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    const parsed = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export default function MemoryViewer({
  memory,
  index,
  total,
  onClose,
  onPrev,
  onNext,
}: MemoryViewerProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imgError = failedSrc === memory.src;

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') onPrev();
      else if (e.key === 'ArrowRight') onNext();
    },
    [onClose, onPrev, onNext]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const formattedDate = formatMemoryDate(memory.date);

  return (
    <div
      className={styles.viewerBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label={memory.caption || memory.alt || 'Xem kỷ niệm'}
      onClick={onClose}
    >
      <div className={styles.viewerCard} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={styles.viewerCloseBtn}
          onClick={onClose}
          aria-label="Đóng ảnh kỷ niệm"
        >
          <X size={20} strokeWidth={2.4} />
        </button>

        <div className={styles.viewerImageFrame}>
          {total > 1 && (
            <button
              type="button"
              className={`${styles.viewerNavBtn} ${styles.viewerPrevBtn}`}
              onClick={onPrev}
              aria-label="Ảnh trước"
            >
              <ChevronLeft size={22} />
            </button>
          )}

          {!imgError ? (
            <img
              src={memory.src}
              alt={memory.alt || memory.caption || 'Kỷ niệm Giáng Sinh'}
              className={styles.viewerImage}
              onError={() => setFailedSrc(memory.src)}
            />
          ) : (
            <div className={styles.viewerFallback}>
              <Sparkles size={28} style={{ marginBottom: 10, opacity: 0.8 }} />
              <p>Chưa tìm thấy tệp ảnh này.</p>
              <p style={{ fontSize: '0.82rem', opacity: 0.72, marginTop: 6 }}>
                Hãy kiểm tra đường dẫn: {memory.src}
              </p>
            </div>
          )}

          {total > 1 && (
            <button
              type="button"
              className={`${styles.viewerNavBtn} ${styles.viewerNextBtn}`}
              onClick={onNext}
              aria-label="Ảnh tiếp theo"
            >
              <ChevronRight size={22} />
            </button>
          )}
        </div>

        <div className={styles.viewerMeta}>
          <div>
            {memory.caption && <p className={styles.viewerCaption}>{memory.caption}</p>}
            {formattedDate && <p className={styles.viewerDate}>{formattedDate}</p>}
          </div>
          {total > 1 && (
            <span className={styles.viewerCounter}>
              {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
