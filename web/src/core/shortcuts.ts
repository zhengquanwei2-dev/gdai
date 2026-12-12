import { useEffect, useRef } from 'react';

export interface ShortcutBinding {
  id: string;
  combo: string; // e.g. 'mod+k', 'mod+b', 'mod+shift+n', 'alt+1', 'g h', '?'
  label: string;
  category: '导航' | '创作' | '界面';
  handler: () => void;
}

function isEditableTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  if (el.closest('.cm-editor')) return true;
  return false;
}

function matchesCombo(ev: KeyboardEvent, combo: string): boolean {
  const parts = combo.toLowerCase().split('+');
  const key = parts[parts.length - 1];
  const needMod = parts.includes('mod');
  const needShift = parts.includes('shift');
  const needAlt = parts.includes('alt');

  const hasMod = ev.metaKey || ev.ctrlKey;
  if (needMod !== hasMod) return false;
  if (needShift !== ev.shiftKey && key !== '?') return false;
  if (needAlt !== ev.altKey) return false;

  return ev.key.toLowerCase() === key;
}

export function useGlobalShortcuts(bindings: ShortcutBinding[]) {
  const ref = useRef(bindings);
  ref.current = bindings;

  useEffect(() => {
    let chordPrefix = '';
    let chordTimer: number | null = null;
    const clearChord = () => {
      chordPrefix = '';
      if (chordTimer !== null) {
        window.clearTimeout(chordTimer);
        chordTimer = null;
      }
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      const editable = isEditableTarget(ev.target);
      const list = ref.current;

      // Handle 2-key chords (e.g., "g h", "g p") only outside editable elements & without modifiers
      if (!editable && !ev.ctrlKey && !ev.metaKey && !ev.altKey && ev.key.length === 1) {
        const lower = ev.key.toLowerCase();
        if (chordPrefix) {
          const seq = `${chordPrefix} ${lower}`;
          clearChord();
          const match = list.find((b) => b.combo.toLowerCase() === seq);
          if (match) {
            ev.preventDefault();
            match.handler();
            return;
          }
        } else if (list.some((b) => b.combo.toLowerCase().startsWith(`${lower} `))) {
          chordPrefix = lower;
          chordTimer = window.setTimeout(clearChord, 700);
          return;
        }
      } else if (chordPrefix) {
        clearChord();
      }

      for (const b of list) {
        if (b.combo.includes(' ')) continue;
        const usesMod = b.combo.includes('mod+') || b.combo.includes('alt+');
        if (editable && !usesMod) continue;
        if (matchesCombo(ev, b.combo)) {
          ev.preventDefault();
          b.handler();
          return;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearChord();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);
}
