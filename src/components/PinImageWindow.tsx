import React, { useCallback, useEffect, useRef, useState } from 'react';

export const PinImageWindow: React.FC = () => {
  const pinId = new URLSearchParams(window.location.search).get('pinId') || '';
  const [dataUrl, setDataUrl] = useState<string>('');
  const [baseSize, setBaseSize] = useState<{ w: number; h: number }>({ w: 320, h: 240 });
  const [scalePct, setScalePct] = useState<number>(100);
  const [opacity, setOpacity] = useState<number>(1);
  const [alwaysOnTop, setAlwaysOnTop] = useState<boolean>(true);
  const [rotation, setRotation] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [grayscale, setGrayscale] = useState<boolean>(false);
  const [hud, setHud] = useState<string | null>(null);

  const hudTimerRef = useRef<number | null>(null);
  const dragRef = useRef<{ startScreenX: number; startScreenY: number } | null>(null);
  const dragRafRef = useRef<number>(0);
  const pendingDragRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const wheelPendingFactorRef = useRef<number>(1);
  const wheelInFlightRef = useRef<boolean>(false);

  const flashHud = useCallback((msg: string) => {
    setHud(msg);
    if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    hudTimerRef.current = window.setTimeout(() => setHud(null), 900);
  }, []);

  useEffect(() => {
    // Ensure html, body AND #root are 100% transparent so our real CSS drop shadow floats cleanly over the desktop
    document.documentElement.style.setProperty('--app-bg', 'transparent');
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    const rootEl = document.getElementById('root');
    if (rootEl) rootEl.style.background = 'transparent';
    if (!pinId) return;
    void window.electronAPI?.getPinData?.(pinId).then((res) => {
      if (res?.ok && res.dataUrl) {
        setDataUrl(res.dataUrl);
        setBaseSize({ w: res.width || 320, h: res.height || 240 });
        setAlwaysOnTop(res.alwaysOnTop !== false);
        setOpacity(res.opacity ?? 1);
      }
    });
    return () => {
      cancelAnimationFrame(dragRafRef.current);
    };
  }, [pinId]);

  const copyImage = useCallback(async () => {
    if (!dataUrl) return;
    await window.electronAPI?.writeClipboardPng?.(dataUrl);
    flashHud('已复制到剪贴板');
  }, [dataUrl, flashHud]);

  const saveImage = useCallback(async () => {
    if (!dataUrl) return;
    const base64 = dataUrl.replace(/^data:image\/\w+;base64,/, '');
    const ts = new Date().toISOString().replace(/[:.T]/g, '-').slice(0, 19);
    const res = await window.electronAPI?.saveBase64File?.({
      defaultName: `随记贴图-${ts}.png`,
      base64,
      ext: 'png',
    });
    if (res?.ok) flashHud('已保存 PNG');
  }, [dataUrl, flashHud]);

  const closePin = useCallback(() => {
    void window.electronAPI?.updatePinWindow?.({ id: pinId, close: true });
  }, [pinId]);

  // Listen for native right-click menu commands
  useEffect(() => {
    const off = window.electronAPI?.onPinMenuAction?.(({ action, value }) => {
      if (action === 'copy') {
        void copyImage();
      } else if (action === 'save') {
        void saveImage();
      } else if (action === 'to-refboard' && dataUrl) {
        void window.electronAPI?.sendImageToMain?.({
          target: 'refboard',
          dataUrl,
          name: `贴图-${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`,
        });
        flashHud('已放入自由参考板');
      } else if (action === 'to-doc' && dataUrl) {
        void window.electronAPI?.sendImageToMain?.({
          target: 'active-doc',
          dataUrl,
          name: '贴图',
        });
        flashHud('已插入当前笔记');
      } else if (action === 'scale' && typeof value === 'number') {
        const w = Math.max(40, Math.round(baseSize.w * value));
        const h = Math.max(40, Math.round(baseSize.h * value));
        void window.electronAPI?.updatePinWindow?.({ id: pinId, width: w, height: h }).then((r) => {
          if (r?.ok) {
            const pct = Math.round(value * 100);
            setScalePct(pct);
            flashHud(`缩放 ${pct}%`);
          }
        });
      } else if (action === 'opacity' && typeof value === 'number') {
        void window.electronAPI?.updatePinWindow?.({ id: pinId, opacity: value }).then((r) => {
          if (r?.ok) {
            setOpacity(value);
            flashHud(`透明度 ${Math.round(value * 100)}%`);
          }
        });
      } else if (action === 'rotate') {
        setRotation((r) => {
          const next = (r + 90) % 360;
          flashHud(`旋转 ${next}°`);
          return next;
        });
      } else if (action === 'flip-h') {
        setFlipH((f) => {
          flashHud(!f ? '已水平翻转' : '已还原翻转');
          return !f;
        });
      } else if (action === 'grayscale') {
        setGrayscale((g) => {
          flashHud(!g ? '灰度明度预览' : '恢复彩色');
          return !g;
        });
      } else if (action === 'reset') {
        setRotation(0);
        setFlipH(false);
        setGrayscale(false);
        setScalePct(100);
        setOpacity(1);
        void window.electronAPI?.updatePinWindow?.({
          id: pinId,
          width: baseSize.w,
          height: baseSize.h,
          opacity: 1,
        });
        flashHud('已重置变换');
      } else if (action === 'toggle-top') {
        const next = !alwaysOnTop;
        setAlwaysOnTop(next);
        void window.electronAPI?.updatePinWindow?.({ id: pinId, alwaysOnTop: next });
        flashHud(next ? '已保持置顶' : '已取消置顶');
      } else if (action === 'close') {
        closePin();
      }
    });
    return () => {
      if (off) off();
    };
  }, [pinId, dataUrl, baseSize, alwaysOnTop, copyImage, saveImage, closePin, flashHud]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closePin();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        void copyImage();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveImage();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closePin, copyImage, saveImage]);

  // Coalesced rAF dragging with PointerCapture: silky smooth even during fast ultrawide drags!
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startScreenX: e.screenX, startScreenY: e.screenY };
    pendingDragRef.current = { dx: 0, dy: 0 };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    if (e.buttons === 0) {
      dragRef.current = null;
      return;
    }
    const dx = e.screenX - dragRef.current.startScreenX;
    const dy = e.screenY - dragRef.current.startScreenY;
    dragRef.current = { startScreenX: e.screenX, startScreenY: e.screenY };
    pendingDragRef.current.dx += dx;
    pendingDragRef.current.dy += dy;
    if (!dragRafRef.current) {
      dragRafRef.current = requestAnimationFrame(() => {
        dragRafRef.current = 0;
        const { dx: fx, dy: fy } = pendingDragRef.current;
        if (fx !== 0 || fy !== 0) {
          pendingDragRef.current = { dx: 0, dy: 0 };
          void window.electronAPI?.movePinWindowBy?.({ id: pinId, dx: fx, dy: fy });
        }
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (dragRafRef.current) {
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = 0;
    }
    const { dx: fx, dy: fy } = pendingDragRef.current;
    if (fx !== 0 || fy !== 0) {
      pendingDragRef.current = { dx: 0, dy: 0 };
      void window.electronAPI?.movePinWindowBy?.({ id: pinId, dx: fx, dy: fy });
    }
  };

  // Coalesced wheel zoom: never sends overlapping setBounds calls -> ZERO jitter!
  const flushWheelZoom = useCallback(async () => {
    if (wheelInFlightRef.current) return;
    const factor = wheelPendingFactorRef.current;
    if (Math.abs(factor - 1) < 0.001) return;
    wheelPendingFactorRef.current = 1;
    wheelInFlightRef.current = true;
    try {
      const res = await window.electronAPI?.updatePinWindow?.({ id: pinId, zoomBy: factor });
      if (res?.ok && res.width) {
        const pct = Math.round((res.width / Math.max(1, baseSize.w)) * 100);
        setScalePct(pct);
        flashHud(`${pct}%`);
      }
    } finally {
      wheelInFlightRef.current = false;
      if (Math.abs(wheelPendingFactorRef.current - 1) >= 0.001) {
        void flushWheelZoom();
      }
    }
  }, [pinId, baseSize.w, flashHud]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.shiftKey) {
      const nextOp = Math.max(0.2, Math.min(1, Number((opacity + (e.deltaY < 0 ? 0.08 : -0.08)).toFixed(2))));
      setOpacity(nextOp);
      void window.electronAPI?.updatePinWindow?.({ id: pinId, opacity: nextOp });
      flashHud(`透明度 ${Math.round(nextOp * 100)}%`);
      return;
    }
    const step = e.deltaY < 0 ? 1.07 : 1 / 1.07;
    wheelPendingFactorRef.current *= step;
    void flushWheelZoom();
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    void window.electronAPI?.showPinContextMenu?.({
      id: pinId,
      alwaysOnTop,
      opacity,
      grayscale,
      scalePct,
    });
  };

  return (
    <div className="h-screen w-screen p-[36px] bg-transparent overflow-hidden select-none">
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onContextMenu={handleContextMenu}
        onDoubleClick={closePin}
        style={{
          // Shadow extent (offset + blur) stays well inside the 36px transparent pad => never clipped into a dark box edge
          boxShadow:
            '0 8px 20px rgba(15, 23, 42, 0.26), 0 2px 6px rgba(15, 23, 42, 0.18), 0 0 0 1px rgba(15, 23, 42, 0.10)',
        }}
        className="group relative h-full w-full rounded-[6px] overflow-hidden cursor-grab active:cursor-grabbing bg-transparent"
      >
        {dataUrl && (
          <img
            src={dataUrl}
            alt="置顶贴图"
            draggable={false}
            style={{
              transform: `rotate(${rotation}deg) scaleX(${flipH ? -1 : 1})`,
              filter: grayscale ? 'grayscale(100%)' : undefined,
            }}
            className="h-full w-full object-contain block"
          />
        )}

        {/* Crisp hover ring */}
        <div
          className={`pointer-events-none absolute inset-0 rounded-[6px] ring-2 ring-inset transition-opacity duration-150 ${
            alwaysOnTop ? 'ring-sky-400/80' : 'ring-slate-400/70'
          } opacity-0 group-hover:opacity-100`}
        />

        {hud && (
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-950/82 backdrop-blur-md px-3 py-1 text-xs font-semibold text-white shadow-xl">
            {hud}
          </div>
        )}
      </div>
    </div>
  );
};
