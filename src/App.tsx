import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useDeviceMode } from './utils/platform';
import { useWorkspaceStore } from './store/useWorkspaceStore';
import { MobileBottomBar } from './components/MobileBottomBar';
import { MobileCreateSheet } from './components/MobileCreateSheet';
import { MobileSpotlightModal } from './components/MobileSpotlightModal';
import { MobileScanModal } from './components/MobileScanModal';
import { MobileProfileView } from './components/MobileProfileView';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { DocumentsOverview } from './components/DocumentsOverview';
import { OutlineEditor } from './components/OutlineEditor';
const MindMapView = React.lazy(() => import('./components/MindMapView').then((m) => ({ default: m.MindMapView })));
const WhiteboardView = React.lazy(() => import('./components/WhiteboardView').then((m) => ({ default: m.WhiteboardView })));
import { ProjectBoardView } from './components/ProjectBoardView';
import { StickyNotesView } from './components/StickyNotesView';
const PageGraphView = React.lazy(() => import('./components/PageGraphView').then((m) => ({ default: m.PageGraphView })));
import { TemplateGalleryView } from './components/TemplateGalleryView';
import { SidePreviewDrawer } from './components/SidePreviewDrawer';
import { AIAssistantDrawer } from './components/AIAssistantDrawer';
import { TabBar } from './components/TabBar';
import { CommandPalette } from './components/CommandPalette';
import { SettingsModal } from './components/SettingsModal';
import { AboutModal } from './components/AboutModal';
import { SuijiEasterEgg } from './components/SuijiEasterEgg';
import { AchievementToast } from './components/AchievementToast';
import { VinylPlayerModal } from './components/VinylPlayerModal';
import { AICreateModal } from './components/AICreateModal';
import { AICreateView } from './components/AICreateView';
import { ShareModal } from './components/ShareModal';
import { ImageLightbox } from './components/ImageLightbox';
import { OnboardingWizard } from './components/OnboardingWizard';
import { InteractiveTourOverlay } from './components/InteractiveTourOverlay';
const RefBoardView = React.lazy(() => import('./components/RefBoardView').then((m) => ({ default: m.RefBoardView })));
const VinylStudioView = React.lazy(() => import('./components/VinylStudioView').then((m) => ({ default: m.VinylStudioView })));
import { PasswordVaultView } from './components/PasswordVaultView';
import { TodoReminderWatcher } from './components/TodoReminderWatcher';
import { CloverAIIcon } from './components/CloverAIIcon';
import { GlobalVoiceButton } from './components/GlobalVoiceButton';
import { getEffectiveShortcut, matchesShortcut, toElectronAccelerator } from './utils/shortcuts';
import { applyUiThemePalette, setActiveCustomTagColors, setActiveTagColorScheme, setActiveUiSaturation } from './utils/colors';
import { applyGlobalFontSettings } from './utils/fonts';
import { applyGlobalDomLanguage } from './utils/domI18n';
import { DEFAULT_AI_PROVIDERS } from './store/useWorkspaceStore';
import { createDocumentFromImport } from './utils/importExport';
import { stripHtml } from './utils/tree';
import type { OutlineNode } from './types';
import { callAIChat } from './utils/aiClient';
import { exportToMarkdown, parseMarkdown } from './utils/importExport';
import { createNode } from './utils/tree';

const IS_QUICKNOTE_POPUP =
  typeof window !== 'undefined' && window.location.search.includes('mode=quicknote');
