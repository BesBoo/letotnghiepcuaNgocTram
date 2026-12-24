import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ChristmasTransition from './ChristmasTransition';
import MemoryWonderland from './MemoryWonderland';
import { christmasAudio } from './ChristmasAudioController';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { fetchSupabaseMemories } from '../../lib/christmasStorage';
import type { Guest } from '../../lib/supabase';
import { CHRISTMAS_MEMORIES, type ChristmasMemory } from '../../data/christmasMemories';
import styles from './Christmas.module.css';

type Stage = 'blackout' | 'transition' | 'wonderland' | 'closed';

interface ChristmasExperienceProps {
  /** Personalized guest info (if opened via ?to=<slug>) */
  guest?: Guest;
  /** Delay (ms) on the dark opening backdrop before the ornament intro begins */
  introDelayMs?: number;
  /** Notifies parent when the fullscreen Christmas overlay is active vs closed */
  onActiveChange?: (active: boolean) => void;
}

function detectLowPerfDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const lowCores = typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4;
  const lowMem = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4;
  return lowCores || lowMem;
}

export default function ChristmasExperience({
  guest,
  introDelayMs = 2000,
  onActiveChange,
}: ChristmasExperienceProps) {
  const reducedMotion = useReducedMotion();
  const [stage, setStage] = useState<Stage>('blackout');
  const [muted, setMuted] = useState(false);
  const [lowPerf, setLowPerf] = useState<boolean>(() => detectLowPerfDevice());
  const [memories, setMemories] = useState<ChristmasMemory[]>(CHRISTMAS_MEMORIES);
  const hasSentOpenEmailRef = useRef(false);

  const isActive = stage !== 'closed';

  // Prefetch photos from Supabase `memories` storage bucket during blackout/intro
  // so they are ready instantaneously when entering Christmas Memory Wonderland.
  useEffect(() => {
    let cancelled = false;
    fetchSupabaseMemories('memories').then((remoteMemories) => {
      if (!cancelled && remoteMemories.length > 0) {
        setMemories(remoteMemories);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Inform App so original invitation stays hidden while Christmas experience is open
  useEffect(() => {
    onActiveChange?.(isActive);
  }, [isActive, onActiveChange]);

  // Initial dark opening moment -> auto-launch Christmas intro after 2 seconds
  useEffect(() => {
    if (stage !== 'blackout') return;
    const timer = window.setTimeout(() => {
      setStage('transition');
    }, introDelayMs);
    return () => window.clearTimeout(timer);
  }, [stage, introDelayMs]);

  // Lock background page scroll while Christmas overlay is visible
  useEffect(() => {
    if (!isActive) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isActive]);

  // Clean up procedural audio context on unmount
  useEffect(() => {
    return () => {
      christmasAudio.dispose();
    };
  }, []);

  const handleEnterWonderland = useCallback(() => {
    christmasAudio.unlock();
    setStage('wonderland');

    // Notify ONLY tranduyduc9679@gmail.com once per visit when "Discover Our Memories" is clicked
    if (!hasSentOpenEmailRef.current) {
      hasSentOpenEmailRef.current = true;
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
      const screenInfo =
        typeof window !== 'undefined' ? `${window.innerWidth}×${window.innerHeight}` : '';
      const device = `${isMobile ? 'Mobile' : 'Desktop'}${screenInfo ? ` (${screenInfo})` : ''}`;

      void fetch('/api/christmas-open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          guestName: guest?.name || '',
          slug: guest?.slug || '',
          pageUrl: typeof window !== 'undefined' ? window.location.href : '',
          device,
        }),
      }).catch(() => {
        // Silent fail so the user experience is never interrupted
      });
    }
  }, [guest?.name, guest?.slug]);

  const handleReplayIntro = useCallback(() => {
    christmasAudio.unlock();
    setStage('transition');
  }, []);

  const handleBackToInvitation = useCallback(() => {
    setStage('closed');
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = christmasAudio.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleToggleLowPerf = useCallback(() => {
    setLowPerf((prev) => !prev);
  }, []);

  if (!isActive) return null;

  const overlay = (
    <div className={styles.christmasBackdropBase}>
      {stage === 'blackout' && (
        <div
          className={styles.blackoutScreen}
          role="status"
          aria-label="Đang chuẩn bị món quà Giáng Sinh"
        >
          <span className={styles.blackoutPulseDot} aria-hidden="true" />
        </div>
      )}

      {stage === 'transition' && (
        <ChristmasTransition
          muted={muted}
          reducedMotion={reducedMotion}
          lowPerf={lowPerf}
          onToggleMute={handleToggleMute}
          onEnterWonderland={handleEnterWonderland}
          onBackToInvitation={handleBackToInvitation}
        />
      )}

      {stage === 'wonderland' && (
        <MemoryWonderland
          guest={guest}
          memories={memories}
          muted={muted}
          reducedMotion={reducedMotion}
          lowPerf={lowPerf}
          onToggleLowPerf={handleToggleLowPerf}
          onToggleMute={handleToggleMute}
          onReplayIntro={handleReplayIntro}
          onBackToInvitation={handleBackToInvitation}
        />
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(overlay, document.body) : null;
}
