import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Square,
  Circle,
  ArrowUpRight,
  Pencil,
  Grid2x2,
  Type,
  Undo2,
  Pin,
  LayoutGrid,
  FilePlus2,
  Download,
  X,
  Check,
  ScanText,
} from 'lucide-react';

type ToolKind = 'none' | 'rect' | 'ellipse' | 'arrow' | 'pen' | 'mosaic' | 'text';

interface RectBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Annotation {
  tool: Exclude<ToolKind, 'none'>;
  color: string;
  strokeWidth: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  points?: Array<{ x: number; y: number }>;
  text?: string;
}

const COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#ffffff', '#111111'];
const WIDTHS = [2, 4, 7];

function drawArrow(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, w: number) {
  const headLen = Math.max(12, w * 4.2);
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
}

function applyMosaicFromBuffer(
  ctx: CanvasRenderingContext2D,
  pixels: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  scaleX: number,
  scaleY: number,
  points: Array<{ x: number; y: number }>,
  brushRadius: number
) {
  const blockSize = Math.max(8, Math.round(brushRadius * 2));
  const visited = new Set<string>();
  for (const pt of points) {
    const startGx = Math.floor((pt.x - brushRadius) / blockSize);
    const endGx = Math.floor((pt.x + brushRadius) / blockSize);
    const startGy = Math.floor((pt.y - brushRadius) / blockSize);
    const endGy = Math.floor((pt.y + brushRadius) / blockSize);
    for (let gx = startGx; gx <= endGx; gx++) {
      for (let gy = startGy; gy <= endGy; gy++) {
        const key = `${gx},${gy}`;
        if (visited.has(key)) continue;
        visited.add(key);
        const bx = gx * blockSize;
        const by = gy * blockSize;
        const sx = Math.max(0, Math.min(imgW - 1, Math.round((bx + blockSize / 2) * scaleX)));
        const sy = Math.max(0, Math.min(imgH - 1, Math.round((by + blockSize / 2) * scaleY)));
        const idx = (sy * imgW + sx) * 4;
        ctx.fillStyle = `rgb(${pixels[idx]},${pixels[idx + 1]},${pixels[idx + 2]})`;
        ctx.fillRect(bx, by, blockSize, blockSize);
      }
    }
  }
}

