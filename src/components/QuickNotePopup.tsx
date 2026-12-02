import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Pin,
  X,
  Plus,
  ExternalLink,
  Search,
  Trash2,
  Check,
  Share2,
  Palette,
  Image as ImageIcon,
  Download,
  Copy,
  FileText,
  SlidersHorizontal,
} from 'lucide-react';
import { StickyNote, TodoTaskItem } from '../types';
import { applyGlobalFontSettings } from '../utils/fonts';
import { applyUiThemePalette, setActiveUiSaturation } from '../utils/colors';
import { exportStickyNoteShareImage } from '../utils/stickyShareImage';
import { applyGlobalDomLanguage } from '../utils/domI18n';
import type { AppLanguage } from '../types';
import { TodoListPanel } from './TodoListPanel';

export interface QuickGlassConfig {
  mode: 'clear' | 'frosted' | 'solid';
  opacity: number; // 0 .. 0.85 (frost veil concentration in glass modes)
  tintColor: string; // 'neutral' | '#rrggbb'
  windowOpacity: number; // 0.45 .. 1 (window alpha in solid paper mode)
}

export const QUICK_GLASS_STORAGE_KEY = 'suiji-quicknote-glass-v2';

export const DEFAULT_QUICK_GLASS_CFG: QuickGlassConfig = {
  mode: 'clear',
  opacity: 0.12,
  tintColor: 'neutral',
  windowOpacity: 1,
};

export function normalizeQuickGlassCfg(raw: Partial<QuickGlassConfig> | null | undefined): QuickGlassConfig {
  const mode = raw?.mode === 'clear' || raw?.mode === 'frosted' || raw?.mode === 'solid' ? raw.mode : 'clear';
  const opacity =
    typeof raw?.opacity === 'number' && Number.isFinite(raw.opacity)
      ? Math.max(0, Math.min(0.85, raw.opacity))
      : mode === 'frosted'
      ? 0.28
      : 0.12;
  const tintColor = typeof raw?.tintColor === 'string' && raw.tintColor.trim() ? raw.tintColor.trim() : 'neutral';
  const windowOpacity =
    typeof raw?.windowOpacity === 'number' && Number.isFinite(raw.windowOpacity)
      ? Math.max(0.45, Math.min(1, raw.windowOpacity))
      : 1;
  return { mode, opacity, tintColor, windowOpacity };
}

export function loadSavedQuickGlassCfg(): QuickGlassConfig {
  try {
    const raw = localStorage.getItem(QUICK_GLASS_STORAGE_KEY);
    if (raw) return normalizeQuickGlassCfg(JSON.parse(raw));
  } catch {
    // ignore
  }
  return { ...DEFAULT_QUICK_GLASS_CFG };
}

const IS_MAC_OS =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

const QUICK_PAPER_SWATCHES: {
  id: string;
  noteColor: StickyNote['color'];
  label: string;
  dot: string;
  tint: string;
}[] = [
  {
    id: 'neutral',
    noteColor: 'yellow',
    label: '系统原色',
    dot: 'linear-gradient(135deg,#ffffff 0%,#dbeafe 52%,#e2e8f0 100%)',
    tint: 'neutral',
  },
  { id: 'cream', noteColor: 'yellow', label: '奶油米白', dot: '#f3ebd8', tint: '#fdf8ec' },
  { id: 'blue', noteColor: 'blue', label: '雾霭浅蓝', dot: '#cfe2f3', tint: '#edf6fd' },
  { id: 'pink', noteColor: 'pink', label: '樱粉微光', dot: '#f4d5df', tint: '#fdf0f5' },
];

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace(/^#/, '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function clampPopoverRect(
  anchor: DOMRect,
  popW: number,
  popH: number,
  preferAbove = false
): { left: number; top: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 8;
  const left = Math.max(pad, Math.min(vw - popW - pad, anchor.right - popW));
  let top = preferAbove ? anchor.top - popH - 6 : anchor.bottom + 6;
  if (!preferAbove && top + popH > vh - pad && anchor.top - popH - 6 >= pad) {
    top = anchor.top - popH - 6;
  } else if (preferAbove && top < pad && anchor.bottom + popH + 6 <= vh - pad) {
    top = anchor.bottom + 6;
  }
  top = Math.max(pad, Math.min(vh - popH - pad, top));
  return { left, top };
}

