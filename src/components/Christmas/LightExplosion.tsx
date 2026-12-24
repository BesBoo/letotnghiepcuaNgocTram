import { useEffect, useRef } from 'react';
import styles from './Christmas.module.css';

interface LightExplosionProps {
  /** Incremented whenever a new explosion burst should fire */
  triggerKey: number;
  reducedMotion?: boolean;
  lowPerf?: boolean;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  colorIndex: number;
  twinklePhase: number;
  twinkleSpeed: number;
  kind: 'orb' | 'spark' | 'flake' | 'star' | 'glitter';
  rotation: number;
  vRot: number;
  drag: number;
  gravity: number;
  delay: number;
  swayPhase: number;
  swayAmp: number;
  flutterSpeed: number;
}

interface LightRing {
  radius: number;
  maxRadius: number;
  alpha: number;
  width: number;
  color: string;
  delay: number;
  dashed?: boolean;
}

const PALETTE = [
  '#FFF4DC', // Warm Ivory
  '#E8C982', // Champagne Gold
  '#FFFFFF', // Pure Crystal White
  '#DCE8EF', // Crystal Silver
  '#F9E4A6', // Bright Star Gold
  '#D9586E', // Subtle Ruby Spark
];

function buildGlowSprite(color: string): HTMLCanvasElement {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.2, color);
  g.addColorStop(0.5, `${color}58`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function buildDiamondStarSprite(color: string): HTMLCanvasElement {
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;

  // Soft core halo
  const glow = ctx.createRadialGradient(half, half, 0, half, half, half * 0.55);
  glow.addColorStop(0, '#FFFFFF');
  glow.addColorStop(0.28, `${color}CC`);
  glow.addColorStop(0.65, `${color}22`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Crisp 4-point diamond rays
  const drawRay = (angle: number, len: number, thick: number) => {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.36, `${color}88`);
    g.addColorStop(0.5, '#FFFFFF');
    g.addColorStop(0.64, `${color}88`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -thick, len, 0);
    ctx.quadraticCurveTo(0, thick, -len, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawRay(0, half * 0.96, 3.2);
  drawRay(Math.PI / 2, half * 0.96, 3.2);
  drawRay(Math.PI / 4, half * 0.45, 1.8);
  drawRay(-Math.PI / 4, half * 0.45, 1.8);

  return c;
}

function drawGeometricFlake(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    ctx.moveTo(0, 0);
    ctx.lineTo(cos * r, sin * r);
    const bx = cos * r * 0.6;
    const by = sin * r * 0.6;
    const sideLen = r * 0.28;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(angle + 0.7) * sideLen, by + Math.sin(angle + 0.7) * sideLen);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(angle - 0.7) * sideLen, by + Math.sin(angle - 0.7) * sideLen);
  }
  ctx.stroke();
}

