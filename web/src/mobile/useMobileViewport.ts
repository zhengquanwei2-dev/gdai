import { useEffect } from 'react';

/**
 * Locks the mobile web shell to the exact live visualViewport and prevents iOS Safari /
 * Quark / WKWebView from leaving a stuck top white band after soft-keyboard focus or
 * route transitions (e.g. Home -> Chat -> Home).
 */
export function useMobileViewport(routeKey?: string): void {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const html = document.documentElement;
    const body = document.body;

    html.classList.add('is-mobile-app');
    body.classList.add('is-mobile-app');

    let rafId = 0;

    const syncViewport = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const vv = window.visualViewport;
        const h = vv ? Math.round(vv.height) : window.innerHeight;
        const top = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;

        if (h > 200) {
          html.style.setProperty('--m-vvh', `${h}px`);
        }
        // Only apply offsetTop while an input is focused (keyboard open); otherwise snap cleanly to 0
        const active = document.activeElement;
        const isEditing =
          active instanceof HTMLInputElement ||
          active instanceof HTMLTextAreaElement ||
          active instanceof HTMLSelectElement ||
          (active instanceof HTMLElement && active.isContentEditable);

        if (isEditing) {
          html.style.setProperty('--m-vvtop', `${top}px`);
        } else {
          html.style.setProperty('--m-vvtop', '0px');
          if (window.scrollY !== 0 || document.documentElement.scrollTop !== 0 || document.body.scrollTop !== 0) {
            window.scrollTo(0, 0);
            document.documentElement.scrollTop = 0;
            document.body.scrollTop = 0;
          }
        }
      });
    };

    const handleFocusOut = () => {
      // Wait for iOS keyboard collapse animation to finish, then snap viewport cleanly back to top
      window.setTimeout(() => {
        const active = document.activeElement;
        const stillEditing =
          active instanceof HTMLInputElement ||
          active instanceof HTMLTextAreaElement ||
          active instanceof HTMLSelectElement;
        if (!stillEditing) {
          html.style.setProperty('--m-vvtop', '0px');
          window.scrollTo(0, 0);
          document.documentElement.scrollTop = 0;
          document.body.scrollTop = 0;
          syncViewport();
        }
      }, 120);
    };

    syncViewport();

    const vv = window.visualViewport;
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    document.addEventListener('focusout', handleFocusOut, true);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      document.removeEventListener('focusout', handleFocusOut, true);
      html.classList.remove('is-mobile-app');
      body.classList.remove('is-mobile-app');
      html.style.removeProperty('--m-vvh');
      html.style.removeProperty('--m-vvtop');
    };
  }, []);

  // Reset scroll & blur stale inputs cleanly on every mobile route change
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const html = document.documentElement;
    html.style.setProperty('--m-vvtop', '0px');
    const reset = () => {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      const vv = window.visualViewport;
      const h = vv ? Math.round(vv.height) : window.innerHeight;
      if (h > 200) html.style.setProperty('--m-vvh', `${h}px`);
    };
    reset();
    const t1 = window.setTimeout(reset, 60);
    const t2 = window.setTimeout(reset, 240);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [routeKey]);
}