export const QuickNotePopup: React.FC = () => {
  const [tab, setTab] = useState<'edit' | 'list' | 'todo'>('edit');
  const [notes, setNotes] = useState<StickyNote[]>([]);
  const [todos, setTodos] = useState<TodoTaskItem[]>(() => {
    try {
      const raw = localStorage.getItem('suiji-todos-v1');
      return raw ? (JSON.parse(raw) as TodoTaskItem[]) : [];
    } catch {
      return [];
    }
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingStyle, setEditingStyle] = useState<StickyNote['style'] | undefined>(undefined);
  const [editingCustomBg, setEditingCustomBg] = useState<string | undefined>(undefined);
  const [editingCreatedAt, setEditingCreatedAt] = useState<number | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [color, setColor] = useState<StickyNote['color']>('yellow');
  const [pinned, setPinned] = useState(true);
  const [pinToast, setPinToast] = useState<string | null>(null);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [noteFontSize, setNoteFontSize] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('suiji-sticky-font-size'));
      return Number.isFinite(saved) && saved >= 12 && saved <= 24 ? saved : 16;
    } catch {
      return 16;
    }
  });
  const [glassCfg, setGlassCfg] = useState<QuickGlassConfig>(loadSavedQuickGlassCfg);
  const [isDark, setIsDark] = useState(false);
  const [savedFlag, setSavedFlag] = useState<'idle' | 'saved' | 'dirty'>('idle');
  const [search, setSearch] = useState('');
  const [popupWidth, setPopupWidth] = useState<number>(() => (typeof window !== 'undefined' ? window.innerWidth : 480));
  const [colorPopoverOpen, setColorPopoverOpen] = useState(false);
  const [glassPopoverOpen, setGlassPopoverOpen] = useState(false);
  const [glassBackdrop, setGlassBackdrop] = useState<string | null>(null);

  const popupRootRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const glassBtnRef = useRef<HTMLButtonElement>(null);
  const glassPopRef = useRef<HTMLDivElement>(null);
  const colorBtnRef = useRef<HTMLButtonElement>(null);
  const colorPopRef = useRef<HTMLDivElement>(null);
  const shareBtnRef = useRef<HTMLButtonElement>(null);
  const sharePopRef = useRef<HTMLDivElement>(null);
  const themeMetaRef = useRef<{
    uiPalette?: string;
    customUiPalette?: unknown;
    uiSurface?: string;
    customUiSurface?: unknown;
    uiSaturation?: number;
  }>({});

  const [glassPopPos, setGlassPopPos] = useState<{ left: number; top: number }>({ left: 12, top: 44 });
  const [colorPopPos, setColorPopPos] = useState<{ left: number; top: number }>({ left: 12, top: 44 });
  const [sharePopPos, setSharePopPos] = useState<{ left: number; top: number }>({ left: 12, top: 44 });

  useLayoutEffect(() => {
    if (!glassPopoverOpen || !glassBtnRef.current || !glassPopRef.current) return;
    const anchor = glassBtnRef.current.getBoundingClientRect();
    const w = glassPopRef.current.offsetWidth || 240;
    const h = glassPopRef.current.offsetHeight || 210;
    setGlassPopPos(clampPopoverRect(anchor, w, h, false));
  }, [glassPopoverOpen, glassCfg.mode, popupWidth]);

  useLayoutEffect(() => {
    if (!colorPopoverOpen || !colorBtnRef.current || !colorPopRef.current) return;
    const anchor = colorBtnRef.current.getBoundingClientRect();
    const w = colorPopRef.current.offsetWidth || 156;
    const h = colorPopRef.current.offsetHeight || 40;
    setColorPopPos(clampPopoverRect(anchor, w, h, false));
  }, [colorPopoverOpen, popupWidth]);

  useLayoutEffect(() => {
    if (!shareMenuOpen || !shareBtnRef.current || !sharePopRef.current) return;
    const anchor = shareBtnRef.current.getBoundingClientRect();
    const w = sharePopRef.current.offsetWidth || 176;
    const h = sharePopRef.current.offsetHeight || 168;
    setSharePopPos(clampPopoverRect(anchor, w, h, true));
  }, [shareMenuOpen, popupWidth]);

  // Close floating popovers cleanly when clicking outside both trigger and Portal menu
  useEffect(() => {
    if (!glassPopoverOpen && !colorPopoverOpen && !shareMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (!t) return;
      if (
        glassPopoverOpen &&
        !glassBtnRef.current?.contains(t) &&
        !glassPopRef.current?.contains(t)
      ) {
        setGlassPopoverOpen(false);
      }
      if (
        colorPopoverOpen &&
        !colorBtnRef.current?.contains(t) &&
        !colorPopRef.current?.contains(t)
      ) {
        setColorPopoverOpen(false);
      }
      if (
        shareMenuOpen &&
        !shareBtnRef.current?.contains(t) &&
        !sharePopRef.current?.contains(t)
      ) {
        setShareMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, [glassPopoverOpen, colorPopoverOpen, shareMenuOpen]);

  const updateQuickGlassLocal = (patch: Partial<QuickGlassConfig>) => {
    setGlassCfg((prev) => {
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

  useEffect(() => {
    const syncWidth = () => {
      const w = popupRootRef.current?.clientWidth || window.innerWidth;
      if (typeof w === 'number' && w > 0) setPopupWidth(w);
    };
    syncWidth();
    window.addEventListener('resize', syncWidth);
    const el = popupRootRef.current;
    const ro =
      el && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver((entries) => {
            const w = entries[0]?.contentRect?.width;
            if (typeof w === 'number' && w > 0) setPopupWidth(w);
          })
        : null;
    if (ro && el) ro.observe(el);
    return () => {
      window.removeEventListener('resize', syncWidth);
      ro?.disconnect();
    };
  }, []);

  // Hydrate initial sticky notes & theme directly from workspace storage + subscribe to live sync
  useEffect(() => {
    const loadInitial = async () => {
      try {
        const res = await window.electronAPI?.loadWorkspace?.();
        if (res?.ok && res.data) {
          const dark = res.data.theme === 'dark';
          setIsDark(dark);
          document.documentElement.classList.toggle('dark', dark);
          themeMetaRef.current = {
            uiPalette: res.data.settings?.uiPalette,
            customUiPalette: res.data.settings?.customUiPalette,
            uiSurface: res.data.settings?.uiSurface,
            customUiSurface: res.data.settings?.customUiSurface,
            uiSaturation: res.data.settings?.uiSaturation,
          };
          setActiveUiSaturation(res.data.settings?.uiSaturation);
          applyUiThemePalette(
            res.data.settings?.uiPalette,
            res.data.settings?.customUiPalette,
            dark,
            res.data.settings?.uiSurface,
            res.data.settings?.customUiSurface,
            res.data.settings?.uiSaturation
          );
          applyGlobalFontSettings(res.data.settings);
          if (Array.isArray(res.data.stickyNotes)) {
            setNotes(res.data.stickyNotes);
          }
          if (Array.isArray(res.data.todoItems)) {
            setTodos(res.data.todoItems);
          }
          if (typeof res.data.settings?.stickyFontSize === 'number') {
            setNoteFontSize(res.data.settings.stickyFontSize);
          }
        }
      } catch {
        // ignore
      }
    };
    void loadInitial();

    let bc: BroadcastChannel | null = null;
    let fontBc: BroadcastChannel | null = null;
    let themeBc: BroadcastChannel | null = null;
    let glassBc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel('suiji-todos-sync');
        bc.onmessage = (ev) => {
          if (ev.data?.type === 'todos' && Array.isArray(ev.data.items)) {
            setTodos(ev.data.items);
          }
        };
        fontBc = new BroadcastChannel('suiji-sticky-font-sync');
        fontBc.onmessage = (ev) => {
          if (ev.data?.type === 'font-size' && typeof ev.data.size === 'number') {
            setNoteFontSize(ev.data.size);
          }
        };
        glassBc = new BroadcastChannel('suiji-quicknote-glass-sync');
        glassBc.onmessage = (ev) => {
          if (ev.data?.type === 'glass' && ev.data.cfg) {
            const normalized = normalizeQuickGlassCfg(ev.data.cfg);
            setGlassCfg(normalized);
            try {
              localStorage.setItem(QUICK_GLASS_STORAGE_KEY, JSON.stringify(normalized));
            } catch {
              // ignore
            }
          }
        };
        themeBc = new BroadcastChannel('suiji-ui-theme-sync');
        themeBc.onmessage = (ev) => {
          if (ev.data?.type === 'ui-theme') {
            const dark = Boolean(ev.data.isDark);
            setIsDark(dark);
            document.documentElement.classList.toggle('dark', dark);
            themeMetaRef.current = {
              uiPalette: ev.data.uiPalette,
              customUiPalette: ev.data.customUiPalette,
              uiSurface: ev.data.uiSurface,
              customUiSurface: ev.data.customUiSurface,
              uiSaturation: ev.data.uiSaturation,
            };
            setActiveUiSaturation(ev.data.uiSaturation);
            applyUiThemePalette(
              ev.data.uiPalette,
              ev.data.customUiPalette,
              dark,
              ev.data.uiSurface,
              ev.data.customUiSurface,
              ev.data.uiSaturation
            );
            if (ev.data.settings) applyGlobalFontSettings(ev.data.settings);
          }
        };
      }
    } catch {
      // ignore
    }

    const offGlassIpc = window.electronAPI?.onQuickNoteGlassSynced?.((cfg) => {
      const normalized = normalizeQuickGlassCfg(cfg);
      setGlassCfg(normalized);
      try {
        localStorage.setItem(QUICK_GLASS_STORAGE_KEY, JSON.stringify(normalized));
      } catch {
        // ignore
      }
    });
    const offSync = window.electronAPI?.onStickyNotesSynced?.((synced) => {
      if (Array.isArray(synced)) {
        setNotes(synced);
      }
    });
    const offTheme = window.electronAPI?.onThemeChanged?.((dark) => {
      const nextDark = Boolean(dark);
      setIsDark(nextDark);
      document.documentElement.classList.toggle('dark', nextDark);
      const m = themeMetaRef.current;
      applyUiThemePalette(
        m.uiPalette as any,
        m.customUiPalette as any,
        nextDark,
        m.uiSurface as any,
        m.customUiSurface as any,
        m.uiSaturation
      );
    });
    const onFocus = () => {
      setTimeout(() => {
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
        if (tab === 'edit') textareaRef.current?.focus();
      }, 40);
    };
    window.addEventListener('focus', onFocus);
    return () => {
      if (bc) bc.close();
      if (fontBc) fontBc.close();
      if (themeBc) themeBc.close();
      if (glassBc) glassBc.close();
      if (offGlassIpc) offGlassIpc();
      if (offSync) offSync();
      if (offTheme) offTheme();
      window.removeEventListener('focus', onFocus);
    };
  }, [tab]);

  // Sync initial native window material on mount
  useEffect(() => {
    void window.electronAPI?.quickNoteCommit?.({
      action: 'set-glass',
      cfg: glassCfg,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTodosChange = (nextTodos: TodoTaskItem[]) => {
    setTodos(nextTodos);
    try {
      localStorage.setItem('suiji-todos-v1', JSON.stringify(nextTodos));
    } catch {
      // ignore
    }
    void window.electronAPI?.quickNoteCommit?.({
      action: 'sync-todos',
      todos: nextTodos,
    });
  };

  const pendingTodoCount = useMemo(
    () => todos.filter((t) => t.repeat !== 'none' || !t.completed).length,
    [todos]
  );

  const lastSavedKeyRef = useRef<string>('');
  const savingInFlightRef = useRef<boolean>(false);

  // Sync UI language from main window localStorage
  useEffect(() => {
    const syncLang = () => {
      try {
        const saved = (localStorage.getItem('suiji-ui-language') as AppLanguage | null) || 'zh-CN';
        applyGlobalDomLanguage(saved);
      } catch {
        // ignore
      }
    };
    syncLang();
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'suiji-ui-language') syncLang();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const handleSave = async (options?: { silent?: boolean }) => {
    const trimmedContent = content.trim();
    const trimmedTitle = title.trim();
    if (!trimmedContent && !trimmedTitle) return;

    const currentId = editingId;
    const snapKey = `${currentId ?? 'new'}|${trimmedTitle}|${content}|${color}`;
    if (options?.silent && snapKey === lastSavedKeyRef.current) return;
    if (savingInFlightRef.current) return;
    savingInFlightRef.current = true;

    try {
      const now = Date.now();
      if (currentId) {
        lastSavedKeyRef.current = `${currentId}|${trimmedTitle}|${content}|${color}`;
        setNotes((prev) =>
          prev.map((n) =>
            n.id === currentId
              ? { ...n, title: trimmedTitle, content, color, updatedAt: now }
              : n
          )
        );
        await window.electronAPI?.quickNoteCommit?.({
          action: 'update',
          id: currentId,
          title: trimmedTitle,
          content,
          color,
        });
      } else {
        const newId = `qn-${now}-${Math.random().toString(36).slice(2, 7)}`;
        setEditingId(newId);
        setEditingCreatedAt(now);
        lastSavedKeyRef.current = `${newId}|${trimmedTitle}|${content}|${color}`;
        const optimistic: StickyNote = {
          id: newId,
          title: trimmedTitle,
          content,
          color,
          style: 'memo',
          pinned: false,
          zIndex: 999,
          createdAt: now,
          updatedAt: now,
        };
        setNotes((prev) => [optimistic, ...prev.filter((n) => n.id !== newId)]);
        await window.electronAPI?.quickNoteCommit?.({
          action: 'create',
          id: newId,
          title: trimmedTitle,
          content,
          color,
          style: 'memo',
        });
      }
      setSavedFlag('saved');
      if (!options?.silent) {
        setTimeout(() => setSavedFlag('idle'), 1800);
      }
    } finally {
      savingInFlightRef.current = false;
    }
  };

  // Auto-save draft after 800ms idle typing so switching tabs / closing never loses content
  useEffect(() => {
    if (tab !== 'edit') return;
    if (!title.trim() && !content.trim()) return;
    const snapKey = `${editingId ?? 'new'}|${title.trim()}|${content}|${color}`;
    if (snapKey === lastSavedKeyRef.current) return;
    const timer = window.setTimeout(() => {
      void handleSave({ silent: true });
    }, 800);
    return () => window.clearTimeout(timer);
  }, [tab, title, content, color, editingId]);

  const switchTab = async (nextTab: 'edit' | 'list' | 'todo') => {
    if (tab === 'edit' && nextTab !== 'edit' && (title.trim() || content.trim())) {
      await handleSave({ silent: true });
    }
    setTab(nextTab);
  };

  // Global keyboard shortcuts inside the popup: Ctrl+Enter save, Esc hide
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (glassPopoverOpen || colorPopoverOpen || shareMenuOpen) {
          e.preventDefault();
          setGlassPopoverOpen(false);
          setColorPopoverOpen(false);
          setShareMenuOpen(false);
          return;
        }
        e.preventDefault();
        void (async () => {
          if (tab === 'edit' && (title.trim() || content.trim())) {
            await handleSave({ silent: true });
          }
          await window.electronAPI?.hideQuickNote?.();
        })();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleNewDraft = async () => {
    if (tab === 'edit' && (title.trim() || content.trim())) {
      await handleSave({ silent: true });
    }
    lastSavedKeyRef.current = '';
    setEditingId(null);
    setEditingStyle(undefined);
    setEditingCustomBg(undefined);
    setEditingCreatedAt(undefined);
    setTitle('');
    setContent('');
    setSavedFlag('idle');
    setTab('edit');
    setTimeout(() => textareaRef.current?.focus(), 30);
  };

  const handleSelectExisting = (note: StickyNote) => {
    setEditingId(note.id);
    setEditingStyle(note.style);
    setEditingCustomBg(note.customTheme?.bg);
    setEditingCreatedAt(note.createdAt);
    setTitle(note.title ?? '');
    setContent(note.content ?? '');
    setColor(note.color ?? 'yellow');
    lastSavedKeyRef.current = `${note.id}|${(note.title ?? '').trim()}|${note.content ?? ''}|${note.color ?? 'yellow'}`;
    setSavedFlag('idle');
    setTab('edit');
    setTimeout(() => textareaRef.current?.focus(), 30);
  };

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter(
      (n) => !q || (n.title ?? '').toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
    );
  }, [notes, search]);

  const charCount = (title + content).replace(/\s+/g, '').length;
  const isGlassSurface = glassCfg.mode !== 'solid';
  const frostAlpha = Math.max(0, Math.min(0.85, glassCfg.opacity));
  const tintRgb = glassCfg.tintColor !== 'neutral' ? hexToRgb(glassCfg.tintColor) : null;

  // Compute translucent tint over native Windows 11 System Acrylic/Mica or macOS Vibrancy
  const surfaceBg = useMemo(() => {
    if (!isGlassSurface) {
      if (isDark) return '#1d2028';
      return glassCfg.tintColor !== 'neutral' ? glassCfg.tintColor : '#ffffff';
    }
    const veil = frostAlpha;
    if (isDark) {
      if (tintRgb) {
        const dr = Math.round(tintRgb.r * 0.22);
        const dg = Math.round(tintRgb.g * 0.22);
        const db = Math.round(tintRgb.b * 0.26);
        return `rgba(${dr}, ${dg}, ${db}, ${veil})`;
      }
      return `rgba(22, 26, 35, ${veil})`;
    }
    if (tintRgb) {
      return `rgba(${tintRgb.r}, ${tintRgb.g}, ${tintRgb.b}, ${veil})`;
    }
    return `rgba(255, 255, 255, ${veil})`;
  }, [isGlassSurface, isDark, tintRgb, frostAlpha, glassCfg.tintColor]);

  const isNarrow = popupWidth < 450;
  const isUltraNarrow = popupWidth < 365;
  const activeSwatchDot =
    QUICK_PAPER_SWATCHES.find((c) => c.tint.toLowerCase() === glassCfg.tintColor.toLowerCase())?.dot ??
    glassCfg.tintColor;

  const sharePaperTint = glassCfg.mode !== 'solid' ? 'glass' : glassCfg.tintColor === 'neutral' ? '#ffffff' : glassCfg.tintColor;

  return (
    <div
      ref={popupRootRef}
      style={{
        backgroundColor: surfaceBg,
        boxShadow: isGlassSurface
          ? isDark
            ? 'inset 0 1px 0 rgba(255,255,255,0.10), inset 0 0 0 1px rgba(255,255,255,0.08)'
            : 'inset 0 1px 0 rgba(255,255,255,0.72), inset 0 -1px 0 rgba(255,255,255,0.42), inset 0 0 0 1px rgba(15,23,42,0.06)'
          : undefined,
      }}
      className={`relative h-full w-full ${
        IS_MAC_OS ? 'rounded-[12px]' : 'rounded-none'
      } flex flex-col overflow-hidden select-none text-slate-800 dark:text-slate-100 ${
        isGlassSurface
          ? IS_MAC_OS
            ? 'border border-white/30 dark:border-white/12'
            : ''
          : 'border border-slate-200/80 dark:border-slate-700/80'
      }`}
    >
      {/* Draggable Header Bar */}
      <div
        className={`relative z-20 app-drag h-11 shrink-0 ${
          isNarrow ? 'px-2.5 gap-1.5' : 'px-3.5 gap-2'
        } flex items-center ${
          isGlassSurface
            ? 'bg-transparent border-b border-black/[0.06] dark:border-white/[0.09]'
            : 'bg-white/80 dark:bg-slate-900/80 border-b border-black/[0.06] dark:border-white/[0.08]'
        }`}
      >
        {/* Left Tabs: 编辑 / 打开 / 待办 */}
        <div className={`flex items-center ${isNarrow ? 'gap-2' : 'gap-3'} h-full text-xs shrink-0`}>
          <button
            type="button"
            onClick={() => void switchTab('edit')}
            className={`app-no-drag relative h-full px-1 whitespace-nowrap font-medium transition ${
              tab === 'edit'
                ? 'text-[var(--ui-accent-text)] font-semibold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            编辑
            {tab === 'edit' && (
              <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[var(--ui-accent)]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => void switchTab('list')}
            className={`app-no-drag relative h-full px-1 whitespace-nowrap font-medium transition ${
              tab === 'list'
                ? 'text-[var(--ui-accent-text)] font-semibold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            打开{!isUltraNarrow && notes.length > 0 ? `(${notes.length})` : ''}
            {tab === 'list' && (
              <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[var(--ui-accent)]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => void switchTab('todo')}
            className={`app-no-drag relative h-full px-1 whitespace-nowrap font-medium transition ${
              tab === 'todo'
                ? 'text-[var(--ui-accent-text)] font-semibold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            待办{!isUltraNarrow && pendingTodoCount > 0 ? `(${pendingTodoCount})` : ''}
            {tab === 'todo' && (
              <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[var(--ui-accent)]" />
            )}
          </button>
        </div>

        {/* Flexible draggable middle area */}
        <div className={`flex-1 ${isNarrow ? 'min-w-[8px]' : 'min-w-[24px]'} h-full app-drag`} />

        {/* Right Controls */}
        <div className="flex items-center gap-0.5 shrink-0">
          {tab === 'edit' &&
            (isNarrow ? (
              <button
                ref={colorBtnRef}
                type="button"
                title="切换色调"
                onClick={() => {
                  setColorPopoverOpen((v) => !v);
                  setGlassPopoverOpen(false);
                }}
                style={{ background: activeSwatchDot }}
                className="app-no-drag mr-0.5 size-4 rounded-full border border-black/20 ring-1 ring-[var(--ui-accent)]/60 transition"
              />
            ) : (
              <div className="flex items-center gap-1 mr-1">
                {QUICK_PAPER_SWATCHES.map((c) => {
                  const active = glassCfg.tintColor.toLowerCase() === c.tint.toLowerCase();
                  return (
                    <button
                      key={c.id}
                      type="button"
                      title={c.label}
                      onClick={() => {
                        setColor(c.noteColor);
                        updateQuickGlassLocal({ tintColor: c.tint });
                        setSavedFlag('dirty');
                      }}
                      style={{ background: c.dot }}
                      className={`app-no-drag size-3.5 rounded-full border transition ${
                        active
                          ? 'ring-2 ring-[var(--ui-accent)] ring-offset-1 border-white'
                          : 'border-black/20 opacity-85 hover:opacity-100'
                      }`}
                    />
                  );
                })}
                <label
                  title="自定义色调"
                  className="app-no-drag size-4 rounded-full border border-slate-300 dark:border-slate-600 bg-white/90 dark:bg-slate-800/90 flex items-center justify-center cursor-pointer hover:border-[var(--ui-accent)] transition"
                >
                  <Palette className="size-2.5 text-slate-500" />
                  <input
                    type="color"
                    value={glassCfg.tintColor === 'neutral' ? '#ffffff' : glassCfg.tintColor}
                    onChange={(e) => {
                      updateQuickGlassLocal({ tintColor: e.target.value });
                      setSavedFlag('dirty');
                    }}
                    className="sr-only"
                  />
                </label>
              </div>
            ))}

          <button
            ref={glassBtnRef}
            type="button"
            onClick={async () => {
              const next = !glassPopoverOpen;
              setColorPopoverOpen(false);
              if (next) {
                const anchor = glassBtnRef.current?.getBoundingClientRect();
                if (anchor) setGlassPopPos(clampPopoverRect(anchor, 240, 210, false));
                // 先截当前页面，再开面板：截到的就是面板将覆盖的那块背景（不含面板自己）
                try {
                  const url = await window.electronAPI?.captureQuickNoteScreen?.();
                  setGlassBackdrop(url || null);
                } catch {
                  setGlassBackdrop(null);
                }
              }
              setGlassPopoverOpen(next);
            }}
            title="毛玻璃与外观"
            className={`app-no-drag p-1.5 rounded-lg transition ${
              glassPopoverOpen
                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <SlidersHorizontal className="size-3.5" />
          </button>

          <button
            type="button"
            onClick={handleNewDraft}
            title="新建空白速记"
            className="app-no-drag p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <Plus className="size-3.5" />
          </button>

          <button
            type="button"
            onClick={async (e) => {
              e.stopPropagation();
              const next = !pinned;
              setPinned(next);
              try {
                await window.electronAPI?.setQuickNotePinned?.(next);
              } catch {
                // ignore
              }
              const msg = next ? '已置顶浮动窗' : '已取消置顶';
              setPinToast(msg);
              window.setTimeout(() => {
                setPinToast((cur) => (cur === msg ? null : cur));
              }, 1600);
            }}
            title={pinned ? '取消窗口置顶' : '置顶窗口'}
            className={`app-no-drag p-1.5 rounded-lg transition-all active:scale-90 ${
              pinned
                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] ring-1 ring-[var(--ui-accent-border)]'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Pin className={`size-3.5 transition-transform ${pinned ? 'rotate-45' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              void (async () => {
                if (tab === 'edit' && (title.trim() || content.trim())) {
                  await handleSave({ silent: true });
                }
                await window.electronAPI?.quickNoteCommit?.({ action: 'open-main' });
              })();
            }}
            title="在主窗口打开便利贴墙"
            className="app-no-drag p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <ExternalLink className="size-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              void (async () => {
                if (tab === 'edit' && (title.trim() || content.trim())) {
                  await handleSave({ silent: true });
                }
                await window.electronAPI?.hideQuickNote?.();
              })();
            }}
            title="隐藏浮动速记窗 (Esc)"
            className="app-no-drag p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Tab 3: Todo & Schedule List */}
      {tab === 'todo' ? (
        <div
          className={`relative z-10 flex-1 flex flex-col min-h-0 ${
            isGlassSurface ? 'bg-transparent' : 'bg-[var(--app-bg)]'
          }`}
        >
          <TodoListPanel items={todos} onChange={handleTodosChange} compact glassMode={isGlassSurface} />
        </div>
      ) : tab === 'edit' ? (
        <div className="relative z-10 flex-1 flex flex-col min-h-0 px-5 pt-4 pb-2 select-text">
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setSavedFlag('dirty');
            }}
            style={{ fontSize: `${noteFontSize + 3}px` }}
            placeholder="标题（可选）"
            className="w-full bg-transparent font-bold outline-none py-1 mb-2 leading-snug text-slate-900 dark:text-slate-50 placeholder:text-slate-500/70 dark:placeholder:text-slate-400/70"
          />
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setSavedFlag('dirty');
            }}
            style={{ fontSize: `${noteFontSize}px` }}
            placeholder={'随时记下闪现的灵感、待办或临时剪贴内容...\n（Ctrl + Enter 快速保存 · Esc 隐藏）'}
            className="flex-1 w-full resize-none bg-transparent leading-relaxed outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-500/70 dark:placeholder:text-slate-400/70"
          />
        </div>
      ) : (
        /* Tab 2: Open / Browse Saved Notes */
        <div className="relative z-10 flex-1 flex flex-col min-h-0 px-2.5 py-2.5 gap-2">
          <div className="relative flex items-center px-0.5">
            <Search className="size-3.5 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索已保存的便利贴..."
              className={`w-full rounded-xl border pl-8 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-500/75 dark:placeholder:text-slate-400 outline-none focus:border-[var(--ui-accent)] focus:ring-2 focus:ring-[var(--ui-accent)]/15 transition ${
                isGlassSurface
                  ? 'border-black/10 dark:border-white/15 bg-white/45 dark:bg-slate-900/45 focus:bg-white/70 dark:focus:bg-slate-900/70'
                  : 'border-slate-200/85 dark:border-slate-700/85 bg-slate-100/90 dark:bg-slate-800/90 focus:bg-white dark:focus:bg-slate-800'
              }`}
            />
          </div>
          <div className="flex-1 overflow-y-auto space-y-2 px-0.5 pb-1">
            {filteredNotes.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                暂无匹配的便利贴
              </div>
            ) : (
              filteredNotes.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleSelectExisting(n)}
                  className={`group flex items-start justify-between gap-2.5 rounded-xl border px-4 py-3 cursor-pointer transition-colors duration-150 ${
                    editingId === n.id
                      ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)]/75 dark:bg-slate-800/85 shadow-xs'
                      : isGlassSurface
                      ? 'border-black/[0.06] dark:border-white/[0.10] bg-white/45 dark:bg-slate-900/45 hover:bg-white/65 dark:hover:bg-slate-900/65'
                      : 'border-black/[0.06] dark:border-white/[0.08] bg-white/80 dark:bg-slate-800/60 hover:border-[var(--ui-accent-border)] hover:bg-[var(--ui-accent-soft)]/45 dark:hover:bg-slate-800/90'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-bold tracking-[-0.01em] leading-snug text-slate-900 dark:text-slate-50 group-hover:text-[var(--ui-accent-text)] transition-colors truncate">
                      {n.title || n.content.split('\n')[0] || '无标题速记'}
                    </div>
                    <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2 mt-1">
                      {n.content}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void window.electronAPI?.quickNoteCommit?.({ action: 'delete', id: n.id });
                      if (editingId === n.id) handleNewDraft();
                    }}
                    title="删除"
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-500/12 text-slate-400 hover:text-red-500 transition-all shrink-0"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Footer Bar (Edit tab) */}
      {tab === 'edit' && (
        <div
          className={`relative z-10 h-12 shrink-0 ${
            isNarrow ? 'px-2.5' : 'px-4'
          } flex items-center justify-between gap-2 text-xs ${
            isGlassSurface
              ? 'bg-transparent border-t border-black/[0.06] dark:border-white/[0.09]'
              : 'bg-white/75 dark:bg-slate-900/75 border-t border-black/[0.06] dark:border-white/[0.08]'
          }`}
        >
          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums flex items-center gap-1.5 min-w-0 truncate">
            <span className="shrink-0">{charCount} 字</span>
            {!isUltraNarrow && (
              <>
                <span>·</span>
                {savedFlag === 'saved' ? (
                  <span className="inline-flex items-center gap-0.5 text-[var(--ui-accent-text)] font-medium truncate">
                    <Check className="size-3 shrink-0" /> 已保存
                  </span>
                ) : editingId ? (
                  <span className="truncate">已打开便利贴</span>
                ) : (
                  <span className="truncate">快速新建</span>
                )}
              </>
            )}
          </div>

          <div className="relative flex items-center gap-1.5">
            <button
              ref={shareBtnRef}
              type="button"
              disabled={!title.trim() && !content.trim()}
              onClick={() => {
                setShareMenuOpen((v) => !v);
                setGlassPopoverOpen(false);
                setColorPopoverOpen(false);
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-35 whitespace-nowrap shrink-0 transition"
            >
              <Share2 className="size-3.5" /> 分享
            </button>
            <button
              type="button"
              onClick={() => {
                setTitle('');
                setContent('');
                setSavedFlag('idle');
                textareaRef.current?.focus();
              }}
              className="rounded-lg px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 whitespace-nowrap shrink-0 transition"
            >
              清空
            </button>
            <button
              type="button"
              disabled={!title.trim() && !content.trim()}
              onClick={() => void handleSave()}
              className="rounded-xl bg-[var(--ui-accent)] hover:brightness-105 text-white px-4 py-1.5 text-xs font-medium shadow-xs disabled:opacity-40 whitespace-nowrap shrink-0 transition"
            >
              保存
            </button>
          </div>
        </div>
      )}

      {/* Portal: Narrow-mode Color Swatch Popover */}
      {colorPopoverOpen &&
        createPortal(
          <div
            ref={colorPopRef}
            data-floating-panel="true"
            onMouseDown={(e) => e.stopPropagation()}
            style={{ left: colorPopPos.left, top: colorPopPos.top }}
            className="app-no-drag fixed z-[1200] flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 shadow-xl animate-pop"
          >
            {QUICK_PAPER_SWATCHES.map((c) => {
              const active = glassCfg.tintColor.toLowerCase() === c.tint.toLowerCase();
              return (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  onClick={() => {
                    setColor(c.noteColor);
                    updateQuickGlassLocal({ tintColor: c.tint });
                    setSavedFlag('dirty');
                    setColorPopoverOpen(false);
                  }}
                  style={{ background: c.dot }}
                  className={`size-4 rounded-full border transition ${
                    active
                      ? 'ring-2 ring-[var(--ui-accent)] ring-offset-1 border-white'
                      : 'border-black/20 opacity-85 hover:opacity-100'
                  }`}
                />
              );
            })}
            <label
              title="自定义色调"
              className="size-4 rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 flex items-center justify-center cursor-pointer hover:border-[var(--ui-accent)] transition"
            >
              <Palette className="size-2.5 text-slate-500" />
              <input
                type="color"
                value={glassCfg.tintColor === 'neutral' ? '#ffffff' : glassCfg.tintColor}
                onChange={(e) => {
                  updateQuickGlassLocal({ tintColor: e.target.value });
                  setSavedFlag('dirty');
                }}
                className="sr-only"
              />
            </label>
          </div>,
          document.body
        )}

      {/* Portal: System Glass & Appearance Popover */}
      {glassPopoverOpen &&
        createPortal(
          <div
            ref={glassPopRef}
            data-floating-panel="true"
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              left: glassPopPos.left,
              top: glassPopPos.top,
              backdropFilter: 'blur(28px) saturate(170%)',
              WebkitBackdropFilter: 'blur(28px) saturate(170%)',
              background: glassBackdrop ? 'transparent' : undefined,
              isolation: 'isolate',
              boxShadow: isDark
                ? '0 8px 22px rgba(0,0,0,0.36), 0 1px 3px rgba(0,0,0,0.22)'
                : '0 8px 22px rgba(15,23,42,0.10), 0 1px 3px rgba(15,23,42,0.06)',
            }}
            className={`app-no-drag fixed z-[1200] w-60 rounded-2xl border p-3 flex flex-col gap-3 text-[11px] animate-pop ${
              isDark
                ? 'border-white/18 bg-[#1d2028]/80 text-slate-100'
                : 'border-white/85 bg-white/80 text-slate-800'
            }`}
          >
            {glassBackdrop && (
              <>
                <div
                  aria-hidden
                  style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: -2,
                    borderRadius: 16,
                    overflow: 'hidden',
                    pointerEvents: 'none',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      backgroundImage: `url(${glassBackdrop})`,
                      backgroundSize: `${window.innerWidth}px ${window.innerHeight}px`,
                      backgroundPosition: `-${Math.round(glassPopPos.left)}px -${Math.round(glassPopPos.top)}px`,
                      filter: 'blur(18px) saturate(1.25)',
                      transform: 'scale(1.06)',
                    }}
                  />
                </div>
                <div
                  aria-hidden
                  style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: -1,
                    borderRadius: 16,
                    pointerEvents: 'none',
                    background: isDark ? 'rgba(24,26,34,0.56)' : 'rgba(255,255,255,0.55)',
                  }}
                />
              </>
            )}
            <div className={`font-semibold ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
              系统毛玻璃与外观
            </div>

            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  {
                    id: 'clear',
                    label: IS_MAC_OS ? '通透毛玻璃' : '冰透玻璃',
                    opacity: 0.12,
                  },
                  {
                    id: 'frosted',
                    label: IS_MAC_OS ? '系统磨砂' : '柔雾磨砂',
                    opacity: 0.28,
                  },
                  {
                    id: 'solid',
                    label: '实色便签',
                    opacity: glassCfg.opacity,
                  },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    updateQuickGlassLocal({
                      mode: p.id,
                      opacity: p.id === 'solid' ? glassCfg.opacity : p.opacity,
                    })
                  }
                  className={`rounded-lg border py-1.5 px-1 whitespace-nowrap font-medium transition ${
                    glassCfg.mode === p.id
                      ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                      : isDark
                      ? 'border-white/15 text-[#d2d6de] hover:bg-white/10'
                      : 'border-white/60 text-slate-600 hover:bg-white/45'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {glassCfg.mode !== 'solid' ? (
              <div>
                <div className={`flex justify-between mb-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  <span>柔雾浓度</span>
                  <span className="tabular-nums font-mono">{Math.round(glassCfg.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={85}
                  step={1}
                  value={Math.round(glassCfg.opacity * 100)}
                  onChange={(e) => updateQuickGlassLocal({ opacity: Number(e.target.value) / 100 })}
                  className="w-full accent-[var(--ui-accent)] cursor-pointer"
                />
              </div>
            ) : (
              <div>
                <div className={`flex justify-between mb-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  <span>窗口不透明度</span>
                  <span className="tabular-nums font-mono">
                    {Math.round(glassCfg.windowOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={45}
                  max={100}
                  step={1}
                  value={Math.round(glassCfg.windowOpacity * 100)}
                  onChange={(e) =>
                    updateQuickGlassLocal({ windowOpacity: Number(e.target.value) / 100 })
                  }
                  className="w-full accent-[var(--ui-accent)] cursor-pointer"
                />
              </div>
            )}

            <div className="flex items-center justify-between pt-0.5">
              <span className={isDark ? 'text-slate-300' : 'text-slate-600'}>
                {glassCfg.mode !== 'solid' ? '玻璃色调' : '纸张底色'}
              </span>
              <div className="flex items-center gap-1.5">
                {QUICK_PAPER_SWATCHES.map((c) => {
                  const active = glassCfg.tintColor.toLowerCase() === c.tint.toLowerCase();
                  return (
                    <button
                      key={c.id}
                      type="button"
                      title={c.label}
                      onClick={() => {
                        setColor(c.noteColor);
                        updateQuickGlassLocal({ tintColor: c.tint });
                      }}
                      style={{ background: c.dot }}
                      className={`size-4 rounded-full border transition ${
                        active
                          ? 'ring-2 ring-[var(--ui-accent)] ring-offset-1 border-white'
                          : 'border-black/20 opacity-85 hover:opacity-100'
                      }`}
                    />
                  );
                })}
                <label
                  title="自定义色调"
                  className="size-4 rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 flex items-center justify-center cursor-pointer hover:border-[var(--ui-accent)] transition"
                >
                  <Palette className="size-2.5 text-slate-500" />
                  <input
                    type="color"
                    value={glassCfg.tintColor === 'neutral' ? '#ffffff' : glassCfg.tintColor}
                    onChange={(e) => updateQuickGlassLocal({ tintColor: e.target.value })}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Portal: Share Menu */}
      {shareMenuOpen &&
        createPortal(
          <div
            ref={sharePopRef}
            data-floating-panel="true"
            onMouseDown={(e) => e.stopPropagation()}
            style={{ left: sharePopPos.left, top: sharePopPos.top }}
            className="app-no-drag fixed z-[1200] w-44 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-2xl text-xs space-y-0.5 animate-pop"
          >
            <button
              type="button"
              onClick={async () => {
                setShareMenuOpen(false);
                const res = await exportStickyNoteShareImage({
                  title,
                  content,
                  color,
                  style: editingStyle ?? (isGlassSurface ? 'apple-glass' : 'minimal-card'),
                  customBg: editingCustomBg,
                  paperTint: sharePaperTint,
                  createdAt: editingCreatedAt,
                  mode: 'copy',
                });
                const msg = res.copied ? '已复制分享卡片图到剪贴板' : '已自动保存 PNG 分享图';
                setPinToast(msg);
                window.setTimeout(() => setPinToast((cur) => (cur === msg ? null : cur)), 2000);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium"
            >
              <ImageIcon className="size-3.5 text-[var(--ui-accent)]" /> 复制为图片
            </button>
            <button
              type="button"
              onClick={async () => {
                setShareMenuOpen(false);
                await exportStickyNoteShareImage({
                  title,
                  content,
                  color,
                  style: editingStyle ?? (isGlassSurface ? 'apple-glass' : 'minimal-card'),
                  customBg: editingCustomBg,
                  paperTint: sharePaperTint,
                  createdAt: editingCreatedAt,
                  mode: 'download',
                });
                const msg = '已保存 PNG 分享图';
                setPinToast(msg);
                window.setTimeout(() => setPinToast((cur) => (cur === msg ? null : cur)), 2000);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <Download className="size-3.5 text-slate-500" /> 保存为 PNG 图片
            </button>
            <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
            <button
              type="button"
              onClick={async () => {
                setShareMenuOpen(false);
                const plain = [title.trim(), content.trim()].filter(Boolean).join('\n\n');
                try {
                  await navigator.clipboard.writeText(plain);
                  const msg = '已复制纯文本';
                  setPinToast(msg);
                  window.setTimeout(() => setPinToast((cur) => (cur === msg ? null : cur)), 1800);
                } catch {
                  // ignore
                }
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <Copy className="size-3.5 text-slate-500" /> 复制纯文本
            </button>
            <button
              type="button"
              onClick={async () => {
                setShareMenuOpen(false);
                const md = title.trim() ? `# ${title.trim()}\n\n${content.trim()}` : content.trim();
                try {
                  await navigator.clipboard.writeText(md);
                  const msg = '已复制 Markdown';
                  setPinToast(msg);
                  window.setTimeout(() => setPinToast((cur) => (cur === msg ? null : cur)), 1800);
                } catch {
                  // ignore
                }
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <FileText className="size-3.5 text-slate-500" /> 复制 Markdown
            </button>
          </div>,
          document.body
        )}

      {pinToast && (
        <div className="pointer-events-none fixed bottom-14 left-1/2 -translate-x-1/2 z-[1100] rounded-full bg-slate-900/90 dark:bg-slate-100 text-white dark:text-slate-900 px-3.5 py-1.5 text-[11px] font-medium shadow-lg animate-pop whitespace-nowrap">
          {pinToast}
        </div>
      )}
    </div>
  );
};
