import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { confirmDialog } from './ConfirmDialog';
import {
  Plus,
  ImagePlus,
  LayoutGrid,
  Pin,
  PinOff,
  ExternalLink,
  Maximize2,
  Type,
  FlipHorizontal2,
  RotateCw,
  Contrast,
  Trash2,
  Copy,
  FilePlus2,
  Minus,
  X,
  Square,
  Undo2,
  ArrowUpToLine,
  ArrowDownToLine,
  Scissors,
  Sun,
  Moon,
  Download,
  ClipboardPaste,
  Scan,
  Grid,
  Bold,
  Italic,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Crop,
  Check,
  Magnet,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { compressImageBySetting, formatBytes } from '../utils/imageCompress';

export interface RefBoardItem {
  id: string;
  kind: 'image' | 'note';
  src?: string;
  text?: string;
  name?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  naturalWidth?: number;
  naturalHeight?: number;
  fontSizePx?: number;
  fontWeight?: 'normal' | 'semibold' | 'bold';
  italic?: boolean;
  textAlign?: 'left' | 'center' | 'right';
  textColor?: string;
  cardBg?: 'card' | 'transparent' | 'yellow' | 'blue' | 'green' | 'pink';
  rotation?: number;
  flipH?: boolean;
  grayscale?: boolean;
  opacity?: number;
  zIndex: number;
}

export interface RefBoardData {
  id: string;
  name: string;
  items: RefBoardItem[];
  themeMode?: 'light' | 'dark';
  bgPattern?: 'dots' | 'solid' | 'checker' | 'custom';
  customBgColor?: string;
  // Legacy field kept for seamless migration
  bgStyle?: 'light' | 'dark' | 'pitch' | 'checker';
  createdAt: number;
}

interface RefBoardsStorePayload {
  boards: RefBoardData[];
  activeBoardId: string;
}

const STORAGE_KEY = 'suiji-refboards-v1';

const TEXT_COLORS = [
  { label: '默认', value: '' },
  { label: '红', value: '#dc2626' },
  { label: '橙', value: '#ea580c' },
  { label: '绿', value: '#16a34a' },
  { label: '蓝', value: '#2563eb' },
  { label: '紫', value: '#7c3aed' },
];

const CARD_BG_OPTIONS: Array<{ id: NonNullable<RefBoardItem['cardBg']>; label: string; dot: string }> = [
  { id: 'card', label: '卡片', dot: '#ffffff' },
  { id: 'transparent', label: '无框', dot: 'transparent' },
  { id: 'yellow', label: '暖黄', dot: '#fef3c7' },
  { id: 'blue', label: '雾蓝', dot: '#dbeafe' },
  { id: 'green', label: '雾绿', dot: '#dcfce7' },
  { id: 'pink', label: '浅粉', dot: '#fce7f3' },
];

const createDefaultStore = (initialDark: boolean): RefBoardsStorePayload => {
  const id = `board-${Date.now()}`;
  return {
    activeBoardId: id,
    boards: [
      {
        id,
        name: '默认参考板',
        items: [],
        themeMode: initialDark ? 'dark' : 'light',
        bgPattern: 'dots',
        createdAt: Date.now(),
      },
    ],
  };
};

function readImageDimensions(src: string): Promise<{ w: number; h: number; nw: number; nh: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const nw = img.naturalWidth || 400;
      const nh = img.naturalHeight || 300;
      let w = nw;
      let h = nh;
      const maxInitial = 640;
      if (w > maxInitial || h > maxInitial) {
        const r = Math.min(maxInitial / w, maxInitial / h);
        w = Math.round(w * r);
        h = Math.round(h * r);
      }
      resolve({ w: Math.max(80, w), h: Math.max(60, h), nw, nh });
    };
    img.onerror = () => resolve({ w: 360, h: 240, nw: 360, nh: 240 });
    img.src = src;
  });
}

