import styles from './Christmas.module.css';

interface ChristmasBackgroundProps {
  /** When minimal is true, keeps the stage extra dark & focused (e.g. during ornament drop) */
  minimal?: boolean;
}

const FAIRY_BULBS = [
  { cx: 5, cy: 36, r: 3.2, color: '#FFF4DC' },
  { cx: 12, cy: 52, r: 2.8, color: '#E8C982' },
  { cx: 19, cy: 48, r: 3.1, color: '#FFF4DC' },
  { cx: 26, cy: 28, r: 2.7, color: '#DCE8EF' },
  { cx: 34, cy: 14, r: 2.6, color: '#E8C982' },
  { cx: 66, cy: 14, r: 2.6, color: '#E8C982' },
  { cx: 74, cy: 28, r: 2.7, color: '#DCE8EF' },
  { cx: 81, cy: 48, r: 3.1, color: '#FFF4DC' },
  { cx: 88, cy: 52, r: 2.8, color: '#E8C982' },
  { cx: 95, cy: 36, r: 3.2, color: '#FFF4DC' },
];

export default function ChristmasBackground({ minimal = false }: ChristmasBackgroundProps) {
  return (
    <div className={styles.bgWrapper} aria-hidden="true">
      {/* Midnight Emerald -> Deep Forest atmospheric gradient */}
      <div className={styles.bgDeepGradient} />

      {/* Soft volumetric rays from above */}
      {!minimal && <div className={styles.bgVolumetricRays} />}

      {/* Subtle cinematic bokeh lights kept strictly near edges */}
      {!minimal && (
        <>
          <div
            className={styles.bgBokehCircle}
            style={{
              width: 190,
              height: 190,
              top: '14%',
              left: '6%',
              background: 'radial-gradient(circle, rgba(232,201,130,0.42), transparent 70%)',
              animationDelay: '0s',
            }}
          />
          <div
            className={styles.bgBokehCircle}
            style={{
              width: 240,
              height: 240,
              bottom: '12%',
              right: '4%',
              background: 'radial-gradient(circle, rgba(16,60,50,0.9), rgba(232,201,130,0.22), transparent 72%)',
              animationDelay: '-5s',
            }}
          />
          <div
            className={styles.bgBokehCircle}
            style={{
              width: 150,
              height: 150,
              bottom: '22%',
              left: '8%',
              background: 'radial-gradient(circle, rgba(159,36,56,0.34), transparent 72%)',
              animationDelay: '-8s',
            }}
          />
          <div
            className={styles.bgBokehCircle}
            style={{
              width: 140,
              height: 140,
              top: '20%',
              right: '9%',
              background: 'radial-gradient(circle, rgba(220,232,239,0.28), transparent 70%)',
              animationDelay: '-3s',
            }}
          />

          {/* Top corner fairy lights along slender golden filament */}
          <svg
            className={styles.fairyLightString}
            viewBox="0 0 100 120"
            preserveAspectRatio="none"
          >
            <path
              d="M -2 18 Q 16 74 38 6"
              fill="none"
              stroke="rgba(232, 201, 130, 0.35)"
              strokeWidth="0.35"
            />
            <path
              d="M 62 6 Q 84 74 102 18"
              fill="none"
              stroke="rgba(232, 201, 130, 0.35)"
              strokeWidth="0.35"
            />
            {FAIRY_BULBS.map((b, idx) => (
              <g key={idx}>
                <circle cx={b.cx} cy={b.cy} r={b.r * 1.9} fill={b.color} opacity="0.16" />
                <circle cx={b.cx} cy={b.cy} r={b.r * 0.6} fill={b.color} opacity="0.92" />
              </g>
            ))}
          </svg>

          {/* Hanging luxury edge ornaments (never blocking the center photo sphere) */}
          <div
            className={styles.bgOrnamentEdge}
            style={{ top: 0, left: '7%', animationDelay: '-1.2s' }}
          >
            <div className={styles.edgeString} style={{ height: 'clamp(72px, 14vh, 130px)' }} />
            <div className={styles.edgeCap} />
            <div className={styles.edgeBaubleRuby} style={{ width: 28, height: 28 }} />
          </div>

          <div
            className={styles.bgOrnamentEdge}
            style={{ top: 0, left: '13%', animationDelay: '-3.4s' }}
          >
            <div className={styles.edgeString} style={{ height: 'clamp(42px, 8vh, 80px)' }} />
            <div className={styles.edgeCap} style={{ width: 8 }} />
            <div className={styles.edgeBaubleGold} style={{ width: 20, height: 20 }} />
          </div>

          <div
            className={styles.bgOrnamentEdge}
            style={{ top: 0, right: '8%', animationDelay: '-2.1s' }}
          >
            <div className={styles.edgeString} style={{ height: 'clamp(64px, 13vh, 118px)' }} />
            <div className={styles.edgeCap} />
            <div className={styles.edgeBaubleGold} style={{ width: 26, height: 26 }} />
          </div>

          <div
            className={styles.bgOrnamentEdge}
            style={{ top: 0, right: '14%', animationDelay: '-4.2s' }}
          >
            <div className={styles.edgeString} style={{ height: 'clamp(36px, 7vh, 72px)' }} />
            <div className={styles.edgeCap} style={{ width: 8 }} />
            <div className={styles.edgeBaubleSilver} style={{ width: 18, height: 18 }} />
          </div>

          {/* Floating four-point golden stars around corners */}
          <span
            className={styles.floatingStar}
            style={{ top: '28%', left: '5%', fontSize: '1.15rem', animationDelay: '0s' }}
          >
            ✦
          </span>
          <span
            className={styles.floatingStar}
            style={{ bottom: '28%', left: '11%', fontSize: '0.85rem', animationDelay: '-2s' }}
          >
            ✧
          </span>
          <span
            className={styles.floatingStar}
            style={{ top: '34%', right: '6%', fontSize: '1.25rem', animationDelay: '-1.3s' }}
          >
            ✦
          </span>
          <span
            className={styles.floatingStar}
            style={{ bottom: '22%', right: '10%', fontSize: '0.9rem', animationDelay: '-3.1s' }}
          >
            ✧
          </span>
        </>
      )}
    </div>
  );
}
