import { useSyncExternalStore } from 'react';
import type { OrbPreferences } from './orbPrefs';

const reducedQuery = '(prefers-reduced-motion: reduce)';

export function isOrbReduced() {
  return typeof window === 'undefined' || document.documentElement.dataset.motion === 'reduced' ||
    Boolean(window.matchMedia?.(reducedQuery).matches);
}

function observeMotion(notify: () => void) {
  const media = window.matchMedia?.(reducedQuery);
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  media?.addEventListener('change', notify);
  return () => {
    observer.disconnect();
    media?.removeEventListener('change', notify);
  };
}

export function useOrbReduced() {
  return useSyncExternalStore(observeMotion, isOrbReduced, () => true);
}

export function isOrbQuiet() {
  if (typeof document === 'undefined' || document.visibilityState === 'hidden') return true;
  return Boolean(document.querySelector(
    '.ms-shell.is-zen, [data-recording=true], .is-recording, [data-focus-mode=true], [aria-label^=专注舱运行中] .ms-live-dot, [data-orb-preview], [role="dialog"]:not([data-state="closed"]), dialog[open]',
  ));
}

export function isOrbPaused() {
  if (isOrbQuiet()) return true;
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active instanceof HTMLElement && (active.isContentEditable || !!active.closest('input, textarea, select, .cm-editor'));
}

const mouths = {
  minimal: 'M -11 44 Q 0 52 11 44',
  cute: 'M -17 43 Q -10 56 0 44 Q 10 56 17 43',
  wave: 'M -18 45 H -13 L -7 36 L 0 54 L 7 36 L 13 45 H 18',
};

/** The clover face currently accepts the SDK mouth attribute but leaves setMouth empty. */
export function applyOrbStyle(element: HTMLElement, prefs: OrbPreferences) {
  const core = element.shadowRoot?.querySelector('clover-star-face')?.shadowRoot;
  const group = core?.querySelector('#coreGroup');
  const body = core?.querySelector<SVGGElement>('#rootGroup');
  if (!group || !body) return;
  group.querySelector('[data-orb-mouth]')?.remove();
  if (prefs.mouth !== 'none') {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.dataset.orbMouth = prefs.mouth;
    path.setAttribute('d', mouths[prefs.mouth]);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#0b0c0e');
    path.setAttribute('stroke-width', '5.5');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    group.append(path);
  }

  // Gentle keeps facial cues and removes the large tilt/jump transform from the body.
  body.style.transform = prefs.amplitude === 'gentle' ? 'none' : '';
  element.dataset.amplitude = prefs.amplitude;
  let bounce: Animation | undefined;
  function onState(event: Event) {
    const action = (event as CustomEvent<{ state: string }>).detail?.state;
    if (action === 'idle' || action === 'speaking' || action === 'listening') return;
    if (prefs.amplitude !== 'lively' || isOrbReduced()) return;
    bounce?.cancel();
    bounce = element.animate?.([
      { transform: 'none' },
      { transform: 'translateY(-9%) scale(1.09) rotate(-5deg)' },
      { transform: 'translateY(2%) scale(0.96) rotate(3deg)' },
      { transform: 'none' },
    ], { duration: 660, easing: 'ease-in-out' });
  }
  element.addEventListener('face-state', onState);
  return () => {
    bounce?.cancel();
    element.removeEventListener('face-state', onState);
  };
}
