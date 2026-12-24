import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import styles from './Christmas.module.css';

export interface OrnamentState {
  /** Normalized vertical progress: 0 = top offscreen, 1 = exact center */
  fallProgress: number;
  /** Glow / charge-up intensity: 0 = calm realistic, 1 = brilliant golden charge */
  charge: number;
  /** Overall opacity/visibility: 1 = visible, 0 = vanished into explosion */
  opacity: number;
  /** Gentle sway angle in radians */
  sway: number;
}

interface FallingOrnamentProps {
  stateRef: React.MutableRefObject<OrnamentState>;
  active: boolean;
}

/** Paint a luxurious ruby-emerald & champagne-gold filigree ornament texture */
function createOrnamentTextures(): {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  // Rich ruby-garnet base with subtle emerald-mahogany polar shading
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, '#3e0c18');
  baseGrad.addColorStop(0.22, '#7d1a2c');
  baseGrad.addColorStop(0.48, '#9f2438');
  baseGrad.addColorStop(0.75, '#761829');
  baseGrad.addColorStop(1, '#2d0810');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical satin glass striations
  for (let i = 0; i < 120; i++) {
    const x = (i / 120) * w;
    const alpha = 0.03 + 0.025 * Math.sin(i * 0.7);
    ctx.fillStyle = i % 2 === 0 ? `rgba(255, 244, 220, ${alpha})` : `rgba(10, 4, 6, ${alpha * 1.4})`;
    ctx.fillRect(x, 0, w / 160, h);
  }

  // Champagne-gold equatorial filigree bands
  const drawGoldBand = (y: number, thickness: number) => {
    const g = ctx.createLinearGradient(0, y - thickness, 0, y + thickness);
    g.addColorStop(0, '#8f6b24');
    g.addColorStop(0.32, '#fff4dc');
    g.addColorStop(0.55, '#e8c982');
    g.addColorStop(0.85, '#b68934');
    g.addColorStop(1, '#6f5016');
    ctx.fillStyle = g;
    ctx.fillRect(0, y - thickness / 2, w, thickness);
  };

  drawGoldBand(h * 0.5, 16);
  drawGoldBand(h * 0.44, 3);
  drawGoldBand(h * 0.56, 3);
  drawGoldBand(h * 0.16, 4);
  drawGoldBand(h * 0.84, 4);

  // Ornate scalloped diamond filigree along equator
  ctx.strokeStyle = '#f5dfa1';
  ctx.lineWidth = 2.5;
  ctx.fillStyle = '#fff4dc';
  const diamonds = 16;
  for (let i = 0; i < diamonds; i++) {
    const cx = ((i + 0.5) / diamonds) * w;
    const cy = h * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 42);
    ctx.quadraticCurveTo(cx + 22, cy - 22, cx + 32, cy);
    ctx.quadraticCurveTo(cx + 22, cy + 22, cx, cy + 42);
    ctx.quadraticCurveTo(cx - 22, cy + 22, cx - 32, cy);
    ctx.quadraticCurveTo(cx - 22, cy - 22, cx, cy - 42);
    ctx.stroke();

    // Central crystal jewel dot
    ctx.beginPath();
    ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Delicate 6-point snowflake motifs alternating above & below
    const drawMiniSnowflake = (sx: number, sy: number, r: number) => {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.strokeStyle = 'rgba(255, 244, 220, 0.85)';
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 6; k++) {
        ctx.save();
        ctx.rotate((Math.PI / 3) * k);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r);
        ctx.moveTo(0, -r * 0.58);
        ctx.lineTo(-r * 0.25, -r * 0.78);
        ctx.moveTo(0, -r * 0.58);
        ctx.lineTo(r * 0.25, -r * 0.78);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    };
    drawMiniSnowflake(cx, h * 0.31, i % 2 === 0 ? 18 : 11);
    drawMiniSnowflake(cx, h * 0.69, i % 2 === 0 ? 11 : 18);
  }

  // Scattered fine gold stardust
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = Math.random() * 1.9 + 0.5;
    ctx.fillStyle = `rgba(255, 244, 220, ${0.25 + Math.random() * 0.55})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Roughness & bump maps so gold filigree catches crisp specular reflections
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#282828'; // glossy blown glass
  rctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#5c5c5c';
  rctx.fillRect(0, h * 0.44 - 3, w, 6);
  rctx.fillRect(0, h * 0.5 - 8, w, 16);
  rctx.fillRect(0, h * 0.56 - 3, w, 6);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#e8e8e8';
  bctx.fillRect(0, h * 0.5 - 8, w, 16);
  bctx.fillRect(0, h * 0.44 - 2, w, 4);
  bctx.fillRect(0, h * 0.56 - 2, w, 4);

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);

  return { colorMap, roughnessMap, bumpMap };
}

/** Procedural luxury studio environment map for realistic glass & gold reflections */
function createStudioEnvTexture(renderer: THREE.WebGLRenderer): THREE.Texture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#103c32');
  bg.addColorStop(0.5, '#071c19');
  bg.addColorStop(1, '#04110f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Warm softbox studio reflections
  const softboxes = [
    { x: 110, y: 58, rx: 95, ry: 28, color: 'rgba(255, 244, 220, 0.96)' },
    { x: 370, y: 66, rx: 72, ry: 24, color: 'rgba(232, 201, 130, 0.88)' },
    { x: 250, y: 120, rx: 140, ry: 16, color: 'rgba(220, 232, 239, 0.52)' },
    { x: 60, y: 180, rx: 90, ry: 26, color: 'rgba(232, 201, 130, 0.48)' },
    { x: 440, y: 190, rx: 80, ry: 22, color: 'rgba(159, 36, 56, 0.55)' },
  ];

  softboxes.forEach((sb) => {
    const g = ctx.createRadialGradient(sb.x, sb.y, 4, sb.x, sb.y, sb.rx);
    g.addColorStop(0, sb.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.translate(sb.x, sb.y);
    ctx.scale(1, sb.ry / sb.rx);
    ctx.translate(-sb.x, -sb.y);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sb.x, sb.y, sb.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  const equirect = new THREE.CanvasTexture(c);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();

  return envRT.texture;
}

export default function FallingOrnament({ stateRef, active }: FallingOrnamentProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active || !hostRef.current) return;
    const container = hostRef.current;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envTex = createStudioEnvTexture(renderer);
    scene.environment = envTex;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0, 8.2);

    // Lighting rig
    const ambient = new THREE.AmbientLight('#dce8ef', 0.45);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#fff4dc', 2.8);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#e8c982', 2.2);
    rimLight.position.set(-5, 2, -4);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight('#dce8ef', 1.1);
    fillLight.position.set(-4, -3, 3);
    scene.add(fillLight);

    const chargePoint = new THREE.PointLight('#fff4dc', 0, 12, 2);
    chargePoint.position.set(0, 0, 1.8);
    scene.add(chargePoint);

    // Build realistic ornament group
    const group = new THREE.Group();
    scene.add(group);

    const { colorMap, roughnessMap, bumpMap } = createOrnamentTextures();
    const sphereGeo = new THREE.SphereGeometry(1.05, 64, 64);
    const sphereMat = new THREE.MeshPhysicalMaterial({
      map: colorMap,
      roughnessMap,
      bumpMap,
      bumpScale: 0.025,
      metalness: 0.42,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 1.0,
      emissive: new THREE.Color('#ffebc0'),
      emissiveIntensity: 0.08,
      transparent: true,
      opacity: 1,
    });
    const baubleMesh = new THREE.Mesh(sphereGeo, sphereMat);
    group.add(baubleMesh);

    // Sculpted gold collar + fluted crown cap
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#e8c982',
      metalness: 0.94,
      roughness: 0.2,
      emissive: new THREE.Color('#e8c982'),
      emissiveIntensity: 0.12,
      transparent: true,
      opacity: 1,
    });

    const collarGeo = new THREE.TorusGeometry(0.28, 0.045, 16, 36);
    collarGeo.rotateX(Math.PI / 2);
    const collarMesh = new THREE.Mesh(collarGeo, goldMat);
    collarMesh.position.y = 1.02;
    group.add(collarMesh);

    const capGeo = new THREE.CylinderGeometry(0.26, 0.31, 0.26, 20);
    const capMesh = new THREE.Mesh(capGeo, goldMat);
    capMesh.position.y = 1.13;
    group.add(capMesh);

    const ringGeo = new THREE.TorusGeometry(0.14, 0.024, 12, 32);
    const ringMesh = new THREE.Mesh(ringGeo, goldMat);
    ringMesh.position.y = 1.34;
    group.add(ringMesh);

    // Fine trailing golden thread extending upward
    const threadGeo = new THREE.CylinderGeometry(0.01, 0.01, 3.6, 8);
    const threadMat = new THREE.MeshBasicMaterial({
      color: '#f5dfa1',
      transparent: true,
      opacity: 0.55,
    });
    const threadMesh = new THREE.Mesh(threadGeo, threadMat);
    threadMesh.position.y = 3.16;
    group.add(threadMesh);

    // Subtle glowing core aura behind bauble as it charges
    const innerGlowGeo = new THREE.SphereGeometry(1.18, 32, 32);
    const innerGlowMat = new THREE.MeshBasicMaterial({
      color: '#fff4dc',
      transparent: true,
      opacity: 0,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerGlow = new THREE.Mesh(innerGlowGeo, innerGlowMat);
    group.add(innerGlow);

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    const startTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const elapsed = (now - startTime) * 0.001;
      const st = stateRef.current;

      // Responsive scale
      const isNarrow = (container.clientWidth || window.innerWidth) < 520;
      const baseScale = isNarrow ? 0.8 : 0.98;
      const chargeScale = 1 + st.charge * 0.14;
      group.scale.setScalar(baseScale * chargeScale);

      // Vertical path from above viewport down to center
      const startY = 5.4;
      const endY = 0;
      group.position.y = startY + (endY - startY) * st.fallProgress;

      // Natural spin & delicate pendulum sway
      group.rotation.y = elapsed * (0.95 + st.charge * 2.4);
      group.rotation.z = st.sway * Math.sin(elapsed * 2.1) * 0.12;
      group.rotation.x = 0.16 + Math.sin(elapsed * 1.4) * 0.05;

      // Moving key light shimmer across glass surface
      keyLight.position.x = 3.5 + Math.sin(elapsed * 1.5) * 1.8;
      keyLight.position.y = 4.5 + Math.cos(elapsed * 1.2) * 1.2;

      // Brightness charge-up
      sphereMat.emissiveIntensity = 0.08 + st.charge * 2.6;
      goldMat.emissiveIntensity = 0.12 + st.charge * 2.2;
      chargePoint.intensity = st.charge * 18;
      innerGlowMat.opacity = st.charge * 0.65;

      sphereMat.opacity = st.opacity;
      goldMat.opacity = st.opacity;
      threadMat.opacity = st.opacity * Math.max(0, 0.55 - st.charge * 0.5);

      group.visible = st.opacity > 0.01;
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      sphereGeo.dispose();
      sphereMat.dispose();
      collarGeo.dispose();
      capGeo.dispose();
      ringGeo.dispose();
      threadGeo.dispose();
      threadMat.dispose();
      innerGlowGeo.dispose();
      innerGlowMat.dispose();
      goldMat.dispose();
      colorMap.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [active, stateRef]);

  return <div ref={hostRef} className={styles.transitionCanvasLayer} aria-hidden="true" />;
}
