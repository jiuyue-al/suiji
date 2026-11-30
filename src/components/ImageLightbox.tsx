import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ZoomIn, ZoomOut, RotateCw, Copy, Download, Check, Maximize2, Crop } from 'lucide-react';
import { AnchoredMenu } from './AnchoredMenu';
import { useDeviceMode } from '../utils/platform';
import {
  copyImageToClipboard,
  ImageCropModal,
  imageToPngDataUrl,
  saveImageToDisk,
} from './InteractiveNodeImage';

interface ImageLightboxProps {
  src: string | null;
  onReplace?: (nextSrc: string) => void;
  onClose: () => void;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({ src, onReplace, onClose }) => {
  const deviceMode = useDeviceMode();
  const isMobile = deviceMode === 'mobile';
  const [currentSrc, setCurrentSrc] = useState<string | null>(src);
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [cropOpen, setCropOpen] = useState(false);

  const backdropRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const scaleRef = useRef(scale);
  const offsetRef = useRef(offset);
  scaleRef.current = scale;
  offsetRef.current = offset;
  const panStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const didPanRef = useRef(false);

  useEffect(() => {
    setCurrentSrc(src);
    setScale(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setIsPanning(false);
    setSpacePressed(false);
    setCopied(false);
    setMenuPos(null);
    setCropOpen(false);
  }, [src]);

  useEffect(() => {
    if (!currentSrc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (cropOpen) return;
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }
      if (e.key === 'Escape') {
        if (menuPos) setMenuPos(null);
        else onClose();
      } else if (e.key === '+' || e.key === '=') {
        setScale((s) => Math.min(5, Number((s + 0.25).toFixed(2))));
      } else if (e.key === '-') {
        setScale((s) => Math.max(0.2, Number((s - 0.25).toFixed(2))));
      } else if (e.key === '0') {
        setScale(1);
        setRotation(0);
        setOffset({ x: 0, y: 0 });
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ') {
        setSpacePressed(false);
      }
    };
    const onBlur = () => {
      setSpacePressed(false);
      setIsPanning(false);
      panStartRef.current = null;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [currentSrc, onClose, cropOpen, menuPos]);

  useEffect(() => {
    if (!isPanning) return;
    const onMove = (e: MouseEvent) => {
      const start = panStartRef.current;
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        didPanRef.current = true;
      }
      setOffset({ x: start.origX + dx, y: start.origY + dy });
    };
    const onUp = () => {
      panStartRef.current = null;
      setIsPanning(false);
      setTimeout(() => {
        didPanRef.current = false;
      }, 60);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isPanning]);

  // Native non-passive pinch-zoom & single-finger pan for mobile lightbox
  useEffect(() => {
    const el = backdropRef.current;
    if (!el || !currentSrc || cropOpen) return;
    let gesture:
      | { mode: 'pan'; startX: number; startY: number; origX: number; origY: number; moved: boolean }
      | { mode: 'pinch'; startDist: number; startScale: number; startMidX: number; startMidY: number; origX: number; origY: number }
      | null = null;

    const beginPinch = (t1: Touch, t2: Touch) => {
      gesture = {
        mode: 'pinch',
        startDist: Math.max(10, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY)),
        startScale: scaleRef.current,
        startMidX: (t1.clientX + t2.clientX) / 2,
        startMidY: (t1.clientY + t2.clientY) / 2,
        origX: offsetRef.current.x,
        origY: offsetRef.current.y,
      };
      setIsPanning(true);
      didPanRef.current = true;
    };

    const onTouchStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, [data-lightbox-control="true"]')) return;
      if (e.touches.length >= 2) {
        if (e.cancelable) e.preventDefault();
        beginPinch(e.touches[0], e.touches[1]);
        return;
      }
      if (e.touches.length === 1 && scaleRef.current > 1.02) {
        const t = e.touches[0];
        gesture = {
          mode: 'pan',
          startX: t.clientX,
          startY: t.clientY,
          origX: offsetRef.current.x,
          origY: offsetRef.current.y,
          moved: false,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!gesture) return;
      if (e.touches.length >= 2) {
        if (e.cancelable) e.preventDefault();
        if (gesture.mode !== 'pinch') {
          beginPinch(e.touches[0], e.touches[1]);
          return;
        }
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = Math.max(10, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
        const curMidX = (t1.clientX + t2.clientX) / 2;
        const curMidY = (t1.clientY + t2.clientY) / 2;
        const nextScale = Math.min(5, Math.max(0.2, Number((gesture.startScale * (dist / gesture.startDist)).toFixed(3))));
        scaleRef.current = nextScale;
        const nextOffset = {
          x: gesture.origX + (curMidX - gesture.startMidX),
          y: gesture.origY + (curMidY - gesture.startMidY),
        };
        offsetRef.current = nextOffset;
        setScale(nextScale);
        setOffset(nextOffset);
        return;
      }
      if (e.touches.length === 1 && gesture.mode === 'pan') {
        const t = e.touches[0];
        const dx = t.clientX - gesture.startX;
        const dy = t.clientY - gesture.startY;
        if (!gesture.moved && Math.hypot(dx, dy) < 4) return;
        gesture.moved = true;
        didPanRef.current = true;
        setIsPanning(true);
        if (e.cancelable) e.preventDefault();
        const nextOffset = { x: gesture.origX + dx, y: gesture.origY + dy };
        offsetRef.current = nextOffset;
        setOffset(nextOffset);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        beginPinch(e.touches[0], e.touches[1]);
        return;
      }
      if (e.touches.length === 1 && scaleRef.current > 1.02) {
        const t = e.touches[0];
        gesture = {
          mode: 'pan',
          startX: t.clientX,
          startY: t.clientY,
          origX: offsetRef.current.x,
          origY: offsetRef.current.y,
          moved: true,
        };
        return;
      }
      gesture = null;
      setIsPanning(false);
      setTimeout(() => {
        didPanRef.current = false;
      }, 80);
    };

    const onGesture = (e: Event) => {
      if (e.cancelable) e.preventDefault();
    };

    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: false });
    el.addEventListener('touchcancel', onTouchEnd, { passive: false });
    el.addEventListener('gesturestart', onGesture, { passive: false });
    el.addEventListener('gesturechange', onGesture, { passive: false });
    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('gesturestart', onGesture);
      el.removeEventListener('gesturechange', onGesture);
    };
  }, [currentSrc, cropOpen]);

