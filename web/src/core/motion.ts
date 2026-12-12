import { useLayoutEffect, useRef, useState } from 'react';

export function reduceMotion() {
  return document.documentElement.dataset.motion === 'reduced' ||
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

// Only the selected button paints a moving background. Labels, hit areas and
// keyboard focus stay put. Measure on selection, never while the page scrolls.
export function useTabMotion(value: string) {
  const list = useRef<HTMLDivElement>(null);
  const previous = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const group = list.current;
    const current = group?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (!group || !current) return;
    const old = previous.current;
    previous.current = current;
    if (old === current) return;
    const reduced = reduceMotion();
    if (old && group.contains(old) && !reduced) {
      const a = old.getBoundingClientRect();
      const b = current.getBoundingClientRect();
      if (a.width && b.width && Math.abs(a.top - b.top) < 2) {
        current.style.setProperty('--gd-tab-x', (a.left - b.left) + 'px');
        current.style.setProperty('--gd-tab-scale', String(a.width / b.width));
        current.dataset.travel = 'true';
      }
    }
    if (group.scrollWidth > group.clientWidth) {
      const tab = current.getBoundingClientRect();
      const bounds = group.getBoundingClientRect();
      if (tab.left < bounds.left || tab.right > bounds.right) {
        group.scrollBy({
          left: tab.left + tab.width / 2 - bounds.left - bounds.width / 2,
          behavior: old && !reduced ? 'smooth' : 'instant',
        });
      }
    }
    return () => { delete current.dataset.travel; };
  }, [value]);
  return list;
}

// Store the indicator's last screen position before React switches shells.
let previousIcon: { x: number; at: number } | undefined;
export function prepareArrival(back: boolean) {
  document.documentElement.style.setProperty('--gd-arrival-y', back ? '-6px' : '7px');
  const icon = document.querySelector('.gdai-mobile-nav [aria-current] .gdai-tab-icon');
  previousIcon = icon && !reduceMotion()
    ? { x: icon.getBoundingClientRect().left, at: performance.now() }
    : undefined;
}

export function useMobileIndicator(active: string) {
  const nav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const icon = nav.current?.querySelector<HTMLElement>('[aria-current] .gdai-tab-icon');
    const from = previousIcon;
    previousIcon = undefined;
    if (!icon || !from || performance.now() - from.at > 600 || reduceMotion()) return;
    const delta = from.x - icon.getBoundingClientRect().left;
    if (Math.abs(delta) < 1) return;
    icon.style.setProperty('--gd-tab-x', delta + 'px');
    icon.dataset.travel = 'true';
    icon.addEventListener('animationend', () => { delete icon.dataset.travel; }, { once: true });
  }, [active]);
  return nav;
}

/** Keep lazy content mounted briefly for CSS exit; never postpone its state change. */
export function useExitPresence<T>(value: T | null): T | null {
  const [retained, retain] = useState(value);
  useLayoutEffect(() => {
    if (value != null || reduceMotion()) {
      retain(value);
      return;
    }
    if (retained == null) return;
    // Allow Radix's animationend and focus restoration to complete first.
    const timer = window.setTimeout(() => retain(null), 200);
    return () => clearTimeout(timer);
  }, [value, retained]);
  return value ?? retained;
}
