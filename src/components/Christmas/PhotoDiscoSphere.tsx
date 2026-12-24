import { useEffect, useMemo, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import * as THREE from 'three';
import {
  buildSphereMemorySlots,
  CHRISTMAS_CONFIG,
  type ChristmasMemory,
} from '../../data/christmasMemories';
import { useDocumentVisibility } from '../../hooks/useDocumentVisibility';
import styles from './Christmas.module.css';

export interface PhotoDiscoSphereHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
}

interface PhotoDiscoSphereProps {
  memories: ChristmasMemory[];
  /** Pause / gently slow down sphere rotation while a photo is enlarged */
  paused: boolean;
  /** Currently selected memory id for subtle highlight ring */
  selectedMemoryId?: string | null;
  reducedMotion: boolean;
  lowPerf: boolean;
  onSelectMemory: (memory: ChristmasMemory) => void;
}

interface TileRecord {
  index: number;
  memory: ChristmasMemory;
  group: THREE.Group;
  photoMesh: THREE.Mesh;
  photoMat: THREE.MeshStandardMaterial;
  bezelMesh: THREE.Mesh;
  bezelMat: THREE.MeshStandardMaterial;
  normal: THREE.Vector3;
  sparklePhase: number;
  sparkleSpeed: number;
  baseScale: number;
  currentScale: number;
  loadedSrc: string | null;
}

/** Generate a refined emerald-and-gold snowflake placeholder texture */
function createPlaceholderTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, '#164b3e');
  g.addColorStop(0.55, '#0b2922');
  g.addColorStop(1, '#071c19');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(232, 201, 130, 0.36)';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, size - 24, size - 24);

  // Center delicate 6-point snowflake
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = 'rgba(232, 201, 130, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((Math.PI / 3) * i);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -44);
    ctx.moveTo(0, -24);
    ctx.lineTo(-12, -34);
    ctx.moveTo(0, -24);
    ctx.lineTo(12, -34);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Build a soft metallic studio reflection environment for disco bevels and tiles */