function extractImageUrlFromDrop(dt: DataTransfer): string | null {
  const html = dt.getData('text/html');
  if (html) {
    const m = html.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (m && m[1]) return m[1].replace(/&amp;/g, '&');
  }
  const uri = dt.getData('text/uri-list') || dt.getData('text/plain');
  if (uri) {
    const first = uri
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find((s) => s && !s.startsWith('#'));
    if (first && (/^https?:\/\//i.test(first) || first.startsWith('data:image/'))) {
      return first;
    }
  }
  return null;
}

/** High-res lossless crop modal for Reference Board images */
const ImageCropModal: React.FC<{
  src: string;
  onConfirm: (croppedDataUrl: string, nw: number, nh: number) => void;
  onClose: () => void;
}> = ({ src, onConfirm, onClose }) => {
  const imgRef = useRef<HTMLImageElement>(null);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number }>({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
  const [nat, setNat] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const startHandleDrag = (e: React.PointerEvent, mode: 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'w' | 'e') => {
    e.stopPropagation();
    e.preventDefault();
    const imgEl = imgRef.current;
    if (!imgEl) return;
    const rect = imgEl.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...box };

    const onMove = (ev: PointerEvent) => {
      if (ev.buttons === 0) {
        onUp();
        return;
      }
      const dx = (ev.clientX - startX) / Math.max(1, rect.width);
      const dy = (ev.clientY - startY) / Math.max(1, rect.height);
      if (mode === 'move') {
        setBox({
          x: Math.max(0, Math.min(1 - orig.w, orig.x + dx)),
          y: Math.max(0, Math.min(1 - orig.h, orig.y + dy)),
          w: orig.w,
          h: orig.h,
        });
        return;
      }
      let l = orig.x;
      let t = orig.y;
      let r = orig.x + orig.w;
      let b = orig.y + orig.h;
      if (mode.includes('w')) l = Math.max(0, Math.min(r - 0.05, orig.x + dx));
      if (mode.includes('e')) r = Math.min(1, Math.max(l + 0.05, orig.x + orig.w + dx));
      if (mode.includes('n')) t = Math.max(0, Math.min(b - 0.05, orig.y + dy));
      if (mode.includes('s')) b = Math.min(1, Math.max(t + 0.05, orig.y + orig.h + dy));
      setBox({ x: l, y: t, w: r - l, h: b - t });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const applyCrop = () => {
    const imgEl = imgRef.current;
    if (!imgEl || !imgEl.naturalWidth) return;
    const sx = Math.round(box.x * imgEl.naturalWidth);
    const sy = Math.round(box.y * imgEl.naturalHeight);
    const sw = Math.max(8, Math.round(box.w * imgEl.naturalWidth));
    const sh = Math.max(8, Math.round(box.h * imgEl.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(imgEl, sx, sy, sw, sh, 0, 0, sw, sh);
    onConfirm(canvas.toDataURL('image/png'), sw, sh);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Enter') applyCrop();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const outW = Math.round(box.w * nat.w);
  const outH = Math.round(box.h * nat.h);

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-slate-950/75 backdrop-blur-sm p-6 select-none"
    >
      <div className="mb-3 flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-900/95 px-3 py-2 text-xs text-slate-200 shadow-2xl">
        <span className="font-semibold inline-flex items-center gap-1.5 pr-1">
          <Crop className="size-3.5 text-sky-400" /> 自由裁剪
        </span>
        {nat.w > 0 && (
          <span className="font-mono text-[11px] text-slate-400">
            {outW} × {outH} px
          </span>
        )}
        <div className="w-px h-3.5 bg-white/15 mx-1" />
        <button
          type="button"
          onClick={() => setBox({ x: 0, y: 0, w: 1, h: 1 })}
          className="rounded-lg px-2 py-1 hover:bg-white/10 transition"
        >
          全选
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2.5 py-1 hover:bg-white/10 text-slate-300 transition"
        >
          取消
        </button>
        <button
          type="button"
          onClick={applyCrop}
          className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent)] text-white px-3 py-1 font-semibold hover:opacity-90 transition"
        >
          <Check className="size-3.5" /> 确认裁剪
        </button>
      </div>

      <div className="relative inline-block max-w-[85vw] max-h-[75vh] overflow-hidden rounded-xl shadow-2xl">
        <img
          ref={imgRef}
          src={src}
          alt="裁剪预览"
          draggable={false}
          onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className="block max-w-[85vw] max-h-[75vh] object-contain"
        />
        {/* 4 lightweight outside masks */}
        <div className="pointer-events-none absolute inset-x-0 top-0 bg-black/55" style={{ height: `${box.y * 100}%` }} />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/55"
          style={{ top: `${(box.y + box.h) * 100}%` }}
        />
        <div
          className="pointer-events-none absolute left-0 bg-black/55"
          style={{ top: `${box.y * 100}%`, height: `${box.h * 100}%`, width: `${box.x * 100}%` }}
        />
        <div
          className="pointer-events-none absolute right-0 bg-black/55"
          style={{ top: `${box.y * 100}%`, height: `${box.h * 100}%`, left: `${(box.x + box.w) * 100}%` }}
        />

        {/* Crop frame with rule-of-thirds grid & 8 handles */}
        <div
          onPointerDown={(e) => startHandleDrag(e, 'move')}
          style={{
            left: `${box.x * 100}%`,
            top: `${box.y * 100}%`,
            width: `${box.w * 100}%`,
            height: `${box.h * 100}%`,
          }}
          className="absolute border-2 border-white cursor-move shadow-[0_0_0_1px_rgba(0,0,0,0.4)]"
        >
          <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div key={idx} className="border border-white/25" />
            ))}
          </div>
          {(
            [
              { id: 'nw', cls: '-top-1.5 -left-1.5 cursor-nwse-resize' },
              { id: 'n', cls: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
              { id: 'ne', cls: '-top-1.5 -right-1.5 cursor-nesw-resize' },
              { id: 'e', cls: 'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize' },
              { id: 'se', cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
              { id: 's', cls: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
              { id: 'sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
              { id: 'w', cls: 'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize' },
            ] as const
          ).map((h) => (
            <div
              key={h.id}
              onPointerDown={(e) => startHandleDrag(e, h.id)}
              className={`absolute size-3 rounded-full bg-white border-2 border-[var(--ui-accent)] shadow ${h.cls}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export const RefBoardView: React.FC<{ detached?: boolean }> = ({ detached = false }) => {
  const appTheme = useWorkspaceStore((s) => s.theme);
  const [store, setStore] = useState<RefBoardsStorePayload>(() => createDefaultStore(appTheme === 'dark'));
  const [loaded, setLoaded] = useState(false);
  const [cam, setCam] = useState<{ x: number; y: number; scale: number }>({ x: 80, y: 80, scale: 1 });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [croppingItemId, setCroppingItemId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<
    | null
    | { kind: 'item'; x: number; y: number; itemId: string }
    | { kind: 'canvas'; x: number; y: number }
  >(null);
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);
  const [winOpacity, setWinOpacity] = useState(1);
  const [dragOver, setDragOver] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [editingBoardId, setEditingBoardId] = useState<string | null>(null);
  const [editingBoardName, setEditingBoardName] = useState('');
  // Viewport-relative marquee coordinates (zero offset or fixed-pos drift!)
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [snapGuides, setSnapGuides] = useState<{ v: number[]; h: number[] }>({ v: [], h: [] });
  const [snapEnabled, setSnapEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('suiji-refboard-snap') !== '0';
    } catch {
      return true;
    }
  });
  const [undoStack, setUndoStack] = useState<RefBoardItem[][]>([]);

  const viewportRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const spaceDownRef = useRef(false);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 1900);
  }, []);

  const persistStore = useCallback((next: RefBoardsStorePayload) => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Electron file storage handles large lossless images cleanly
      }
      void window.electronAPI?.saveRefBoards?.(next);
    }, 240);
  }, []);

  const updateStore = useCallback(
    (updater: (prev: RefBoardsStorePayload) => RefBoardsStorePayload) => {
      setStore((prev) => {
        const next = updater(prev);
        persistStore(next);
        return next;
      });
    },
    [persistStore]
  );

  // Initial load + live sync between main window & detached window
  useEffect(() => {
    let active = true;
    const init = async () => {
      if (window.electronAPI?.loadRefBoards) {
        const res = await window.electronAPI.loadRefBoards();
        if (active && res?.ok && res.data && typeof res.data === 'object') {
          const d = res.data as RefBoardsStorePayload;
          if (Array.isArray(d.boards) && d.boards.length > 0) {
            setStore(d);
            setLoaded(true);
            return;
          }
        }
      }
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (active && raw) {
          const parsed = JSON.parse(raw) as RefBoardsStorePayload;
          if (Array.isArray(parsed.boards) && parsed.boards.length > 0) {
            setStore(parsed);
          }
        }
      } catch {
        // fallback default
      }
      if (active) setLoaded(true);
    };
    void init();

    const offSync = window.electronAPI?.onRefBoardsSynced?.((data) => {
      if (data && typeof data === 'object') {
        const d = data as RefBoardsStorePayload;
        if (Array.isArray(d.boards) && d.boards.length > 0) setStore(d);
      }
    });
    return () => {
      active = false;
      if (offSync) offSync();
    };
  }, []);

  const activeBoard = useMemo(
    () => store.boards.find((b) => b.id === store.activeBoardId) ?? store.boards[0],
    [store]
  );

  // Decoupled themeMode (light/dark) and bgPattern (dots/solid/checker/custom)!
  const themeMode: 'light' | 'dark' =
    activeBoard?.themeMode ??
    (activeBoard?.bgStyle === 'dark' || activeBoard?.bgStyle === 'pitch'
      ? 'dark'
      : activeBoard?.bgStyle === 'light'
        ? 'light'
        : appTheme === 'dark'
          ? 'dark'
          : 'light');
  const isLight = themeMode === 'light';
  const bgPattern: NonNullable<RefBoardData['bgPattern']> =
    activeBoard?.bgPattern ?? (activeBoard?.bgStyle === 'checker' ? 'checker' : 'dots');
  const customBgColor = activeBoard?.customBgColor;

  const updateBoardMeta = useCallback(
    (patch: Partial<RefBoardData>) => {
      updateStore((prev) => ({
        ...prev,
        boards: prev.boards.map((b) => (b.id === activeBoard.id ? { ...b, ...patch } : b)),
      }));
    },
    [activeBoard?.id, updateStore]
  );

  const mutateActiveItems = useCallback(
    (fn: (items: RefBoardItem[]) => RefBoardItem[], recordUndo = true) => {
      updateStore((prev) => {
        const target = prev.boards.find((b) => b.id === prev.activeBoardId) ?? prev.boards[0];
        if (!target) return prev;
        if (recordUndo) {
          setUndoStack((u) => [...u.slice(-24), target.items]);
        }
        const nextItems = fn(target.items);
        return {
          ...prev,
          boards: prev.boards.map((b) => (b.id === target.id ? { ...b, items: nextItems } : b)),
        };
      });
    },
    [updateStore]
  );

  const screenToCanvas = useCallback(
    (clientX: number, clientY: number) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return { x: 100, y: 100 };
      return {
        x: (clientX - rect.left - cam.x) / cam.scale,
        y: (clientY - rect.top - cam.y) / cam.scale,
      };
    },
    [cam]
  );

  const addImageToCanvas = useCallback(
    async (src: string, name?: string, dropClientPos?: { x: number; y: number }) => {
      let finalSrc = src;
      if (/^https?:\/\//i.test(src) && window.electronAPI?.fetchImageAsDataUrl) {
        flash('正在拉取原图…');
        const fetched = await window.electronAPI.fetchImageAsDataUrl(src);
        if (fetched?.ok && fetched.dataUrl) {
          finalSrc = fetched.dataUrl;
        }
      }
      let savedBytes = 0;
      if (finalSrc.startsWith('data:image/')) {
        const level = useWorkspaceStore.getState().settings.imageCompressLevel ?? 'lossless';
        const res = await compressImageBySetting(finalSrc, level);
        finalSrc = res.dataUrl;
        savedBytes = res.savedBytes;
      }
      const { w, h, nw, nh } = await readImageDimensions(finalSrc);
      const rect = viewportRef.current?.getBoundingClientRect();
      const centerPos = dropClientPos
        ? screenToCanvas(dropClientPos.x, dropClientPos.y)
        : rect
          ? screenToCanvas(rect.left + rect.width / 2, rect.top + rect.height / 2)
          : { x: 180, y: 140 };

      const id = `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      mutateActiveItems((items) => {
        const maxZ = items.reduce((m, it) => Math.max(m, it.zIndex || 0), 0);
        const offset = (items.length % 5) * 20;
        return [
          ...items,
          {
            id,
            kind: 'image',
            src: finalSrc,
            name: name || '参考图',
            x: Math.round(centerPos.x - w / 2 + (dropClientPos ? 0 : offset)),
            y: Math.round(centerPos.y - h / 2 + (dropClientPos ? 0 : offset)),
            width: w,
            height: h,
            naturalWidth: nw,
            naturalHeight: nh,
            rotation: 0,
            flipH: false,
            grayscale: false,
            opacity: 1,
            zIndex: maxZ + 1,
          },
        ];
      });
      setSelectedIds([id]);
      flash(
        savedBytes > 1024
          ? `已添加图片 (${nw}×${nh}，无损级压缩省 ${formatBytes(savedBytes)})`
          : `已添加原图 (${nw}×${nh})`
      );
    },
    [flash, mutateActiveItems, screenToCanvas]
  );

  useEffect(() => {
    const off = window.electronAPI?.onIncomingImage?.((payload) => {
      if (payload.target === 'refboard' && payload.dataUrl) {
        void addImageToCanvas(payload.dataUrl, payload.name);
      }
    });
    return () => {
      if (off) off();
    };
  }, [addImageToCanvas]);

  const handleFitAll = useCallback(() => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect || !activeBoard || activeBoard.items.length === 0) {
      setCam({ x: 80, y: 80, scale: 1 });
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const it of activeBoard.items) {
      minX = Math.min(minX, it.x);
      minY = Math.min(minY, it.y);
      maxX = Math.max(maxX, it.x + it.width);
      maxY = Math.max(maxY, it.y + it.height);
    }
    const bw = Math.max(100, maxX - minX);
    const bh = Math.max(100, maxY - minY);
    const pad = 64;
    const scale = Math.max(0.15, Math.min(2.2, Math.min((rect.width - pad * 2) / bw, (rect.height - pad * 2) / bh)));
    const x = (rect.width - bw * scale) / 2 - minX * scale;
    const y = (rect.height - bh * scale) / 2 - minY * scale;
    setCam({ x, y, scale });
  }, [activeBoard]);

  const handleAutoArrange = useCallback(() => {
    if (!activeBoard || activeBoard.items.length === 0) return;
    const gap = 20;
    const cols = Math.max(2, Math.min(5, Math.ceil(Math.sqrt(activeBoard.items.length))));
    const targetColW = 320;
    const colHeights = new Array<number>(cols).fill(0);

    mutateActiveItems((items) =>
      items.map((it, idx) => {
        let bestCol = 0;
        for (let c = 1; c < cols; c++) {
          if (colHeights[c] < colHeights[bestCol]) bestCol = c;
        }
        const ratio = it.height / Math.max(1, it.width);
        const nextW = targetColW;
        const nextH = it.kind === 'note' ? Math.max(68, it.height) : Math.max(90, Math.round(nextW * ratio));
        const x = bestCol * (targetColW + gap);
        const y = colHeights[bestCol];
        colHeights[bestCol] += nextH + gap;
        return { ...it, x, y, width: nextW, height: nextH, rotation: 0, zIndex: idx + 1 };
      })
    );
    setTimeout(() => handleFitAll(), 40);
    flash('已一键整理排版');
  }, [activeBoard, mutateActiveItems, handleFitAll, flash]);

  const handleAddNote = useCallback(
    (clientPos?: { x: number; y: number }) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      const pos = clientPos
        ? screenToCanvas(clientPos.x, clientPos.y)
        : rect
          ? screenToCanvas(rect.left + rect.width / 2, rect.top + rect.height / 2)
          : { x: 160, y: 120 };
      const id = `note-${Date.now()}`;
      mutateActiveItems((items) => {
        const maxZ = items.reduce((m, it) => Math.max(m, it.zIndex || 0), 0);
        return [
          ...items,
          {
            id,
            kind: 'note',
            text: '',
            fontSizePx: 15,
            fontWeight: 'semibold',
            textAlign: 'left',
            cardBg: 'card',
            x: Math.round(pos.x - 120),
            y: Math.round(pos.y - 40),
            width: 240,
            height: 80,
            zIndex: maxZ + 1,
          },
        ];
      });
      setSelectedIds([id]);
      setEditingNoteId(null);
    },
    [mutateActiveItems, screenToCanvas]
  );

  const handlePickLocalImages = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.onchange = () => {
      const files = Array.from(input.files || []);
      for (const f of files) {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            void addImageToCanvas(reader.result, f.name);
          }
        };
        reader.readAsDataURL(f);
      }
    };
    input.click();
  }, [addImageToCanvas]);

  const handlePasteFromClipboard = useCallback(async () => {
    try {
      const clipItems = await navigator.clipboard.read();
      for (const ci of clipItems) {
        const imgType = ci.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await ci.getType(imgType);
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') void addImageToCanvas(reader.result, '粘贴参考图');
          };
          reader.readAsDataURL(blob);
          return;
        }
      }
      const txt = (await navigator.clipboard.readText())?.trim();
      if (txt && /^https?:\/\//i.test(txt)) {
        void addImageToCanvas(txt, '网页参考图');
        return;
      }
      flash('剪贴板中暂无图片');
    } catch {
      flash('请按 Ctrl+V 粘贴图片');
    }
  }, [addImageToCanvas, flash]);

  const saveItemImage = useCallback(
    async (item: RefBoardItem) => {
      if (!item.src) return;
      const base64 = item.src.replace(/^data:image\/\w+;base64,/, '');
      const res = await window.electronAPI?.saveBase64File?.({
        defaultName: `${(item.name || '参考图').replace(/[\\/:*?"<>|]/g, '_')}.png`,
        base64,
        ext: 'png',
      });
      if (res?.ok) flash('已保存原图 PNG');
    },
    [flash]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (e.code === 'Space') {
        spaceDownRef.current = true;
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
        e.preventDefault();
        const idsToDelete = [...selectedIds];
        void confirmDialog({
          title: '删除参考内容',
          message: `确定删除选中的 ${idsToDelete.length} 项参考内容吗？（按 Ctrl+Z 可撤回）`,
          confirmText: '确认删除',
          tone: 'danger',
        }).then((ok) => {
          if (!ok) return;
          mutateActiveItems((items) => items.filter((it) => !idsToDelete.includes(it.id)));
          setSelectedIds([]);
        });
      } else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleFitAll();
      } else if (e.key === '1' && !e.ctrlKey && !e.metaKey) {
        setCam((c) => ({ ...c, scale: 1 }));
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setUndoStack((u) => {
          if (u.length === 0) return u;
          const prevItems = u[u.length - 1];
          mutateActiveItems(() => prevItems, false);
          return u.slice(0, -1);
        });
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceDownRef.current = false;
    };
    const onPaste = (e: ClipboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      const items = Array.from(e.clipboardData?.items || []);
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (!blob) continue;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') void addImageToCanvas(reader.result, '粘贴参考图');
          };
          reader.readAsDataURL(blob);
          return;
        }
      }
      const txt = e.clipboardData?.getData('text/plain')?.trim();
      if (txt && /^https?:\/\/.+\.(png|jpe?g|webp|gif|bmp|avif)(\?.*)?$/i.test(txt)) {
        void addImageToCanvas(txt, '网页参考图');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('paste', onPaste);
    };
  }, [selectedIds, mutateActiveItems, handleFitAll, addImageToCanvas]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const dropPos = { x: e.clientX, y: e.clientY };

    const files = Array.from(e.dataTransfer.files || []).filter((f) => f.type.startsWith('image/'));
    if (files.length > 0) {
      files.forEach((f, idx) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            void addImageToCanvas(reader.result, f.name, { x: dropPos.x + idx * 24, y: dropPos.y + idx * 24 });
          }
        };
        reader.readAsDataURL(f);
      });
      return;
    }

    const webUrl = extractImageUrlFromDrop(e.dataTransfer);
    if (webUrl) {
      void addImageToCanvas(webUrl, '网页参考图', dropPos);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    setCam((prev) => {
      const nextScale = Math.max(0.1, Math.min(6, prev.scale * factor));
      const wx = (mx - prev.x) / prev.scale;
      const wy = (my - prev.y) / prev.scale;
      return {
        scale: nextScale,
        x: mx - wx * nextScale,
        y: my - wy * nextScale,
      };
    });
  };

  // PointerEvent-based Pan & Viewport-Relative Marquee Selection (zero drift / stuck box!)
  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    setContextMenu(null);
    setEditingNoteId(null);

    const isRight = e.button === 2;
    const isPan = e.button === 1 || isRight || (e.button === 0 && spaceDownRef.current);
    if (isPan) {
      e.preventDefault();
      const startX = e.clientX;
      const startY = e.clientY;
      const origCam = { ...cam };
      let dragged = false;
      const onMove = (ev: PointerEvent) => {
        if (ev.buttons === 0) {
          onUp(ev);
          return;
        }
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragged = true;
        if (!dragged) return;
        setCam({ ...origCam, x: origCam.x + dx, y: origCam.y + dy });
      };
      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (isRight && !dragged) {
          setContextMenu({ kind: 'canvas', x: ev.clientX, y: ev.clientY });
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    if (e.button === 0) {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      if (!e.shiftKey) setSelectedIds([]);
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      const onMove = (ev: PointerEvent) => {
        if (ev.buttons === 0) {
          onUp(ev);
          return;
        }
        const cx = Math.max(0, Math.min(rect.width, ev.clientX - rect.left));
        const cy = Math.max(0, Math.min(rect.height, ev.clientY - rect.top));
        if (Math.hypot(cx - sx, cy - sy) > 5) {
          setMarquee({ x1: sx, y1: sy, x2: cx, y2: cy });
        }
      };
      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        const cx = Math.max(0, Math.min(rect.width, ev.clientX - rect.left));
        const cy = Math.max(0, Math.min(rect.height, ev.clientY - rect.top));
        if (Math.hypot(cx - sx, cy - sy) > 5 && activeBoard) {
          const minX = (Math.min(sx, cx) - cam.x) / cam.scale;
          const minY = (Math.min(sy, cy) - cam.y) / cam.scale;
          const maxX = (Math.max(sx, cx) - cam.x) / cam.scale;
          const maxY = (Math.max(sy, cy) - cam.y) / cam.scale;
          const hit = activeBoard.items
            .filter((it) => it.x < maxX && it.x + it.width > minX && it.y < maxY && it.y + it.height > minY)
            .map((it) => it.id);
          setSelectedIds(hit);
        }
        setMarquee(null);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    }
  };

  // Drag ANY item via window PointerEvent
  const handleItemPointerDown = (e: React.PointerEvent, item: RefBoardItem) => {
    if (editingNoteId === item.id) return;
    if (e.button === 2) {
      e.stopPropagation();
      e.preventDefault();
      if (!selectedIds.includes(item.id)) setSelectedIds([item.id]);
      setContextMenu({ kind: 'item', x: e.clientX, y: e.clientY, itemId: item.id });
      return;
    }
    if (e.button !== 0 || spaceDownRef.current) return;
    e.stopPropagation();
    setContextMenu(null);
    setEditingNoteId(null);

    const nextSelected = e.shiftKey
      ? selectedIds.includes(item.id)
        ? selectedIds.filter((id) => id !== item.id)
        : [...selectedIds, item.id]
      : selectedIds.includes(item.id)
        ? selectedIds
        : [item.id];
    setSelectedIds(nextSelected);

    const startX = e.clientX;
    const startY = e.clientY;
    const snapshot = new Map<string, { x: number; y: number; width: number; height: number }>();
    const otherItems: RefBoardItem[] = [];
    for (const it of activeBoard?.items || []) {
      if (nextSelected.includes(it.id)) {
        snapshot.set(it.id, { x: it.x, y: it.y, width: it.width, height: it.height });
      } else {
        otherItems.push(it);
      }
    }
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      if (ev.buttons === 0) {
        onUp();
        return;
      }
      const rawDx = (ev.clientX - startX) / cam.scale;
      const rawDy = (ev.clientY - startY) / cam.scale;
      if (!moved && (Math.abs(rawDx) > 2 || Math.abs(rawDy) > 2)) {
        moved = true;
        if (activeBoard) setUndoStack((u) => [...u.slice(-24), activeBoard.items]);
      }
      if (!moved) return;

      let snapDx = 0;
      let snapDy = 0;
      const vGuides: number[] = [];
      const hGuides: number[] = [];

      // Magnetic alignment snapping (toggleable via toolbar button, or hold Alt to bypass)
      if (snapEnabled && !ev.altKey && otherItems.length > 0 && snapshot.size > 0) {
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        snapshot.forEach((orig) => {
          const nx = orig.x + rawDx;
          const ny = orig.y + rawDy;
          if (nx < minX) minX = nx;
          if (nx + orig.width > maxX) maxX = nx + orig.width;
          if (ny < minY) minY = ny;
          if (ny + orig.height > maxY) maxY = ny + orig.height;
        });
        const midX = (minX + maxX) / 2;
        const midY = (minY + maxY) / 2;
        const threshold = Math.max(4, 8 / cam.scale);

        let bestXDist = threshold + 1;
        let bestXShift = 0;
        let bestXGuide: number | null = null;

        let bestYDist = threshold + 1;
        let bestYShift = 0;
        let bestYGuide: number | null = null;

        const SNAP_GAP = 14; // Comfortable breathing gap so adjacent images never look crushed together

        for (const o of otherItems) {
          // Same-edge & center alignment (left-left, center-center, right-right)
          const xPairs: [number, number][] = [
            [minX, o.x],
            [midX, o.x + o.width / 2],
            [maxX, o.x + o.width],
          ];
          for (const [dragPt, targetPt] of xPairs) {
            const dist = Math.abs(targetPt - dragPt);
            if (dist < bestXDist) {
              bestXDist = dist;
              bestXShift = targetPt - dragPt;
              bestXGuide = targetPt;
            }
          }
          // Adjacent side-by-side snap with breathing gap (never flush/overlapping!)
          const gapRightTarget = o.x + o.width + SNAP_GAP;
          const gapRight = Math.abs(gapRightTarget - minX);
          if (gapRight < bestXDist) {
            bestXDist = gapRight;
            bestXShift = gapRightTarget - minX;
            bestXGuide = gapRightTarget;
          }
          const gapLeftTarget = o.x - SNAP_GAP;
          const gapLeft = Math.abs(gapLeftTarget - maxX);
          if (gapLeft < bestXDist) {
            bestXDist = gapLeft;
            bestXShift = gapLeftTarget - maxX;
            bestXGuide = gapLeftTarget;
          }

          // Same-edge & middle alignment (top-top, middle-middle, bottom-bottom)
          const yPairs: [number, number][] = [
            [minY, o.y],
            [midY, o.y + o.height / 2],
            [maxY, o.y + o.height],
          ];
          for (const [dragPt, targetPt] of yPairs) {
            const dist = Math.abs(targetPt - dragPt);
            if (dist < bestYDist) {
              bestYDist = dist;
              bestYShift = targetPt - dragPt;
              bestYGuide = targetPt;
            }
          }
          // Adjacent top/bottom snap with breathing gap (never flush/overlapping!)
          const gapBottomTarget = o.y + o.height + SNAP_GAP;
          const gapBottom = Math.abs(gapBottomTarget - minY);
          if (gapBottom < bestYDist) {
            bestYDist = gapBottom;
            bestYShift = gapBottomTarget - minY;
            bestYGuide = gapBottomTarget;
          }
          const gapTopTarget = o.y - SNAP_GAP;
          const gapTop = Math.abs(gapTopTarget - maxY);
          if (gapTop < bestYDist) {
            bestYDist = gapTop;
            bestYShift = gapTopTarget - maxY;
            bestYGuide = gapTopTarget;
          }
        }

        if (bestXGuide !== null) {
          snapDx = bestXShift;
          vGuides.push(bestXGuide);
        }
        if (bestYGuide !== null) {
          snapDy = bestYShift;
          hGuides.push(bestYGuide);
        }
      }

      setSnapGuides({ v: vGuides, h: hGuides });
      const finalDx = rawDx + snapDx;
      const finalDy = rawDy + snapDy;

      mutateActiveItems(
        (items) =>
          items.map((it) => {
            const orig = snapshot.get(it.id);
            return orig ? { ...it, x: Math.round(orig.x + finalDx), y: Math.round(orig.y + finalDy) } : it;
          }),
        false
      );
    };
    const onUp = () => {
      setSnapGuides({ v: [], h: [] });
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleResizePointerDown = (e: React.PointerEvent, item: RefBoardItem, corner: 'nw' | 'ne' | 'sw' | 'se') => {
    e.stopPropagation();
    e.preventDefault();
    if (activeBoard) setUndoStack((u) => [...u.slice(-24), activeBoard.items]);
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { x: item.x, y: item.y, w: item.width, h: item.height };
    const ratio = orig.h / Math.max(1, orig.w);

    const onMove = (ev: PointerEvent) => {
      if (ev.buttons === 0) {
        onUp();
        return;
      }
      const dx = (ev.clientX - startX) / cam.scale;
      const dy = (ev.clientY - startY) / cam.scale;
      const deltaW = corner.includes('w') ? -dx : dx;
      const deltaH = corner.includes('n') ? -dy : dy;
      const nextW = Math.max(60, Math.round(orig.w + deltaW));
      const nextH =
        item.kind === 'image'
          ? Math.max(40, Math.round(nextW * ratio))
          : Math.max(44, Math.round(orig.h + deltaH));
      const nextX = corner.includes('w') ? Math.round(orig.x + (orig.w - nextW)) : orig.x;
      const nextY = corner.includes('n') ? Math.round(orig.y + (orig.h - nextH)) : orig.y;
      mutateActiveItems(
        (items) => items.map((it) => (it.id === item.id ? { ...it, x: nextX, y: nextY, width: nextW, height: nextH } : it)),
        false
      );
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const singleSelected =
    selectedIds.length === 1 ? activeBoard?.items.find((it) => it.id === selectedIds[0]) ?? null : null;
  const croppingItem = croppingItemId ? activeBoard?.items.find((it) => it.id === croppingItemId) ?? null : null;
  const menuItem =
    contextMenu?.kind === 'item' ? activeBoard?.items.find((it) => it.id === contextMenu.itemId) ?? null : null;

  // Compute crisp Light/Dark canvas background (Photoshop light checker in Light mode, dark checker in Dark mode!)
  const viewportBgStyle: React.CSSProperties = useMemo(() => {
    if (bgPattern === 'checker') {
      const c1 = isLight ? '#e4e7ec' : '#262a34';
      const base = isLight ? '#ffffff' : '#1a1d24';
      return {
        backgroundColor: base,
        backgroundImage: `linear-gradient(45deg, ${c1} 25%, transparent 25%), linear-gradient(-45deg, ${c1} 25%, transparent 25%), linear-gradient(45deg, transparent 75%, ${c1} 75%), linear-gradient(-45deg, transparent 75%, ${c1} 75%)`,
        backgroundSize: '20px 20px',
        backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0',
      };
    }
    if (bgPattern === 'custom' && customBgColor) {
      return { backgroundColor: customBgColor };
    }
    if (bgPattern === 'solid') {
      return { backgroundColor: isLight ? '#f7f8fa' : '#15181e' };
    }
    return {
      backgroundColor: isLight ? '#f6f7f9' : '#17191f',
      backgroundImage: isLight
        ? 'radial-gradient(rgba(15,23,42,0.11) 1px, transparent 1px)'
        : 'radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)',
      backgroundSize: `${Math.max(14, Math.round(26 * cam.scale))}px ${Math.max(14, Math.round(26 * cam.scale))}px`,
      backgroundPosition: `${cam.x}px ${cam.y}px`,
    };
  }, [bgPattern, customBgColor, isLight, cam.scale, cam.x, cam.y]);

  const barSurface = isLight
    ? 'bg-white/90 border-slate-200/90 text-slate-800'
    : 'bg-[#1c1f26]/92 border-white/10 text-slate-100';
  const btnGhost = isLight
    ? 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
    : 'text-slate-300 hover:bg-white/10 hover:text-white';
  const menuPanelClass = isLight
    ? 'border-slate-200/90 bg-white/95 text-slate-700 shadow-[0_12px_36px_rgba(15,23,42,0.14)]'
    : 'border-white/12 bg-[#1e2129]/95 text-slate-200 shadow-[0_14px_40px_rgba(0,0,0,0.52)]';
  const menuItemHover = isLight ? 'hover:bg-slate-100' : 'hover:bg-white/10';
  const menuDivider = isLight ? 'border-slate-200/80' : 'border-white/10';

  const resolveNoteCardClass = (bg?: RefBoardItem['cardBg']) => {
    if (bg === 'transparent') return 'border-transparent bg-transparent shadow-none';
    if (bg === 'yellow') {
      return isLight
        ? 'border-amber-200 bg-amber-50/95 shadow-[0_4px_14px_rgba(15,23,42,0.07)]'
        : 'border-amber-400/30 bg-amber-950/60 shadow-[0_6px_18px_rgba(0,0,0,0.35)]';
    }
    if (bg === 'blue') {
      return isLight
        ? 'border-sky-200 bg-sky-50/95 shadow-[0_4px_14px_rgba(15,23,42,0.07)]'
        : 'border-sky-400/30 bg-sky-950/60 shadow-[0_6px_18px_rgba(0,0,0,0.35)]';
    }
    if (bg === 'green') {
      return isLight
        ? 'border-emerald-200 bg-emerald-50/95 shadow-[0_4px_14px_rgba(15,23,42,0.07)]'
        : 'border-emerald-400/30 bg-emerald-950/60 shadow-[0_6px_18px_rgba(0,0,0,0.35)]';
    }
    if (bg === 'pink') {
      return isLight
        ? 'border-rose-200 bg-rose-50/95 shadow-[0_4px_14px_rgba(15,23,42,0.07)]'
        : 'border-rose-400/30 bg-rose-950/60 shadow-[0_6px_18px_rgba(0,0,0,0.35)]';
    }
    return isLight
      ? 'border-slate-200/90 bg-white/95 shadow-[0_4px_16px_rgba(15,23,42,0.08)]'
      : 'border-white/12 bg-[#232732]/92 shadow-[0_6px_20px_rgba(0,0,0,0.35)]';
  };

  return (
    <div
      className={`relative flex flex-col h-full w-full overflow-hidden select-none ${
        isLight ? 'text-slate-800' : 'text-slate-100'
      }`}
    >
      {/* Unified Apple-style Frosted Studio Top Bar */}
      <div
        className={`relative z-30 flex items-center justify-between gap-2 px-3 h-11 border-b shrink-0 backdrop-blur-xl ${barSurface} ${
          detached ? 'app-drag' : ''
        }`}
      >
        {/* Left: Board Tabs */}
        <div className="app-no-drag flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold pr-2 shrink-0">
            <LayoutGrid className="size-3.5 text-[var(--ui-accent)]" />
            <span>参考板</span>
          </span>
          {store.boards.map((b) => {
            const active = b.id === activeBoard?.id;
            const isRenaming = editingBoardId === b.id;
            return (
              <div
                key={b.id}
                onClick={() => {
                  updateStore((prev) => ({ ...prev, activeBoardId: b.id }));
                  setSelectedIds([]);
                  setEditingNoteId(null);
                }}
                onDoubleClick={() => {
                  setEditingBoardId(b.id);
                  setEditingBoardName(b.name);
                }}
                className={`group inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs cursor-pointer shrink-0 transition ${
                  active
                    ? isLight
                      ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold border border-[var(--ui-accent-border)]'
                      : 'bg-white/12 text-white font-semibold border border-white/15'
                    : btnGhost
                }`}
              >
                {isRenaming ? (
                  <input
                    autoFocus
                    value={editingBoardName}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setEditingBoardName(e.target.value)}
                    onBlur={() => {
                      const trimmed = editingBoardName.trim();
                      if (trimmed) {
                        updateStore((prev) => ({
                          ...prev,
                          boards: prev.boards.map((x) => (x.id === b.id ? { ...x, name: trimmed } : x)),
                        }));
                      }
                      setEditingBoardId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                      if (e.key === 'Escape') setEditingBoardId(null);
                    }}
                    className={`w-20 rounded px-1 text-xs outline-none ${isLight ? 'bg-white border border-slate-300' : 'bg-black/30'}`}
                  />
                ) : (
                  <span className="max-w-[110px] truncate">{b.name}</span>
                )}
                {store.boards.length > 1 && (
                  <button
                    type="button"
                    title="删除参考板"
                    onClick={async (e) => {
                      e.stopPropagation();
                      const ok = await confirmDialog({
                        title: '删除参考板',
                        message: `确定删除参考板「${b.name}」吗？`,
                        confirmText: '确认删除',
                        tone: 'danger',
                      });
                      if (!ok) return;
                      updateStore((prev) => {
                        const rest = prev.boards.filter((x) => x.id !== b.id);
                        return {
                          boards: rest,
                          activeBoardId: prev.activeBoardId === b.id ? rest[0].id : prev.activeBoardId,
                        };
                      });
                    }}
                    className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:text-[var(--ui-danger)]"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            title="新建参考板"
            onClick={() => {
              const id = `board-${Date.now()}`;
              updateStore((prev) => ({
                activeBoardId: id,
                boards: [
                  ...prev.boards,
                  { id, name: `参考板 ${prev.boards.length + 1}`, items: [], themeMode, bgPattern, createdAt: Date.now() },
                ],
              }));
              setSelectedIds([]);
            }}
            className={`p-1 rounded-lg transition shrink-0 ${btnGhost}`}
          >
            <Plus className="size-3.5" />
          </button>
        </div>

        {/* Right: Studio Controls */}
        <div className="app-no-drag flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handlePickLocalImages}
            title="导入本地图片"
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold bg-[var(--ui-accent)] text-white hover:opacity-90 shadow-2xs transition"
          >
            <ImagePlus className="size-3.5" /> 添图
          </button>
          <button
            type="button"
            onClick={() => handleAddNote()}
            title="添加文字块"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${btnGhost}`}
          >
            <Type className="size-3.5" /> 文字
          </button>
          <button
            type="button"
            onClick={handleAutoArrange}
            title="一键整理排版"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${btnGhost}`}
          >
            <LayoutGrid className="size-3.5" /> 整理排版
          </button>
          <button
            type="button"
            onClick={() => {
              setSnapEnabled((prev) => {
                const next = !prev;
                try {
                  localStorage.setItem('suiji-refboard-snap', next ? '1' : '0');
                } catch {
                  // ignore
                }
                flash(next ? '已开启磁吸对齐（拖动时自动对齐，按 Alt 临时关闭）' : '已关闭磁吸对齐（自由摆放）');
                return next;
              });
            }}
            title={snapEnabled ? '磁吸对齐：已开启（点击关闭）' : '磁吸对齐：已关闭（点击开启）'}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${
              snapEnabled
                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                : btnGhost
            }`}
          >
            <Magnet className="size-3.5" /> 磁吸
          </button>
          <button
            type="button"
            onClick={handleFitAll}
            title="适配视图 (F)"
            className={`p-1.5 rounded-lg transition ${btnGhost}`}
          >
            <Maximize2 className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updateBoardMeta({ themeMode: isLight ? 'dark' : 'light' })}
            title={isLight ? '切换到暗色画室' : '切换到亮色画室'}
            className={`p-1.5 rounded-lg transition ${btnGhost}`}
          >
            {isLight ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => updateBoardMeta({ bgPattern: bgPattern === 'checker' ? 'dots' : 'checker' })}
            title="透明棋盘格底（保持当前亮/暗色）"
            className={`p-1.5 rounded-lg transition ${
              bgPattern === 'checker'
                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                : btnGhost
            }`}
          >
            <Grid className="size-3.5" />
          </button>
          <label
            title="自选画布背景色"
            className={`inline-flex items-center justify-center p-1.5 rounded-lg cursor-pointer transition ${btnGhost}`}
          >
            <span
              className="size-3.5 rounded-full border border-current/40"
              style={{ backgroundColor: bgPattern === 'custom' && customBgColor ? customBgColor : isLight ? '#f6f7f9' : '#17191f' }}
            />
            <input
              type="color"
              value={customBgColor || (isLight ? '#f6f7f9' : '#17191f')}
              onChange={(e) => updateBoardMeta({ bgPattern: 'custom', customBgColor: e.target.value })}
              className="sr-only"
            />
          </label>
          {window.electronAPI?.startScreenshot && (
            <button
              type="button"
              onClick={() => void window.electronAPI?.startScreenshot?.({ isDark: !isLight })}
              title="全域截图收集 (F1)"
              className={`p-1.5 rounded-lg transition ${btnGhost}`}
            >
              <Scissors className="size-3.5" />
            </button>
          )}
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={() => {
              setUndoStack((u) => {
                if (u.length === 0) return u;
                const prevItems = u[u.length - 1];
                mutateActiveItems(() => prevItems, false);
                return u.slice(0, -1);
              });
            }}
            title="撤回 (Ctrl+Z)"
            className={`p-1.5 rounded-lg disabled:opacity-30 transition ${btnGhost}`}
          >
            <Undo2 className="size-3.5" />
          </button>

          <div className={`w-px h-4 mx-0.5 ${isLight ? 'bg-slate-200' : 'bg-white/12'}`} />

          {!detached && window.electronAPI?.openRefBoardWindow && (
            <button
              type="button"
              onClick={() => void window.electronAPI?.openRefBoardWindow?.()}
              title="脱离独立窗口"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                isLight
                  ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] hover:bg-[var(--ui-accent-hover)]'
                  : 'border-white/15 bg-white/10 text-white hover:bg-white/15'
              }`}
            >
              <ExternalLink className="size-3.5" /> 脱离独立窗
            </button>
          )}

          {detached && (
            <>
              <div
                className={`hidden sm:flex items-center gap-1.5 px-1.5 text-[11px] ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
                title="窗口整体透明度"
              >
                <span>透明</span>
                <input
                  type="range"
                  min={0.35}
                  max={1}
                  step={0.05}
                  value={winOpacity}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setWinOpacity(v);
                    void window.electronAPI?.setRefBoardWindowProps?.({ opacity: v });
                  }}
                  className="w-14 accent-[var(--ui-accent)]"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !alwaysOnTop;
                  setAlwaysOnTop(next);
                  void window.electronAPI?.setRefBoardWindowProps?.({ alwaysOnTop: next });
                  flash(next ? '参考板已置顶悬浮' : '已取消置顶');
                }}
                title={alwaysOnTop ? '取消置顶' : '窗口置顶'}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition ${
                  alwaysOnTop ? 'bg-[var(--ui-accent)] text-white shadow-2xs' : btnGhost
                }`}
              >
                {alwaysOnTop ? <Pin className="size-3.5" /> : <PinOff className="size-3.5" />}
                <span>{alwaysOnTop ? '已置顶' : '置顶'}</span>
              </button>
              <button
                type="button"
                onClick={() => void window.electronAPI?.setRefBoardWindowProps?.({ minimize: true })}
                className={`p-1.5 rounded-lg transition ${btnGhost}`}
              >
                <Minus className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void window.electronAPI?.setRefBoardWindowProps?.({ maximizeToggle: true })}
                className={`p-1.5 rounded-lg transition ${btnGhost}`}
              >
                <Square className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => void window.electronAPI?.closeRefBoardWindow?.()}
                className="p-1.5 rounded-lg hover:bg-[var(--ui-danger)] hover:text-white transition"
              >
                <X className="size-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Infinite Canvas Viewport */}
      <div
        ref={viewportRef}
        onWheel={handleWheel}
        onPointerDown={handleCanvasPointerDown}
        onContextMenu={(e) => e.preventDefault()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        style={viewportBgStyle}
        className="relative flex-1 overflow-hidden cursor-default"
      >
        {/* Clean one-line empty state + action button */}
        {loaded && activeBoard && activeBoard.items.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 text-center px-6">
            <div className="text-sm font-semibold">拖入网页或本地图片，或按 Ctrl+V 粘贴</div>
            <button
              type="button"
              onClick={handlePickLocalImages}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl bg-[var(--ui-accent)] text-white px-4 py-2 text-xs font-semibold shadow-sm hover:opacity-90 transition"
            >
              <ImagePlus className="size-4" /> 导入参考图
            </button>
          </div>
        )}

        {/* Direct Screen-Space Items (zero CSS scale bitmap blur!) */}
        {(snapGuides.v.length > 0 || snapGuides.h.length > 0) && (
          <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
            {snapGuides.v.map((gx, i) => (
              <div
                key={`v-${i}`}
                style={{ left: Math.round(cam.x + gx * cam.scale) }}
                className="absolute top-0 bottom-0 w-px bg-[var(--ui-accent)] opacity-85"
              />
            ))}
            {snapGuides.h.map((gy, i) => (
              <div
                key={`h-${i}`}
                style={{ top: Math.round(cam.y + gy * cam.scale) }}
                className="absolute left-0 right-0 h-px bg-[var(--ui-accent)] opacity-85"
              />
            ))}
          </div>
        )}
        {(activeBoard?.items || [])
          .slice()
          .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0))
          .map((item) => {
            const isSelected = selectedIds.includes(item.id);
            const isEditing = editingNoteId === item.id;
            const left = cam.x + item.x * cam.scale;
            const top = cam.y + item.y * cam.scale;
            const width = item.width * cam.scale;
            const height = item.height * cam.scale;

            const noteBaseFont = item.fontSizePx ?? 15;
            const scaledFontPx = Math.max(10, Math.min(84, Math.round(noteBaseFont * cam.scale)));
            const weightClass =
              item.fontWeight === 'bold'
                ? 'font-bold'
                : item.fontWeight === 'normal'
                  ? 'font-normal'
                  : 'font-semibold';
            const alignClass =
              item.textAlign === 'center'
                ? 'text-center'
                : item.textAlign === 'right'
                  ? 'text-right'
                  : 'text-left';

            return (
              <div
                key={item.id}
                onPointerDown={(e) => handleItemPointerDown(e, item)}
                onDoubleClick={(e) => {
                  if (item.kind === 'note') {
                    e.stopPropagation();
                    setSelectedIds([item.id]);
                    setEditingNoteId(item.id);
                  }
                }}
                style={{
                  left,
                  top,
                  width,
                  height,
                  zIndex: item.zIndex,
                  opacity: item.opacity ?? 1,
                }}
                className={`absolute group ${item.kind === 'note' ? 'cursor-grab active:cursor-grabbing' : 'cursor-move'} ${
                  isSelected
                    ? 'ring-2 ring-[var(--ui-accent)] rounded-lg'
                    : isLight
                      ? 'hover:ring-1 hover:ring-slate-400/70 rounded-lg'
                      : 'hover:ring-1 hover:ring-white/30 rounded-lg'
                }`}
              >
                {item.kind === 'image' && item.src ? (
                  <div
                    className={`h-full w-full overflow-hidden rounded-lg ${
                      isLight
                        ? 'shadow-[0_6px_22px_rgba(15,23,42,0.12)]'
                        : 'shadow-[0_8px_28px_rgba(0,0,0,0.42)]'
                    }`}
                  >
                    <img
                      src={item.src}
                      alt={item.name || '参考图'}
                      draggable={false}
                      style={{
                        transform: `rotate(${item.rotation ?? 0}deg) scaleX(${item.flipH ? -1 : 1})`,
                        filter: item.grayscale ? 'grayscale(100%)' : undefined,
                        imageRendering: cam.scale >= 3 ? 'pixelated' : 'auto',
                      }}
                      className="h-full w-full object-contain pointer-events-none block"
                    />
                  </div>
                ) : (
                  <div
                    className={`h-full w-full rounded-xl border backdrop-blur-md p-3 transition-colors ${resolveNoteCardClass(item.cardBg)}`}
                  >
                    {isEditing ? (
                      <textarea
                        autoFocus
                        value={item.text || ''}
                        placeholder="输入文字或分组标题…"
                        onPointerDown={(e) => e.stopPropagation()}
                        onFocus={(e) => {
                          const el = e.currentTarget;
                          const len = el.value.length;
                          el.setSelectionRange(len, len);
                        }}
                        onBlur={() => setEditingNoteId(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setEditingNoteId(null);
                        }}
                        onChange={(e) => {
                          const val = e.target.value;
                          mutateActiveItems(
                            (items) => items.map((x) => (x.id === item.id ? { ...x, text: val } : x)),
                            false
                          );
                        }}
                        style={{
                          fontSize: `${scaledFontPx}px`,
                          lineHeight: 1.45,
                          color: item.textColor || undefined,
                        }}
                        className={`h-full w-full resize-none bg-transparent outline-none ${weightClass} ${alignClass} ${
                          item.italic ? 'italic' : ''
                        } ${
                          isLight
                            ? 'text-slate-900 placeholder:text-slate-400'
                            : 'text-slate-100 placeholder:text-slate-500'
                        }`}
                      />
                    ) : (
                      <div
                        style={{
                          fontSize: `${scaledFontPx}px`,
                          lineHeight: 1.45,
                          color: item.text?.trim() && item.textColor ? item.textColor : undefined,
                        }}
                        className={`h-full w-full overflow-hidden whitespace-pre-wrap break-words ${weightClass} ${alignClass} ${
                          item.italic ? 'italic' : ''
                        } ${
                          item.text?.trim()
                            ? isLight
                              ? 'text-slate-800'
                              : 'text-slate-100'
                            : isLight
                              ? 'text-slate-400/80'
                              : 'text-slate-500'
                        }`}
                      >
                        {item.text?.trim() || '双击输入文字或分组标题…'}
                      </div>
                    )}
                  </div>
                )}

                {isSelected &&
                  !isEditing &&
                  (['nw', 'ne', 'sw', 'se'] as const).map((corner) => {
                    const pos: Record<string, string> = {
                      nw: '-top-1.5 -left-1.5 cursor-nwse-resize',
                      ne: '-top-1.5 -right-1.5 cursor-nesw-resize',
                      sw: '-bottom-1.5 -left-1.5 cursor-nesw-resize',
                      se: '-bottom-1.5 -right-1.5 cursor-nwse-resize',
                    };
                    return (
                      <div
                        key={corner}
                        onPointerDown={(e) => handleResizePointerDown(e, item, corner)}
                        className={`absolute size-3 rounded-full bg-white border-2 border-[var(--ui-accent)] shadow ${pos[corner]}`}
                      />
                    );
                  })}
              </div>
            );
          })}

        {/* Viewport-Relative Marquee Selection Box (exact alignment, zero offset!) */}
        {marquee && (
          <div
            style={{
              left: Math.min(marquee.x1, marquee.x2),
              top: Math.min(marquee.y1, marquee.y2),
              width: Math.abs(marquee.x2 - marquee.x1),
              height: Math.abs(marquee.y2 - marquee.y1),
              backgroundColor: 'color-mix(in srgb, var(--ui-accent) 14%, transparent)',
            }}
            className="absolute z-40 pointer-events-none border-[1.5px] border-[var(--ui-accent)] rounded"
          />
        )}

        {/* Drag-over highlight */}
        {dragOver && (
          <div
            style={{ backgroundColor: 'color-mix(in srgb, var(--ui-accent) 12%, transparent)' }}
            className="pointer-events-none absolute inset-4 z-40 rounded-2xl border-2 border-dashed border-[var(--ui-accent)] backdrop-blur-xs flex items-center justify-center"
          >
            <span className="rounded-full bg-slate-950/85 px-5 py-2 text-sm font-semibold text-white shadow-xl">
              松手导入高清原图
            </span>
          </div>
        )}

        {/* Bottom Floating Quick Pill for Selected Image */}
        {singleSelected && singleSelected.kind === 'image' && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className={`absolute bottom-4 left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-1 rounded-2xl border backdrop-blur-xl px-2.5 py-1.5 text-xs ${menuPanelClass}`}
          >
            <button
              type="button"
              title="自由裁剪"
              onClick={() => setCroppingItemId(singleSelected.id)}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium transition ${menuItemHover}`}
            >
              <Crop className="size-3.5" /> 裁剪
            </button>
            <button
              type="button"
              title="还原 1:1 原始像素"
              onClick={() => {
                if (singleSelected.naturalWidth && singleSelected.naturalHeight) {
                  mutateActiveItems((items) =>
                    items.map((x) =>
                      x.id === singleSelected.id
                        ? { ...x, width: singleSelected.naturalWidth!, height: singleSelected.naturalHeight! }
                        : x
                    )
                  );
                  flash('已还原 1:1 原始像素');
                }
              }}
              className={`p-1.5 rounded-lg transition ${menuItemHover}`}
            >
              <Scan className="size-3.5" />
            </button>
            <button
              type="button"
              title="水平翻转"
              onClick={() =>
                mutateActiveItems((items) =>
                  items.map((x) => (x.id === singleSelected.id ? { ...x, flipH: !x.flipH } : x))
                )
              }
              className={`p-1.5 rounded-lg transition ${menuItemHover} ${singleSelected.flipH ? 'text-[var(--ui-accent)]' : ''}`}
            >
              <FlipHorizontal2 className="size-3.5" />
            </button>
            <button
              type="button"
              title="顺时针旋转 90°"
              onClick={() =>
                mutateActiveItems((items) =>
                  items.map((x) =>
                    x.id === singleSelected.id ? { ...x, rotation: ((x.rotation ?? 0) + 90) % 360 } : x
                  )
                )
              }
              className={`p-1.5 rounded-lg transition ${menuItemHover}`}
            >
              <RotateCw className="size-3.5" />
            </button>
            <button
              type="button"
              title="灰度明度检查"
              onClick={() =>
                mutateActiveItems((items) =>
                  items.map((x) => (x.id === singleSelected.id ? { ...x, grayscale: !x.grayscale } : x))
                )
              }
              className={`p-1.5 rounded-lg transition ${menuItemHover} ${singleSelected.grayscale ? 'text-[var(--ui-accent)]' : ''}`}
            >
              <Contrast className="size-3.5" />
            </button>
            <button
              type="button"
              title="置于顶层"
              onClick={() =>
                mutateActiveItems((items) => {
                  const maxZ = items.reduce((m, it) => Math.max(m, it.zIndex || 0), 0);
                  return items.map((x) => (x.id === singleSelected.id ? { ...x, zIndex: maxZ + 1 } : x));
                })
              }
              className={`p-1.5 rounded-lg transition ${menuItemHover}`}
            >
              <ArrowUpToLine className="size-3.5" />
            </button>
            <button
              type="button"
              title="置于底层"
              onClick={() =>
                mutateActiveItems((items) => {
                  const minZ = items.reduce((m, it) => Math.min(m, it.zIndex || 0), 0);
                  return items.map((x) => (x.id === singleSelected.id ? { ...x, zIndex: minZ - 1 } : x));
                })
              }
              className={`p-1.5 rounded-lg transition ${menuItemHover}`}
            >
              <ArrowDownToLine className="size-3.5" />
            </button>
            <div className={`w-px h-4 mx-0.5 ${isLight ? 'bg-slate-200' : 'bg-white/12'}`} />
            {window.electronAPI?.pinImageWindow && singleSelected.src && (
              <button
                type="button"
                title="贴图置顶到桌面"
                onClick={() => {
                  void window.electronAPI?.pinImageWindow?.({
                    dataUrl: singleSelected.src!,
                    width: Math.round(singleSelected.width),
                    height: Math.round(singleSelected.height),
                  });
                  flash('已贴图置顶到桌面');
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-[var(--ui-accent-text)] bg-[var(--ui-accent-soft)] hover:bg-[var(--ui-accent-hover)] transition"
              >
                <Pin className="size-3.5" /> 贴图
              </button>
            )}
            <button
              type="button"
              title="删除 (Delete)"
              onClick={async () => {
                const targetId = singleSelected.id;
                const ok = await confirmDialog({
                  title: '删除参考图',
                  message: '确定删除这张参考图吗？（按 Ctrl+Z 可撤回）',
                  confirmText: '确认删除',
                  tone: 'danger',
                });
                if (!ok) return;
                mutateActiveItems((items) => items.filter((x) => x.id !== targetId));
                setSelectedIds([]);
              }}
              className="p-1.5 rounded-lg hover:bg-[var(--ui-danger-soft)] text-[var(--ui-danger)] transition"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        )}

        {/* Bottom Floating Rich Text Toolbar for Selected Note */}
        {singleSelected && singleSelected.kind === 'note' && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className={`absolute bottom-4 left-1/2 -translate-x-1/2 z-30 inline-flex flex-wrap items-center gap-1 rounded-2xl border backdrop-blur-xl px-2.5 py-1.5 text-xs ${menuPanelClass}`}
          >
            {/* Font size stepper */}
            <button
              type="button"
              title="减小字号"
              onClick={() =>
                mutateActiveItems((items) =>
                  items.map((x) =>
                    x.id === singleSelected.id ? { ...x, fontSizePx: Math.max(11, (x.fontSizePx ?? 15) - 2) } : x
                  )
                )
              }
              className={`px-1.5 py-1 rounded-lg font-bold ${menuItemHover}`}
            >
              A-
            </button>
            <span className="font-mono text-[11px] tabular-nums w-8 text-center">{singleSelected.fontSizePx ?? 15}</span>
            <button
              type="button"
              title="增大字号"
              onClick={() =>
                mutateActiveItems((items) =>
                  items.map((x) =>
                    x.id === singleSelected.id ? { ...x, fontSizePx: Math.min(64, (x.fontSizePx ?? 15) + 2) } : x
                  )
                )
              }
              className={`px-1.5 py-1 rounded-lg font-bold ${menuItemHover}`}
            >
              A+
            </button>

            <div className={`w-px h-4 mx-0.5 ${isLight ? 'bg-slate-200' : 'bg-white/12'}`} />

            <button
              type="button"
              title="加粗"
              onClick={() =>
                mutateActiveItems((items) =>
                  items.map((x) =>
                    x.id === singleSelected.id
                      ? { ...x, fontWeight: x.fontWeight === 'bold' ? 'normal' : 'bold' }
                      : x
                  )
                )
              }
              className={`p-1.5 rounded-lg ${menuItemHover} ${singleSelected.fontWeight === 'bold' ? 'text-[var(--ui-accent)] bg-[var(--ui-accent-soft)]' : ''}`}
            >
              <Bold className="size-3.5" />
            </button>
            <button
              type="button"
              title="斜体"
              onClick={() =>
                mutateActiveItems((items) =>
                  items.map((x) => (x.id === singleSelected.id ? { ...x, italic: !x.italic } : x))
                )
              }
              className={`p-1.5 rounded-lg ${menuItemHover} ${singleSelected.italic ? 'text-[var(--ui-accent)] bg-[var(--ui-accent-soft)]' : ''}`}
            >
              <Italic className="size-3.5" />
            </button>

            {(
              [
                { id: 'left' as const, icon: AlignLeft, label: '左对齐' },
                { id: 'center' as const, icon: AlignCenter, label: '居中' },
                { id: 'right' as const, icon: AlignRight, label: '右对齐' },
              ] as const
            ).map((al) => {
              const Icon = al.icon;
              return (
                <button
                  key={al.id}
                  type="button"
                  title={al.label}
                  onClick={() =>
                    mutateActiveItems((items) =>
                      items.map((x) => (x.id === singleSelected.id ? { ...x, textAlign: al.id } : x))
                    )
                  }
                  className={`p-1.5 rounded-lg ${menuItemHover} ${(singleSelected.textAlign ?? 'left') === al.id ? 'text-[var(--ui-accent)]' : ''}`}
                >
                  <Icon className="size-3.5" />
                </button>
              );
            })}

            <div className={`w-px h-4 mx-0.5 ${isLight ? 'bg-slate-200' : 'bg-white/12'}`} />

            {/* Text color dots */}
            <div className="flex items-center gap-1 px-0.5">
              {TEXT_COLORS.map((tc) => (
                <button
                  key={tc.label}
                  type="button"
                  title={`文字颜色：${tc.label}`}
                  onClick={() =>
                    mutateActiveItems((items) =>
                      items.map((x) => (x.id === singleSelected.id ? { ...x, textColor: tc.value || undefined } : x))
                    )
                  }
                  style={{ backgroundColor: tc.value || (isLight ? '#1f2329' : '#f1f5f9') }}
                  className={`size-3.5 rounded-full border border-black/15 transition ${
                    (singleSelected.textColor || '') === tc.value ? 'ring-2 ring-[var(--ui-accent)] scale-110' : 'hover:scale-110'
                  }`}
                />
              ))}
            </div>

            <div className={`w-px h-4 mx-0.5 ${isLight ? 'bg-slate-200' : 'bg-white/12'}`} />

            {/* Card background pills */}
            <div className="flex items-center gap-1 px-0.5">
              {CARD_BG_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={`底色：${opt.label}`}
                  onClick={() =>
                    mutateActiveItems((items) =>
                      items.map((x) => (x.id === singleSelected.id ? { ...x, cardBg: opt.id } : x))
                    )
                  }
                  style={
                    opt.id === 'transparent'
                      ? {
                          backgroundImage:
                            'linear-gradient(45deg, #cbd5e1 25%, transparent 25%, transparent 75%, #cbd5e1 75%)',
                          backgroundSize: '6px 6px',
                        }
                      : { backgroundColor: opt.dot }
                  }
                  className={`size-4 rounded border border-slate-300 dark:border-slate-600 transition ${
                    (singleSelected.cardBg ?? 'card') === opt.id ? 'ring-2 ring-[var(--ui-accent)] scale-110' : 'hover:scale-110'
                  }`}
                />
              ))}
            </div>

            <div className={`w-px h-4 mx-0.5 ${isLight ? 'bg-slate-200' : 'bg-white/12'}`} />

            <button
              type="button"
              title="删除"
              onClick={async () => {
                const targetId = singleSelected.id;
                const ok = await confirmDialog({
                  title: '删除文字笔记块',
                  message: '确定删除这个文字笔记块吗？（按 Ctrl+Z 可撤回）',
                  confirmText: '确认删除',
                  tone: 'danger',
                });
                if (!ok) return;
                mutateActiveItems((items) => items.filter((x) => x.id !== targetId));
                setSelectedIds([]);
              }}
              className="p-1.5 rounded-lg hover:bg-[var(--ui-danger-soft)] text-[var(--ui-danger)] transition"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        )}

        {/* Bottom Zoom Pill (placed bottom-left in main window to never collide with bottom-right AI Assistant) */}
        <div
          className={`pointer-events-none absolute bottom-3 ${
            detached ? 'right-3' : 'left-3'
          } z-20 rounded-lg border px-2.5 py-1 text-[11px] font-mono backdrop-blur-md ${
            isLight
              ? 'bg-white/88 border-slate-200 text-slate-600'
              : 'bg-black/55 border-white/10 text-slate-300'
          }`}
        >
          {Math.round(cam.scale * 100)}% · {activeBoard?.items.length ?? 0} 项
        </div>

        {/* Rich Context Menu — Item & Blank Canvas */}
        {contextMenu && (
          <div
            style={{
              left: Math.min(window.innerWidth - 208, contextMenu.x),
              top: Math.min(window.innerHeight - 360, contextMenu.y),
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className={`fixed z-50 w-48 rounded-2xl border backdrop-blur-xl p-1.5 text-xs space-y-0.5 animate-pop ${menuPanelClass}`}
          >
            {contextMenu.kind === 'canvas' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    void handlePasteFromClipboard();
                  }}
                  className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                >
                  <ClipboardPaste className="size-3.5" /> 粘贴剪贴板图片
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    handlePickLocalImages();
                  }}
                  className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                >
                  <ImagePlus className="size-3.5" /> 导入本地图片
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const pos = { x: contextMenu.x, y: contextMenu.y };
                    setContextMenu(null);
                    handleAddNote(pos);
                  }}
                  className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                >
                  <Type className="size-3.5" /> 在此处添加文字
                </button>
                {window.electronAPI?.startScreenshot && (
                  <button
                    type="button"
                    onClick={() => {
                      setContextMenu(null);
                      void window.electronAPI?.startScreenshot?.({ isDark: !isLight });
                    }}
                    className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                  >
                    <Scissors className="size-3.5" /> 全域截图收集
                  </button>
                )}
                <div className={`my-1 border-t ${menuDivider}`} />
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    handleAutoArrange();
                  }}
                  className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                >
                  <LayoutGrid className="size-3.5" /> 一键整理排版
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    handleFitAll();
                  }}
                  className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                >
                  <Maximize2 className="size-3.5" /> 适配全部视图 (F)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    setCam((c) => ({ ...c, scale: 1 }));
                  }}
                  className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                >
                  <Scan className="size-3.5" /> 重置缩放 100%
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    updateBoardMeta({ themeMode: isLight ? 'dark' : 'light' });
                  }}
                  className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                >
                  {isLight ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
                  {isLight ? '切换到暗色画室' : '切换到亮色画室'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    updateBoardMeta({ bgPattern: bgPattern === 'checker' ? 'dots' : 'checker' });
                  }}
                  className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                >
                  <Grid className="size-3.5" /> {bgPattern === 'checker' ? '切换回点阵底' : '切换透明棋盘格'}
                </button>
                {(activeBoard?.items.length ?? 0) > 0 && (
                  <>
                    <div className={`my-1 border-t ${menuDivider}`} />
                    <button
                      type="button"
                      onClick={async () => {
                        setContextMenu(null);
                        const ok = await confirmDialog({
                          title: '清空当前参考板',
                          message: '确定清空当前参考板上的所有内容吗？（按 Ctrl+Z 可撤回）',
                          confirmText: '确认清空',
                          tone: 'danger',
                        });
                        if (!ok) return;
                        mutateActiveItems(() => []);
                        setSelectedIds([]);
                      }}
                      className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--ui-danger-soft)] text-[var(--ui-danger)]"
                    >
                      <Trash2 className="size-3.5" /> 清空当前参考板
                    </button>
                  </>
                )}
              </>
            ) : menuItem ? (
              <>
                {menuItem.kind === 'image' && menuItem.src ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setContextMenu(null);
                        setCroppingItemId(menuItem.id);
                      }}
                      className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[var(--ui-accent-text)] font-semibold ${menuItemHover}`}
                    >
                      <Crop className="size-3.5" /> 自由裁剪图片
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await window.electronAPI?.writeClipboardPng?.(menuItem.src!);
                        setContextMenu(null);
                        flash('已复制到剪贴板');
                      }}
                      className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                    >
                      <Copy className="size-3.5" /> 复制图片
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void window.electronAPI?.pinImageWindow?.({
                          dataUrl: menuItem.src!,
                          width: Math.round(menuItem.width),
                          height: Math.round(menuItem.height),
                        });
                        setContextMenu(null);
                        flash('已贴图置顶到桌面');
                      }}
                      className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                    >
                      <Pin className="size-3.5" /> 贴图置顶到桌面
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void window.electronAPI?.sendImageToMain?.({
                          target: 'active-doc',
                          dataUrl: menuItem.src!,
                          name: menuItem.name,
                        });
                        setContextMenu(null);
                        flash('已插入当前随记笔记');
                      }}
                      className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                    >
                      <FilePlus2 className="size-3.5" /> 插入当前随记文档
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setContextMenu(null);
                        void saveItemImage(menuItem);
                      }}
                      className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                    >
                      <Download className="size-3.5" /> 另存为原图 PNG
                    </button>
                    <div className={`my-1 border-t ${menuDivider}`} />
                    {menuItem.naturalWidth && menuItem.naturalHeight && (
                      <button
                        type="button"
                        onClick={() => {
                          mutateActiveItems((items) =>
                            items.map((x) =>
                              x.id === menuItem.id
                                ? { ...x, width: menuItem.naturalWidth!, height: menuItem.naturalHeight! }
                                : x
                            )
                          );
                          setContextMenu(null);
                        }}
                        className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                      >
                        <Scan className="size-3.5" /> 还原 1:1 原始像素
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        mutateActiveItems((items) =>
                          items.map((x) => (x.id === menuItem.id ? { ...x, flipH: !x.flipH } : x))
                        );
                        setContextMenu(null);
                      }}
                      className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                    >
                      <FlipHorizontal2 className="size-3.5" /> 水平翻转
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        mutateActiveItems((items) =>
                          items.map((x) =>
                            x.id === menuItem.id ? { ...x, rotation: ((x.rotation ?? 0) + 90) % 360 } : x
                          )
                        );
                        setContextMenu(null);
                      }}
                      className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                    >
                      <RotateCw className="size-3.5" /> 顺时针旋转 90°
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        mutateActiveItems((items) =>
                          items.map((x) => (x.id === menuItem.id ? { ...x, grayscale: !x.grayscale } : x))
                        );
                        setContextMenu(null);
                      }}
                      className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                    >
                      <Contrast className="size-3.5" /> {menuItem.grayscale ? '恢复彩色' : '灰度明度预览'}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setContextMenu(null);
                        setEditingNoteId(menuItem.id);
                      }}
                      className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                    >
                      <Type className="size-3.5" /> 编辑文字内容
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard?.writeText(menuItem.text || '').catch(() => {});
                        setContextMenu(null);
                        flash('已复制文字');
                      }}
                      className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                    >
                      <Copy className="size-3.5" /> 复制文字
                    </button>
                  </>
                )}
                <div className={`my-1 border-t ${menuDivider}`} />
                <button
                  type="button"
                  onClick={() => {
                    mutateActiveItems((items) => {
                      const maxZ = items.reduce((m, it) => Math.max(m, it.zIndex || 0), 0);
                      return items.map((x) => (x.id === menuItem.id ? { ...x, zIndex: maxZ + 1 } : x));
                    });
                    setContextMenu(null);
                  }}
                  className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                >
                  <ArrowUpToLine className="size-3.5" /> 置于顶层
                </button>
                <button
                  type="button"
                  onClick={() => {
                    mutateActiveItems((items) => {
                      const minZ = items.reduce((m, it) => Math.min(m, it.zIndex || 0), 0);
                      return items.map((x) => (x.id === menuItem.id ? { ...x, zIndex: minZ - 1 } : x));
                    });
                    setContextMenu(null);
                  }}
                  className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${menuItemHover}`}
                >
                  <ArrowDownToLine className="size-3.5" /> 置于底层
                </button>
                <div className={`my-1 border-t ${menuDivider}`} />
                <button
                  type="button"
                  onClick={async () => {
                    const targetId = menuItem.id;
                    const label = menuItem.kind === 'note' ? '文字笔记块' : '参考图';
                    setContextMenu(null);
                    const ok = await confirmDialog({
                      title: `删除${label}`,
                      message: `确定删除这个${label}吗？（按 Ctrl+Z 可撤回）`,
                      confirmText: '确认删除',
                      tone: 'danger',
                    });
                    if (!ok) return;
                    mutateActiveItems((items) => items.filter((x) => x.id !== targetId));
                    setSelectedIds([]);
                  }}
                  className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--ui-danger-soft)] text-[var(--ui-danger)]"
                >
                  <Trash2 className="size-3.5" /> 删除
                </button>
              </>
            ) : null}
          </div>
        )}

        {/* Lossless Free Image Crop Overlay */}
        {croppingItem && croppingItem.src && (
          <ImageCropModal
            src={croppingItem.src}
            onClose={() => setCroppingItemId(null)}
            onConfirm={(croppedUrl, nw, nh) => {
              const ratio = nh / Math.max(1, nw);
              const nextW = Math.min(croppingItem.width, nw);
              const nextH = Math.max(40, Math.round(nextW * ratio));
              mutateActiveItems((items) =>
                items.map((x) =>
                  x.id === croppingItem.id
                    ? { ...x, src: croppedUrl, width: nextW, height: nextH, naturalWidth: nw, naturalHeight: nh }
                    : x
                )
              );
              setCroppingItemId(null);
              flash(`已裁剪 (${nw}×${nh} px，按 Ctrl+Z 可还原)`);
            }}
          />
        )}

        {toast && (
          <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-50 rounded-full bg-slate-950/90 border border-white/10 px-4 py-1.5 text-xs font-medium text-white shadow-xl">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
};
