import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Volume2, VolumeX, ArrowLeft } from 'lucide-react';
import FallingOrnament, { type OrnamentState } from './FallingOrnament';
import LightExplosion from './LightExplosion';
import SnowParticles from './SnowParticles';
import ChristmasBackground from './ChristmasBackground';
import { christmasAudio } from './ChristmasAudioController';
import { CHRISTMAS_CONFIG } from '../../data/christmasMemories';
import styles from './Christmas.module.css';

interface ChristmasTransitionProps {
  muted: boolean;
  reducedMotion: boolean;
  lowPerf: boolean;
  onToggleMute: () => void;
  onEnterWonderland: () => void;
  onBackToInvitation: () => void;
}

export default function ChristmasTransition({
  muted,
  reducedMotion,
  lowPerf,
  onToggleMute,
  onEnterWonderland,
  onBackToInvitation,
}: ChristmasTransitionProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const haloRef = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const revealRef = useRef<HTMLDivElement>(null);
  const ornamentStateRef = useRef<OrnamentState>({
    fallProgress: 0,
    charge: 0,
    opacity: 1,
    sway: 1,
  });

  const [explosionKey, setExplosionKey] = useState(0);
  const [revealInteractive, setRevealInteractive] = useState(reducedMotion);
  const [showSnow, setShowSnow] = useState(reducedMotion);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    const st = ornamentStateRef.current;
    st.fallProgress = 0;
    st.charge = 0;
    st.opacity = reducedMotion ? 0 : 1;
    st.sway = 1;

    if (revealRef.current) {
      gsap.set(revealRef.current.children, { opacity: 0, y: 24 });
    }

    if (reducedMotion) {
      if (revealRef.current) {
        gsap.to(revealRef.current.children, {
          opacity: 1,
          y: 0,
          duration: 0.7,
          stagger: 0.12,
          ease: 'power2.out',
        });
      }
      return;
    }

    christmasAudio.playOrnamentChime();

    const tl = gsap.timeline();
    timelineRef.current = tl;

    // 1. Ornament falls gracefully from top to center
    tl.to(st, {
      fallProgress: 1,
      duration: 2.35,
      ease: 'power2.inOut',
    });

    // 2. Sway settles while pausing briefly at the center
    tl.to(
      st,
      {
        sway: 0.15,
        duration: 0.85,
        ease: 'power2.out',
      },
      1.85
    );

    // 3. Gradual luminous champagne-gold charge-up + brief anticipation pulse
    tl.to(
      st,
      {
        charge: 0.72,
        duration: 0.85,
        ease: 'power2.in',
      },
      2.3
    ).to(
      st,
      {
        charge: 1.0,
        duration: 0.22,
        ease: 'power4.in',
      },
      3.15
    );

    if (haloRef.current) {
      tl.fromTo(
        haloRef.current,
        { opacity: 0, scale: 0.3 },
        { opacity: 0.96, scale: 1.9, duration: 0.88, ease: 'power2.in' },
        2.3
      ).to(
        haloRef.current,
        { scale: 1.15, opacity: 1, duration: 0.19, ease: 'power3.in' },
        3.18
      );
    }

    // 4. EXPLOSION! Cinematic impact shake + Flash + multi-wave sparkle burst
    tl.add(() => {
      st.opacity = 0;
      setExplosionKey((k) => k + 1);
      setShowSnow(true);
      christmasAudio.playExplosionSparkle();
    }, 3.35);

    if (containerRef.current) {
      tl.fromTo(
        containerRef.current,
        { scale: 1.028, x: 0, y: 0 },
        {
          keyframes: [
            { x: -5, y: 3, scale: 1.02, duration: 0.05 },
            { x: 5, y: -3, scale: 1.012, duration: 0.05 },
            { x: -3, y: -2, scale: 1.006, duration: 0.05 },
            { x: 2, y: 2, scale: 1.002, duration: 0.06 },
            { x: 0, y: 0, scale: 1, duration: 0.22 },
          ],
          ease: 'power2.out',
        },
        3.35
      );
    }

    if (haloRef.current) {
      tl.to(
        haloRef.current,
        { opacity: 0, scale: 4.8, duration: 1.05, ease: 'power3.out' },
        3.35
      );
    }

    if (flashRef.current) {
      tl.fromTo(
        flashRef.current,
        { opacity: 0 },
        { opacity: 0.96, duration: 0.12, ease: 'power2.out' },
        3.35
      ).to(
        flashRef.current,
        { opacity: 0, duration: 1.45, ease: 'power3.out' },
        3.47
      );
    }

    // 5. Reveal poetic surprise message & Discover CTA
    if (revealRef.current) {
      tl.to(
        revealRef.current.children,
        {
          opacity: 1,
          y: 0,
          duration: 0.95,
          stagger: 0.22,
          ease: 'power3.out',
        },
        4.15
      );
    }

    tl.add(() => {
      setRevealInteractive(true);
    }, 4.5);

    return () => {
      tl.kill();
    };
  }, [reducedMotion]);

  const handleSkip = () => {
    if (timelineRef.current) {
      timelineRef.current.kill();
    }
    ornamentStateRef.current.opacity = 0;
    if (haloRef.current) gsap.set(haloRef.current, { opacity: 0 });
    if (flashRef.current) gsap.set(flashRef.current, { opacity: 0 });
    setShowSnow(true);
    setRevealInteractive(true);
    if (revealRef.current) {
      gsap.to(revealRef.current.children, {
        opacity: 1,
        y: 0,
        duration: 0.45,
        stagger: 0.08,
        ease: 'power2.out',
      });
    }
  };

  const handleDiscoverClick = () => {
    christmasAudio.unlock();
    christmasAudio.playPortalEnter();
    onEnterWonderland();
  };

  return (
    <div ref={containerRef} className={styles.fullscreenStage} role="dialog" aria-modal="true" aria-label="Christmas Surprise">
      {/* Dark Emerald Luxury Backdrop */}
      <ChristmasBackground minimal={!showSnow} />

      {/* Gentle Winter Snowfall appears right after explosion */}
      {showSnow && (
        <SnowParticles
          active={true}
          density={lowPerf ? 0.55 : 0.95}
          reducedMotion={reducedMotion}
        />
      )}

      {/* Top Navigation Controls */}
      <div className={styles.topLeftControls}>
        <button
          type="button"
          className={styles.glassControlBtn}
          onClick={onBackToInvitation}
          aria-label="Quay lại thiệp tốt nghiệp"
        >
          <ArrowLeft size={16} />
          <span className={styles.controlBtnLabel}>Quay lại</span>
        </button>
      </div>

      <div className={styles.topRightControls}>
        <button
          type="button"
          className={styles.glassControlBtn}
          onClick={onToggleMute}
          aria-label={muted ? 'Bật hiệu ứng âm thanh Giáng Sinh' : 'Tắt hiệu ứng âm thanh Giáng Sinh'}
        >
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          <span className={styles.controlBtnLabel}>{muted ? 'Âm thanh tắt' : 'Chime bật'}</span>
        </button>
      </div>

      {/* Charging Halo */}
      <div ref={haloRef} className={styles.transitionOrnamentHalo} aria-hidden="true" />

      {/* 3D Realistic Falling Ornament */}
      {!reducedMotion && <FallingOrnament stateRef={ornamentStateRef} active={explosionKey === 0} />}

      {/* Golden-White Particle Explosion Layer */}
      <LightExplosion
        triggerKey={explosionKey}
        reducedMotion={reducedMotion}
        lowPerf={lowPerf}
      />

      {/* Cinematic Peak Flash */}
      <div ref={flashRef} className={styles.transitionFlash} aria-hidden="true" />

      {/* Post-Explosion Copy & CTA */}
      <div
        ref={revealRef}
        className={`${styles.transitionReveal} ${
          revealInteractive ? styles.transitionRevealInteractive : ''
        }`}
      >
        <p className={styles.transitionEyebrow}>{CHRISTMAS_CONFIG.transitionEyebrow}</p>
        <h2 className={styles.transitionTitle}>{CHRISTMAS_CONFIG.transitionTitle}</h2>
        <p className={styles.transitionMessage}>{CHRISTMAS_CONFIG.transitionMessage}</p>
        <div>
          <button
            type="button"
            className={styles.luxuryButton}
            onClick={handleDiscoverClick}
          >
            {CHRISTMAS_CONFIG.transitionButton}
          </button>
          <p className={styles.transitionBtnSub}>{CHRISTMAS_CONFIG.transitionSubtitle}</p>
        </div>
      </div>

      {/* Subtle Skip Button while animation is playing */}
      {!revealInteractive && (
        <button type="button" className={styles.skipButton} onClick={handleSkip}>
          Skip Intro
        </button>
      )}
    </div>
  );
}
