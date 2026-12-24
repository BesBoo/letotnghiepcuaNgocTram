import { useEffect, useRef } from 'react';
import { useDocumentVisibility } from '../../hooks/useDocumentVisibility';
import styles from './Christmas.module.css';

interface SnowParticlesProps {
  active?: boolean;
  /** Multiplier for particle count (0.4 - 1.2) */
  density?: number;
  reducedMotion?: boolean;
}

interface Flake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftX: number;
  swayAmp: number;
  swaySpeed: number;
  swayPhase: number;
  opacity: number;
  layer: 0 | 1 | 2;
  isGold: boolean;
}

interface Star {
  x: number;
  y: number;
  radius: number;
  phase: number;
  speed: number;
  gold: boolean;
}

export default function SnowParticles({
  active = true,
  density = 1,
  reducedMotion = false,
}: SnowParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isTabVisible = useDocumentVisibility();

  useEffect(() => {
    if (!active || !isTabVisible || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.8);
    let width = canvas.clientWidth || window.innerWidth;
    let height = canvas.clientHeight || window.innerHeight;

    const resize = () => {
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const baseFlakes = width < 768 ? 70 : 128;
    const flakeCount = Math.max(24, Math.floor(baseFlakes * density * (reducedMotion ? 0.45 : 1)));
    const starCount = Math.max(18, Math.floor((width < 768 ? 36 : 70) * density));

    const flakes: Flake[] = Array.from({ length: flakeCount }, (_, i) => {
      const layer = (i % 3) as 0 | 1 | 2; // 0 = far, 1 = mid, 2 = near bokeh
      const isGold = Math.random() < (layer === 1 ? 0.28 : 0.16);
      const radius =
        layer === 0
          ? 0.9 + Math.random() * 1.1
          : layer === 1
            ? 1.5 + Math.random() * 1.8
            : 2.6 + Math.random() * 3.0;
      const speedY =
        layer === 0
          ? 12 + Math.random() * 14
          : layer === 1
            ? 24 + Math.random() * 20
            : 38 + Math.random() * 28;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius,
        speedY: isGold ? speedY * 0.45 : speedY,
        driftX: (Math.random() - 0.5) * (isGold ? 8 : 12),
        swayAmp: 0.35 + Math.random() * 0.9,
        swaySpeed: 0.45 + Math.random() * 0.9,
        swayPhase: Math.random() * Math.PI * 2,
        opacity:
          layer === 0
            ? 0.22 + Math.random() * 0.25
            : layer === 1
              ? 0.42 + Math.random() * 0.34
              : 0.24 + Math.random() * 0.28,
        layer,
        isGold,
      };
    });

    const stars: Star[] = Array.from({ length: starCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.88,
      radius: 0.6 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      speed: 1.0 + Math.random() * 2.2,
      gold: Math.random() < 0.45,
    }));

    // Pre-render soft bokeh sprites for fast compositing
    const createDotSprite = (inner: string, mid: string) => {
      const s = 32;
      const c = document.createElement('canvas');
      c.width = s;
      c.height = s;
      const gctx = c.getContext('2d')!;
      const g = gctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, inner);
      g.addColorStop(0.45, mid);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      gctx.fillStyle = g;
      gctx.fillRect(0, 0, s, s);
      return c;
    };

    const snowSprite = createDotSprite('rgba(255,255,255,0.95)', 'rgba(220,232,239,0.45)');
    const goldSprite = createDotSprite('rgba(255,244,220,0.98)', 'rgba(232,201,130,0.42)');

    window.addEventListener('resize', resize);

    let rafId = 0;
    let last = performance.now();
    const start = last;

    const render = (now: number) => {
      const dt = Math.min((now - last) * 0.001, 0.05);
      last = now;
      const elapsed = (now - start) * 0.001;

      ctx.clearRect(0, 0, width, height);

      // 1. Twinkling distant stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const twinkle = reducedMotion ? 0.55 : 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(s.phase + elapsed * s.speed));
        ctx.globalAlpha = twinkle * 0.78;
        ctx.fillStyle = s.gold ? '#E8C982' : '#DCE8EF';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Parallax falling snow & floating golden dust
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        if (!reducedMotion) {
          const sway = Math.sin(f.swayPhase + elapsed * f.swaySpeed) * f.swayAmp;
          f.y += f.isGold ? -f.speedY * 0.35 * dt + Math.cos(elapsed * 0.7 + i) * 5 * dt : f.speedY * dt;
          f.x += (f.driftX + sway * 14) * dt;

          if (f.y > height + 16) {
            f.y = -12;
            f.x = Math.random() * width;
          } else if (f.y < -20) {
            f.y = height + 14;
            f.x = Math.random() * width;
          }
          if (f.x > width + 16) f.x = -12;
          if (f.x < -16) f.x = width + 12;
        }

        const sprite = f.isGold ? goldSprite : snowSprite;
        const size = f.radius * (f.layer === 2 ? 3.2 : 2.5);
        const pulse = f.isGold ? 0.65 + 0.35 * Math.sin(elapsed * 2.2 + f.swayPhase) : 1;
        ctx.globalAlpha = f.opacity * pulse;
        ctx.drawImage(sprite, f.x - size / 2, f.y - size / 2, size, size);
      }

      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active, density, reducedMotion, isTabVisible]);

  return <canvas ref={canvasRef} className={styles.snowCanvas} aria-hidden="true" />;
}
