import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sparkles,
  Move,
  MousePointerClick,
  Gauge,
} from 'lucide-react';
import ChristmasBackground from './ChristmasBackground';
import SnowParticles from './SnowParticles';
import PhotoDiscoSphere, { type PhotoDiscoSphereHandle } from './PhotoDiscoSphere';
import MemoryViewer from './MemoryViewer';
import WishModal from './WishModal';
import { christmasAudio } from './ChristmasAudioController';
import type { Guest } from '../../lib/supabase';
import {
  CHRISTMAS_CONFIG,
  type ChristmasMemory,
} from '../../data/christmasMemories';
import styles from './Christmas.module.css';

interface MemoryWonderlandProps {
  guest?: Guest;
  memories: ChristmasMemory[];
  muted: boolean;
  reducedMotion: boolean;
  lowPerf: boolean;
  onToggleLowPerf: () => void;
  onToggleMute: () => void;
  onReplayIntro: () => void;
  onBackToInvitation: () => void;
}

export default function MemoryWonderland({
  guest,
  memories,
  muted,
  reducedMotion,
  lowPerf,
  onToggleLowPerf,
  onToggleMute,
  onReplayIntro,
  onBackToInvitation,
}: MemoryWonderlandProps) {
  const sphereRef = useRef<PhotoDiscoSphereHandle>(null);
  const [selectedMemory, setSelectedMemory] = useState<ChristmasMemory | null>(null);
  const [wishOpen, setWishOpen] = useState(false);
  const [hintHidden, setHintHidden] = useState(false);

  // Fade gesture hint gently after 8s so the visual composition feels serene
  useEffect(() => {
    const timer = window.setTimeout(() => setHintHidden(true), 9000);
    return () => window.clearTimeout(timer);
  }, []);

  const selectedIndex = useMemo(() => {
    if (!selectedMemory) return -1;
    return memories.findIndex((m) => m.id === selectedMemory.id);
  }, [selectedMemory, memories]);

  const handleSelectMemory = useCallback((memory: ChristmasMemory) => {
    christmasAudio.playSelectChime();
    setHintHidden(true);
    setSelectedMemory(memory);
  }, []);

  const handlePrevMemory = useCallback(() => {
    if (selectedIndex < 0 || memories.length === 0) return;
    const prevIdx = (selectedIndex - 1 + memories.length) % memories.length;
    setSelectedMemory(memories[prevIdx]);
  }, [selectedIndex, memories]);

  const handleNextMemory = useCallback(() => {
    if (selectedIndex < 0 || memories.length === 0) return;
    const nextIdx = (selectedIndex + 1) % memories.length;
    setSelectedMemory(memories[nextIdx]);
  }, [selectedIndex, memories]);

  return (
    <div
      className={styles.fullscreenStage}
      role="dialog"
      aria-modal="true"
      aria-label="Christmas Memory Wonderland"
    >
      {/* Magical Midnight Emerald Atmosphere */}
      <ChristmasBackground minimal={false} />

      {/* Layered Winter Snowfall & Golden Dust */}
      <SnowParticles
        active={true}
        density={lowPerf ? 0.55 : 1}
        reducedMotion={reducedMotion}
      />

      {/* Top Left Navigation Controls */}
      <div className={styles.topLeftControls}>
        <button
          type="button"
          className={styles.glassControlBtn}
          onClick={onBackToInvitation}
          aria-label="Quay lại thiệp tốt nghiệp"
          title="Quay lại thiệp tốt nghiệp"
        >
          <ArrowLeft size={16} />
          <span className={styles.controlBtnLabel}>Quay lại</span>
        </button>

        <button
          type="button"
          className={styles.glassControlBtn}
          onClick={onReplayIntro}
          aria-label="Xem lại hiệu ứng mở màn Giáng Sinh"
          title="Xem lại hiệu ứng mở màn"
        >
          <Sparkles size={15} />
          <span className={styles.controlBtnLabel}>Intro</span>
        </button>
      </div>

      {/* Top Right Controls: Zoom / Quality / Sound */}
      <div className={styles.topRightControls}>
        <button
          type="button"
          className={styles.glassControlBtn}
          onClick={() => sphereRef.current?.zoomOut()}
          aria-label="Thu nhỏ quả cầu ảnh"
          title="Thu nhỏ"
        >
          <ZoomOut size={16} />
        </button>

        <button
          type="button"
          className={styles.glassControlBtn}
          onClick={() => sphereRef.current?.zoomIn()}
          aria-label="Phóng to quả cầu ảnh"
          title="Phóng to"
        >
          <ZoomIn size={16} />
        </button>

        <button
          type="button"
          className={styles.glassControlBtn}
          onClick={() => sphereRef.current?.resetView()}
          aria-label="Đặt lại góc nhìn"
          title="Đặt lại góc nhìn"
        >
          <RotateCcw size={15} />
        </button>

        <button
          type="button"
          className={`${styles.glassControlBtn} ${lowPerf ? styles.glassControlBtnActive : ''}`}
          onClick={onToggleLowPerf}
          aria-label={lowPerf ? 'Đang bật chế độ tiết kiệm hiệu năng' : 'Bật chế độ nhẹ cho thiết bị yếu'}
          title={lowPerf ? 'Chế độ nhẹ: BẬT' : 'Chế độ nhẹ: TẮT'}
        >
          <Gauge size={15} />
        </button>

        <button
          type="button"
          className={styles.glassControlBtn}
          onClick={onToggleMute}
          aria-label={muted ? 'Bật hiệu ứng âm thanh Giáng Sinh' : 'Tắt hiệu ứng âm thanh Giáng Sinh'}
          title={muted ? 'Âm thanh Giáng Sinh: TẮT' : 'Âm thanh Giáng Sinh: BẬT'}
        >
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
      </div>

      {/* Main Layout */}
      <div className={styles.wonderlandContainer}>
        {/* Header */}
        <header className={styles.wonderlandHeader}>
          <p className={styles.wonderlandEyebrow}>
            <span>✦</span>
            <span>{CHRISTMAS_CONFIG.tagline}</span>
            <span>✦</span>
          </p>
          <h2 className={styles.wonderlandTitle}>{CHRISTMAS_CONFIG.wonderlandTitle}</h2>
          <p className={styles.wonderlandSubtitle}>{CHRISTMAS_CONFIG.wonderlandSubtitle}</p>
        </header>

        {/* Centerpiece: Real 3D Fibonacci Photo Disco Sphere */}
        <div className={styles.sphereStage}>
          <PhotoDiscoSphere
            ref={sphereRef}
            memories={memories}
            paused={selectedMemory !== null || wishOpen}
            selectedMemoryId={selectedMemory?.id ?? null}
            reducedMotion={reducedMotion}
            lowPerf={lowPerf}
            onSelectMemory={handleSelectMemory}
          />
        </div>

        {/* Footer, Wish CTA & Gesture Hints */}
        <footer className={styles.wonderlandFooter}>
          <div className={styles.wishTriggerWrap}>
            <button
              type="button"
              className={styles.wishTriggerBtn}
              onClick={() => {
                christmasAudio.playSelectChime();
                setWishOpen(true);
              }}
            >
              <Sparkles size={15} />
              <span>Điều ước Giáng Sinh</span>
            </button>
          </div>

          <div
            className={`${styles.gestureHintRow} ${hintHidden ? styles.gestureHintHidden : ''}`}
            aria-hidden={hintHidden}
          >
            <span className={styles.gestureItem}>
              <Move size={13} />
              <span>Kéo để xoay 3D</span>
            </span>
            <span className={styles.gestureItem}>
              <ZoomIn size={13} />
              <span>Cuộn / chụm để zoom</span>
            </span>
            <span className={styles.gestureItem}>
              <MousePointerClick size={13} />
              <span>Chạm vào ảnh để phóng to</span>
            </span>
          </div>

          <p className={styles.footerNote}>{CHRISTMAS_CONFIG.wonderlandFooter}</p>
        </footer>
      </div>

      {/* Enlarged Photo Viewer Modal */}
      {selectedMemory && (
        <MemoryViewer
          memory={selectedMemory}
          index={selectedIndex >= 0 ? selectedIndex : 0}
          total={memories.length}
          onClose={() => setSelectedMemory(null)}
          onPrev={handlePrevMemory}
          onNext={handleNextMemory}
        />
      )}

      {/* Christmas Wish Modal */}
      {wishOpen && (
        <WishModal guest={guest} onClose={() => setWishOpen(false)} />
      )}
    </div>
  );
}