  if (!currentSrc) return null;

  const handleResetView = () => {
    setScale(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  };

  const handleBackdropMouseDown = (e: React.MouseEvent) => {
    if (cropOpen) return;
    // Middle-mouse drag OR Space + Left-mouse drag OR Left-mouse drag on zoomed image
    const isMiddle = e.button === 1;
    const isSpaceDrag = e.button === 0 && spacePressed;
    const isZoomedImgDrag = e.button === 0 && scale > 1 && e.target === imgRef.current;
    if (isMiddle || isSpaceDrag || isZoomedImgDrag) {
      e.preventDefault();
      e.stopPropagation();
      if (menuPos) setMenuPos(null);
      didPanRef.current = false;
      panStartRef.current = { x: e.clientX, y: e.clientY, origX: offset.x, origY: offset.y };
      setIsPanning(true);
    }
  };

  const handleCopy = async () => {
    const ok = await copyImageToClipboard(currentSrc);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleSave = async () => {
    try {
      const target = rotation % 360 !== 0 ? await imageToPngDataUrl(currentSrc, rotation) : currentSrc;
      await saveImageToDisk(target);
    } catch {
      // ignore
    }
  };

  const handleApplyCrop = async (croppedDataUrl: string) => {
    setCurrentSrc(croppedDataUrl);
    setRotation(0);
    setScale(1);
    setOffset({ x: 0, y: 0 });
    setCropOpen(false);
    if (onReplace) {
      onReplace(croppedDataUrl);
    } else {
      await copyImageToClipboard(croppedDataUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleCommitRotate = async () => {
    if (onReplace) {
      try {
        const rotated = await imageToPngDataUrl(currentSrc, 90);
        setCurrentSrc(rotated);
        onReplace(rotated);
      } catch {
        setRotation((r) => (r + 90) % 360);
      }
    } else {
      setRotation((r) => (r + 90) % 360);
    }
  };

  return createPortal(
    <>
      <div
        ref={backdropRef}
        onMouseDown={handleBackdropMouseDown}
        onAuxClick={(e) => {
          if (e.button === 1) e.preventDefault();
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (didPanRef.current) return;
          if (menuPos) setMenuPos(null);
          else onClose();
        }}
        onWheel={(e) => {
          e.preventDefault();
          setScale((s) => Math.min(5, Math.max(0.2, Number((s * (e.deltaY < 0 ? 1.12 : 0.9)).toFixed(2)))));
        }}
        style={{ touchAction: 'none' }}
        className={`fixed inset-0 z-[9990] flex flex-col items-center justify-center bg-slate-950/80 p-6 select-none touch-none animate-pop ${
          isPanning ? 'cursor-grabbing' : spacePressed ? 'cursor-grab' : ''
        }`}
      >
        {/* Top Floating Controls: Mobile native top bar vs Desktop full toolbar */}
        {isMobile ? (
          <div
            data-lightbox-control="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
            className="fixed inset-x-3 z-[9995] flex items-center justify-between gap-2"
          >
            <div className="inline-flex items-center gap-0.5 rounded-full border border-white/15 bg-slate-900/90 px-1.5 py-1 text-xs text-slate-200 shadow-lg">
              <button
                type="button"
                aria-label="缩小"
                onClick={() => setScale((s) => Math.max(0.2, Number((s - 0.25).toFixed(2))))}
                className="size-8 rounded-full flex items-center justify-center active:bg-white/10"
              >
                <ZoomOut className="size-4" />
              </button>
              <button
                type="button"
                aria-label="重置缩放"
                onClick={handleResetView}
                className="px-2 h-8 rounded-full text-[11px] font-medium tabular-nums active:bg-white/10"
              >
                {Math.round(scale * 100)}%
              </button>
              <button
                type="button"
                aria-label="放大"
                onClick={() => setScale((s) => Math.min(5, Number((s + 0.25).toFixed(2))))}
                className="size-8 rounded-full flex items-center justify-center active:bg-white/10"
              >
                <ZoomIn className="size-4" />
              </button>
            </div>

            <button
              type="button"
              aria-label="关闭大图预览"
              onClick={onClose}
              className="size-10 rounded-full border border-white/15 bg-slate-900/90 flex items-center justify-center text-slate-200 shadow-lg active:scale-95 transition"
            >
              <X className="size-5" />
            </button>
          </div>
        ) : (
          <div
            data-lightbox-control="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="fixed top-5 left-1/2 -translate-x-1/2 z-[9995] flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900/95 px-2.5 py-1.5 text-xs text-slate-200 shadow-xl whitespace-nowrap max-w-[94vw]"
          >
            <button
              type="button"
              aria-label="缩小"
              onClick={() => setScale((s) => Math.max(0.2, Number((s - 0.25).toFixed(2))))}
              className="p-1.5 rounded-lg hover:bg-slate-800 shrink-0"
            >
              <ZoomOut className="size-4" />
            </button>
            <span className="w-12 text-center tabular-nums text-[11px] shrink-0">{Math.round(scale * 100)}%</span>
            <button
              type="button"
              aria-label="放大"
              onClick={() => setScale((s) => Math.min(5, Number((s + 0.25).toFixed(2))))}
              className="p-1.5 rounded-lg hover:bg-slate-800 shrink-0"
            >
              <ZoomIn className="size-4" />
            </button>
            <button
              type="button"
              aria-label="重置视图"
              title="重置缩放与位置 (0)"
              onClick={handleResetView}
              className="p-1.5 rounded-lg hover:bg-slate-800 shrink-0"
            >
              <Maximize2 className="size-3.5" />
            </button>
            <div className="w-px h-4 bg-slate-700 mx-1 shrink-0" />
            <button
              type="button"
              aria-label="旋转 90 度"
              title="顺时针旋转 90°"
              onClick={() => void handleCommitRotate()}
              className="p-1.5 rounded-lg hover:bg-slate-800 shrink-0"
            >
              <RotateCw className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setCropOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Crop className="size-3.5" /> 裁剪
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
              {copied ? '已复制' : '复制图片'}
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Download className="size-3.5" /> 保存
            </button>
            <div className="w-px h-4 bg-slate-700 mx-1 shrink-0" />
            <button
              type="button"
              aria-label="关闭大图预览"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white shrink-0"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        {/* Zoomable & Pannable Image with Right-Click Context Menu */}
        <img
          ref={imgRef}
          src={currentSrc}
          alt="大图预览"
          draggable={false}
          onClick={(e) => {
            e.stopPropagation();
            if (didPanRef.current) return;
            if (menuPos) setMenuPos(null);
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!isMobile) setMenuPos({ x: e.clientX, y: e.clientY });
          }}
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale}) rotate(${rotation}deg)`,
            transition: isPanning ? 'none' : 'transform 140ms ease-out',
          }}
          className={`${isMobile ? 'max-w-[92vw] max-h-[68dvh]' : 'max-w-[88vw] max-h-[82dvh]'} object-contain rounded-lg shadow-2xl ${
            isPanning ? 'cursor-grabbing' : spacePressed || scale > 1 ? 'cursor-grab' : ''
          }`}
        />

        {/* Bottom Controls / Hint */}
        {isMobile ? (
          <div
            data-lightbox-control="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}
            className="fixed inset-x-3 z-[9995] flex flex-col items-center gap-2"
          >
            <div className="text-[11px] text-slate-300/80 text-center pointer-events-none">
              双指捏合缩放 · 单指拖动 · 轻触空白关闭
            </div>
            <div className="grid grid-cols-4 gap-1 rounded-2xl border border-white/15 bg-slate-900/92 px-2 py-1.5 text-slate-200 shadow-2xl w-full max-w-[320px]">
              <button
                type="button"
                onClick={() => void handleCommitRotate()}
                className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl active:bg-white/10 transition whitespace-nowrap"
              >
                <RotateCw className="size-4" />
                <span className="text-[11px]">旋转</span>
              </button>
              <button
                type="button"
                onClick={() => setCropOpen(true)}
                className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl active:bg-white/10 transition whitespace-nowrap"
              >
                <Crop className="size-4" />
                <span className="text-[11px]">裁剪</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl active:bg-white/10 transition whitespace-nowrap"
              >
                {copied ? <Check className="size-4 text-emerald-400" /> : <Copy className="size-4" />}
                <span className="text-[11px]">{copied ? '已复制' : '复制'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl active:bg-white/10 transition whitespace-nowrap"
              >
                <Download className="size-4" />
                <span className="text-[11px]">保存</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="fixed bottom-4 text-[11px] text-slate-400 pointer-events-none">
            滚轮缩放 · 鼠标中键或按住空格拖拽移动 · 右键图片可复制 / 裁剪 / 旋转 / 另存 · Esc 关闭
          </div>
        )}
      </div>

      {/* Right-click menu inside Lightbox */}
      <AnchoredMenu anchor={menuPos} onClose={() => setMenuPos(null)} className="w-48 !z-[10010]">
        <button
          type="button"
          onClick={() => {
            setMenuPos(null);
            void handleCopy();
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Copy className="w-3.5 h-3.5 text-slate-400" /> 复制图片
        </button>
        <button
          type="button"
          onClick={() => {
            setMenuPos(null);
            setCropOpen(true);
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Crop className="w-3.5 h-3.5 text-slate-400" /> 裁剪图片…
        </button>
        <button
          type="button"
          onClick={() => {
            setMenuPos(null);
            void handleCommitRotate();
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <RotateCw className="w-3.5 h-3.5 text-slate-400" /> 顺时针旋转 90°
        </button>
        <button
          type="button"
          onClick={() => {
            setMenuPos(null);
            handleResetView();
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Maximize2 className="w-3.5 h-3.5 text-slate-400" /> 重置缩放与位置 (100%)
        </button>
        <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
        <button
          type="button"
          onClick={() => {
            setMenuPos(null);
            void handleSave();
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Download className="w-3.5 h-3.5 text-slate-400" /> 另存为图片…
        </button>
      </AnchoredMenu>

      {cropOpen && (
        <ImageCropModal
          src={currentSrc}
          onCancel={() => setCropOpen(false)}
          onApply={(cropped) => void handleApplyCrop(cropped)}
        />
      )}
    </>,
    document.body
  );
};
