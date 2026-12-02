import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Pin,
  Trash2,
  FilePlus2,
  Kanban,
  Search,
  LayoutGrid,
  Shuffle,
  Play,
  SkipBack,
  SkipForward,
  Repeat,
  Palette,
  Sparkles,
  SlidersHorizontal,
  Keyboard,
  X,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Share2,
  Copy,
  Download,
  Check,
} from 'lucide-react';
import { StickyNote, StickyNoteCustomTheme, StickyNoteStyle } from '../types';
import { DEFAULT_AI_PROVIDERS, useWorkspaceStore } from '../store/useWorkspaceStore';
import { createNode } from '../utils/tree';
import { computePopupPosition } from '../utils/colors';
import { callAIChat } from '../utils/aiClient';
import { CloverAIIcon } from './CloverAIIcon';
import { TodoListPanel } from './TodoListPanel';
import { MobileTodoChecklistView } from './MobileTodoChecklistView';
import { useIsMobile } from '../utils/platform';
import {
  copyShareCardPng,
  renderStickyNoteShareCard,
  saveShareCardPng,
} from '../utils/stickyShareImage';
import {
  loadSavedQuickGlassCfg,
  normalizeQuickGlassCfg,
  QUICK_GLASS_STORAGE_KEY,
  type QuickGlassConfig,
} from './QuickNotePopup';

interface PaperPalette {
  id: StickyNote['color'];
  label: string;
  bg: string;
  darkBg: string;
  ink: string;
  accent: string;
  line: string;
}

const PAPER_PALETTES: PaperPalette[] = [
  {
    id: 'yellow',
    label: '奶油米白',
    bg: '#faf6ea',
    darkBg: '#2b2820',
    ink: '#3f3b32',
    accent: '#4a7c73',
    line: 'rgba(74, 124, 115, 0.32)',
  },
  {
    id: 'green',
    label: '青瓷鼠尾草',
    bg: '#dceae4',
    darkBg: '#202d28',
    ink: '#2d3f39',
    accent: '#487667',
    line: 'rgba(72, 118, 103, 0.32)',
  },
  {
    id: 'blue',
    label: '雾霭浅蓝',
    bg: '#e1ebf2',
    darkBg: '#1f2933',
    ink: '#2c3d4f',
    accent: '#54738f',
    line: 'rgba(84, 115, 143, 0.3)',
  },
  {
    id: 'pink',
    label: '干枯玫瑰',
    bg: '#f5e9ea',
    darkBg: '#302224',
    ink: '#4a3235',
    accent: '#9c676d',
    line: 'rgba(156, 103, 109, 0.3)',
  },
  {
    id: 'purple',
    label: '香芋燕麦',
    bg: '#ede9f4',
    darkBg: '#272333',
    ink: '#3a3449',
    accent: '#756691',
    line: 'rgba(117, 102, 145, 0.3)',
  },
];

const NOTE_STYLE_META: { id: StickyNoteStyle; label: string; badge: string; group: 'modern' | 'classic' }[] = [
  { id: 'apple-notes', label: '苹果备忘录', badge: '苹果备忘', group: 'modern' },
  { id: 'apple-glass', label: '苹果磨砂玻璃', badge: '磨砂玻璃', group: 'modern' },
  { id: 'minimal-card', label: '瑞士极简卡片', badge: '极简卡片', group: 'modern' },
  { id: 'polaroid', label: '拍立得灵感卡', badge: '拍立得', group: 'modern' },
  { id: 'checklist', label: '方框清单便签', badge: '方框清单', group: 'classic' },
  { id: 'memo', label: '极简备忘便签', badge: '极简备忘', group: 'classic' },
  { id: 'todo', label: '圆点待办便签', badge: '圆点待办', group: 'classic' },
  { id: 'lined', label: '复古横线信纸', badge: '横线信纸', group: 'classic' },
  { id: 'titlebox', label: '标题方框手账', badge: '标题方框', group: 'classic' },
  { id: 'weekly', label: '一周计划便签', badge: '一周计划', group: 'classic' },
  { id: 'wavy', label: '波浪线便签', badge: '波浪便签', group: 'classic' },
  { id: 'player', label: '复古播放器卡片', badge: '黑胶卡片', group: 'classic' },
];

const WEEK_DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomRotation(): number {
  return Number(((Math.random() - 0.5) * 4.4).toFixed(2));
}

export const StickyNotesView: React.FC = () => {
  const isMobile = useIsMobile();
  if (isMobile) {
    return <MobileTodoChecklistView />;
  }
  return <DesktopStickyNotesView />;
};

