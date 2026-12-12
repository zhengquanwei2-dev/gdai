/* Moshu Studio — Interactive Motion & FX Engine (v3)
 * Inspired by Linear, Raycast, Magic UI, Aceternity UI & Framer Motion.
 * Purely additive, zero layout shift, full prefers-reduced-motion support.
 */

const REDUCED_QUERY = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const isReduced = () =>
  document.documentElement.dataset.motion === 'reduced' ||
  Boolean(REDUCED_QUERY?.matches);

const SPOTLIGHT_SELECTORS = [
  '.launch-card',
  '.library-item',
  '.ps-card-group',
  '.ps-test',
  '.ps-voice-section',
  '.ps-setup-progress li',
  '.ps-defaults',
  '.ps-comfy',
  '.ps-appearance',
  '.im-card',
  '.im-thumb',
  '.im-preview-frame',
  '.fusion-card',
  '.resource-card',
  '.tool-card',
  '.ss-paragraph',
  '.ss-voices',
].join(',');

const TILT_SELECTORS = [
  '.launch-card',
  '.im-thumb',
  '.ps-setup-progress li',
  '.fusion-card',
  '.resource-card',
].join(',');

const MAGNETIC_SELECTORS = [
  '.new-chat',
  '.send-btn',
  '.theme-toggle-btn',
  '.im-submit',
  '.cmd-trigger',
].join(',');

const RIPPLE_SELECTORS = [
  '.button.primary',
  '.new-chat',
  '.launch-card',
  '.im-submit',
  '.ps-role-chip',
  '.send-btn',
].join(',');

/* ---------- 1. Route Progress Shimmer Bar ---------- */
let routeBar = null;
let routeTimer = 0;
function ensureRouteBar() {
  if (routeBar) return routeBar;
  routeBar = document.createElement('div');
  routeBar.id = 'fx-route-bar';
  routeBar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(routeBar);
  return routeBar;
}
export function pulseRouteBar() {
  if (isReduced()) return;
  const bar = ensureRouteBar();
  clearTimeout(routeTimer);
  bar.classList.remove('is-done', 'is-active');
  void bar.offsetWidth;
  bar.classList.add('is-active');
  routeTimer = setTimeout(() => {
    bar.classList.add('is-done');
    routeTimer = setTimeout(() => bar.classList.remove('is-active', 'is-done'), 320);
  }, 240);
}

/* ---------- 2. Micro-Sparkle Particle Burst Canvas ---------- */
let burstCanvas = null;
let burstCtx = null;
let particles = [];
let burstRaf = 0;

function ensureBurstCanvas() {
  if (burstCanvas) return burstCanvas;
  burstCanvas = document.createElement('canvas');
  burstCanvas.className = 'fx-burst-canvas';
  burstCanvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(burstCanvas);
  burstCtx = burstCanvas.getContext('2d');
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    burstCanvas.width = Math.floor(window.innerWidth * dpr);
    burstCanvas.height = Math.floor(window.innerHeight * dpr);
    burstCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize, { passive: true });
  return burstCanvas;
}

export function spawnSparkles(x, y, count = 12) {
  if (isReduced()) return;
  ensureBurstCanvas();
  const isDark = document.documentElement.dataset.theme === 'dark';
  const palette = isDark
    ? ['#34d399', '#2dd4bf', '#38bdf8', '#a7f3d0', '#fbbf24']
    : ['#10b981', '#0d9488', '#0ea5e9', '#34d399', '#f59e0b'];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const speed = 1.8 + Math.random() * 3.4;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.9,
      size: 2 + Math.random() * 2.6,
      alpha: 1,
      decay: 0.024 + Math.random() * 0.018,
      color: palette[i % palette.length],
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 0.22,
      shape: i % 3 === 0 ? 'diamond' : 'circle',
    });
  }
  if (!burstRaf) burstRaf = requestAnimationFrame(tickBurst);
}

function tickBurst() {
  if (!burstCtx || !particles.length) {
    burstRaf = 0;
    if (burstCtx && burstCanvas) burstCtx.clearRect(0, 0, burstCanvas.width, burstCanvas.height);
    return;
  }
  burstCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.09;
    p.vx *= 0.97;
    p.alpha -= p.decay;
    p.rot += p.vrot;
    if (p.alpha <= 0) {
      particles.splice(i, 1);
      continue;
    }
    burstCtx.save();
    burstCtx.globalAlpha = Math.max(0, p.alpha);
    burstCtx.fillStyle = p.color;
    burstCtx.translate(p.x, p.y);
    burstCtx.rotate(p.rot);
    if (p.shape === 'diamond') {
      const s = p.size * 1.15;
      burstCtx.beginPath();
      burstCtx.moveTo(0, -s);
      burstCtx.lineTo(s * 0.72, 0);
      burstCtx.lineTo(0, s);
      burstCtx.lineTo(-s * 0.72, 0);
      burstCtx.closePath();
      burstCtx.fill();
    } else {
      burstCtx.beginPath();
      burstCtx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
      burstCtx.fill();
    }
    burstCtx.restore();
  }
  burstRaf = requestAnimationFrame(tickBurst);
}

