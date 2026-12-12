import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';

// ======================== REDUCED MOTION HELPER ========================
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  if (document.documentElement.dataset.motion === 'reduced') return true;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

// ======================== POINTER-TRACKED SPOTLIGHT CARD ========================
export function SpotlightCard({
  as = 'div',
  className = '',
  style,
  children,
  onClick,
  ...rest
}: React.HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'article' | 'button' | 'section';
}) {
  const rafRef = useRef<number | null>(null);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || prefersReducedMotion()) return;
    const el = e.currentTarget;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${Math.round(clientX - rect.left)}px`);
      el.style.setProperty('--my', `${Math.round(clientY - rect.top)}px`);
    });
  }, []);

  const Tag = as as React.ElementType;
  return (
    <Tag
      className={`ms-spotlight ${className}`}
      style={style}
      onPointerMove={handlePointerMove}
      onClick={onClick}
      {...rest}
    >
      {children}
    </Tag>
  );
}

// ======================== GPU 3D PERSPECTIVE TILT CARD ========================
export function TiltCard({
  className = '',
  style,
  children,
}: {
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || prefersReducedMotion()) return;
    const el = ref.current;
    if (!el || rafRef.current !== null) return;
    const cx = e.clientX;
    const cy = e.clientY;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const r = el.getBoundingClientRect();
      const px = (cx - r.left) / Math.max(1, r.width) - 0.5;
      const py = (cy - r.top) / Math.max(1, r.height) - 0.5;
      el.style.transform = `perspective(900px) rotateX(${(-py * 6).toFixed(2)}deg) rotateY(${(px * 6).toFixed(2)}deg)`;
    });
  };

  const onLeave = () => {
    if (ref.current) ref.current.style.transform = '';
  };

  return (
    <div
      ref={ref}
      className={className}
      style={{ transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)', willChange: 'transform', ...style }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      {children}
    </div>
  );
}

// ======================== SMOOTH ANIMATED NUMBER ========================
export function AnimatedNumber({
  value,
  duration = 520,
  format = (n: number) => n.toLocaleString(),
}: {
  value: number;
  duration?: number;
  format?: (n: number) => string;
}) {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);

  useEffect(() => {
    if (prefersReducedMotion() || fromRef.current === value) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }
    const startVal = fromRef.current;
    const diff = value - startVal;
    const startTime = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(startVal + diff * eased));
      if (p < 1) {
        raf = window.requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
      }
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [value, duration]);

  return <>{format(display)}</>;
}

// ======================== AUDIO EQUALIZER BARS ========================
export function EqualizerBars({ active }: { active: boolean }) {
  return (
    <span className={`ms-eq-bars ${active ? 'is-playing' : ''}`} aria-hidden="true">
      <span className="ms-eq-bar" />
      <span className="ms-eq-bar" />
      <span className="ms-eq-bar" />
      <span className="ms-eq-bar" />
      <span className="ms-eq-bar" />
    </span>
  );
}

// ======================== CONFETTI CELEBRATION BUS ========================
type ConfettiBurst = { x: number; y: number };
const confettiListeners = new Set<(b: ConfettiBurst) => void>();

export function fireConfetti(origin?: { x?: number; y?: number }) {
  if (prefersReducedMotion()) return;
  const x = origin?.x ?? (typeof window !== 'undefined' ? window.innerWidth * 0.5 : 400);
  const y = origin?.y ?? (typeof window !== 'undefined' ? window.innerHeight * 0.35 : 260);
  for (const fn of confettiListeners) fn({ x, y });
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
}

const CONFETTI_COLORS = ['#0c6b53', '#39be99', '#d6b267', '#8ff0d2', '#f3e5ab', '#2e9e7e'];

export function ConfettiLayer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startLoop = () => {
      if (rafRef.current !== null) return;
      const tick = () => {
        const canvas = canvasRef.current;
        if (!canvas) {
          rafRef.current = null;
          return;
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          rafRef.current = null;
          return;
        }
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = window.innerWidth;
        const h = window.innerHeight;
        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        const next: Particle[] = [];
        for (const p of particlesRef.current) {
          p.life += 1;
          if (p.life > p.maxLife) continue;
          p.vy += 0.24;
          p.vx *= 0.985;
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vrot;
          const alpha = Math.max(0, 1 - p.life / p.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.62);
          ctx.restore();
          next.push(p);
        }
        particlesRef.current = next;
        if (next.length > 0) {
          rafRef.current = window.requestAnimationFrame(tick);
        } else {
          ctx.clearRect(0, 0, w, h);
          rafRef.current = null;
        }
      };
      rafRef.current = window.requestAnimationFrame(tick);
    };

    const onBurst = ({ x, y }: ConfettiBurst) => {
      for (let i = 0; i < 42; i++) {
        const angle = (Math.PI * 2 * i) / 42 + (Math.random() - 0.5) * 0.28;
        const speed = 3.2 + Math.random() * 6.5;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 3.6,
          size: 5 + Math.random() * 5,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.24,
          life: 0,
          maxLife: 48 + Math.floor(Math.random() * 26),
        });
      }
      startLoop();
    };

    confettiListeners.add(onBurst);
    return () => {
      confettiListeners.delete(onBurst);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return <canvas ref={canvasRef} className="ms-confetti-canvas" aria-hidden="true" />;
}

// ======================== A/B SPLIT-CURTAIN COMPARE SLIDER ========================
export function CompareSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = '原图',
  afterLabel = '对比图',
  afterFilter,
}: {
  beforeSrc: string;
  afterSrc: string;
  beforeLabel?: string;
  afterLabel?: string;
  afterFilter?: string;
}) {
  const [pos, setPos] = useState(50);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const rect = boxRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = Math.max(4, Math.min(96, ((clientX - rect.left) / rect.width) * 100));
    setPos(Math.round(pct));
  }, []);

  return (
    <div
      ref={boxRef}
      className="ms-compare-box"
      onPointerDown={(e) => {
        draggingRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        updateFromClientX(e.clientX);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
    >
      <img src={beforeSrc} alt={beforeLabel} className="ms-compare-img" draggable={false} />
      <img
        src={afterSrc}
        alt={afterLabel}
        className="ms-compare-img"
        draggable={false}
        style={{
          clipPath: `inset(0 0 0 ${pos}%)`,
          filter: afterFilter || undefined,
        }}
      />
      <span className="ms-compare-tag" style={{ left: 12 }}>
        {beforeLabel}
      </span>
      <span className="ms-compare-tag" style={{ right: 12 }}>
        {afterLabel}
      </span>
      <div className="ms-compare-divider" style={{ left: `${pos}%` }} />
      <button
        type="button"
        className="ms-compare-handle"
        style={{ left: `${pos}%` }}
        role="slider"
        aria-label="左右拖动对比图像效果"
        aria-valuemin={4}
        aria-valuemax={96}
        aria-valuenow={pos}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            setPos((p) => Math.max(4, p - 4));
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            setPos((p) => Math.min(96, p + 4));
          }
        }}
      >
        <MoveHorizontal size={16} />
      </button>
    </div>
  );
}

// ======================== IMAGE DOMINANT COLOR PALETTE EXTRACTOR ========================
export async function extractImagePalette(src: string, count = 5): Promise<string[]> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 48;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve([]);
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;
        const buckets = new Map<string, { r: number; g: number; b: number; n: number }>();
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 128) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const key = `${Math.round(r / 28)}-${Math.round(g / 28)}-${Math.round(b / 28)}`;
          const entry = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0 };
          entry.r += r;
          entry.g += g;
          entry.b += b;
          entry.n += 1;
          buckets.set(key, entry);
        }
        const sorted = [...buckets.values()]
          .sort((a, b) => b.n - a.n)
          .slice(0, count)
          .map((c) => {
            const hex = (v: number) =>
              Math.max(0, Math.min(255, Math.round(v / c.n)))
                .toString(16)
                .padStart(2, '0');
            return `#${hex(c.r)}${hex(c.g)}${hex(c.b)}`.toUpperCase();
          });
        resolve(sorted);
      } catch {
        resolve([]);
      }
    };
    img.onerror = () => resolve([]);
    img.src = src;
  });
}
