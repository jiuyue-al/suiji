import { useEffect, useState } from 'react';

export function isElectronEnv(): boolean {
  return typeof window !== 'undefined' && Boolean(window.electronAPI);
}

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

export function isMacDesktop(): boolean {
  if (typeof navigator === 'undefined') return false;
  return isElectronEnv() && /Mac/i.test(navigator.platform || navigator.userAgent);
}

export function isTouchMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

/**
 * Reactive mobile breakpoint hook (< 768px) for switching between
 * desktop multi-pane layout and mobile drawer + bottom-tab layout.
 */
export function useIsMobile(breakpoint = 768): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < breakpoint;
  });

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [breakpoint]);

  return isMobile;
}
