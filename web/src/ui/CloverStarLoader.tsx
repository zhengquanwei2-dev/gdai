import React, { useEffect, useRef, useState } from 'react';

export type CloverLoaderScene = 'boot' | 'studio' | 'image' | 'chat' | 'code' | 'share';

const SCENE_CAPTIONS: Record<CloverLoaderScene, string[]> = {
  boot: [
    '星瓣正在展开云端工作空间…',
    '同步你的项目、灵感与工坊状态…',
    '校准东方瓷釉光影与快捷引擎…',
    '马上就绪，轻点星瓣看它翻个跟头～',
  ],
  studio: [
    '正在布置你的专属创作工坊…',
    '载入项目上下文与实时预览链路…',
    '星瓣正在擦亮工具栏…',
  ],
  image: [
    '星瓣正在调配光影与构图…',
    '逐层显影材质与色彩层次…',
    '抛光高光细节，成片即将呈现…',
    '别眨眼，星瓣正在认真显影～',
  ],
  chat: [
    '星瓣正在梳理思路与要点…',
    '推演最佳表达结构…',
    '马上组织好清晰回复…',
  ],
  code: [
    '星瓣正在编排组件与样式…',
    '校验布局秩序与交互细节…',
    '实时预览即将点亮…',
  ],
  share: [
    '正在核验作品公开预览链接…',
    '准备高清互动展示画布…',
  ],
};

const SIZE_PX: Record<'sm' | 'md' | 'lg', number> = {
  sm: 48,
  md: 76,
  lg: 108,
};

const CX = 120;
const CY = 122;
const BASE_R = 72;
const BASE_LOBE = 0.144;
const CYCLE_MS = 4000;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Exact N/E/S/W 4-lobed Star-Petal Jelly silhouette formula (r = R*(1 + lobe*cos(4θ) - 0.018*cos(8θ))),
 * seamlessly morphing lobe depth, rotation, and jelly squash-and-stretch at 60fps.
 */
function buildCloverPath(
  cx: number,
  cy: number,
  radius: number,
  lobeAmp: number,
  rotRad: number,
  sx = 1,
  sy = 1,
): string {
  const N = 72;
  let d = '';
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const local = a - rotRad;
    const r = radius * (1 + lobeAmp * Math.cos(4 * local) - 0.018 * Math.cos(8 * local));
    const x = cx + Math.cos(a) * r * sx;
    const y = cy + Math.sin(a) * r * 1.02 * sy;
    d += (i === 0 ? 'M ' : ' L ') + x.toFixed(1) + ' ' + y.toFixed(1);
  }
  return `${d} Z`;
}

/** Crisp concave 4-point star ✦ matching the AI avatar's central star-pupil geometry */
function buildStarPath(rx: number, ry: number, concavity = 0.22): string {
  const sx = rx * concavity;
  const sy = ry * concavity;
  return (
    `M 0 ${(-ry).toFixed(2)} ` +
    `Q ${sx.toFixed(2)} ${(-sy).toFixed(2)} ${rx.toFixed(2)} 0 ` +
    `Q ${sx.toFixed(2)} ${sy.toFixed(2)} 0 ${ry.toFixed(2)} ` +
    `Q ${(-sx).toFixed(2)} ${sy.toFixed(2)} ${(-rx).toFixed(2)} 0 ` +
    `Q ${(-sx).toFixed(2)} ${(-sy).toFixed(2)} 0 ${(-ry).toFixed(2)} Z`
  );
}

/** Happy curved smile-wink arc matching clover-star-face crescent expression */
function buildCrescentPath(w: number, lift: number, thick: number): string {
  const topY = -lift;
  const innerY = -lift + thick;
  const baseY = lift * 0.36;
  return (
    `M ${(-w).toFixed(2)} ${baseY.toFixed(2)} ` +
    `Q 0 ${topY.toFixed(2)} ${w.toFixed(2)} ${baseY.toFixed(2)} ` +
    `Q 0 ${innerY.toFixed(2)} ${(-w).toFixed(2)} ${baseY.toFixed(2)} Z`
  );
}

