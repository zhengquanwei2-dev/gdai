// Unified motion vocabulary for navigation, panels, micro-interactions and character choreography.
export const motionTokens = Object.freeze({
  instant: 110,
  control: 160,
  panel: 240,
  route: 280,
  character: 520,
  easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  snappy: 'cubic-bezier(0.22, 1, 0.36, 1)',
});

const animations = new WeakMap();

export function prefersReducedMotion() {
  if (typeof document === 'undefined') return true;
  const value = document.documentElement.dataset.motion;
  return (
    value === 'reduced' ||
    (value !== 'full' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  );
}

export function stopMotion(element) {
  animations.get(element)?.cancel();
  animations.delete(element);
}

export function animateElement(element, keyframes, options = {}) {
  if (!element?.animate) return null;
  stopMotion(element);
  if (prefersReducedMotion() || document.hidden) return null;
  const animation = element.animate(keyframes, {
    duration: motionTokens.panel,
    easing: motionTokens.easing,
    ...options,
  });
  animations.set(element, animation);
  animation.finished.catch(() => {}).finally(() => {
    if (animations.get(element) === animation) animations.delete(element);
  });
  return animation;
}

export function animateLayout(element, before, options = {}) {
  if (!element?.isConnected || !before?.width || !before?.height) return null;
  const after = element.getBoundingClientRect();
  if (!after.width || !after.height) return null;
  return animateElement(
    element,
    [
      {
        transformOrigin: 'top left',
        transform: `translate(${before.left - after.left}px,${before.top - after.top}px) scale(${before.width / after.width},${before.height / after.height})`,
      },
      { transformOrigin: 'top left', transform: 'none' },
    ],
    { duration: motionTokens.character, ...options },
  );
}

export function enterElement(
  element,
  { distance = 10, duration = motionTokens.route, delay = 0, scale = 1 } = {},
) {
  const fromTransform =
    scale !== 1
      ? `translateY(${distance}px) scale(${scale})`
      : `translateY(${distance}px)`;
  return animateElement(
    element,
    [
      { opacity: 0, transform: fromTransform },
      { opacity: 1, transform: 'none' },
    ],
    { duration, delay, fill: delay ? 'backwards' : 'none' },
  );
}

export function staggerEnter(
  elements,
  { distance = 10, duration = 240, step = 36, maxDelay = 220, scale = 0.985 } = {},
) {
  if (prefersReducedMotion() || document.hidden) return;
  const list = [...(elements || [])].filter((el) => el?.animate);
  list.forEach((el, index) => {
    enterElement(el, {
      distance,
      duration,
      delay: Math.min(index * step, maxDelay),
      scale,
    });
  });
}

export function pulsePop(element, { scale = 1.08, duration = 220 } = {}) {
  return animateElement(
    element,
    [
      { transform: 'scale(1)' },
      { transform: `scale(${scale})` },
      { transform: 'scale(1)' },
    ],
    { duration, easing: motionTokens.spring },
  );
}