export default function LightExplosion({
  triggerKey,
  reducedMotion = false,
  lowPerf = false,
}: LightExplosionProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (triggerKey <= 0 || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = canvas.clientWidth || window.innerWidth;
    let height = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = width * 0.5;
    const cy = height * 0.5;
    const maxDim = Math.max(width, height);

    const glowSprites = PALETTE.map(buildGlowSprite);
    const starSprites = PALETTE.map(buildDiamondStarSprite);
    const particles: BurstParticle[] = [];

    const isMobile = width < 768;
    const wave1Count = reducedMotion ? 180 : lowPerf ? 720 : isMobile ? 1200 : 2200;
    const starBurstCount = reducedMotion ? 24 : lowPerf ? 90 : isMobile ? 140 : 240;
    const glitterCount = reducedMotion ? 30 : lowPerf ? 110 : isMobile ? 190 : 320;
    const flakeCount = reducedMotion ? 20 : lowPerf ? 48 : isMobile ? 68 : 96;

    const pickColorIndex = () => {
      const r = Math.random();
      if (r < 0.34) return 0; // Warm Ivory
      if (r < 0.62) return 1; // Champagne Gold
      if (r < 0.78) return 2; // Pure White
      if (r < 0.89) return 3; // Crystal Silver
      if (r < 0.96) return 4; // Bright Star Gold
      return 5; // Ruby glint
    };

    // 1. Primary supernova burst (4 velocity shells for cinematic depth)
    for (let i = 0; i < wave1Count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const shell = Math.random();
      let speed: number;
      if (shell < 0.22) {
        speed = 40 + Math.random() * 145; // luminous inner dust core
      } else if (shell < 0.64) {
        speed = 190 + Math.random() * 440; // dense champagne cloud
      } else if (shell < 0.88) {
        speed = 460 + Math.random() * 640; // supersonic glittering needles
      } else {
        speed = 780 + Math.random() * 620; // long dramatic outer comet streaks
      }

      const isSpark = shell > 0.56 && Math.random() < 0.68;
      particles.push({
        x: cx + (Math.random() - 0.5) * 14,
        y: cy + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: isSpark ? 2.1 + Math.random() * 4.2 : 2.6 + Math.random() * 10.5,
        life: 0,
        maxLife: isSpark ? 1.25 + Math.random() * 1.55 : 2.8 + Math.random() * 3.6,
        colorIndex: pickColorIndex(),
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 6 + Math.random() * 12,
        kind: isSpark ? 'spark' : 'orb',
        rotation: angle,
        vRot: 0,
        drag: isSpark ? 0.956 : 0.97 + Math.random() * 0.015,
        gravity: isSpark ? 30 : 14 + Math.random() * 22,
        delay: Math.random() * 0.04,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: 0,
        flutterSpeed: 0,
      });
    }

    // 2. Secondary Crown Firework Wave: Rotating 4-point Diamond Stars!
    for (let i = 0; i < starBurstCount; i++) {
      const isCrownRing = i < starBurstCount * 0.55;
      const angle = isCrownRing
        ? (i / (starBurstCount * 0.55)) * Math.PI * 2 + (Math.random() - 0.5) * 0.14
        : Math.random() * Math.PI * 2;
      const speed = isCrownRing
        ? 280 + Math.random() * 240
        : 90 + Math.random() * 580;

      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 10 + Math.random() * 18,
        life: 0,
        maxLife: 2.2 + Math.random() * 3.4,
        colorIndex: pickColorIndex(),
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 8 + Math.random() * 14,
        kind: 'star',
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 1.4,
        drag: 0.962 + Math.random() * 0.014,
        gravity: 20 + Math.random() * 22,
        delay: isCrownRing ? 0.22 + Math.random() * 0.08 : 0.02 + Math.random() * 0.55,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: 12 + Math.random() * 18,
        flutterSpeed: 1 + Math.random() * 2,
      });
    }

    // 3. Tumbling Luxury Gold & Silver Glitter Confetti cascading gently afterward
    for (let i = 0; i < glitterCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 110 + Math.random() * 540;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 65,
        size: 2.2 + Math.random() * 4.4,
        life: 0,
        maxLife: 3.6 + Math.random() * 3.2,
        colorIndex: i % 3 === 0 ? 3 : i % 3 === 1 ? 1 : 4,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 9 + Math.random() * 15,
        kind: 'glitter',
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 7.5,
        drag: 0.958,
        gravity: 48 + Math.random() * 32,
        delay: 0.1 + Math.random() * 0.45,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: 22 + Math.random() * 34,
        flutterSpeed: 2.2 + Math.random() * 2.5,
      });
    }

    // 4. Crystalline snowflakes hurled from epicenter
    for (let i = 0; i < flakeCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 140 + Math.random() * 420;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 45,
        size: 5 + Math.random() * 12,
        life: 0,
        maxLife: 3.6 + Math.random() * 2.9,
        colorIndex: i % 2 === 0 ? 3 : 0,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 4 + Math.random() * 6,
        kind: 'flake',
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 3.8,
        drag: 0.962,
        gravity: 30,
        delay: Math.random() * 0.18,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: 15,
        flutterSpeed: 1.5,
      });
    }

    // 5. Four layered expanding shockwave rings (including a delicate sparkle-dot ring)
    const rings: LightRing[] = [
      { radius: 22, maxRadius: maxDim * 0.88, alpha: 0.98, width: 14, color: '#FFF4DC', delay: 0 },
      { radius: 12, maxRadius: maxDim * 0.72, alpha: 0.85, width: 5, color: '#E8C982', delay: 0.09 },
      { radius: 6, maxRadius: maxDim * 0.58, alpha: 0.7, width: 3, color: '#DCE8EF', delay: 0.18, dashed: true },
      { radius: 2, maxRadius: maxDim * 0.48, alpha: 0.65, width: 2.5, color: '#F9E4A6', delay: 0.28 },
    ];

    // 6. Rich layered volumetric rays (wide warm shafts + razor crystal beams)
    const rayCount = 36;
    const rays = Array.from({ length: rayCount }, (_, i) => {
      const razor = i % 2 === 1;
      return {
        angle: (i / rayCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.12,
        width: razor ? 0.009 + Math.random() * 0.014 : 0.028 + Math.random() * 0.052,
        length: maxDim * (razor ? 0.56 + Math.random() * 0.44 : 0.48 + Math.random() * 0.4),
        speed: (Math.random() - 0.5) * 0.09,
        razor,
      };
    });

    // Subtle cinema lens-flare ghost orbs drifting along diagonal axis
    const ghosts = [
      { dist: -0.32, r: 42, color: 'rgba(232,201,130,0.22)' },
      { dist: -0.18, r: 22, color: 'rgba(220,232,239,0.26)' },
      { dist: 0.22, r: 30, color: 'rgba(255,244,220,0.22)' },
      { dist: 0.42, r: 58, color: 'rgba(217,88,110,0.16)' },
    ];

    const handleResize = () => {
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;
      const elapsed = (now - startTime) * 0.001;

      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      // A. Volumetric Golden & Silver God-Rays
      if (elapsed < 4.2) {
        const rayAlpha = Math.max(0, 1 - elapsed / 4.2);
        const fadeIn = Math.min(1, elapsed / 0.12);
        const baseA = fadeIn * rayAlpha * rayAlpha;

        ctx.save();
        ctx.translate(cx, cy);
        rays.forEach((ray) => {
          const a = ray.angle + ray.speed * elapsed;
          const intensity = ray.razor ? baseA * 0.34 : baseA * 0.2;
          const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, ray.length);
          grad.addColorStop(0, `rgba(255, 248, 232, ${intensity * 1.45})`);
          grad.addColorStop(0.36, `rgba(232, 201, 130, ${intensity * 0.72})`);
          grad.addColorStop(0.7, `rgba(220, 232, 239, ${intensity * 0.22})`);
          grad.addColorStop(1, 'rgba(232, 201, 130, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, ray.length, a - ray.width, a + ray.width);
          ctx.closePath();
          ctx.fill();
        });
        ctx.restore();
      }

      // B. Dual Anamorphic Lens Flare & Ghost Bokeh
      if (elapsed < 2.8) {
        const flareAlpha = Math.max(0, 1 - elapsed / 2.8);
        const easeAlpha = flareAlpha * flareAlpha;

        // Primary horizontal champagne-silver cinema streak
        const streakW = maxDim * (0.55 + elapsed * 0.22);
        const hGrad = ctx.createLinearGradient(cx - streakW, cy, cx + streakW, cy);
        hGrad.addColorStop(0, 'rgba(232,201,130,0)');
        hGrad.addColorStop(0.3, `rgba(232,201,130,${easeAlpha * 0.32})`);
        hGrad.addColorStop(0.46, `rgba(255,244,220,${easeAlpha * 0.75})`);
        hGrad.addColorStop(0.5, `rgba(255,255,255,${easeAlpha * 0.96})`);
        hGrad.addColorStop(0.54, `rgba(220,232,239,${easeAlpha * 0.75})`);
        hGrad.addColorStop(0.7, `rgba(220,232,239,${easeAlpha * 0.3})`);
        hGrad.addColorStop(1, 'rgba(220,232,239,0)');
        ctx.fillStyle = hGrad;
        ctx.fillRect(cx - streakW, cy - 2 - easeAlpha * 7, streakW * 2, 4 + easeAlpha * 14);

        // Subtle secondary cross diagonal flare
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.42);
        const dW = maxDim * 0.42;
        const dGrad = ctx.createLinearGradient(-dW, 0, dW, 0);
        dGrad.addColorStop(0, 'rgba(255,244,220,0)');
        dGrad.addColorStop(0.42, `rgba(232,201,130,${easeAlpha * 0.22})`);
        dGrad.addColorStop(0.5, `rgba(255,255,255,${easeAlpha * 0.65})`);
        dGrad.addColorStop(0.58, `rgba(217,88,110,${easeAlpha * 0.16})`);
        dGrad.addColorStop(1, 'rgba(220,232,239,0)');
        ctx.fillStyle = dGrad;
        ctx.fillRect(-dW, -2.5, dW * 2, 5);

        // Lens flare ghost rings
        ghosts.forEach((gh) => {
          const gx = gh.dist * maxDim * (0.48 + elapsed * 0.08);
          const gGrad = ctx.createRadialGradient(gx, 0, gh.r * 0.1, gx, 0, gh.r);
          gGrad.addColorStop(0, gh.color);
          gGrad.addColorStop(0.75, gh.color);
          gGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = easeAlpha * 0.9;
          ctx.fillStyle = gGrad;
          ctx.beginPath();
          ctx.arc(gx, 0, gh.r, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
        ctx.restore();

        // Central blinding supernova core flare
        const coreR = 210 + elapsed * 180;
        const coreGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, coreR);
        coreGrad.addColorStop(0, `rgba(255,255,255,${easeAlpha * 0.88})`);
        coreGrad.addColorStop(0.26, `rgba(255,244,220,${easeAlpha * 0.48})`);
        coreGrad.addColorStop(0.6, `rgba(232,201,130,${easeAlpha * 0.15})`);
        coreGrad.addColorStop(1, 'rgba(232,201,130,0)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
        ctx.fill();
      }

      // C. Expanding Golden & Sparkling Shockwave Rings
      rings.forEach((ring) => {
        const t = elapsed - ring.delay;
        if (t <= 0 || t > 2.5) return;
        const p = 1 - Math.pow(1 - Math.min(1, t / 2.15), 3);
        const r = ring.radius + ring.maxRadius * p;
        const a = Math.max(0, (1 - p) * ring.alpha);

        ctx.save();
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = a * 0.78;
        ctx.lineWidth = Math.max(1, ring.width * (1 - p * 0.82));
        if (ring.dashed) {
          ctx.setLineDash([4, 18]);
          ctx.lineCap = 'round';
        }
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // D. Update & render all multi-layer particles
      let aliveCount = 0;
      const frameDragFactor = dt * 60;

      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        if (elapsed < pt.delay) {
          aliveCount++;
          continue;
        }
        pt.life += dt;
        if (pt.life >= pt.maxLife) continue;
        aliveCount++;

        const drag = Math.pow(pt.drag, frameDragFactor);
        pt.vx *= drag;
        pt.vy = pt.vy * drag + pt.gravity * dt;
        const swayOffset = pt.swayAmp > 0 ? Math.sin(pt.swayPhase + elapsed * pt.flutterSpeed) * pt.swayAmp * dt : 0;
        pt.x += pt.vx * dt + swayOffset;
        pt.y += pt.vy * dt;

        const lifeRatio = pt.life / pt.maxLife;
        const fade = lifeRatio < 0.08 ? lifeRatio / 0.08 : Math.pow(1 - (lifeRatio - 0.08) / 0.92, 1.38);
        const strobe = 0.55 + 0.45 * Math.sin(pt.twinklePhase + elapsed * pt.twinkleSpeed);
        const alpha = Math.max(0, fade * (pt.kind === 'star' || pt.kind === 'glitter' ? strobe * strobe + 0.18 : strobe));

        if (pt.kind === 'orb') {
          const sprite = glowSprites[pt.colorIndex];
          const s = pt.size * (1 + lifeRatio * 0.28);
          ctx.globalAlpha = Math.min(1, alpha * 0.9);
          ctx.drawImage(sprite, pt.x - s, pt.y - s, s * 2, s * 2);
        } else if (pt.kind === 'spark') {
          const len = Math.hypot(pt.vx, pt.vy) * 0.05 + 5;
          const ang = Math.atan2(pt.vy, pt.vx);
          ctx.globalAlpha = Math.min(1, alpha * 0.94);
          ctx.strokeStyle = PALETTE[pt.colorIndex];
          ctx.lineWidth = Math.max(1, pt.size * 0.48);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(pt.x - Math.cos(ang) * len, pt.y - Math.sin(ang) * len);
          ctx.stroke();
        } else if (pt.kind === 'star') {
          pt.rotation += pt.vRot * dt;
          const s = pt.size * (0.85 + 0.45 * strobe);
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rotation);
          ctx.globalAlpha = Math.min(1, alpha);
          const sprite = starSprites[pt.colorIndex];
          ctx.drawImage(sprite, -s, -s, s * 2, s * 2);
          ctx.restore();
        } else if (pt.kind === 'glitter') {
          pt.rotation += pt.vRot * dt;
          const flip = Math.max(0.18, Math.abs(Math.cos(pt.swayPhase + elapsed * pt.flutterSpeed * 2.4)));
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rotation);
          ctx.scale(1, flip);
          ctx.globalAlpha = Math.min(1, alpha * 0.96);
          ctx.fillStyle = PALETTE[pt.colorIndex];
          ctx.fillRect(-pt.size, -pt.size * 0.55, pt.size * 2, pt.size * 1.1);
          ctx.restore();
        } else {
          pt.rotation += pt.vRot * dt;
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rotation);
          ctx.globalAlpha = Math.min(1, alpha * 0.88);
          ctx.strokeStyle = PALETTE[pt.colorIndex];
          ctx.lineWidth = 1.3;
          drawGeometricFlake(ctx, pt.size);
          ctx.restore();
        }
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      if (aliveCount > 0 || elapsed < 4.5) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [triggerKey, reducedMotion, lowPerf]);

  return <canvas ref={canvasRef} className={styles.transitionCanvasLayer} aria-hidden="true" />;
}