/** Playful minimal ink heart matching clover-star-face heart geometry */
function buildHeartPath(scale = 0.88): string {
  const s = (n: number) => (n * scale).toFixed(2);
  return (
    `M 0 ${s(21)} ` +
    `C ${s(-4)} ${s(16)} ${s(-24)} ${s(4)} ${s(-24)} ${s(-9)} ` +
    `C ${s(-24)} ${s(-19)} ${s(-15)} ${s(-25)} ${s(-7)} ${s(-22)} ` +
    `C ${s(-3)} ${s(-20.5)} ${s(-1)} ${s(-17.5)} 0 ${s(-14.5)} ` +
    `C ${s(1)} ${s(-17.5)} ${s(3)} ${s(-20.5)} ${s(7)} ${s(-22)} ` +
    `C ${s(15)} ${s(-25)} ${s(24)} ${s(-19)} ${s(24)} ${s(-9)} ` +
    `C ${s(24)} ${s(4)} ${s(4)} ${s(16)} 0 ${s(21)} Z`
  );
}

const STATIC_CLOVER_D = buildCloverPath(CX, CY, BASE_R, BASE_LOBE, 0, 1, 1);
const STATIC_WALL_D = buildCloverPath(CX + 3, CY + 7.5, BASE_R, BASE_LOBE, 0, 1, 1);
const STATIC_STAR_D = buildStarPath(24.5, 27, 0.22);
const STATIC_CRESCENT_D = buildCrescentPath(21, 11.5, 7.6);
const STATIC_HEART_D = buildHeartPath(0.86);
const MINI_SPARK_D = buildStarPath(7.5, 8.2, 0.24);
const TINY_SPARK_D = buildStarPath(4.8, 5.2, 0.26);

const BURST_ANGLES = [-155, -108, -62, -18, 28, 152].map((deg) => (deg * Math.PI) / 180);

