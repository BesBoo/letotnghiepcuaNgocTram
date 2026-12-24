import { Sparkles } from 'lucide-react';
import { CHRISTMAS_CONFIG } from '../../data/christmasMemories';
import styles from './Christmas.module.css';

interface ChristmasPortalTeaserProps {
  onOpenChristmas: () => void;
}

export default function ChristmasPortalTeaser({ onOpenChristmas }: ChristmasPortalTeaserProps) {
  return (
    <section
      id="christmas-wonderland"
      className={styles.teaserSection}
      aria-label="Christmas Memory Wonderland"
    >
      <div className={styles.teaserStars} aria-hidden="true" />
      <div className={styles.teaserAmbientOrb} aria-hidden="true" />

      <div className={styles.teaserContent}>
        {/* Hanging luxury ruby-and-gold ornament preview */}
        <div className={styles.teaserOrnamentHanging} aria-hidden="true">
          <div className={styles.teaserString} />
          <div className={styles.teaserCap} />
          <div className={styles.teaserBauble} />
        </div>

        <p className={styles.teaserEyebrow}>{CHRISTMAS_CONFIG.teaserLabel}</p>
        <h2 className={styles.teaserTitle}>{CHRISTMAS_CONFIG.title}</h2>
        <p className={styles.teaserSubtitle}>{CHRISTMAS_CONFIG.tagline}</p>

        <button
          type="button"
          className={styles.luxuryButton}
          onClick={onOpenChristmas}
        >
          <Sparkles size={18} strokeWidth={2} />
          <span>{CHRISTMAS_CONFIG.teaserButton}</span>
        </button>

        <p className={styles.teaserHint}>
          Một chương kỷ niệm đặc biệt đang chờ bạn mở ra ♡
        </p>
      </div>
    </section>
  );
}
