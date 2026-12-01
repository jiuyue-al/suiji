import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  ChevronDown,
  ChevronUp,
  MoreHorizontal,
  Check,
  ChevronsDownUp,
  ChevronsUpDown,
  Hash,
  Plus,
  Search,
  X,
  Sparkles,
  Network,
  PenTool,
  LayoutTemplate,
  Kanban,
  GanttChart,
  Calendar,
  Wand2,
  CheckSquare,
  Copy,
  Trash2,
  Loader2,
  Share2,
  Image as ImageIcon,
  Download,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Highlighter,
  Code,
  RemoveFormatting,
  Scissors,
  ClipboardPaste,
  Mic,
  MicOff,
  GitBranch,
  ArrowLeft,
  Pin,
  PinOff,
  GripHorizontal,
  IndentIncrease,
  IndentDecrease,
  SlidersHorizontal,
  Sun,
  Moon,
  Settings,
  Feather,
  ListFilter,
  Briefcase,
  ScanLine,
} from 'lucide-react';
import { useDeviceMode } from '../utils/platform';
import { BlockBgColor, HeadingLevel, OutlineNode } from '../types';
import { DEFAULT_AI_PROVIDERS, useWorkspaceStore } from '../store/useWorkspaceStore';
import { resolveFontFamilyStack } from '../utils/fonts';
import {
  applyHighlightToSelection,
  clearAllFormatFromSelection,
  removeHighlightFromSelection,
} from '../utils/inlineFormat';
import {
  readSavedVoicePos,
  resolveVoicePixelPos,
  saveVoicePos,
  toVoiceSavedPos,
  type VoiceSavedPos,
} from './GlobalVoiceButton';
import {
  countStats,
  createNode,
  extractTags,
  findNode,
  findNodePath,
  flattenVisibleNodes,
  stripHtml,
} from '../utils/tree';
import { createDocumentFromImport, exportToHtml, parseMarkdown } from '../utils/importExport';
import { callAIChat, normalizeBaseUrl, resolveSpeechCapability } from '../utils/aiClient';
import { blobToWav16kBase64, float32ToWav16kBase64 } from '../utils/audioWav';
import { appendTextToHtmlInput } from '../utils/useVoiceInput';
import {
  getVoiceAutoProofread,
  proofreadVoiceSentence,
  quickCleanChineseSpeech,
  smartOrganizeSpokenText,
} from '../utils/voiceProofread';
import { OutlineItem } from './OutlineItem';
import { FloatingFormatBar } from './FloatingFormatBar';
import { AnchoredMenu } from './AnchoredMenu';
import { DocSettingsPopover, pageBgStyle } from './DocSettingsPopover';
import { OutlineNavigator } from './OutlineNavigator';
import { useMirroredTile } from '../utils/mirrorTile';
import { CloverAIIcon } from './CloverAIIcon';
import { confirmDialog } from './ConfirmDialog';
import { compressImageBySetting } from '../utils/imageCompress';
import { ThemedSelect } from './ThemedSelect';
import { openInAppSpotlight } from '../utils/spotlightExecutor';
import { openMobileScanner } from '../utils/documentScanner';

const BATCH_COLORS: { id: BlockBgColor; dot: string }[] = [
  { id: 'none', dot: '#ffffff' },
  { id: 'yellow', dot: '#efe4c6' },
  { id: 'blue', dot: '#d4e2ef' },
  { id: 'green', dot: '#cfe3d7' },
  { id: 'pink', dot: '#ebd4d8' },
  { id: 'purple', dot: '#dfd7ec' },
  { id: 'gray', dot: '#e3e1dc' },
];

const CTX_TEXT_COLORS = [
  { label: '默认', value: '' },
  { label: '陶土红', value: '#b56565' },
  { label: '暖杏橘', value: '#b88255' },
  { label: '鼠尾草绿', value: '#56826c' },
  { label: '雾霾蓝', value: '#567899' },
  { label: '烟熏紫', value: '#7a6999' },
];

const CTX_HIGHLIGHT_COLORS = [
  { label: '无高亮', value: 'transparent' },
  { label: '暖米黄', value: '#f5ecc8' },
  { label: '浅雾绿', value: '#d9ece2' },
  { label: '浅雾蓝', value: '#dae7f3' },
  { label: '干枯粉', value: '#f2dfe3' },
  { label: '香芋紫', value: '#e7e0f2' },
];

