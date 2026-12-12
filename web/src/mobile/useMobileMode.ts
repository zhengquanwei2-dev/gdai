import { useEffect, useState } from 'react';

const VIEW_OVERRIDE_KEY = 'gdai:view-mode';
const MOBILE_BREAKPOINT = 820;

function readViewOverride(): 'mobile' | 'desktop' | '' {
  try {
    const qs = new URLSearchParams(window.location.search).get('view');
    if (qs === 'mobile' || qs === 'desktop') {
      sessionStorage.setItem(VIEW_OVERRIDE_KEY, qs);
      document.cookie = `moshu_view=${qs}; Path=/; Max-Age=2592000; SameSite=Lax`;
      return qs;
    }
    const saved = sessionStorage.getItem(VIEW_OVERRIDE_KEY);
    if (saved === 'mobile' || saved === 'desktop') return saved;
    const cookieMatch = /(?:^|;\s*)moshu_view=(mobile|desktop)(?:;|$)/.exec(document.cookie || '');
    if (cookieMatch?.[1] === 'mobile' || cookieMatch?.[1] === 'desktop') return cookieMatch[1];
  } catch {}
  return '';
}

function detectIsMobile(): boolean {
  if (typeof window === 'undefined') return false;
  const override = readViewOverride();
  if (override === 'mobile') return true;
  if (override === 'desktop') return false;
  if (window.innerWidth <= MOBILE_BREAKPOINT) return true;
  const ua = navigator.userAgent || '';
  return /Android|iPhone|iPod|Mobile|HarmonyOS|BlackBerry|IEMobile|Opera Mini/i.test(ua) && !/iPad/i.test(ua);
}

export function switchViewMode(mode: 'mobile' | 'desktop'): void {
  try {
    sessionStorage.setItem(VIEW_OVERRIDE_KEY, mode);
    document.cookie = `moshu_view=${mode}; Path=/; Max-Age=2592000; SameSite=Lax`;
  } catch {}
  const url = new URL(window.location.href);
  url.searchParams.set('view', mode);
  window.location.assign(url.toString());
}

export function useMobileMode(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => detectIsMobile());

  useEffect(() => {
    const update = () => setIsMobile(detectIsMobile());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return isMobile;
}
