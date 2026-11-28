import { useCallback, useEffect, useRef, useState } from 'react';

interface Options {
  storageKey: string;
  defaultWidth: number;
  minWidth: number;
  maxWidth: number;
  /** 'left' = 面板位于左侧，拖动其右边缘；'right' = 面板位于右侧，拖动其左边缘 */
  side: 'left' | 'right';
  /** 给窗口中其他内容至少保留的宽度，窗口变窄时面板会自动收窄 */
  reserve?: number;
}

/**
 * 可拖拽调整宽度的侧边面板（宽度持久化到 localStorage，窗口缩小时自动收窄）。
 */
export function useResizablePanel({ storageKey, defaultWidth, minWidth, maxWidth, side, reserve = 420 }: Options) {
  const [width, setWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem(storageKey));
    return Number.isFinite(saved) && saved >= minWidth ? Math.min(saved, maxWidth) : defaultWidth;
  });
  const [viewportW, setViewportW] = useState<number>(() => window.innerWidth);
  const [dragging, setDragging] = useState(false);
  const startRef = useRef<{ x: number; w: number } | null>(null);

  useEffect(() => {
    const onResize = () => setViewportW(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const clamp = useCallback(
    (w: number) => {
      const dynamicMax = Math.max(minWidth, Math.min(maxWidth, viewportW - reserve));
      return Math.round(Math.min(dynamicMax, Math.max(minWidth, w)));
    },
    [minWidth, maxWidth, viewportW, reserve]
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      startRef.current = { x: e.clientX, w: width };
      setDragging(true);

      const onMove = (ev: PointerEvent) => {
        if (!startRef.current) return;
        const dx = ev.clientX - startRef.current.x;
        const next = side === 'left' ? startRef.current.w + dx : startRef.current.w - dx;
        setWidth(clamp(next));
      };
      const onUp = () => {
        startRef.current = null;
        setDragging(false);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [width, side, clamp]
  );

  const reset = useCallback(() => setWidth(defaultWidth), [defaultWidth]);

  useEffect(() => {
    if (!dragging) localStorage.setItem(storageKey, String(width));
  }, [dragging, width, storageKey]);

  return { width: clamp(width), dragging, onPointerDown, reset };
}
