import { useEffect, useRef, useState } from 'react';
import { X, Sparkles, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import type { Guest } from '../../lib/supabase';
import { christmasAudio } from './ChristmasAudioController';
import styles from './Christmas.module.css';

interface WishModalProps {
  guest?: Guest;
  onClose: () => void;
}

export default function WishModal({ guest, onClose }: WishModalProps) {
  const [wish, setWish] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textareaRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = wish.trim();
    if (!trimmed) {
      setError('Hãy viết điều ước của bi trước khi gửi nhé!');
      textareaRef.current?.focus();
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
      const screenInfo =
        typeof window !== 'undefined' ? `${window.innerWidth}×${window.innerHeight}` : '';
      const device = `${isMobile ? 'Mobile' : 'Desktop'}${screenInfo ? ` (${screenInfo})` : ''}`;

      const response = await fetch('/api/christmas-wish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wish: trimmed,
          guestName: guest?.name || '',
          slug: guest?.slug || '',
          pageUrl: typeof window !== 'undefined' ? window.location.href : '',
          device,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok && data.success) {
        christmasAudio.playSelectChime();
        setIsSent(true);
        setWish('');
      } else {
        setError(data.error || 'Chưa gửi được điều ước, bạn thử lại sau nhé.');
      }
    } catch {
      setError('Không thể kết nối đến máy chủ. Vui lòng thử lại sau nhé.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={styles.viewerBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label="Điều ước Giáng Sinh"
      onClick={onClose}
    >
      <div className={styles.wishCard} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={styles.viewerCloseBtn}
          onClick={onClose}
          aria-label="Đóng hộp điều ước"
        >
          <X size={20} strokeWidth={2.4} />
        </button>

        {isSent ? (
          <div className={styles.wishSuccessBox}>
            <CheckCircle2 size={44} className={styles.wishSuccessIcon} />
            <h3 className={styles.wishTitle}>Điều ước đã được gửi đi </h3>
            <p className={styles.wishSubtitle}>
              Mong mọi điều tốt đẹp nhất sẽ sớm đến với bi trong mùa Giáng Sinh này ♡
            </p>
            <div className={styles.wishSuccessActions}>
              <button
                type="button"
                className={styles.glassControlBtn}
                onClick={() => setIsSent(false)}
              >
                <Sparkles size={15} />
                <span>Viết thêm điều ước</span>
              </button>
              <button
                type="button"
                className={styles.luxuryButton}
                onClick={onClose}
              >
                <span>Quay lại quả cầu</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className={styles.wishForm}>
            <div className={styles.wishHeader}>
              <span className={styles.wishEyebrow}>
                <Sparkles size={13} />
                <span>Christmas Wish</span>
                <Sparkles size={13} />
              </span>
              <h3 className={styles.wishTitle}>Điều Ước Giáng Sinh</h3>
            </div>

            <textarea
              ref={textareaRef}
              className={styles.wishTextarea}
              value={wish}
              onChange={(e) => {
                setWish(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Viết điều ước Giáng Sinh của bi ở đây nhé, điều ước này sẽ được giữ bí mật chỉ riêng bi biết thôi nên yên tâm nhé ♡"
              aria-label="Điều ước Giáng Sinh"
              rows={5}
              disabled={isSubmitting}
            />

            <p className={styles.wishHelper}>
              Mong rằng điều ước sẽ trở thành như bi mong muốn.
            </p>

            {error && (
              <div className={styles.wishError} role="alert">
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className={styles.wishSubmitBtn}
              disabled={isSubmitting}
            >
              <Send size={16} />
              <span>{isSubmitting ? 'Đang gửi điều ước tới ông già noel...' : 'Gửi điều ước '}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