const IS_SPOTLIGHT_POPUP =
  typeof window !== 'undefined' && window.location.search.includes('mode=spotlight');

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || '界面渲染异常' };
  }
  componentDidCatch(error: Error) {
    console.error('[Suiji ErrorBoundary]', error);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="h-full w-full flex flex-col items-center justify-center gap-3 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 p-6">
          <div className="text-base font-bold">页面遇到意外异常，已自动保护数据</div>
          <div className="text-xs text-slate-400 max-w-md text-center">{this.state.message}</div>
          <button
            type="button"
            onClick={() => {
              useWorkspaceStore.getState().setSidebarFilter('all');
              this.setState({ hasError: false, message: '' });
            }}
            className="rounded-xl bg-[var(--ui-accent)] text-white px-4 py-2 text-xs font-medium hover:opacity-90"
          >
            恢复到「我的文档」
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App: React.FC = () => {
  return (
    <AppErrorBoundary>
      <MainApp />
    </AppErrorBoundary>
  );
};

const MainApp: React.FC = () => {
  const {
    hydrated,
    hydrate,
    sidebarOpen,
    setSidebarOpen,
    mainView,
    viewMode,
    setViewMode,
    theme,
    stickyNotes,
    settings,
    updateSettings,
    presentationMode,
    setPresentationMode,
    setMainView,
    createDocument,
    createFolder,
    addStickyNote,
    updateStickyNote,
    deleteStickyNote,
    persist,
    setCommandPaletteOpen,
    setSettingsOpen,
    setAboutOpen,
    easterEggOpen,
    easterEggCount,
    closeEasterEgg,
    unlockAchievement,
    aiAssistantOpen,
    setAiAssistantOpen,
    undo,
    redo,
    checkAppUpdate,
  } = useWorkspaceStore();

  const [lightboxState, setLightboxState] = useState<{
    src: string;
    onReplace?: (nextSrc: string) => void;
  } | null>(null);
  const [closePromptOpen, setClosePromptOpen] = useState(false);
  const [rememberCloseChoice, setRememberCloseChoice] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<{ src: string; onReplace?: (next: string) => void } | null>(null);
  const [mobileCreateOpen, setMobileCreateOpen] = useState(false);
  const deviceMode = useDeviceMode();
  const isMobile = deviceMode === 'mobile';
  const isTablet = deviceMode === 'tablet';

  useEffect(() => {
    const onOpenCreate = () => setMobileCreateOpen(true);
    window.addEventListener('suiji:open-mobile-create', onOpenCreate);
    return () => window.removeEventListener('suiji:open-mobile-create', onOpenCreate);
  }, []);

  // Silent background update check on startup (+ every 6 hours) so NEW/red-dot badges guide users seamlessly
  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void checkAppUpdate({ silent: true });
    }, 2500);
    const intervalId = window.setInterval(() => {
      void checkAppUpdate({ silent: true });
    }, 6 * 60 * 60 * 1000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [checkAppUpdate]);

  // Auto-collapse sidebar on mobile screens & after switching views/docs or opening modals on mobile
  const activeDocIdForMobile = useWorkspaceStore((s) => s.activeDocumentId);
  const settingsOpenForMobile = useWorkspaceStore((s) => s.settingsOpen);
  useEffect(() => {
    if (isMobile) setSidebarOpen(false);
  }, [isMobile, mainView, activeDocIdForMobile, settingsOpenForMobile, aiAssistantOpen, setSidebarOpen]);

  useEffect(() => {
    const onPreview = (ev: Event) => {
      const detail = (ev as CustomEvent).detail;
      if (typeof detail === 'string' && detail) {
        setLightboxImg({ src: detail });
      } else if (detail && typeof detail === 'object' && typeof detail.src === 'string') {
        setLightboxImg({ src: detail.src, onReplace: detail.onReplace });
      }
    };
    window.addEventListener('suiji:preview-image', onPreview);
    return () => window.removeEventListener('suiji:preview-image', onPreview);
  }, []);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const [splitRatio, setSplitRatio] = useState<number>(() => settings.splitRatio ?? 50);
  const [draggingSplit, setDraggingSplit] = useState(false);

  useEffect(() => {
    if (typeof settings.splitRatio === 'number') {
      setSplitRatio(settings.splitRatio);
    }
  }, [settings.splitRatio]);

  useEffect(() => {
    if (!draggingSplit) return;
    let latestRatio = splitRatio;
    const onMove = (e: PointerEvent) => {
      const box = splitContainerRef.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      if (rect.width < 100) return;
      const pct = Math.min(80, Math.max(20, ((e.clientX - rect.left) / rect.width) * 100));
      latestRatio = Number(pct.toFixed(2));
      setSplitRatio(latestRatio);
    };
    const onUp = () => {
      setDraggingSplit(false);
      updateSettings({ splitRatio: latestRatio });
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [draggingSplit, splitRatio, updateSettings]);

  useEffect(() => {
    const onPreview = (e: Event) => {
      const detail = (
        e as CustomEvent<string | { src: string; onReplace?: (nextSrc: string) => void }>
      ).detail;
      if (!detail) return;
      if (typeof detail === 'string') {
        setLightboxState({ src: detail });
      } else if (detail.src) {
        setLightboxState(detail);
      }
    };
    window.addEventListener('suiji:preview-image', onPreview);
    return () => window.removeEventListener('suiji:preview-image', onPreview);
  }, []);

  useEffect(() => {
    void hydrate().then(() => {
      setTimeout(() => {
        unlockAchievement('ach_first_open');
      }, 900);
    });
  }, [hydrate, unlockAchievement]);

  // Listen to Electron close-confirmation request & system tray context menu actions
  useEffect(() => {
    const offClose = window.electronAPI?.onCloseRequested?.(() => {
      setRememberCloseChoice(false);
      setClosePromptOpen(true);
    });
    const offTray = window.electronAPI?.onTrayAction?.((action) => {
      if (action === 'new-doc') {
        createDocument('', null);
      } else if (action === 'new-folder') {
        createFolder('新建文件夹', null);
        setMainView('home');
      } else if (action === 'quick-note') {
        setMainView('notes');
        addStickyNote('', 'yellow', { style: 'memo', title: '今日速记' });
      } else if (action === 'open-kanban') {
        setMainView('kanban');
      } else if (action === 'save-now') {
        void persist();
      } else if (action === 'open-settings') {
        setSettingsOpen(true);
      } else if (action === 'open-about') {
        setAboutOpen(true);
      }
    });
    return () => {
      if (offClose) offClose();
      if (offTray) offTray();
    };
  }, [createDocument, createFolder, addStickyNote, setMainView, persist, setSettingsOpen, setAboutOpen]);

  // Keep module-level tag scheme & saturation in sync before child components render
  setActiveTagColorScheme(settings.tagColorScheme);
  setActiveCustomTagColors(settings.customTagColors);
  setActiveUiSaturation(settings.uiSaturation);

  useEffect(() => {
    const lang = settings.language ?? 'zh-CN';
    document.documentElement.lang = lang === 'en' ? 'en' : lang === 'zh-TW' ? 'zh-Hant' : 'zh-CN';
  }, [settings.language]);

  // Apply UI theme palette, global color saturation & overall surface shell CSS variables globally
  useEffect(() => {
    applyUiThemePalette(
      settings.uiPalette,
      settings.customUiPalette,
      theme === 'dark',
      settings.uiSurface,
      settings.customUiSurface,
      settings.uiSaturation
    );
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('suiji-ui-theme-sync');
        ch.postMessage({
          type: 'ui-theme',
          isDark: theme === 'dark',
          uiPalette: settings.uiPalette,
          customUiPalette: settings.customUiPalette,
          uiSurface: settings.uiSurface,
          customUiSurface: settings.customUiSurface,
          uiSaturation: settings.uiSaturation,
          settings,
        });
        ch.close();
      }
    } catch {
      // ignore
    }
  }, [
    settings.uiPalette,
    settings.customUiPalette,
    settings.uiSurface,
    settings.customUiSurface,
    settings.uiSaturation,
    settings.tagColorScheme,
    settings.customTagColors,
    theme,
  ]);

  // Apply global software UI scale (Electron webFrame zoom), UI base font size & global small-text customizer
  useEffect(() => {
    const scale = Math.max(0.85, Math.min(1.25, settings.uiScale ?? 1));
    const uiFont = Math.max(13, Math.min(20, settings.uiFontSize ?? 16));
    if (window.electronAPI?.setZoomFactor) {
      window.electronAPI.setZoomFactor(scale);
      document.documentElement.style.fontSize = `${uiFont}px`;
    } else {
      // Browser/PWA fallback: combine uiScale with uiFont cleanly on root rem size
      document.documentElement.style.fontSize = `${(uiFont * scale).toFixed(2)}px`;
    }

    const smallSize = settings.uiSmallTextSize;
    const smallWeight = settings.uiSmallTextWeight;
    const hasSmallCustom =
      (typeof smallSize === 'number' && smallSize !== 12) ||
      (smallWeight !== undefined && smallWeight !== 'normal');
    if (hasSmallCustom) {
      const sz = Math.max(11, Math.min(15, smallSize ?? 12));
      const wt = smallWeight === 'semibold' ? '600' : smallWeight === 'medium' ? '500' : '400';
      document.documentElement.style.setProperty('--ui-small-text-size', `${sz}px`);
      document.documentElement.style.setProperty('--ui-small-text-weight', wt);
      document.documentElement.setAttribute('data-small-text-custom', '1');
    } else {
      document.documentElement.removeAttribute('data-small-text-custom');
      document.documentElement.style.removeProperty('--ui-small-text-size');
      document.documentElement.style.removeProperty('--ui-small-text-weight');
    }
  }, [settings.uiScale, settings.uiFontSize, settings.uiSmallTextSize, settings.uiSmallTextWeight]);

  // Register user-imported custom fonts (with safe ASCII alias so names like "【岚】芊柔体" always work!)
  // & apply chosen font family / weight globally across html, body, #root, buttons, inputs & portals when fontScope === 'global'.
  useEffect(() => {
    applyGlobalFontSettings(settings);
  }, [settings.fontFamily, settings.fontScope, settings.fontWeight, settings.customFonts]);

  // Apply global UI language (zh-CN / zh-TW / en / zh-EN) across the entire app & portals
  useEffect(() => {
    const lang = settings.language ?? 'zh-CN';
    try {
      localStorage.setItem('suiji-ui-language', lang);
    } catch {
      // ignore
    }
    applyGlobalDomLanguage(lang);
  }, [settings.language, hydrated]);

  // Sync global shortcuts (Spotlight, Screenshot F1, Pin Clipboard F3, QuickNote, Main Window) to Electron
  useEffect(() => {
    if (!hydrated) return;
    const sp = getEffectiveShortcut(settings.shortcuts, 'spotlight');
    const sc = getEffectiveShortcut(settings.shortcuts, 'screenshot');
    const pc = getEffectiveShortcut(settings.shortcuts, 'pinClipboard');
    const qn = getEffectiveShortcut(settings.shortcuts, 'quickNote');
    const tm = getEffectiveShortcut(settings.shortcuts, 'toggleMainWindow');
    void window.electronAPI?.syncGlobalShortcuts?.({
      spotlight: toElectronAccelerator(sp),
      screenshot: toElectronAccelerator(sc),
      pinClipboard: toElectronAccelerator(pc),
      quickNote: toElectronAccelerator(qn),
      toggleMainWindow: toElectronAccelerator(tm),
    });
  }, [hydrated, settings.shortcuts]);

  // Receive images sent from Snipaste screenshot overlay, Pinned images, or detached RefBoard
  useEffect(() => {
    const off = window.electronAPI?.onIncomingImage?.(async (payload) => {
      if (!payload?.dataUrl) return;
      if (payload.target === 'active-doc') {
        const st = useWorkspaceStore.getState();
        let targetDocId = st.activeDocumentId;
        if (!targetDocId || !st.documents.some((d) => d.id === targetDocId && !d.deleted)) {
          targetDocId = st.createDocument(payload.name || '截图笔记', null);
        }
        const doc = useWorkspaceStore.getState().documents.find((d) => d.id === targetDocId);
        if (doc) {
          const imgNode = createNode('');
          imgNode.images = [payload.dataUrl];
          st.updateNodes([...doc.nodes, imgNode]);
          st.setMainView('editor');
        }
      } else if (payload.target === 'refboard') {
        // If user is not currently on embedded RefBoardView, measure real dimensions and save directly!
        if (useWorkspaceStore.getState().mainView !== 'refboard') {
          const dims = await new Promise<{ w: number; h: number; nw: number; nh: number }>((resolve) => {
            const img = new Image();
            img.onload = () => {
              const nw = img.naturalWidth || 400;
              const nh = img.naturalHeight || 300;
              let w = nw;
              let h = nh;
              if (w > 640 || h > 640) {
                const r = Math.min(640 / w, 640 / h);
                w = Math.round(w * r);
                h = Math.round(h * r);
              }
              resolve({ w, h, nw, nh });
            };
            img.onerror = () => resolve({ w: 400, h: 300, nw: 400, nh: 300 });
            img.src = payload.dataUrl;
          });
          const res = await window.electronAPI?.loadRefBoards?.();
          const existing =
            res?.ok && res.data && typeof res.data === 'object'
              ? (res.data as { boards: Array<{ id: string; name: string; items: unknown[]; bgStyle?: string; createdAt: number }>; activeBoardId: string })
              : {
                  activeBoardId: 'board-default',
                  boards: [{ id: 'board-default', name: '默认参考板', items: [], bgStyle: 'light', createdAt: Date.now() }],
                };
          const activeId = existing.activeBoardId || existing.boards[0]?.id;
          const next = {
            ...existing,
            boards: existing.boards.map((b) =>
              b.id === activeId
                ? {
                    ...b,
                    items: [
                      ...(b.items || []),
                      {
                        id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        kind: 'image',
                        src: payload.dataUrl,
                        name: payload.name || '截图参考',
                        x: 120 + ((b.items?.length || 0) % 5) * 28,
                        y: 120 + ((b.items?.length || 0) % 5) * 28,
                        width: dims.w,
                        height: dims.h,
                        naturalWidth: dims.nw,
                        naturalHeight: dims.nh,
                        rotation: 0,
                        flipH: false,
                        grayscale: false,
                        opacity: 1,
                        zIndex: (b.items?.length || 0) + 1,
                      },
                    ],
                  }
                : b
            ),
          };
          await window.electronAPI?.saveRefBoards?.(next);
        }
      }
    });
    return () => {
      if (off) off();
    };
  }, []);

  // Keep standalone QuickNote floating window in sync with live sticky notes
  useEffect(() => {
    if (!hydrated) return;
    void window.electronAPI?.broadcastStickyNotes?.(stickyNotes);
  }, [hydrated, stickyNotes]);

  // Global Ctrl+Space Floating AI Spotlight State Sync + Multi-Turn Contextual Command Executor
  useEffect(() => {
    const pushStateToSpotlight = () => {
      const store = useWorkspaceStore.getState();
      const providers = (store.settings.aiProviders ?? DEFAULT_AI_PROVIDERS).map((p) => ({
        id: p.id,
        name: p.name,
        activeModel: p.activeModel,
        hasKey: Boolean(p.apiKey?.trim()),
      }));
      const activeList = store.documents.filter((d) => !d.deleted);
      const currentDoc = store.activeDocumentId
        ? activeList.find((d) => d.id === store.activeDocumentId)
        : null;
      const otherRecent = activeList
        .filter((d) => !currentDoc || d.id !== currentDoc.id)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, currentDoc ? 4 : 5);
      const recentDocs = [
        ...(currentDoc ? [{ id: currentDoc.id, title: currentDoc.title || '无标题文档', isCurrent: true }] : []),
        ...otherRecent.map((d) => ({ id: d.id, title: d.title || '无标题文档', isCurrent: false })),
      ];
      void window.electronAPI?.syncSpotlightState?.({
        providers,
        activeProviderId: store.settings.activeProviderId,
        recentDocs,
        isDark: store.theme === 'dark',
        spotlightStyle: store.settings.spotlightStyle,
      });
    };

    const offReqState = window.electronAPI?.onSpotlightRequestState?.(pushStateToSpotlight);

    const offSpotlight = window.electronAPI?.onSpotlightCommand?.(async (rawPayload) => {
      const prompt = String(rawPayload.prompt || '').trim();
      const mode = String(rawPayload.mode || 'auto');
      const engineChoice = String(rawPayload.engineChoice || 'auto');
      const explicitTargetDocId = typeof rawPayload.targetDocId === 'string' ? rawPayload.targetDocId : undefined;
      const attachedFile = rawPayload.attachedFile as { name: string; text: string } | null | undefined;
      const attachedImage = rawPayload.attachedImage as { name: string; dataUrl: string } | null | undefined;

      if (!prompt) return;
      const store = useWorkspaceStore.getState();
      const reply = (ok: boolean, summary: string, docId?: string, docTitle?: string) => {
        void window.electronAPI?.sendSpotlightResult?.({ ok, summary, docId, docTitle });
        pushStateToSpotlight();
      };

      try {
        // Instant navigation shortcuts
        if (mode === 'auto' && /^打开?(项目)?看板/.test(prompt)) {
          store.setMainView('kanban');
          reply(true, '已为你切换到「项目看板与排期」');
          return;
        }
        if (mode === 'auto' && /^打开?便利贴/.test(prompt)) {
          store.setMainView('notes');
          reply(true, '已为你切换到「便利贴速记」');
          return;
        }
        if (mode === 'auto' && /^打开?(页面)?关系图/.test(prompt)) {
          store.setMainView('graph');
          reply(true, '已为你切换到「页面关系图」');
          return;
        }
        if (mode === 'auto' && /^打开?设置/.test(prompt)) {
          store.setSettingsOpen(true);
          reply(true, '已为你打开「偏好设置」');
          return;
        }

        // Direct Sticky Note mode
        if (mode === 'note' || (mode === 'auto' && /^(贴|记|新建)(一张|个)?便利贴/.test(prompt))) {
          const content = prompt.replace(/^(贴|记|新建)(一张|个)?便利贴[：:\s]*/, '') || prompt;
          store.addStickyNote(content, 'yellow', { style: 'memo', title: '全局速记' });
          reply(true, `已贴上便利贴：「${content.slice(0, 24)}」`);
          return;
        }

        // Direct Kanban task mode
        if (mode === 'kanban') {
          const today = new Date().toISOString().slice(0, 10);
          const id = store.createDocument(prompt.slice(0, 32), null, {
            projectStatus: store.kanbanColumns[0]?.id || 'idea',
            startDate: today,
            endDate: today,
            summary: prompt,
          });
          reply(true, `已加入项目看板：「${prompt.slice(0, 24)}」`, id, prompt.slice(0, 32));
          return;
        }

        // Resolve target document for continuous / existing-note modification
        let targetDoc = explicitTargetDocId
          ? store.documents.find((d) => d.id === explicitTargetDocId && !d.deleted)
          : undefined;
        if (!targetDoc && mode === 'auto') {
          // Also match if user explicitly named an existing document title with modify intent
          const wantsModify = /修改|润色|补充|扩写|精简|改一下|加上|更新|优化/.test(prompt);
          if (wantsModify) {
            targetDoc = store.documents.find(
              (d) => !d.deleted && d.title && d.title.length >= 2 && prompt.includes(d.title)
            );
          }
        }

        // Resolve AI provider according to user's engineChoice
        const providers = store.settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
        const chosenProv =
          engineChoice === 'local'
            ? null
            : engineChoice === 'auto'
            ? providers.find((p) => p.id === store.settings.activeProviderId) ?? providers[0]
            : providers.find((p) => p.id === engineChoice) ?? providers[0];

        const extraContext = attachedFile
          ? `\n\n参考附件《${attachedFile.name}》内容：\n${attachedFile.text.slice(0, 8000)}`
          : '';

        // Branch 1: Modify an existing / just-created document in-place!
        if (targetDoc) {
          const curMd = exportToMarkdown(targetDoc);
          if (chosenProv?.apiKey?.trim()) {
            const md = await callAIChat(
              chosenProv,
              [
                {
                  role: 'system',
                  content:
                    '你是「随记」桌面端智能大纲编辑助手。请严格根据用户的修改指令，在保留原有核心信息的基础上修改下方大纲，只返回修改后的完整中文 Markdown 列表大纲（不要多余解释）。',
                },
                {
                  role: 'user',
                  content: `文档标题：${targetDoc.title}\n\n当前文档内容：\n${curMd.slice(0, 10000)}${extraContext}\n\n修改要求：${prompt}`,
                },
              ],
              { temperature: 0.45 }
            );
            const parsed = parseMarkdown(md, targetDoc.title);
            const finalNodes = attachedImage
              ? [createNode(attachedImage.name, { image: attachedImage.dataUrl }), ...parsed.nodes]
              : parsed.nodes;
            store.updateDocumentNodes(targetDoc.id, finalNodes, true);
            store.selectDocument(targetDoc.id);
            reply(
              true,
              `已智能修改《${targetDoc.title || '无标题文档'}》（可继续输入要求修改，Ctrl+Z 可撤销）`,
              targetDoc.id,
              targetDoc.title || '无标题文档'
            );
            return;
          } else {
            // Local engine fallback: append user's note/image cleanly to target doc
            const appended = [
              ...targetDoc.nodes,
              createNode(prompt, attachedImage ? { image: attachedImage.dataUrl } : undefined),
            ];
            store.updateDocumentNodes(targetDoc.id, appended, true);
            store.selectDocument(targetDoc.id);
            reply(
              true,
              `已本地追加内容到《${targetDoc.title || '无标题文档'}》`,
              targetDoc.id,
              targetDoc.title || '无标题文档'
            );
            return;
          }
        }

        // Branch 2: Create a brand new structured outline document (with optional file/image context!)
        if (chosenProv?.apiKey?.trim()) {
          const md = await callAIChat(
            chosenProv,
            [
              {
                role: 'system',
                content:
                  '你是「随记」桌面端全局 AI 助手。请根据用户的想法或附件内容，直接输出一份结构清晰、可直接使用的中文 Markdown 大纲（第一行 # 标题，下面用 - 分级列表），不要多余废话。',
              },
              { role: 'user', content: `${prompt}${extraContext}` },
            ],
            { temperature: 0.5 }
          );
          const parsed = parseMarkdown(md, attachedFile?.name.replace(/\.[^.]+$/, '') || prompt.slice(0, 24));
          const finalNodes = attachedImage
            ? [createNode(attachedImage.name, { image: attachedImage.dataUrl }), ...parsed.nodes]
            : parsed.nodes;
          const docTitle = parsed.title || prompt.slice(0, 24);
          const id = store.createDocument(docTitle, null, {
            nodes: finalNodes,
            category: 'AI 创作',
          });
          reply(true, `已生成大纲《${docTitle}》，可继续直接输入要求修改它`, id, docTitle);
        } else {
          const baseTitle = attachedFile?.name.replace(/\.[^.]+$/, '') || prompt.slice(0, 24);
          const parsed = parseMarkdown(
            attachedFile ? attachedFile.text : `# ${baseTitle}\n- ${prompt}`,
            baseTitle
          );
          const finalNodes = attachedImage
            ? [createNode(attachedImage.name, { image: attachedImage.dataUrl }), ...parsed.nodes]
            : parsed.nodes;
          const id = store.createDocument(baseTitle, null, { nodes: finalNodes });
          reply(true, `已使用本地引擎创建《${baseTitle}》，可继续输入要求追加修改`, id, baseTitle);
        }
      } catch (err) {
        reply(false, `执行失败：${err instanceof Error ? err.message : String(err)}`);
      }
    });
    return () => {
      if (offReqState) offReqState();
      if (offSpotlight) offSpotlight();
    };
  }, []);

  // Receive creates/updates/deletes committed from the floating QuickNote window
  useEffect(() => {
    const offCommit = window.electronAPI?.onQuickNoteCommit?.((payload) => {
      if (payload.action === 'sync-todos' && Array.isArray(payload.todos)) {
        useWorkspaceStore.getState().setTodoItems(payload.todos);
        return;
      }
      if (payload.action === 'create') {
        addStickyNote(payload.content ?? '', payload.color ?? 'yellow', {
          id: payload.id,
          title: payload.title,
          style: payload.style ?? 'memo',
        });
      } else if (payload.action === 'update' && payload.id) {
        updateStickyNote(payload.id, {
          title: payload.title,
          content: payload.content ?? '',
          color: payload.color ?? 'yellow',
        });
      } else if (payload.action === 'delete' && payload.id) {
        deleteStickyNote(payload.id);
      } else if (payload.action === 'open-main') {
        setMainView('notes');
      }
    });
    return () => {
      if (offCommit) offCommit();
    };
  }, [addStickyNote, updateStickyNote, deleteStickyNote, setMainView]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const sc = settings.shortcuts;
      if (matchesShortcut(e, getEffectiveShortcut(sc, 'screenshot'))) {
        e.preventDefault();
        void window.electronAPI?.startScreenshot?.();
        return;
      }
      if (matchesShortcut(e, getEffectiveShortcut(sc, 'pinClipboard'))) {
        e.preventDefault();
        void window.electronAPI?.pinClipboardImage?.();
        return;
      }
      if (matchesShortcut(e, getEffectiveShortcut(sc, 'quickNote'))) {
        e.preventDefault();
        void window.electronAPI?.toggleQuickNote?.();
        return;
      }
      if (matchesShortcut(e, getEffectiveShortcut(sc, 'toggleAlwaysOnTop'))) {
        e.preventDefault();
        void (async () => {
          const cur = await window.electronAPI?.getAlwaysOnTop?.();
          await window.electronAPI?.setAlwaysOnTop?.(!cur);
        })();
        return;
      }
      if (matchesShortcut(e, getEffectiveShortcut(sc, 'commandPalette'))) {
        e.preventDefault();
        setCommandPaletteOpen(true);
        return;
      }
      if (matchesShortcut(e, getEffectiveShortcut(sc, 'openSettings'))) {
        e.preventDefault();
        setSettingsOpen(true);
        return;
      }
      if (matchesShortcut(e, getEffectiveShortcut(sc, 'newDocument'))) {
        e.preventDefault();
        createDocument('', null);
        return;
      }
      if (matchesShortcut(e, getEffectiveShortcut(sc, 'openStickyNotes'))) {
        e.preventDefault();
        setMainView('notes');
        return;
      }
      if (matchesShortcut(e, getEffectiveShortcut(sc, 'openRefBoard'))) {
        e.preventDefault();
        setMainView('refboard');
        return;
      }
      if (matchesShortcut(e, getEffectiveShortcut(sc, 'toggleSidebar'))) {
        e.preventDefault();
        setSidebarOpen(!sidebarOpen);
        return;
      }
      if (matchesShortcut(e, getEffectiveShortcut(sc, 'switchOutline'))) {
        e.preventDefault();
        setViewMode('outline');
        return;
      }
      if (matchesShortcut(e, getEffectiveShortcut(sc, 'switchSplit'))) {
        e.preventDefault();
        setViewMode('split');
        return;
      }
      if (matchesShortcut(e, getEffectiveShortcut(sc, 'switchMindMap'))) {
        e.preventDefault();
        setViewMode('mindmap');
        return;
      }
      if (matchesShortcut(e, getEffectiveShortcut(sc, 'switchWhiteboard'))) {
        e.preventDefault();
        setViewMode('whiteboard');
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (document.activeElement as HTMLElement)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          undo();
        }
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))
      ) {
        e.preventDefault();
        redo();
      } else if (e.key === 'Escape' && presentationMode) {
        setPresentationMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    settings.shortcuts,
    sidebarOpen,
    setSidebarOpen,
    setViewMode,
    setMainView,
    createDocument,
    setCommandPaletteOpen,
    setSettingsOpen,
    undo,
    redo,
    presentationMode,
    setPresentationMode,
  ]);

  const [dropImportToast, setDropImportToast] = useState<string | null>(null);
  const dropToastTimerRef = useRef<number | null>(null);
  const showDropImportToast = React.useCallback((msg: string) => {
    setDropImportToast(msg);
    if (dropToastTimerRef.current) window.clearTimeout(dropToastTimerRef.current);
    dropToastTimerRef.current = window.setTimeout(() => {
      setDropImportToast(null);
      dropToastTimerRef.current = null;
    }, 3200);
  }, []);

  // Global drag-and-drop import for shared .suiji / .md / .opml note files:
  // If a document is currently open, import directly into it; otherwise create/open a new document.
  useEffect(() => {
    const isNoteFile = (name: string) => /\.(suiji|md|markdown|opml)$/i.test(name);
    const rekeyNodes = (nodes: OutlineNode[]): OutlineNode[] =>
      nodes.map((n) => ({
        ...n,
        id: `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        children: Array.isArray(n.children) ? rekeyNodes(n.children) : [],
      }));

    const onDragOver = (e: DragEvent) => {
      if (e.defaultPrevented) return;
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      }
    };

    const onDrop = (e: DragEvent) => {
      const files = Array.from(e.dataTransfer?.files ?? []);
      const noteFiles = files.filter((f) => isNoteFile(f.name));
      if (noteFiles.length === 0) return;

      e.preventDefault();
      e.stopPropagation();

      void (async () => {
        for (const file of noteFiles) {
          try {
            const text = await file.text();
            const extMatch = file.name.toLowerCase().match(/\.(suiji|md|markdown|opml)$/);
            const ext = extMatch ? `.${extMatch[1]}` : '.md';
            const state = useWorkspaceStore.getState();
            const openDoc =
              state.mainView === 'editor' && state.activeDocumentId
                ? state.documents.find((d) => d.id === state.activeDocumentId && !d.deleted) ?? null
                : null;

            const mergeIntoOpenDoc = (incomingTitle: string, incomingNodes: OutlineNode[]) => {
              if (!openDoc) return;
              const freshNodes = rekeyNodes(incomingNodes);
              const isBlankDoc =
                openDoc.nodes.length === 1 &&
                !stripHtml(openDoc.nodes[0].content || '').trim() &&
                openDoc.nodes[0].children.length === 0 &&
                !openDoc.nodes[0].image &&
                !openDoc.nodes[0].tableData &&
                !openDoc.nodes[0].inlineMindMapData &&
                !(openDoc.nodes[0].embeds && openDoc.nodes[0].embeds.length > 0);
              const nextNodes = isBlankDoc ? freshNodes : [...openDoc.nodes, ...freshNodes];
              state.updateDocumentNodes(openDoc.id, nextNodes, true);
              if (
                incomingTitle &&
                (!openDoc.title?.trim() || openDoc.title.trim() === '无标题文档')
              ) {
                state.renameDocument(openDoc.id, incomingTitle);
              }
              showDropImportToast(`已导入「${incomingTitle || file.name}」到当前文档`);
            };

            if (ext === '.suiji') {
              const data = JSON.parse(text);
              if (
                data &&
                (data.type === 'suiji-share' || data.kind === 'suiji-share' || data.kind === 'suiji-share-v1') &&
                Array.isArray(data.documents) &&
                data.documents.length > 0
              ) {
                if (openDoc && data.documents.length === 1 && Array.isArray(data.documents[0].nodes)) {
                  mergeIntoOpenDoc(
                    data.documents[0].title || file.name.replace(/\.suiji$/i, ''),
                    data.documents[0].nodes
                  );
                } else {
                  const count = state.importSharePackage(
                    Array.isArray(data.folders) ? data.folders : [],
                    data.documents,
                    openDoc?.folderId ?? null
                  );
                  showDropImportToast(`已导入随记分享包（共 ${count} 篇文档）`);
                }
                continue;
              }
              if (data && Array.isArray(data.nodes)) {
                const docTitle =
                  typeof data.title === 'string' && data.title.trim()
                    ? data.title.trim()
                    : file.name.replace(/\.suiji$/i, '');
                if (openDoc) {
                  mergeIntoOpenDoc(docTitle, data.nodes);
                } else {
                  const now = Date.now();
                  state.importDocument({
                    id: `doc_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
                    title: docTitle,
                    folderId: null,
                    nodes: rekeyNodes(data.nodes),
                    createdAt: now,
                    updatedAt: now,
                  });
                  showDropImportToast(`已导入新文档「${docTitle}」`);
                }
                continue;
              }
            }

            // Markdown / OPML
            const parsedDoc = createDocumentFromImport(
              file.name,
              ext === '.markdown' ? '.md' : ext,
              text,
              openDoc?.folderId ?? null
            );
            if (openDoc) {
              mergeIntoOpenDoc(parsedDoc.title, parsedDoc.nodes);
            } else {
              state.importDocument(parsedDoc);
              showDropImportToast(`已导入新文档「${parsedDoc.title}」`);
            }
          } catch (err) {
            console.error('[App] Drag-drop note import failed:', err);
            showDropImportToast(`导入「${file.name}」失败，请确认文件格式有效`);
          }
        }
      })();
    };

    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop, true);
    return () => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop, true);
    };
  }, [showDropImportToast]);

  if (!hydrated) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-white dark:bg-slate-900 text-slate-400 text-sm">
        正在加载本地工作区...
      </div>
    );
  }

  return (
    <div className="h-full w-full flex flex-col bg-[var(--app-bg)] text-slate-900 dark:text-slate-100 overflow-hidden">
      {!presentationMode && <TopBar />}

      {presentationMode && (
        <button
          type="button"
          onClick={() => setPresentationMode(false)}
          className="fixed top-4 left-4 z-50 inline-flex items-center gap-1.5 rounded-full bg-slate-900/80 text-white px-3 py-1.5 text-xs shadow-lg hover:bg-slate-800"
        >
          <X className="w-3.5 h-3.5" /> 退出演示 (Esc)
        </button>
      )}

      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Desktop Sidebar with symmetric 0fr <-> 1fr grid slide transition (smooth on BOTH expand & collapse, zero transform when open so ClearType stays 100% sharp) */}
        {!presentationMode && !isMobile && !(isTablet && typeof window !== 'undefined' && window.innerWidth < 1024) && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: sidebarOpen ? '1fr' : '0fr',
              opacity: sidebarOpen ? 1 : 0,
              transition: 'grid-template-columns 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
            }}
            aria-hidden={!sidebarOpen}
            className={`shrink-0 h-full overflow-hidden ${sidebarOpen ? '' : 'pointer-events-none'}`}
          >
            <div className="min-w-0 h-full overflow-hidden flex">
              <Sidebar />
            </div>
          </div>
        )}
        {/* Mobile / Narrow Tablet Overlay Drawer with full-screen backdrop & clean visibility cutoff */}
        {!presentationMode && (isMobile || (isTablet && typeof window !== 'undefined' && window.innerWidth < 1024)) && (
          <div
            style={{
              visibility: sidebarOpen ? 'visible' : 'hidden',
              transition: sidebarOpen ? 'visibility 0s linear 0s' : 'visibility 0s linear 260ms',
            }}
            aria-hidden={!sidebarOpen}
            className={`fixed inset-0 z-[80] ${sidebarOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
          >
            {/* Full-viewport backdrop (never flex-1 beside translated drawer, preventing vertical split seam) */}
            <div
              onClick={() => setSidebarOpen(false)}
              className={`absolute inset-0 bg-slate-900/35 transition-opacity duration-200 ${
                sidebarOpen ? 'opacity-100' : 'opacity-0'
              }`}
            />
            <div
              style={{
                transform: sidebarOpen ? 'translateX(0)' : 'translateX(-104%)',
                transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className={`absolute left-0 top-0 bottom-0 z-10 max-w-[82vw] flex ${
                sidebarOpen ? 'shadow-2xl' : 'shadow-none'
              }`}
            >
              <Sidebar />
            </div>
          </div>
        )}

        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {!presentationMode && !isMobile && <TabBar />}
          <main
            data-tour={mainView === 'editor' ? 'outline-editor' : undefined}
            className="flex-1 flex min-w-0 min-h-0 overflow-hidden"
          >
            <React.Suspense fallback={null}>
            {mainView === 'home' && <DocumentsOverview />}
            {mainView === 'kanban' && <ProjectBoardView />}
            {mainView === 'notes' && <StickyNotesView />}
            {mainView === 'graph' && <PageGraphView />}
            {mainView === 'templates' && <TemplateGalleryView />}
            {mainView === 'ai-create' && <AICreateView />}
            {mainView === 'refboard' && <RefBoardView />}
            {mainView === 'vinyl' && !isMobile && <VinylStudioView />}
            {mainView === 'vinyl' && isMobile && <DocumentsOverview />}
            {mainView === 'passwords' && <PasswordVaultView />}
            {mainView === 'profile' && <MobileProfileView />}
            {mainView === 'editor' && (
              <>
                {viewMode === 'outline' && <OutlineEditor />}
                {viewMode === 'mindmap' && <MindMapView />}
                {viewMode === 'whiteboard' && <WhiteboardView />}
                {viewMode === 'split' && (
                  <div ref={splitContainerRef} className="relative flex-1 flex h-full min-w-0 overflow-hidden">
                    {draggingSplit && <div className="fixed inset-0 z-50 cursor-col-resize" />}
                    <div
                      style={{ width: `${splitRatio}%` }}
                      className="h-full flex min-w-0 shrink-0 overflow-hidden"
                    >
                      <OutlineEditor />
                    </div>
                    <div
                      role="separator"
                      aria-orientation="vertical"
                      title="拖动调整左右分屏宽度 · 双击恢复 1:1"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        setDraggingSplit(true);
                      }}
                      onDoubleClick={() => {
                        setSplitRatio(50);
                        updateSettings({ splitRatio: 50 });
                      }}
                      style={{ touchAction: 'none' }}
                      className={`group/split relative w-3 -mx-[5px] z-20 shrink-0 cursor-col-resize touch-none flex items-center justify-center transition-colors ${
                        draggingSplit ? 'bg-slate-300/60 dark:bg-slate-600/60' : 'hover:bg-slate-200/60 dark:hover:bg-slate-700/50'
                      }`}
                    >
                      <div className="w-px h-full bg-slate-200 dark:bg-slate-800 group-hover/split:bg-slate-400 dark:group-hover/split:bg-slate-500 transition-colors" />
                      <div className="absolute top-1/2 -translate-y-1/2 w-1 h-9 rounded-full bg-slate-300 dark:bg-slate-600 opacity-60 group-hover/split:opacity-100 group-hover/split:bg-slate-500 transition" />
                    </div>
                    <div className="flex-1 h-full flex min-w-0 overflow-hidden">
                      <MindMapView />
                    </div>
                  </div>
                )}
              </>
            )}
            </React.Suspense>
          </main>
        </div>

        {!presentationMode && <SidePreviewDrawer />}
        {!presentationMode && <AIAssistantDrawer />}
      </div>

      {/* Mobile Native-Style Bottom Navigation Bar & Tablet Bottom Quick-Create Dock */}
      {isMobile && !presentationMode && mainView !== 'editor' && (
        <MobileBottomBar variant="mobile" onOpenCreate={() => setMobileCreateOpen(true)} />
      )}
      {isTablet && !presentationMode && (
        <MobileBottomBar variant="tablet" onOpenCreate={() => setMobileCreateOpen(true)} />
      )}
      <MobileCreateSheet open={mobileCreateOpen} onClose={() => setMobileCreateOpen(false)} />
      <MobileSpotlightModal />
      <MobileScanModal />

      <CommandPalette />
      <SettingsModal />
      <AboutModal />
      {!isMobile && <VinylPlayerModal />}
      {!isMobile && <AchievementToast />}
      {!isMobile && easterEggOpen && (
        <SuijiEasterEgg triggerCount={easterEggCount} onDone={closeEasterEgg} />
      )}
      <AICreateModal />
      <ShareModal />
      <ImageLightbox
        src={lightboxState?.src ?? null}
        onReplace={lightboxState?.onReplace}
        onClose={() => setLightboxState(null)}
      />
      <OnboardingWizard />
      <InteractiveTourOverlay />

      {/* Bottom-Right Floating Voice Button (shown on non-Outline & non-AI-Create views) */}
      {!isMobile &&
        !presentationMode &&
        mainView !== 'ai-create' &&
        !(mainView === 'editor' && (viewMode === 'outline' || viewMode === 'split')) && (
          <GlobalVoiceButton
            elevatedBottom={mainView === 'editor' && viewMode === 'mindmap'}
          />
        )}

      {/* Bottom-Right Floating AI Assistant Pill (Desktop only; hidden on AI Create page so it never blocks submit buttons) */}
      {!isMobile && !isTablet && !presentationMode && !aiAssistantOpen && mainView !== 'ai-create' && (
        <button
          type="button"
          onClick={() => setAiAssistantOpen(true)}
          title="打开 AI 智能助手侧边栏"
          className={`fixed z-30 right-8 ${
            mainView === 'editor' && (viewMode === 'mindmap' || viewMode === 'split')
              ? 'bottom-16'
              : 'bottom-5'
          } h-[34px] inline-flex items-center gap-1.5 rounded-full border border-[var(--ui-accent-border)] bg-[var(--app-bg)] dark:bg-slate-800 hover:bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] px-3.5 text-xs font-semibold shadow-lg hover:shadow-xl transition`}
        >
          <CloverAIIcon className="size-3.5 text-[var(--ui-accent)]" />
          AI 助手
        </button>
      )}

      {/* Global Full-Screen Image Lightbox (Whiteboard / Outline / MindMap double-click preview) */}
      <TodoReminderWatcher />

      {lightboxImg && (
        <ImageLightbox
          src={lightboxImg.src}
          onReplace={lightboxImg.onReplace}
          onClose={() => setLightboxImg(null)}
        />
      )}

      {/* Close Window Behavior Prompt Modal (Tray vs Quit) */}
      {closePromptOpen && (
        <div
          onClick={() => setClosePromptOpen(false)}
          className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4 animate-pop"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">关闭「随记」窗口</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  你可以将随记最小化到右下角系统托盘后台运行，随时点击或右键托盘图标快速打开。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClosePromptOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="size-4" />
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberCloseChoice}
                onChange={(e) => setRememberCloseChoice(e.target.checked)}
                className="rounded accent-slate-700"
              />
              <span>记住我的选择，以后不再提示（可在设置中修改）</span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setClosePromptOpen(false);
                  if (rememberCloseChoice) updateSettings({ closeBehavior: 'quit' });
                  void window.electronAPI?.confirmCloseAction?.('quit', rememberCloseChoice);
                }}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                直接退出应用
              </button>
              <button
                type="button"
                onClick={() => {
                  setClosePromptOpen(false);
                  if (rememberCloseChoice) updateSettings({ closeBehavior: 'tray' });
                  void window.electronAPI?.confirmCloseAction?.('tray', rememberCloseChoice);
                }}
                className="rounded-xl bg-[#eef3f8] dark:bg-slate-700 border border-[#d6e0ea] dark:border-slate-600 text-[#3e5975] dark:text-white px-4 py-2 text-xs font-semibold hover:bg-[#e2eaf3] dark:hover:bg-slate-600"
              >
                最小化到后台托盘
              </button>
            </div>
          </div>
        </div>
      )}

      {dropImportToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[120] rounded-full bg-slate-900/90 dark:bg-slate-100/95 text-white dark:text-slate-900 px-4 py-2 text-xs font-medium shadow-xl backdrop-blur-md pointer-events-none">
          {dropImportToast}
        </div>
      )}
    </div>
  );
};

export default App;
