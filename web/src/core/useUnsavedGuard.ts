import { useEffect, useRef } from 'react';
import { useRouter } from './router';

/**
 * Protects unsaved work against BOTH browser reload/tab close (`beforeunload`, handled by RouterProvider)
 * and in-app SPA navigation / goBack (via RouterProvider's non-blocking Radix ConfirmModal).
 */
export function useUnsavedGuard(
  dirty: boolean,
  message = '当前内容还有未保存的改动，确定离开吗？',
  shouldBlock?: (nextPath?: string) => boolean,
) {
  const { registerGuard } = useRouter();
  const shouldBlockRef = useRef(shouldBlock);
  shouldBlockRef.current = shouldBlock;

  useEffect(() => {
    if (!dirty) return;
    const unregister = registerGuard((nextPath) => {
      if (shouldBlockRef.current && !shouldBlockRef.current(nextPath)) {
        return null;
      }
      return message;
    });
    return () => {
      unregister();
    };
  }, [dirty, message, registerGuard]);
}