/* ---------- 3. Pointer Spotlight + 3D Micro-Tilt + Magnetic Pull ---------- */
let activeTilt = null;
let activeMagnetic = null;

function initPointerFX() {
  document.addEventListener(
    'pointermove',
    (e) => {
      if (isReduced() || e.pointerType === 'touch') return;
      const target = e.target;
      if (!(target instanceof Element)) return;

      // Spotlight tracking
      const card = target.closest(SPOTLIGHT_SELECTORS);
      if (card) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--fx-x', `${(e.clientX - rect.left).toFixed(1)}px`);
        card.style.setProperty('--fx-y', `${(e.clientY - rect.top).toFixed(1)}px`);
      }

      // 3D Micro-Tilt
      const tiltEl = target.closest(TILT_SELECTORS);
      if (activeTilt && activeTilt !== tiltEl) {
        activeTilt.style.removeProperty('--fx-rx');
        activeTilt.style.removeProperty('--fx-ry');
        activeTilt.classList.remove('fx-tilting');
        activeTilt = null;
      }
      if (tiltEl) {
        const rect = tiltEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
          const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
          const maxTilt = tiltEl.matches('.im-thumb') ? 5.5 : 3.6;
          tiltEl.style.setProperty('--fx-rx', `${(-ny * maxTilt).toFixed(2)}deg`);
          tiltEl.style.setProperty('--fx-ry', `${(nx * maxTilt).toFixed(2)}deg`);
          tiltEl.classList.add('fx-tilting');
          activeTilt = tiltEl;
        }
      }

      // Magnetic micro-pull
      const magEl = target.closest(MAGNETIC_SELECTORS);
      if (activeMagnetic && activeMagnetic !== magEl) {
        activeMagnetic.style.removeProperty('--fx-mx');
        activeMagnetic.style.removeProperty('--fx-my');
        activeMagnetic = null;
      }
      if (magEl && !magEl.disabled) {
        const rect = magEl.getBoundingClientRect();
        const dx = ((e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)) * 3.2;
        const dy = ((e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)) * 2.4;
        magEl.style.setProperty('--fx-mx', `${Math.max(-3.5, Math.min(3.5, dx)).toFixed(2)}px`);
        magEl.style.setProperty('--fx-my', `${Math.max(-2.5, Math.min(2.5, dy)).toFixed(2)}px`);
        activeMagnetic = magEl;
      }
    },
    { passive: true },
  );

  document.addEventListener(
    'pointerleave',
    () => {
      if (activeTilt) {
        activeTilt.style.removeProperty('--fx-rx');
        activeTilt.style.removeProperty('--fx-ry');
        activeTilt.classList.remove('fx-tilting');
        activeTilt = null;
      }
      if (activeMagnetic) {
        activeMagnetic.style.removeProperty('--fx-mx');
        activeMagnetic.style.removeProperty('--fx-my');
        activeMagnetic = null;
      }
    },
    { passive: true },
  );

  // Tactile click ripple + micro-sparkle burst on key actions
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (isReduced() || e.button !== 0) return;
      const target = e.target;
      if (!(target instanceof Element)) return;
      const el = target.closest(RIPPLE_SELECTORS);
      if (!el || el.disabled) return;
      const rect = el.getBoundingClientRect();
      const ripple = document.createElement('span');
      ripple.className = 'fx-ripple';
      const size = Math.max(rect.width, rect.height) * 1.45;
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      el.appendChild(ripple);
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true });

      if (el.matches('.button.primary, .send-btn, .im-submit, .new-chat')) {
        spawnSparkles(e.clientX, e.clientY, 10);
      }
    },
    { passive: true },
  );
}

/* ---------- 4. Living Interactive Constellation / Aurora Canvas on Home ---------- */
let homeCanvasCleanup = null;