function isMotionReduced(): boolean {
  if (typeof window === 'undefined') return false;
  if (document.documentElement.dataset.motion === 'reduced') return true;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/**
 * Bespoke high-craft kinetic loader distilled directly from the Star-Petal Jelly AI avatar:
 * - Authentic N/E/S/W 4-lobed plush silhouette, bold sumi-ink outline, 3D extruded ink shadow wall & central ✦ star
 * - 60fps zero-react-rerender rAF physics choreography:
 *   1) Soft mochi anticipation squish + curious star glance
 *   2) Joyful mid-air hop + 90° petal-bloom morph + true 3D depth-sorted celadon comet orbit
 *   3) Alternating playful micro-expressions (happy wink crescent -> 8-point starburst -> mini heart pop)
 *   4) Damped harmonic jelly landing wobble + precision celadon halo ripple + brisk eye-blink
 * - Interactive cursor parallax glance & click 360° somersault star-confetti Easter egg
 */
export function CloverStarLoader({
  size = 'md',
  scene = 'boot',
  label,
  sublabel,
  showCaption = true,
  interactive = true,
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg';
  scene?: CloverLoaderScene;
  label?: string;
  sublabel?: string;
  showCaption?: boolean;
  interactive?: boolean;
  className?: string;
}) {
  const px = SIZE_PX[size];
  const captions = SCENE_CAPTIONS[scene] || SCENE_CAPTIONS.boot;
  const [captionIdx, setCaptionIdx] = useState(0);
  const [bursting, setBursting] = useState(false);

  const stageRef = useRef<HTMLSpanElement | null>(null);
  const darkRimRef = useRef<SVGPathElement | null>(null);
  const wallRef = useRef<SVGPathElement | null>(null);
  const bodyRef = useRef<SVGPathElement | null>(null);
  const rippleRef = useRef<SVGCircleElement | null>(null);
  const shadowRef = useRef<SVGEllipseElement | null>(null);
  const coreGroupRef = useRef<SVGGElement | null>(null);
  const starMainRef = useRef<SVGPathElement | null>(null);
  const starSecondRef = useRef<SVGPathElement | null>(null);
  const echoStarRef = useRef<SVGPathElement | null>(null);
  const crescentRef = useRef<SVGPathElement | null>(null);
  const heartRef = useRef<SVGPathElement | null>(null);
  const satLeftRef = useRef<SVGPathElement | null>(null);
  const satRightRef = useRef<SVGPathElement | null>(null);
  const backOrbitRef = useRef<SVGGElement | null>(null);
  const frontOrbitRef = useRef<SVGGElement | null>(null);
  const burstGroupRef = useRef<SVGGElement | null>(null);

  const burstStartRef = useRef<number>(-10000);
  const pointerRef = useRef({ tx: 0, ty: 0, x: 0, y: 0 });
  const burstTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!showCaption || captions.length <= 1) return;
    const id = window.setInterval(() => {
      setCaptionIdx((i) => (i + 1) % captions.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, [showCaption, captions.length]);

  useEffect(() => () => {
    if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
  }, []);

  // Gentle cursor glance tracking
  useEffect(() => {
    if (!interactive) return;
    const onMove = (e: PointerEvent) => {
      const el = stageRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = (e.clientX - cx) / Math.max(r.width * 2.4, 240);
      const dy = (e.clientY - cy) / Math.max(r.height * 2.4, 240);
      const dist = Math.hypot(dx, dy);
      const s = dist > 1 ? 1 / dist : 1;
      pointerRef.current.tx = clamp(dx * s, -1, 1);
      pointerRef.current.ty = clamp(dy * s, -1, 1);
    };
    const onBlur = () => {
      pointerRef.current.tx = 0;
      pointerRef.current.ty = 0;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('blur', onBlur);
    };
  }, [interactive]);

  // 60fps organic physics & choreography loop (automatically paused on reduced motion or hidden tab)
  useEffect(() => {
    let rafId = 0;
    let alive = true;
    const startAt = performance.now();

    const applyStatic = () => {
      darkRimRef.current?.setAttribute('d', STATIC_WALL_D);
      wallRef.current?.setAttribute('d', STATIC_WALL_D);
      bodyRef.current?.setAttribute('d', STATIC_CLOVER_D);
      coreGroupRef.current?.setAttribute('transform', `translate(${CX} ${CY})`);
      starMainRef.current?.setAttribute('d', STATIC_STAR_D);
      starMainRef.current?.setAttribute('opacity', '1');
      starMainRef.current?.setAttribute('transform', '');
      starSecondRef.current?.setAttribute('opacity', '0');
      echoStarRef.current?.setAttribute('opacity', '0');
      crescentRef.current?.setAttribute('opacity', '0');
      heartRef.current?.setAttribute('opacity', '0');
      satLeftRef.current?.setAttribute('opacity', '0');
      satRightRef.current?.setAttribute('opacity', '0');
      rippleRef.current?.setAttribute('opacity', '0');
      backOrbitRef.current?.setAttribute('opacity', '0');
      frontOrbitRef.current?.setAttribute('opacity', '0');
      burstGroupRef.current?.setAttribute('opacity', '0');
      shadowRef.current?.setAttribute('rx', '46');
      shadowRef.current?.setAttribute('opacity', '0.2');
    };

    const tick = (now: number) => {
      if (!alive) return;
      if (isMotionReduced()) {
        rafId = 0;
        applyStatic();
        return;
      }
      if (document.hidden) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const elapsed = now - startAt;
      const cycleIndex = Math.floor(elapsed / CYCLE_MS);
      const p = (elapsed % CYCLE_MS) / CYCLE_MS; // 0..1
      const trickKind = cycleIndex % 3; // 0: happy crescent wink, 1: 8-point starburst, 2: mini heart pop

      // Smooth cursor glance interpolation
      const ptr = pointerRef.current;
      ptr.x += (ptr.tx - ptr.x) * 0.1;
      ptr.y += (ptr.ty - ptr.y) * 0.1;

      // Click somersault Easter egg overlay (0..760ms)
      const burstElapsed = now - burstStartRef.current;
      const burstP = burstElapsed >= 0 && burstElapsed < 760 ? burstElapsed / 760 : -1;

      // === 1. Body Motion: 4-Beat Choreography ===
      let bx = 0;
      let by = 0;
      let sx = 1;
      let sy = 1;
      let lobeAmp = BASE_LOBE;
      let rotRad = 0;
      let starLookX = ptr.x * 6.5;
      let starLookY = ptr.y * 5.5;
      let starRotDeg = 0;
      let starScaleX = 1;
      let starScaleY = 1;

      let mainStarOp = 1;
      let secondStarOp = 0;
      let secondStarRot = 45;
      let echoOp = 0;
      let echoScale = 1;
      let crescentOp = 0;
      let heartOp = 0;
      let heartScale = 0.86;
      let satOp = 0;
      let rippleR = 64;
      let rippleOp = 0;

      if (p < 0.2) {
        // Beat 1: Soft mochi anticipation squish + curious glance
        const u = p / 0.2;
        const squish = Math.sin(u * Math.PI);
        by = squish * 7.5;
        sx = 1 + squish * 0.095;
        sy = 1 - squish * 0.105;
        lobeAmp = BASE_LOBE - squish * 0.024;
        starLookX += Math.sin(u * Math.PI * 2) * 5.5;
        starLookY += squish * 3.5;
      } else if (p < 0.72) {
        // Beat 2 & 3: Joyful mid-air hop + 90° organic petal-bloom waltz + mid-air playful expression
        const u = (p - 0.2) / 0.52;
        const arc = Math.sin(u * Math.PI);
        by = -arc * 22;
        // Slight vertical stretch on takeoff & descent, plump poise at apex
        const stretch = Math.sin(u * Math.PI * 2) * 0.045;
        sx = 1 - arc * 0.03 - stretch;
        sy = 1 + arc * 0.03 + stretch;

        // Smooth 90° rotation (4-fold symmetric -> returns cleanly to iconic N/E/S/W orientation)
        const rotU = clamp((u - 0.06) / 0.78, 0, 1);
        rotRad = easeInOutCubic(rotU) * (Math.PI / 2);

        // Organic petal bloom mid-air (keeps ONE unified continuous contour!)
        lobeAmp = BASE_LOBE + Math.sin(rotU * Math.PI) * 0.072;

        // Subtle horizontal playful sway
        bx = Math.sin(u * Math.PI * 2) * 3.2;

        // Central star counter-twirl during ascent, then alternating playful micro-expression near apex
        const exprStart = 0.34;
        const exprEnd = 0.86;
        if (u < exprStart) {
          const su = u / exprStart;
          starRotDeg = -easeInOutCubic(su) * 90;
          starScaleX = 1 - Math.sin(su * Math.PI) * 0.12;
          starScaleY = 1 - Math.sin(su * Math.PI) * 0.12;
        } else if (u < exprEnd) {
          const eu = (u - exprStart) / (exprEnd - exprStart);
          const env = Math.sin(eu * Math.PI);
          if (trickKind === 0) {
            // Cycle 0: Happy smiling wink crescent + twin cheek sparks
            const morph = clamp(env * 1.45, 0, 1);
            mainStarOp = 1 - morph;
            crescentOp = morph;
            satOp = env * 0.92;
            starLookY -= env * 3;
          } else if (trickKind === 1) {
            // Cycle 1: 8-point dual starburst + echo ring
            starRotDeg = -90 - eu * 90;
            secondStarOp = env * 0.95;
            secondStarRot = 45 + eu * 135;
            echoOp = Math.sin(eu * Math.PI) * 0.55;
            echoScale = 1 + easeOutCubic(eu) * 0.65;
            starScaleX = 1 + env * 0.12;
            starScaleY = 1 + env * 0.12;
          } else {
            // Cycle 2: Playful heart pop
            const morph = clamp(env * 1.5, 0, 1);
            mainStarOp = 1 - morph;
            heartOp = morph;
            heartScale = 0.72 + easeOutBack(clamp(eu * 1.6, 0, 1)) * 0.24 - (eu > 0.65 ? (eu - 0.65) * 0.35 : 0);
            satOp = env * 0.75;
          }
        } else {
          const ru = (u - exprEnd) / (1 - exprEnd);
          starRotDeg = -90 - easeInOutCubic(ru) * 90;
        }
      } else {
        // Beat 4: Damped harmonic jelly landing + precision celadon halo ripple + brisk blink
        const u = (p - 0.72) / 0.28;
        const damp = Math.exp(-u * 4.4);
        const osc = Math.sin(u * Math.PI * 2.6) * damp;
        sx = 1 + osc * 0.135;
        sy = 1 - osc * 0.125;
        by = Math.max(0, osc) * 7.5;
        lobeAmp = BASE_LOBE - osc * 0.018;

        // Harmonic celadon ripple expanding behind landing
        rippleR = 66 + easeOutCubic(u) * 44;
        rippleOp = Math.sin(u * Math.PI) * 0.42;

        // Crisp playful micro-blink right after settling
        if (u > 0.52 && u < 0.84) {
          const bu = (u - 0.52) / 0.32;
          starScaleY = 1 - Math.sin(bu * Math.PI) * 0.84;
          starScaleX = 1 + Math.sin(bu * Math.PI) * 0.12;
        }
      }

      // Layer click somersault Easter egg smoothly on top
      if (burstP >= 0) {
        const hop = Math.sin(burstP * Math.PI);
        by -= hop * 20;
        rotRad += easeOutCubic(burstP) * Math.PI;
        lobeAmp += hop * 0.055;
        starRotDeg += easeOutCubic(burstP) * 360;
        sx *= 1 - hop * 0.05;
        sy *= 1 + hop * 0.07;
      }

      // === 2. Apply Plush Clover Contour & 3D Extruded Ink Wall ===
      const bodyCx = CX + bx;
      const bodyCy = CY + by;
      const wallDx = 3.2 - ptr.x * 3.8 - bx * 0.22;
      const wallDy = 7.4 - ptr.y * 3.0 + Math.max(0, -by * 0.1);

      const bodyD = buildCloverPath(bodyCx, bodyCy, BASE_R, lobeAmp, rotRad, sx, sy);
      const wallD = buildCloverPath(bodyCx + wallDx, bodyCy + wallDy, BASE_R, lobeAmp, rotRad, sx, sy);

      darkRimRef.current?.setAttribute('d', wallD);
      wallRef.current?.setAttribute('d', wallD);
      bodyRef.current?.setAttribute('d', bodyD);

      // === 3. Apply Floor Contact Shadow ===
      const liftRatio = clamp(-by / 26, 0, 1.3);
      const shadowRx = 48 - liftRatio * 14 + (sx - 1) * 28;
      const shadowOp = clamp(0.22 - liftRatio * 0.1 + (sx - 1) * 0.12, 0.07, 0.32);
      shadowRef.current?.setAttribute('cx', (CX + bx * 0.55).toFixed(1));
      shadowRef.current?.setAttribute('rx', shadowRx.toFixed(1));
      shadowRef.current?.setAttribute('opacity', shadowOp.toFixed(3));

      // === 4. Apply Ripple Halo ===
      rippleRef.current?.setAttribute('cx', bodyCx.toFixed(1));
      rippleRef.current?.setAttribute('cy', bodyCy.toFixed(1));
      rippleRef.current?.setAttribute('r', rippleR.toFixed(1));
      rippleRef.current?.setAttribute('opacity', rippleOp.toFixed(3));

      // === 5. Apply Central Star Pupil & Playful Micro-Expressions ===
      const faceX = bodyCx + starLookX;
      const faceY = bodyCy + starLookY;
      coreGroupRef.current?.setAttribute('transform', `translate(${faceX.toFixed(1)} ${faceY.toFixed(1)})`);

      starMainRef.current?.setAttribute('opacity', mainStarOp.toFixed(3));
      starMainRef.current?.setAttribute(
        'transform',
        `rotate(${starRotDeg.toFixed(1)}) scale(${starScaleX.toFixed(3)} ${starScaleY.toFixed(3)})`,
      );

      starSecondRef.current?.setAttribute('opacity', secondStarOp.toFixed(3));
      if (secondStarOp > 0.01) {
        starSecondRef.current?.setAttribute('transform', `rotate(${secondStarRot.toFixed(1)}) scale(0.86)`);
      }

      echoStarRef.current?.setAttribute('opacity', echoOp.toFixed(3));
      if (echoOp > 0.01) {
        echoStarRef.current?.setAttribute('transform', `scale(${echoScale.toFixed(3)})`);
      }

      crescentRef.current?.setAttribute('opacity', crescentOp.toFixed(3));
      if (crescentOp > 0.01) {
        const cs = 0.86 + crescentOp * 0.14;
        crescentRef.current?.setAttribute('transform', `translate(0 3) scale(${cs.toFixed(3)})`);
      }

      heartRef.current?.setAttribute('opacity', heartOp.toFixed(3));
      if (heartOp > 0.01) {
        heartRef.current?.setAttribute('transform', `scale(${clamp(heartScale, 0.2, 1.25).toFixed(3)})`);
      }

      satLeftRef.current?.setAttribute('opacity', satOp.toFixed(3));
      satRightRef.current?.setAttribute('opacity', satOp.toFixed(3));
      if (satOp > 0.01) {
        const satBob = Math.sin(elapsed * 0.012) * 2.5;
        satLeftRef.current?.setAttribute('transform', `translate(-36 ${(satBob - 4).toFixed(1)}) scale(0.88)`);
        satRightRef.current?.setAttribute('transform', `translate(36 ${(-satBob - 4).toFixed(1)}) scale(0.88)`);
      }

      // === 6. True 3D Depth-Sorted Orbiting Celadon Comet Sparkles ===
      // Active primarily during the hop & glide for clean visual restraint
      const orbitAngle = elapsed * 0.0029;
      const orbitTilt = -0.34;
      const cosT = Math.cos(orbitTilt);
      const sinT = Math.sin(orbitTilt);
      const orbitEnv = p > 0.14 && p < 0.82 ? Math.sin(clamp((p - 0.14) / 0.68, 0, 1) * Math.PI) : 0;

      const oxRaw = Math.cos(orbitAngle) * 96;
      const oyRaw = Math.sin(orbitAngle) * 32;
      const oz = Math.sin(orbitAngle); // >0 in front, <0 behind
      const sx1 = bodyCx + oxRaw * cosT - oyRaw * sinT;
      const sy1 = bodyCy + oxRaw * sinT + oyRaw * cosT;
      const spScale = (0.72 + (oz + 1) * 0.28) * (0.4 + orbitEnv * 0.6);

      const ox2Raw = Math.cos(orbitAngle + Math.PI) * 90;
      const oy2Raw = Math.sin(orbitAngle + Math.PI) * 28;
      const oz2 = Math.sin(orbitAngle + Math.PI);
      const sx2 = bodyCx + ox2Raw * cosT - oy2Raw * sinT;
      const sy2 = bodyCy + ox2Raw * sinT + oy2Raw * cosT;
      const sp2Scale = (0.65 + (oz2 + 1) * 0.24) * (0.35 + orbitEnv * 0.65);

      const backEl = backOrbitRef.current;
      const frontEl = frontOrbitRef.current;
      if (backEl && frontEl) {
        const b1 = backEl.children[0] as SVGElement | undefined;
        const b2 = backEl.children[1] as SVGElement | undefined;
        const f1 = frontEl.children[0] as SVGElement | undefined;
        const f2 = frontEl.children[1] as SVGElement | undefined;

        backEl.setAttribute('opacity', orbitEnv > 0.02 ? '1' : '0');
        frontEl.setAttribute('opacity', orbitEnv > 0.02 ? '1' : '0');

        const spin1 = (elapsed * 0.22) % 360;
        const t1 = `translate(${sx1.toFixed(1)} ${sy1.toFixed(1)}) rotate(${spin1.toFixed(1)}) scale(${spScale.toFixed(3)})`;
        const t2 = `translate(${sx2.toFixed(1)} ${sy2.toFixed(1)}) rotate(${(-spin1 * 0.8).toFixed(1)}) scale(${sp2Scale.toFixed(3)})`;

        if (oz >= 0) {
          f1?.setAttribute('transform', t1);
          f1?.setAttribute('opacity', orbitEnv.toFixed(3));
          b1?.setAttribute('opacity', '0');
        } else {
          b1?.setAttribute('transform', t1);
          b1?.setAttribute('opacity', (orbitEnv * 0.72).toFixed(3));
          f1?.setAttribute('opacity', '0');
        }

        if (oz2 >= 0) {
          f2?.setAttribute('transform', t2);
          f2?.setAttribute('opacity', (orbitEnv * 0.85).toFixed(3));
          b2?.setAttribute('opacity', '0');
        } else {
          b2?.setAttribute('transform', t2);
          b2?.setAttribute('opacity', (orbitEnv * 0.58).toFixed(3));
          f2?.setAttribute('opacity', '0');
        }
      }

      // === 7. Click Confetti Micro-Star Burst ===
      const burstG = burstGroupRef.current;
      if (burstG) {
        if (burstP >= 0) {
          burstG.setAttribute('opacity', '1');
          const dist = easeOutCubic(burstP) * 96 + 34;
          const bOp = burstP < 0.2 ? burstP / 0.2 : 1 - (burstP - 0.2) / 0.8;
          const bScale = (1 - burstP * 0.45) * 1.05;
          for (let i = 0; i < BURST_ANGLES.length; i++) {
            const child = burstG.children[i] as SVGElement | undefined;
            if (!child) continue;
            const ang = BURST_ANGLES[i];
            const pxB = bodyCx + Math.cos(ang) * dist;
            const pyB = bodyCy + Math.sin(ang) * dist;
            child.setAttribute(
              'transform',
              `translate(${pxB.toFixed(1)} ${pyB.toFixed(1)}) rotate(${(burstP * 180 + i * 30).toFixed(1)}) scale(${bScale.toFixed(3)})`,
            );
            child.setAttribute('opacity', clamp(bOp, 0, 1).toFixed(3));
          }
        } else {
          burstG.setAttribute('opacity', '0');
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (!alive || rafId) return;
      if (isMotionReduced()) {
        applyStatic();
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const onMotionChange = () => {
      if (isMotionReduced()) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        applyStatic();
      } else {
        startLoop();
      }
    };

    const mql = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    mql?.addEventListener?.('change', onMotionChange);
    const mo = new MutationObserver(onMotionChange);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });

    startLoop();
    return () => {
      alive = false;
      mql?.removeEventListener?.('change', onMotionChange);
      mo.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleTap = () => {
    if (!interactive) return;
    burstStartRef.current = performance.now();
    setBursting(false);
    window.requestAnimationFrame(() => setBursting(true));
    setCaptionIdx((i) => (i + 1) % captions.length);
    if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => {
      setBursting(false);
      burstTimerRef.current = null;
    }, 760);
  };

  const activeCaption = label || captions[captionIdx % captions.length];
  const activeSub = sublabel ?? (label && showCaption ? captions[captionIdx % captions.length] : '');

  const glyph = (
    <span
      ref={stageRef}
      className={`ms-cl-loader-stage ${bursting ? 'is-burst' : ''}`}
      style={{ width: px, height: px }}
    >
      <svg
        className="ms-cl-svg"
        viewBox="0 0 240 240"
        width={px}
        height={px}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Soft sculptural floor contact shadow */}
        <ellipse
          ref={shadowRef}
          className="ms-cl-floor-shadow"
          cx={CX}
          cy="218"
          rx="46"
          ry="8.5"
          opacity="0.2"
        />

        {/* Landing harmonic celadon ripple halo */}
        <circle
          ref={rippleRef}
          className="ms-cl-ripple"
          cx={CX}
          cy={CY}
          r="66"
          stroke="var(--brand)"
          strokeWidth="3.2"
          opacity="0"
        />

        {/* Back layer of 3D depth-sorted orbital comet sparkles */}
        <g ref={backOrbitRef} opacity="0">
          <path d={MINI_SPARK_D} fill="var(--brand)" />
          <path d={TINY_SPARK_D} className="ms-cl-ink-accent" />
        </g>

        {/* Dark-mode crisp outer halo rim so the bold ink edge separates cleanly on dark cards */}
        <path
          ref={darkRimRef}
          className="ms-cl-dark-rim"
          d={STATIC_WALL_D}
          fill="none"
          strokeWidth="16"
          strokeLinejoin="round"
        />

        {/* Authentic 3D extruded ink shadow wall (exact clover-ink depth grammar) */}
        <path
          ref={wallRef}
          className="ms-cl-wall"
          d={STATIC_WALL_D}
          fill="#0b0c0e"
          stroke="#0b0c0e"
          strokeWidth="10.8"
          strokeLinejoin="round"
        />

        {/* Authentic N/E/S/W plush 4-lobed Star-Petal Jelly porcelain body */}
        <path
          ref={bodyRef}
          className="ms-cl-body"
          d={STATIC_CLOVER_D}
          fill="#ffffff"
          stroke="#0b0c0e"
          strokeWidth="10.8"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Central bold 4-point star ✦ pupil & playful micro-expressions */}
        <g ref={coreGroupRef} transform={`translate(${CX} ${CY})`}>
          <path
            ref={echoStarRef}
            d={STATIC_STAR_D}
            fill="none"
            stroke="var(--brand)"
            strokeWidth="3.2"
            opacity="0"
          />
          <path ref={starSecondRef} d={STATIC_STAR_D} fill="var(--brand)" opacity="0" />
          <path ref={starMainRef} d={STATIC_STAR_D} fill="#0b0c0e" opacity="1" />
          <path ref={crescentRef} d={STATIC_CRESCENT_D} fill="#0b0c0e" opacity="0" />
          <path ref={heartRef} d={STATIC_HEART_D} fill="#0b0c0e" opacity="0" />
          <path ref={satLeftRef} d={TINY_SPARK_D} fill="var(--brand)" opacity="0" />
          <path ref={satRightRef} d={TINY_SPARK_D} fill="var(--brand)" opacity="0" />
        </g>

        {/* Front layer of 3D depth-sorted orbital comet sparkles */}
        <g ref={frontOrbitRef} opacity="0">
          <path d={MINI_SPARK_D} fill="var(--brand)" />
          <path d={TINY_SPARK_D} className="ms-cl-ink-accent" />
        </g>

        {/* Click Easter egg radial confetti micro-stars */}
        <g ref={burstGroupRef} opacity="0">
          {BURST_ANGLES.map((_, idx) => (
            <path
              key={idx}
              d={idx % 2 === 0 ? MINI_SPARK_D : TINY_SPARK_D}
              fill={idx % 2 === 0 ? 'var(--brand)' : '#0b0c0e'}
              className={idx % 2 === 0 ? undefined : 'ms-cl-ink-accent'}
            />
          ))}
        </g>
      </svg>
    </span>
  );

  return (
    <div
      className={`ms-cl-loader ms-cl-size-${size} ${className}`.trim()}
      role="status"
      aria-live="polite"
    >
      {interactive ? (
        <button
          type="button"
          className="ms-cl-trigger"
          onClick={handleTap}
          aria-label={`${activeCaption}，轻点星瓣触发翻滚彩蛋`}
          title="轻点星瓣触发翻滚加速彩蛋"
        >
          {glyph}
        </button>
      ) : (
        glyph
      )}
      {(showCaption || label) && (
        <div className="ms-cl-copy">
          <strong className="ms-cl-title">{activeCaption}</strong>
          {activeSub && <span className="ms-cl-sub">{activeSub}</span>}
        </div>
      )}
    </div>
  );
}
