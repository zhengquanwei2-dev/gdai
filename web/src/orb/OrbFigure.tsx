import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { JellyMascotMark } from '../ui/JellyMascotMark';
import { loadOrbAvatarSdk, type InlineOrbElement } from './orbBridge';
import { applyOrbStyle, useOrbReduced } from './orbMotion';
import { getOrbPrefs, useOrbPrefs } from './orbPrefs';

export function useOrbSdk() {
  const reduced = useOrbReduced();
  const [loaded, setLoaded] = useState(() => typeof customElements !== 'undefined' && Boolean(customElements.get('orb-avatar')));
  useEffect(() => {
    if (loaded || reduced) return;
    let alive = true;
    loadOrbAvatarSdk().then(() => {
      if (alive && customElements.get('orb-avatar')) setLoaded(true);
    }).catch(() => {});
    return () => { alive = false; };
  }, [loaded, reduced]);
  return loaded && !reduced;
}

export function OrbFigure({ size, ready, elementRef }: {
  size: number;
  ready: boolean;
  elementRef?: React.RefObject<InlineOrbElement | null>;
}) {
  const [prefs] = useOrbPrefs();
  const localRef = useRef<InlineOrbElement | null>(null);
  const ref = elementRef ?? localRef;
  useLayoutEffect(() => {
    if (ready && ref.current) return applyOrbStyle(ref.current, getOrbPrefs());
  }, [ready, ref, prefs.mouth, prefs.amplitude]);

  if (!ready) return <JellyMascotMark size={size} className='ms-orb-static' />;
  return React.createElement('orb-avatar', {
    ref,
    avatar: 'clover',
    preset: 'clover-ink',
    view: '3d',
    roundness: '100',
    antenna: 'false',
    'rim-edge': 'true',
    sound: 'false',
    mouth: prefs.mouth,
    size: String(size),
  });
}
