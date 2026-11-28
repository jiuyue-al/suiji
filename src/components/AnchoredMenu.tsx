import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface AnchoredMenuProps {
  /** Raw mouse clientX / clientY coordinates */
  anchor: { x: number; y: number } | null;
  onClose: () => void;
  className?: string;
  children: React.ReactNode;
}

/**
 * Broadcast helper so opening any floating menu/popover automatically closes
 * other open menus and prevents overlapping panels.
 */
export function broadcastClosePopups(exceptId?: string): void {
  window.dispatchEvent(new CustomEvent('suiji:close-popups', { detail: exceptId ?? '' }));
}

/**
 * Portal-rendered floating context menu that measures its REAL rendered DOM size
 * and stays tightly anchored to the mouse click position without floating gaps
 * or viewport/panel clipping.
 */
export const AnchoredMenu: React.FC<AnchoredMenuProps> = ({
  anchor,
  onClose,
  className = '',
  children,
}) => {
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; ready: boolean }>({
    left: anchor?.x ?? 0,
    top: anchor?.y ?? 0,
    ready: false,
  });

  // Notify other popups to close when this menu opens, and close self if another opens
  useEffect(() => {
    if (!anchor) return;
    broadcastClosePopups(menuId);
    const onOtherPopup = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail !== menuId) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onOutside = (e: PointerEvent) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) return;
      onClose();
    };
    const onResize = () => onClose();

    window.addEventListener('suiji:close-popups', onOtherPopup);
    window.addEventListener('keydown', onKey);
    // Use capture so even stopped inner clicks close stale menus cleanly
    window.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('suiji:close-popups', onOtherPopup);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onOutside, true);
      window.removeEventListener('resize', onResize);
    };
  }, [anchor, menuId, onClose]);

  useLayoutEffect(() => {
    if (!anchor || !menuRef.current) return;
    const el = menuRef.current;
    const w = el.offsetWidth || 220;
    const h = el.offsetHeight || 200;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 8;

    let left = anchor.x + 2;
    if (left + w > vw - pad) {
      left = anchor.x - w - 2;
    }
    if (left < pad) left = pad;
    if (left + w > vw - pad) left = Math.max(pad, vw - w - pad);

    let top = anchor.y + 2;
    if (top + h > vh - pad) {
      // Flip snugly above cursor using the REAL measured height (zero gap!)
      const above = anchor.y - h - 2;
      top = above >= pad ? above : Math.max(pad, vh - h - pad);
    }
    if (top < pad) top = pad;

    setPos({ left: Math.round(left), top: Math.round(top), ready: true });
  }, [anchor, children]);

  if (!anchor) return null;

  return createPortal(
    <div
      ref={menuRef}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        left: pos.left,
        top: pos.top,
        opacity: pos.ready ? 1 : 0,
      }}
      className={`fixed z-[9999] max-h-[calc(100dvh-16px)] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-1.5 text-xs text-slate-700 dark:text-slate-200 select-none ${className}`}
    >
      {children}
    </div>,
    document.body
  );
};