export const SnipOverlay: React.FC = () => {
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const annoCanvasRef = useRef<HTMLCanvasElement>(null);
  const magnifierRef = useRef<HTMLCanvasElement>(null);
  const magBoxRef = useRef<HTMLDivElement>(null);
  const hexTextRef = useRef<HTMLSpanElement>(null);
  const hexSwatchRef = useRef<HTMLSpanElement>(null);

  const imgRef = useRef<HTMLCanvasElement | null>(null);
  const pixelBufRef = useRef<{ data: Uint8ClampedArray; w: number; h: number } | null>(null);
  const lastHexRef = useRef('#000000');
  const magRafRef = useRef<number>(0);
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const captureMetaRef = useRef<{
    width: number;
    height: number;
    scaleFactor: number;
    displayX: number;
    displayY: number;
  }>({
    width: window.innerWidth,
    height: window.innerHeight,
    scaleFactor: window.devicePixelRatio || 1,
    displayX: 0,
    displayY: 0,
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('dark') === '1';
    } catch {
      return false;
    }
  });
  const [ready, setReady] = useState(false);
  const [detectedWindows, setDetectedWindows] = useState<RectBox[]>([]);
  const [hoverRect, setHoverRect] = useState<RectBox | null>(null);
  const [sel, setSel] = useState<RectBox | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [tool, setTool] = useState<ToolKind>('none');
  const [color, setColor] = useState('#ef4444');
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [draftAnno, setDraftAnno] = useState<Annotation | null>(null);
  const [textInput, setTextInput] = useState<{ x: number; y: number; value: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const dragModeRef = useRef<
    | null
    | { kind: 'select'; startX: number; startY: number; clickWindow: RectBox | null }
    | { kind: 'move'; startX: number; startY: number; orig: RectBox }
    | { kind: 'resize'; handle: string; startX: number; startY: number; orig: RectBox }
    | { kind: 'draw'; anno: Annotation }
  >(null);

  const closeOverlay = useCallback(() => {
    void window.electronAPI?.closeSnipOverlay?.();
  }, []);

  // Receive async Win32 detected visible window rects (front-to-back Z-order)
  useEffect(() => {
    const off = window.electronAPI?.onSnipWindows?.((rects) => {
      if (Array.isArray(rects)) setDetectedWindows(rects);
    });
    return () => {
      if (off) off();
    };
  }, []);

  const findWindowAt = useCallback(
    (x: number, y: number): RectBox | null => {
      for (const r of detectedWindows) {
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
          return r;
        }
      }
      return null;
    },
    [detectedWindows]
  );

  // Load captured screen image (both on initial mount and on fast warm-reopen!)
  const applyCapturePayload = useCallback(
    (res: {
      bitmap?: Uint8Array | ArrayBuffer;
      pxWidth?: number;
      pxHeight?: number;
      rgba?: boolean;
      width?: number;
      height?: number;
      scaleFactor?: number;
      displayX?: number;
      displayY?: number;
      isDark?: boolean;
      initialCursor?: { x: number; y: number };
      windows?: Array<{ x: number; y: number; w: number; h: number }>;
    }) => {
      if (!res?.bitmap) return;
      // Reset interaction state cleanly for warm-reused overlay
      dragModeRef.current = null;
      setSel(null);
      setSelecting(false);
      setTool('none');
      setAnnotations([]);
      setDraftAnno(null);
      setTextInput(null);
      setToast(null);
      if (typeof res.isDark === 'boolean') setIsDark(res.isDark);
      const wins = Array.isArray(res.windows) ? res.windows : [];
      setDetectedWindows(wins);
      if (res.initialCursor && wins.length > 0) {
        const hit =
          wins.find(
            (r) =>
              res.initialCursor!.x >= r.x &&
              res.initialCursor!.x <= r.x + r.w &&
              res.initialCursor!.y >= r.y &&
              res.initialCursor!.y <= r.y + r.h
          ) || null;
        setHoverRect(hit);
      } else {
        setHoverRect(null);
      }
      captureMetaRef.current = {
        width: res.width || window.innerWidth,
        height: res.height || window.innerHeight,
        scaleFactor: res.scaleFactor || window.devicePixelRatio || 1,
        displayX: res.displayX ?? 0,
        displayY: res.displayY ?? 0,
      };
      // Zero-encode path: raw BGRA bitmap straight from the native capture -> canvas (no PNG decode lag!)
      const pxW = res.pxWidth || 0;
      const pxH = res.pxHeight || 0;
      const raw = res.bitmap;
      if (!raw || !pxW || !pxH) {
        closeOverlay();
        return;
      }
      const view = raw instanceof ArrayBuffer ? new Uint8Array(raw) : (raw as Uint8Array);
      const src = new Uint8ClampedArray(pxW * pxH * 4);
      src.set(view.subarray(0, pxW * pxH * 4));
      if (!res.rgba) {
        // desktopCapturer fallback delivers BGRA: swap R/B in one pass over 32-bit words
        const u32 = new Uint32Array(src.buffer, src.byteOffset, pxW * pxH);
        for (let i = 0; i < u32.length; i++) {
          const v = u32[i];
          u32[i] = (v & 0xff00ff00) | ((v & 0xff) << 16) | ((v >>> 16) & 0xff) | 0xff000000;
        }
      }
      const bg = bgCanvasRef.current;
      if (!bg) return;
      bg.width = pxW;
      bg.height = pxH;
      const ctx = bg.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      const imageData = new ImageData(src, pxW, pxH);
      ctx.putImageData(imageData, 0, 0);
      imgRef.current = bg;
      pixelBufRef.current = { data: imageData.data, w: pxW, h: pxH };
      const anno = annoCanvasRef.current;
      if (anno) {
        anno.width = res.width || window.innerWidth;
        anno.height = res.height || window.innerHeight;
      }
      setReady(true);
      const ic = res.initialCursor;
      if (ic) {
        lastPointerRef.current = { x: ic.x, y: ic.y };
        scheduleMagnifierUpdate(ic.x, ic.y);
      }
      // Pixels are already in the canvas: tell main immediately (rAF does not tick while the window is hidden)
      setTimeout(() => void window.electronAPI?.notifySnipOverlayReady?.(), 0);
    },
    [closeOverlay]
  );

  useEffect(() => {
    let cancelled = false;
    void window.electronAPI?.getSnipCapture?.().then((res) => {
      if (cancelled) return;
      // Warm window with no pending capture simply waits for the next snip:capture-updated
      if (!res?.ok || !res.bitmap) return;
      applyCapturePayload(res);
    });
    const offUpdated = window.electronAPI?.onSnipCaptureUpdated?.((payload) => {
      applyCapturePayload(payload);
    });
    // Window is now visible (opacity 0): confirm after two composited frames so main can fade it in
    const offShown = window.electronAPI?.onSnipShown?.(() => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          void window.electronAPI?.notifySnipPainted?.();
        })
      );
    });
    return () => {
      cancelled = true;
      if (offUpdated) offUpdated();
      if (offShown) offShown();
      cancelAnimationFrame(magRafRef.current);
    };
  }, [closeOverlay, applyCapturePayload]);

  // Redraw annotations layer cleanly
  useEffect(() => {
    const canvas = annoCanvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const scaleX = img.width / Math.max(1, window.innerWidth);
    const scaleY = img.height / Math.max(1, window.innerHeight);

    const list = draftAnno ? [...annotations, draftAnno] : annotations;
    for (const a of list) {
      ctx.save();
      ctx.strokeStyle = a.color;
      ctx.fillStyle = a.color;
      ctx.lineWidth = a.strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (a.tool === 'rect') {
        ctx.strokeRect(Math.min(a.x1, a.x2), Math.min(a.y1, a.y2), Math.abs(a.x2 - a.x1), Math.abs(a.y2 - a.y1));
      } else if (a.tool === 'ellipse') {
        const cx = (a.x1 + a.x2) / 2;
        const cy = (a.y1 + a.y2) / 2;
        const rx = Math.abs(a.x2 - a.x1) / 2;
        const ry = Math.abs(a.y2 - a.y1) / 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (a.tool === 'arrow') {
        drawArrow(ctx, a.x1, a.y1, a.x2, a.y2, a.strokeWidth);
      } else if (a.tool === 'pen' && a.points && a.points.length > 1) {
        ctx.beginPath();
        ctx.moveTo(a.points[0].x, a.points[0].y);
        for (let i = 1; i < a.points.length; i++) ctx.lineTo(a.points[i].x, a.points[i].y);
        ctx.stroke();
      } else if (a.tool === 'mosaic' && a.points && a.points.length > 0 && pixelBufRef.current) {
        applyMosaicFromBuffer(
          ctx,
          pixelBufRef.current.data,
          pixelBufRef.current.w,
          pixelBufRef.current.h,
          scaleX,
          scaleY,
          a.points,
          a.strokeWidth * 3.5
        );
      } else if (a.tool === 'text' && a.text) {
        ctx.font = `600 ${Math.max(15, a.strokeWidth * 4 + 6)}px "Microsoft YaHei UI", "PingFang SC", sans-serif`;
        ctx.textBaseline = 'top';
        ctx.fillText(a.text, a.x1, a.y1);
      }
      ctx.restore();
    }
  }, [annotations, draftAnno, ready]);

  // Composite crop + annotations at native resolution and hand RAW BGRA pixels to main
  // (no PNG encode here: main builds a NativeImage directly => instant copy / pin)
  const finishWith = useCallback(
    (action: 'copy' | 'pin' | 'save' | 'refboard' | 'doc' | 'ocr') => {
      const img = imgRef.current;
      const annoCanvas = annoCanvasRef.current;
      if (!img || !sel || sel.w < 4 || sel.h < 4) return;
      const scaleX = img.width / Math.max(1, window.innerWidth);
      const scaleY = img.height / Math.max(1, window.innerHeight);
      const sx = Math.max(0, Math.round(sel.x * scaleX));
      const sy = Math.max(0, Math.round(sel.y * scaleY));
      const outW = Math.max(1, Math.min(img.width - sx, Math.round(sel.w * scaleX)));
      const outH = Math.max(1, Math.min(img.height - sy, Math.round(sel.h * scaleY)));
      let rgba: Uint8ClampedArray;
      if (annotations.length === 0 && pixelBufRef.current) {
        // Fast path: copy rows straight from the cached frame buffer
        const src = pixelBufRef.current;
        rgba = new Uint8ClampedArray(outW * outH * 4);
        for (let row = 0; row < outH; row++) {
          const start = ((sy + row) * src.w + sx) * 4;
          rgba.set(src.data.subarray(start, start + outW * 4), row * outW * 4);
        }
      } else {
        const out = document.createElement('canvas');
        out.width = outW;
        out.height = outH;
        const ctx = out.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, sx, sy, outW, outH, 0, 0, outW, outH);
        if (annoCanvas) ctx.drawImage(annoCanvas, sel.x, sel.y, sel.w, sel.h, 0, 0, outW, outH);
        rgba = ctx.getImageData(0, 0, outW, outH).data;
      }
      // RGBA -> BGRA (what NativeImage.createFromBitmap expects on Windows)
      const u32 = new Uint32Array(rgba.buffer, rgba.byteOffset, outW * outH);
      for (let i = 0; i < u32.length; i++) {
        const v = u32[i];
        u32[i] = (v & 0xff00ff00) | ((v & 0xff) << 16) | ((v >>> 16) & 0xff);
      }
      void window.electronAPI?.finishSnip?.({
        action,
        bgra: new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength),
        pxWidth: outW,
        pxHeight: outH,
        x: Math.round(sel.x),
        y: Math.round(sel.y),
        width: Math.round(sel.w),
        height: Math.round(sel.h),
      });
    },
    [sel, annotations]
  );

  const handleCopy = useCallback(() => finishWith('copy'), [finishWith]);
  const handlePin = useCallback(() => finishWith('pin'), [finishWith]);
  const handleSave = useCallback(() => finishWith('save'), [finishWith]);
  const handleOcr = useCallback(() => finishWith('ocr'), [finishWith]);
  const handleSendTo = useCallback(
    (target: 'refboard' | 'active-doc') => finishWith(target === 'active-doc' ? 'doc' : 'refboard'),
    [finishWith]
  );
  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (textInput) {
        if (e.key === 'Escape') setTextInput(null);
        return;
      }
      const key = e.key.toLowerCase();
      const ctrl = e.ctrlKey || e.metaKey;
      const hasSel = Boolean(sel && sel.w >= 4 && sel.h >= 4);
      if (e.key === 'Escape') {
        e.preventDefault();
        closeOverlay();
      } else if (e.key === 'Enter' && hasSel) {
        e.preventDefault();
        handleCopy();
      } else if (ctrl && key === 'c' && hasSel) {
        e.preventDefault();
        handleCopy();
      } else if (((ctrl && key === 't') || e.key === 'F3') && hasSel) {
        e.preventDefault();
        handlePin();
      } else if (ctrl && key === 's' && hasSel) {
        e.preventDefault();
        handleSave();
      } else if (ctrl && key === 'o' && hasSel) {
        e.preventDefault();
        handleOcr();
      } else if (ctrl && key === 'a') {
        e.preventDefault();
        setHoverRect(null);
        setSel({ x: 0, y: 0, w: window.innerWidth, h: window.innerHeight });
      } else if (e.key.startsWith('Arrow') && hasSel && sel) {
        // Snipaste-style keyboard fine tuning: arrows move 1px, Shift+arrows grow, Ctrl+arrows shrink
        e.preventDefault();
        const step = 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        if (e.shiftKey) {
          setSel({ ...sel, w: Math.max(4, sel.w + dx), h: Math.max(4, sel.h + dy) });
        } else if (ctrl) {
          setSel({ ...sel, x: sel.x - dx, y: sel.y - dy, w: Math.max(4, sel.w + dx * 2), h: Math.max(4, sel.h + dy * 2) });
        } else {
          setSel({
            ...sel,
            x: Math.max(0, Math.min(window.innerWidth - sel.w, sel.x + dx)),
            y: Math.max(0, Math.min(window.innerHeight - sel.h, sel.y + dy)),
          });
        }
      } else if (!hasSel && e.key.startsWith('Arrow')) {
        // Move the cursor-precision magnifier with the keyboard (pixel-perfect color picking)
        e.preventDefault();
        const p = lastPointerRef.current;
        const nx = p.x + (e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0);
        const ny = p.y + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0);
        lastPointerRef.current = { x: nx, y: ny };
        scheduleMagnifierUpdate(nx, ny);
      } else if (ctrl && key === 'z') {
        e.preventDefault();
        setAnnotations((prev) => prev.slice(0, -1));
      } else if (!ctrl && key === 'c') {
        e.preventDefault();
        void navigator.clipboard?.writeText(lastHexRef.current).catch(() => {});
        setToast(`已复制色值 ${lastHexRef.current}`);
        if (!hasSel) {
          setTimeout(() => closeOverlay(), 320);
        } else {
          setTimeout(() => setToast(null), 900);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [textInput, sel, closeOverlay, handleCopy, handlePin, handleSave, handleOcr]);

  // Direct-DOM rAF magnifier update: zero React re-renders, locked 60-120fps!
  const scheduleMagnifierUpdate = (clientX: number, clientY: number) => {
    cancelAnimationFrame(magRafRef.current);
    magRafRef.current = requestAnimationFrame(() => {
      const img = imgRef.current;
      const box = magBoxRef.current;
      if (!img || !box) return;
      const left = clientX + 18 + 148 > window.innerWidth ? clientX - 160 : clientX + 18;
      const top = clientY + 18 + 146 > window.innerHeight ? clientY - 156 : clientY + 18;
      box.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      box.style.opacity = '1';

      const scaleX = img.width / Math.max(1, window.innerWidth);
      const scaleY = img.height / Math.max(1, window.innerHeight);
      const sx = Math.max(0, Math.min(img.width - 1, Math.round(clientX * scaleX)));
      const sy = Math.max(0, Math.min(img.height - 1, Math.round(clientY * scaleY)));

      const mag = magnifierRef.current;
      if (mag) {
        const mCtx = mag.getContext('2d');
        if (mCtx) {
          mCtx.imageSmoothingEnabled = false;
          mCtx.clearRect(0, 0, mag.width, mag.height);
          mCtx.drawImage(img, sx - 6, sy - 6, 13, 13, 0, 0, mag.width, mag.height);
          const cell = mag.width / 13;
          mCtx.strokeStyle = 'rgba(255,255,255,0.9)';
          mCtx.lineWidth = 1;
          mCtx.strokeRect(cell * 6, cell * 6, cell, cell);
        }
      }

      const buf = pixelBufRef.current;
      if (buf) {
        const idx = (sy * buf.w + sx) * 4;
        const r = buf.data[idx];
        const g = buf.data[idx + 1];
        const b = buf.data[idx + 2];
        const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
        lastHexRef.current = hex;
        if (hexTextRef.current) hexTextRef.current.textContent = hex;
        if (hexSwatchRef.current) hexSwatchRef.current.style.backgroundColor = hex;
      }
    });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 2) {
      e.preventDefault();
      if (sel) {
        setSel(null);
        setAnnotations([]);
        setTool('none');
      } else {
        closeOverlay();
      }
      return;
    }
    if (e.button !== 0) return;

    const x = e.clientX;
    const y = e.clientY;

    if (sel && tool !== 'none') {
      if (tool === 'text') {
        setTextInput({ x, y, value: '' });
        return;
      }
      const anno: Annotation = {
        tool,
        color,
        strokeWidth,
        x1: x,
        y1: y,
        x2: x,
        y2: y,
        points: tool === 'pen' || tool === 'mosaic' ? [{ x, y }] : undefined,
      };
      dragModeRef.current = { kind: 'draw', anno };
      setDraftAnno(anno);
      return;
    }

    if (sel && x >= sel.x && x <= sel.x + sel.w && y >= sel.y && y <= sel.y + sel.h) {
      dragModeRef.current = { kind: 'move', startX: x, startY: y, orig: { ...sel } };
      return;
    }

    setAnnotations([]);
    setTool('none');
    setSelecting(true);
    const clickWindow = hoverRect || findWindowAt(x, y);
    setSel({ x, y, w: 0, h: 0 });
    dragModeRef.current = { kind: 'select', startX: x, startY: y, clickWindow };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const x = e.clientX;
    const y = e.clientY;
    lastPointerRef.current = { x, y };
    const drag = dragModeRef.current;
    const inSel = Boolean(sel && sel.w >= 6 && sel.h >= 6 && x >= sel.x && x <= sel.x + sel.w && y >= sel.y && y <= sel.y + sel.h);
    if (!sel || selecting || drag?.kind === 'resize' || (inSel && tool === 'none' && drag?.kind !== 'move')) {
      scheduleMagnifierUpdate(x, y);
    } else if (magBoxRef.current) {
      magBoxRef.current.style.opacity = '0';
    }

    if (!drag) {
      if (!sel) {
        const hit = findWindowAt(x, y);
        setHoverRect((prev) => {
          if (
            prev &&
            hit &&
            prev.x === hit.x &&
            prev.y === hit.y &&
            prev.w === hit.w &&
            prev.h === hit.h
          ) {
            return prev;
          }
          return hit;
        });
      }
      return;
    }

    if (drag.kind === 'select') {
      setSel({
        x: Math.min(drag.startX, x),
        y: Math.min(drag.startY, y),
        w: Math.abs(x - drag.startX),
        h: Math.abs(y - drag.startY),
      });
    } else if (drag.kind === 'move') {
      const dx = x - drag.startX;
      const dy = y - drag.startY;
      setSel({
        x: Math.max(0, Math.min(window.innerWidth - drag.orig.w, drag.orig.x + dx)),
        y: Math.max(0, Math.min(window.innerHeight - drag.orig.h, drag.orig.y + dy)),
        w: drag.orig.w,
        h: drag.orig.h,
      });
    } else if (drag.kind === 'resize') {
      const { orig, handle } = drag;
      let left = orig.x;
      let top = orig.y;
      let right = orig.x + orig.w;
      let bottom = orig.y + orig.h;
      if (handle.includes('w')) left = Math.min(right - 12, x);
      if (handle.includes('e')) right = Math.max(left + 12, x);
      if (handle.includes('n')) top = Math.min(bottom - 12, y);
      if (handle.includes('s')) bottom = Math.max(top + 12, y);
      setSel({ x: left, y: top, w: right - left, h: bottom - top });
    } else if (drag.kind === 'draw') {
      const next: Annotation = { ...drag.anno, x2: x, y2: y };
      if (next.points) next.points = [...next.points, { x, y }];
      drag.anno = next;
      setDraftAnno(next);
    }
  };

  const handleMouseUp = () => {
    const drag = dragModeRef.current;
    dragModeRef.current = null;
    if (selecting) setSelecting(false);
    if (drag?.kind === 'select' && sel && (sel.w < 6 || sel.h < 6)) {
      // Snipaste-style single-click on auto-detected window immediately selects that window!
      if (drag.clickWindow && drag.clickWindow.w >= 16 && drag.clickWindow.h >= 16) {
        setSel({ ...drag.clickWindow });
        setHoverRect(null);
      } else {
        setSel(null);
      }
    }
    if (drag?.kind === 'draw' && drag.anno) {
      setAnnotations((prev) => [...prev, drag.anno]);
      setDraftAnno(null);
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (textInput) {
      setTextInput(null);
      return;
    }
    if (sel) {
      setSel(null);
      setAnnotations([]);
      setTool('none');
      return;
    }
    closeOverlay();
  };

  const toolbarStyle = (): React.CSSProperties => {
    if (!sel) return { display: 'none' };
    const tbW = 620;
    const tbH = 44;
    let left = sel.x + sel.w - tbW;
    if (left < 12) left = Math.max(12, sel.x);
    if (left + tbW > window.innerWidth - 12) left = window.innerWidth - tbW - 12;
    let top = sel.y + sel.h + 10;
    if (top + tbH > window.innerHeight - 12) {
      top = sel.y - tbH - 10;
      if (top < 12) top = sel.y + sel.h - tbH - 12;
    }
    return { left: Math.max(12, left), top: Math.max(12, top) };
  };

  const hasValidSel = Boolean(sel && sel.w >= 6 && sel.h >= 6);
  // Snipaste behaviour: idle / hovering a window = no dimming; dim only around a real selection
  const maskRect = selecting || hasValidSel ? sel : null;
  const maskClip =
    maskRect && maskRect.w > 0 && maskRect.h > 0
      ? `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${Math.round(maskRect.x)}px ${Math.round(maskRect.y)}px, ${Math.round(maskRect.x)}px ${Math.round(maskRect.y + maskRect.h)}px, ${Math.round(maskRect.x + maskRect.w)}px ${Math.round(maskRect.y + maskRect.h)}px, ${Math.round(maskRect.x + maskRect.w)}px ${Math.round(maskRect.y)}px, ${Math.round(maskRect.x)}px ${Math.round(maskRect.y)}px)`
      : undefined;

  return (
    <div
      className="fixed inset-0 select-none overflow-hidden"
      style={{
        backgroundColor: isDark ? '#14171f' : '#ffffff',
        cursor: tool !== 'none' ? 'crosshair' : hasValidSel ? 'default' : 'crosshair',
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onContextMenu={handleContextMenu}
    >
      {/* Frozen screen background */}
      <canvas ref={bgCanvasRef} className="fixed inset-0 w-full h-full pointer-events-none" />

      {/* Single GPU clip-path mask: no seams, no dark edge slivers, zero-lag while dragging */}
      {maskClip && (
        <div
          className="fixed inset-0 bg-black/38 pointer-events-none will-change-[clip-path]"
          style={{ clipPath: maskClip }}
        />
      )}

      {/* Snipaste-style auto-detected window hover frame (single-click to capture!) */}
      {!hasValidSel && !selecting && hoverRect && (
        <div
          style={{ left: hoverRect.x, top: hoverRect.y, width: hoverRect.w, height: hoverRect.h }}
          className="fixed border-[2.5px] border-[#00a8ff] shadow-[0_0_0_1px_rgba(255,255,255,0.55)_inset] pointer-events-none"
        >
          <div
            style={{ top: hoverRect.y > 30 ? -30 : 8, left: 8 }}
            className={`pointer-events-none absolute rounded-md backdrop-blur-md px-2 py-0.5 text-[11px] font-mono font-medium shadow-sm border ${
              isDark
                ? 'bg-slate-950/85 text-white border-white/15'
                : 'bg-white/94 text-slate-800 border-slate-200/90'
            }`}
          >
            {Math.round(hoverRect.w)} × {Math.round(hoverRect.h)} · 单击选中 / 拖动框选
          </div>
        </div>
      )}

      {/* Annotations canvas */}
      <canvas ref={annoCanvasRef} className="fixed inset-0 w-full h-full pointer-events-none" />

      {/* Selection Border, Dimensions Badge & 8 Resize Handles */}
      {hasValidSel && sel && (
        <div
          style={{ left: sel.x, top: sel.y, width: sel.w, height: sel.h }}
          onDoubleClick={() => {
            if (tool === 'none') void handleCopy();
          }}
          className="fixed border-[2.5px] border-[#00a8ff] shadow-[0_0_0_1px_rgba(255,255,255,0.6)_inset] pointer-events-auto"
        >
          <div
            style={{ top: sel.y > 30 ? -30 : 6, left: 0 }}
            className={`pointer-events-none absolute rounded-md backdrop-blur-md px-2 py-0.5 text-[11px] font-mono font-medium shadow-sm border ${
              isDark
                ? 'bg-slate-950/85 text-white border-white/15'
                : 'bg-white/94 text-slate-800 border-slate-200/90'
            }`}
          >
            {Math.round(sel.w)} × {Math.round(sel.h)} px
          </div>

          {tool === 'none' &&
            (['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const).map((h) => {
              const pos: Record<string, string> = {
                nw: '-top-1.5 -left-1.5 cursor-nwse-resize',
                n: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
                ne: '-top-1.5 -right-1.5 cursor-nesw-resize',
                e: 'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize',
                se: '-bottom-1.5 -right-1.5 cursor-nwse-resize',
                s: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
                sw: '-bottom-1.5 -left-1.5 cursor-nesw-resize',
                w: 'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize',
              };
              return (
                <div
                  key={h}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    dragModeRef.current = {
                      kind: 'resize',
                      handle: h,
                      startX: e.clientX,
                      startY: e.clientY,
                      orig: { ...sel },
                    };
                  }}
                  className={`absolute size-3 rounded-full bg-white border-2 border-[#00a8ff] shadow ${pos[h]}`}
                />
              );
            })}
        </div>
      )}

      {/* Direct-DOM Pixel Magnifier & Color Picker HUD (stays available inside selection too!) */}
      {ready && (
        <div
          ref={magBoxRef}
          style={{ opacity: 0, transform: 'translate3d(-999px,-999px,0)' }}
          className={`fixed left-0 top-0 z-30 pointer-events-none w-[152px] rounded-xl border backdrop-blur-md p-2 will-change-transform ${
            isDark
              ? 'border-white/20 bg-slate-950/90 text-white shadow-2xl'
              : 'border-slate-200/90 bg-white/95 text-slate-800 shadow-[0_10px_28px_rgba(15,23,42,0.16)]'
          }`}
        >
          <canvas
            ref={magnifierRef}
            width={130}
            height={88}
            className={`w-full h-[84px] rounded-lg border bg-black ${
              isDark ? 'border-white/15' : 'border-slate-200'
            }`}
          />
          <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-mono">
            <span
              ref={hexSwatchRef}
              className={`size-3 rounded-sm border shrink-0 ${isDark ? 'border-white/40' : 'border-slate-300'}`}
              style={{ backgroundColor: '#000000' }}
            />
            <span ref={hexTextRef} className="font-semibold">
              #000000
            </span>
          </div>
          <div className={`text-[9.5px] mt-0.5 leading-tight ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
            {hasValidSel ? '按 C 复制色值 · 双击复制截图' : '单击选窗口 · 拖动框选 · 按 C 取色'}
          </div>
        </div>
      )}

      {/* Inline text annotation input */}
      {textInput && (
        <input
          autoFocus
          value={textInput.value}
          onMouseDown={(e) => e.stopPropagation()}
          onChange={(e) => setTextInput({ ...textInput, value: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              if (textInput.value.trim()) {
                setAnnotations((prev) => [
                  ...prev,
                  {
                    tool: 'text',
                    color,
                    strokeWidth,
                    x1: textInput.x,
                    y1: textInput.y,
                    x2: textInput.x,
                    y2: textInput.y,
                    text: textInput.value.trim(),
                  },
                ]);
              }
              setTextInput(null);
            }
            if (e.key === 'Escape') setTextInput(null);
          }}
          onBlur={() => {
            if (textInput.value.trim()) {
              setAnnotations((prev) => [
                ...prev,
                {
                  tool: 'text',
                  color,
                  strokeWidth,
                  x1: textInput.x,
                  y1: textInput.y,
                  x2: textInput.x,
                  y2: textInput.y,
                  text: textInput.value.trim(),
                },
              ]);
            }
            setTextInput(null);
          }}
          style={{
            left: textInput.x,
            top: textInput.y,
            color,
            fontSize: `${Math.max(15, strokeWidth * 4 + 6)}px`,
          }}
          placeholder="输入标注文字..."
          className="fixed z-40 min-w-[140px] rounded border border-sky-400 bg-black/50 px-1.5 py-0.5 font-semibold outline-none backdrop-blur-xs"
        />
      )}

      {/* Unified Bottom Action & Annotation Toolbar (follows Light / Dark theme!) */}
      {hasValidSel && !selecting && (
        <div
          style={toolbarStyle()}
          onMouseDown={(e) => e.stopPropagation()}
          onMouseEnter={() => {
            if (magBoxRef.current) magBoxRef.current.style.opacity = '0';
          }}
          className="fixed z-40 flex flex-col gap-1.5"
        >
          {tool !== 'none' && (
            <div
              className={`self-start inline-flex items-center gap-2 rounded-xl border backdrop-blur-md px-3 py-1.5 ${
                isDark
                  ? 'border-white/15 bg-[#1c2028]/94 shadow-xl'
                  : 'border-slate-200/90 bg-white/95 shadow-[0_8px_24px_rgba(15,23,42,0.14)]'
              }`}
            >
              <div className="flex items-center gap-1.5">
                {WIDTHS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setStrokeWidth(w)}
                    className={`size-5 rounded-full flex items-center justify-center transition ${
                      strokeWidth === w
                        ? isDark
                          ? 'bg-white/25 ring-1 ring-white/60'
                          : 'bg-slate-200/90 ring-1 ring-slate-400'
                        : isDark
                          ? 'hover:bg-white/10'
                          : 'hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className={`rounded-full ${isDark ? 'bg-white' : 'bg-slate-800'}`}
                      style={{ width: w + 3, height: w + 3 }}
                    />
                  </button>
                ))}
              </div>
              <div className={`w-px h-3.5 ${isDark ? 'bg-white/15' : 'bg-slate-200'}`} />
              <div className="flex items-center gap-1.5">
                {COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`size-4 rounded-full border transition ${
                      color === hex
                        ? 'border-white scale-115 ring-2 ring-sky-400'
                        : isDark
                          ? 'border-white/30 hover:scale-110'
                          : 'border-slate-300 hover:scale-110'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          <div
            className={`inline-flex items-center gap-1 rounded-xl border backdrop-blur-md px-2 py-1.5 ${
              isDark
                ? 'border-white/15 bg-[#1c2028]/94 text-slate-200 shadow-2xl'
                : 'border-slate-200/90 bg-white/95 text-slate-700 shadow-[0_10px_32px_rgba(15,23,42,0.16)]'
            }`}
          >
            {(
              [
                { id: 'rect' as ToolKind, icon: Square, label: '矩形框' },
                { id: 'ellipse' as ToolKind, icon: Circle, label: '椭圆' },
                { id: 'arrow' as ToolKind, icon: ArrowUpRight, label: '箭头' },
                { id: 'pen' as ToolKind, icon: Pencil, label: '自由画笔' },
                { id: 'mosaic' as ToolKind, icon: Grid2x2, label: '马赛克打码' },
                { id: 'text' as ToolKind, icon: Type, label: '文字标注' },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = tool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  onClick={() => setTool(active ? 'none' : t.id)}
                  className={`p-1.5 rounded-lg transition ${
                    active
                      ? 'bg-sky-500 text-white shadow-xs'
                      : isDark
                        ? 'hover:bg-white/12 text-slate-200'
                        : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <Icon className="size-4" />
                </button>
              );
            })}

            <button
              type="button"
              title="撤销标注 (Ctrl+Z)"
              disabled={annotations.length === 0}
              onClick={() => setAnnotations((prev) => prev.slice(0, -1))}
              className={`p-1.5 rounded-lg disabled:opacity-30 transition ${
                isDark ? 'hover:bg-white/12 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
              }`}
            >
              <Undo2 className="size-4" />
            </button>

            <div className={`w-px h-4 mx-1 ${isDark ? 'bg-white/15' : 'bg-slate-200'}`} />

            <button
              type="button"
              title="贴图置顶到屏幕（滚轮缩放 / 右键更多功能）"
              onClick={() => void handlePin()}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${
                isDark
                  ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/35'
                  : 'bg-amber-50 text-amber-700 border border-amber-200/80 hover:bg-amber-100'
              }`}
            >
              <Pin className="size-3.5" /> 贴图
            </button>

            <button
              type="button"
              title="发送到自由参考图看板"
              onClick={() => void handleSendTo('refboard')}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${
                isDark ? 'hover:bg-white/12 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
              }`}
            >
              <LayoutGrid className="size-3.5" /> 参考板
            </button>

            <button
              type="button"
              title="识别文字并复制 (Ctrl+O)"
              onClick={() => handleOcr()}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${
                isDark ? 'hover:bg-white/12 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
              }`}
            >
              <ScanText className="size-3.5" /> 识字
            </button>

            <button
              type="button"
              title="直接插入当前随记文档"
              onClick={() => void handleSendTo('active-doc')}
              className={`p-1.5 rounded-lg transition ${
                isDark ? 'hover:bg-white/12 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
              }`}
            >
              <FilePlus2 className="size-4" />
            </button>

            <button
              type="button"
              title="保存为 PNG"
              onClick={() => void handleSave()}
              className={`p-1.5 rounded-lg transition ${
                isDark ? 'hover:bg-white/12 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
              }`}
            >
              <Download className="size-4" />
            </button>

            <div className={`w-px h-4 mx-0.5 ${isDark ? 'bg-white/15' : 'bg-slate-200'}`} />

            <button
              type="button"
              title="取消 (Esc / 右键)"
              onClick={closeOverlay}
              className={`p-1.5 rounded-lg transition ${
                isDark ? 'hover:bg-rose-500/25 text-rose-400' : 'hover:bg-rose-50 text-rose-500'
              }`}
            >
              <X className="size-4" />
            </button>

            <button
              type="button"
              title="复制到剪贴板 (Enter / 双击)"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white px-2.5 py-1 text-xs font-semibold shadow-xs transition"
            >
              <Check className="size-3.5" /> 复制
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`fixed top-6 left-1/2 -translate-x-1/2 z-50 rounded-full px-4 py-1.5 text-xs font-medium shadow-xl border ${
            isDark
              ? 'bg-slate-950/92 text-white border-white/15'
              : 'bg-white/95 text-slate-800 border-slate-200/90'
          }`}
        >
          {toast}
        </div>
      )}
    </div>
  );
};
