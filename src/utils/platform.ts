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

export function isIPadOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isTouchMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || isIPadOS();
}

export type DeviceMode = 'mobile' | 'tablet' | 'desktop';

/**
 * Reactive 3-tier device layout hook:
 * - mobile: < 768px (phones)
 * - tablet: 768px..1179px OR touch tablets (iPad / iPadOS Safari / Android Pad)
 * - desktop: >= 1180px non-touch
 */
export function useDeviceMode(): DeviceMode {
  const getMode = (): DeviceMode => {
    // Electron desktop builds (Windows / macOS / Linux) must ALWAYS stay in desktop layout,
    // even when the user resizes the window to a narrow split-screen width.
    if (typeof window === 'undefined' || isElectronEnv()) return 'desktop';
    const w = window.innerWidth;
    if (w < 768) return 'mobile';
    const coarse =
      typeof window.matchMedia === 'function' &&
      (window.matchMedia('(pointer: coarse)').matches ||
        window.matchMedia('(any-pointer: coarse)').matches);
    if (w < 1180 || ((coarse || isIPadOS()) && w <= 1440)) return 'tablet';
    return 'desktop';
  };

  const [mode, setMode] = useState<DeviceMode>(getMode);

  useEffect(() => {
    if (isElectronEnv()) {
      setMode('desktop');
      return;
    }
    const update = () => setMode(getMode());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return mode;
}

export function useIsTablet(): boolean {
  return useDeviceMode() === 'tablet';
}

/**
 * Reactive mobile breakpoint hook (< 768px) for switching between
 * desktop multi-pane layout and mobile drawer + bottom-tab layout.
 * Always returns false inside Electron desktop builds.
 */
export function useIsMobile(breakpoint = 768): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined' || isElectronEnv()) return false;
    return window.innerWidth < breakpoint;
  });

  useEffect(() => {
    if (isElectronEnv()) {
      setIsMobile(false);
      return;
    }
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [breakpoint]);

  return isMobile;
}