function mountHomeCanvas(homeEl) {
  if (!homeEl || homeEl.querySelector('.fx-home-bg')) return;
  if (homeCanvasCleanup) {
    homeCanvasCleanup();
    homeCanvasCleanup = null;
  }

  const wrap = document.createElement('div');
  wrap.className = 'fx-home-bg';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = `<div class="fx-aurora fx-aurora-a"></div><div class="fx-aurora fx-aurora-b"></div><canvas class="fx-home-canvas"></canvas>`;
  homeEl.prepend(wrap);

  const canvas = wrap.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let raf = 0;
  let alive = true;
  let pointer = { x: -9999, y: -9999, active: false };
  let nodes = [];

  const buildNodes = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = homeEl.getBoundingClientRect();
    width = Math.max(320, Math.floor(rect.width));
    height = Math.max(320, Math.floor(rect.height));
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.min(44, Math.max(18, Math.floor((width * height) / 22000)));
    nodes = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.28,
      vy: (Math.random() - 0.5) * 0.28,
      r: 1.3 + (idx % 3) * 0.65,
      phase: Math.random() * Math.PI * 2,
    }));
  };

  buildNodes();

  const ro = new ResizeObserver(() => buildNodes());
  ro.observe(homeEl);

  const onMove = (e) => {
    const rect = homeEl.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.active = true;
  };
  const onLeave = () => {
    pointer.active = false;
  };
  homeEl.addEventListener('pointermove', onMove, { passive: true });
  homeEl.addEventListener('pointerleave', onLeave, { passive: true });

  const draw = (time) => {
    if (!alive || !homeEl.isConnected) {
      cleanup();
      return;
    }
    if (isReduced() || document.hidden) {
      ctx.clearRect(0, 0, width, height);
      raf = 0;
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isDark = document.documentElement.dataset.theme === 'dark';
    const dotRgb = isDark ? '52, 211, 153' : '16, 145, 108';
    const linkRgb = isDark ? '45, 212, 191' : '13, 148, 136';
    const maxDist = 135;
    const pointerRadius = 175;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < -10) n.x = width + 10;
      if (n.x > width + 10) n.x = -10;
      if (n.y < -10) n.y = height + 10;
      if (n.y > height + 10) n.y = -10;

      // Gentle cursor attraction/lift
      let boost = 0;
      if (pointer.active) {
        const dx = pointer.x - n.x;
        const dy = pointer.y - n.y;
        const dist = Math.hypot(dx, dy);
        if (dist < pointerRadius && dist > 1) {
          boost = 1 - dist / pointerRadius;
          n.x += (dx / dist) * boost * 0.24;
          n.y += (dy / dist) * boost * 0.24;
        }
      }

      const pulse = 0.55 + 0.45 * Math.sin(time * 0.0016 + n.phase);
      const baseAlpha = isDark ? 0.11 : 0.14;
      const alpha = Math.min(0.65, baseAlpha * pulse + boost * 0.42);

      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r + boost * 1.4, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${dotRgb}, ${alpha.toFixed(3)})`;
      ctx.fill();

      // Connect nearby nodes
      for (let j = i + 1; j < nodes.length; j++) {
        const m = nodes[j];
        const d = Math.hypot(n.x - m.x, n.y - m.y);
        if (d < maxDist) {
          const lineAlpha = (1 - d / maxDist) * (isDark ? 0.13 : 0.09) + boost * 0.12;
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(m.x, m.y);
          ctx.strokeStyle = `rgba(${linkRgb}, ${lineAlpha.toFixed(3)})`;
          ctx.lineWidth = 0.85;
          ctx.stroke();
        }
      }

      // Connect near cursor
      if (pointer.active && boost > 0.1) {
        ctx.beginPath();
        ctx.moveTo(n.x, n.y);
        ctx.lineTo(pointer.x, pointer.y);
        ctx.strokeStyle = `rgba(${dotRgb}, ${(boost * (isDark ? 0.26 : 0.2)).toFixed(3)})`;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }

    raf = requestAnimationFrame(draw);
  };

  if (!isReduced()) raf = requestAnimationFrame(draw);

  const onVis = () => {
    if (!document.hidden && alive && !raf && !isReduced()) raf = requestAnimationFrame(draw);
  };
  document.addEventListener('visibilitychange', onVis);

  const cleanup = () => {
    alive = false;
    cancelAnimationFrame(raf);
    ro.disconnect();
    homeEl.removeEventListener('pointermove', onMove);
    homeEl.removeEventListener('pointerleave', onLeave);
    document.removeEventListener('visibilitychange', onVis);
  };
  homeCanvasCleanup = cleanup;
}

/* ---------- 5. Physics Sliding Tab Pill Indicator (layoutId style) ---------- */
const INDICATOR_CONTAINERS = [
  { container: '.ps-nav', item: 'button[aria-current="page"]' },
  { container: '.project-tabs', item: 'a[aria-current="page"], button[aria-current="page"]' },
  { container: '.im-mode-switch', item: 'button[aria-pressed="true"]' },
  { container: '.im-modes', item: 'button[aria-pressed="true"]' },
  { container: '.im-stage-tones', item: 'button[aria-pressed="true"]' },
  { container: '.im-filter-pills', item: 'button[aria-pressed="true"]' },
  { container: '.fusion-filter-tabs', item: 'button[aria-pressed="true"]' },
  { container: '.project-view-switch', item: 'button[aria-pressed="true"]' },
  { container: '.wf-mode-switch', item: 'button[aria-pressed="true"]' },
  { container: '.preview-devices', item: 'button[aria-pressed="true"]' },
  { container: '.desk-intent-switch', item: 'button[aria-pressed="true"]' },
];

const lastIndicatorRects = new WeakMap();

function syncTabIndicators() {
  for (const { container: cSel, item: iSel } of INDICATOR_CONTAINERS) {
    for (const container of document.querySelectorAll(cSel)) {
      const active = container.querySelector(iSel);
      let pill = container.querySelector(':scope > .fx-tab-indicator');
      if (!active) {
        if (pill) pill.style.opacity = '0';
        continue;
      }
      if (!pill) {
        pill = document.createElement('span');
        pill.className = 'fx-tab-indicator';
        pill.setAttribute('aria-hidden', 'true');
        container.classList.add('fx-has-indicator');
        container.prepend(pill);
      }
      const cRect = container.getBoundingClientRect();
      const aRect = active.getBoundingClientRect();
      if (aRect.width === 0 || aRect.height === 0) continue;

      const x = aRect.left - cRect.left + container.scrollLeft;
      const y = aRect.top - cRect.top + container.scrollTop;
      const prev = lastIndicatorRects.get(container);

      if (!prev || isReduced()) {
        pill.style.transition = 'none';
        pill.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        pill.style.width = `${aRect.width}px`;
        pill.style.height = `${aRect.height}px`;
        pill.style.opacity = '1';
        void pill.offsetWidth;
        pill.style.transition = '';
      } else {
        pill.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        pill.style.width = `${aRect.width}px`;
        pill.style.height = `${aRect.height}px`;
        pill.style.opacity = '1';
      }
      lastIndicatorRects.set(container, { x, y, w: aRect.width, h: aRect.height });
    }
  }
}

/* ---------- 6. Staggered Cascade Entrances & Scroll-Reactive Topbar ---------- */
function applyStaggerReveal(root) {
  if (isReduced() || !root) return;
  const groups = [
    '.launch-grid > .launch-card',
    '.library-list > .library-item',
    '.ps-provider-detail > .ps-provider-form > .ps-card-group, .ps-provider-detail > .ps-setup-progress, .ps-provider-detail > .ps-test, .ps-provider-detail > .ps-voice-section',
    '.ps-setup-progress li',
    '.im-gallery > .im-thumb',
    '.fusion-grid > .fusion-card',
  ];
  for (const sel of groups) {
    const items = root.querySelectorAll(sel);
    if (!items.length) continue;
    items.forEach((item, idx) => {
      if (item.dataset.fxRevealed) return;
      item.dataset.fxRevealed = '1';
      item.style.setProperty('--fx-delay', `${Math.min(idx, 10) * 42}ms`);
      item.classList.add('fx-stagger-in');
    });
  }
}

function initScrollElevation() {
  const screen = document.getElementById('screen');
  const topbar = document.getElementById('topbar');
  if (!screen || !topbar) return;
  const update = () => {
    const scrolled = screen.scrollTop > 8;
    topbar.classList.toggle('is-scrolled', scrolled);
  };
  screen.addEventListener('scroll', update, { passive: true });
  update();
}

/* ---------- 7. MutationObserver Auto-Wire ---------- */
let syncQueued = false;
function scheduleSync() {
  if (syncQueued) return;
  syncQueued = true;
  requestAnimationFrame(() => {
    syncQueued = false;
    const screen = document.getElementById('screen');
    const home = screen?.querySelector('.home');
    if (home) mountHomeCanvas(home);
    else if (homeCanvasCleanup) {
      homeCanvasCleanup();
      homeCanvasCleanup = null;
    }
    syncTabIndicators();
    applyStaggerReveal(screen);
  });
}

let initialized = false;
export function initFxEngine() {
  if (initialized) return;
  initialized = true;

  initPointerFX();
  initScrollElevation();

  const screen = document.getElementById('screen');
  if (screen) {
    const observer = new MutationObserver(() => scheduleSync());
    observer.observe(screen, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-pressed'] });
  }

  window.addEventListener('hashchange', () => {
    pulseRouteBar();
    scheduleSync();
  });
  window.addEventListener('resize', () => syncTabIndicators(), { passive: true });

  // Expose lightweight global hooks for mascot / copy / generation bursts
  window.__moshuFx = {
    sparkle: spawnSparkles,
    pulseRouteBar,
    sync: scheduleSync,
  };

  scheduleSync();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initFxEngine, { once: true });
} else {
  initFxEngine();
}
