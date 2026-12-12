import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { lazyWithRetry } from '../core/lazyWithRetry';
import { useRouter } from '../core/router';
import { useAuth } from '../core/store';
import { studioLabels } from '../navigation/projectRoute';
import { OrbFigure, useOrbSdk } from './OrbFigure';
import { hasInlineOrb, orbOpenQuickChat, orbPlay, type InlineOrbElement } from './orbBridge';
import { allowsOrbCue, resetOrbFeedback, subscribeOrbCues, type OrbCue } from './orbFeedback';
import { isOrbPaused } from './orbMotion';
import { getOrbPrefs, useOrbPrefs } from './orbPrefs';
import './orbHost.css';

const OrbQuickChat = lazyWithRetry(() => import('./OrbQuickChat'));
const avoid = 'button, a[href], input, textarea, select, [tabindex="0"], [role="button"], [contenteditable="true"], .ms-toast, .gdai-audio-player, video, canvas, iframe';
const diameter = 56;

// Check the whole footprint, including during scroll and after a studio loads.
// A busy screen can omit the decorative reminder without losing its task toast.
function positionCue(button: HTMLButtonElement) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const rects = Array.from(document.querySelectorAll(avoid))
    .filter(el => el !== button && !button.contains(el))
    .map(el => el.getBoundingClientRect())
    .filter(r => r.width > 0 && r.height > 0);
  for (const y of [height - 162, 76, height / 2 - diameter / 2]) {
    for (const x of [width - diameter - 20, 20]) {
      if (x < 8 || y < 8 || y + diameter > height - 8) continue;
      if (rects.some(r => x < r.right + 8 && x + diameter + 8 > r.left &&
        y < r.bottom + 8 && y + diameter + 8 > r.top)) continue;
      button.style.left = x + 'px';
      button.style.top = y + 'px';
      button.dataset.edge = x === 20 ? 'left' : 'right';
      button.style.visibility = 'visible';
      const bubble = button.querySelector<HTMLElement>('[role="status"]');
      if (bubble) {
        const b = bubble.getBoundingClientRect();
        bubble.style.visibility = rects.some(r => r.right > b.left && r.left < b.right &&
          r.bottom > b.top && r.top < b.bottom) ? 'hidden' : 'visible';
      }
      return;
    }
  }
  button.style.visibility = 'hidden';
  button.querySelector<HTMLElement>('[role="status"]')?.style.removeProperty('visibility');
}

function FloatingCue({ cue, onDismiss }: { cue: OrbCue; onDismiss: () => void }) {
  const [prefs] = useOrbPrefs();
  const button = useRef<HTMLButtonElement>(null);
  const face = useRef<InlineOrbElement>(null);
  const ready = useOrbSdk();

  useLayoutEffect(() => {
    const el = button.current;
    if (!el) return;
    function update() {
      if (!el) return;
      if (hasInlineOrb() || document.querySelector('[role="dialog"]:not([data-state="closed"]), dialog[open]') ||
        (cue.occasion !== 'poke' && isOrbPaused())) {
        onDismiss();
        return;
      }
      positionCue(el);
    }
    update();
    const timeout = window.setTimeout(onDismiss, 3800);
    const timer = window.setInterval(update, 400);
    let frame = 0;
    const relocate = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    };
    const dismiss = () => onDismiss();
    document.addEventListener('input', dismiss, true);
    document.addEventListener('visibilitychange', dismiss);
    window.addEventListener('resize', dismiss);
    window.addEventListener('scroll', relocate, true);
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(timer);
      window.cancelAnimationFrame(frame);
      document.removeEventListener('input', dismiss, true);
      document.removeEventListener('visibilitychange', dismiss);
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('scroll', relocate, true);
    };
  }, [cue, onDismiss]);

  useEffect(() => {
    if (ready) face.current?.play?.(cue.action);
  }, [ready, cue]);

  return (
    <button ref={button} type="button" className="gd-orb-cue" data-orb-widget="1"
      data-occasion={cue.occasion} aria-label="打开小果冻快捷对话" title="打开小果冻快捷对话"
      onClick={orbOpenQuickChat}>
      <OrbFigure size={diameter} ready={ready} elementRef={face} />
      {prefs.whispers && <span role="status">{cue.text}</span>}
    </button>
  );
}

export function OrbAvatarHost() {
  const { user, booting } = useAuth();
  const { route } = useRouter();
  const [prefs] = useOrbPrefs();
  const [cue, setCue] = useState<OrbCue | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const userId = user?.id;
  const studio = route.page === 'studio' ? route.studio : null;
  const projectId = route.page === 'studio' || route.page === 'produce' ? route.projectId : null;
  const dismiss = useCallback(() => setCue(null), []);

  useLayoutEffect(() => () => resetOrbFeedback(), [userId]);
  useEffect(() => {
    if (cue && !allowsOrbCue(prefs.appearanceFrequency, cue.occasion)) dismiss();
  }, [cue, prefs.appearanceFrequency, dismiss]);

  useLayoutEffect(() => {
    setCue(null);
    setChatOpen(false);
    if (booting || !userId || ['auth', 'policy', 'share'].includes(route.page)) return;

    function show(next: OrbCue) {
      if (next.occasion === 'chat') {
        setCue(null);
        setChatOpen(true);
        return;
      }
      if (!allowsOrbCue(getOrbPrefs().appearanceFrequency, next.occasion)) return;
      if (next.occasion !== 'poke' && isOrbPaused()) return;
      if (route.page === 'home' || hasInlineOrb()) {
        if (next.occasion === 'complete' || next.occasion === 'attention') orbPlay(next.action);
        return;
      }
      // Keep a failure visible if other members of the same batch finish.
      setCue(current => current?.occasion === 'attention' && next.occasion !== 'poke' ? current : next);
    }
    if (studio) {
      show({ occasion: 'studio', action: 'wink', text: '已进入' + studioLabels[studio] + '工作室' });
    }
    return subscribeOrbCues(show);
  }, [userId, booting, route.page, projectId, studio]);

  if (booting || !userId) return null;
  if (chatOpen) {
    return <Suspense fallback={null}>
      <OrbQuickChat key={userId} onClose={() => { setChatOpen(false); setCue(null); }} />
    </Suspense>;
  }
  if (!cue || !allowsOrbCue(prefs.appearanceFrequency, cue.occasion) || route.page === 'home') return null;
  return <FloatingCue cue={cue} onDismiss={dismiss} />;
}
