import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Crop,
  Download,
  Maximize2,
  RotateCcw,
  RotateCw,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import { AnchoredMenu } from './AnchoredMenu';

async function loadImageElement(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  if (!src.startsWith('data:') && !src.startsWith('file:')) {
    img.crossOrigin = 'anonymous';
  }
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = src;
  });
  return img;
}

export async function imageToPngDataUrl(src: string, rotateDeg = 0): Promise<string> {
  if (src.startsWith('data:image/png') && rotateDeg % 360 === 0) return src;
  const img = await loadImageElement(src);
  const rad = ((rotateDeg % 360) * Math.PI) / 180;
  const swap = Math.abs(rotateDeg % 180) === 90;
  const w = swap ? img.naturalHeight : img.naturalWidth;
  const h = swap ? img.naturalWidth : img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, w);
  canvas.height = Math.max(1, h);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 不可用');
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(rad);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  return canvas.toDataURL('image/png');
}

export async function copyImageToClipboard(src: string): Promise<boolean> {
  try {
    const dataUrl = await imageToPngDataUrl(src, 0);
    if (window.electronAPI?.writeClipboardPng) {
      await window.electronAPI.writeClipboardPng(dataUrl);
      return true;
    }
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export async function saveImageToDisk(src: string): Promise<void> {
  const dataUrl = await imageToPngDataUrl(src, 0);
  if (window.electronAPI?.exportFile) {
    await window.electronAPI.exportFile({
      defaultName: `suiji-image-${Date.now()}.png`,
      filters: [{ name: 'PNG 图片', extensions: ['png'] }],
      content: dataUrl,
      isBase64: true,
    });
  } else {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `suiji-image-${Date.now()}.png`;
    a.click();
  }
}

interface CropRect {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

type AspectPreset = { id: string; label: string; ratio: number | null };

const ASPECT_PRESETS: AspectPreset[] = [
  { id: 'free', label: '自由', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
];

interface ImageCropModalProps {
  src: string;
  onCancel: () => void;
  onApply: (croppedDataUrl: string) => void;
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({ src, onCancel, onApply }) => {
  const [workingSrc, setWorkingSrc] = useState(src);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [crop, setCrop] = useState<CropRect>({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
  const [aspect, setAspect] = useState<string>('free');
  const [applying, setApplying] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const draggingCropRef = useRef(false);
  const backdropDownRef = useRef(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const applyAspectPreset = (preset: AspectPreset) => {
    setAspect(preset.id);
    if (!preset.ratio || !naturalSize.w || !naturalSize.h) return;
    const imgRatio = naturalSize.w / naturalSize.h;
    const targetNormRatio = preset.ratio / imgRatio;
    let w = 0.82;
    let h = w / targetNormRatio;
    if (h > 0.86) {
      h = 0.86;
      w = h * targetNormRatio;
    }
    if (w > 0.92) {
      w = 0.92;
      h = w / targetNormRatio;
    }
    setCrop({
      x: Math.max(0, (1 - w) / 2),
      y: Math.max(0, (1 - h) / 2),
      w: Math.min(1, w),
      h: Math.min(1, h),
    });
  };

  const startDrag = (mode: 'move' | 'nw' | 'ne' | 'sw' | 'se', e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const initial = { ...crop };
    draggingCropRef.current = true;
    backdropDownRef.current = false;
    const ratioPreset = ASPECT_PRESETS.find((p) => p.id === aspect)?.ratio ?? null;
    const imgRatio = naturalSize.w && naturalSize.h ? naturalSize.w / naturalSize.h : 1;
    const normRatio = ratioPreset ? ratioPreset / imgRatio : null;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / rect.width;
      const dy = (ev.clientY - startY) / rect.height;
      const MIN = 0.08;

      if (mode === 'move') {
        const nx = Math.max(0, Math.min(1 - initial.w, initial.x + dx));
        const ny = Math.max(0, Math.min(1 - initial.h, initial.y + dy));
        setCrop({ ...initial, x: nx, y: ny });
        return;
      }

      let x1 = initial.x;
      let y1 = initial.y;
      let x2 = initial.x + initial.w;
      let y2 = initial.y + initial.h;

      if (mode.includes('w')) x1 = Math.max(0, Math.min(x2 - MIN, initial.x + dx));
      if (mode.includes('e')) x2 = Math.min(1, Math.max(x1 + MIN, initial.x + initial.w + dx));
      if (mode.includes('n')) y1 = Math.max(0, Math.min(y2 - MIN, initial.y + dy));
      if (mode.includes('s')) y2 = Math.min(1, Math.max(y1 + MIN, initial.y + initial.h + dy));

      if (normRatio) {
        let w = x2 - x1;
        let h = w / normRatio;
        if (mode.includes('n')) {
          y1 = y2 - h;
          if (y1 < 0) {
            y1 = 0;
            h = y2;
            w = h * normRatio;
            if (mode.includes('w')) x1 = x2 - w;
            else x2 = x1 + w;
          }
        } else {
          y2 = y1 + h;
          if (y2 > 1) {
            y2 = 1;
            h = 1 - y1;
            w = h * normRatio;
            if (mode.includes('w')) x1 = x2 - w;
            else x2 = x1 + w;
          }
        }
      }

      setCrop({
        x: Math.max(0, Math.min(1 - MIN, x1)),
        y: Math.max(0, Math.min(1 - MIN, y1)),
        w: Math.max(MIN, Math.min(1, x2 - x1)),
        h: Math.max(MIN, Math.min(1, y2 - y1)),
      });
    };

    const onUp = () => {
      setTimeout(() => {
        draggingCropRef.current = false;
      }, 60);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleRotate = async () => {
    try {
      const rotated = await imageToPngDataUrl(workingSrc, 90);
      setWorkingSrc(rotated);
      setCrop({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
    } catch {
      // ignore
    }
  };

  const handleConfirm = async () => {
    setApplying(true);
    try {
      const img = await loadImageElement(workingSrc);
      const sx = Math.round(crop.x * img.naturalWidth);
      const sy = Math.round(crop.y * img.naturalHeight);
      const sw = Math.max(4, Math.round(crop.w * img.naturalWidth));
      const sh = Math.max(4, Math.round(crop.h * img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 不可用');
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      onApply(canvas.toDataURL('image/png'));
    } catch {
      onCancel();
    } finally {
      setApplying(false);
    }
  };

  const outW = Math.max(1, Math.round(crop.w * naturalSize.w));
  const outH = Math.max(1, Math.round(crop.h * naturalSize.h));

  return createPortal(
    <div
      onPointerDown={(e) => {
        backdropDownRef.current = e.target === e.currentTarget && !draggingCropRef.current;
      }}
      onClick={(e) => {
        if (backdropDownRef.current && e.target === e.currentTarget && !draggingCropRef.current) {
          onCancel();
        }
        backdropDownRef.current = false;
      }}
      className="fixed inset-0 z-[10000] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-6 select-none animate-pop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
      >
        {/* Header */}
        <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
            <Crop className="w-4 h-4 text-slate-500" />
            裁剪与旋转图片
            {naturalSize.w > 0 && (
              <span className="text-[11px] font-normal text-slate-400 tabular-nums">
                输出 {outW} × {outH} px
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {ASPECT_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyAspectPreset(p)}
                className={`px-2 py-1 rounded-lg text-[11px] font-medium transition ${
                  aspect === p.id
                    ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {p.label}
              </button>
            ))}
            <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-1" />
            <button
              type="button"
              onClick={() => void handleRotate()}
              title="顺时针旋转 90°"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkingSrc(src);
                setAspect('free');
                setCrop({ x: 0, y: 0, w: 1, h: 1 });
              }}
              title="重置为原图范围"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Crop stage */}
        <div className="flex-1 min-h-[280px] bg-slate-100/90 dark:bg-slate-950/90 flex items-center justify-center p-5 overflow-hidden">
          <div ref={stageRef} className="relative inline-block max-w-full max-h-[60dvh] leading-none">
            <img
              src={workingSrc}
              alt="待裁剪图片"
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
              }}
              className="block max-w-full max-h-[60dvh] object-contain pointer-events-none rounded"
            />
            {/* Dimmed outside mask via box-shadow on crop frame */}
            <div
              onPointerDown={(e) => startDrag('move', e)}
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.w * 100}%`,
                height: `${crop.h * 100}%`,
                boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.55)',
              }}
              className="absolute border-[1.5px] border-white cursor-move"
            >
              {/* Rule of thirds grid */}
              <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                <div className="border-r border-b border-white/30" />
                <div className="border-r border-b border-white/30" />
                <div className="border-b border-white/30" />
                <div className="border-r border-b border-white/30" />
                <div className="border-r border-b border-white/30" />
                <div className="border-b border-white/30" />
                <div className="border-r border-white/30" />
                <div className="border-r border-white/30" />
                <div />
              </div>
              {/* 4 Corner Handles */}
              {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                <div
                  key={corner}
                  onPointerDown={(e) => startDrag(corner, e)}
                  className={`absolute w-3.5 h-3.5 rounded-full bg-white border-2 border-slate-700 shadow ${
                    corner === 'nw'
                      ? '-top-1.5 -left-1.5 cursor-nwse-resize'
                      : corner === 'ne'
                      ? '-top-1.5 -right-1.5 cursor-nesw-resize'
                      : corner === 'sw'
                      ? '-bottom-1.5 -left-1.5 cursor-nesw-resize'
                      : '-bottom-1.5 -right-1.5 cursor-nwse-resize'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="text-slate-400">拖动选框可移动位置，拖动四角圆点可调整裁剪范围</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              取消
            </button>
            <button
              type="button"
              disabled={applying}
              onClick={() => void handleConfirm()}
              className="px-4 py-1.5 rounded-lg bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 font-medium hover:bg-slate-700 dark:hover:bg-white disabled:opacity-50"
            >
              {applying ? '处理中...' : '应用裁剪'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

interface InteractiveNodeImageProps {
  src: string;
  width?: number;
  maxHeightClass?: string;
  compact?: boolean;
  className?: string;
  onResize?: (nextWidth: number | undefined) => void;
  onReplace?: (nextSrc: string) => void;
  onDelete?: () => void;
}

const SIZE_PRESETS: Array<{ label: string; width: number | undefined }> = [
  { label: '小', width: 180 },
  { label: '中', width: 320 },
  { label: '大', width: 520 },
  { label: '原始', width: undefined },
];

export const InteractiveNodeImage: React.FC<InteractiveNodeImageProps> = ({
  src,
  width,
  maxHeightClass = 'max-h-72',
  compact = false,
  className = '',
  onResize,
  onReplace,
  onDelete,
}) => {
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [liveWidth, setLiveWidth] = useState<number | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!menuPos) return;
    const close = () => setMenuPos(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuPos(null);
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close, true);
    };
  }, [menuPos]);

  const openLightbox = () => {
    window.dispatchEvent(
      new CustomEvent('suiji:preview-image', { detail: { src, onReplace } })
    );
  };

  const handleCopy = async () => {
    const ok = await copyImageToClipboard(src);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const handleRotate90 = async () => {
    if (!onReplace) return;
    try {
      const rotated = await imageToPngDataUrl(src, 90);
      onReplace(rotated);
    } catch {
      // ignore
    }
  };

  const handleResizeDrag = (e: React.PointerEvent) => {
    if (!onResize) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = imgRef.current?.getBoundingClientRect().width || width || 280;
    let latestW = Math.round(startW);
    setLiveWidth(latestW);

    const onMove = (ev: PointerEvent) => {
      const next = Math.round(Math.max(80, Math.min(860, startW + (ev.clientX - startX))));
      latestW = next;
      setLiveWidth(next);
    };
    const onUp = () => {
      setLiveWidth(null);
      onResize(latestW);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setMenuPos({ x: e.clientX, y: e.clientY });
  };

  const displayWidth = liveWidth ?? width;

  return (
    <>
      <div
        onContextMenu={handleContextMenu}
        className={`relative inline-block max-w-full group/img ${compact ? 'flex-1 min-w-0' : ''}`}
      >
        <img
          ref={imgRef}
          src={src}
          alt="节点图片"
          draggable={false}
          title="左键放大 · 右键菜单（复制/裁剪/调大小）"
          onMouseDown={(e) => {
            if (compact) e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            openLightbox();
          }}
          style={
            !compact && displayWidth
              ? { width: `${displayWidth}px`, maxWidth: '100%', height: 'auto' }
              : undefined
          }
          className={
            className ||
            `${!displayWidth ? maxHeightClass : ''} max-w-full rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs object-contain cursor-zoom-in hover:opacity-95 transition`
          }
        />

        {/* Copied feedback toast on image */}
        {copied && (
          <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/85 text-white px-2.5 py-0.5 text-[11px] flex items-center gap-1 shadow">
            <Check className="w-3 h-3 text-emerald-400" /> 已复制
          </div>
        )}

        {/* Live width indicator while dragging resize grip */}
        {liveWidth !== null && (
          <div className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-slate-900/80 text-white px-2 py-0.5 text-[10px] tabular-nums shadow">
            {liveWidth}px
          </div>
        )}

        {/* Hover floating action pill */}
        {!compact && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-1.5 right-1.5 opacity-0 group-hover/img:opacity-100 transition flex items-center gap-0.5 rounded-lg bg-slate-900/75 backdrop-blur-xs p-0.5 text-white shadow"
          >
            <button
              type="button"
              onClick={openLightbox}
              title="放大查看"
              className="p-1 rounded hover:bg-white/20"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              title="复制图片"
              className="p-1 rounded hover:bg-white/20"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
            {onReplace && (
              <button
                type="button"
                onClick={() => setCropOpen(true)}
                title="裁剪图片"
                className="p-1 rounded hover:bg-white/20"
              >
                <Crop className="w-3.5 h-3.5" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                title="删除图片"
                className="p-1 rounded hover:bg-rose-500/90"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Bottom-right drag resize corner grip */}
        {!compact && onResize && (
          <div
            onPointerDown={handleResizeDrag}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onResize(undefined);
            }}
            onClick={(e) => e.stopPropagation()}
            title="拖动调整图片大小，双击恢复默认"
            className="absolute bottom-1.5 right-1.5 w-4 h-4 rounded-md bg-slate-900/65 hover:bg-slate-900/90 opacity-0 group-hover/img:opacity-100 cursor-nwse-resize flex items-center justify-center transition shadow"
          >
            <div className="w-2 h-2 border-r-[1.5px] border-b-[1.5px] border-white/90" />
          </div>
        )}
      </div>

      {/* Right-click context menu */}
      <AnchoredMenu anchor={menuPos} onClose={() => setMenuPos(null)} className="w-52">
            <button
              type="button"
              onClick={() => {
                setMenuPos(null);
                openLightbox();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Maximize2 className="w-3.5 h-3.5 text-slate-400" />
              放大查看
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuPos(null);
                void handleCopy();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Copy className="w-3.5 h-3.5 text-slate-400" />
              复制图片
            </button>
            {onReplace && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMenuPos(null);
                    setCropOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Crop className="w-3.5 h-3.5 text-slate-400" />
                  裁剪图片…
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuPos(null);
                    void handleRotate90();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <RotateCw className="w-3.5 h-3.5 text-slate-400" />
                  顺时针旋转 90°
                </button>
              </>
            )}

            {onResize && (
              <>
                <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                <div className="px-2.5 pt-0.5 pb-1 text-[10px] text-slate-400">调整显示大小</div>
                <div className="flex items-center gap-1 px-1.5 pb-1">
                  {SIZE_PRESETS.map((preset) => {
                    const active =
                      preset.width === undefined ? width === undefined : width === preset.width;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          onResize(preset.width);
                          setMenuPos(null);
                        }}
                        className={`flex-1 py-1 rounded-md text-[11px] font-medium transition ${
                          active
                            ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
            <button
              type="button"
              onClick={() => {
                setMenuPos(null);
                void saveImageToDisk(src);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5 text-slate-400" />
              另存为图片…
            </button>
            {onDelete && (
              <button
                type="button"
                onClick={() => {
                  setMenuPos(null);
                  onDelete();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                删除图片
              </button>
            )}
      </AnchoredMenu>

      {/* Interactive Crop Modal */}
      {cropOpen && onReplace && (
        <ImageCropModal
          src={src}
          onCancel={() => setCropOpen(false)}
          onApply={(cropped) => {
            onReplace(cropped);
            setCropOpen(false);
          }}
        />
      )}
    </>
  );
};
