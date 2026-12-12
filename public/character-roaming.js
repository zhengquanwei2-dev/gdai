import { prefersReducedMotion } from './motion.js';

// Keep movement inside the available input width, including after a resize.
export function advanceWalk({ x, direction, width, distance }) {
  const limit = Math.max(0, width);
  x = Math.max(0, Math.min(limit, x));
  if (!limit) return { x: 0, direction, edge: true };
  const next = x + direction * distance;
  return { x: Math.max(0, Math.min(limit, next)), direction: next >= limit ? -1 : next <= 0 ? 1 : direction, edge: next >= limit || next <= 0 };
}

export function createCharacterRoaming(stage) {
  const rover = stage.querySelector('[data-character-rover]');
  let frame = 0, previous = 0, x = 0, direction = 1, until = 0, initialized = false, visible = true;
  let width = 0;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const measure = () => {
    if (stage.dataset.mode === 'compact') {
      width = 0;
      rover.style.transform = 'none';
      return;
    }
    width = Math.max(0, stage.clientWidth - rover.offsetWidth);
    if (!initialized && stage.clientWidth) { x = width * .42; initialized = true; }
    x = Math.max(0, Math.min(width, x));
    rover.style.transform = `translate3d(${x}px,0,0)`;
  };
  const allowed = () => stage.dataset.mode !== 'compact' && !document.hidden && visible && stage.getClientRects().length && !prefersReducedMotion()
    && (stage.dataset.scene || 'idle') === 'idle' && !inputScope()?.contains(document.activeElement);
  const inputScope = () => stage.closest('[data-composer-slot]') || stage.closest('[data-character-slot]')?.parentElement;
  function stop() {
    cancelAnimationFrame(frame); frame = 0; previous = 0; stage.dataset.walking = 'false';
  }
  function tick(time) {
    frame = 0;
    if (!allowed()) { stop(); return; }
    const delta = previous ? Math.min(40, time - previous) : 0;
    previous = time;
    if (time > until && width > 8) {
      const next = advanceWalk({ x, direction, width, distance: delta * .027 });
      x = next.x;
      stage.dataset.direction = direction < 0 ? 'left' : 'right';
      stage.dataset.walking = 'true';
      rover.style.transform = `translate3d(${x}px,0,0)`;
      if (next.edge) { direction = next.direction; until = time + 1600 + Math.random() * 1800; stage.dataset.walking = 'false'; }
    } else stage.dataset.walking = 'false';
    frame = requestAnimationFrame(tick);
  }
  function refresh() { measure(); if (allowed()) { if (!frame) frame = requestAnimationFrame(tick); } else stop(); }
  const resize = new ResizeObserver(refresh); resize.observe(stage); resize.observe(rover);
  const observer = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting !== false; refresh(); }); observer.observe(stage);
  const focus = () => queueMicrotask(refresh);
  document.addEventListener('focusin', focus); document.addEventListener('focusout', focus);
  document.addEventListener('visibilitychange', refresh);
  document.addEventListener('moshu-motion-change', refresh);
  stage.addEventListener('character-state-change', refresh);
  media.addEventListener('change', refresh);
  refresh();
  return { refresh, destroy() { stop(); resize.disconnect(); observer.disconnect(); document.removeEventListener('focusin', focus); document.removeEventListener('focusout', focus); document.removeEventListener('visibilitychange', refresh); document.removeEventListener('moshu-motion-change', refresh); stage.removeEventListener('character-state-change', refresh); media.removeEventListener('change', refresh); } };
}