function createDiscoEnvTexture(renderer: THREE.WebGLRenderer): THREE.Texture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#184e41');
  grad.addColorStop(0.5, '#071c19');
  grad.addColorStop(1, '#04100d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const lights = [
    { x: 96, y: 54, rx: 86, ry: 26, color: 'rgba(255, 244, 220, 0.96)' },
    { x: 356, y: 62, rx: 80, ry: 24, color: 'rgba(232, 201, 130, 0.92)' },
    { x: 232, y: 128, rx: 145, ry: 18, color: 'rgba(220, 232, 239, 0.62)' },
    { x: 428, y: 196, rx: 92, ry: 24, color: 'rgba(232, 201, 130, 0.56)' },
    { x: 74, y: 194, rx: 78, ry: 22, color: 'rgba(159, 36, 56, 0.5)' },
  ];

  lights.forEach((l) => {
    const g = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, l.rx);
    g.addColorStop(0, l.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.scale(1, l.ry / l.rx);
    ctx.translate(-l.x, -l.y);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  const equirect = new THREE.CanvasTexture(c);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();
  return rt.texture;
}

/** Downsample & center-crop an image into a compact square thumbnail canvas for GPU efficiency */
function createThumbnailTexture(img: HTMLImageElement, thumbSize: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = thumbSize;
  c.height = thumbSize;
  const ctx = c.getContext('2d')!;

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const side = Math.min(iw, ih);
  const sx = (iw - side) * 0.5;
  // Slightly favor upper-center for portraits so faces stay nicely framed
  const sy = ih > iw ? (ih - side) * 0.3 : (ih - side) * 0.5;

  ctx.drawImage(img, sx, sy, side, side, 0, 0, thumbSize, thumbSize);

  // Subtle metallic champagne inner border giving each photo tile a framed jewel look
  ctx.strokeStyle = 'rgba(232, 201, 130, 0.32)';
  ctx.lineWidth = Math.max(2, thumbSize * 0.014);
  ctx.strokeRect(
    ctx.lineWidth * 0.5,
    ctx.lineWidth * 0.5,
    thumbSize - ctx.lineWidth,
    thumbSize - ctx.lineWidth
  );

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Generate evenly distributed points on a unit sphere via Golden Angle Fibonacci Lattice */
function fibonacciSpherePoint(index: number, total: number): THREE.Vector3 {
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const y = 1 - (index / Math.max(1, total - 1)) * 2;
  const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = goldenAngle * index;
  return new THREE.Vector3(
    Math.cos(theta) * radiusAtY,
    y,
    Math.sin(theta) * radiusAtY
  );
}

/** Create a soft tapered beam gradient texture for volumetric disco light rays */
function createLightBeamTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Horizontal bell curve (soft feathered edges)
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0, 'rgba(255,244,220,0)');
  hGrad.addColorStop(0.28, 'rgba(232,201,130,0.22)');
  hGrad.addColorStop(0.5, 'rgba(255,252,240,0.92)');
  hGrad.addColorStop(0.72, 'rgba(232,201,130,0.22)');
  hGrad.addColorStop(1, 'rgba(255,244,220,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);

  // Fade out smoothly from origin (bottom of plane) to tip (top of plane)
  ctx.globalCompositeOperation = 'destination-in';
  const vGrad = ctx.createLinearGradient(0, h, 0, 0);
  vGrad.addColorStop(0, 'rgba(255,255,255,0)');
  vGrad.addColorStop(0.14, 'rgba(255,255,255,0.85)');
  vGrad.addColorStop(0.45, 'rgba(255,255,255,0.52)');
  vGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Create a crisp 4-point diamond star flare sprite for disco mirror glints */
function createStarFlareSprite(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;

  const glow = ctx.createRadialGradient(half, half, 0, half, half, half * 0.6);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.22, 'rgba(255,244,220,0.72)');
  glow.addColorStop(0.6, 'rgba(232,201,130,0.18)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Horizontal & vertical sharp cross streaks
  const drawStreak = (horizontal: boolean) => {
    ctx.save();
    ctx.translate(half, half);
    if (!horizontal) ctx.rotate(Math.PI / 2);
    const g = ctx.createLinearGradient(-half, 0, half, 0);
    g.addColorStop(0, 'rgba(255,244,220,0)');
    g.addColorStop(0.4, 'rgba(255,244,220,0.45)');
    g.addColorStop(0.5, 'rgba(255,255,255,1)');
    g.addColorStop(0.6, 'rgba(255,244,220,0.45)');
    g.addColorStop(1, 'rgba(255,244,220,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-half, -2.5, size, 5);
    ctx.restore();
  };
  drawStreak(true);
  drawStreak(false);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Create sparkling diamond particle halo sprite */
function createSparkleSprite(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;

  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.24, 'rgba(255,244,220,0.85)');
  g.addColorStop(0.55, 'rgba(232,201,130,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const PhotoDiscoSphere = forwardRef<PhotoDiscoSphereHandle, PhotoDiscoSphereProps>(
  function PhotoDiscoSphere(
    { memories, paused, selectedMemoryId, reducedMotion, lowPerf, onSelectMemory },
    ref
  ) {
    const hostRef = useRef<HTMLDivElement>(null);
    const isTabVisible = useDocumentVisibility();

    // Live refs synced via effect to avoid mutating refs during render
    const pausedRef = useRef(paused);
    const selectedIdRef = useRef<string | null>(selectedMemoryId ?? null);
    const onSelectRef = useRef(onSelectMemory);
    const tabVisibleRef = useRef(isTabVisible);

    useEffect(() => {
      pausedRef.current = paused;
      selectedIdRef.current = selectedMemoryId ?? null;
      onSelectRef.current = onSelectMemory;
      tabVisibleRef.current = isTabVisible;
    }, [paused, selectedMemoryId, onSelectMemory, isTabVisible]);

    const cameraDistanceRef = useRef({ current: 9.2, target: 9.2, min: 4.8, max: 14.5 });

    const [webglSupported, setWebglSupported] = useState(true);
    const [loadingProgress, setLoadingProgress] = useState<{ loaded: number; total: number }>({
      loaded: 0,
      total: 0,
    });
    const [hoveredInfo, setHoveredInfo] = useState<{
      memory: ChristmasMemory;
      x: number;
      y: number;
    } | null>(null);

    // Choose balanced tile density based on viewport & performance mode
    const tileCount = useMemo(() => {
      if (typeof window === 'undefined') return CHRISTMAS_CONFIG.sphere.desktopTileCount;
      if (lowPerf) return CHRISTMAS_CONFIG.sphere.lowPerfTileCount;
      const w = window.innerWidth;
      if (w < 640) return CHRISTMAS_CONFIG.sphere.mobileTileCount;
      if (w < 1024) return CHRISTMAS_CONFIG.sphere.tabletTileCount;
      return CHRISTMAS_CONFIG.sphere.desktopTileCount;
    }, [lowPerf]);

    const { slots } = useMemo(
      () => buildSphereMemorySlots(memories, tileCount, lowPerf ? 180 : 480),
      [memories, tileCount, lowPerf]
    );

    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        const d = cameraDistanceRef.current;
        d.target = Math.max(d.min, d.target - 1.35);
      },
      zoomOut: () => {
        const d = cameraDistanceRef.current;
        d.target = Math.min(d.max, d.target + 1.35);
      },
      resetView: () => {
        const d = cameraDistanceRef.current;
        const w = hostRef.current?.clientWidth || window.innerWidth;
        d.target = w < 640 ? 11.2 : w < 1024 ? 10.2 : 9.4;
      },
    }));

    useEffect(() => {
      const container = hostRef.current;
      if (!container || slots.length === 0) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !lowPerf,
          alpha: true,
          powerPreference: 'high-performance',
        });
      } catch {
        setWebglSupported(false);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, lowPerf ? 1.25 : 2);
      const initW = container.clientWidth || window.innerWidth;
      const initH = container.clientHeight || window.innerHeight;

      renderer.setPixelRatio(dpr);
      renderer.setSize(initW, initH);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const envTex = createDiscoEnvTexture(renderer);
      scene.environment = envTex;

      const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 100);
      const initialDist = initW < 640 ? 11.2 : initW < 1024 ? 10.2 : 9.4;
      cameraDistanceRef.current = {
        current: initialDist + 1.4, // gentle zoom-in arrival
        target: initialDist,
        min: 4.8,
        max: 15.0,
      };
      camera.position.set(0, 0, cameraDistanceRef.current.current);

      // Cinematic Luxury Lighting Rig
      const ambientLight = new THREE.AmbientLight('#dce8ef', 0.65);
      scene.add(ambientLight);

      const hemiLight = new THREE.HemisphereLight('#fff4dc', '#071c19', 0.9);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight('#fff4dc', 1.85);
      keyLight.position.set(5, 6, 7);
      scene.add(keyLight);

      const goldRimLight = new THREE.DirectionalLight('#e8c982', 1.6);
      goldRimLight.position.set(-6, 3, -5);
      scene.add(goldRimLight);

      const silverFillLight = new THREE.DirectionalLight('#dce8ef', 0.9);
      silverFillLight.position.set(-5, -4, 4);
      scene.add(silverFillLight);

      const movingSparkLight = new THREE.PointLight('#fff4dc', 2.4, 18, 2);
      movingSparkLight.position.set(3, 2, 5.5);
      scene.add(movingSparkLight);

      // Master group for floating & rotating the disco sphere
      const sphereRoot = new THREE.Group();
      scene.add(sphereRoot);

      const radius = CHRISTMAS_CONFIG.sphere.radius;
      const total = slots.length;

      // Reflective inner metallic core visible through the delicate golden seams between tiles
      const coreGeo = new THREE.SphereGeometry(radius - 0.08, 40, 32);
      const coreMat = new THREE.MeshStandardMaterial({
        color: '#203630',
        metalness: 0.94,
        roughness: 0.18,
        envMapIntensity: 1.5,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      sphereRoot.add(coreMesh);

      // Subtle glowing inner emerald aura halo behind the sphere
      const auraGeo = new THREE.SphereGeometry(radius + 0.32, 32, 24);
      const auraMat = new THREE.MeshBasicMaterial({
        color: '#e8c982',
        transparent: true,
        opacity: 0.05,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const auraMesh = new THREE.Mesh(auraGeo, auraMat);
      sphereRoot.add(auraMesh);

      // Subtle gold suspension cap & cord at north pole so it reads as a grand disco ornament
      const topGoldMat = new THREE.MeshStandardMaterial({
        color: '#e8c982',
        metalness: 0.96,
        roughness: 0.2,
        envMapIntensity: 1.4,
      });
      const capGeo = new THREE.CylinderGeometry(0.32, 0.42, 0.24, 24);
      const capMesh = new THREE.Mesh(capGeo, topGoldMat);
      capMesh.position.y = radius + 0.04;
      sphereRoot.add(capMesh);

      const loopGeo = new THREE.TorusGeometry(0.16, 0.028, 12, 28);
      const loopMesh = new THREE.Mesh(loopGeo, topGoldMat);
      loopMesh.position.y = radius + 0.28;
      sphereRoot.add(loopMesh);

      // Compute balanced tile size from surface area per Fibonacci sample so tiles
      // pack densely around the sphere with fine disco mirror seams and zero overlap
      const surfaceArea = 4 * Math.PI * radius * radius;
      const cellSide = Math.sqrt(surfaceArea / total);
      const tileSize = Math.min(Math.max(cellSide * 0.87, 0.24), 0.78);
      const bezelSize = tileSize * 1.07;

      const photoGeo = new THREE.PlaneGeometry(tileSize, tileSize);
      const bezelGeo = new THREE.PlaneGeometry(bezelSize, bezelSize);

      const placeholderTex = createPlaceholderTexture();
      const tiles: TileRecord[] = [];
      const pickTargets: THREE.Object3D[] = [];

      for (let i = 0; i < total; i++) {
        const memory = slots[i];
        const normal = fibonacciSpherePoint(i, total);
        const pos = normal.clone().multiplyScalar(radius);

        const group = new THREE.Group();
        group.position.copy(pos);
        // Orient outward from center so front face points away from origin
        const outwardTarget = pos.clone().add(normal);
        group.lookAt(outwardTarget);

        // Metallic bezel backing creating disco-mirror reflective edges
        const isSilverAccent = i % 5 === 0;
        const bezelMat = new THREE.MeshStandardMaterial({
          color: isSilverAccent ? '#dce8ef' : '#e8c982',
          metalness: 0.92,
          roughness: 0.22,
          emissive: new THREE.Color('#e8c982'),
          emissiveIntensity: 0.04,
          envMapIntensity: 1.35,
        });
        const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
        bezelMesh.position.z = -0.014;
        group.add(bezelMesh);

        // Independent photo material per tile (shares cached GPU texture by URL)
        const photoMat = new THREE.MeshStandardMaterial({
          map: placeholderTex,
          metalness: 0.08,
          roughness: 0.34,
          emissive: new THREE.Color('#fff4dc'),
          emissiveIntensity: 0.03,
        });
        const photoMesh = new THREE.Mesh(photoGeo, photoMat);
        photoMesh.position.z = 0.002;
        photoMesh.userData = { tileIndex: i };
        group.add(photoMesh);

        sphereRoot.add(group);
        pickTargets.push(photoMesh);

        tiles.push({
          index: i,
          memory,
          group,
          photoMesh,
          photoMat,
          bezelMesh,
          bezelMat,
          normal,
          sparklePhase: Math.random() * Math.PI * 2,
          sparkleSpeed: 0.8 + Math.random() * 1.9,
          baseScale: 1,
          currentScale: 1,
          loadedSrc: null,
        });
      }

      // Orbiting fine golden stardust ring particles around the sphere
      const dustCount = lowPerf ? 90 : 220;
      const dustPositions = new Float32Array(dustCount * 3);
      for (let i = 0; i < dustCount; i++) {
        const u = Math.random();
        const v = Math.random();
        const theta = u * Math.PI * 2;
        const phi = Math.acos(2 * v - 1);
        const r = radius + 0.55 + Math.random() * 2.2;
        dustPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        dustPositions[i * 3 + 1] = r * Math.cos(phi);
        dustPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      }
      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
      const sparkleSprite = createSparkleSprite();
      const dustMat = new THREE.PointsMaterial({
        size: lowPerf ? 0.14 : 0.17,
        map: sparkleSprite,
        color: '#fff4dc',
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const dustPoints = new THREE.Points(dustGeo, dustMat);
      scene.add(dustPoints);

      // ---- RADIANT DISCO LIGHT SYSTEM (Reacts dynamically to sphere rotation!) ----
      const beamTex = createLightBeamTexture();
      const beamGroup = new THREE.Group();
      scene.add(beamGroup);

      const beamCount = lowPerf ? 8 : 14;
      const beamGeo = new THREE.PlaneGeometry(1.15, 6.2);
      beamGeo.translate(0, 3.1, 0); // pivot at origin so beams radiate outward

      const beamEntries: {
        mesh: THREE.Mesh;
        mat: THREE.MeshBasicMaterial;
        baseScaleY: number;
        phase: number;
        dir: THREE.Vector3;
      }[] = [];

      const upAxis = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < beamCount; i++) {
        const dir = fibonacciSpherePoint(i, beamCount);
        const isSilver = i % 3 === 0;
        const mat = new THREE.MeshBasicMaterial({
          map: beamTex,
          color: isSilver ? '#dce8ef' : '#e8c982',
          transparent: true,
          opacity: 0.08,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(beamGeo, mat);
        mesh.quaternion.setFromUnitVectors(upAxis, dir);
        // Slightly tilt second twin plane so beams look volumetric from every angle
        mesh.rotateY((i * Math.PI) / beamCount);
        const baseScaleY = 0.72 + (i % 3) * 0.16;
        mesh.scale.set(0.65 + (i % 2) * 0.28, baseScaleY, 1);
        beamGroup.add(mesh);
        beamEntries.push({
          mesh,
          mat,
          baseScaleY,
          phase: i * 1.13,
          dir,
        });
      }

      // Soft central golden corona sprite behind the sphere
      const coronaMat = new THREE.SpriteMaterial({
        map: sparkleSprite,
        color: '#e8c982',
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const coronaSprite = new THREE.Sprite(coronaMat);
      coronaSprite.scale.set(radius * 3.1, radius * 3.1, 1);
      coronaSprite.position.set(0, 0, -0.4);
      scene.add(coronaSprite);

      // Diamond 4-point star flare glints anchored around the sphere shell
      const starFlareTex = createStarFlareSprite();
      const flareCount = lowPerf ? 4 : 6;
      const flareEntries: {
        sprite: THREE.Sprite;
        mat: THREE.SpriteMaterial;
        normal: THREE.Vector3;
        phase: number;
      }[] = [];

      for (let i = 0; i < flareCount; i++) {
        const normal = fibonacciSpherePoint(
          Math.floor((i + 0.5) * (total / flareCount)),
          total
        );
        const mat = new THREE.SpriteMaterial({
          map: starFlareTex,
          color: i % 2 === 0 ? '#fff4dc' : '#dce8ef',
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sprite = new THREE.Sprite(mat);
        sprite.position.copy(normal).multiplyScalar(radius + 0.14);
        sprite.scale.set(1.1, 1.1, 1);
        sphereRoot.add(sprite);
        flareEntries.push({ sprite, mat, normal, phase: i * 1.7 });
      }

      // Spin-triggered sparkle emission trail pool (sheds golden light when rotating!)
      const trailCount = lowPerf ? 80 : 180;
      const trailPositions = new Float32Array(trailCount * 3);
      const trailVelocities: THREE.Vector3[] = [];
      const trailLives = new Float32Array(trailCount);
      const trailMaxLives = new Float32Array(trailCount);
      for (let i = 0; i < trailCount; i++) {
        trailPositions[i * 3] = 0;
        trailPositions[i * 3 + 1] = 0;
        trailPositions[i * 3 + 2] = -999; // hidden until spawned
        trailVelocities.push(new THREE.Vector3());
        trailLives[i] = 99;
        trailMaxLives[i] = 1;
      }
      const trailGeo = new THREE.BufferGeometry();
      const trailPosAttr = new THREE.BufferAttribute(trailPositions, 3);
      trailGeo.setAttribute('position', trailPosAttr);
      const trailMat = new THREE.PointsMaterial({
        size: lowPerf ? 0.24 : 0.28,
        map: sparkleSprite,
        color: '#fff4dc',
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const trailPoints = new THREE.Points(trailGeo, trailMat);
      scene.add(trailPoints);
      let trailCursor = 0;
      let emitAccumulator = 0;
      let glowEnergy = 0.22;
      let prevRotY = 0.35;
      let prevRotX = 0.14;
      const tempNormal = new THREE.Vector3();
      const tempTangent = new THREE.Vector3();
      const keyDir = new THREE.Vector3(0.45, 0.55, 0.7).normalize();

      // Unique image texture cache so reused photos only decode once in GPU memory
      const textureCache = new Map<string, THREE.CanvasTexture>();
      const failedUrls = new Set<string>();
      const uniqueUrls = Array.from(
        new Set(slots.map((m) => m.thumbnail || m.src))
      );

      setLoadingProgress({ loaded: 0, total: uniqueUrls.length });

      let cancelled = false;
      const thumbSize = lowPerf ? 192 : CHRISTMAS_CONFIG.sphere.thumbnailSize;

      const applyTextureToMatchingTiles = (url: string, tex: THREE.CanvasTexture) => {
        for (let i = 0; i < tiles.length; i++) {
          const tile = tiles[i];
          const tileUrl = tile.memory.thumbnail || tile.memory.src;
          if (tileUrl === url && tile.loadedSrc !== url) {
            tile.photoMat.map = tex;
            tile.photoMat.needsUpdate = true;
            tile.loadedSrc = url;
          }
        }
      };

      // Concurrency-limited progressive loader (6 images at a time)
      let queueIdx = 0;
      let loadedCount = 0;

      const loadNext = () => {
        if (cancelled || queueIdx >= uniqueUrls.length) return;
        const url = uniqueUrls[queueIdx++];

        if (failedUrls.has(url)) {
          loadedCount++;
          if (!cancelled) setLoadingProgress({ loaded: loadedCount, total: uniqueUrls.length });
          loadNext();
          return;
        }

        const cached = textureCache.get(url);
        if (cached) {
          applyTextureToMatchingTiles(url, cached);
          loadedCount++;
          if (!cancelled) setLoadingProgress({ loaded: loadedCount, total: uniqueUrls.length });
          loadNext();
          return;
        }

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        img.onload = () => {
          if (cancelled) return;
          try {
            const thumbTex = createThumbnailTexture(img, thumbSize);
            textureCache.set(url, thumbTex);
            applyTextureToMatchingTiles(url, thumbTex);
          } catch {
            failedUrls.add(url);
          } finally {
            loadedCount++;
            setLoadingProgress({ loaded: loadedCount, total: uniqueUrls.length });
            loadNext();
          }
        };
        img.onerror = () => {
          if (cancelled) return;
          failedUrls.add(url);
          loadedCount++;
          setLoadingProgress({ loaded: loadedCount, total: uniqueUrls.length });
          loadNext();
        };
        img.src = url;
      };

      const concurrency = Math.min(6, uniqueUrls.length);
      for (let i = 0; i < concurrency; i++) {
        loadNext();
      }

      // ---- Pointer, Touch, Drag Momentum, Pinch Zoom & Raycast Interaction ----
      const raycaster = new THREE.Raycaster();
      const pointerNDC = new THREE.Vector2();
      const domEl = renderer.domElement;

      let rotY = 0.35;
      let rotX = 0.14;
      let velY = 0;
      let velX = 0;
      let autoSpeedFactor = 1;

      let isDragging = false;
      let dragMoved = 0;
      let lastPointerX = 0;
      let lastPointerY = 0;
      let hoveredTileIdx: number | null = null;
      const activeTouches = new Map<number, { x: number; y: number }>();
      let lastPinchDist: number | null = null;

      const updateNDC = (clientX: number, clientY: number) => {
        const rect = domEl.getBoundingClientRect();
        pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      };

      const pickTile = (clientX: number, clientY: number): number | null => {
        updateNDC(clientX, clientY);
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(pickTargets, false);
        if (!hits.length) return null;
        // Ensure we pick a tile facing toward the camera
        for (let i = 0; i < hits.length; i++) {
          const hit = hits[i];
          const idx = hit.object.userData.tileIndex as number;
          const worldNormal = tiles[idx].normal.clone().applyQuaternion(sphereRoot.quaternion);
          const toCam = camera.position.clone().sub(hit.point).normalize();
          if (worldNormal.dot(toCam) > 0.08) {
            return idx;
          }
        }
        return null;
      };

      const onPointerDown = (e: PointerEvent) => {
        if (pausedRef.current) return;
        activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (activeTouches.size === 1) {
          isDragging = true;
          dragMoved = 0;
          lastPointerX = e.clientX;
          lastPointerY = e.clientY;
        } else if (activeTouches.size === 2) {
          isDragging = false;
          const pts = Array.from(activeTouches.values());
          lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (pausedRef.current) return;

        if (activeTouches.has(e.pointerId)) {
          activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }

        // Pinch-to-zoom on touchscreens
        if (activeTouches.size === 2 && lastPinchDist !== null) {
          const pts = Array.from(activeTouches.values());
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          const delta = lastPinchDist - dist;
          lastPinchDist = dist;
          const cd = cameraDistanceRef.current;
          cd.target = Math.min(cd.max, Math.max(cd.min, cd.target + delta * 0.018));
          setHoveredInfo(null);
          return;
        }

        if (isDragging) {
          const dx = e.clientX - lastPointerX;
          const dy = e.clientY - lastPointerY;
          dragMoved += Math.hypot(dx, dy);
          lastPointerX = e.clientX;
          lastPointerY = e.clientY;

          rotY += dx * 0.0055;
          rotX = Math.max(-1.05, Math.min(1.05, rotX + dy * 0.0045));
          velY = dx * 0.0055;
          velX = dy * 0.0045;

          if (dragMoved > 6) {
            hoveredTileIdx = null;
            setHoveredInfo(null);
          }
          return;
        }

        // Desktop hover highlight
        if (e.pointerType === 'mouse') {
          const hitIdx = pickTile(e.clientX, e.clientY);
          hoveredTileIdx = hitIdx;
          if (hitIdx !== null) {
            domEl.style.cursor = 'pointer';
            setHoveredInfo({
              memory: tiles[hitIdx].memory,
              x: e.clientX,
              y: e.clientY,
            });
          } else {
            domEl.style.cursor = 'grab';
            setHoveredInfo(null);
          }
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        const wasSingleClick = activeTouches.size === 1 && dragMoved < 8;
        activeTouches.delete(e.pointerId);
        if (activeTouches.size < 2) {
          lastPinchDist = null;
        }
        if (activeTouches.size === 0) {
          isDragging = false;
        }

        if (wasSingleClick && !pausedRef.current) {
          const hitIdx = pickTile(e.clientX, e.clientY);
          if (hitIdx !== null) {
            hoveredTileIdx = null;
            setHoveredInfo(null);
            onSelectRef.current(tiles[hitIdx].memory);
          }
        }
      };

      const onPointerLeave = () => {
        hoveredTileIdx = null;
        setHoveredInfo(null);
      };

      const onWheel = (e: WheelEvent) => {
        if (pausedRef.current) return;
        e.preventDefault();
        const cd = cameraDistanceRef.current;
        cd.target = Math.min(cd.max, Math.max(cd.min, cd.target + e.deltaY * 0.0036));
      };

      domEl.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
      domEl.addEventListener('pointerleave', onPointerLeave);
      domEl.addEventListener('wheel', onWheel, { passive: false });

      const onResize = () => {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', onResize);

      // ---- Main 60fps Animation Loop ----
      let rafId = 0;
      let lastTime = performance.now();
      const startTime = lastTime;

      const animate = (now: number) => {
        rafId = requestAnimationFrame(animate);
        if (!tabVisibleRef.current) {
          lastTime = now;
          return;
        }

        const dt = Math.min((now - lastTime) * 0.001, 0.05);
        lastTime = now;
        const elapsed = (now - startTime) * 0.001;

        // Smoothly slow down auto-rotation when paused (viewer open) or hovered
        const targetAuto = pausedRef.current
          ? 0
          : hoveredTileIdx !== null
            ? 0.22
            : isDragging
              ? 0
              : 1;
        autoSpeedFactor += (targetAuto - autoSpeedFactor) * Math.min(1, dt * 4.2);

        if (!isDragging && !pausedRef.current) {
          velY *= Math.pow(0.92, dt * 60);
          velX *= Math.pow(0.92, dt * 60);
          rotY += velY + (reducedMotion ? 0 : 0.145 * dt * autoSpeedFactor);
          rotX += velX;
          // Gently return pitch back toward graceful tilt
          rotX += (0.14 + Math.sin(elapsed * 0.35) * 0.05 - rotX) * dt * 0.35;
        }

        sphereRoot.rotation.y = rotY;
        sphereRoot.rotation.x = rotX;
        sphereRoot.rotation.z = reducedMotion ? 0 : Math.sin(elapsed * 0.28) * 0.035;
        sphereRoot.position.y = reducedMotion ? 0 : Math.sin(elapsed * 0.8) * 0.14;

        // Compute real-time angular spin speed -> radiant glow energy
        const dRotY = Math.abs(rotY - prevRotY);
        const dRotX = Math.abs(rotX - prevRotX);
        prevRotY = rotY;
        prevRotX = rotX;
        const instantSpinSpeed = Math.min(4.0, (dRotY + dRotX) / Math.max(dt, 0.008));
        const targetEnergy = pausedRef.current
          ? 0.08
          : reducedMotion
            ? 0.14
            : Math.min(1.0, 0.22 + instantSpinSpeed * 0.48);
        glowEnergy += (targetEnergy - glowEnergy) * Math.min(1, dt * 5.2);

        // Sync & flare volumetric disco light beams with rotation & energy
        beamGroup.rotation.copy(sphereRoot.rotation);
        beamGroup.position.copy(sphereRoot.position);
        for (let i = 0; i < beamEntries.length; i++) {
          const b = beamEntries[i];
          const pulse = 0.65 + 0.35 * Math.sin(elapsed * 2.4 + b.phase);
          b.mat.opacity = (0.045 + glowEnergy * 0.22) * pulse;
          const lenBoost = 1 + glowEnergy * 0.55;
          b.mesh.scale.y = b.baseScaleY * lenBoost;
        }

        // Swell & brighten central champagne-gold corona halo
        const coronaScale = radius * (2.85 + glowEnergy * 1.15);
        coronaSprite.scale.set(coronaScale, coronaScale, 1);
        coronaSprite.position.y = sphereRoot.position.y;
        coronaMat.opacity = 0.16 + glowEnergy * 0.34;
        auraMat.opacity = 0.045 + glowEnergy * 0.11;

        // Flare 4-point diamond star glints when facets sweep across key light
        for (let i = 0; i < flareEntries.length; i++) {
          const fl = flareEntries[i];
          tempNormal.copy(fl.normal).applyQuaternion(sphereRoot.quaternion);
          const alignment = Math.max(0, tempNormal.dot(keyDir));
          const facing = Math.max(0, tempNormal.z);
          const wave = 0.55 + 0.45 * Math.sin(elapsed * 3.8 + fl.phase);
          const flareStrength = Math.pow(alignment, 3) * facing * wave * (0.45 + glowEnergy * 0.95);
          fl.mat.opacity = Math.min(0.95, flareStrength);
          const sc = 0.65 + flareStrength * 1.65;
          fl.sprite.scale.set(sc, sc, 1);
        }

        // Emit golden fairy sparks outward tangent to sphere as it rotates
        if (!reducedMotion && !pausedRef.current) {
          const emitRate = 12 + glowEnergy * 95; // subtle shimmer at idle, cascade when spun!
          emitAccumulator += emitRate * dt;
          while (emitAccumulator >= 1) {
            emitAccumulator -= 1;
            const idx = trailCursor;
            trailCursor = (trailCursor + 1) % trailCount;

            const randTile = tiles[Math.floor(Math.random() * tiles.length)];
            tempNormal.copy(randTile.normal).applyQuaternion(sphereRoot.quaternion);
            const sx = tempNormal.x * (radius + 0.12);
            const sy = tempNormal.y * (radius + 0.12) + sphereRoot.position.y;
            const sz = tempNormal.z * (radius + 0.12);
            trailPositions[idx * 3] = sx;
            trailPositions[idx * 3 + 1] = sy;
            trailPositions[idx * 3 + 2] = sz;

            // Outward + slight tangential fling direction based on rotation
            tempTangent.set(-tempNormal.z, 0.15 * (Math.random() - 0.5), tempNormal.x).normalize();
            const outSpeed = 0.75 + glowEnergy * 2.1 + Math.random() * 0.6;
            const tanSpeed = (0.35 + glowEnergy * 1.4) * (velY >= 0 ? 1 : -1);
            trailVelocities[idx].set(
              tempNormal.x * outSpeed + tempTangent.x * tanSpeed,
              tempNormal.y * outSpeed + tempTangent.y * tanSpeed,
              tempNormal.z * outSpeed + tempTangent.z * tanSpeed
            );
            trailLives[idx] = 0;
            trailMaxLives[idx] = 0.65 + Math.random() * 0.85;
          }
        }

        // Advance active trail sparks
        let trailDirty = false;
        for (let i = 0; i < trailCount; i++) {
          if (trailLives[i] >= trailMaxLives[i]) {
            if (trailPositions[i * 3 + 2] > -900) {
              trailPositions[i * 3 + 2] = -999;
              trailDirty = true;
            }
            continue;
          }
          trailLives[i] += dt;
          const v = trailVelocities[i];
          trailPositions[i * 3] += v.x * dt;
          trailPositions[i * 3 + 1] += v.y * dt;
          trailPositions[i * 3 + 2] += v.z * dt;
          v.multiplyScalar(Math.pow(0.95, dt * 60));
          trailDirty = true;
        }
        if (trailDirty) {
          trailPosAttr.needsUpdate = true;
        }
        trailMat.opacity = 0.55 + glowEnergy * 0.42;
        trailMat.size = (lowPerf ? 0.2 : 0.24) + glowEnergy * 0.14;

        // Orbit stardust subtly in counter-rotation for parallax depth
        if (!reducedMotion) {
          dustPoints.rotation.y = -elapsed * (0.035 + glowEnergy * 0.08);
          dustPoints.rotation.x = Math.sin(elapsed * 0.18) * 0.08;
        }

        // Moving champagne highlight light across tiles
        movingSparkLight.position.x = Math.sin(elapsed * (0.65 + glowEnergy * 1.1)) * 5.0;
        movingSparkLight.position.y = 2.0 + Math.cos(elapsed * 0.48) * 2.6;
        movingSparkLight.intensity = 2.2 + glowEnergy * 4.2;

        // Smooth camera zoom easing
        const cd = cameraDistanceRef.current;
        cd.current += (cd.target - cd.current) * Math.min(1, dt * 6.5);
        camera.position.z = cd.current;

        // Subtle sparkle shimmer, spin radiance, hover lift, & selected tile highlight
        const selId = selectedIdRef.current;
        const spinShimmer = reducedMotion ? 0 : glowEnergy * 0.24;
        for (let i = 0; i < tiles.length; i++) {
          const tile = tiles[i];
          const isHovered = hoveredTileIdx === i;
          const isSelected = selId !== null && tile.memory.id === selId;

          const desiredScale = isHovered ? 1.24 : isSelected ? 1.16 : tile.baseScale;
          tile.currentScale += (desiredScale - tile.currentScale) * Math.min(1, dt * 11);
          tile.group.scale.setScalar(tile.currentScale);

          // Push hovered tile slightly outward along its normal to avoid clipping neighbors
          const radialOffset = isHovered ? 0.2 : isSelected ? 0.14 : 0;
          tile.group.position.copy(tile.normal).multiplyScalar(radius + radialOffset);

          const sparkle = reducedMotion
            ? 0
            : Math.pow(Math.max(0, Math.sin(tile.sparklePhase + elapsed * (tile.sparkleSpeed + glowEnergy * 1.8))), 10);

          tile.bezelMat.emissiveIntensity = isHovered
            ? 1.05
            : isSelected
              ? 0.72
              : 0.05 + spinShimmer + sparkle * (0.58 + glowEnergy * 0.45);
          tile.photoMat.emissiveIntensity = isHovered
            ? 0.3
            : isSelected
              ? 0.22
              : 0.03 + sparkle * (0.16 + glowEnergy * 0.12);
        }

        renderer.render(scene, camera);
      };

      rafId = requestAnimationFrame(animate);

      return () => {
        cancelled = true;
        cancelAnimationFrame(rafId);
        domEl.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        domEl.removeEventListener('pointerleave', onPointerLeave);
        domEl.removeEventListener('wheel', onWheel);
        window.removeEventListener('resize', onResize);

        photoGeo.dispose();
        bezelGeo.dispose();
        coreGeo.dispose();
        coreMat.dispose();
        auraGeo.dispose();
        auraMat.dispose();
        capGeo.dispose();
        loopGeo.dispose();
        topGoldMat.dispose();
        dustGeo.dispose();
        dustMat.dispose();
        beamGeo.dispose();
        beamTex.dispose();
        beamEntries.forEach((b) => b.mat.dispose());
        coronaMat.dispose();
        starFlareTex.dispose();
        flareEntries.forEach((f) => f.mat.dispose());
        trailGeo.dispose();
        trailMat.dispose();
        sparkleSprite.dispose();
        placeholderTex.dispose();
        envTex.dispose();

        tiles.forEach((t) => {
          t.photoMat.dispose();
          t.bezelMat.dispose();
        });
        textureCache.forEach((tex) => tex.dispose());
        textureCache.clear();
        renderer.dispose();
        if (domEl.parentNode === container) {
          container.removeChild(domEl);
        }
      };
    }, [slots, lowPerf, reducedMotion]);

    if (!webglSupported) {
      return (
        <div className={styles.webglFallback}>
          <div className={styles.webglFallbackCard}>
            <h3 style={{ color: '#fff4dc', marginBottom: 8 }}>Christmas Memory Gallery</h3>
            <p style={{ fontSize: '0.88rem', color: 'rgba(220,232,239,0.82)' }}>
              Trình duyệt của bạn không hỗ trợ WebGL 3D. Bạn vẫn có thể xem toàn bộ kỷ niệm tại đây:
            </p>
            <div className={styles.webglFallbackGrid}>
              {memories.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={styles.webglFallbackThumb}
                  onClick={() => onSelectMemory(m)}
                >
                  <img src={m.thumbnail || m.src} alt={m.alt || m.caption || ''} />
                </button>
              ))}
            </div>
          </div>
        </div>
      );
    }

    const isLoading = loadingProgress.total > 0 && loadingProgress.loaded < loadingProgress.total;

    return (
      <>
        <div
          ref={hostRef}
          className={styles.sphereCanvasHost}
          aria-label="Quả cầu ảnh kỷ niệm 3D có thể xoay, phóng to và bấm chọn từng ảnh"
        />

        {isLoading && (
          <div className={styles.sphereLoadingPill}>
            Đang thắp sáng kỷ niệm... {loadingProgress.loaded}/{loadingProgress.total}
          </div>
        )}

        {hoveredInfo && !paused && (
          <div
            className={styles.hoverTooltip}
            style={{ left: hoveredInfo.x, top: hoveredInfo.y }}
          >
            <div className={styles.hoverTooltipCaption}>
              {hoveredInfo.memory.caption || hoveredInfo.memory.alt || 'Kỷ niệm đáng nhớ'}
            </div>
            {hoveredInfo.memory.date && (
              <div className={styles.hoverTooltipDate}>{hoveredInfo.memory.date}</div>
            )}
          </div>
        )}
      </>
    );
  }
);

export default PhotoDiscoSphere;