export const OutlineEditor: React.FC = () => {
  const {
    folders,
    documents,
    activeDocumentId,
    zoomNodeId,
    selectedNodeIds,
    setZoomNodeId,
    setSelectedNodeIds,
    clearSelectedNodes,
    renameDocument,
    searchQuery,
    setSearchQuery,
    activeTag,
    setActiveTag,
    toggleCollapseAll,
    updateNodes,
    focusedNodeId,
    setFocusedNodeId,
    updateNodeContent,
    tidyActiveDocument,
    batchUpdateNodes,
    batchDeleteNodes,
    settings,
    updateSettings,
    theme,
    toggleTheme,
    setSettingsOpen,
    categories,
    addCategory,
    updateDocumentPatch,
    setViewMode,
    setMainView,
    setSidebarFilter,
    navigateTabToFolder,
    setShareDocId,
    setAiModalOpen,
    aiAssistantOpen,
    setAiAssistantOpen,
    indentNode,
    outdentNode,
    insertSiblingAfter,
    updateNodePatch,
  } = useWorkspaceStore();

  const deviceMode = useDeviceMode();
  const isMobile = deviceMode === 'mobile';
  const isTablet = deviceMode === 'tablet';
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [foldMenuOpen, setFoldMenuOpen] = useState(false);
  const [quickSettingsOpen, setQuickSettingsOpen] = useState(false);
  const [mobileBarMoreOpen, setMobileBarMoreOpen] = useState(false);
  const [mobileBarCollapsed, setMobileBarCollapsed] = useState(false);
  const [voiceActionMenuOpen, setVoiceActionMenuOpen] = useState(false);
  const [touchLayerNavPos, setTouchLayerNavPos] = useState<{ x: number; y: number } | null>(null);
  const touchLayerNavElRef = useRef<HTMLDivElement>(null);
  const touchLayerDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    curX: number;
    curY: number;
    moved: boolean;
  } | null>(null);
  const voiceLongPressTimerRef = useRef<number | null>(null);
  const voiceLongPressFiredRef = useRef(false);

  const containerRef = useRef<HTMLDivElement>(null);
  // Remember scroll position per zoom level WITHIN the same document; reset when switching to another doc!
  const scrollMemoryRef = useRef<Record<string, number>>({});
  const lastDocIdRef = useRef<string | null>(null);
  const lastZoomKeyRef = useRef<string>('__root__');

  // Connected-tree quick hierarchy picker (Tab when not editing / Alt+J / toolbar button)
  const [layerPickerOpen, setLayerPickerOpen] = useState(false);
  const [addingTag, setAddingTag] = useState(false);
  const [newTagText, setNewTagText] = useState('');
  const [tagCtxMenu, setTagCtxMenu] = useState<{ tag: string; x: number; y: number } | null>(null);
  const [renamingTag, setRenamingTag] = useState<{ oldTag: string; value: string } | null>(null);
  const [layerPickerIdx, setLayerPickerIdx] = useState(0);
  const lastMouseRef = useRef<{ x: number; y: number }>({ x: 420, y: 180 });
  const [layerNavPinned, setLayerNavPinned] = useState<boolean>(() => {
    try {
      return localStorage.getItem('suiji-layer-nav-pinned') === '1';
    } catch {
      return false;
    }
  });
  const [layerNavPos, setLayerNavPos] = useState<{ x: number; y: number }>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('suiji-layer-nav-pos') || 'null');
      if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') return saved;
    } catch {
      // ignore
    }
    return { x: 260, y: 110 };
  });
  const [layerNavSize, setLayerNavSize] = useState<{ w: number; h: number }>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('suiji-layer-nav-size') || 'null');
      if (saved && typeof saved.w === 'number' && typeof saved.h === 'number') return saved;
    } catch {
      // ignore
    }
    return { w: 580, h: 250 };
  });
  const layerNavElRef = useRef<HTMLDivElement>(null);
  const layerNavPosRef = useRef(layerNavPos);
  layerNavPosRef.current = layerNavPos;
  const layerNavSizeRef = useRef(layerNavSize);
  layerNavSizeRef.current = layerNavSize;

  const layerNavDragRef = useRef<{
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    curX: number;
    curY: number;
    curW: number;
    curH: number;
  } | null>(null);

  const openLayerPickerAt = (cx?: number, cy?: number) => {
    setLayerPickerIdx(0);
    if (!layerNavPinned) {
      const mx = cx ?? lastMouseRef.current.x;
      const my = cy ?? lastMouseRef.current.y;
      const w = layerNavSizeRef.current.w;
      const h = layerNavSizeRef.current.h;
      const nx = Math.max(12, Math.min(window.innerWidth - w - 12, mx - Math.round(w * 0.35)));
      const ny = Math.max(54, Math.min(window.innerHeight - h - 12, my + 14));
      setLayerNavPos({ x: nx, y: ny });
    }
    setLayerPickerOpen(true);
  };

  useEffect(() => {
    const trackMouse = (e: MouseEvent) => {
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
      const d = layerNavDragRef.current;
      const el = layerNavElRef.current;
      if (!d || !el) return;
      if (d.mode === 'move') {
        const nx = Math.max(8, Math.min(window.innerWidth - 160, d.origX + (e.clientX - d.startX)));
        const ny = Math.max(44, Math.min(window.innerHeight - 80, d.origY + (e.clientY - d.startY)));
        d.curX = nx;
        d.curY = ny;
        // Direct DOM update at 60fps — zero React re-renders while dragging!
        el.style.left = `${nx}px`;
        el.style.top = `${ny}px`;
      } else {
        const nw = Math.max(340, Math.min(window.innerWidth - d.origX - 12, d.origW + (e.clientX - d.startX)));
        const nh = Math.max(170, Math.min(window.innerHeight - d.origY - 12, d.origH + (e.clientY - d.startY)));
        d.curW = nw;
        d.curH = nh;
        el.style.width = `${nw}px`;
        el.style.height = `${nh}px`;
      }
    };
    const endDrag = () => {
      const d = layerNavDragRef.current;
      if (!d) return;
      layerNavDragRef.current = null;
      if (d.mode === 'move') {
        setLayerNavPos({ x: d.curX, y: d.curY });
        try {
          localStorage.setItem('suiji-layer-nav-pos', JSON.stringify({ x: d.curX, y: d.curY }));
        } catch {
          // ignore
        }
      } else {
        setLayerNavSize({ w: d.curW, h: d.curH });
        try {
          localStorage.setItem('suiji-layer-nav-size', JSON.stringify({ w: d.curW, h: d.curH }));
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('mousemove', trackMouse);
    window.addEventListener('mouseup', endDrag);
    return () => {
      window.removeEventListener('mousemove', trackMouse);
      window.removeEventListener('mouseup', endDrag);
    };
  }, []);

  // Floating circular voice input button state
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceSec, setVoiceSec] = useState(0);
  const [voiceInterim, setVoiceInterim] = useState('');
  const [voiceBtnPos, setVoiceBtnPos] = useState<VoiceSavedPos | null>(readSavedVoicePos);
  const [, setVoiceViewportTick] = useState(0);
  const voiceBtnWrapRef = useRef<HTMLDivElement>(null);

  // Sync position with GlobalVoiceButton & always keep inside visible viewport when window resizes
  useEffect(() => {
    const onSync = (e: Event) => {
      const detail = (e as CustomEvent<VoiceSavedPos | null>).detail ?? null;
      setVoiceBtnPos(detail);
    };
    const onResize = () => setVoiceViewportTick((t) => t + 1);
    window.addEventListener('suiji:voice-pos-sync', onSync);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('suiji:voice-pos-sync', onSync);
      window.removeEventListener('resize', onResize);
    };
  }, []);
  const voiceBtnDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    curX: number;
    curY: number;
    moved: boolean;
  } | null>(null);
  const voiceBtnDidDragRef = useRef(false);
  // Track the last clicked/focused <input> or <textarea> anywhere in the app (e.g. AI Assistant input, doc title, search)
  // so clicking the floating Mic button types right into whichever panel the user clicked!
  const lastFocusedInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t) return;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) {
        if (t.type !== 'color' && t.type !== 'checkbox' && t.type !== 'radio' && t.type !== 'range') {
          lastFocusedInputRef.current = t;
        }
      } else if (t.closest('.outline-editable')) {
        lastFocusedInputRef.current = null;
      }
    };
    window.addEventListener('focusin', onFocusIn, true);
    return () => window.removeEventListener('focusin', onFocusIn, true);
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = voiceBtnDragRef.current;
      if (!d) return;
      if (e.buttons === 0) {
        voiceBtnDragRef.current = null;
        return;
      }
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (!d.moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
        d.moved = true;
        voiceBtnDidDragRef.current = true;
      }
      if (!d.moved) return;
      const nx = Math.max(12, Math.min(window.innerWidth - 52, d.origX + dx));
      const ny = Math.max(52, Math.min(window.innerHeight - 52, d.origY + dy));
      d.curX = nx;
      d.curY = ny;
      const el = voiceBtnWrapRef.current;
      if (el) {
        el.style.left = `${nx}px`;
        el.style.top = `${ny}px`;
        el.style.right = 'auto';
        el.style.bottom = 'auto';
      }
    };
    const onUp = () => {
      const d = voiceBtnDragRef.current;
      if (!d) return;
      voiceBtnDragRef.current = null;
      if (d.moved) {
        const elevated = useWorkspaceStore.getState().viewMode === 'split';
        const aiOpen = useWorkspaceStore.getState().aiAssistantOpen;
        const next = toVoiceSavedPos(d.curX, d.curY, aiOpen, elevated);
        if (!next && voiceBtnWrapRef.current) {
          voiceBtnWrapRef.current.style.left = '';
          voiceBtnWrapRef.current.style.top = '';
          voiceBtnWrapRef.current.style.right = '';
          voiceBtnWrapRef.current.style.bottom = '';
        }
        setVoiceBtnPos(next);
        saveVoicePos(next);
      }
      setTimeout(() => {
        voiceBtnDidDragRef.current = false;
      }, 60);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);
  const voiceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const voiceRecRef = useRef<{ stop: () => void } | null>(null);
  const voiceOffSpeechRef = useRef<(() => void) | null>(null);
  const voiceMediaRecRef = useRef<MediaRecorder | null>(null);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceChunksRef = useRef<BlobPart[]>([]);
  const voiceHadSpeechRef = useRef(false);
  // 实时听写的草稿节点 + 打字机队列（全部内容都进同一个节点）
  const voiceDraftRef = useRef<{ nodeId: string | null; text: string; queue: string; typing: boolean; dirty: number }>({
    nodeId: null,
    text: '',
    queue: '',
    typing: false,
    dirty: 0,
  });
  const [voiceConfirm, setVoiceConfirm] = useState<{ nodeId: string | null; text: string } | null>(null);

  // ── 语音输入设置：引擎 / 实时模式 / 自动整理层级 / 麦克风 ──
  const [voiceMenu, setVoiceMenu] = useState<{ x: number; y: number } | null>(null);
  const [voiceLiveMode, setVoiceLiveMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('suiji-voice-live') !== '0';
    } catch {
      return true;
    }
  });
  const [voiceAutoOutline, setVoiceAutoOutline] = useState<boolean>(() => {
    try {
      return localStorage.getItem('suiji-voice-auto-outline') === '1';
    } catch {
      return false;
    }
  });
  const [voiceMicId, setVoiceMicId] = useState<string>(() => {
    try {
      return localStorage.getItem('suiji-voice-mic') || '';
    } catch {
      return '';
    }
  });
  const [voiceMics, setVoiceMics] = useState<MediaDeviceInfo[]>([]);
  const [voiceEngine, setVoiceEngine] = useState<'whisper' | 'system' | 'api'>('whisper');
  const [voiceSize, setVoiceSize] = useState<string>('small');
  const [voicePending, setVoicePending] = useState(0);
  const [voiceOrganizing, setVoiceOrganizing] = useState(false);
  const [imageDragOver, setImageDragOver] = useState(false);

  const liveRef = useRef<{
    ctx: AudioContext | null;
    stream: MediaStream | null;
    proc: ScriptProcessorNode | null;
    chunks: Float32Array[];
    lastVoiceAt: number;
    speaking: boolean;
    sessionTexts: string[];
    inFlight: number;
    previewing: boolean;
    lastPreviewAt: number;
    lastPreviewSamples: number;
    utteranceEpoch: number;
  }>({
    ctx: null,
    stream: null,
    proc: null,
    chunks: [],
    lastVoiceAt: 0,
    speaking: false,
    sessionTexts: [],
    inFlight: 0,
    previewing: false,
    lastPreviewAt: 0,
    lastPreviewSamples: 0,
    utteranceEpoch: 0,
  });
  const voiceCfgRef = useRef({ engine: voiceEngine, size: voiceSize, micId: voiceMicId });
  voiceCfgRef.current = { engine: voiceEngine, size: voiceSize, micId: voiceMicId };

  useEffect(() => {
    try {
      const e = localStorage.getItem('suiji-asr-engine');
      if (e === 'system' || e === 'api' || e === 'whisper') setVoiceEngine(e);
      setVoiceSize(localStorage.getItem('suiji-asr-size') || 'small');
    } catch {
      // ignore
    }
  }, []);

  const refreshVoiceMics = async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const devices = await navigator.mediaDevices.enumerateDevices();
      setVoiceMics(devices.filter((d) => d.kind === 'audioinput'));
    } catch {
      // ignore
    }
  };

  // Free cross-line text selection (like a normal document): see handleMouseMove
  const freeSelectRef = useRef(false);
  const selAnchorRef = useRef<{ node: Node; offset: number } | null>(null);

  const endFreeSelect = () => {
    if (!freeSelectRef.current) return;
    freeSelectRef.current = false;
    containerRef.current
      ?.querySelectorAll<HTMLElement>('.outline-editable[contenteditable="false"]')
      .forEach((el) => el.setAttribute('contenteditable', 'true'));
  };

  useEffect(() => {
    const up = () => endFreeSelect();
    window.addEventListener('mouseup', up);
    return () => window.removeEventListener('mouseup', up);
  }, []);
  const [marquee, setMarquee] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    active: boolean;
    startedInText: boolean;
    startNodeTop: number;
    startNodeBottom: number;
  } | null>(null);
  const [aiOrganizing, setAiOrganizing] = useState(false);
  const [aiPolishing, setAiPolishing] = useState(false);
  const [polishInstruction, setPolishInstruction] = useState('');
  const [quickCardOpenOverride, setQuickCardOpenOverride] = useState<boolean | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [addingCustomCat, setAddingCustomCat] = useState(false);
  const [customCatInput, setCustomCatInput] = useState('');
  const [mobileMetaExpanded, setMobileMetaExpanded] = useState(false);

  const activeNoteBg = useMemo(() => {
    const d = documents.find((x) => x.id === activeDocumentId);
    return d?.customBackground?.image ? d.customBackground : settings.globalNoteBackground;
  }, [documents, activeDocumentId, settings.globalNoteBackground]);
  const mirroredTileUrl = useMirroredTile(
    activeNoteBg?.image,
    activeNoteBg?.fitMode === 'tile' && Boolean(activeNoteBg?.mirrorTile)
  );
  const [selCtxMenu, setSelCtxMenu] = useState<{
    x: number;
    y: number;
    nodeIds: string[];
    rawText: string;
    hasTextSelection: boolean;
  } | null>(null);
  const savedRangeRef = useRef<Range | null>(null);

  const restoreSavedSelection = () => {
    const range = savedRangeRef.current;
    if (!range) return false;
    const sel = window.getSelection();
    if (!sel) return false;
    sel.removeAllRanges();
    sel.addRange(range);
    return true;
  };

  const syncEditableAfterExec = () => {
    const sel = window.getSelection();
    const anchor = sel?.anchorNode;
    const el = (anchor instanceof HTMLElement ? anchor : anchor?.parentElement)?.closest('.outline-editable') as HTMLElement | null;
    if (el) {
      el.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (document.activeElement) {
      document.activeElement.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };

  const runCtxFormat = (cmd: string, value?: string) => {
    restoreSavedSelection();
    if (cmd === 'hiliteColor') {
      const sel = window.getSelection();
      if (!value || value === 'transparent') {
        removeHighlightFromSelection(sel);
      } else {
        applyHighlightToSelection(sel, value);
      }
    } else if (cmd === 'removeFormat') {
      clearAllFormatFromSelection(window.getSelection());
    } else {
      document.execCommand(cmd, false, value);
    }
    syncEditableAfterExec();
    setSelCtxMenu(null);
  };

  const runCtxPaste = async () => {
    setSelCtxMenu(null);
    try {
      const text = await navigator.clipboard.readText();
      if (!text) return;
      restoreSavedSelection();
      document.execCommand('insertText', false, text);
      syncEditableAfterExec();
    } catch {
      flash('请使用 Ctrl+V 粘贴剪贴板内容');
    }
  };

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const doc = documents.find((d) => d.id === activeDocumentId);

  const visibleNodes = useMemo(
    () => (doc ? flattenVisibleNodes(doc.nodes, zoomNodeId) : []),
    [doc, zoomNodeId]
  );
  const visibleIds = useMemo(() => visibleNodes.map((n) => n.id), [visibleNodes]);

  const tags = useMemo(() => (doc ? extractTags(doc.nodes) : []), [doc]);
  const stats = useMemo(() => (doc ? countStats(doc.nodes) : null), [doc]);

  const presetMaxWidthPx =
    settings.editorWidth === 'narrow'
      ? 720
      : settings.editorWidth === 'wide'
      ? 1280
      : settings.editorWidth === 'full'
      ? undefined
      : 960;
  const resolvedEditorMaxWidthPx =
    settings.editorWidth === 'full'
      ? undefined
      : settings.editorMaxWidth && settings.editorMaxWidth >= 600
      ? settings.editorMaxWidth
      : presetMaxWidthPx;

  const fontFamilyStyle = resolveFontFamilyStack(settings.fontFamily);
  const fontWeightStyle =
    settings.fontWeight === 'bold' ? 600 : settings.fontWeight === 'medium' ? 500 : 400;

  const zoomPath = doc && zoomNodeId ? findNodePath(doc.nodes, zoomNodeId) : null;
  const zoomedNode = doc && zoomNodeId ? findNode(doc.nodes, zoomNodeId) : null;
  const displayNodes = doc ? (zoomedNode ? zoomedNode.children : doc.nodes) : [];

  // Live sync active document hierarchy with popped-out desktop LayerNav window (if open)
  const buildLayerNavSyncPayload = () => {
    const breadcrumb: Array<{ id: string | null; label: string }> = [
      { id: null, label: doc?.title || '无标题文档' },
      ...(zoomPath ?? []).map((n) => ({ id: n.id, label: stripHtml(n.content).trim() || '未命名节点' })),
    ];
    const children = displayNodes.map((n) => ({
      id: n.id,
      label: stripHtml(n.content).trim() || '（空节点）',
      childCount: n.children.length,
    }));
    return {
      docTitle: doc?.title || '无标题文档',
      isDark: theme === 'dark',
      breadcrumb,
      children,
    };
  };

  useEffect(() => {
    void window.electronAPI?.syncLayerNavState?.(buildLayerNavSyncPayload());
  }, [doc?.id, doc?.title, doc?.nodes, zoomNodeId, theme]);

  useEffect(() => {
    const offReq = window.electronAPI?.onLayerNavRequestSync?.(() => {
      void window.electronAPI?.syncLayerNavState?.(buildLayerNavSyncPayload());
    });
    const offSel = window.electronAPI?.onLayerNavSelect?.((payload) => {
      if (payload.focusOnly && payload.nodeId) {
        setFocusedNodeId(payload.nodeId);
        return;
      }
      setZoomNodeId(payload.nodeId);
    });
    return () => {
      if (offReq) offReq();
      if (offSel) offSel();
    };
  }, [doc?.id, doc?.nodes, zoomNodeId, theme]);

  // Scroll memory across zoom levels in the same doc; reset cleanly when switching documents
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !doc) return;
    if (lastDocIdRef.current !== activeDocumentId) {
      scrollMemoryRef.current = {};
      lastDocIdRef.current = activeDocumentId;
      lastZoomKeyRef.current = zoomNodeId ?? '__root__';
      el.scrollTop = 0;
      return;
    }
    const nextKey = zoomNodeId ?? '__root__';
    if (lastZoomKeyRef.current !== nextKey) {
      lastZoomKeyRef.current = nextKey;
      const savedTop = scrollMemoryRef.current[nextKey] ?? 0;
      const restore = () => {
        if (containerRef.current) containerRef.current.scrollTop = savedTop;
      };
      requestAnimationFrame(() => {
        restore();
        requestAnimationFrame(restore);
      });
    }
  }, [doc, activeDocumentId, zoomNodeId]);

  // Tab (when not typing inside text) or Alt+J opens visual node-chain hierarchy bar
  useEffect(() => {
    if (!doc) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const inEditable =
        Boolean(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable));
      if (layerPickerOpen) {
        if (e.key === 'Escape' || e.key === 'Tab') {
          e.preventDefault();
          setLayerPickerOpen(false);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          setLayerPickerIdx((i) => Math.min(Math.max(0, displayNodes.length - 1), i + 1));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setLayerPickerIdx((i) => Math.max(0, i - 1));
        } else if ((e.key === 'Enter' || e.key === 'ArrowRight') && displayNodes[layerPickerIdx]) {
          e.preventDefault();
          setZoomNodeId(displayNodes[layerPickerIdx].id);
          setLayerPickerIdx(0);
          if (e.key === 'Enter') setLayerPickerOpen(false);
        } else if ((e.key === 'Backspace' || e.key === 'ArrowLeft') && zoomPath && zoomPath.length > 0) {
          e.preventDefault();
          const parentId = zoomPath.length > 1 ? zoomPath[zoomPath.length - 2].id : null;
          setZoomNodeId(parentId);
          setLayerPickerIdx(0);
        }
        return;
      }
      if ((e.key === 'Tab' && !inEditable && !e.ctrlKey && !e.altKey) || (e.altKey && e.key.toLowerCase() === 'j')) {
        e.preventDefault();
        openLayerPickerAt();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doc, layerPickerOpen, layerPickerIdx, displayNodes, zoomPath, setZoomNodeId]);

  if (!doc) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
        <p className="text-sm">选择左侧文档，或新建一篇大纲开始记录</p>
      </div>
    );
  }

  // ══════════ 实时听写：逐字打字进「同一个」节点，不按句分行 ══════════
  /** 会话开始时确定一个草稿节点：优先用当前空节点，否则在其后新建一个 */
  const ensureVoiceDraftNode = (): string | null => {
    const state = useWorkspaceStore.getState();
    const freshDoc = state.documents.find((d) => d.id === activeDocumentId && !d.deleted) ?? doc;
    if (!freshDoc) return null;
    const anchor = state.focusedNodeId || focusedNodeId;
    if (anchor) {
      const target = findNode(freshDoc.nodes, anchor);
      if (target && !stripHtml(target.content || '').trim()) return anchor;
      const id = state.insertSiblingAfter(anchor, '');
      if (id) {
        setFocusedNodeId(id);
        return id;
      }
    }
    const node = createNode('');
    updateNodes([...freshDoc.nodes, node], true);
    setFocusedNodeId(node.id);
    return node.id;
  };

  /** 把光标精准放到指定节点文字的最末尾，防止语音写入后光标跳到开头 */
  const moveCaretToEndOfNode = (nodeId: string | null) => {
    if (!nodeId) return;
    requestAnimationFrame(() => {
      const el = containerRef.current?.querySelector<HTMLElement>(
        `[data-outline-node-id="${CSS.escape(nodeId)}"] .outline-editable`
      );
      if (!el) return;
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    });
  };

  /** 实时逐字预览：把未定稿的识别词直接以浅色显示在当前节点末尾，说完即替换为正式文字 */
  const renderVoiceInterimInNode = (interim: string) => {
    const cur = voiceDraftRef.current;
    if (!cur.nodeId) cur.nodeId = ensureVoiceDraftNode();
    if (!cur.nodeId) return;
    const clean = interim.trim();
    const base = cur.text;
    const sep = base && clean && !/[，。！？、；：,.!?;:\s]$/.test(base) ? ' ' : '';
    const html = clean
      ? `${base}${sep}<span style="opacity:0.52">${clean.replace(/</g, '&lt;')}</span>`
      : base;
    updateNodeContent(cur.nodeId, html);
    moveCaretToEndOfNode(cur.nodeId);
  };

  /** 打字机：把待写入队列按字符吐进同一个节点，且光标始终跟随在文字末尾 */
  const pumpTypewriter = () => {
    const s = voiceDraftRef.current;
    if (s.typing) return;
    s.typing = true;
    const tick = () => {
      const cur = voiceDraftRef.current;
      if (!cur.queue) {
        cur.typing = false;
        moveCaretToEndOfNode(cur.nodeId);
        return;
      }
      const take = Math.min(1, cur.queue.length);
      const chunk = cur.queue.slice(0, take);
      cur.queue = cur.queue.slice(take);
      cur.text += chunk;
      if (cur.nodeId) {
        updateNodeContent(cur.nodeId, cur.text);
        moveCaretToEndOfNode(cur.nodeId);
      }
      setTimeout(tick, 22);
    };
    setTimeout(tick, 12);
  };

  const appendVoiceText = (text: string) => {
    // Focus-aware routing: if the user clicked into another input/textarea (e.g. AI Assistant chat box or doc title),
    // write recognized speech directly into that focused box!
    const focusedInput = lastFocusedInputRef.current;
    if (focusedInput && document.contains(focusedInput) && focusedInput.offsetParent !== null) {
      appendTextToHtmlInput(focusedInput, text);
      return;
    }
    const s = voiceDraftRef.current;
    let clean = text.trim();
    if (!clean) return;
    if (!s.nodeId) s.nodeId = ensureVoiceDraftNode();
    const full = (s.text + s.queue).trimEnd();
    // 分段边界容易把词切断：去掉与上一段结尾重叠的部分
    const tail = full.slice(-12);
    for (let n = Math.min(tail.length, clean.length); n >= 3; n -= 1) {
      if (clean.startsWith(tail.slice(-n))) {
        clean = clean.slice(n).trim();
        break;
      }
    }
    if (!clean) return;
    const needsSpace = full.length > 0 && !/[，。！？、；：,.!?;:\s]$/.test(full);
    // 直接原地定稿写入（避免逐字延迟卡顿），光标紧跟文字末尾，与手机端丝滑听写一致
    s.text = `${full}${needsSpace ? ' ' : ''}${clean}`;
    s.queue = '';
    s.typing = false;
    if (s.nodeId) {
      updateNodeContent(s.nodeId, s.text);
      moveCaretToEndOfNode(s.nodeId);
    }
  };

  const waitTypewriterIdle = async (maxMs = 12000) => {
    const started = Date.now();
    while (Date.now() - started < maxMs) {
      const s = voiceDraftRef.current;
      if (!s.typing && !s.queue) return;
      await new Promise((r) => setTimeout(r, 60));
    }
  };

  // Insert dictated text into currently focused node (or append new node)
  // 注意：必须从 store 取「当前最新」节点内容——实时听写的回调是异步的，
  // 用渲染时闭包里的 doc 会把上一段刚写入的文字覆盖掉。
  const insertVoiceText = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const focusedInput = lastFocusedInputRef.current;
    if (focusedInput && document.contains(focusedInput) && focusedInput.offsetParent !== null) {
      appendTextToHtmlInput(focusedInput, clean);
      flash('已写入语音内容到当前选中输入框');
      return;
    }
    const state = useWorkspaceStore.getState();
    const freshDoc = state.documents.find((d) => d.id === activeDocumentId && !d.deleted) ?? doc;
    const targetId = state.focusedNodeId || focusedNodeId;
    if (freshDoc && targetId) {
      const target = findNode(freshDoc.nodes, targetId);
      if (target) {
        const cur = target.content || '';
        const sep = stripHtml(cur).trim() ? ' ' : '';
        updateNodeContent(targetId, `${cur}${sep}${clean}`);
        moveCaretToEndOfNode(targetId);
        flash('已写入语音内容到当前节点');
        return;
      }
    }
    if (!freshDoc) return;
    const newNode = createNode(clean);
    if (zoomedNode) {
      const clone = JSON.parse(JSON.stringify(freshDoc.nodes));
      const target = findNode(clone, zoomedNode.id);
      if (target) {
        target.children.push(newNode);
        updateNodes(clone, true);
        setFocusedNodeId(newNode.id);
      }
    } else {
      updateNodes([...freshDoc.nodes, newNode], true);
      setFocusedNodeId(newNode.id);
    }
    flash('已新增语音节点');
  };

  const stopQuickVoice = () => {
    try {
      voiceRecRef.current?.stop();
    } catch {
      // ignore
    }
    voiceRecRef.current = null;
    if (voiceOffSpeechRef.current) {
      voiceOffSpeechRef.current();
      voiceOffSpeechRef.current = null;
    }
    void window.electronAPI?.stopLiveSpeech?.();
    if (voiceTimerRef.current) {
      clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    if (voiceMediaRecRef.current && voiceMediaRecRef.current.state !== 'inactive') {
      voiceMediaRecRef.current.stop();
    }
    voiceStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    voiceStreamRef.current = null;
    setVoiceInterim('');
    setVoiceActive(false);
  };

  // ══════════ 实时听写（边说边出字） ══════════
  const teardownLive = () => {
    const st = liveRef.current;
    try {
      st.proc?.disconnect();
    } catch {
      // ignore
    }
    try {
      st.stream?.getTracks().forEach((t) => t.stop());
    } catch {
      // ignore
    }
    try {
      void st.ctx?.close();
    } catch {
      // ignore
    }
    st.ctx = null;
    st.stream = null;
    st.proc = null;
    st.chunks = [];
    st.speaking = false;
    if (voiceOffSpeechRef.current) {
      voiceOffSpeechRef.current();
      voiceOffSpeechRef.current = null;
    }
    void window.electronAPI?.stopLiveSpeech?.();
  };

  const transcribeSamples = async (samples: Float32Array, fast = true, prompt?: string): Promise<string> => {
    const { engine, size } = voiceCfgRef.current;
    if (!window.electronAPI) return '';
    const wavB64 = float32ToWav16kBase64(samples, 16000);
    if (engine === 'whisper') {
      if (!window.electronAPI.asrTranscribe) return '';
      const res = await window.electronAPI.asrTranscribe({ wavBase64: wavB64, lang: 'zh', size, fast, prompt });
      if (!res.ok) {
        if (!fast) {
          flash(
            res.needSetup
              ? '本地模型还没下载：到「AI 智能创建 → 语音/音频」点一次「下载本地模型」'
              : res.error || '本地识别失败'
          );
        }
        return '';
      }
      return (res.text || '').trim();
    }
    if (engine === 'api') {
      const providers = settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
      const prov = providers.find((p) => p.id === settings.activeProviderId) ?? providers[0];
      if (!prov?.apiKey?.trim() || !window.electronAPI.transcribeAudio) {
        flash('当前渠道没配 API Key，建议改用本地模型');
        return '';
      }
      const cap = resolveSpeechCapability(prov);
      if (!cap.supported) {
        flash(cap.reason || '当前渠道不支持语音转写');
        return '';
      }
      const res = await window.electronAPI.transcribeAudio({
        baseUrl: normalizeBaseUrl(prov.baseUrl),
        apiKey: prov.apiKey,
        model: cap.model || 'whisper-1',
        audioBase64: wavB64,
        fileName: 'live-segment.wav',
        language: 'zh',
        protocol: cap.protocol,
      });
      if (!res.ok) {
        flash(res.error || 'API 转写失败');
        return '';
      }
      return (res.text || '').trim();
    }
    return '';
  };

  const flushLiveSegment = async () => {
    const st = liveRef.current;
    if (st.inFlight > 2) return; // 识别跟不上就先不切，避免堆积
    const chunks = st.chunks;
    const total = chunks.reduce((a, c) => a + c.length, 0);
    if (total < 4000) return; // 不足 0.25s 不送
    const samples = new Float32Array(total);
    let off = 0;
    for (const c of chunks) {
      samples.set(c, off);
      off += c.length;
    }
    st.chunks = [];
    st.lastPreviewSamples = 0;
    st.utteranceEpoch += 1;
    st.inFlight += 1;
    setVoicePending((n) => n + 1);
    const ctxBefore = st.sessionTexts.slice(-2).join(' ').slice(-80);
    try {
      // 定稿使用高精度 beam_size=5 + 上下文提示，大幅降低同音错别字
      const rawText = await transcribeSamples(samples, false, ctxBefore);
      if (rawText) {
        const cleaned = quickCleanChineseSpeech(rawText);
        if (!cleaned) return;
        st.sessionTexts.push(cleaned);
        appendVoiceText(cleaned);
        setVoiceInterim('');
        // 后台自动检查这一句的同音错别字与语句通顺度，若有错自动原地无缝纠错
        if (getVoiceAutoProofread()) {
          void proofreadVoiceSentence(cleaned, ctxBefore).then((res) => {
            if (!res.changed || !res.text || res.text === cleaned) return;
            const focusedInput = lastFocusedInputRef.current;
            if (focusedInput && document.contains(focusedInput) && focusedInput.offsetParent !== null) {
              const curVal = focusedInput.value;
              const idx = curVal.lastIndexOf(cleaned);
              if (idx !== -1) {
                const nextVal = `${curVal.slice(0, idx)}${res.text}${curVal.slice(idx + cleaned.length)}`;
                const proto =
                  focusedInput instanceof HTMLTextAreaElement
                    ? HTMLTextAreaElement.prototype
                    : HTMLInputElement.prototype;
                const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
                if (setter) setter.call(focusedInput, nextVal);
                else focusedInput.value = nextVal;
                focusedInput.dispatchEvent(new Event('input', { bubbles: true }));
              }
              return;
            }
            const draft = voiceDraftRef.current;
            if (draft.nodeId && draft.text.includes(cleaned)) {
              const idx = draft.text.lastIndexOf(cleaned);
              draft.text = `${draft.text.slice(0, idx)}${res.text}${draft.text.slice(idx + cleaned.length)}`;
              updateNodeContent(draft.nodeId, draft.text);
              moveCaretToEndOfNode(draft.nodeId);
            }
          });
        }
      }
    } catch (err) {
      flash(`识别失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      st.inFlight -= 1;
      setVoicePending((n) => Math.max(0, n - 1));
    }
  };

  /** 滚动实时预览：每 ~360ms 对当前未说完的一句话做极速转写，边说边原地出字并自动修正 */
  const runRollingPreview = async () => {
    const st = liveRef.current;
    if (voiceCfgRef.current.engine !== 'whisper' || st.previewing || st.inFlight > 0) return;
    const snapshot = st.chunks.slice();
    const total = snapshot.reduce((a, c) => a + c.length, 0);
    if (total < 5600 || total - st.lastPreviewSamples < 3200) return;
    const epoch = st.utteranceEpoch;
    st.previewing = true;
    st.lastPreviewAt = performance.now();
    st.lastPreviewSamples = total;
    const samples = new Float32Array(total);
    let off = 0;
    for (const c of snapshot) {
      samples.set(c, off);
      off += c.length;
    }
    try {
      const text = await transcribeSamples(samples, true);
      if (text && st.utteranceEpoch === epoch && st.ctx) {
        setVoiceInterim(text);
        const focusedInput = lastFocusedInputRef.current;
        if (!(focusedInput && document.contains(focusedInput) && focusedInput.offsetParent !== null)) {
          renderVoiceInterimInNode(text);
        }
      }
    } finally {
      st.previewing = false;
    }
  };

  const startLiveDictation = async () => {
    const { micId } = voiceCfgRef.current;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: micId ? { deviceId: { exact: micId } } : true,
    });
    const ctx = new AudioContext({ sampleRate: 16000 });
    await ctx.resume().catch(() => {});
    const src = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const st = liveRef.current;
    st.ctx = ctx;
    st.stream = stream;
    st.proc = proc;
    st.chunks = [];
    st.speaking = false;
    st.sessionTexts = [];
    st.inFlight = 0;
    st.previewing = false;
    st.lastPreviewAt = 0;
    st.lastPreviewSamples = 0;
    st.utteranceEpoch += 1;
    st.lastVoiceAt = performance.now();
    // 本次听写统一写进同一个草稿节点（边说边逐字预览，停顿即锁定高精度文本）
    voiceDraftRef.current = { nodeId: ensureVoiceDraftNode(), text: '', queue: '', typing: false, dirty: 0 };
    setVoiceConfirm(null);
    moveCaretToEndOfNode(voiceDraftRef.current.nodeId);

    // 并行开启 Windows 原生实时逐字预览：说一个字节点末尾立刻浮现一个字，高精度转写回传后自动替换定稿
    if (window.electronAPI?.startLiveSpeech && window.electronAPI?.onSpeechEvent) {
      if (voiceOffSpeechRef.current) voiceOffSpeechRef.current();
      voiceOffSpeechRef.current = window.electronAPI.onSpeechEvent((ev) => {
        if (!liveRef.current.ctx) return;
        if (ev.type === 'interim' && ev.text.trim()) {
          setVoiceInterim(ev.text.trim());
          if (!voiceDraftRef.current.typing) {
            renderVoiceInterimInNode(ev.text.trim());
          }
        }
      });
      void window.electronAPI.startLiveSpeech({ lang: 'zh-CN' });
    }

    proc.onaudioprocess = (ev) => {
      const input = ev.inputBuffer.getChannelData(0);
      let sum = 0;
      for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
      const rms = Math.sqrt(sum / input.length);
      const now = performance.now();
      const loud = rms > 0.011;
      if (loud) {
        st.speaking = true;
        st.lastVoiceAt = now;
      }
      if (st.speaking || loud) st.chunks.push(new Float32Array(input));
      const silentFor = now - st.lastVoiceAt;
      const totalSamples = st.chunks.reduce((a, c) => a + c.length, 0);
      const buffered = totalSamples / 16000;
      // 停顿 > 0.48s 或连续 5.5s 立即定稿；说话中每 0.36s 滚动刷新实时预览，实现“说什么出什么”的丝滑体验
      if ((st.speaking && silentFor > 480 && buffered > 0.35) || buffered > 5.5) {
        st.speaking = silentFor < 520;
        void flushLiveSegment();
      } else if (
        st.speaking &&
        voiceCfgRef.current.engine === 'whisper' &&
        !st.previewing &&
        st.inFlight === 0 &&
        buffered >= 0.35 &&
        now - st.lastPreviewAt > 360 &&
        totalSamples - st.lastPreviewSamples >= 3200
      ) {
        void runRollingPreview();
      }
    };
    src.connect(proc);
    proc.connect(ctx.destination);
    setVoiceActive(true);
    setVoiceSec(0);
    setVoiceInterim('');
    voiceTimerRef.current = setInterval(() => setVoiceSec((s) => s + 1), 1000);
    flash('实时听写中：边说边出字，再点一次麦克风结束');
  };

  /** 把某个节点原地替换成一组结构化节点（AI 排版用） */
  const replaceNodeWith = (nodeId: string, nodes: OutlineNode[]) => {
    const state = useWorkspaceStore.getState();
    const freshDoc = state.documents.find((d) => d.id === activeDocumentId && !d.deleted) ?? doc;
    if (!freshDoc || nodes.length === 0) return;
    const clone: OutlineNode[] = JSON.parse(JSON.stringify(freshDoc.nodes));
    const walk = (list: OutlineNode[]): boolean => {
      for (let i = 0; i < list.length; i += 1) {
        if (list[i].id === nodeId) {
          list.splice(i, 1, ...nodes);
          return true;
        }
        if (walk(list[i].children)) return true;
      }
      return false;
    };
    if (walk(clone)) updateNodes(clone, true);
  };

  const autoOutlineFromVoice = async (texts: string[], draftNodeId?: string | null) => {
    const providers = settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
    const prov = providers.find((p) => p.id === settings.activeProviderId) ?? providers[0];
    if (!prov?.apiKey?.trim()) {
      flash('AI 智能排版需要配好一个对话渠道的 API Key');
      return;
    }
    const raw = texts.join('\n').trim();
    if (raw.length < 12) return;
    flash(`正在用 ${prov.name} 排布主题层级…`);
    try {
      const md = await callAIChat(
        { baseUrl: prov.baseUrl, apiKey: prov.apiKey, activeModel: prov.activeModel },
        [
          {
            role: 'system',
            content:
              '你是中文大纲整理专家。把下面这段口语听写整理成层级清晰的大纲：最多 3 层，一级是主题、二级是要点、三级是细节；合并重复、去掉口水词，保留全部事实，不编造。只输出 Markdown 列表，用 "- " 开头，子级缩进 2 个空格，不要任何解释。',
          },
          { role: 'user', content: raw.slice(0, 8000) },
        ],
        { temperature: 0.3 }
      );
      const parsed = parseMarkdown(md, doc?.title || '语音记录');
      if (!doc) return;
      if (draftNodeId) {
        replaceNodeWith(draftNodeId, parsed.nodes);
        flash('已按口述内容排布成大纲层级（Ctrl+Z 可还原原文）');
        return;
      }
      const isBlank = doc.nodes.length === 1 && !stripHtml(doc.nodes[0].content).trim();
      if (isBlank) {
        updateNodes(parsed.nodes, true);
      } else {
        const wrapper = createNode(
          `语音记录 · ${new Date().toLocaleString('zh-CN', { hour12: false })}`
        );
        wrapper.children = parsed.nodes;
        updateNodes([...doc.nodes, wrapper], true);
      }
      flash('已按口述内容整理成大纲层级（Ctrl+Z 可撤销）');
    } catch (err) {
      flash(`排版失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const stopLiveDictation = async () => {
    const st = liveRef.current;
    if (voiceTimerRef.current) {
      clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    await flushLiveSegment();
    teardownLive();
    setVoiceActive(false);
    setVoiceSec(0);
    setVoiceInterim('');
    for (let i = 0; i < 80 && liveRef.current.inFlight > 0; i++) {
      await new Promise((r) => setTimeout(r, 150));
    }
    await waitTypewriterIdle();
    const texts = st.sessionTexts.slice();
    const draft = { nodeId: voiceDraftRef.current.nodeId, text: voiceDraftRef.current.text };
    setVoicePending(0);
    if (draft.text.trim().length < 2) return;
    if (voiceAutoOutline && texts.join('').length > 12) {
      await autoOutlineFromVoice(texts, draft.nodeId);
      return;
    }
    // 听写结束后自动执行「智能整理」：去口水词、修正错别字与口误自纠，理顺表达（Ctrl+Z 可还原）
    if (getVoiceAutoProofread() && draft.text.trim().length >= 8 && draft.nodeId) {
      setVoiceOrganizing(true);
      try {
        const res = await smartOrganizeSpokenText(draft.text);
        if (res.changed && res.text && res.text !== draft.text) {
          draft.text = res.text;
          voiceDraftRef.current.text = res.text;
          updateNodeContent(draft.nodeId, res.text);
          moveCaretToEndOfNode(draft.nodeId);
          flash('✨ 已智能整理口语表达并校对错别字（Ctrl+Z 可还原）');
        }
      } finally {
        setVoiceOrganizing(false);
      }
    }
    // 交给用户确认是否进一步 AI 智能排布为多级大纲
    setVoiceConfirm(draft);
  };

  /** 读取全局「转写引擎」偏好（与 AI 智能创建 → 语音/音频 面板共用同一份设置） */
  const readAsrEnginePref = (): 'whisper' | 'system' | 'api' => {
    try {
      const v = localStorage.getItem('suiji-asr-engine');
      if (v === 'system' || v === 'api') return v;
    } catch {
      // ignore
    }
    return 'whisper';
  };

  const readAsrSizePref = (): string => {
    try {
      return localStorage.getItem('suiji-asr-size') || 'small';
    } catch {
      return 'small';
    }
  };

  const toggleQuickVoice = async () => {
    if (voiceActive) {
      if (liveRef.current.ctx) {
        await stopLiveDictation();
        return;
      }
      stopQuickVoice();
      return;
    }
    const engine = voiceEngine;
    try {
      if (voiceLiveMode && engine !== 'system') {
        await startLiveDictation();
        return;
      }
      voiceChunksRef.current = [];
      voiceHadSpeechRef.current = false;
      setVoiceSec(0);
      setVoiceInterim('');

      // 1. 只有用户显式选「系统识别」时才用 Windows SAPI。
      //    旧版默认走它：机器上没装中文语音包时麦克风会亮，但一个字都不出。
      if (
        engine === 'system' &&
        window.electronAPI?.startLiveSpeech &&
        window.electronAPI?.onSpeechEvent
      ) {
        if (voiceOffSpeechRef.current) voiceOffSpeechRef.current();
        voiceOffSpeechRef.current = window.electronAPI.onSpeechEvent((ev) => {
          if (ev.type === 'interim') {
            setVoiceInterim(ev.text);
          } else if (ev.type === 'final' && ev.text.trim()) {
            voiceHadSpeechRef.current = true;
            setVoiceInterim('');
            insertVoiceText(ev.text);
          } else if (ev.type === 'ready') {
            flash('系统识别已就绪，请直接说话…');
          } else if (ev.type === 'error' && ev.text) {
            flash(`语音引擎提示：${ev.text}（多半是系统缺少中文语音包，建议切到「本地模型」）`);
          } else if (ev.type === 'stopped' && !voiceHadSpeechRef.current) {
            flash('系统识别没有听到内容：到「AI 智能创建 → 语音/音频」把引擎切成「本地模型」再试');
          }
        });
        const started = await window.electronAPI.startLiveSpeech({ lang: 'zh-CN' });
        if (started.ok) {
          voiceTimerRef.current = setInterval(() => setVoiceSec((s) => s + 1), 1000);
          setVoiceActive(true);
          return;
        }
        flash('系统识别启动失败，已改用本地模型录音…');
      }

      // 2. Fallback: MediaRecorder + Local WAV / Global API transcription
      if (!navigator.mediaDevices?.getUserMedia) {
        flash('当前环境不支持麦克风输入');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceStreamRef.current = stream;
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) voiceChunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        if (voiceHadSpeechRef.current) return;
        const blob = new Blob(voiceChunksRef.current, { type: mr.mimeType || 'audio/webm' });
        if (blob.size === 0) return;

        // 2a. 本地 faster-whisper（默认引擎，离线、无需 Key）
        if (engine === 'whisper') {
          if (!window.electronAPI?.asrTranscribe) {
            flash('本地转写仅在桌面客户端可用');
            return;
          }
          const size = readAsrSizePref();
          flash('正在用本地 faster-whisper 识别…');
          try {
            const wavB64 = await blobToWav16kBase64(blob);
            const res = await window.electronAPI.asrTranscribe({ wavBase64: wavB64, lang: 'zh', size });
            if (res.ok && res.text?.trim()) {
              setVoiceInterim('');
              insertVoiceText(res.text);
              return;
            }
            flash(
              res.needSetup
                ? '本地模型还没下载：到「AI 智能创建 → 语音/音频」点一次「下载本地模型」，之后就能离线听写'
                : res.error || '本地识别没有听清，请靠近麦克风重说一次'
            );
          } catch (err) {
            flash(`本地识别失败：${err instanceof Error ? err.message : String(err)}`);
          }
          return;
        }

        // 2b. 渠道 API：先判断渠道支不支持 /audio/transcriptions，避免再出现 404
        const providers = settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
        const activeProv = providers.find((p) => p.id === settings.activeProviderId) ?? providers[0];
        if (!activeProv?.apiKey?.trim() || !window.electronAPI?.transcribeAudio) {
          flash('当前渠道没有配置 API Key，建议改用「本地模型」');
          return;
        }
        const cap = resolveSpeechCapability(activeProv);
        if (!cap.supported) {
          flash(cap.reason || '当前渠道不支持语音转写，建议改用「本地模型」');
          return;
        }
        flash(`正在调用 ${activeProv.name} · ${cap.model || 'whisper-1'} 转写…`);
        const chatAudio = cap.protocol === 'chat-audio';
        const b64 = chatAudio
          ? await blobToWav16kBase64(blob)
          : await new Promise<string>((resolve) => {
              const r = new FileReader();
              r.onload = () => resolve(String(r.result || '').replace(/^data:[^;]+;base64,/, ''));
              r.readAsDataURL(blob);
            });
        const res = await window.electronAPI.transcribeAudio({
          baseUrl: normalizeBaseUrl(activeProv.baseUrl),
          apiKey: activeProv.apiKey,
          model: cap.model || 'whisper-1',
          audioBase64: b64,
          fileName: chatAudio ? 'quick-voice.wav' : 'quick-voice.webm',
          language: 'zh',
          protocol: cap.protocol,
        });
        if (res.ok && res.text) {
          setVoiceInterim('');
          insertVoiceText(res.text);
        } else {
          flash(res.error || '未识别到清晰人声，请靠近麦克风重试');
        }
      };
      mr.start(250);
      voiceMediaRecRef.current = mr;
      voiceTimerRef.current = setInterval(() => setVoiceSec((s) => s + 1), 1000);
      setVoiceActive(true);
      flash(
        engine === 'whisper'
          ? '正在录音…说完再点一次麦克风，会用本地模型转成文字'
          : '正在录音…说完再点一次麦克风结束'
      );
    } catch {
      flash('无法打开麦克风，请检查系统权限');
      stopQuickVoice();
    }
  };

  const handleAppendNode = () => {
    const newNode = createNode('');
    if (zoomedNode) {
      const clone = JSON.parse(JSON.stringify(doc.nodes));
      const target = findNode(clone, zoomedNode.id);
      if (target) {
        target.children.push(newNode);
        updateNodes(clone, true);
        setFocusedNodeId(newNode.id);
      }
    } else {
      updateNodes([...doc.nodes, newNode], true);
      setFocusedNodeId(newNode.id);
    }
  };

  // Free cross-line block lasso selection (Wolai style!):
  // - Dragging in margin/blank starts lasso immediately
  // - Dragging directly from text inside a node automatically upgrades to multi-node block selection once cursor crosses out of that row!
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    // 悬浮面板（节点层级导航等）位于编辑器容器内，点它不应触发框选/文本选择
    if (target.closest('[data-suiji-floating-panel]')) return;
    if (target.closest('button') || target.closest('input') || target.closest('select') || target.closest('textarea') || target.closest('iframe') || target.closest('video')) {
      return;
    }
    const editable = target.closest('.outline-editable') as HTMLElement | null;
    if (editable && !e.altKey) {
      if (selectedNodeIds.length > 0) clearSelectedNodes();
      const rowRect = editable.getBoundingClientRect();
      const caret = document.caretRangeFromPoint?.(e.clientX, e.clientY);
      selAnchorRef.current = caret ? { node: caret.startContainer, offset: caret.startOffset } : null;
      setMarquee({
        x1: e.clientX,
        y1: e.clientY,
        x2: e.clientX,
        y2: e.clientY,
        active: false,
        startedInText: true,
        startNodeTop: rowRect.top,
        startNodeBottom: rowRect.bottom,
      });
      return;
    }

    // Clear any lingering text selection when clicking blank space so the inline format bar dismisses cleanly
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) {
      sel.removeAllRanges();
    }
    if (document.activeElement instanceof HTMLElement && document.activeElement.isContentEditable) {
      document.activeElement.blur();
    }
    e.preventDefault();
    clearSelectedNodes();
    setMarquee({
      x1: e.clientX,
      y1: e.clientY,
      x2: e.clientX,
      y2: e.clientY,
      active: true,
      startedInText: false,
      startNodeTop: e.clientY,
      startNodeBottom: e.clientY,
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!marquee) return;
    let isActive = marquee.active;
    if (!isActive && marquee.startedInText) {
      // Dragging out of the starting row: switch to free native text selection that may span any
      // lines / nodes. Rows are made non-editable for the duration of the drag so the browser
      // doesn't confine the selection to a single editing host.
      const crossed =
        freeSelectRef.current ||
        e.clientY < marquee.startNodeTop - 4 ||
        e.clientY > marquee.startNodeBottom + 4;
      if (crossed && selAnchorRef.current) {
        if (!freeSelectRef.current) {
          freeSelectRef.current = true;
          containerRef.current
            ?.querySelectorAll<HTMLElement>('.outline-editable')
            .forEach((el) => el.setAttribute('contenteditable', 'false'));
          (document.activeElement as HTMLElement)?.blur?.();
        }
        const r = document.caretRangeFromPoint?.(e.clientX, e.clientY);
        const a = selAnchorRef.current;
        if (r) window.getSelection()?.setBaseAndExtent(a.node, a.offset, r.startContainer, r.startOffset);
        return;
      }
      return;
    }

    const next = { ...marquee, x2: e.clientX, y2: e.clientY, active: isActive };
    setMarquee(next);

    const minX = Math.min(next.x1, next.x2);
    const maxX = Math.max(next.x1, next.x2);
    const minY = Math.min(next.y1, next.y2);
    const maxY = Math.max(next.y1, next.y2);
    if (maxX - minX < 6 && maxY - minY < 6) return;

    const hits: string[] = [];
    containerRef.current?.querySelectorAll<HTMLElement>('[data-outline-node-id]').forEach((el) => {
      const r = el.getBoundingClientRect();
      // For vertical cross-row text drag, match by vertical band; for open-area lasso, match full box
      const verticalOverlap = r.bottom >= minY && r.top <= maxY;
      const horizontalOverlap = next.startedInText ? true : r.right >= minX && r.left <= maxX;
      if (verticalOverlap && horizontalOverlap) {
        const id = el.dataset.outlineNodeId;
        if (id) hits.push(id);
      }
    });
    setSelectedNodeIds(hits);
  };

  const handleMouseUp = () => {
    endFreeSelect();
    if (marquee) setMarquee(null);
  };

  const handleBatchCopy = () => {
    const idSet = new Set(selectedNodeIds);
    const lines = visibleNodes
      .filter((n) => idSet.has(n.id))
      .map((n) => `- ${stripHtml(n.content).trim()}`);
    navigator.clipboard.writeText(lines.join('\n'));
    flash(`已复制 ${lines.length} 个节点到剪贴板`);
  };

  const buildSelectedNodesForImage = (overrideIds?: string[]) => {
    const ids = overrideIds && overrideIds.length > 0 ? overrideIds : selectedNodeIds;
    const idSet = new Set(ids);
    return visibleNodes
      .filter((n) => idSet.has(n.id))
      .map((n) => ({ ...n, children: [] }));
  };

  const handleCopySelectionAsPng = async (copyOnly = true, overrideIds?: string[]) => {
    const targetIds = overrideIds ?? selCtxMenu?.nodeIds ?? selectedNodeIds;
    setSelCtxMenu(null);
    const picked = buildSelectedNodesForImage(targetIds);
    if (picked.length === 0) return;
    const html = exportToHtml(doc, { cardMode: true, selectedOnly: picked });
    if (window.electronAPI?.exportPng) {
      const res = await window.electronAPI.exportPng({
        defaultName: `${(doc.title || 'suiji-clip').replace(/[\\/:*?"<>|]/g, '_')}.png`,
        html,
        copyOnly,
        width: 720,
      });
      if (res.ok) {
        flash(copyOnly ? `已将选中的 ${picked.length} 项复制为 PNG 图片到剪贴板` : '已保存所选内容为 PNG 图片');
      } else if (!res.canceled) {
        flash(`生成图片失败：${res.error || '未知错误'}`);
      }
    } else {
      flash('当前环境不支持直接生成 PNG 剪贴板图片');
    }
  };

  const handleAIOrganize = async () => {
    const { aiConfig } = settings;
    if (!aiConfig.apiKey.trim()) {
      tidyActiveDocument();
      flash('已完成智能一键规整（在设置中填写 API Key 可启用深度 AI 重构）');
      return;
    }
    setAiOrganizing(true);
    try {
      const plainOutline = visibleNodes
        .map((n) => `- ${stripHtml(n.content).trim()}`)
        .filter((s) => s.length > 2)
        .join('\n');
      const md = await callAIChat(
        { baseUrl: aiConfig.baseUrl, apiKey: aiConfig.apiKey, activeModel: aiConfig.model },
        [
          {
            role: 'system',
            content:
              '你是专业大纲与思维导图整理助手。请把用户凌乱的笔记整理成逻辑清晰、层级分明（2-3层）的 Markdown 列表大纲，保留全部核心信息，只返回 Markdown 列表，不要多余解释。',
          },
          { role: 'user', content: `标题：${doc.title}\n\n原始笔记：\n${plainOutline}` },
        ],
        { temperature: 0.4 }
      );
      if (md.trim()) {
        const parsed = parseMarkdown(md, doc.title);
        updateNodes(parsed.nodes, true);
        flash('AI 智能整理完成（Ctrl+Z 可随时撤销）');
      }
    } catch {
      tidyActiveDocument();
      flash('API 暂不可用，已自动执行本地一键规整');
    } finally {
      setAiOrganizing(false);
    }
  };

  const handleAIPolish = async (instruction: string) => {
    const cleanInst = instruction.trim();
    if (!cleanInst) return;
    const providers = settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
    const activeProv = providers.find((p) => p.id === settings.activeProviderId) ?? providers[0];
    const apiKey = activeProv?.apiKey?.trim() || settings.aiConfig.apiKey?.trim();
    const baseUrl = activeProv?.baseUrl || settings.aiConfig.baseUrl;
    const model = activeProv?.activeModel || settings.aiConfig.model;
    if (!apiKey) {
      flash('请先在「设置 → AI 模型与 API」填写全局 API Key 后使用 AI 润色');
      return;
    }
    const plainOutline = visibleNodes
      .map((n) => `- ${stripHtml(n.content).trim()}`)
      .filter((s) => s.length > 2)
      .join('\n');
    if (!plainOutline.trim()) {
      flash('当前文档暂无正文内容，请先写一些内容再润色');
      return;
    }
    setAiPolishing(true);
    try {
      const md = await callAIChat(
        { baseUrl, apiKey, activeModel: model },
        [
          {
            role: 'system',
            content:
              '你是资深中文编辑与文稿润色专家。请严格按照用户的润色要求优化下方大纲文稿，保留原始核心事实与清晰层级结构，只返回优化后的 Markdown 列表大纲，不要附带任何解释。',
          },
          {
            role: 'user',
            content: `润色要求：${cleanInst}\n\n文档标题：${doc.title || '无标题文档'}\n\n原稿内容：\n${plainOutline}`,
          },
        ],
        { temperature: 0.5 }
      );
      if (md.trim()) {
        const parsed = parseMarkdown(md, doc.title);
        updateNodes(parsed.nodes, true);
        setPolishInstruction('');
        flash(`AI 润色完成（${activeProv?.name || '全局 API'} · Ctrl+Z 可撤销）`);
      }
    } catch (err) {
      flash(`AI 润色失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setAiPolishing(false);
    }
  };

  return (
    <div
      ref={containerRef}
      onScroll={(e) => {
        scrollMemoryRef.current[zoomNodeId ?? '__root__'] = e.currentTarget.scrollTop;
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onContextMenu={(e) => {
        const target = e.target as HTMLElement;
        if (target.closest('input') || target.closest('textarea') || target.closest('select')) return;
        const sel = window.getSelection();
        const rawText = sel?.toString().trim() ?? '';
        const hasTextSelection = Boolean(sel && !sel.isCollapsed && rawText.length > 0);
        savedRangeRef.current = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;

        let hitIds: string[] = [...selectedNodeIds];
        if (hitIds.length === 0 && hasTextSelection && sel && sel.rangeCount > 0) {
          const found: string[] = [];
          containerRef.current?.querySelectorAll<HTMLElement>('[data-outline-node-id]').forEach((el) => {
            try {
              if (sel.containsNode(el, true)) {
                const id = el.dataset.outlineNodeId;
                if (id) found.push(id);
              }
            } catch {
              // ignore detached node
            }
          });
          hitIds = found;
        }
        if (hitIds.length === 0) {
          const closestNode = target.closest<HTMLElement>('[data-outline-node-id]');
          if (closestNode?.dataset.outlineNodeId) {
            hitIds = [closestNode.dataset.outlineNodeId];
          }
        }
        if (hitIds.length > 0 || hasTextSelection) {
          e.preventDefault();
          setSelCtxMenu({ x: e.clientX, y: e.clientY, nodeIds: hitIds, rawText, hasTextSelection });
        }
      }}
      onDragOver={(e) => {
        if (Array.from(e.dataTransfer.types || []).includes('Files')) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          setImageDragOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setImageDragOver(false);
        }
      }}
      onDrop={(e) => {
        setImageDragOver(false);
        const files = Array.from(e.dataTransfer.files || []).filter(
          (f) => f.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(f.name)
        );
        if (files.length === 0) return;
        e.preventDefault();
        Promise.all(
          files.map(
            (file) =>
              new Promise<string | null>((resolve) => {
                const reader = new FileReader();
                reader.onload = async () => {
                  if (typeof reader.result !== 'string') {
                    resolve(null);
                    return;
                  }
                  const lvl = useWorkspaceStore.getState().settings.imageCompressLevel ?? 'lossless';
                  const { dataUrl } = await compressImageBySetting(reader.result, lvl);
                  resolve(dataUrl);
                };
                reader.onerror = () => resolve(null);
                reader.readAsDataURL(file);
              })
          )
        ).then((results) => {
          const valid = results.filter((u): u is string => Boolean(u));
          if (valid.length === 0) return;
          const state = useWorkspaceStore.getState();
          const freshDoc = state.documents.find((d) => d.id === activeDocumentId && !d.deleted) ?? doc;
          if (!freshDoc) return;
          const targetId = state.focusedNodeId || focusedNodeId;
          const target = targetId ? findNode(freshDoc.nodes, targetId) : null;
          if (target) {
            const existing =
              target.images && target.images.length > 0
                ? target.images
                : target.image
                ? [target.image]
                : [];
            const nextImgs = [...existing, ...valid];
            state.updateNodePatch(target.id, {
              image: nextImgs[0],
              images: nextImgs.length > 1 ? nextImgs : undefined,
            });
          } else {
            const newNode = createNode('');
            newNode.image = valid[0];
            if (valid.length > 1) newNode.images = valid;
            updateNodes([...freshDoc.nodes, newNode], true);
            setFocusedNodeId(newNode.id);
          }
          flash(`已拖入 ${valid.length} 张图片到文档`);
        });
      }}
      style={pageBgStyle(settings.pageBackground, theme === 'dark', settings.customBgColor)}
      className="relative flex-1 h-full overflow-y-auto bg-[var(--app-bg)]"
    >
      {imageDragOver && (
        <div className="pointer-events-none fixed inset-6 z-50 rounded-3xl border-2 border-dashed border-[var(--ui-accent)] bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center gap-2 text-[var(--ui-accent-text)] shadow-2xl">
          <ImageIcon className="w-8 h-8 text-[var(--ui-accent)]" />
          <div className="text-sm font-semibold">松手即可直接将图片插入文档</div>
          <div className="text-xs opacity-75">拖到具体行上可插到该节点，拖到空白处自动插入当前光标位置</div>
        </div>
      )}
      <FloatingFormatBar />
      {!isMobile && !zoomedNode && <OutlineNavigator nodes={doc.nodes} scrollRef={containerRef} />}

      {/* Note Custom Background Layer (Per-Note overrides Global) */}
      {activeNoteBg?.image && (() => {
        const bg = activeNoteBg;
        const opacity = bg.opacity ?? 0.34;
        const blurPx = bg.blur ?? 0;
        const isMirror = bg.fitMode === 'tile' && Boolean(bg.mirrorTile);
        const tilePx = (bg.tileScale ?? 180) * (isMirror ? 2 : 1);
        const tileSize =
          bg.adaptiveTile !== false
            ? `clamp(${Math.round(tilePx * 0.7)}px, ${(tilePx / 12).toFixed(1)}vw, ${Math.round(tilePx * 1.35)}px)`
            : `${tilePx}px`;
        return (
          <div className="sticky top-0 left-0 z-0 h-0 w-full pointer-events-none select-none">
            <div className="absolute inset-x-0 top-0 h-[100dvh] overflow-hidden">
              {bg.fitMode === 'tile' ? (
                <div
                  aria-hidden
                  style={{
                    backgroundImage: `url(${isMirror ? mirroredTileUrl || bg.image : bg.image})`,
                    backgroundRepeat: 'repeat',
                    backgroundPosition: 'center top',
                    backgroundSize: `${tileSize} auto`,
                    opacity,
                    filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
                    transform: blurPx > 0 ? 'scale(1.04)' : undefined,
                  }}
                  className="h-full w-full transition-[opacity,filter] duration-200"
                />
              ) : (
                <>
                  {bg.fitMode === 'blur-fill' && (
                    <img
                      src={bg.image}
                      alt=""
                      aria-hidden
                      style={{
                        opacity: Math.min(0.95, opacity * 1.05),
                        filter: `blur(${Math.max(24, blurPx + 24)}px) saturate(1.18)`,
                      }}
                      className="absolute inset-0 h-full w-full object-cover scale-115 will-change-transform"
                    />
                  )}
                  <img
                    src={bg.image}
                    alt=""
                    aria-hidden
                    style={{
                      opacity,
                      filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
                      transform: blurPx > 0 && bg.fitMode !== 'blur-fill' ? 'scale(1.04)' : undefined,
                    }}
                    className={`relative h-full w-full transition-[opacity,filter] duration-200 ${
                      bg.fitMode === 'stretch'
                        ? 'object-fill'
                        : bg.fitMode === 'blur-fill'
                          ? 'object-contain'
                          : 'object-cover object-center'
                    }`}
                  />
                </>
              )}
              {/* Subtle readability scrim matching Light/Dark mode */}
              <div className="absolute inset-0 bg-white/30 dark:bg-slate-950/45" />
            </div>
          </div>
        );
      })()}

      {/* Drag Lasso Selection Rectangle */}
      {marquee && marquee.active && (Math.abs(marquee.x2 - marquee.x1) > 5 || Math.abs(marquee.y2 - marquee.y1) > 5) && (
        <div
          style={{
            left: Math.min(marquee.x1, marquee.x2),
            top: Math.min(marquee.y1, marquee.y2),
            width: Math.abs(marquee.x2 - marquee.x1),
            height: Math.abs(marquee.y2 - marquee.y1),
          }}
          className="fixed z-40 pointer-events-none border border-blue-500 bg-blue-500/15 rounded-md"
        />
      )}

      {/* Post-dictation Smart Organize Floating Pill */}
      {voiceOrganizing && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2 text-xs font-medium shadow-2xl flex items-center gap-2 animate-pop">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400 dark:text-sky-600" />
          <span>✨ 智能整理中…</span>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-slate-900 text-white px-4 py-2 text-xs shadow-xl animate-pop">
          {toast}
        </div>
      )}

      {/* Floating Batch Toolbar when multiple nodes are selected */}
      {selectedNodeIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 backdrop-blur px-3.5 py-2 shadow-2xl text-xs animate-pop">
          <span className="font-semibold text-blue-600 dark:text-blue-400">
            已选 {selectedNodeIds.length} 项
          </span>
          <button
            type="button"
            onClick={() => setSelectedNodeIds(visibleIds)}
            className="rounded-lg px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-200"
          >
            全选 ({visibleIds.length})
          </button>
          <div className="w-px h-4 bg-slate-200 dark:bg-slate-700" />
          <div className="flex items-center gap-1">
            {BATCH_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                title="批量设置色块背景"
                onClick={() => batchUpdateNodes(selectedNodeIds, { blockBg: c.id })}
                className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-600"
                style={{ backgroundColor: c.dot }}
              />
            ))}
          </div>
          <div className="w-px h-4 bg-slate-200 dark:bg-slate-700" />
          <button
            type="button"
            onClick={() => batchUpdateNodes(selectedNodeIds, { completed: true })}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-emerald-50 text-emerald-600"
          >
            <CheckSquare className="w-3.5 h-3.5" /> 完成
          </button>
          <button
            type="button"
            onClick={handleBatchCopy}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
          >
            <Copy className="size-3.5" /> 复制文本
          </button>
          <button
            type="button"
            onClick={() => void handleCopySelectionAsPng(true)}
            title="将框选节点渲染为高清 PNG 并复制到剪贴板"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
          >
            <ImageIcon className="size-3.5" /> 复制为 PNG
          </button>
          <button
            type="button"
            onClick={() => batchDeleteNodes(selectedNodeIds)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-red-50 text-red-600"
          >
            <Trash2 className="w-3.5 h-3.5" /> 删除
          </button>
          <button
            type="button"
            onClick={clearSelectedNodes}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div
        style={{
          fontSize: `${settings.fontSize}px`,
          lineHeight: settings.lineHeight,
          fontFamily: fontFamilyStyle,
          fontWeight: fontWeightStyle,
          maxWidth: resolvedEditorMaxWidthPx ? `${resolvedEditorMaxWidthPx}px` : undefined,
        }}
        className="relative z-10 w-full mx-auto px-4 sm:px-10 py-5 sm:py-8 pb-36"
      >
        {/* Full Document Path Breadcrumb: 我的文档 > 文件夹 > 文档名 */}
        <div
          className={`mb-3 flex-wrap items-center gap-1.5 text-xs text-slate-400 ${
            settings.showBreadcrumb === false ? 'hidden' : 'flex'
          }`}
        >
          <button
            type="button"
            onClick={() => navigateTabToFolder('all')}
            className="hover:text-slate-700 dark:hover:text-slate-200 transition"
          >
            我的文档
          </button>
          {doc.folderId && folders.find((f) => f.id === doc.folderId) ? (
            <>
              <ChevronRight className="w-3.5 h-3.5" />
              <button
                type="button"
                onClick={() => navigateTabToFolder(doc.folderId!)}
                className="hover:text-slate-700 dark:hover:text-slate-200 font-medium transition"
              >
                {folders.find((f) => f.id === doc.folderId)?.name}
              </button>
            </>
          ) : (
            <>
              <ChevronRight className="w-3.5 h-3.5" />
              <button
                type="button"
                onClick={() => navigateTabToFolder('root')}
                className="hover:text-slate-700 dark:hover:text-slate-200 font-medium transition"
              >
                根目录文档
              </button>
            </>
          )}
          <ChevronRight className="w-3.5 h-3.5" />
          <button
            type="button"
            onClick={() => setZoomNodeId(null)}
            className="text-slate-700 dark:text-slate-200 font-medium truncate max-w-[240px]"
          >
            {doc.title || '无标题文档'}
          </button>
          {zoomPath &&
            zoomPath.map((item, idx) => (
              <React.Fragment key={item.id}>
                <ChevronRight className="w-3.5 h-3.5" />
                <button
                  type="button"
                  onClick={() => idx < zoomPath.length - 1 && setZoomNodeId(item.id)}
                  className={
                    idx === zoomPath.length - 1
                      ? 'font-semibold text-[var(--ui-accent-text)]'
                      : 'hover:text-[var(--ui-accent-text)]'
                  }
                >
                  {stripHtml(item.content).slice(0, 24) || '未命名节点'}
                </button>
              </React.Fragment>
            ))}
          {zoomedNode && (
            <button
              type="button"
              onClick={() => {
                const parentId = zoomPath && zoomPath.length > 1 ? zoomPath[zoomPath.length - 2].id : null;
                setZoomNodeId(parentId);
              }}
              title="返回上一层级（自动回到刚才浏览位置）"
              className="ml-2 inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            >
              <ArrowLeft className="w-3 h-3" /> 返回上层
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              if (layerPickerOpen) setLayerPickerOpen(false);
              else openLayerPickerAt(e.clientX, e.clientY);
            }}
            title={isMobile || isTablet ? '打开节点层级导航' : '打开节点层级导航（随鼠标位置出现，支持拖拽/缩放/固定，快捷键 Tab 或 Alt+J）'}
            className="ml-auto inline-flex items-center gap-1 rounded-md border border-slate-200/80 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/70 px-2 py-0.5 text-[11px] text-slate-500 hover:text-[var(--ui-accent-text)] hover:border-[var(--ui-accent-border)] hover:bg-[var(--ui-accent-soft)] transition"
          >
            <GitBranch className="w-3 h-3" /> {isMobile || isTablet ? '层级图' : '层级图 (Tab)'}
          </button>
        </div>

        {/* Title & Meta Strip */}
        {zoomedNode ? (
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50 mb-2">
            {stripHtml(zoomedNode.content) || '未命名节点'}
          </h1>
        ) : (
          <>
            <input
              type="text"
              value={doc.title}
              onChange={(e) => renameDocument(doc.id, e.target.value)}
              placeholder="输入文档标题..."
              className={`w-full bg-transparent font-bold tracking-tight text-slate-900 dark:text-slate-50 outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600 mb-2 ${
                settings.titleSize === 'sm' ? 'text-xl' : settings.titleSize === 'lg' ? 'text-4xl' : 'text-3xl'
              }`}
            />
            <div
              className={`${isMobile ? 'mb-2.5' : 'mb-4'} flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300 ${
                settings.showMetaBar === false ? 'hidden' : 'flex'
              }`}
            >
              <div className="relative" onMouseDown={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => {
                    setCatMenuOpen((v) => {
                      if (v) {
                        setAddingCustomCat(false);
                        setCustomCatInput('');
                      }
                      return !v;
                    });
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    doc.category
                      ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                      : 'border-slate-200/90 dark:border-slate-700 bg-white/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <span className="max-w-[96px] truncate">{doc.category || '+ 选择分类'}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${catMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {catMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => {
                        setCatMenuOpen(false);
                        setAddingCustomCat(false);
                        setCustomCatInput('');
                      }}
                    />
                    <div className="absolute left-0 top-full mt-1.5 z-40 min-w-[164px] max-h-72 overflow-y-auto rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 backdrop-blur-md p-1 shadow-xl animate-pop">
                      <button
                        type="button"
                        onClick={() => {
                          updateDocumentPatch(doc.id, { category: undefined });
                          setCatMenuOpen(false);
                          setAddingCustomCat(false);
                        }}
                        className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                          !doc.category
                            ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/70'
                        }`}
                      >
                        <span>不设分类</span>
                        {!doc.category && <Check className="w-3.5 h-3.5" />}
                      </button>
                      {categories.map((c) => {
                        const active = doc.category === c;
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() => {
                              updateDocumentPatch(doc.id, { category: c });
                              setCatMenuOpen(false);
                              setAddingCustomCat(false);
                            }}
                            className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                              active
                                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70'
                            }`}
                          >
                            <span className="truncate">{c}</span>
                            {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}

                      <div className="my-1 border-t border-slate-100 dark:border-slate-700/70" />
                      {addingCustomCat ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const clean = customCatInput.trim();
                            if (!clean) {
                              setAddingCustomCat(false);
                              return;
                            }
                            addCategory(clean);
                            updateDocumentPatch(doc.id, { category: clean });
                            setCustomCatInput('');
                            setAddingCustomCat(false);
                            setCatMenuOpen(false);
                          }}
                          className="flex items-center gap-1 px-1 py-1"
                        >
                          <input
                            autoFocus
                            type="text"
                            value={customCatInput}
                            onChange={(e) => setCustomCatInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                setAddingCustomCat(false);
                                setCustomCatInput('');
                              }
                            }}
                            placeholder="输入自定义分类..."
                            className="w-28 flex-1 min-w-0 rounded-lg border border-[var(--ui-accent-border)] bg-slate-50 dark:bg-slate-900 px-2 py-1 text-xs text-slate-800 dark:text-slate-100 outline-none"
                          />
                          <button
                            type="submit"
                            aria-label="确认添加分类"
                            className="size-6 shrink-0 rounded-lg bg-[var(--ui-accent)] text-white flex items-center justify-center active:scale-95 transition"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setAddingCustomCat(true);
                            setCustomCatInput('');
                          }}
                          className="w-full flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-[var(--ui-accent-text)] hover:bg-[var(--ui-accent-soft)] transition"
                        >
                          <Plus className="w-3.5 h-3.5 shrink-0" />
                          <span>自定义分类</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>

              {!isMobile && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const today = new Date().toISOString().slice(0, 10);
                      if (!doc.projectStatus || doc.projectStatus === 'none') {
                        updateDocumentPatch(doc.id, { projectStatus: 'idea', startDate: today, endDate: today });
                      }
                      setMainView('kanban');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 hover:border-slate-300 hover:text-slate-900 dark:hover:bg-slate-700 hover:shadow-xs transition"
                  >
                    <Kanban className="w-3.5 h-3.5" />
                    {doc.projectStatus && doc.projectStatus !== 'none' ? '已在项目看板中' : '加入项目看板'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      tidyActiveDocument();
                      flash('已一键规整空节点、格式与层级（Ctrl+Z 可撤销）');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 dark:border-slate-700 bg-slate-100/85 dark:bg-slate-800/85 text-slate-700 dark:text-slate-100 px-3 py-1.5 text-xs font-semibold hover:bg-[var(--ui-accent-soft)] hover:border-[var(--ui-accent-border)] hover:text-[var(--ui-accent-text)] hover:shadow-xs transition"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-[var(--ui-accent)]" /> 一键规整
                  </button>
                </>
              )}

              <button
                type="button"
                disabled={aiOrganizing}
                onClick={handleAIOrganize}
                className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-100 ${
                  isMobile ? 'px-2.5 py-1.5' : 'px-3 py-1.5'
                } text-xs font-semibold hover:bg-[var(--ui-accent-soft)] hover:border-[var(--ui-accent-border)] hover:text-[var(--ui-accent-text)] hover:shadow-xs disabled:opacity-50 transition`}
              >
                {aiOrganizing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--ui-accent)]" />
                ) : (
                  <CloverAIIcon className="w-3.5 h-3.5 text-[var(--ui-accent)]" />
                )}
                {isMobile ? 'AI 整理' : 'AI 智能整理'}
              </button>

              <button
                type="button"
                onClick={() => setShareDocId(doc.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border border-transparent hover:border-slate-300 dark:hover:border-slate-600 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 ${
                  isMobile ? 'px-2.5 py-1.5' : 'px-3 py-1.5'
                } text-xs font-semibold hover:bg-slate-200/90 hover:text-slate-900 dark:hover:bg-slate-700 hover:shadow-xs transition`}
              >
                <Share2 className="w-3.5 h-3.5" /> 分享
              </button>

              {isMobile && (
                <button
                  type="button"
                  onClick={() => setMobileMetaExpanded((v) => !v)}
                  className={`ml-auto inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    mobileMetaExpanded || searchQuery
                      ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                      : 'border-slate-200/90 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span>{mobileMetaExpanded ? '收起' : '更多'}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${mobileMetaExpanded ? 'rotate-180' : ''}`} />
                </button>
              )}

              {!isMobile && (
                <>
                  <label
                    title="导入 .suiji 分享包 / Markdown / OPML / TXT 到当前文档（也支持直接拖入窗口）"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-transparent hover:border-slate-300 dark:hover:border-slate-600 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-200/90 hover:text-slate-900 dark:hover:bg-slate-700 hover:shadow-xs cursor-pointer transition"
                  >
                    <Download className="w-3.5 h-3.5 rotate-180" /> 导入
                    <input
                      type="file"
                      accept=".suiji,.md,.markdown,.opml,.txt,.json"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file || !doc) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          const raw = String(reader.result || '');
                          let importedTitle = '';
                          let importedNodes: OutlineNode[] = [];
                          if (/\.suiji$/i.test(file.name) || raw.trim().startsWith('{"kind":"suiji-share')) {
                            try {
                              const parsed = JSON.parse(raw);
                              const firstDoc = Array.isArray(parsed.documents) ? parsed.documents[0] : null;
                              if (firstDoc && Array.isArray(firstDoc.nodes)) {
                                importedTitle = String(firstDoc.title || '');
                                importedNodes = firstDoc.nodes as OutlineNode[];
                              }
                            } catch {
                              // fallback below
                            }
                          }
                          if (importedNodes.length === 0) {
                            const extMatch = file.name.toLowerCase().match(/\.(opml|md|markdown|txt|json)$/);
                            const ext = extMatch ? (extMatch[1] === 'markdown' ? '.md' : `.${extMatch[1]}`) : '.md';
                            const created = createDocumentFromImport(file.name, ext, raw, doc.folderId ?? null);
                            importedTitle = created.title;
                            importedNodes = created.nodes;
                          }
                          if (importedNodes.length === 0) {
                            flash('未识别到可导入的笔记内容');
                            return;
                          }
                          const isBlankCurrent =
                            doc.nodes.length === 1 &&
                            !stripHtml(doc.nodes[0].content).trim() &&
                            doc.nodes[0].children.length === 0;
                          updateNodes(isBlankCurrent ? importedNodes : [...doc.nodes, ...importedNodes]);
                          if ((!doc.title || doc.title === '无标题文档') && importedTitle) {
                            renameDocument(doc.id, importedTitle);
                          }
                          flash(`已导入「${importedTitle || file.name}」到当前文档（Ctrl+Z 可撤回）`);
                        };
                        reader.readAsText(file);
                      }}
                    />
                  </label>

                  <span className="text-xs font-medium text-slate-400 ml-auto">
                    创建于 {new Date(doc.createdAt).toLocaleDateString('zh-CN')}
                  </span>
                </>
              )}
            </div>

            {/* Mobile Collapsible Secondary Actions Card */}
            {isMobile && mobileMetaExpanded && settings.showMetaBar !== false && (
              <div className="mb-3 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/85 dark:bg-slate-800/50 p-2.5 space-y-2.5 animate-pop">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const today = new Date().toISOString().slice(0, 10);
                      if (!doc.projectStatus || doc.projectStatus === 'none') {
                        updateDocumentPatch(doc.id, { projectStatus: 'idea', startDate: today, endDate: today });
                      }
                      setMainView('kanban');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2.5 py-1.5 text-xs font-semibold active:scale-95 transition"
                  >
                    <Kanban className="w-3.5 h-3.5" />
                    {doc.projectStatus && doc.projectStatus !== 'none' ? '已在看板' : '加入看板'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      tidyActiveDocument();
                      flash('已一键规整空节点、格式与层级');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-100 px-2.5 py-1.5 text-xs font-semibold active:scale-95 transition"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-[var(--ui-accent)]" /> 一键规整
                  </button>

                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2.5 py-1.5 text-xs font-semibold cursor-pointer active:scale-95 transition">
                    <Download className="w-3.5 h-3.5 rotate-180" /> 导入
                    <input
                      type="file"
                      accept=".suiji,.md,.markdown,.opml,.txt,.json"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file || !doc) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          const raw = String(reader.result || '');
                          let importedTitle = '';
                          let importedNodes: OutlineNode[] = [];
                          if (/\.suiji$/i.test(file.name) || raw.trim().startsWith('{"kind":"suiji-share')) {
                            try {
                              const parsed = JSON.parse(raw);
                              const firstDoc = Array.isArray(parsed.documents) ? parsed.documents[0] : null;
                              if (firstDoc && Array.isArray(firstDoc.nodes)) {
                                importedTitle = String(firstDoc.title || '');
                                importedNodes = firstDoc.nodes as OutlineNode[];
                              }
                            } catch {
                              // fallback below
                            }
                          }
                          if (importedNodes.length === 0) {
                            const extMatch = file.name.toLowerCase().match(/\.(opml|md|markdown|txt|json)$/);
                            const ext = extMatch ? (extMatch[1] === 'markdown' ? '.md' : `.${extMatch[1]}`) : '.md';
                            const created = createDocumentFromImport(file.name, ext, raw, doc.folderId ?? null);
                            importedTitle = created.title;
                            importedNodes = created.nodes;
                          }
                          if (importedNodes.length === 0) {
                            flash('未识别到可导入的笔记内容');
                            return;
                          }
                          const isBlankCurrent =
                            doc.nodes.length === 1 &&
                            !stripHtml(doc.nodes[0].content).trim() &&
                            doc.nodes[0].children.length === 0;
                          updateNodes(isBlankCurrent ? importedNodes : [...doc.nodes, ...importedNodes]);
                          if ((!doc.title || doc.title === '无标题文档') && importedTitle) {
                            renameDocument(doc.id, importedTitle);
                          }
                          flash(`已导入「${importedTitle || file.name}」到当前文档`);
                        };
                        reader.readAsText(file);
                      }}
                    />
                  </label>

                  <span className="text-[11px] font-medium text-slate-400 ml-auto">
                    {new Date(doc.createdAt).toLocaleDateString('zh-CN')}
                  </span>
                </div>

                {/* Mobile folded search / select / collapse / settings row */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                  <div className="relative flex items-center flex-1 min-w-[130px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="筛选本页..."
                      className="w-full rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 pl-7 pr-6 py-1.5 text-xs text-slate-700 dark:text-slate-200 outline-none focus:ring-1 focus:ring-[var(--ui-accent)]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-1.5 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedNodeIds(selectedNodeIds.length === visibleIds.length ? [] : visibleIds)}
                    className="rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap"
                  >
                    {selectedNodeIds.length === visibleIds.length && visibleIds.length > 0 ? '取消全选' : '全选'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCollapseAll(false)}
                    title="全部展开"
                    className="p-1.5 rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500"
                  >
                    <ChevronsUpDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCollapseAll(true)}
                    title="全部折叠"
                    className="p-1.5 rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500"
                  >
                    <ChevronsDownUp className="w-3.5 h-3.5" />
                  </button>
                  <DocSettingsPopover />
                </div>
              </div>
            )}
          </>
        )}

        {/* Filter bar + tags */}
        <div
          className={`${
            isMobile ? 'mb-4 pb-2.5' : 'mb-6 pb-3'
          } flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800`}
        >
          <div
            className={
              isMobile
                ? 'flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full py-0.5'
                : 'flex flex-wrap items-center gap-1.5'
            }
          >
            {tags.map((tag) =>
              renamingTag?.oldTag === tag ? (
                <form
                  key={tag}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const nextTag = renamingTag.value.replace(/[#\s]+/g, '').trim();
                    if (nextTag && nextTag !== tag && doc) {
                      const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                      const re = new RegExp(`#${escaped}(?=[\\s<]|$)`, 'g');
                      const renameInTree = (list: OutlineNode[]): OutlineNode[] =>
                        list.map((n) => ({
                          ...n,
                          content: n.content.replace(re, `#${nextTag}`),
                          children: renameInTree(n.children),
                        }));
                      updateNodes(renameInTree(doc.nodes));
                      if (activeTag === tag) setActiveTag(nextTag);
                    }
                    setRenamingTag(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] px-2 py-0.5"
                >
                  <Hash className="w-3 h-3 text-[var(--ui-accent)] shrink-0" />
                  <input
                    autoFocus
                    value={renamingTag.value}
                    onChange={(e) => setRenamingTag({ ...renamingTag, value: e.target.value })}
                    onBlur={() => setRenamingTag(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setRenamingTag(null);
                    }}
                    className="w-24 bg-transparent text-xs font-medium text-slate-900 dark:text-slate-100 outline-none"
                  />
                </form>
              ) : (
                <button
                  key={tag}
                  type="button"
                  title={isMobile ? undefined : '左键筛选此标签 · 右键重命名、定位或删除'}
                  onClick={(e) => {
                    setActiveTag(activeTag === tag ? null : tag);
                    if (isMobile) {
                      e.currentTarget.scrollIntoView({
                        behavior: 'smooth',
                        inline: 'center',
                        block: 'nearest',
                      });
                    }
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setTagCtxMenu({ tag, x: e.clientX, y: e.clientY });
                  }}
                  className={`shrink-0 inline-flex items-center gap-0.5 rounded-full px-2.5 py-0.5 text-xs font-medium transition ${
                    activeTag === tag
                      ? 'bg-[var(--ui-accent)] text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-[var(--ui-accent-soft)] hover:text-[var(--ui-accent-text)]'
                  }`}
                >
                  <Hash className="w-3 h-3" />
                  <span>{tag}</span>
                  {activeTag === tag && <X className="w-3 h-3 ml-0.5 opacity-85" />}
                </button>
              )
            )}

            {addingTag ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = newTagText.replace(/[#\s]+/g, '').trim();
                  if (clean && doc) {
                    const targetNode =
                      (focusedNodeId ? findNode(doc.nodes, focusedNodeId) : null) ?? doc.nodes[0];
                    if (targetNode) {
                      const cur = targetNode.content.trim();
                      if (!cur.includes(`#${clean}`)) {
                        updateNodeContent(targetNode.id, cur ? `${cur} #${clean}` : `#${clean}`);
                      }
                    }
                  }
                  setNewTagText('');
                  setAddingTag(false);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] px-2 py-0.5"
              >
                <Hash className="w-3 h-3 text-[var(--ui-accent)] shrink-0" />
                <input
                  autoFocus
                  value={newTagText}
                  onChange={(e) => setNewTagText(e.target.value)}
                  onBlur={() => {
                    if (!newTagText.trim()) setAddingTag(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setNewTagText('');
                      setAddingTag(false);
                    }
                  }}
                  placeholder="标签名回车"
                  className="w-20 bg-transparent text-xs text-slate-800 dark:text-slate-100 outline-none placeholder:text-slate-400"
                />
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setNewTagText('');
                  setAddingTag(true);
                }}
                title="为当前选中节点（或首个章节）添加 #标签，也可直接在正文输入 #关键词"
                className="shrink-0 inline-flex items-center gap-0.5 rounded-full border border-dashed border-slate-300 dark:border-slate-700 px-2 py-0.5 text-xs text-slate-500 dark:text-slate-400 hover:border-[var(--ui-accent-border)] hover:bg-[var(--ui-accent-soft)] hover:text-[var(--ui-accent-text)] transition"
              >
                <Plus className="w-3 h-3" />
                <span>#标签</span>
              </button>
            )}
          </div>

          <AnchoredMenu
            anchor={tagCtxMenu ? { x: tagCtxMenu.x, y: tagCtxMenu.y } : null}
            onClose={() => setTagCtxMenu(null)}
            className="w-44 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 text-xs shadow-xl"
          >
            {tagCtxMenu && (
              <>
                <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 truncate border-b border-slate-100 dark:border-slate-700/70 mb-1">
                  #{tagCtxMenu.tag}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRenamingTag({ oldTag: tagCtxMenu.tag, value: tagCtxMenu.tag });
                    setTagCtxMenu(null);
                  }}
                  className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 transition"
                >
                  <PenTool className="size-3.5 text-[var(--ui-accent)]" /> 修改标签文字
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTag(activeTag === tagCtxMenu.tag ? null : tagCtxMenu.tag);
                    setTagCtxMenu(null);
                  }}
                  className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 transition"
                >
                  <Search className="size-3.5 text-slate-400" />{' '}
                  {activeTag === tagCtxMenu.tag ? '取消筛选此标签' : '仅筛选此标签'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetTag = tagCtxMenu.tag;
                    setTagCtxMenu(null);
                    if (activeTag) setActiveTag(null);
                    const findTaggedNode = (list: OutlineNode[]): string | null => {
                      for (const n of list) {
                        if (stripHtml(n.content).includes(`#${targetTag}`)) return n.id;
                        const sub = findTaggedNode(n.children);
                        if (sub) return sub;
                      }
                      return null;
                    };
                    const hitId = doc ? findTaggedNode(doc.nodes) : null;
                    if (hitId) {
                      setTimeout(() => {
                        const el = document.querySelector<HTMLElement>(
                          `[data-outline-node-id="${hitId}"]`
                        );
                        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        setFocusedNodeId(hitId);
                      }, 40);
                    }
                  }}
                  className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 transition"
                >
                  <Hash className="size-3.5 text-slate-400" /> 定位到对应章节
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-700/70" />
                <button
                  type="button"
                  onClick={async () => {
                    const targetTag = tagCtxMenu.tag;
                    setTagCtxMenu(null);
                    const ok = await confirmDialog({
                      title: '移除文档标签',
                      message: `确定移除文档中的 #${targetTag} 标签吗？（正文内容不受影响，按 Ctrl+Z 可撤回）`,
                      confirmText: '确认移除',
                      tone: 'danger',
                    });
                    if (!ok) return;
                    if (doc) {
                      const escaped = targetTag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                      const re = new RegExp(`\\s*#${escaped}(?=[\\s<]|$)`, 'g');
                      const removeInTree = (list: OutlineNode[]): OutlineNode[] =>
                        list.map((n) => ({
                          ...n,
                          content: n.content.replace(re, '').trim(),
                          children: removeInTree(n.children),
                        }));
                      updateNodes(removeInTree(doc.nodes));
                      if (activeTag === targetTag) setActiveTag(null);
                    }
                  }}
                  className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[var(--ui-danger)] hover:bg-[var(--ui-danger-soft)] transition"
                >
                  <Trash2 className="size-3.5" /> 移除此标签
                </button>
              </>
            )}
          </AnchoredMenu>

          {!isMobile && (
            <div className="flex flex-wrap items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={() => setSelectedNodeIds(selectedNodeIds.length === visibleIds.length ? [] : visibleIds)}
                className="rounded-lg px-2.5 py-1.5 sm:px-2 sm:py-1 text-xs sm:text-[11px] text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                {selectedNodeIds.length === visibleIds.length && visibleIds.length > 0 ? '取消全选' : '全选节点'}
              </button>

              <div className="relative flex items-center">
                <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-2.5 sm:left-2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="筛选本页..."
                  className="w-36 sm:w-32 focus:w-44 transition-all rounded-lg bg-slate-100 dark:bg-slate-800 pl-8 sm:pl-7 pr-6 py-1.5 sm:py-1 text-xs text-slate-700 dark:text-slate-200 outline-none focus:ring-1 focus:ring-blue-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-1.5 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => toggleCollapseAll(false)}
                title="全部展开"
                className="p-2 sm:p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <ChevronsUpDown className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => toggleCollapseAll(true)}
                title="全部折叠"
                className="p-2 sm:p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <ChevronsDownUp className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
              <DocSettingsPopover />
            </div>
          )}
        </div>

        {/* Outline Tree */}
        <div
          className={
            settings.paragraphSpacing === 'compact'
              ? 'space-y-0'
              : settings.paragraphSpacing === 'loose'
              ? 'space-y-2'
              : 'space-y-0.5'
          }
        >
          {displayNodes.map((node) => (
            <OutlineItem
              key={node.id}
              node={node}
              depth={0}
              visibleIds={visibleIds}
              searchQuery={searchQuery}
              activeTag={activeTag}
            />
          ))}
        </div>

        {/* Persistent Collapsible Page-Type & AI Polish Card (collapses neatly once typing, never vanishes!) */}
        {!zoomedNode && (() => {
          const isBlankDoc =
            doc.nodes.length === 1 &&
            !stripHtml(doc.nodes[0].content).trim() &&
            doc.nodes[0].children.length === 0;
          const isCardExpanded = quickCardOpenOverride === true;
          return (
            <div className="mt-6 max-w-lg">
              {!isCardExpanded ? (
                <button
                  type="button"
                  onClick={() => setQuickCardOpenOverride(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 hover:border-[var(--ui-accent-border)] hover:bg-[var(--ui-accent-soft)] hover:text-[var(--ui-accent-text)] px-3.5 py-2 text-xs text-slate-500 dark:text-slate-400 transition"
                >
                  <CloverAIIcon className="w-3.5 h-3.5 text-[var(--ui-accent)]" />
                  <span>展开快捷工具与 AI 文稿润色卡片</span>
                  <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                </button>
              ) : (
                <div className="rounded-2xl border border-slate-200/85 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/45 p-4 animate-pop space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      {isBlankDoc
                        ? isMobile || isTablet
                          ? '点击上方直接开始输入，或选择快捷功能'
                          : '按回车开始编辑，或从下方选择页面类型'
                        : '快捷工具与 AI 文稿润色（随时可折叠）'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuickCardOpenOverride(false)}
                      className="rounded-md px-2 py-0.5 text-[11px] text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition"
                    >
                      收起 ▴
                    </button>
                  </div>

                  {/* AI Polish & Custom Rewrite Section (shown whenever document has content!) */}
                  {!isBlankDoc && (
                    <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/75 bg-white dark:bg-[#1d2029] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="size-6 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/70 flex items-center justify-center text-slate-700 dark:text-slate-200">
                            <Wand2 className="w-3.5 h-3.5" />
                          </span>
                          <div>
                            <div className="text-[12.5px] font-semibold text-slate-800 dark:text-slate-100 leading-none">
                              AI 文稿润色
                            </div>
                            <div className="text-[10.5px] text-slate-400 mt-0.5 leading-none">
                              一键优化当前大纲结构与行文表达
                            </div>
                          </div>
                        </div>
                        {aiPolishing && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ui-accent-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--ui-accent-text)]">
                            <Loader2 className="w-3 h-3 animate-spin" /> 润色中…
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {[
                          {
                            label: '全面优化文稿',
                            sub: '理顺逻辑与行文质感',
                            prompt: '全面优化全文逻辑、通顺度与表达质感，补全过渡并修正错别字',
                            icon: Sparkles,
                          },
                          {
                            label: '自然流畅润色',
                            sub: '增强语感与画面节奏',
                            prompt: '润色文字使其更自然流畅、有画面感，不改变原意',
                            icon: Feather,
                          },
                          {
                            label: '提炼精简要点',
                            sub: '删繁就简浓缩核心',
                            prompt: '删繁就简，提炼高密度核心要点与金句',
                            icon: ListFilter,
                          },
                          {
                            label: '专业书面表达',
                            sub: '克制严谨与清晰结构',
                            prompt: '改写为更专业、克制、结构严谨的书面表达',
                            icon: Briefcase,
                          },
                        ].map((preset) => {
                          const IconComp = preset.icon;
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              disabled={aiPolishing}
                              onClick={() => void handleAIPolish(preset.prompt)}
                              className="group flex items-center gap-2.5 rounded-xl border border-slate-200/75 dark:border-slate-700/70 bg-slate-50/75 dark:bg-slate-800/45 hover:bg-white dark:hover:bg-slate-800/90 hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-[0_2px_8px_rgba(15,23,42,0.05)] px-3 py-2.5 text-left disabled:opacity-40 transition-all"
                            >
                              <span className="size-8 rounded-lg bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center shrink-0 text-slate-500 dark:text-slate-300 group-hover:text-[var(--ui-accent-text)] group-hover:border-[var(--ui-accent-border)] transition-colors">
                                <IconComp className="w-3.5 h-3.5" />
                              </span>
                              <span className="min-w-0 flex-1 flex flex-col">
                                <span className="text-[12.5px] font-semibold leading-tight text-slate-800 dark:text-slate-100 group-hover:text-slate-950 dark:group-hover:text-white">
                                  {preset.label}
                                </span>
                                <span className="text-[11px] leading-tight text-slate-400 dark:text-slate-400 mt-1 truncate">
                                  {preset.sub}
                                </span>
                              </span>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shrink-0" />
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1.5 rounded-xl border border-slate-200/85 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-900/70 focus-within:border-[var(--ui-accent)] focus-within:bg-white dark:focus-within:bg-slate-900 pl-3 pr-1.5 py-1 transition-colors">
                        <input
                          value={polishInstruction}
                          onChange={(e) => setPolishInstruction(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && polishInstruction.trim()) {
                              e.preventDefault();
                              void handleAIPolish(polishInstruction);
                            }
                          }}
                          placeholder="输入专属润色要求，如：更口语化 / 像电影解说 / 补充案例…"
                          className="flex-1 min-w-0 bg-transparent py-1 text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400 outline-none"
                        />
                        <button
                          type="button"
                          disabled={aiPolishing || !polishInstruction.trim()}
                          onClick={() => void handleAIPolish(polishInstruction)}
                          className="rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-3 py-1.5 text-[11.5px] font-medium hover:opacity-90 disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 shrink-0 transition"
                        >
                          按要求润色
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setAiModalOpen(true)}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[var(--ui-accent-text)] hover:bg-white dark:hover:bg-slate-800 font-medium"
                    >
                      <CloverAIIcon className="w-4 h-4 text-[var(--ui-accent)]" /> AI 智能写作与大纲生成
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('mindmap')}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                    >
                      <Network className="w-4 h-4 text-[#5e81a3]" /> 思维导图视图
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('whiteboard')}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                    >
                      <PenTool className="w-4 h-4 text-[#5c8a72]" /> Excalidraw 自由画板（支持内嵌视频音乐）
                    </button>
                    <button
                      type="button"
                      onClick={() => setMainView('templates')}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                    >
                      <LayoutTemplate className="w-4 h-4 text-[#b89b52]" /> 从模板中心套用（含彩色折叠块）
                    </button>
                    <div className="pt-2 pb-1 px-3 text-[11px] font-semibold text-slate-400">多维项目视图</div>
                    <button
                      type="button"
                      onClick={() => setMainView('kanban')}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                    >
                      <Kanban className="w-4 h-4 text-[#8577a3]" /> 内容项目看板
                    </button>
                    <button
                      type="button"
                      onClick={() => setMainView('kanban')}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                    >
                      <GanttChart className="w-4 h-4 text-[#5a7d9e]" /> 自由拖拽时间轴 / 日历
                      <Calendar className="w-3.5 h-3.5 text-slate-400 ml-auto" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* Append node button */}
        <button
          type="button"
          onClick={handleAppendNode}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Plus className="w-3.5 h-3.5" /> 添加新主题
        </button>

        {/* Bottom stats (padded so floating bottom bar / AI pills never overlap) */}
        {stats && settings.showBottomStats && (
          <div className="mt-10 pt-4 pb-24 lg:pb-12 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3 text-[11px] text-slate-400">
            <span className="shrink-0">
              共 {stats.nodeCount} 个节点 · {stats.wordCount} 字
              {stats.completedCount > 0 ? ` · 已完成 ${stats.completedCount} 项` : ''}
            </span>
            {!isMobile && !isTablet && (
              <span className="hidden lg:inline truncate pr-44">
                Shift+Enter 下一层级 · 空白处拖拽框选 · 选中文字右键调样式/剪贴 · 左侧手柄设标题/待办
              </span>
            )}
          </div>
        )}
      </div>

      {/* 听写结束后的确认栏：先保留原文，用户确认后再让 AI 排布层级 */}
      {voiceConfirm && (
        <div
          className={`fixed z-30 bottom-[76px] flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/97 dark:bg-slate-900/97 px-3 py-2 shadow-xl animate-pop transition-all ${
            aiAssistantOpen ? 'right-[420px]' : 'right-24'
          }`}
        >
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            已听写 {voiceConfirm.text.length} 字
          </span>
          <button
            type="button"
            onClick={() => {
              const t = voiceConfirm;
              setVoiceConfirm(null);
              void autoOutlineFromVoice([t.text], t.nodeId);
            }}
            className="rounded-lg bg-[var(--ui-accent)] text-white px-2.5 py-1 text-[11px] font-medium hover:opacity-90"
          >
            AI 智能排布
          </button>
          <button
            type="button"
            onClick={() => setVoiceConfirm(null)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            保留原文
          </button>
          <button
            type="button"
            onClick={() => setVoiceConfirm(null)}
            title="关闭（Ctrl+Z 可撤销刚才的听写）"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* Floating Circular Voice Input Button (Desktop & Tablet; mobile uses full-size button docked right of bottom bar) */}
      {!isMobile && (() => {
        const voicePixelPos = resolveVoicePixelPos(voiceBtnPos);
        return (
      <div
        ref={voiceBtnWrapRef}
        style={
          voicePixelPos
            ? {
                left: voicePixelPos.x,
                top: voicePixelPos.y,
                right: 'auto',
                bottom: 'auto',
              }
            : undefined
        }
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const ox = voicePixelPos?.x ?? rect.left;
          const oy = voicePixelPos?.y ?? rect.top;
          voiceBtnDragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: ox,
            origY: oy,
            curX: ox,
            curY: oy,
            moved: false,
          };
        }}
        onDoubleClick={() => {
          if (voiceBtnWrapRef.current) {
            voiceBtnWrapRef.current.style.left = '';
            voiceBtnWrapRef.current.style.top = '';
            voiceBtnWrapRef.current.style.right = '';
            voiceBtnWrapRef.current.style.bottom = '';
          }
          setVoiceBtnPos(null);
          saveVoicePos(null);
          flash('已恢复语音按钮到 AI 助手左侧');
        }}
        className={`fixed z-30 ${isTablet ? 'size-11' : 'size-[34px]'} select-none ${
          voicePixelPos
            ? ''
            : `${
                useWorkspaceStore.getState().viewMode === 'split'
                  ? isTablet
                    ? 'bottom-32'
                    : 'bottom-16'
                  : isTablet
                  ? 'bottom-20'
                  : 'bottom-5'
              } transition-all ${
                aiAssistantOpen ? 'right-[400px]' : isTablet ? 'right-4' : 'right-[132px]'
              }`
        }`}
      >
        {voiceActive && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className={`absolute top-1/2 -translate-y-1/2 ${
              voicePixelPos && voicePixelPos.x < 350 ? 'left-[calc(100%+10px)]' : 'right-[calc(100%+10px)]'
            } rounded-full border border-rose-200 dark:border-rose-800 bg-[var(--app-bg)] dark:bg-[#252933] px-3 py-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-300 shadow-lg flex items-center gap-1.5 w-max max-w-[360px] whitespace-nowrap animate-pop pointer-events-none`}
          >
            <span className="size-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
            <span className="truncate">
              {voiceLiveMode && liveRef.current.ctx
                ? voiceInterim
                  ? `实时听写：${voiceInterim}`
                  : `实时听写 ${String(Math.floor(voiceSec / 60)).padStart(2, '0')}:${String(voiceSec % 60).padStart(2, '0')}`
                : voiceInterim
                ? `识别中：${voiceInterim}`
                : `正在语音输入 ${String(Math.floor(voiceSec / 60)).padStart(2, '0')}:${String(voiceSec % 60).padStart(2, '0')}`}
            </span>
            {voicePending > 0 && (
              <span className="shrink-0 rounded bg-rose-100 dark:bg-rose-950/60 px-1 text-[10px]">
                识别 {voicePending}
              </span>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            if (voiceBtnDidDragRef.current) return;
            void toggleQuickVoice();
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void refreshVoiceMics();
            setVoiceMenu({ x: e.clientX, y: e.clientY });
          }}
          title={
            voiceActive
              ? '点击停止语音输入（按住拖动位置 · 双击恢复默认 · 右键设置）'
              : '点击实时语音输入（按住可拖动到任意位置 · 双击恢复默认 · 右键设置）'
          }
          className={`${isTablet ? 'size-11' : 'size-[34px]'} rounded-full border flex items-center justify-center shadow-lg hover:shadow-xl transition cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--ui-accent)] ${
            voiceActive
              ? 'border-rose-400 bg-rose-600 text-white ring-4 ring-rose-500/20'
              : 'border-[var(--ui-accent-border)] bg-[var(--app-bg)] dark:bg-slate-800 text-[var(--ui-accent-text)] hover:bg-[var(--ui-accent-soft)]'
          }`}
        >
          {voiceActive ? (
            <MicOff className={isTablet ? 'size-4.5' : 'size-3.5'} />
          ) : (
            <Mic className={isTablet ? 'size-4.5' : 'size-3.5'} />
          )}
        </button>
      </div>
        );
      })()}

      {/* 语音输入设置（右键麦克风打开） */}
      {voiceMenu && (
        <>
          <div
            className="fixed inset-0 z-[9985]"
            onClick={() => setVoiceMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setVoiceMenu(null);
            }}
          />
          <div
            style={{
              left: Math.max(16, Math.min(voiceMenu.x - 120, window.innerWidth - 300)),
              top: Math.max(16, voiceMenu.y - 330),
            }}
            className="fixed z-[9990] w-[276px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-3 space-y-2.5 text-[11px] animate-pop"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700 dark:text-slate-200">语音输入设置</span>
              <button
                type="button"
                onClick={() => setVoiceMenu(null)}
                className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="size-3.5" />
              </button>
            </div>

            <div>
              <div className="text-[10px] text-slate-400 mb-1">转写引擎</div>
              <div className="flex gap-1">
                {(
                  [
                    { id: 'whisper', label: '本地模型' },
                    { id: 'system', label: '系统识别' },
                    { id: 'api', label: 'API' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setVoiceEngine(opt.id);
                      try {
                        localStorage.setItem('suiji-asr-engine', opt.id);
                      } catch {
                        // ignore
                      }
                    }}
                    className={`flex-1 rounded-md px-1.5 py-1 font-medium transition ${
                      voiceEngine === opt.id
                        ? 'bg-[var(--ui-accent)] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {voiceEngine === 'whisper' && (
              <div>
                <div className="text-[10px] text-slate-400 mb-1">模型规格</div>
                <ThemedSelect
                  size="xs"
                  value={voiceSize}
                  className="w-full"
                  onChange={(val) => {
                    setVoiceSize(val);
                    try {
                      localStorage.setItem('suiji-asr-size', val);
                    } catch {
                      // ignore
                    }
                  }}
                  options={['tiny', 'base', 'small', 'medium', 'large-v3'].map((s) => ({ value: s, label: s }))}
                />
              </div>
            )}

            <div onMouseDown={() => void refreshVoiceMics()}>
              <div className="text-[10px] text-slate-400 mb-1">麦克风</div>
              <ThemedSelect
                size="xs"
                value={voiceMicId}
                className="w-full"
                onChange={(val) => {
                  setVoiceMicId(val);
                  try {
                    localStorage.setItem('suiji-voice-mic', val);
                  } catch {
                    // ignore
                  }
                }}
                options={[
                  { value: '', label: '系统默认麦克风' },
                  ...voiceMics.map((d, idx) => ({
                    value: d.deviceId,
                    label: d.label || `麦克风 ${idx + 1}`,
                  })),
                ]}
              />
            </div>

            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="text-slate-600 dark:text-slate-300">实时听写（边说边出字）</span>
              <input
                type="checkbox"
                checked={voiceLiveMode}
                onChange={(e) => {
                  setVoiceLiveMode(e.target.checked);
                  try {
                    localStorage.setItem('suiji-voice-live', e.target.checked ? '1' : '0');
                  } catch {
                    // ignore
                  }
                }}
              />
            </label>

            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="text-slate-600 dark:text-slate-300">结束后自动整理层级</span>
              <input
                type="checkbox"
                checked={voiceAutoOutline}
                onChange={(e) => {
                  setVoiceAutoOutline(e.target.checked);
                  try {
                    localStorage.setItem('suiji-voice-auto-outline', e.target.checked ? '1' : '0');
                  } catch {
                    // ignore
                  }
                }}
              />
            </label>

            {voiceBtnPos && (
              <button
                type="button"
                onClick={() => {
                  if (voiceBtnWrapRef.current) {
                    voiceBtnWrapRef.current.style.left = '';
                    voiceBtnWrapRef.current.style.top = '';
                    voiceBtnWrapRef.current.style.right = '';
                    voiceBtnWrapRef.current.style.bottom = '';
                  }
                  setVoiceBtnPos(null);
                  saveVoicePos(null);
                  setVoiceMenu(null);
                  flash('已恢复语音按钮到 AI 助手左侧');
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                恢复默认位置（AI 助手旁边）
              </button>
            )}

            <div className="text-[10px] leading-relaxed text-slate-400">
              实时模式按「一句一停」切段识别；按住麦克风可自由拖动，双击或点击上方按钮可归位到 AI 助手旁。
            </div>
          </div>
        </>
      )}

      {/* Compact Touch-Draggable Block-Structured Node Hierarchy Navigator (Mobile & Tablet) */}
      {layerPickerOpen && (isMobile || isTablet) && (
        <div
          ref={touchLayerNavElRef}
          data-suiji-floating-panel="layer-nav"
          data-floating-panel="true"
          onMouseDown={(e) => e.stopPropagation()}
          style={
            touchLayerNavPos
              ? { left: touchLayerNavPos.x, top: touchLayerNavPos.y }
              : { top: isTablet ? '108px' : 'calc(env(safe-area-inset-top, 0px) + 96px)', right: '12px' }
          }
          className={`fixed z-[9960] ${
            isTablet ? 'w-[336px] max-h-[50dvh]' : 'w-[min(292px,calc(100vw-24px))] max-h-[44dvh]'
          } flex flex-col rounded-2xl border border-slate-200/95 dark:border-slate-700 bg-[var(--app-bg)] dark:bg-slate-900 shadow-[0_12px_32px_rgba(15,23,42,0.16)] overflow-hidden animate-pop select-none`}
        >
          {/* Touch-Draggable Header (Drag anywhere with finger/pencil; double-tap to reset) */}
          <div
            onDoubleClick={() => setTouchLayerNavPos(null)}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              const el = touchLayerNavElRef.current;
              if (!el) return;
              const rect = el.getBoundingClientRect();
              el.setPointerCapture?.(e.pointerId);
              touchLayerDragRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                origX: rect.left,
                origY: rect.top,
                curX: rect.left,
                curY: rect.top,
                moved: false,
              };
            }}
            onPointerMove={(e) => {
              const d = touchLayerDragRef.current;
              const el = touchLayerNavElRef.current;
              if (!d || !el) return;
              const dx = e.clientX - d.startX;
              const dy = e.clientY - d.startY;
              if (!d.moved && Math.hypot(dx, dy) < 3) return;
              d.moved = true;
              const w = el.offsetWidth || 300;
              const h = el.offsetHeight || 220;
              const nx = Math.max(8, Math.min(window.innerWidth - w - 8, d.origX + dx));
              const ny = Math.max(52, Math.min(window.innerHeight - Math.min(h, 140) - 16, d.origY + dy));
              d.curX = nx;
              d.curY = ny;
              el.style.left = `${nx}px`;
              el.style.top = `${ny}px`;
              el.style.right = 'auto';
            }}
            onPointerUp={() => {
              const d = touchLayerDragRef.current;
              touchLayerDragRef.current = null;
              if (d?.moved) {
                setTouchLayerNavPos({ x: d.curX, y: d.curY });
              }
            }}
            onPointerCancel={() => {
              touchLayerDragRef.current = null;
            }}
            className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-[var(--ui-sidebar-bg)] dark:bg-slate-950/50 touch-none cursor-grab active:cursor-grabbing"
          >
            <div className="flex items-center gap-1.5 text-[12px] font-bold text-slate-800 dark:text-slate-100 min-w-0">
              <GripHorizontal className="size-3.5 text-slate-400 shrink-0" />
              <GitBranch className="size-3.5 text-[var(--ui-accent)] shrink-0" />
              <span className="truncate">层级导航</span>
              <span className="text-[10px] font-normal text-slate-400">({displayNodes.length})</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {zoomedNode && (
                <button
                  type="button"
                  onClick={() => {
                    const parentId = zoomPath && zoomPath.length > 1 ? zoomPath[zoomPath.length - 2].id : null;
                    setZoomNodeId(parentId);
                    setLayerPickerIdx(0);
                  }}
                  className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10.5px] font-medium text-slate-600 dark:text-slate-300"
                >
                  <ArrowLeft className="size-2.5" /> 上层
                </button>
              )}
              <button
                type="button"
                aria-label="关闭层级导航"
                onClick={() => setLayerPickerOpen(false)}
                className="size-6 rounded-full flex items-center justify-center text-slate-400 active:bg-slate-200/70 dark:active:bg-slate-800"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>

          {/* Horizontal Ancestor Breadcrumb Strip */}
          <div className="px-2.5 py-1.5 border-b border-slate-100/80 dark:border-slate-800/80 flex items-center gap-1 overflow-x-auto no-scrollbar text-[10.5px] shrink-0">
            <button
              type="button"
              onClick={() => {
                setZoomNodeId(null);
                setLayerPickerIdx(0);
              }}
              className={`shrink-0 rounded-md px-2 py-0.5 max-w-[110px] truncate transition ${
                !zoomedNode
                  ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {doc.title || '根目录'}
            </button>
            {zoomPath?.map((anc, idx) => {
              const isCurrent = idx === zoomPath.length - 1;
              return (
                <React.Fragment key={anc.id}>
                  <ChevronRight className="size-3 text-slate-300 dark:text-slate-600 shrink-0" />
                  <button
                    type="button"
                    onClick={() => {
                      setZoomNodeId(anc.id);
                      setLayerPickerIdx(0);
                    }}
                    className={`shrink-0 rounded-md px-2 py-0.5 max-w-[100px] truncate transition ${
                      isCurrent
                        ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {stripHtml(anc.content).trim() || '未命名'}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          {/* Compact 2-Column Block Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto p-2">
            {displayNodes.length === 0 ? (
              <div className="text-[11px] text-slate-400 py-4 text-center">
                已是最底层，点上方路径返回
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                {displayNodes.map((n) => {
                  const label = stripHtml(n.content).trim() || '（空节点）';
                  const hasKids = n.children.length > 0;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setZoomNodeId(n.id);
                        setLayerPickerIdx(0);
                        if (!hasKids) {
                          setLayerPickerOpen(false);
                        }
                      }}
                      className="flex flex-col justify-between gap-1 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/75 dark:bg-slate-800/60 px-2.5 py-2 text-left active:scale-[0.97] active:border-[var(--ui-accent)] transition min-w-0"
                    >
                      <span className="text-[11.5px] font-medium text-slate-700 dark:text-slate-200 line-clamp-2 leading-snug">
                        {label}
                      </span>
                      <span className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>{hasKids ? `${n.children.length} 个子项` : '定位此项'}</span>
                        <ChevronRight className="size-3 opacity-60 shrink-0" />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Crisp Floating Node-Chain Hierarchy Navigator (Desktop Draggable / Resizable / Pinnable) */}
      {layerPickerOpen && !isMobile && !isTablet && (
        <div
          ref={layerNavElRef}
          data-suiji-floating-panel="layer-nav"
          onMouseDown={(e) => e.stopPropagation()}
          style={{
            left: layerNavPos.x,
            top: layerNavPos.y,
            width: layerNavSize.w,
            height: layerNavSize.h,
          }}
          className="fixed z-[9960] select-none flex flex-col rounded-2xl border border-slate-200/95 dark:border-slate-700 bg-[var(--app-bg)] dark:bg-slate-900/98 shadow-[0_14px_40px_rgba(15,23,42,0.14)] overflow-hidden animate-pop"
        >
          {/* Draggable Header */}
          <div
            onMouseDown={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              e.preventDefault();
              layerNavDragRef.current = {
                mode: 'move',
                startX: e.clientX,
                startY: e.clientY,
                origX: layerNavPos.x,
                origY: layerNavPos.y,
                origW: layerNavSize.w,
                origH: layerNavSize.h,
                curX: layerNavPos.x,
                curY: layerNavPos.y,
                curW: layerNavSize.w,
                curH: layerNavSize.h,
              };
            }}
            className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] cursor-grab active:cursor-grabbing select-none shrink-0 bg-[var(--ui-sidebar-bg)] dark:bg-slate-950/60"
          >
            <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 min-w-0">
              <GripHorizontal className="size-3.5 text-slate-400 shrink-0" />
              <GitBranch className="size-3.5 text-[var(--ui-accent)] shrink-0" />
              <span className="truncate">节点层级导航</span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const next = !layerNavPinned;
                  setLayerNavPinned(next);
                  try {
                    localStorage.setItem('suiji-layer-nav-pinned', next ? '1' : '0');
                    localStorage.setItem('suiji-layer-nav-pos', JSON.stringify(layerNavPos));
                  } catch {
                    // ignore
                  }
                  flash(next ? '已固定节点导航位置' : '已切换为跟随鼠标位置出现');
                }}
                title={layerNavPinned ? '当前已固定位置，点击切回跟随鼠标出现' : '当前跟随鼠标出现，点击固定在当前位置'}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 border transition ${
                  layerNavPinned
                    ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500'
                }`}
              >
                {layerNavPinned ? <Pin className="size-3" /> : <PinOff className="size-3" />}
                <span>{layerNavPinned ? '已固定位置' : '跟随鼠标'}</span>
              </button>
              {window.electronAPI?.openLayerNavWindow && (
                <button
                  type="button"
                  onClick={() => {
                    void window.electronAPI?.openLayerNavWindow?.(buildLayerNavSyncPayload());
                    setLayerPickerOpen(false);
                  }}
                  title="弹出为独立桌面悬浮窗，可自由拖到软件窗口外面或副屏"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 border border-slate-200 dark:border-slate-700 hover:border-[var(--ui-accent-border)] hover:bg-[var(--ui-accent-soft)] hover:text-[var(--ui-accent-text)] text-slate-500 transition"
                >
                  <span>↗ 移出窗口</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setLayerPickerOpen(false)}
                className="p-0.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
            {/* Row 1: Backward / Ancestor Node Chain (小块连线往前回溯) */}
            <div className="flex items-center flex-wrap gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setZoomNodeId(null);
                  setLayerPickerIdx(0);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 transition ${
                  !zoomedNode
                    ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold shadow-2xs'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-[var(--ui-accent-border)] hover:text-[var(--ui-accent-text)]'
                }`}
              >
                <span className="size-1.5 rounded-full bg-[var(--ui-accent)]" />
                <span className="max-w-[160px] truncate">{doc.title || '无标题文档'}</span>
              </button>

              {zoomPath &&
                zoomPath.map((anc, idx) => {
                  const isCurrent = idx === zoomPath.length - 1;
                  return (
                    <React.Fragment key={anc.id}>
                      <span className="inline-flex items-center text-slate-300 dark:text-slate-600 select-none">
                        <span className="w-4 h-px bg-current" />
                        <ChevronRight className="size-3 -ml-1" />
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setZoomNodeId(anc.id);
                          setLayerPickerIdx(0);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 transition ${
                          isCurrent
                            ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold shadow-2xs'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-[var(--ui-accent-border)] hover:text-[var(--ui-accent-text)]'
                        }`}
                      >
                        <span className="max-w-[160px] truncate">
                          {stripHtml(anc.content).trim() || '未命名节点'}
                        </span>
                      </button>
                    </React.Fragment>
                  );
                })}

              {zoomedNode && (
                <button
                  type="button"
                  onClick={() => {
                    const parentId = zoomPath && zoomPath.length > 1 ? zoomPath[zoomPath.length - 2].id : null;
                    setZoomNodeId(parentId);
                    setLayerPickerIdx(0);
                  }}
                  className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100"
                >
                  <ArrowLeft className="size-3" /> 返回上层
                </button>
              )}
            </div>

            {/* Row 2: Forward / Child Node Blocks (小块卡片自由进入下一层级) */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-[10px] text-slate-400 mb-2 flex items-center justify-between">
                <span>下一层级节点（{displayNodes.length} 个）</span>
                <span>单击继续深入 · 双击定位收起 · 右下角可拖拽缩放</span>
              </div>
              {displayNodes.length === 0 ? (
                <div className="text-xs text-slate-400 py-3 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                  已到达最深层级，点击上方任意祖先节点块即可返回
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 pr-0.5">
                  {displayNodes.map((n, idx) => {
                    const isSel = idx === layerPickerIdx;
                    const label = stripHtml(n.content).trim() || '（空节点）';
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onMouseEnter={() => setLayerPickerIdx(idx)}
                        onClick={() => {
                          setZoomNodeId(n.id);
                          setLayerPickerIdx(0);
                        }}
                        onDoubleClick={() => {
                          setZoomNodeId(n.id);
                          setLayerPickerOpen(false);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs transition max-w-[260px] ${
                          isSel
                            ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium shadow-2xs'
                            : 'border-slate-200/90 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:border-[var(--ui-accent-border)] hover:bg-[var(--ui-accent-soft)]/60'
                        }`}
                      >
                        <span
                          className={`size-1.5 rounded-full shrink-0 ${
                            isSel ? 'bg-[var(--ui-accent)]' : 'bg-slate-300 dark:bg-slate-600'
                          }`}
                        />
                        <span className="truncate">{label}</span>
                        {n.children.length > 0 && (
                          <span className="shrink-0 rounded-md bg-black/5 dark:bg-white/10 px-1.5 py-0.5 text-[10px] opacity-75 tabular-nums">
                            {n.children.length} →
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Bottom-Right Resize Handle */}
          <div
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              layerNavDragRef.current = {
                mode: 'resize',
                startX: e.clientX,
                startY: e.clientY,
                origX: layerNavPos.x,
                origY: layerNavPos.y,
                origW: layerNavSize.w,
                origH: layerNavSize.h,
                curX: layerNavPos.x,
                curY: layerNavPos.y,
                curW: layerNavSize.w,
                curH: layerNavSize.h,
              };
            }}
            title="拖动调整面板大小"
            className="absolute right-0 bottom-0 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-1 text-slate-300 hover:text-[var(--ui-accent)]"
          >
            <svg viewBox="0 0 10 10" className="w-2.5 h-2.5">
              <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </div>
        </div>
      )}

      {/* Right-Click Context Menu for Selected Text, Nodes & Clipboard (Anchored tightly to mouse!) */}
      <AnchoredMenu
        anchor={
          selCtxMenu && (selCtxMenu.nodeIds.length > 0 || selCtxMenu.hasTextSelection)
            ? { x: selCtxMenu.x, y: selCtxMenu.y }
            : null
        }
        onClose={() => setSelCtxMenu(null)}
        className="w-60"
      >
        {selCtxMenu && (
          <div onMouseDown={(e) => e.preventDefault()}>
              {/* Inline Text Styling Toolbar (works on selected text) */}
              {selCtxMenu.hasTextSelection && (
                <>
                  <div className="px-2 py-1 text-[10px] font-medium text-slate-400 tabular-nums">
                    文字样式（已选 {selCtxMenu.rawText.length} 字）
                  </div>
                  <div className="grid grid-cols-7 gap-0.5 px-1 pb-1.5">
                    <button
                      type="button"
                      title="加粗 (Ctrl+B)"
                      onClick={() => runCtxFormat('bold')}
                      className="p-1.5 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      <Bold className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      title="斜体 (Ctrl+I)"
                      onClick={() => runCtxFormat('italic')}
                      className="p-1.5 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      <Italic className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      title="下划线 (Ctrl+U)"
                      onClick={() => runCtxFormat('underline')}
                      className="p-1.5 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      <Underline className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      title="删除线"
                      onClick={() => runCtxFormat('strikeThrough')}
                      className="p-1.5 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      <Strikethrough className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      title="荧光笔高亮"
                      onClick={() => {
                        restoreSavedSelection();
                        document.execCommand('insertHTML', false, `<mark>${selCtxMenu.rawText}</mark>`);
                        syncEditableAfterExec();
                        setSelCtxMenu(null);
                      }}
                      className="p-1.5 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 text-[#b89b52]"
                    >
                      <Highlighter className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      title="行内代码"
                      onClick={() => {
                        restoreSavedSelection();
                        document.execCommand('insertHTML', false, `<code>${selCtxMenu.rawText}</code>`);
                        syncEditableAfterExec();
                        setSelCtxMenu(null);
                      }}
                      className="p-1.5 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      <Code className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      title="清除文字格式"
                      onClick={() => runCtxFormat('removeFormat')}
                      className="p-1.5 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500"
                    >
                      <RemoveFormatting className="size-3.5" />
                    </button>
                  </div>

                  {/* Text Color & Highlight Swatches */}
                  <div className="px-2 pb-1.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1" title="字体颜色">
                      <span className="text-[10px] text-slate-400 mr-0.5">字</span>
                      {CTX_TEXT_COLORS.map((c) => (
                        <button
                          key={c.label}
                          type="button"
                          title={`字色：${c.label}`}
                          onClick={() => (c.value ? runCtxFormat('foreColor', c.value) : runCtxFormat('removeFormat'))}
                          className="size-4 rounded-full border border-slate-300 dark:border-slate-600 flex items-center justify-center text-[9px] hover:scale-110 transition"
                          style={{ backgroundColor: c.value || 'transparent' }}
                        >
                          {!c.value && '×'}
                        </button>
                      ))}
                      <label
                        title="自定义文字颜色"
                        className="inline-flex items-center h-4 px-1.5 rounded-full border border-dashed border-slate-300 dark:border-slate-600 text-[9px] text-slate-500 cursor-pointer"
                      >
                        调色
                        <input
                          type="color"
                          defaultValue="#567899"
                          onChange={(e) => runCtxFormat('foreColor', e.target.value)}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>
                  <div className="px-2 pb-1.5 flex items-center gap-1">
                    <span className="text-[10px] text-slate-400 mr-0.5">底</span>
                    {CTX_HIGHLIGHT_COLORS.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        title={`荧光笔：${c.label}`}
                        onClick={() => runCtxFormat('hiliteColor', c.value)}
                        className="size-4 rounded-full border border-slate-300 dark:border-slate-600 flex items-center justify-center text-[9px] hover:scale-110 transition"
                        style={{ backgroundColor: c.value === 'transparent' ? 'transparent' : c.value }}
                      >
                        {c.value === 'transparent' && '×'}
                      </button>
                    ))}
                    <label
                      title="自定义荧光笔颜色"
                      className="inline-flex items-center h-4 px-1.5 rounded-full border border-dashed border-slate-300 dark:border-slate-600 text-[9px] text-slate-500 cursor-pointer"
                    >
                      调色
                      <input
                        type="color"
                        defaultValue="#f5ecc8"
                        onChange={(e) => runCtxFormat('hiliteColor', e.target.value)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  <div className="my-1 h-px bg-slate-100 dark:bg-slate-700" />
                </>
              )}

              {/* Clipboard Group: Copy / Cut / Paste */}
              <button
                type="button"
                onClick={() => {
                  if (selCtxMenu.rawText) {
                    navigator.clipboard.writeText(selCtxMenu.rawText);
                    flash('已复制选中文字');
                  } else {
                    const idSet = new Set(selCtxMenu.nodeIds);
                    const lines = visibleNodes
                      .filter((n) => idSet.has(n.id))
                      .map((n) => `- ${stripHtml(n.content).trim()}`);
                    navigator.clipboard.writeText(lines.join('\n'));
                    flash(`已复制 ${lines.length} 个节点到剪贴板`);
                  }
                  setSelCtxMenu(null);
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <span className="inline-flex items-center gap-2">
                  <Copy className="size-3.5 text-slate-500" /> 复制
                </span>
                <span className="text-[10px] text-slate-400">Ctrl+C</span>
              </button>

              {selCtxMenu.hasTextSelection && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(selCtxMenu.rawText);
                    runCtxFormat('delete');
                    flash('已剪切选中文字');
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  <span className="inline-flex items-center gap-2">
                    <Scissors className="size-3.5 text-slate-500" /> 剪切
                  </span>
                  <span className="text-[10px] text-slate-400">Ctrl+X</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void runCtxPaste()}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <span className="inline-flex items-center gap-2">
                  <ClipboardPaste className="size-3.5 text-slate-500" /> 粘贴
                </span>
                <span className="text-[10px] text-slate-400">Ctrl+V</span>
              </button>

              {selCtxMenu.nodeIds.length > 0 && (
                <>
                  <div className="my-1 h-px bg-slate-100 dark:bg-slate-700" />
                  <div className="px-2.5 py-0.5 text-[10px] text-slate-400">
                    标题层级（{selCtxMenu.nodeIds.length} 项）
                  </div>
                  <div className="grid grid-cols-4 gap-1 px-1.5 py-1">
                    {([1, 2, 3, 0] as HeadingLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => {
                          batchUpdateNodes(selCtxMenu.nodeIds, { heading: lvl });
                          setSelCtxMenu(null);
                        }}
                        className="py-1 rounded-lg bg-slate-100/80 dark:bg-slate-700/70 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-semibold text-center"
                      >
                        {lvl === 0 ? '正文' : `H${lvl}`}
                      </button>
                    ))}
                  </div>

                  <div className="px-2.5 py-0.5 text-[10px] text-slate-400">区块底色</div>
                  <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1">
                    {BATCH_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        aria-label={`设置背景色 ${c.id}`}
                        onClick={() => {
                          batchUpdateNodes(selCtxMenu.nodeIds, { blockBg: c.id, customBlockBg: undefined });
                          setSelCtxMenu(null);
                        }}
                        className="size-4 rounded-full border border-slate-300 dark:border-slate-600 hover:scale-110 transition"
                        style={{ backgroundColor: c.dot }}
                      />
                    ))}
                    <label
                      title="自定义区块底色"
                      className="inline-flex items-center h-4 px-1.5 rounded-full border border-dashed border-slate-300 dark:border-slate-600 text-[9px] text-slate-500 cursor-pointer"
                    >
                      调色
                      <input
                        type="color"
                        defaultValue="#eef3f8"
                        onChange={(e) => {
                          batchUpdateNodes(selCtxMenu.nodeIds, { blockBg: 'none', customBlockBg: e.target.value });
                          setSelCtxMenu(null);
                        }}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  <div className="my-1 h-px bg-slate-100 dark:bg-slate-700" />
                  <button
                    type="button"
                    onClick={() => {
                      batchUpdateNodes(selCtxMenu.nodeIds, { isTodo: true });
                      setSelCtxMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <CheckSquare className="size-3.5 text-[#5c8a72]" /> 转为待办事项
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopySelectionAsPng(true, selCtxMenu.nodeIds)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <ImageIcon className="size-3.5 text-slate-500" /> 复制为 PNG 到剪贴板
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopySelectionAsPng(false, selCtxMenu.nodeIds)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <Download className="size-3.5 text-slate-500" /> 导出所选为 PNG 图片
                  </button>
                  <div className="my-1 h-px bg-slate-100 dark:bg-slate-700" />
                  <button
                    type="button"
                    onClick={() => {
                      batchDeleteNodes(selCtxMenu.nodeIds);
                      setSelCtxMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[#b05a5a] dark:text-red-400 hover:bg-[#f7ecec] dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="size-3.5" /> 删除所选节点
                  </button>
                </>
              )}
          </div>
        )}
      </AnchoredMenu>

      {/* Mobile Outline Floating Quick-Edit Bar (Adaptive Collapsible + Unified Voice/Spotlight Button) */}
      {isMobile && (
        <div
          data-floating-panel="true"
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)' }}
          onMouseDown={(e) => e.preventDefault()}
          className={`fixed z-30 flex items-center gap-2 ${
            mobileBarCollapsed
              ? 'right-3.5'
              : 'inset-x-3 justify-center'
          }`}
        >
          {voiceActive && (
            <div className="absolute -top-11 left-1/2 -translate-x-1/2 rounded-full border border-rose-200 dark:border-rose-800 bg-[var(--app-bg)]/95 dark:bg-slate-900/95 backdrop-blur px-3.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-300 shadow-lg flex items-center gap-1.5 whitespace-nowrap animate-pop">
              <span className="size-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
              <span>
                {voiceInterim
                  ? `听写中：${voiceInterim.slice(0, 18)}`
                  : `正在语音输入 ${String(Math.floor(voiceSec / 60)).padStart(2, '0')}:${String(voiceSec % 60).padStart(2, '0')}`}
              </span>
            </div>
          )}

          {mobileBarCollapsed ? (
            <button
              type="button"
              aria-label="展开底部编辑栏"
              onClick={() => setMobileBarCollapsed(false)}
              className="mobile-spring-btn h-11 px-3.5 rounded-full border border-slate-200/85 dark:border-slate-700/80 bg-[var(--app-bg)]/95 dark:bg-slate-900/95 shadow-[0_8px_24px_rgba(15,23,42,0.12)] inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <ChevronUp className="size-4 text-[var(--ui-accent)]" />
              <span>工具栏</span>
            </button>
          ) : (
            <div className="relative flex items-center gap-0.5 h-11 px-1.5 rounded-full border border-slate-200/85 dark:border-slate-700/80 bg-[var(--app-bg)]/95 dark:bg-slate-900/95 backdrop-blur-md shadow-[0_8px_28px_rgba(15,23,42,0.12)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.45)] whitespace-nowrap">
          {/* Upward Fold Level Popover */}
          {foldMenuOpen && (
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 w-36 flex flex-col whitespace-normal rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-[var(--app-bg)]/98 dark:bg-slate-900/98 backdrop-blur-md shadow-2xl p-1.5 text-xs gap-0.5 animate-pop">
              <div className="px-2.5 py-1.5 text-[11px] font-medium text-slate-400 text-center border-b border-slate-100 dark:border-slate-800">
                展开 / 折叠
              </div>
              {(
                [
                  { label: '全部展开', level: 99 },
                  { label: '1 级主题', level: 1 },
                  { label: '2 级主题', level: 2 },
                  { label: '3 级主题', level: 3 },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => {
                    const applyDepth = (list: OutlineNode[], depth: number): OutlineNode[] =>
                      list.map((n) => ({
                        ...n,
                        collapsed: n.children.length > 0 ? depth >= opt.level : false,
                        children: applyDepth(n.children, depth + 1),
                      }));
                    updateNodes(applyDepth(doc.nodes, 1), false);
                    setFoldMenuOpen(false);
                  }}
                  className="block w-full py-2 px-2.5 rounded-xl text-center font-medium text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {/* Upward Quick Page & Editor Settings Popover */}
          {quickSettingsOpen && (
            <div className="absolute bottom-14 right-0 w-[286px] max-w-[92vw] rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-[var(--app-bg)]/98 dark:bg-slate-900/98 backdrop-blur-md shadow-2xl p-3.5 text-xs space-y-3 animate-pop whitespace-normal">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="font-bold text-slate-800 dark:text-slate-100">阅读与编辑快捷设置</span>
                <button
                  type="button"
                  onClick={() => setQuickSettingsOpen(false)}
                  className="p-1 rounded-full text-slate-400 active:bg-slate-100 dark:active:bg-slate-800"
                >
                  <X className="size-3.5" />
                </button>
              </div>

              {/* Font Size Stepper */}
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300 font-medium">正文字号</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateSettings({ fontSize: Math.max(13, (settings.fontSize || 15) - 1) })}
                    className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    A-
                  </button>
                  <span className="w-10 text-center font-semibold tabular-nums text-[var(--ui-accent-text)]">
                    {settings.fontSize || 15}px
                  </span>
                  <button
                    type="button"
                    onClick={() => updateSettings({ fontSize: Math.min(22, (settings.fontSize || 15) + 1) })}
                    className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    A+
                  </button>
                </div>
              </div>

              {/* Paragraph Spacing */}
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300 font-medium">段落间距</span>
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'compact', label: '紧凑' },
                      { id: 'normal', label: '标准' },
                      { id: 'loose', label: '宽松' },
                    ] as const
                  ).map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => updateSettings({ paragraphSpacing: sp.id })}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                        (settings.paragraphSpacing ?? 'normal') === sp.id
                          ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Paper Background */}
              <div>
                <div className="text-slate-600 dark:text-slate-300 font-medium mb-1.5">页面底纹</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {(
                    [
                      { id: 'default', label: '纯白' },
                      { id: 'paper', label: '纸感' },
                      { id: 'vintage', label: '暖米' },
                      { id: 'dots', label: '点阵' },
                      { id: 'grid', label: '方格' },
                    ] as const
                  ).map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => updateSettings({ pageBackground: bg.id })}
                      className={`py-1.5 rounded-lg border text-[11px] font-medium ${
                        (settings.pageBackground ?? 'default') === bg.id
                          ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Actions Row */}
              <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    const id = focusedNodeId || doc.nodes[0]?.id;
                    if (!id) return;
                    const node = findNode(doc.nodes, id);
                    if (node) updateNodePatch(id, { isTodo: !node.isTodo });
                    setQuickSettingsOpen(false);
                  }}
                  className="py-2 rounded-xl bg-slate-100/80 dark:bg-slate-800 flex flex-col items-center gap-1 text-[11px] text-slate-700 dark:text-slate-200"
                >
                  <CheckSquare className="size-3.5" /> 切换待办
                </button>
                <button
                  type="button"
                  onClick={() => toggleTheme()}
                  className="py-2 rounded-xl bg-slate-100/80 dark:bg-slate-800 flex flex-col items-center gap-1 text-[11px] text-slate-700 dark:text-slate-200"
                >
                  {theme === 'dark' ? <Sun className="size-3.5 text-amber-400" /> : <Moon className="size-3.5" />}
                  {theme === 'dark' ? '浅色模式' : '深色模式'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuickSettingsOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="py-2 rounded-xl bg-slate-100/80 dark:bg-slate-800 flex flex-col items-center gap-1 text-[11px] text-slate-700 dark:text-slate-200"
                >
                  <Settings className="size-3.5" /> 更多设置
                </button>
              </div>
            </div>
          )}

          {/* Upward Collapsible More Tools Popover */}
          {mobileBarMoreOpen && (
            <div className="absolute bottom-13 right-0 w-56 whitespace-normal rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-[var(--app-bg)]/98 dark:bg-slate-900/98 shadow-2xl p-2 space-y-1.5 text-xs animate-pop">
              <button
                type="button"
                onClick={() => {
                  setMobileBarMoreOpen(false);
                  setFoldMenuOpen(false);
                  setQuickSettingsOpen(false);
                  openMobileScanner({ targetDocId: doc.id });
                }}
                className="w-full flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2.5 font-semibold bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent-border)]/60 active:scale-95 transition"
              >
                <ScanLine className="size-4 text-[var(--ui-accent)]" />
                <span>拍照扫描 · 提取文字</span>
              </button>

              <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMobileBarMoreOpen(false);
                  setFoldMenuOpen(false);
                  setQuickSettingsOpen(false);
                  containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                  setTimeout(() => searchInputRef.current?.focus(), 180);
                }}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2.5 px-2 font-medium transition ${
                  searchQuery
                    ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                    : 'bg-slate-50/80 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 active:scale-95'
                }`}
              >
                <Search className="size-4" />
                <span className="text-[11px]">本页搜索</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileBarMoreOpen(false);
                  setFoldMenuOpen(false);
                  setQuickSettingsOpen(true);
                }}
                className="flex flex-col items-center justify-center gap-1 rounded-xl py-2.5 px-2 font-medium bg-slate-50/80 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 active:scale-95 transition"
              >
                <SlidersHorizontal className="size-4" />
                <span className="text-[11px]">排版设置</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileBarMoreOpen(false);
                  setFoldMenuOpen(false);
                  setQuickSettingsOpen(false);
                  setAiAssistantOpen(true);
                }}
                className="flex flex-col items-center justify-center gap-1 rounded-xl py-2.5 px-2 font-medium bg-slate-50/80 dark:bg-slate-800/70 text-[var(--ui-accent-text)] active:scale-95 transition"
              >
                <CloverAIIcon className="size-4 text-[var(--ui-accent)]" />
                <span className="text-[11px]">AI 助手</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileBarMoreOpen(false);
                  setFoldMenuOpen(false);
                  setQuickSettingsOpen(false);
                  setMobileBarCollapsed(true);
                }}
                className="flex flex-col items-center justify-center gap-1 rounded-xl py-2.5 px-2 font-medium bg-slate-50/80 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 active:scale-95 transition"
              >
                <ChevronDown className="size-4" />
                <span className="text-[11px]">收起底栏</span>
              </button>
              </div>
            </div>
          )}

          <button
            type="button"
            aria-label="新增主题"
            onClick={() => {
              setFoldMenuOpen(false);
              setQuickSettingsOpen(false);
              setMobileBarMoreOpen(false);
              const targetId = focusedNodeId || doc.nodes[doc.nodes.length - 1]?.id;
              if (targetId) {
                const newId = insertSiblingAfter(targetId, '');
                if (newId) setFocusedNodeId(newId);
              } else {
                const n = createNode('');
                updateNodes([...doc.nodes, n], true);
                setFocusedNodeId(n.id);
              }
            }}
            className="h-8 px-3 rounded-full bg-[var(--ui-accent)] text-white inline-flex items-center gap-1 text-xs font-semibold shadow-xs active:scale-95 transition shrink-0 whitespace-nowrap"
          >
            <Plus className="size-3.5 stroke-[2.5] shrink-0" />
            <span>新建</span>
          </button>

          <button
            type="button"
            aria-label="向左反缩进"
            onClick={() => {
              const id = focusedNodeId || doc.nodes[0]?.id;
              if (id) outdentNode(id);
            }}
            className="size-8.5 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800 shrink-0"
          >
            <IndentDecrease className="size-[17px]" />
          </button>

          <button
            type="button"
            aria-label="向右缩进"
            onClick={() => {
              const id = focusedNodeId || doc.nodes[0]?.id;
              if (id) indentNode(id);
            }}
            className="size-8.5 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800 shrink-0"
          >
            <IndentIncrease className="size-[17px]" />
          </button>

          <button
            type="button"
            aria-label="展开或折叠层级"
            onClick={() => {
              setQuickSettingsOpen(false);
              setMobileBarMoreOpen(false);
              setFoldMenuOpen((v) => !v);
            }}
            className={`size-8.5 rounded-full flex items-center justify-center shrink-0 transition ${
              foldMenuOpen
                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                : 'text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800'
            }`}
          >
            <ChevronsDownUp className="size-[17px]" />
          </button>

          <button
            type="button"
            aria-label="更多工具与收起底栏"
            onClick={() => {
              setFoldMenuOpen(false);
              setQuickSettingsOpen(false);
              setVoiceActionMenuOpen(false);
              setMobileBarMoreOpen((v) => !v);
            }}
            className={`size-8.5 rounded-full flex items-center justify-center shrink-0 transition ${
              mobileBarMoreOpen || quickSettingsOpen
                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                : 'text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800'
            }`}
          >
            <MoreHorizontal className="size-[18px]" />
          </button>
          </div>
          )}

          {/* Unified Voice Recognition + Smart Palette Button (Tap: choose Voice / Smart Palette · Long-press: open Smart Palette directly!) */}
          <div className="relative shrink-0">
            {voiceActionMenuOpen && !voiceActive && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setVoiceActionMenuOpen(false)}
                />
                <div className="absolute bottom-14 right-0 z-30 w-52 rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-[var(--app-bg)] dark:bg-slate-900 shadow-2xl p-1.5 space-y-1 animate-pop">
                  <button
                    type="button"
                    onClick={() => {
                      setVoiceActionMenuOpen(false);
                      void toggleQuickVoice();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left hover:bg-slate-100/80 dark:hover:bg-slate-800 active:bg-slate-100 dark:active:bg-slate-800 transition"
                  >
                    <span className="size-8 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-500 flex items-center justify-center shrink-0">
                      <Mic className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-slate-800 dark:text-slate-100 leading-tight">
                        语音识别输入
                      </div>
                      <div className="text-[10.5px] text-slate-400 leading-tight mt-0.5">
                        说话实时转文字写入大纲
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setVoiceActionMenuOpen(false);
                      openInAppSpotlight({ targetDocId: doc.id });
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left hover:bg-slate-100/80 dark:hover:bg-slate-800 active:bg-slate-100 dark:active:bg-slate-800 transition"
                  >
                    <span className="size-8 rounded-full bg-[var(--ui-accent-soft)] text-[var(--ui-accent)] flex items-center justify-center shrink-0">
                      <CloverAIIcon className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-slate-800 dark:text-slate-100 leading-tight">
                        智能调板输入
                      </div>
                      <div className="text-[10.5px] text-slate-400 leading-tight mt-0.5">
                        快速记事、改大纲、贴便签
                      </div>
                    </div>
                  </button>

                  <div className="px-2.5 pt-1 pb-0.5 text-center text-[10px] text-slate-400 border-t border-slate-100 dark:border-slate-800">
                    长按右下角按钮可直达智能调板
                  </div>
                </div>
              </>
            )}

            <button
              type="button"
              aria-label={voiceActive ? '停止语音输入' : '点击选择语音识别或智能调板，长按直达智能调板'}
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={() => {
                if (voiceActive) return;
                voiceLongPressFiredRef.current = false;
                if (voiceLongPressTimerRef.current !== null) {
                  window.clearTimeout(voiceLongPressTimerRef.current);
                }
                voiceLongPressTimerRef.current = window.setTimeout(() => {
                  voiceLongPressFiredRef.current = true;
                  voiceLongPressTimerRef.current = null;
                  setFoldMenuOpen(false);
                  setQuickSettingsOpen(false);
                  setVoiceActionMenuOpen(false);
                  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                    navigator.vibrate(18);
                  }
                  openInAppSpotlight({ targetDocId: doc.id });
                }, 420);
              }}
              onPointerUp={() => {
                if (voiceLongPressTimerRef.current !== null) {
                  window.clearTimeout(voiceLongPressTimerRef.current);
                  voiceLongPressTimerRef.current = null;
                }
              }}
              onPointerCancel={() => {
                if (voiceLongPressTimerRef.current !== null) {
                  window.clearTimeout(voiceLongPressTimerRef.current);
                  voiceLongPressTimerRef.current = null;
                }
              }}
              onPointerLeave={() => {
                if (voiceLongPressTimerRef.current !== null) {
                  window.clearTimeout(voiceLongPressTimerRef.current);
                  voiceLongPressTimerRef.current = null;
                }
              }}
              onClick={() => {
                if (voiceLongPressFiredRef.current) {
                  voiceLongPressFiredRef.current = false;
                  return;
                }
                setFoldMenuOpen(false);
                setQuickSettingsOpen(false);
                setMobileBarMoreOpen(false);
                if (voiceActive) {
                  setVoiceActionMenuOpen(false);
                  void toggleQuickVoice();
                } else {
                  setVoiceActionMenuOpen((v) => !v);
                }
              }}
              className={`mobile-spring-btn relative size-11 shrink-0 rounded-full flex items-center justify-center border shadow-[0_8px_24px_rgba(15,23,42,0.14)] transition select-none ${
                voiceActive
                  ? 'border-rose-400 bg-rose-500 text-white animate-pulse'
                  : voiceActionMenuOpen
                  ? 'border-[var(--ui-accent)] bg-[var(--ui-accent)] text-white'
                  : 'border-slate-200/85 dark:border-slate-700/80 bg-[var(--app-bg)]/95 dark:bg-slate-900/95 text-[var(--ui-accent-text)]'
              }`}
            >
              {voiceActive ? <MicOff className="size-5" /> : <Mic className="size-5" />}
              {!voiceActive && (
                <span
                  aria-hidden="true"
                  className={`absolute -top-0.5 -right-0.5 size-4 rounded-full border border-white dark:border-slate-900 flex items-center justify-center ${
                    voiceActionMenuOpen
                      ? 'bg-white text-[var(--ui-accent)]'
                      : 'bg-[var(--ui-accent)] text-white'
                  }`}
                >
                  <CloverAIIcon className="size-2.5" />
                </span>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