const DesktopStickyNotesView: React.FC = () => {
  const {
    stickyNotes,
    todoItems,
    setTodoItems,
    theme,
    settings,
    sidePreviewDocId,
    aiAssistantOpen,
    updateSettings,
    addStickyNote,
    updateStickyNote,
    deleteStickyNote,
    createDocument,
    setMainView,
  } = useWorkspaceStore();

  const isDark = theme === 'dark';
  const uiScale = 1; // Native webFrame.setZoomFactor handles viewport scaling directly
  const rightInset = sidePreviewDocId || aiAssistantOpen ? 440 : 0;

  const canvasRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const noteRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const searchInputRef = useRef<HTMLInputElement>(null);
  const wallSettingsBtnRef = useRef<HTMLButtonElement>(null);
  const styleStudioBtnRef = useRef<HTMLButtonElement>(null);
  const shortcutsBtnRef = useRef<HTMLButtonElement>(null);
  const [filter, setFilter] = useState('');
  const [wallSettingsOpen, setWallSettingsOpen] = useState(false);
  const [wallPopoverPos, setWallPopoverPos] = useState<{ top: number; left: number }>({ top: 100, left: 100 });
  const [styleStudioOpen, setStyleStudioOpen] = useState(false);
  const [styleStudioPos, setStyleStudioPos] = useState<{ top: number; left: number }>({ top: 100, left: 100 });
  const [classicStylesExpanded, setClassicStylesExpanded] = useState(false);
  const [aiStylePrompt, setAiStylePrompt] = useState('');
  const [aiStyleBusy, setAiStyleBusy] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [shortcutsPos, setShortcutsPos] = useState<{ top: number; left: number }>({ top: 100, left: 100 });

  // Infinite canvas camera (ref-driven for zero-jank 60/120fps pan & zoom)
  const camRef = useRef<{ x: number; y: number; zoom: number }>({ x: 0, y: 0, zoom: 1 });
  const [zoomPercent, setZoomPercent] = useState(100);
  const [isPanning, setIsPanning] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const spaceDownRef = useRef(false);

  const noteDragRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    curX: number;
    curY: number;
    moved: boolean;
  } | null>(null);

  const noteResizeRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    origW: number;
    origH: number;
    curW: number;
    curH: number;
    moved: boolean;
  } | null>(null);

  const panDragRef = useRef<{
    startX: number;
    startY: number;
    origCamX: number;
    origCamY: number;
  } | null>(null);

  const [shareCardModal, setShareCardModal] = useState<{
    dataUrl: string;
    filename: string;
    status?: string;
  } | null>(null);

  const [canvasMenu, setCanvasMenu] = useState<{
    x: number;
    y: number;
    canvasX: number;
    canvasY: number;
    noteId?: string;
  } | null>(null);

  const filteredNotes = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return stickyNotes.filter(
      (n) => !q || n.content.toLowerCase().includes(q) || (n.title ?? '').toLowerCase().includes(q)
    );
  }, [stickyNotes, filter]);

  // Compute fallback coordinates for legacy notes that don't have x/y yet
  const getNoteLayout = (note: StickyNote, idx: number) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    return {
      x: note.x ?? 44 + col * 278 + ((idx * 17) % 18),
      y: note.y ?? 34 + row * 296 + ((idx * 13) % 16),
      width: note.width ?? (note.style === 'player' ? 256 : 244),
      rotation: note.rotation ?? ((idx % 5) - 2) * 0.9,
      style: note.style ?? NOTE_STYLE_META[idx % NOTE_STYLE_META.length].id,
      zIndex: note.zIndex ?? idx + 1,
    };
  };

  const applyCameraToDom = () => {
    const { x, y, zoom } = camRef.current;
    const rx = Math.round(x);
    const ry = Math.round(y);
    if (worldRef.current) {
      // Use native Chromium CSS zoom instead of transform:scale() so font glyphs re-rasterize
      // sharply with Windows ClearType at EVERY zoom level (including zoomed-out < 100%!)
      worldRef.current.style.transform = 'none';
      worldRef.current.style.zoom = String(zoom);
      worldRef.current.style.left = `${Math.round(rx / zoom)}px`;
      worldRef.current.style.top = `${Math.round(ry / zoom)}px`;
    }
    const bgEl = canvasRef.current;
    if (bgEl) {
      const kind = settings.stickyWallBg ?? 'dots';
      bgEl.style.backgroundPosition = `${rx}px ${ry}px`;
      if (kind === 'dots') {
        const s = Math.max(8, 22 * zoom);
        bgEl.style.backgroundSize = `${s}px ${s}px`;
      } else if (kind === 'cream-grid') {
        const s = Math.max(10, 24 * zoom);
        bgEl.style.backgroundSize = `160px 160px, ${s}px ${s}px, ${s}px ${s}px`;
      } else if (kind === 'vintage') {
        const s = Math.max(10, 20 * zoom);
        bgEl.style.backgroundSize = `160px 160px, ${s}px ${s}px, ${s}px ${s}px`;
      } else if (kind === 'cork') {
        const s = Math.max(8, 14 * zoom);
        bgEl.style.backgroundSize = `160px 160px, ${s}px ${s}px`;
      } else if (kind === 'lines') {
        const s = Math.max(12, 30 * zoom);
        bgEl.style.backgroundSize = `100% ${s}px`;
      }
    }
  };

  const setCamera = (next: { x: number; y: number; zoom: number }, smooth = false) => {
    const clampedZoom = Math.max(0.25, Math.min(2.2, next.zoom));
    camRef.current = { x: next.x, y: next.y, zoom: clampedZoom };
    if (worldRef.current) {
      worldRef.current.style.transition = smooth ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
    }
    applyCameraToDom();
    setZoomPercent(Math.round(clampedZoom * 100));
    if (smooth) {
      window.setTimeout(() => {
        if (worldRef.current) worldRef.current.style.transition = 'none';
      }, 240);
    }
  };

  const pinchActiveRef = useRef(false);

  // Native non-passive two-finger pinch-zoom & seamless pan for mobile/tablet infinite canvas
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    let pinch: {
      startDist: number;
      startZoom: number;
      startMidX: number;
      startMidY: number;
      origX: number;
      origY: number;
    } | null = null;

    let touchPan: { startX: number; startY: number; origX: number; origY: number } | null = null;

    const startPinch = (t1: Touch, t2: Touch) => {
      const rect = el.getBoundingClientRect();
      pinchActiveRef.current = true;
      panDragRef.current = null;
      touchPan = null;
      setIsPanning(false);
      pinch = {
        startDist: Math.max(10, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY)),
        startZoom: camRef.current.zoom,
        startMidX: (t1.clientX + t2.clientX) / 2 - rect.left,
        startMidY: (t1.clientY + t2.clientY) / 2 - rect.top,
        origX: camRef.current.x,
        origY: camRef.current.y,
      };
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        if (e.cancelable) e.preventDefault();
        startPinch(e.touches[0], e.touches[1]);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        if (e.cancelable) e.preventDefault();
        if (!pinch) {
          startPinch(e.touches[0], e.touches[1]);
          return;
        }
        const rect = el.getBoundingClientRect();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = Math.max(10, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
        const curMidX = (t1.clientX + t2.clientX) / 2 - rect.left;
        const curMidY = (t1.clientY + t2.clientY) / 2 - rect.top;
        const nextZoom = Math.max(0.25, Math.min(2.2, pinch.startZoom * (dist / pinch.startDist)));
        const ratio = nextZoom / pinch.startZoom;
        setCamera(
          {
            x: curMidX - (pinch.startMidX - pinch.origX) * ratio,
            y: curMidY - (pinch.startMidY - pinch.origY) * ratio,
            zoom: nextZoom,
          },
          false
        );
        return;
      }
      if (e.touches.length === 1 && touchPan) {
        if (e.cancelable) e.preventDefault();
        const t = e.touches[0];
        setCamera(
          {
            x: touchPan.origX + (t.clientX - touchPan.startX),
            y: touchPan.origY + (t.clientY - touchPan.startY),
            zoom: camRef.current.zoom,
          },
          false
        );
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        startPinch(e.touches[0], e.touches[1]);
        return;
      }
      if (pinch && e.touches.length === 1) {
        const t = e.touches[0];
        pinch = null;
        touchPan = {
          startX: t.clientX,
          startY: t.clientY,
          origX: camRef.current.x,
          origY: camRef.current.y,
        };
        setIsPanning(true);
        return;
      }
      pinch = null;
      touchPan = null;
      pinchActiveRef.current = false;
      setIsPanning(false);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const zoomAtCenter = (factor: number) => {
    const sc = canvasRef.current;
    if (!sc) return;
    const rect = sc.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const prev = camRef.current;
    const nextZoom = Math.max(0.25, Math.min(2.2, prev.zoom * factor));
    const ratio = nextZoom / prev.zoom;
    setCamera(
      {
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
        zoom: nextZoom,
      },
      true
    );
  };

  const fitAllNotes = () => {
    const sc = canvasRef.current;
    if (!sc || filteredNotes.length === 0) {
      setCamera({ x: 0, y: 0, zoom: 1 }, true);
      return;
    }
    const rect = sc.getBoundingClientRect();
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    filteredNotes.forEach((n, idx) => {
      const l = getNoteLayout(n, idx);
      minX = Math.min(minX, l.x);
      minY = Math.min(minY, l.y);
      maxX = Math.max(maxX, l.x + l.width);
      maxY = Math.max(maxY, l.y + 280);
    });
    const contentW = Math.max(260, maxX - minX);
    const contentH = Math.max(260, maxY - minY);
    const pad = 72;
    const zoom = Math.max(0.3, Math.min(1.15, Math.min((rect.width - pad * 2) / contentW, (rect.height - pad * 2) / contentH)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setCamera(
      {
        x: rect.width / 2 - cx * zoom,
        y: rect.height / 2 - cy * zoom,
        zoom,
      },
      true
    );
  };

  const bringToFront = (id: string) => {
    const maxZ = stickyNotes.reduce((m, n) => Math.max(m, n.zIndex ?? 1), 1);
    const target = stickyNotes.find((n) => n.id === id);
    if (target && (target.zIndex ?? 0) < maxZ) {
      updateStickyNote(id, { zIndex: maxZ + 1 });
    }
  };

  const createStyledNoteAt = (x: number, y: number, forcedStyle?: StickyNoteStyle) => {
    const style = forcedStyle ?? pickRandom(NOTE_STYLE_META).id;
    const palette = pickRandom(PAPER_PALETTES);
    const defaultContent =
      style === 'weekly'
        ? 'MON: \nTUE: \nWED: \nTHU: \nFRI: \nSAT: \nSUN: '
        : '';
    addStickyNote(defaultContent, palette.id, {
      style,
      title: '',
      x: Math.round(x),
      y: Math.round(y),
      width: style === 'player' ? 258 : 246,
      rotation: randomRotation(),
    });
  };

  const handleQuickRandomAdd = () => {
    const sc = canvasRef.current;
    const rect = sc?.getBoundingClientRect();
    const cam = camRef.current;
    const centerScreenX = (rect?.width ?? 900) / 2 + (Math.random() - 0.5) * 140;
    const centerScreenY = (rect?.height ?? 600) / 2 + (Math.random() - 0.5) * 100;
    const worldX = (centerScreenX - cam.x) / cam.zoom - 123;
    const worldY = (centerScreenY - cam.y) / cam.zoom - 110;
    createStyledNoteAt(worldX, worldY);
  };

  const handleAutoArrange = () => {
    const sorted = [...stickyNotes].sort(
      (a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt - a.updatedAt
    );
    const canvasW = canvasRef.current?.clientWidth ?? 1160;
    const PAD_X = 40;
    const PAD_Y = 32;
    const GAP_X = 26;
    const GAP_Y = 28;
    const maxRowRight = Math.max(820, canvasW - PAD_X);

    let curX = PAD_X;
    let curY = PAD_Y;
    let rowMaxH = 0;

    sorted.forEach((n, idx) => {
      const el = noteRefs.current[n.id];
      const w = Math.max(196, Math.round(el?.offsetWidth || n.width || (n.style === 'player' ? 256 : 244)));
      const h = Math.max(180, Math.round(el?.offsetHeight || n.height || 268));

      if (curX > PAD_X && curX + w > maxRowRight) {
        curX = PAD_X;
        curY += rowMaxH + GAP_Y;
        rowMaxH = 0;
      }

      updateStickyNote(n.id, {
        x: curX,
        y: curY,
        rotation: Number(([-1.3, 1.1, -0.9, 1.4, -1.1, 0.9][idx % 6]).toFixed(2)),
        zIndex: idx + 1,
      });

      curX += w + GAP_X;
      if (h > rowMaxH) rowMaxH = h;
    });
    setCamera({ x: 0, y: 0, zoom: 1 }, true);
  };

  const promoteToDoc = (note: StickyNote, toKanban: boolean) => {
    const lines = note.content
      .split('\n')
      .map((l) => l.replace(/^\[[ xX]\]\s*/, '').trim())
      .filter(Boolean);
    const title = (note.title?.trim() || lines[0] || '速记灵感').slice(0, 32);
    const nodes = lines.length > 0 ? lines.map((l) => createNode(l)) : [createNode('')];
    const today = new Date().toISOString().slice(0, 10);
    createDocument(title, null, {
      nodes,
      projectStatus: toKanban ? 'idea' : 'none',
      startDate: toKanban ? today : undefined,
      endDate: toKanban ? today : undefined,
    });
    if (toKanban) setMainView('kanban');
  };

  const toggleCheckLine = (note: StickyNote, lineIdx: number) => {
    const lines = note.content.split('\n');
    const cur = lines[lineIdx] ?? '';
    if (/^\[x\]/i.test(cur)) {
      lines[lineIdx] = cur.replace(/^\[x\]\s*/i, '[ ] ');
    } else if (/^\[\s\]/.test(cur)) {
      lines[lineIdx] = cur.replace(/^\[\s\]\s*/, '[x] ');
    } else {
      lines[lineIdx] = `[x] ${cur}`;
    }
    updateStickyNote(note.id, { content: lines.join('\n') });
  };

  const updateCheckLineText = (note: StickyNote, lineIdx: number, nextText: string) => {
    const lines = note.content ? note.content.split('\n') : [''];
    const cur = lines[lineIdx] ?? '';
    const prefix = /^\[[ xX]\]\s*/.exec(cur)?.[0] ?? '[ ] ';
    lines[lineIdx] = `${prefix}${nextText}`;
    updateStickyNote(note.id, { content: lines.join('\n') });
  };

  const addCheckLineAfter = (note: StickyNote, lineIdx: number) => {
    const lines = note.content ? note.content.split('\n') : ['[ ] '];
    lines.splice(lineIdx + 1, 0, '[ ] ');
    updateStickyNote(note.id, { content: lines.join('\n') });
  };

  const handleCanvasContextMenu = (e: React.MouseEvent, noteId?: string) => {
    e.preventDefault();
    e.stopPropagation();
    const sc = canvasRef.current;
    const rect = sc?.getBoundingClientRect();
    const cam = camRef.current;
    const canvasX = rect ? (e.clientX - rect.left - cam.x) / cam.zoom : 80;
    const canvasY = rect ? (e.clientY - rect.top - cam.y) / cam.zoom : 80;
    const pos = computePopupPosition(e.clientX, e.clientY, 226, noteId ? 360 : 340, uiScale, rightInset);
    setCanvasMenu({ x: pos.left, y: pos.top, canvasX, canvasY, noteId });
  };

  // Global 60/120fps PointerEvent handlers for silky-smooth note dragging & infinite canvas panning
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const nr = noteResizeRef.current;
      if (nr) {
        if (e.buttons === 0) {
          noteResizeRef.current = null;
          return;
        }
        const zoom = camRef.current.zoom;
        const dx = (e.clientX - nr.startClientX) / zoom;
        const dy = (e.clientY - nr.startClientY) / zoom;
        if (!nr.moved && (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5)) {
          nr.moved = true;
        }
        const nw = Math.round(Math.max(196, Math.min(540, nr.origW + dx)));
        const nh = Math.round(Math.max(180, Math.min(680, nr.origH + dy)));
        nr.curW = nw;
        nr.curH = nh;
        const el = noteRefs.current[nr.id];
        if (el) {
          el.style.width = `${nw}px`;
          el.style.minHeight = `${nh}px`;
        }
        return;
      }

      const nd = noteDragRef.current;
      if (nd) {
        if (e.buttons === 0) {
          noteDragRef.current = null;
          setDraggingId(null);
          return;
        }
        const zoom = camRef.current.zoom;
        const dx = (e.clientX - nd.startClientX) / zoom;
        const dy = (e.clientY - nd.startClientY) / zoom;
        if (!nd.moved && (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5)) {
          nd.moved = true;
        }
        const nx = Math.round(nd.origX + dx);
        const ny = Math.round(nd.origY + dy);
        nd.curX = nx;
        nd.curY = ny;
        const el = noteRefs.current[nd.id];
        if (el) {
          el.style.left = `${nx}px`;
          el.style.top = `${ny}px`;
          el.style.transform = 'scale(1.015)';
        }
        return;
      }

      const pd = panDragRef.current;
      if (pd) {
        if (e.buttons === 0) {
          panDragRef.current = null;
          setIsPanning(false);
          return;
        }
        const dx = e.clientX - pd.startX;
        const dy = e.clientY - pd.startY;
        camRef.current.x = pd.origCamX + dx;
        camRef.current.y = pd.origCamY + dy;
        applyCameraToDom();
      }
    };

    const onPointerUp = () => {
      const nr = noteResizeRef.current;
      if (nr) {
        noteResizeRef.current = null;
        if (nr.moved) {
          updateStickyNote(nr.id, { width: nr.curW, height: nr.curH });
        }
      }

      const nd = noteDragRef.current;
      if (nd) {
        noteDragRef.current = null;
        if (nd.moved) {
          updateStickyNote(nd.id, { x: nd.curX, y: nd.curY });
        }
        setDraggingId(null);
      }
      if (panDragRef.current) {
        panDragRef.current = null;
        setIsPanning(false);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [updateStickyNote, settings.stickyWallBg]);

  // Smooth cursor-centered wheel zoom (non-passive so preventDefault works cleanly)
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      if (!e.ctrlKey && target instanceof HTMLTextAreaElement && target.scrollHeight > target.clientHeight + 2) {
        return;
      }
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const prev = camRef.current;

      if (e.shiftKey && !e.ctrlKey) {
        camRef.current = { x: prev.x - e.deltaY, y: prev.y - e.deltaX, zoom: prev.zoom };
        applyCameraToDom();
        return;
      }

      const zoomFactor = Math.exp(-e.deltaY * 0.0014);
      const nextZoom = Math.max(0.25, Math.min(2.2, prev.zoom * zoomFactor));
      const ratio = nextZoom / prev.zoom;
      camRef.current = {
        x: mx - (mx - prev.x) * ratio,
        y: my - (my - prev.y) * ratio,
        zoom: nextZoom,
      };
      if (worldRef.current) worldRef.current.style.transition = 'none';
      applyCameraToDom();
      setZoomPercent(Math.round(nextZoom * 100));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [settings.stickyWallBg]);

  // Sync background grid scale whenever wallBgStyle changes
  useEffect(() => {
    applyCameraToDom();
  }, [settings.stickyWallBg, settings.stickyWallColor, isDark]);

  // Sticky board keyboard shortcuts: Ctrl+N new, Ctrl+F search, Ctrl+L arrange, Space pan, Esc close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        spaceDownRef.current = true;
      }
      if (e.key === 'Escape') {
        setCanvasMenu(null);
        setWallSettingsOpen(false);
        setShortcutsOpen(false);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleQuickRandomAdd();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        handleAutoArrange();
      } else if ((e.ctrlKey || e.metaKey) && e.key === '0') {
        e.preventDefault();
        setCamera({ x: 0, y: 0, zoom: 1 }, true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceDownRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  });

  const wallBgStyle = useMemo((): React.CSSProperties => {
    const kind = settings.stickyWallBg ?? 'dots';
    const custom = settings.stickyWallColor;
    const baseOverride = custom ? { backgroundColor: custom } : {};
    const dot = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(120,113,108,0.18)';
    const grid = isDark ? 'rgba(148,163,184,0.10)' : 'rgba(120,113,108,0.13)';
    const grain = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.06'/%3E%3C/svg%3E")`;
    if (kind === 'plain') return { backgroundColor: isDark ? '#181b22' : '#f8f8f9', ...baseOverride };
    if (kind === 'cream-grid') {
      return {
        backgroundColor: isDark ? '#1d1f1c' : '#fcf9ef',
        backgroundImage: `${grain}, linear-gradient(${grid} 1px, transparent 1px), linear-gradient(90deg, ${grid} 1px, transparent 1px)`,
        backgroundSize: '160px 160px, 24px 24px, 24px 24px',
        ...baseOverride,
      };
    }
    if (kind === 'vintage') {
      return {
        backgroundColor: isDark ? '#201e1a' : '#ebe6dc',
        backgroundImage: `${grain}, linear-gradient(${grid} 1px, transparent 1px), linear-gradient(90deg, ${grid} 1px, transparent 1px)`,
        backgroundSize: '160px 160px, 20px 20px, 20px 20px',
        ...baseOverride,
      };
    }
    if (kind === 'cork') {
      return {
        backgroundColor: isDark ? '#2a231c' : '#e6d5bc',
        backgroundImage: `${grain}, radial-gradient(rgba(120,82,45,0.12) 1px, transparent 1px)`,
        backgroundSize: '160px 160px, 14px 14px',
        ...baseOverride,
      };
    }
    if (kind === 'lines') {
      return {
        backgroundColor: isDark ? '#1a1d24' : '#faf9f5',
        backgroundImage: `repeating-linear-gradient(transparent, transparent 29px, ${grid} 30px)`,
        ...baseOverride,
      };
    }
    return {
      backgroundColor: isDark ? '#181b22' : '#f7f5f0',
      backgroundImage: `radial-gradient(${dot} 1px, transparent 1px)`,
      backgroundSize: '22px 22px',
      ...baseOverride,
    };
  }, [settings.stickyWallBg, settings.stickyWallColor, isDark]);

  const [stickySubTab, setStickySubTab] = useState<'wall' | 'todo'>('wall');
  const [quickGlassCfg, setQuickGlassCfg] = useState<QuickGlassConfig>(loadSavedQuickGlassCfg);
  useEffect(() => {
    let glassBc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        glassBc = new BroadcastChannel('suiji-quicknote-glass-sync');
        glassBc.onmessage = (ev) => {
          if (ev.data?.type === 'glass' && ev.data.cfg) {
            setQuickGlassCfg(normalizeQuickGlassCfg(ev.data.cfg));
          }
        };
      }
    } catch {
      // ignore
    }
    const offIpc = window.electronAPI?.onQuickNoteGlassSynced?.((cfg) => {
      const normalized = normalizeQuickGlassCfg(cfg);
      setQuickGlassCfg(normalized);
      try {
        localStorage.setItem(QUICK_GLASS_STORAGE_KEY, JSON.stringify(normalized));
      } catch {
        // ignore
      }
    });
    return () => {
      if (glassBc) glassBc.close();
      if (offIpc) offIpc();
    };
  }, []);
  const updateQuickGlass = (patch: Partial<QuickGlassConfig>) => {
    setQuickGlassCfg((prev) => {
      const next = normalizeQuickGlassCfg({ ...prev, ...patch });
      try {
        localStorage.setItem(QUICK_GLASS_STORAGE_KEY, JSON.stringify(next));
        if (typeof BroadcastChannel !== 'undefined') {
          const ch = new BroadcastChannel('suiji-quicknote-glass-sync');
          ch.postMessage({ type: 'glass', cfg: next });
          ch.close();
        }
        void window.electronAPI?.quickNoteCommit?.({
          action: 'set-glass',
          cfg: next,
        });
      } catch {
        // ignore
      }
      return next;
    });
  };
  const pendingTodoCount = useMemo(
    () => todoItems.filter((t) => t.repeat !== 'none' || !t.completed).length,
    [todoItems]
  );

  const ctxNote = canvasMenu?.noteId ? stickyNotes.find((n) => n.id === canvasMenu.noteId) ?? null : null;

  return (
    <div className="flex-1 h-full flex flex-col bg-[#f7f5f0] dark:bg-[#141518] overflow-hidden animate-fade-slide">
      {/* Compact Header Bar — Fixed title & switch position so toggling Wall <-> Todo NEVER jumps! */}
      <div className="relative z-30 px-4 sm:px-6 h-14 border-b border-black/5 dark:border-white/10 bg-white/90 dark:bg-slate-900/90 backdrop-blur flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 shrink-0">
          <h1 className="text-base font-bold text-slate-900 dark:text-slate-50 whitespace-nowrap">
            便利贴速记
          </h1>
          <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setStickySubTab('wall')}
              className={`rounded-lg px-3 py-1 font-medium whitespace-nowrap transition ${
                stickySubTab === 'wall'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              便利贴墙
              <span className="ml-1 text-[10px] opacity-60 tabular-nums">{stickyNotes.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setStickySubTab('todo')}
              className={`rounded-lg px-3 py-1 font-medium whitespace-nowrap transition ${
                stickySubTab === 'todo'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              待办清单
              <span className="ml-1 text-[10px] opacity-60 tabular-nums">{pendingTodoCount}</span>
            </button>
          </div>
        </div>

        {stickySubTab === 'wall' && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <div className="relative flex items-center shrink-0">
            <Search className="size-3.5 text-slate-400 absolute left-2.5" />
            <input
              ref={searchInputRef}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="搜索便利贴 (Ctrl+F)..."
              className="w-36 sm:w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 py-1.5 text-xs outline-none focus:border-slate-400"
            />
          </div>

          <button
            type="button"
            onClick={handleAutoArrange}
            title="一键整齐排列所有便利贴 (Ctrl+L)"
            className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300"
          >
            <LayoutGrid className="size-3.5" /> 整理排版
          </button>

          {/* Single Unified Settings Button -> Opens Right-Side Slide-Over Drawer (Styles + AI + Wall Settings) */}
          <button
            ref={wallSettingsBtnRef}
            type="button"
            onClick={() => {
              setWallSettingsOpen((v) => !v);
              setShortcutsOpen(false);
            }}
            title="打开便利贴设置侧边栏（样式库 / AI 定制 / 墙面背景与字号）"
            className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition ${
              wallSettingsOpen
                ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <SlidersHorizontal className="size-3.5" /> 设置
          </button>

          {createPortal(
            <div
              aria-hidden={!wallSettingsOpen}
              className={`fixed inset-0 z-[105] transition-opacity duration-220 ease-out ${
                wallSettingsOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
              }`}
            >
              <div
                className="absolute inset-0 bg-slate-950/12"
                onClick={() => setWallSettingsOpen(false)}
              />
              <aside
                onClick={(e) => e.stopPropagation()}
                style={{
                  right: wallSettingsOpen ? 0 : -344,
                  transition: 'right 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className="fixed top-0 bottom-0 z-[110] w-[328px] max-w-[92vw] border-l border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl flex flex-col text-xs"
              >
                  <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                      便利贴设置与样式台
                    </span>
                    <button
                      type="button"
                      aria-label="关闭设置侧边栏"
                      onClick={() => setWallSettingsOpen(false)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <X className="size-4" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-5">
                    {/* Section 1: Curated Aesthetic Styles & AI Customizer */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">美学便利贴样式</span>
                        <span className="text-[10px] text-slate-400">点击即刻新建</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {NOTE_STYLE_META.filter((s) => s.group === 'modern').map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              const rect = canvasRef.current?.getBoundingClientRect();
                              const cx = rect ? Math.round((rect.width / 2 - camRef.current.x) / camRef.current.zoom - 130) : 120;
                              const cy = rect ? Math.round((rect.height / 2 - camRef.current.y) / camRef.current.zoom - 100) : 90;
                              addStickyNote('', 'yellow', {
                                style: s.id,
                                title: s.id === 'apple-notes' ? '备忘录' : '',
                                x: cx + (stickyNotes.length % 4) * 20,
                                y: cy + (stickyNotes.length % 4) * 20,
                                width: s.id === 'apple-notes' || s.id === 'minimal-card' ? 264 : 252,
                                rotation: 0,
                              });
                              setWallSettingsOpen(false);
                            }}
                            className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/70 hover:border-[var(--ui-accent)] hover:bg-[var(--ui-accent-soft)] px-2.5 py-2 text-left transition"
                          >
                            <span className="font-medium text-slate-700 dark:text-slate-200 truncate">{s.label}</span>
                            <span className="text-[10px] font-mono text-slate-400 shrink-0 ml-1">{s.badge}</span>
                          </button>
                        ))}
                      </div>

                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setClassicStylesExpanded((v) => !v)}
                          className="w-full flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 py-1"
                        >
                          <span>手账经典样式 ({NOTE_STYLE_META.filter((s) => s.group === 'classic').length})</span>
                          <span>{classicStylesExpanded ? '收起 ▲' : '展开 ▼'}</span>
                        </button>
                        {classicStylesExpanded && (
                          <div className="grid grid-cols-2 gap-1.5 mt-1.5">
                            {NOTE_STYLE_META.filter((s) => s.group === 'classic').map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => {
                                  const rect = canvasRef.current?.getBoundingClientRect();
                                  const cx = rect ? Math.round((rect.width / 2 - camRef.current.x) / camRef.current.zoom - 122) : 120;
                                  const cy = rect ? Math.round((rect.height / 2 - camRef.current.y) / camRef.current.zoom - 100) : 90;
                                  addStickyNote('', pickRandom(PAPER_PALETTES).id, {
                                    style: s.id,
                                    x: cx + (stickyNotes.length % 4) * 20,
                                    y: cy + (stickyNotes.length % 4) * 20,
                                    rotation: 0,
                                  });
                                  setWallSettingsOpen(false);
                                }}
                                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:border-[var(--ui-accent)] px-2 py-1.5 text-[11px] text-slate-600 dark:text-slate-300 text-left truncate transition"
                              >
                                {s.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl border border-slate-200/80 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-3 space-y-2">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                          <CloverAIIcon className="size-3.5 text-[var(--ui-accent)]" />
                          <span>随记星芒 AI 定制便利贴</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            value={aiStylePrompt}
                            onChange={(e) => setAiStylePrompt(e.target.value)}
                            placeholder="如：京都抹茶 / 暗夜极光 / 苹果暖金"
                            className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] outline-none focus:border-[var(--ui-accent)]"
                          />
                          <button
                            type="button"
                            disabled={!aiStylePrompt.trim() || aiStyleBusy}
                            onClick={async () => {
                              const prompt = aiStylePrompt.trim();
                              if (!prompt || aiStyleBusy) return;
                              setAiStyleBusy(true);
                              let themeOut: StickyNoteCustomTheme = {
                                bg: isDark ? '#25262e' : '#fcfbf7',
                                ink: isDark ? '#f1f5f9' : '#1e293b',
                                accent: '#d99b1e',
                                headerBg: isDark ? '#332d1f' : '#fdf3d7',
                                border: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(217,155,30,0.28)',
                                radius: 16,
                                label: prompt.slice(0, 12),
                              };
                              if (/抹茶|绿|森林|清新/.test(prompt)) {
                                themeOut = { bg: '#f1f7f3', ink: '#1f3529', accent: '#3f7d58', headerBg: '#e1efe6', border: 'rgba(63,125,88,0.24)', radius: 14, label: prompt.slice(0, 12) };
                              } else if (/暗夜|赛博|黑|紫/.test(prompt)) {
                                themeOut = { bg: '#1b1b26', ink: '#e8e8f4', accent: '#8b5cf6', headerBg: '#272638', border: 'rgba(139,92,246,0.35)', radius: 16, label: prompt.slice(0, 12) };
                              } else if (/樱花|粉|浪漫|玫瑰/.test(prompt)) {
                                themeOut = { bg: '#fdf5f7', ink: '#4a2530', accent: '#d46a84', headerBg: '#fae6ec', border: 'rgba(212,106,132,0.28)', radius: 16, label: prompt.slice(0, 12) };
                              } else if (/海|蓝|冷淡|极简/.test(prompt)) {
                                themeOut = { bg: '#f3f7fb', ink: '#1d3247', accent: '#3b73a5', headerBg: '#e5eff8', border: 'rgba(59,115,165,0.25)', radius: 14, label: prompt.slice(0, 12) };
                              }
                              try {
                                const providers = settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
                                const activeProv = providers.find((p) => p.id === settings.activeProviderId) ?? providers[0];
                                if (activeProv?.apiKey?.trim()) {
                                  const raw = await callAIChat(
                                    activeProv,
                                    [
                                      {
                                        role: 'system',
                                        content:
                                          '你是资深视觉设计师。请根据用户描述的风格，返回一个严格的 JSON 对象（不要 markdown 代码块），包含高可读性低饱和美学的便利贴配色：{"bg":"#hex","ink":"#hex","accent":"#hex","headerBg":"#hex","border":"rgba(...)","radius":14,"label":"风格短名"}。确保文字 ink 与 bg 对比度清晰。',
                                      },
                                      { role: 'user', content: prompt },
                                    ],
                                    { temperature: 0.7 }
                                  );
                                  const parsed = JSON.parse(raw.replace(/^```json?\s*/i, '').replace(/```\s*$/, '').trim());
                                  if (parsed?.bg && parsed?.ink && parsed?.accent) {
                                    themeOut = {
                                      bg: String(parsed.bg),
                                      ink: String(parsed.ink),
                                      accent: String(parsed.accent),
                                      headerBg: parsed.headerBg ? String(parsed.headerBg) : undefined,
                                      border: parsed.border ? String(parsed.border) : undefined,
                                      radius: typeof parsed.radius === 'number' ? Math.max(4, Math.min(24, parsed.radius)) : 14,
                                      label: parsed.label ? String(parsed.label).slice(0, 14) : prompt.slice(0, 12),
                                    };
                                  }
                                }
                              } catch {
                                // fallback to curated offline palette
                              } finally {
                                const rect = canvasRef.current?.getBoundingClientRect();
                                const cx = rect ? Math.round((rect.width / 2 - camRef.current.x) / camRef.current.zoom - 132) : 120;
                                const cy = rect ? Math.round((rect.height / 2 - camRef.current.y) / camRef.current.zoom - 100) : 90;
                                addStickyNote('', 'yellow', {
                                  style: 'apple-notes',
                                  title: themeOut.label || 'AI 定制便签',
                                  customBg: themeOut.bg,
                                  customTheme: themeOut,
                                  x: cx + (stickyNotes.length % 4) * 20,
                                  y: cy + (stickyNotes.length % 4) * 20,
                                  width: 264,
                                  rotation: 0,
                                });
                                setAiStyleBusy(false);
                                setAiStylePrompt('');
                                setWallSettingsOpen(false);
                              }
                            }}
                            className="shrink-0 rounded-lg bg-[var(--ui-accent)] text-white px-2.5 py-1.5 text-[11px] font-medium hover:brightness-95 disabled:opacity-40 transition whitespace-nowrap"
                          >
                            {aiStyleBusy ? '生成中...' : '生成'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Section 2: Wall Background & Display Settings */}
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3.5">
                      <div className="font-semibold text-slate-700 dark:text-slate-200">墙面背景与显示</div>
                      <div>
                        <div className="text-[11px] text-slate-400 mb-1.5">背景纹理</div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(
                            [
                              { id: 'dots', label: '手账点阵' },
                              { id: 'plain', label: '纯净留白' },
                              { id: 'cream-grid', label: '奶油方格' },
                              { id: 'vintage', label: '复古纹理' },
                              { id: 'cork', label: '暖木板' },
                              { id: 'lines', label: '横线纸' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => updateSettings({ stickyWallBg: opt.id })}
                              className={`rounded-lg border px-2 py-1.5 text-[11px] transition ${
                                (settings.stickyWallBg ?? 'dots') === opt.id
                                  ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] font-medium text-[var(--ui-accent-text)]'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                          <span>自定义墙面色</span>
                          {settings.stickyWallColor && (
                            <button
                              type="button"
                              onClick={() => updateSettings({ stickyWallColor: undefined })}
                              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              重置
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {['', '#ffffff', '#f7f5f0', '#ebe6dc', '#eef3f0', '#eef2f7', '#f6eff1', '#e6d5bc'].map((c) => (
                            <button
                              key={c || 'default'}
                              type="button"
                              aria-label={`墙面色 ${c || '默认'}`}
                              onClick={() => updateSettings({ stickyWallColor: c || undefined })}
                              style={{ backgroundColor: c || '#f7f5f0' }}
                              className={`size-5 rounded-full border transition ${
                                (settings.stickyWallColor || '') === c
                                  ? 'ring-2 ring-[var(--ui-accent)] ring-offset-1 border-white'
                                  : 'border-slate-300 dark:border-slate-600 hover:scale-110'
                              }`}
                            />
                          ))}
                          <label className="inline-flex items-center h-5 px-2 rounded-full border border-dashed border-slate-300 dark:border-slate-600 text-[10px] text-slate-500 cursor-pointer">
                            调色
                            <input
                              type="color"
                              value={settings.stickyWallColor || '#f7f5f0'}
                              onChange={(e) => updateSettings({ stickyWallColor: e.target.value })}
                              className="sr-only"
                            />
                          </label>
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] mb-1 text-slate-500">
                          <span>便签与浮动窗字号</span>
                          <span className="tabular-nums font-mono">{settings.stickyFontSize ?? 16}px</span>
                        </div>
                        <input
                          type="range"
                          min={12}
                          max={24}
                          step={1}
                          value={settings.stickyFontSize ?? 16}
                          onChange={(e) => {
                            const nextSz = Number(e.target.value);
                            updateSettings({ stickyFontSize: nextSz });
                            try {
                              localStorage.setItem('suiji-sticky-font-size', String(nextSz));
                              if (typeof BroadcastChannel !== 'undefined') {
                                const ch = new BroadcastChannel('suiji-sticky-font-sync');
                                ch.postMessage({ type: 'font-size', size: nextSz });
                                ch.close();
                              }
                            } catch {
                              // ignore
                            }
                          }}
                          className="w-full accent-[var(--ui-accent)]"
                        />
                      </div>

                      {/* Desktop-only Floating Quick-Note Window Native Glass Material Tuning */}
                      {Boolean(window.electronAPI?.toggleQuickNote) && (
                        <div className="pt-2.5 mt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                            桌面浮动速记窗 · 系统毛玻璃质感
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                            {(
                              [
                                {
                                  id: 'clear',
                                  label: /Mac/i.test(navigator.platform || navigator.userAgent)
                                    ? '通透毛玻璃'
                                    : '冰透玻璃',
                                  opacity: 0.12,
                                },
                                {
                                  id: 'frosted',
                                  label: /Mac/i.test(navigator.platform || navigator.userAgent)
                                    ? '系统磨砂'
                                    : '柔雾磨砂',
                                  opacity: 0.38,
                                },
                                { id: 'solid', label: '实色便签', opacity: quickGlassCfg.opacity },
                              ] as const
                            ).map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() =>
                                  updateQuickGlass({
                                    mode: preset.id,
                                    opacity: preset.id === 'solid' ? quickGlassCfg.opacity : preset.opacity,
                                  })
                                }
                                className={`rounded-lg py-1.5 px-1 whitespace-nowrap font-medium border transition ${
                                  quickGlassCfg.mode === preset.id
                                    ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                                    : isDark
                                    ? 'border-white/15 text-[#d2d6de] hover:bg-white/10'
                                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>

                          {quickGlassCfg.mode !== 'solid' ? (
                            <div>
                              <div className="flex justify-between text-[11px] mb-1 text-slate-500">
                                <span>柔雾浓度</span>
                                <span className="tabular-nums font-mono">{Math.round(quickGlassCfg.opacity * 100)}%</span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={85}
                                step={1}
                                value={Math.round(quickGlassCfg.opacity * 100)}
                                onChange={(e) => updateQuickGlass({ opacity: Number(e.target.value) / 100 })}
                                className="w-full accent-[var(--ui-accent)] cursor-pointer"
                              />
                            </div>
                          ) : (
                            <div>
                              <div className="flex justify-between text-[11px] mb-1 text-slate-500">
                                <span>窗口不透明度</span>
                                <span className="tabular-nums font-mono">
                                  {Math.round(quickGlassCfg.windowOpacity * 100)}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min={45}
                                max={100}
                                step={1}
                                value={Math.round(quickGlassCfg.windowOpacity * 100)}
                                onChange={(e) =>
                                  updateQuickGlass({ windowOpacity: Number(e.target.value) / 100 })
                                }
                                className="w-full accent-[var(--ui-accent)] cursor-pointer"
                              />
                            </div>
                          )}
                        </div>
                      )}

                      <label className="flex items-center justify-between cursor-pointer pt-1">
                        <span className="text-slate-700 dark:text-slate-200">手账轻微倾斜效果</span>
                        <input
                          type="checkbox"
                          checked={settings.stickyTilt === true}
                          onChange={(e) => updateSettings({ stickyTilt: e.target.checked })}
                          className="accent-[var(--ui-accent)]"
                        />
                      </label>
                    </div>
                  </div>
                </aside>
            </div>,
            document.body
          )}

          <div className="relative">
            <button
              ref={shortcutsBtnRef}
              type="button"
              aria-label="便利贴快捷键"
              onClick={() => {
                if (!shortcutsOpen && shortcutsBtnRef.current) {
                  const r = shortcutsBtnRef.current.getBoundingClientRect();
                  setShortcutsPos({
                    top: r.bottom + 8,
                    left: Math.max(12, Math.min(window.innerWidth - 240, r.right - 224)),
                  });
                }
                setShortcutsOpen((v) => !v);
                setWallSettingsOpen(false);
              }}
              title="快捷键速查"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500"
            >
              <Keyboard className="size-3.5" />
            </button>
            {shortcutsOpen &&
              createPortal(
                <>
                  <div className="fixed inset-0 z-[990]" onClick={() => setShortcutsOpen(false)} />
                  <div
                    style={{ top: shortcutsPos.top, left: shortcutsPos.left }}
                    className="fixed z-[1000] w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 shadow-2xl text-xs space-y-1.5 animate-pop"
                  >
                    <div className="font-semibold text-slate-800 dark:text-slate-100 mb-1">便利贴快捷键</div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-300"><span>新建便利贴</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-[10px]">Ctrl+N</kbd></div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-300"><span>搜索便利贴</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-[10px]">Ctrl+F</kbd></div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-300"><span>一键整齐排版</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-[10px]">Ctrl+L</kbd></div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-300"><span>撤销上一步</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-[10px]">Ctrl+Z</kbd></div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-300"><span>右键画布</span><span className="text-slate-400 text-[10px]">定点贴便签</span></div>
                  </div>
                </>,
                document.body
              )}
          </div>

          {window.electronAPI?.toggleQuickNote && (
            <button
              type="button"
              onClick={() => void window.electronAPI?.toggleQuickNote?.()}
              title="呼出全局浮动速记小窗（默认快捷键 Ctrl+·）"
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300"
            >
              <Pin className="size-3.5" /> 浮动速记窗
            </button>
          )}

          <button
            type="button"
            onClick={handleQuickRandomAdd}
            title="新建便利贴 (Ctrl+N)"
            className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg bg-[var(--ui-accent)] text-white px-3 py-1.5 text-xs font-medium hover:opacity-90 shadow-xs"
          >
            <Plus className="size-3.5" /> 贴一张便利贴
          </button>
        </div>
        )}
      </div>

      {stickySubTab === 'todo' ? (
        <div className="flex-1 flex flex-col min-h-0 bg-[var(--app-bg)]">
          <TodoListPanel items={todoItems} onChange={setTodoItems} />
        </div>
      ) : (
      <>
      {/* Infinite GPU-Accelerated 2D Dotted Stationery Canvas */}
      <div
        ref={canvasRef}
        onContextMenu={(e) => handleCanvasContextMenu(e)}
        onPointerDown={(e) => {
          if (pinchActiveRef.current) return;
          const isBgTarget = e.target === e.currentTarget || e.target === worldRef.current;
          if (e.button === 1 || (e.button === 0 && (isBgTarget || spaceDownRef.current))) {
            e.preventDefault();
            panDragRef.current = {
              startX: e.clientX,
              startY: e.clientY,
              origCamX: camRef.current.x,
              origCamY: camRef.current.y,
            };
            setIsPanning(true);
          }
        }}
        style={{ ...wallBgStyle, touchAction: 'none' }}
        className={`flex-1 overflow-hidden relative select-none touch-none ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        {filteredNotes.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 pointer-events-none gap-2 z-10">
            <Sparkles className="w-6 h-6 opacity-40" />
            <p className="text-xs">在无限画布任意位置右键，即可快速贴上一张精美手账便利贴</p>
          </div>
        )}

        <div
          ref={worldRef}
          style={{
            left: Math.round(camRef.current.x / camRef.current.zoom),
            top: Math.round(camRef.current.y / camRef.current.zoom),
            zoom: camRef.current.zoom,
            transform: 'none',
            transformOrigin: '0 0',
          }}
          className="absolute inset-0 overflow-visible"
        >
          {filteredNotes.map((note, idx) => {
            const layout = getNoteLayout(note, idx);
            const pal = PAPER_PALETTES.find((p) => p.id === note.color) ?? PAPER_PALETTES[0];
            const ct = note.customTheme;
            const paperBg =
              ct?.bg ||
              note.customBg ||
              (layout.style === 'apple-notes'
                ? isDark
                  ? '#1f1f23'
                  : '#ffffff'
                : layout.style === 'apple-glass'
                ? isDark
                  ? '#222531'
                  : '#ffffff'
                : layout.style === 'minimal-card' || layout.style === 'polaroid'
                ? isDark
                  ? '#20222a'
                  : '#ffffff'
                : isDark
                ? pal.darkBg
                : pal.bg);
            const inkColor = ct?.ink || (isDark ? '#e6e2d8' : pal.ink);
            const accentColor =
              ct?.accent ||
              (layout.style === 'apple-notes' ? '#e0a422' : isDark ? '#9ec2b8' : pal.accent);
            const cardRadius =
              ct?.radius ??
              (layout.style === 'apple-notes' || layout.style === 'apple-glass'
                ? 16
                : layout.style === 'minimal-card'
                ? 12
                : 6);
            const isDraggingThis = draggingId === note.id;
            const TILT_ANGLES = [-1.4, 1.2, -1.0, 1.5, -1.2, 1.0];
            const effectiveRotation =
              Math.abs(layout.rotation) >= 0.35
                ? layout.rotation
                : TILT_ANGLES[idx % TILT_ANGLES.length];

            const startNoteDrag = (e: React.PointerEvent | React.MouseEvent) => {
              if (e.button !== 0 || spaceDownRef.current) return;
              const target = e.target as HTMLElement;
              if (target.closest('button') || target.closest('input') || target.closest('textarea')) return;
              e.stopPropagation();
              bringToFront(note.id);
              noteDragRef.current = {
                id: note.id,
                startClientX: e.clientX,
                startClientY: e.clientY,
                origX: layout.x,
                origY: layout.y,
                curX: layout.x,
                curY: layout.y,
                moved: false,
              };
              setDraggingId(note.id);
            };

            const lines = (note.content || '').split('\n');
            const ensureListLines = lines.length >= 4 ? lines : [...lines, ...Array(4 - lines.length).fill('[ ] ')];

            return (
              <div
                key={note.id}
                ref={(el) => {
                  noteRefs.current[note.id] = el;
                }}
                onPointerDown={(e) => {
                  if (spaceDownRef.current) return;
                  e.stopPropagation();
                  bringToFront(note.id);
                }}
                onContextMenu={(e) => handleCanvasContextMenu(e, note.id)}
                style={{
                  left: Math.round(layout.x),
                  top: Math.round(layout.y),
                  width: layout.width,
                  minHeight: note.height ? `${note.height}px` : undefined,
                  zIndex: isDraggingThis ? 800 : layout.zIndex,
                  backgroundColor: paperBg,
                  backgroundImage:
                    layout.style === 'apple-glass' && !ct?.bg && !note.customBg
                      ? isDark
                        ? 'linear-gradient(160deg, #272b38 0%, #1e212c 100%)'
                        : 'linear-gradient(160deg, #ffffff 0%, #f5f7fb 100%)'
                      : undefined,
                  color: inkColor,
                  borderRadius: `${cardRadius}px`,
                  borderColor:
                    ct?.border ||
                    (layout.style === 'apple-glass'
                      ? isDark
                        ? 'rgba(255, 255, 255, 0.16)'
                        : 'rgba(203, 213, 225, 0.78)'
                      : undefined),
                  fontSize: `${settings.stickyFontSize ?? 16}px`,
                  transform: isDraggingThis
                    ? 'scale(1.015)'
                    : settings.stickyTilt === true
                    ? `rotate(${effectiveRotation}deg)`
                    : 'none',
                  boxShadow: isDraggingThis
                    ? '0 22px 44px rgba(15, 23, 42, 0.24), 0 4px 12px rgba(15, 23, 42, 0.12)'
                    : layout.style === 'apple-glass'
                    ? isDark
                      ? '0 14px 34px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.16)'
                      : '0 10px 28px rgba(15, 23, 42, 0.12), 0 1px 3px rgba(15, 23, 42, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.95), inset 0 0 0 1px rgba(15, 23, 42, 0.05)'
                    : '0 8px 20px rgba(30, 28, 22, 0.10), 0 1px 3px rgba(30, 28, 22, 0.08)',
                }}
                className="sticky-card-tilt group absolute rounded-[4px] border border-black/[0.06] dark:border-white/[0.08] flex flex-col cursor-default transition-transform duration-150"
              >
                {/* Top Drag Handle & Subtle Controls */}
                <div
                  onMouseDown={startNoteDrag}
                  className="px-3 pt-2.5 pb-1 flex items-center justify-between cursor-grab active:cursor-grabbing"
                >
                  <span
                    title={`创建于 ${new Date(note.createdAt).toLocaleString('zh-CN')}`}
                    className="text-[11px] font-semibold tracking-normal opacity-75 tabular-nums"
                  >
                    {note.pinned ? '置顶 · ' : ''}
                    {new Date(note.createdAt).toLocaleDateString('zh-CN', {
                      year: 'numeric',
                      month: '2-digit',
                      day: '2-digit',
                    })}
                  </span>
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => {
                        const idxStyle = NOTE_STYLE_META.findIndex((s) => s.id === layout.style);
                        const nextStyle = NOTE_STYLE_META[(idxStyle + 1) % NOTE_STYLE_META.length].id;
                        updateStickyNote(note.id, { style: nextStyle });
                      }}
                      title="切换便签纸样式"
                      className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      <Shuffle className="w-3 h-3 opacity-70" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStickyNote(note.id, { pinned: !note.pinned })}
                      title={note.pinned ? '取消置顶' : '置顶'}
                      className={`p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 ${
                        note.pinned ? 'text-amber-600 opacity-100' : 'opacity-65'
                      }`}
                    >
                      <Pin className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteStickyNote(note.id)}
                      title="删除便利贴"
                      className="p-1 rounded hover:bg-red-500/15 hover:text-red-600 opacity-65"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* === STYLE 1: CHECK LIST (Square boxes + teal horizontal lines) === */}
                {layout.style === 'checklist' && (
                  <div className="px-4 pb-3 flex-1">
                    <div
                      onMouseDown={startNoteDrag}
                      style={{ color: accentColor }}
                      className="text-center font-serif italic font-semibold text-base tracking-wide mb-2.5 cursor-grab"
                    >
                      check list
                    </div>
                    <div className="space-y-1.5">
                      {ensureListLines.slice(0, 7).map((raw, i) => {
                        const checked = /^\[x\]/i.test(raw);
                        const clean = raw.replace(/^\[[ xX]\]\s*/, '');
                        return (
                          <div
                            key={i}
                            style={{ borderBottomColor: pal.line }}
                            className="flex items-center gap-2 border-b pb-1"
                          >
                            <button
                              type="button"
                              onClick={() => toggleCheckLine(note, i)}
                              style={{ borderColor: accentColor, backgroundColor: checked ? accentColor : 'transparent' }}
                              className="w-3.5 h-3.5 rounded-[2px] border-[1.5px] shrink-0 flex items-center justify-center text-[9px] text-white"
                            >
                              {checked ? '✓' : ''}
                            </button>
                            <input
                              value={clean}
                              onChange={(e) => updateCheckLineText(note, i, e.target.value)}
                              onKeyDown={(e) => {
                                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  addCheckLineAfter(note, i);
                                }
                              }}
                              placeholder={i === 0 ? '写下一项待办...' : ''}
                              className={`flex-1 bg-transparent text-xs outline-none ${
                                checked ? 'line-through opacity-50' : ''
                              }`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* === STYLE 2: TO DO (Circular checkboxes) === */}
                {layout.style === 'todo' && (
                  <div className="px-4 pb-3 flex-1">
                    <div
                      onMouseDown={startNoteDrag}
                      className="text-center text-sm tracking-[0.22em] font-medium opacity-80 mb-3 cursor-grab"
                    >
                      TO DO
                    </div>
                    <div className="space-y-2">
                      {ensureListLines.slice(0, 7).map((raw, i) => {
                        const checked = /^\[x\]/i.test(raw);
                        const clean = raw.replace(/^\[[ xX]\]\s*/, '');
                        return (
                          <div key={i} className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleCheckLine(note, i)}
                              style={{
                                borderColor: isDark ? 'rgba(255,255,255,0.4)' : 'rgba(55,65,81,0.55)',
                                backgroundColor: checked ? accentColor : 'transparent',
                              }}
                              className="w-3.5 h-3.5 rounded-full border shrink-0 flex items-center justify-center text-[9px] text-white"
                            >
                              {checked ? '✓' : ''}
                            </button>
                            <input
                              value={clean}
                              onChange={(e) => updateCheckLineText(note, i, e.target.value)}
                              onKeyDown={(e) => {
                                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  addCheckLineAfter(note, i);
                                }
                              }}
                              placeholder={i === 0 ? '今日小目标...' : ''}
                              className={`flex-1 bg-transparent text-xs outline-none ${
                                checked ? 'line-through opacity-45' : ''
                              }`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* === STYLE 3: MEMO (Minimal clean cream pad) === */}
                {layout.style === 'memo' && (
                  <div className="px-4 pb-3 flex-1 flex flex-col">
                    <div
                      onMouseDown={startNoteDrag}
                      style={{ color: accentColor }}
                      className="text-center font-serif italic font-semibold text-base tracking-wide mb-2 cursor-grab"
                    >
                      memo
                    </div>
                    <textarea
                      rows={6}
                      value={note.content}
                      onChange={(e) => updateStickyNote(note.id, { content: e.target.value })}
                      placeholder="随手记下此刻的想法..."
                      className="w-full flex-1 resize-none bg-transparent text-xs leading-6 outline-none placeholder:opacity-40"
                    />
                  </div>
                )}

                {/* === STYLE 4: LINED (Notebook paper with vertical margin line) === */}
                {layout.style === 'lined' && (
                  <div className="relative px-3 pb-3 flex-1">
                    <div
                      className="absolute top-0 bottom-2 left-8 w-px pointer-events-none"
                      style={{ backgroundColor: 'rgba(196, 120, 108, 0.42)' }}
                    />
                    <textarea
                      rows={7}
                      value={note.content}
                      onChange={(e) => updateStickyNote(note.id, { content: e.target.value })}
                      placeholder="像在手账横线本里一样记录..."
                      style={{
                        backgroundImage: `repeating-linear-gradient(to bottom, transparent, transparent 23px, ${pal.line} 23px, ${pal.line} 24px)`,
                        lineHeight: '24px',
                      }}
                      className="w-full pl-7 pr-1 resize-none bg-transparent text-xs outline-none placeholder:opacity-40"
                    />
                  </div>
                )}

                {/* === STYLE 5: TITLEBOX (Hand-framed inner border with Title:) === */}
                {layout.style === 'titlebox' && (
                  <div className="px-3 pb-3 flex-1">
                    <div
                      style={{ borderColor: accentColor }}
                      className="border-[1.5px] rounded-[3px] p-2.5 bg-white/60 dark:bg-black/15"
                    >
                      <div
                        style={{ borderBottomColor: accentColor }}
                        className="flex items-center gap-1.5 border-b pb-1 mb-2"
                      >
                        <span style={{ color: accentColor }} className="font-serif italic text-xs font-semibold shrink-0">
                          Title:
                        </span>
                        <input
                          value={note.title ?? ''}
                          onChange={(e) => updateStickyNote(note.id, { title: e.target.value })}
                          placeholder="输入标题..."
                          className="flex-1 bg-transparent text-xs font-medium outline-none"
                        />
                      </div>
                      <textarea
                        rows={5}
                        value={note.content}
                        onChange={(e) => updateStickyNote(note.id, { content: e.target.value })}
                        placeholder="写下正文灵感..."
                        className="w-full resize-none bg-transparent text-xs leading-relaxed outline-none placeholder:opacity-40"
                      />
                    </div>
                  </div>
                )}

                {/* === STYLE 6: WEEKLY (MON - SUN planner) === */}
                {layout.style === 'weekly' && (
                  <div className="px-3.5 pb-3 flex-1">
                    <div
                      onMouseDown={startNoteDrag}
                      className="text-center text-xs tracking-[0.25em] font-semibold opacity-80 pb-1.5 mb-1.5 border-b border-black/15 dark:border-white/15 cursor-grab"
                    >
                      WEEKLY
                    </div>
                    <div className="space-y-1">
                      {WEEK_DAYS.map((wd, i) => {
                        const rowRaw = lines[i] ?? '';
                        const stripped = rowRaw.replace(new RegExp(`^${wd}[:\\s/]*`, 'i'), '');
                        return (
                          <div
                            key={wd}
                            className="flex items-center gap-1.5 border-b border-black/10 dark:border-white/10 pb-0.5"
                          >
                            <span className="text-[9px] font-mono opacity-60 w-9 shrink-0">{wd} /</span>
                            <input
                              value={stripped}
                              onChange={(e) => {
                                const nextLines = WEEK_DAYS.map((d, k) => {
                                  if (k === i) return `${d}: ${e.target.value}`;
                                  return lines[k] ?? `${d}: `;
                                });
                                updateStickyNote(note.id, { content: nextLines.join('\n') });
                              }}
                              className="flex-1 bg-transparent text-[11px] outline-none"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* === STYLE 7: WAVY (Charming bead ornament + wavy horizontal dividers) === */}
                {layout.style === 'wavy' && (
                  <div className="px-4 pb-3 flex-1 relative">
                    <div onMouseDown={startNoteDrag} className="flex justify-center mb-1 cursor-grab">
                      <svg width="46" height="16" viewBox="0 0 46 16" fill="none">
                        <path d="M2 8 Q23 14 44 8" stroke={accentColor} strokeWidth="1.2" opacity="0.6" />
                        <circle cx="23" cy="8" r="5" fill={paperBg} stroke={accentColor} strokeWidth="1.2" />
                        <circle cx="23" cy="13" r="1.5" fill={accentColor} />
                      </svg>
                    </div>
                    <textarea
                      rows={6}
                      value={note.content}
                      onChange={(e) => updateStickyNote(note.id, { content: e.target.value })}
                      placeholder="记一段轻盈的文字..."
                      className="w-full resize-none bg-transparent text-xs leading-6 outline-none placeholder:opacity-40"
                    />
                    <svg className="w-full h-3 opacity-35 pointer-events-none" viewBox="0 0 200 12" preserveAspectRatio="none">
                      <path d="M0 6 Q25 1 50 6 T100 6 T150 6 T200 6" stroke={accentColor} fill="none" strokeWidth="1.2" />
                    </svg>
                  </div>
                )}

                {/* === MODERN STYLE A: APPLE NOTES (Warm Amber Accent Bar + Crisp Minimal Typography) === */}
                {layout.style === 'apple-notes' && (
                  <div className="px-3.5 pb-3 flex-1 flex flex-col">
                    <div
                      style={{
                        backgroundColor: ct?.headerBg || (isDark ? 'rgba(224,164,34,0.16)' : '#fdf5de'),
                        borderBottomColor: ct?.border || (isDark ? 'rgba(224,164,34,0.22)' : 'rgba(224,164,34,0.28)'),
                      }}
                      className="-mx-3.5 px-3.5 py-2 mb-2.5 border-b flex items-center gap-2"
                    >
                      <span
                        className="w-1.5 h-4 rounded-full shrink-0"
                        style={{ backgroundColor: accentColor }}
                      />
                      <input
                        value={note.title ?? ''}
                        onChange={(e) => updateStickyNote(note.id, { title: e.target.value })}
                        placeholder="备忘录标题..."
                        className="flex-1 min-w-0 bg-transparent text-sm font-semibold outline-none placeholder:opacity-45"
                      />
                    </div>
                    <textarea
                      rows={5}
                      value={note.content}
                      onChange={(e) => updateStickyNote(note.id, { content: e.target.value })}
                      placeholder="写下你的想法、清单或摘录..."
                      className="w-full flex-1 resize-none bg-transparent leading-relaxed outline-none placeholder:opacity-40"
                    />
                  </div>
                )}

                {/* === MODERN STYLE B: macOS FROSTED GLASS CARD (ClearType-sharp, interactive traffic lights) === */}
                {layout.style === 'apple-glass' && (
                  <div className="px-3.5 pb-3 flex-1 flex flex-col">
                    <div className="flex items-center gap-1.5 mb-2 pb-1.5 border-b border-black/[0.06] dark:border-white/[0.08]">
                      <div className="group/lights flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteStickyNote(note.id);
                          }}
                          title="删除此便利贴"
                          className="size-3 rounded-full bg-[#ff5f57] hover:brightness-95 shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.16)] flex items-center justify-center text-[8px] font-bold text-[#7c120d] leading-none transition-transform hover:scale-110"
                        >
                          <span className="opacity-0 group-hover/lights:opacity-100">×</span>
                        </button>
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            updateStickyNote(note.id, { pinned: !note.pinned });
                          }}
                          title={note.pinned ? '取消置顶' : '置顶此便利贴'}
                          className="size-3 rounded-full bg-[#febc2e] hover:brightness-95 shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.16)] flex items-center justify-center text-[8px] font-bold text-[#7c5206] leading-none transition-transform hover:scale-110"
                        >
                          <span className="opacity-0 group-hover/lights:opacity-100">−</span>
                        </button>
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            updateStickyNote(note.id, {
                              width: (layout.width ?? 252) > 290 ? 252 : 332,
                            });
                          }}
                          title={(layout.width ?? 252) > 290 ? '还原标准宽度' : '展开为宽卡片'}
                          className="size-3 rounded-full bg-[#28c840] hover:brightness-95 shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.16)] flex items-center justify-center text-[8px] font-bold text-[#0c5618] leading-none transition-transform hover:scale-110"
                        >
                          <span className="opacity-0 group-hover/lights:opacity-100">+</span>
                        </button>
                      </div>
                      <input
                        value={note.title ?? ''}
                        onChange={(e) => updateStickyNote(note.id, { title: e.target.value })}
                        placeholder="速记卡片..."
                        className="ml-1.5 flex-1 min-w-0 bg-transparent text-xs font-semibold outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      />
                    </div>
                    <textarea
                      rows={5}
                      value={note.content}
                      onChange={(e) => updateStickyNote(note.id, { content: e.target.value })}
                      placeholder="输入内容..."
                      className="w-full flex-1 resize-none bg-transparent leading-relaxed outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>
                )}

                {/* === MODERN STYLE C: SWISS MINIMAL CARD === */}
                {layout.style === 'minimal-card' && (
                  <div className="px-3.5 pb-3 flex-1 flex flex-col">
                    <div
                      style={{ borderLeftColor: accentColor }}
                      className="border-l-[3px] pl-2.5 mb-2.5"
                    >
                      <input
                        value={note.title ?? ''}
                        onChange={(e) => updateStickyNote(note.id, { title: e.target.value })}
                        placeholder="极简卡片标题..."
                        className="w-full bg-transparent text-sm font-bold tracking-tight outline-none placeholder:opacity-40"
                      />
                    </div>
                    <textarea
                      rows={5}
                      value={note.content}
                      onChange={(e) => updateStickyNote(note.id, { content: e.target.value })}
                      placeholder="记录核心要点..."
                      className="w-full flex-1 resize-none bg-transparent leading-relaxed outline-none placeholder:opacity-40"
                    />
                  </div>
                )}

                {/* === MODERN STYLE D: POLAROID INSPIRATION CARD === */}
                {layout.style === 'polaroid' && (
                  <div className="px-3 pb-2.5 flex-1 flex flex-col gap-2">
                    <div
                      style={{ backgroundColor: isDark ? '#2a2c35' : pal.bg }}
                      className="rounded-md p-3 min-h-[126px] flex-1 flex flex-col border border-black/[0.05] dark:border-white/[0.06]"
                    >
                      <textarea
                        rows={5}
                        value={note.content}
                        onChange={(e) => updateStickyNote(note.id, { content: e.target.value })}
                        placeholder="写下这一刻的灵感画面..."
                        className="w-full flex-1 resize-none bg-transparent leading-relaxed outline-none placeholder:opacity-45"
                      />
                    </div>
                    <input
                      value={note.title ?? ''}
                      onChange={(e) => updateStickyNote(note.id, { title: e.target.value })}
                      placeholder="底部手写注脚..."
                      className="text-center text-xs font-medium bg-transparent outline-none opacity-75 placeholder:opacity-40"
                    />
                  </div>
                )}

                {/* === STYLE 8: RETRO PLAYER CARD (Polaroid / Music Player aesthetic) === */}
                {layout.style === 'player' && (
                  <div className="px-3.5 pb-3 flex-1 flex flex-col gap-2">
                    <div className="rounded-[3px] bg-white/85 dark:bg-black/25 border border-black/10 p-2.5 min-h-[116px] flex flex-col">
                      <input
                        value={note.title ?? ''}
                        onChange={(e) => updateStickyNote(note.id, { title: e.target.value })}
                        placeholder="曲名 / 画面灵感标题..."
                        className="text-xs font-semibold bg-transparent outline-none mb-1.5"
                      />
                      <textarea
                        rows={4}
                        value={note.content}
                        onChange={(e) => updateStickyNote(note.id, { content: e.target.value })}
                        placeholder="写下此刻的情绪、歌词或分镜画面..."
                        className="w-full flex-1 resize-none bg-transparent text-[11px] leading-relaxed outline-none placeholder:opacity-45"
                      />
                    </div>
                    <div className="space-y-1.5 px-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] font-mono opacity-55">1:52</span>
                        <div className="flex-1 h-[2px] bg-black/15 dark:bg-white/20 rounded-full relative">
                          <div className="w-3/5 h-full bg-current rounded-full" />
                          <span className="absolute left-[60%] -top-[3px] w-2 h-2 rounded-full bg-current" />
                        </div>
                        <span className="text-[9px] font-mono opacity-55">3:09</span>
                      </div>
                      <div className="flex items-center justify-around opacity-70 pt-0.5">
                        <Shuffle className="w-3 h-3" />
                        <SkipBack className="w-3.5 h-3.5" />
                        <Play className="w-4 h-4 fill-current" />
                        <SkipForward className="w-3.5 h-3.5" />
                        <Repeat className="w-3 h-3" />
                      </div>
                    </div>
                  </div>
                )}

                {/* Footer signature + Quick actions on hover */}
                <div className="px-2.5 py-1.5 border-t border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between gap-1.5 min-h-[30px]">
                  <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    {PAPER_PALETTES.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        title={p.label}
                        onClick={() => updateStickyNote(note.id, { color: p.id, customBg: undefined })}
                        className="w-2.5 h-2.5 rounded-full border border-black/15 hover:scale-110 transition shrink-0"
                        style={{ backgroundColor: p.bg }}
                      />
                    ))}
                  </div>
                  <span className="text-[9px] font-mono tracking-widest opacity-35 group-hover:hidden mx-auto">
                    stikute
                  </span>
                  <div className="hidden group-hover:flex items-center gap-1 pr-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => promoteToDoc(note, false)}
                      title="转为正式大纲文档"
                      aria-label="转为正式大纲文档"
                      className="inline-flex items-center justify-center size-6 rounded-md border border-transparent text-slate-500 dark:text-slate-300 hover:border-[var(--ui-accent-border)] hover:bg-[var(--ui-accent-soft)] hover:text-[var(--ui-accent-text)] transition-colors"
                    >
                      <FilePlus2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => promoteToDoc(note, true)}
                      title="推送到项目看板排期"
                      aria-label="推送到项目看板排期"
                      className="inline-flex items-center justify-center size-6 rounded-md border border-transparent text-slate-500 dark:text-slate-300 hover:border-[var(--ui-accent-border)] hover:bg-[var(--ui-accent-soft)] hover:text-[var(--ui-accent-text)] transition-colors"
                    >
                      <Kanban className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Bottom-Right Corner Resize Handle (drag to resize, double-click to reset) */}
                <div
                  onPointerDown={(e) => {
                    if (e.button !== 0 || spaceDownRef.current) return;
                    e.preventDefault();
                    e.stopPropagation();
                    bringToFront(note.id);
                    const el = noteRefs.current[note.id];
                    const curW = el ? el.offsetWidth : layout.width;
                    const curH = el ? el.offsetHeight : (note.height ?? 240);
                    noteResizeRef.current = {
                      id: note.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origW: curW,
                      origH: curH,
                      curW,
                      curH,
                      moved: false,
                    };
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    updateStickyNote(note.id, { width: undefined, height: undefined });
                  }}
                  title="拖动调整便利贴大小（双击恢复默认尺寸）"
                  className="absolute bottom-0.5 right-0.5 size-4 cursor-nwse-resize flex items-end justify-end p-0.5 opacity-0 group-hover:opacity-65 hover:!opacity-100 transition-opacity touch-none"
                >
                  <svg viewBox="0 0 10 10" className="w-2.5 h-2.5 text-slate-400 dark:text-slate-500">
                    <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
                  </svg>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom-left Infinite Canvas Zoom & Fit Controls (elevated on mobile/tablet so zero overlap with bottom pill!) */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-24 left-3 lg:bottom-5 lg:left-5 z-20 flex items-center gap-0.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#252933]/95 backdrop-blur px-1.5 py-1 shadow-lg text-xs text-slate-600 dark:text-slate-300"
        >
          <button
            type="button"
            onClick={() => zoomAtCenter(0.84)}
            title="缩小画布"
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <ZoomOut className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setCamera({ x: 0, y: 0, zoom: 1 }, true)}
            title="重置为 100% (Ctrl+0)"
            className="px-2 py-0.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 font-mono text-[11px] tabular-nums min-w-[44px] text-center"
          >
            {zoomPercent}%
          </button>
          <button
            type="button"
            onClick={() => zoomAtCenter(1.18)}
            title="放大画布"
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <ZoomIn className="size-3.5" />
          </button>
          <div className="w-px h-3.5 bg-slate-200 dark:bg-slate-700 mx-0.5" />
          <button
            type="button"
            onClick={fitAllNotes}
            title="居中适应所有便利贴"
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <Maximize2 className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Right-Click Context Menu rendered via Portal at exact cursor coordinates */}
      {canvasMenu &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[990]"
              onClick={() => setCanvasMenu(null)}
              onContextMenu={(e) => {
                e.preventDefault();
                setCanvasMenu(null);
              }}
            />
            <div
              style={{ left: canvasMenu.x, top: canvasMenu.y }}
              className="fixed z-[999] w-56 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-2xl text-xs animate-pop"
            >
            {ctxNote ? (
              <>
                <div className="px-2.5 py-1 text-[10px] text-slate-400">切换手账纸样式</div>
                <div className="grid grid-cols-2 gap-1 px-1 pb-1.5">
                  {NOTE_STYLE_META.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        updateStickyNote(ctxNote.id, { style: st.id });
                        setCanvasMenu(null);
                      }}
                      className={`rounded-lg px-2 py-1 text-left text-[11px] truncate border transition ${
                        ctxNote.style === st.id
                          ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border-[var(--ui-accent-border)] font-semibold'
                          : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {st.badge}
                    </button>
                  ))}
                </div>
                <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                <div className="px-2.5 py-1 flex items-center justify-between text-[10px] text-slate-400">
                  <span>纸张色调</span>
                  <label className="inline-flex items-center gap-1 cursor-pointer text-slate-500 hover:text-slate-800">
                    <Palette className="w-3 h-3" />
                    <input
                      type="color"
                      value={ctxNote.customBg || '#faf6ea'}
                      onChange={(e) => updateStickyNote(ctxNote.id, { customBg: e.target.value })}
                      className="sr-only"
                    />
                    自选
                  </label>
                </div>
                <div className="flex items-center gap-1.5 px-2.5 pb-1.5">
                  <button
                    type="button"
                    title="纯粹白"
                    onClick={() => {
                      updateStickyNote(ctxNote.id, { customBg: '#ffffff' });
                      setCanvasMenu(null);
                    }}
                    className="w-4 h-4 rounded-full border border-slate-300 bg-white"
                  />
                  {PAPER_PALETTES.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      title={p.label}
                      onClick={() => {
                        updateStickyNote(ctxNote.id, { color: p.id, customBg: undefined });
                        setCanvasMenu(null);
                      }}
                      className="w-4 h-4 rounded-full border border-black/15"
                      style={{ backgroundColor: p.bg }}
                    />
                  ))}
                </div>
                <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    const target = ctxNote;
                    setCanvasMenu(null);
                    void renderStickyNoteShareCard({
                      title: target.title,
                      content: target.content,
                      color: target.color,
                      style: target.style,
                      customBg: target.customTheme?.bg,
                      createdAt: target.createdAt,
                    }).then(({ dataUrl, filename }) => {
                      setShareCardModal({ dataUrl, filename });
                    });
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--ui-accent-soft)] hover:text-[var(--ui-accent-text)] font-medium"
                >
                  <Share2 className="w-3.5 h-3.5" /> 生成随记分享卡片图
                </button>
                <button
                  type="button"
                  onClick={() => {
                    promoteToDoc(ctxNote, false);
                    setCanvasMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <FilePlus2 className="w-3.5 h-3.5" /> 转为正式大纲文档
                </button>
                <button
                  type="button"
                  onClick={() => {
                    promoteToDoc(ctxNote, true);
                    setCanvasMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Kanban className="w-3.5 h-3.5" /> 推送到项目看板排期
                </button>
                <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    deleteStickyNote(ctxNote.id);
                    setCanvasMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" /> 删除便利贴
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    createStyledNoteAt(canvasMenu.canvasX - 110, canvasMenu.canvasY - 30);
                    setCanvasMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 font-semibold hover:opacity-90 mb-1"
                >
                  <Shuffle className="w-3.5 h-3.5" /> 在此处贴一张随机便利贴
                </button>
                <div className="px-2.5 py-1 text-[10px] text-slate-400">或选择指定手账样式创建</div>
                <div className="space-y-0.5">
                  {NOTE_STYLE_META.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        createStyledNoteAt(canvasMenu.canvasX - 110, canvasMenu.canvasY - 30, st.id);
                        setCanvasMenu(null);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <span>{st.label}</span>
                      <span className="text-[10px] font-mono text-slate-400">{st.badge}</span>
                    </button>
                  ))}
                </div>
                <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    handleAutoArrange();
                    setCanvasMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                >
                  <LayoutGrid className="w-3.5 h-3.5" /> 自动整理所有便利贴
                </button>
              </>
            )}
          </div>
        </>,
        document.body
      )}
      </>
      )}

      {/* Share Card Preview Modal: Copy to Clipboard OR Save as PNG */}
      {shareCardModal &&
        createPortal(
          <div
            data-floating-panel="true"
            className="fixed inset-0 z-[210] flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
            onMouseDown={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget) setShareCardModal(null);
            }}
          >
            <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-pop">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  随记分享卡片
                </span>
                <button
                  type="button"
                  onClick={() => setShareCardModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 bg-slate-50/80 dark:bg-slate-950/50 flex items-center justify-center max-h-[60vh] overflow-auto">
                <img
                  src={shareCardModal.dataUrl}
                  alt="随记分享卡片预览"
                  className="max-h-[52vh] w-auto rounded-xl shadow-md border border-black/5"
                />
              </div>
              <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400 min-h-[16px]">
                  {shareCardModal.status || ''}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyShareCardPng(shareCardModal.dataUrl);
                      setShareCardModal((prev) =>
                        prev ? { ...prev, status: ok ? '已复制图片到剪贴板' : '复制失败，请尝试保存为文件' } : null
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap transition"
                  >
                    {shareCardModal.status?.includes('已复制') ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    复制图片
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await saveShareCardPng(shareCardModal.dataUrl, shareCardModal.filename);
                      if (!res.canceled) {
                        setShareCardModal((prev) =>
                          prev ? { ...prev, status: res.ok ? '已保存为 PNG 文件' : '保存失败' } : null
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ui-accent)] text-white px-3.5 py-2 text-xs font-semibold hover:opacity-90 whitespace-nowrap transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    保存为 PNG 文件
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
