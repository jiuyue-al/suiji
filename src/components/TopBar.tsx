import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  PanelLeft,
  ListTree,
  Network,
  Columns2,
  Undo2,
  Redo2,
  Download,
  Moon,
  Sun,
  Search,
  Presentation,
  PenTool,
  Settings,
  ChevronLeft,
  Minus,
  Square,
  Copy,
  X,
  Pin,
  Menu,
  ArrowLeft,
  MoreHorizontal,
  RefreshCw,
  CheckCircle2,
  List,
  LayoutGrid,
  Kanban,
  StickyNote,
  ListTodo,
  Trash2,
  Share2,
  Tag,
  ChevronUp,
  ChevronDown,
  Scissors,
  Images,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { CloverAIIcon } from './CloverAIIcon';
import { exportToHtml, exportToMarkdown, exportToOpml, exportToWord } from '../utils/importExport';
import { findNodePath, stripHtml } from '../utils/tree';
import { isMacDesktop, useDeviceMode } from '../utils/platform';
import { useI18n } from '../utils/i18n';

const BrandIcon: React.FC = () => (
  <svg viewBox="0 0 32 32" className="size-6 shrink-0" fill="none">
    <rect x="2" y="2" width="28" height="28" rx="7" className="fill-white dark:fill-slate-800 stroke-slate-200 dark:stroke-slate-700" strokeWidth="1.5" />
    <circle cx="9.5" cy="10.5" r="1.7" className="fill-slate-900 dark:fill-slate-100" />
    <rect x="13" y="9.2" width="11" height="2.6" rx="1.3" className="fill-slate-900 dark:fill-slate-100" />
    <path d="M9.5 13V21.5" className="stroke-slate-300 dark:stroke-slate-600" strokeWidth="1.4" strokeLinecap="round" />
    <circle cx="14" cy="16.5" r="1.4" className="fill-slate-600 dark:fill-slate-300" />
    <rect x="17" y="15.5" width="7" height="2.1" rx="1.05" className="fill-slate-500 dark:fill-slate-400" />
    <circle cx="14" cy="21.5" r="1.4" fill="#5265ff" />
    <rect x="17" y="20.5" width="5.5" height="2.1" rx="1.05" className="fill-slate-400 dark:fill-slate-500" />
    <path d="M24.2 5.2L24.8 6.8L26.4 7.4L24.8 8L24.2 9.6L23.6 8L22 7.4L23.6 6.8Z" fill="#5265ff" />
  </svg>
);

export const TopBar: React.FC = () => {
  const { t } = useI18n();
  const {
    folders,
    documents,
    activeDocumentId,
    zoomNodeId,
    setZoomNodeId,
    sidebarOpen,
    setSidebarOpen,
    sidebarFilter,
    setSidebarFilter,
    mainView,
    setMainView,
    viewMode,
    setViewMode,
    viewMemory,
    updateViewMemory,
    settings,
    updateSettings,
    theme,
    toggleTheme,
    saveStatus,
    persist,
    undo,
    redo,
    undoStack,
    redoStack,
    setCommandPaletteOpen,
    setSettingsOpen,
    setAboutOpen,
  availableUpdate,
  updateBadgeVisible,
    setShareDocId,
    easterEggOpen,
    triggerEasterEgg,
    unlockAchievement,
    aiAssistantOpen,
    setAiAssistantOpen,
    presentationMode,
    setPresentationMode,
  } = useWorkspaceStore();

  const [exportOpen, setExportOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showSlowSaving, setShowSlowSaving] = useState(false);

  // Only show "保存中..." if a save genuinely takes > 2.5s; prevents distracting flicker during autosave
  useEffect(() => {
    if (saveStatus !== 'saving') {
      setShowSlowSaving(false);
      return;
    }
    const t = window.setTimeout(() => setShowSlowSaving(true), 2500);
    return () => window.clearTimeout(t);
  }, [saveStatus]);
  const [isMaximized, setIsMaximized] = useState(false);
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);
  const brandClicksRef = useRef<number[]>([]);
  const eggCooldownUntilRef = useRef<number>(0);
  const lastMobileRootRef = useRef<'home' | 'profile'>('home');
  useEffect(() => {
    if (mainView === 'home' || mainView === 'profile') {
      lastMobileRootRef.current = mainView;
    }
  }, [mainView]);
  const doc = documents.find((d) => d.id === activeDocumentId);

  const handleBrandClick = () => {
    setMainView('home');
    const now = Date.now();
    // Ignore trigger counting while currently playing or within short post-trigger cooldown
    if (easterEggOpen || now < eggCooldownUntilRef.current) return;
    const recent = [...brandClicksRef.current.filter((ts) => now - ts < 2200), now];
    brandClicksRef.current = recent;
    if (recent.length >= 5) {
      brandClicksRef.current = [];
      eggCooldownUntilRef.current = now + 700;
      triggerEasterEgg();
    }
  };

  useEffect(() => {
    window.electronAPI?.isMaximized?.().then(setIsMaximized);
    window.electronAPI?.getAlwaysOnTop?.().then(setAlwaysOnTop);
    const off = window.electronAPI?.onMaximizedChanged?.(setIsMaximized);
    const offPin = window.electronAPI?.onAlwaysOnTopChanged?.(setAlwaysOnTop);
    return () => {
      if (off) off();
      if (offPin) offPin();
    };
  }, []);

  const triggerExport = async (type: 'word' | 'pdf' | 'png' | 'md' | 'opml' | 'html' | 'json') => {
    setExportOpen(false);
    if (!doc) return;
    unlockAchievement('ach_share_or_export');
    const baseName = (doc.title || 'suiji-outline').replace(/[\\/:*?"<>|]/g, '_');

    if (type === 'pdf') {
      const html = exportToHtml(doc);
      if (window.electronAPI?.exportPdf) {
        await window.electronAPI.exportPdf({ defaultName: `${baseName}.pdf`, html });
      } else {
        window.print();
      }
      return;
    }

    if (type === 'png') {
      const html = exportToHtml(doc, { cardMode: true });
      if (window.electronAPI?.exportPng) {
        await window.electronAPI.exportPng({ defaultName: `${baseName}.png`, html, width: 840 });
      }
      return;
    }

    let content = '';
    let ext = '';
    let filterName = '';

    if (type === 'word') {
      content = exportToWord(doc);
      ext = 'doc';
      filterName = 'Word 文档 (.doc)';
    } else if (type === 'md') {
      content = exportToMarkdown(doc);
      ext = 'md';
      filterName = 'Markdown 文档';
    } else if (type === 'opml') {
      content = exportToOpml(doc);
      ext = 'opml';
      filterName = 'OPML 标准大纲 (兼容主流导图)';
    } else if (type === 'html') {
      content = exportToHtml(doc);
      ext = 'html';
      filterName = 'HTML 网页';
    } else {
      content = JSON.stringify(doc, null, 2);
      ext = 'json';
      filterName = 'JSON 数据';
    }

    if (window.electronAPI) {
      await window.electronAPI.exportFile({
        defaultName: `${baseName}.${ext}`,
        filters: [{ name: filterName, extensions: [ext] }],
        content,
      });
    } else {
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${baseName}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const macDesktop = isMacDesktop();
  const deviceMode = useDeviceMode();
  const isMobile = deviceMode === 'mobile';
  const currentFolder = folders.find((f) => f.id === sidebarFilter) ?? null;
  const mobileOverviewMode = settings.mobileOverviewMode ?? 'list';

  // Close mobile popover when switching view
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [mainView, sidebarFilter, viewMode]);

  if (isMobile) {
    const viewTitles: Record<string, string> = {
      kanban: '项目看板',
      notes: '待办清单',
      graph: '关系图谱',
      templates: '模板中心',
      'ai-create': 'AI 创作',
      profile: '我的空间',
    };

    const zoomedPath = (doc && zoomNodeId ? findNodePath(doc.nodes, zoomNodeId) : null) ?? [];
    const zoomedLabel =
      zoomedPath.length > 0 ? stripHtml(zoomedPath[zoomedPath.length - 1].content).trim() || '当前节点' : '';

    const handleMobileEditorBack = () => {
      if (doc && zoomNodeId) {
        const path = findNodePath(doc.nodes, zoomNodeId) ?? [];
        if (path.length >= 2) {
          setZoomNodeId(path[path.length - 2].id);
        } else {
          setZoomNodeId(null);
        }
        return;
      }
      setMainView('home');
    };

    return (
      <>
        <header
          style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
          className="shrink-0 bg-[var(--app-bg)] border-b border-slate-100 dark:border-slate-800/80 select-none z-30"
        >
          <div className="h-13 px-3 flex items-center justify-between gap-2">
            {/* Left region */}
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              {mainView === 'home' && currentFolder ? (
                <>
                  <button
                    type="button"
                    aria-label="返回上一级"
                    onClick={() => setSidebarFilter(currentFolder.parentId || 'all')}
                    className="size-9 -ml-1 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    <ArrowLeft className="size-5" />
                  </button>
                  <span className="text-[17px] font-bold text-slate-900 dark:text-slate-100 truncate">
                    {currentFolder.name}
                  </span>
                </>
              ) : mainView === 'home' ? (
                <>
                  <button
                    type="button"
                    aria-label="打开侧边栏"
                    onClick={() => setSidebarOpen(!sidebarOpen)}
                    className="size-9 -ml-1 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800 shrink-0"
                  >
                    <Menu className="size-5" />
                  </button>
                  {sidebarFilter === 'trash' ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[17px] font-bold text-slate-900 dark:text-slate-100">回收站</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-4 pl-1 overflow-x-auto no-scrollbar">
                      {(
                        [
                          { id: 'all', label: '全部' },
                          { id: 'recent', label: '最近' },
                          { id: 'starred', label: '收藏' },
                        ] as const
                      ).map((tab) => {
                        const active = sidebarFilter === tab.id || (tab.id === 'all' && sidebarFilter === 'root');
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setSidebarFilter(tab.id);
                              if (tab.id === 'all') {
                                updateViewMemory({ overviewCategory: '全部' });
                              }
                            }}
                            className={`relative py-1 text-[16px] transition whitespace-nowrap ${
                              active
                                ? 'font-bold text-slate-900 dark:text-slate-50'
                                : 'font-medium text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {tab.label}
                            {active && (
                              <span className="absolute left-1/2 -translate-x-1/2 -bottom-0.5 w-4 h-[2.5px] rounded-full bg-[var(--ui-accent)]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : mainView === 'editor' ? (
                <>
                  <button
                    type="button"
                    aria-label="打开目录抽屉"
                    onClick={() => setSidebarOpen(!sidebarOpen)}
                    className="size-9 -ml-1 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800 shrink-0"
                  >
                    <Menu className="size-5" />
                  </button>
                  <button
                    type="button"
                    aria-label={zoomNodeId ? '返回上一级节点' : '返回文档列表'}
                    onClick={handleMobileEditorBack}
                    className="size-9 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800 shrink-0"
                  >
                    <ArrowLeft className="size-5" />
                  </button>
                  {doc && (
                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {zoomNodeId ? zoomedLabel : doc.title || '无标题文档'}
                    </span>
                  )}
                </>
              ) : (
                <>
                  {mainView !== 'profile' ? (
                    <button
                      type="button"
                      aria-label="返回"
                      onClick={() => setMainView(lastMobileRootRef.current)}
                      className="mobile-spring-btn size-9 -ml-1 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800 shrink-0"
                    >
                      <ArrowLeft className="size-5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label="打开侧边栏"
                      onClick={() => setSidebarOpen(!sidebarOpen)}
                      className="size-9 -ml-1 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800 shrink-0"
                    >
                      <Menu className="size-5" />
                    </button>
                  )}
                  <span className="text-[17px] font-bold text-slate-900 dark:text-slate-100 truncate">
                    {viewTitles[mainView] || '随记'}
                  </span>
                </>
              )}
            </div>

            {/* Right region */}
            <div className="flex items-center gap-0.5 shrink-0">
              {mainView === 'editor' ? (
                <>
                  <button
                    type="button"
                    aria-label="撤销"
                    onClick={undo}
                    disabled={undoStack.length === 0}
                    className="size-9 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-25 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    <Undo2 className="size-[18px]" />
                  </button>
                  <button
                    type="button"
                    aria-label="重做"
                    onClick={redo}
                    disabled={redoStack.length === 0}
                    className="size-9 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-25 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    <Redo2 className="size-[18px]" />
                  </button>
                  <button
                    type="button"
                    aria-label={viewMode === 'mindmap' ? '切换到大纲视图' : '切换到思维导图'}
                    onClick={() => setViewMode(viewMode === 'mindmap' ? 'outline' : 'mindmap')}
                    className="size-9 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    {viewMode === 'mindmap' ? (
                      <ListTree className="size-5" />
                    ) : (
                      <Network className="size-5" />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="更多文档操作"
                    onClick={() => setMobileMenuOpen((v) => !v)}
                    className="size-9 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    <MoreHorizontal className="size-5" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    aria-label="搜索文档"
                    onClick={() => setCommandPaletteOpen(true)}
                    className="size-9 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    <Search className="size-[19px]" />
                  </button>
                  {mainView === 'home' ? (
                    <button
                      type="button"
                      aria-label="排序与视图菜单"
                      onClick={() => setMobileMenuOpen((v) => !v)}
                      className="size-9 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                    >
                      <MoreHorizontal className="size-5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label="AI 助手"
                      onClick={() => setAiAssistantOpen(!aiAssistantOpen)}
                      className="size-9 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                    >
                      <CloverAIIcon className="size-[18px] text-[var(--ui-accent)]" />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Top-Right Popover Menu (Home Sort/View/Tools OR Editor More Actions) */}
        {mobileMenuOpen &&
          createPortal(
            <div
              data-floating-panel="true"
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-[130] bg-slate-900/20"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{ top: 'calc(env(safe-area-inset-top, 0px) + 52px)' }}
                className="fixed right-3 w-64 rounded-2xl border border-slate-200/85 dark:border-slate-700 bg-[var(--app-bg)] shadow-2xl p-3 space-y-3 text-xs animate-pop"
              >
                {mainView === 'home' ? (
                  <>
                    <div>
                      <div className="px-1.5 pb-1.5 text-[11px] font-medium text-slate-400">操作</div>
                      <button
                        type="button"
                        onClick={() => {
                          void persist();
                          setMobileMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-2 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                      >
                        <span>立即保存数据</span>
                        <RefreshCw className="size-4 text-slate-400" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          window.dispatchEvent(new CustomEvent('suiji:toggle-mobile-multiselect'));
                          setMobileMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-2 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                      >
                        <span>多选管理</span>
                        <CheckCircle2 className="size-4 text-slate-400" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          toggleTheme();
                          setMobileMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-2 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                      >
                        <span>{theme === 'dark' ? '切换浅色模式' : '切换深色模式'}</span>
                        {theme === 'dark' ? (
                          <Sun className="size-4 text-amber-400" />
                        ) : (
                          <Moon className="size-4 text-slate-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateSettings({
                            mobileCategoriesCollapsed: !settings.mobileCategoriesCollapsed,
                          });
                          setMobileMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-2 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                      >
                        <span>{settings.mobileCategoriesCollapsed ? '展开分类标签栏' : '折叠分类标签栏'}</span>
                        {settings.mobileCategoriesCollapsed ? (
                          <ChevronDown className="size-4 text-slate-400" />
                        ) : (
                          <ChevronUp className="size-4 text-slate-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          window.dispatchEvent(new CustomEvent('suiji:open-tags-settings'));
                          setSettingsOpen(true);
                        }}
                        className="w-full flex items-center justify-between px-2 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                      >
                        <span>管理分类标签</span>
                        <Tag className="size-4 text-slate-400" />
                      </button>
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5">
                      <div className="px-1.5 pb-2 text-[11px] font-medium text-slate-400">排序方式</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'updated', label: '按编辑时间' },
                            { id: 'created', label: '按创建时间' },
                            { id: 'title', label: '按标题' },
                            { id: 'manual', label: '自定义排序' },
                          ] as const
                        ).map((opt) => {
                          const active = viewMemory.overviewSortBy === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                updateViewMemory({ overviewSortBy: opt.id });
                                setMobileMenuOpen(false);
                              }}
                              className={`py-2 px-2 rounded-xl text-xs font-medium border transition ${
                                active
                                  ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                                  : 'border-transparent bg-slate-100/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5">
                      <div className="px-1.5 pb-2 text-[11px] font-medium text-slate-400">视图</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            updateSettings({ mobileOverviewMode: 'list' });
                            setMobileMenuOpen(false);
                          }}
                          className={`py-2 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-medium border transition ${
                            mobileOverviewMode === 'list'
                              ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                              : 'border-transparent bg-slate-100/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <List className="size-3.5" /> 列表
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            updateSettings({ mobileOverviewMode: 'grid' });
                            setMobileMenuOpen(false);
                          }}
                          className={`py-2 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-medium border transition ${
                            mobileOverviewMode === 'grid'
                              ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                              : 'border-transparent bg-slate-100/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <LayoutGrid className="size-3.5" /> 网格
                        </button>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5">
                      <div className="px-1.5 pb-1.5 text-[11px] font-medium text-slate-400">快捷空间</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setMainView('kanban');
                            setMobileMenuOpen(false);
                          }}
                          className="py-2 rounded-xl bg-slate-100/70 dark:bg-slate-800 flex flex-col items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300"
                        >
                          <Kanban className="size-3.5" /> 看板
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMainView('notes');
                            setMobileMenuOpen(false);
                          }}
                          className="py-2 rounded-xl bg-slate-100/70 dark:bg-slate-800 flex flex-col items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300"
                        >
                          <ListTodo className="size-3.5" /> 清单
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSidebarFilter('trash');
                            setMainView('home');
                            setMobileMenuOpen(false);
                          }}
                          className="py-2 rounded-xl bg-slate-100/70 dark:bg-slate-800 flex flex-col items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300"
                        >
                          <Trash2 className="size-3.5" /> 回收站
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  /* Editor More Menu */
                  <>
                    <div>
                      <div className="px-1.5 pb-2 text-[11px] font-medium text-slate-400">文档视图</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'outline', label: '大纲', icon: ListTree },
                            { id: 'mindmap', label: '导图', icon: Network },
                            { id: 'whiteboard', label: '画板', icon: PenTool },
                          ] as const
                        ).map((m) => {
                          const Icon = m.icon;
                          const active = viewMode === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                setViewMode(m.id);
                                setMobileMenuOpen(false);
                              }}
                              className={`py-2 rounded-xl flex flex-col items-center gap-1 text-[11px] font-medium border transition ${
                                active
                                  ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                                  : 'border-transparent bg-slate-100/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <Icon className="size-3.5" />
                              {m.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800 pt-2 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setAiAssistantOpen(true);
                          setMobileMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-2 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                      >
                        <span>AI 智能助手</span>
                        <CloverAIIcon className="size-4 text-[var(--ui-accent)]" />
                      </button>
                      {doc && (
                        <button
                          type="button"
                          onClick={() => {
                            setShareDocId(doc.id);
                            setMobileMenuOpen(false);
                          }}
                          className="w-full flex items-center justify-between px-2 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                        >
                          <span>分享文档</span>
                          <Share2 className="size-4 text-slate-400" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          void triggerExport('md');
                          setMobileMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-2 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                      >
                        <span>导出 Markdown</span>
                        <Download className="size-4 text-slate-400" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          toggleTheme();
                          setMobileMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-2 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                      >
                        <span>{theme === 'dark' ? '切换浅色模式' : '切换深色模式'}</span>
                        {theme === 'dark' ? (
                          <Sun className="size-4 text-amber-400" />
                        ) : (
                          <Moon className="size-4 text-slate-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsOpen(true);
                          setMobileMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-2 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                      >
                        <span>偏好设置</span>
                        <Settings className="size-4 text-slate-400" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>,
            document.body
          )}
      </>
    );
  }

  return (
    <header
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      className={`app-drag min-h-11 shrink-0 flex items-center justify-between gap-1 overflow-hidden ${
        macDesktop ? 'pl-[76px]' : 'pl-2.5 sm:pl-3'
      } border-b border-slate-200/80 dark:border-slate-800 bg-[var(--ui-chrome-bg)] select-none`}
    >
      {/* Left controls */}
      <div className="app-no-drag flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          title="展开/收起侧边栏"
          className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={handleBrandClick}
          onContextMenu={(e) => {
            e.preventDefault();
            setAboutOpen(true);
          }}
          title="返回文档总览（右键查看关于随记 · 连点 5 次有彩蛋）"
          className="shrink-0 whitespace-nowrap flex items-center gap-1.5 rounded-lg px-1.5 py-0.5 hover:bg-slate-200/60 dark:hover:bg-slate-800"
        >
          <BrandIcon />
          <span className="hidden lg:inline font-semibold text-sm text-slate-800 dark:text-slate-100 whitespace-nowrap">
            随记
          </span>
        </button>

        {/* Top-Left Quick Studio Tools: PureRef Free Reference Board & Global Screenshot */}
        <button
          type="button"
          onClick={() => setMainView(mainView === 'refboard' ? 'home' : 'refboard')}
          onContextMenu={(e) => {
            e.preventDefault();
            void window.electronAPI?.openRefBoardWindow?.();
          }}
          title="自由参考图看板（左键在窗口内打开 · 右键脱离独立悬浮窗 · Ctrl+Shift+R）"
          className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${
            mainView === 'refboard'
              ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent-border)]'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
          }`}
        >
          <Images className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xl:inline">参考板</span>
        </button>

        {window.electronAPI?.startScreenshot && (
          <button
            type="button"
            onClick={() => void window.electronAPI?.startScreenshot?.()}
            onContextMenu={(e) => {
              e.preventDefault();
              void window.electronAPI?.pinClipboardImage?.();
            }}
            title="全域截图与贴图（默认 F1 · 右键可将剪贴板图片直接贴图置顶 F3）"
            className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
          >
            <Scissors className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden 2xl:inline">截图</span>
          </button>
        )}

        {mainView === 'editor' && (
          <>
            <button
              type="button"
              onClick={() => {
                if (doc && zoomNodeId) {
                  const path = findNodePath(doc.nodes, zoomNodeId) ?? [];
                  setZoomNodeId(path.length >= 2 ? path[path.length - 2].id : null);
                  return;
                }
                setMainView('home');
              }}
              title={zoomNodeId ? '返回上一级节点' : '返回全部文档'}
              className="ml-0.5 shrink-0 whitespace-nowrap hidden sm:inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100"
            >
              <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">{zoomNodeId ? '上一级' : '全部文档'}</span>
            </button>

            <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5 hidden sm:block shrink-0" />

            <button
              type="button"
              onClick={undo}
              disabled={undoStack.length === 0}
              title="撤销 (Ctrl+Z)"
              className="shrink-0 hidden sm:inline-flex p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-30"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={redoStack.length === 0}
              title="重做 (Ctrl+Shift+Z)"
              className="shrink-0 hidden sm:inline-flex p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-30"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>

            <span
              title="所有改动都会实时自动保存到本地"
              className="ml-1 hidden lg:inline-flex items-center gap-1 text-[11px] text-slate-400 whitespace-nowrap"
            >
              {saveStatus === 'error' ? (
                <span className="text-rose-500">保存失败</span>
              ) : null}
            </span>
          </>
        )}
      </div>

      {/* Center view switcher */}
      {mainView === 'editor' ? (
        <div
          data-tour="view-switcher"
          className="app-no-drag shrink-0 hidden sm:flex items-center rounded-xl bg-slate-200/75 dark:bg-slate-800 p-0.5 text-xs font-medium gap-0.5 whitespace-nowrap"
        >
          <button
            type="button"
            onClick={() => setViewMode('outline')}
            className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
              viewMode === 'outline'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-slate-700/70 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ListTree className="w-3.5 h-3.5 shrink-0" />
            <span>{t('view.outline')}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
              viewMode === 'split'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-slate-700/70 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5 shrink-0" />
            <span className="xl:hidden">{t('view.splitShort')}</span>
            <span className="hidden xl:inline">{t('view.split')}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('mindmap')}
            className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
              viewMode === 'mindmap'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-slate-700/70 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Network className="w-3.5 h-3.5 shrink-0" />
            <span className="xl:hidden">{t('view.mindmapShort')}</span>
            <span className="hidden xl:inline">{t('view.mindmap')}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('whiteboard')}
            className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
              viewMode === 'whiteboard'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-slate-700/70 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <PenTool className="w-3.5 h-3.5 shrink-0" />
            <span className="xl:hidden">{t('view.whiteboardShort')}</span>
            <span className="hidden xl:inline">{t('view.whiteboard')}</span>
          </button>
        </div>
      ) : (
        <div />
      )}

      {/* Right actions + crisp custom frameless window controls (zero DWM smear or modal white box!) */}
      <div className="app-no-drag shrink-0 flex items-center h-full">
        <div className="flex items-center gap-0.5 lg:gap-1 pr-2">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            title="全局搜索 (Ctrl+K)"
            className="shrink-0 p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <Search className="w-3.5 h-3.5" />
          </button>

          {mainView === 'editor' && (
            <>
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setExportOpen((v) => !v)}
                  title="导出文档"
                  className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" /> <span className="hidden lg:inline">导出</span>
                </button>
                {exportOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setExportOpen(false)} />
                    <div className="absolute right-0 top-9 z-40 w-80 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3.5 shadow-xl text-xs animate-pop">
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">导出为</span>
                        <button
                          type="button"
                          aria-label="关闭导出菜单"
                          onClick={() => setExportOpen(false)}
                          className="p-0.5 rounded text-slate-400 hover:text-slate-600"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'word', badge: 'W', label: 'Word' },
                            { id: 'pdf', badge: 'PDF', label: 'PDF' },
                            { id: 'png', badge: 'PNG', label: '长图片' },
                            { id: 'md', badge: 'MD', label: 'Markdown' },
                            { id: 'html', badge: '</>', label: 'HTML' },
                            { id: 'opml', badge: 'OPML', label: 'OPML' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => void triggerExport(opt.id)}
                            className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 py-3 hover:border-slate-400 dark:hover:border-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                          >
                            <span className="inline-flex items-center justify-center h-7 min-w-8 px-1.5 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-200">
                              {opt.badge}
                            </span>
                            <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200">
                              {opt.label}
                            </span>
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => void triggerExport('json')}
                        className="mt-2 w-full rounded-lg border border-dashed border-slate-200 dark:border-slate-700 py-1.5 text-[11px] text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700/60"
                      >
                        导出 JSON 完整备份
                      </button>
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setPresentationMode(!presentationMode)}
                title="沉浸演示模式 (Esc 退出)"
                className={`p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 ${
                  presentationMode ? 'text-blue-600' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Presentation className="w-4 h-4" />
              </button>
            </>
          )}

          <button
            type="button"
            data-tour="ai-assistant"
            onClick={() => setAiAssistantOpen(!aiAssistantOpen)}
            title="打开/收起 AI 智能助手"
            className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${
              aiAssistantOpen
                ? 'bg-slate-200/90 dark:bg-slate-700 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <CloverAIIcon className="size-3.5 shrink-0 text-[var(--ui-accent)]" /> <span className="hidden lg:inline">{t('topbar.ai')}</span>
          </button>

          <button
            type="button"
            data-tour="settings-btn"
            onClick={() => setSettingsOpen(true)}
            title={
              availableUpdate && updateBadgeVisible
                ? `发现新版本 v${availableUpdate.latest}，点这里去「软件更新」下载`
                : t('topbar.settings')
            }
            className="relative p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <Settings className="w-4 h-4" />
            {availableUpdate && updateBadgeVisible && (
              <span className="absolute right-1 top-1 size-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            title="切换明暗主题"
            className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          {window.electronAPI?.setAlwaysOnTop && (
            <button
              type="button"
              onClick={async () => {
                const next = await window.electronAPI?.setAlwaysOnTop?.(!alwaysOnTop);
                if (typeof next === 'boolean') setAlwaysOnTop(next);
              }}
              title={alwaysOnTop ? '取消窗口置顶' : '窗口置顶'}
              className={`hidden sm:inline-flex p-1.5 rounded-lg transition ${
                alwaysOnTop
                  ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] ring-1 ring-[var(--ui-accent-border)]'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <Pin className={`w-4 h-4 transition-transform ${alwaysOnTop ? 'rotate-45' : ''}`} />
            </button>
          )}
        </div>

        {/* Custom frameless window controls (Windows/Linux desktop only; macOS uses native traffic lights, mobile/web hides them) */}
        {window.electronAPI && !macDesktop && !isMobile && (
          <div className="flex items-center h-full border-l border-slate-200/70 dark:border-slate-800">
            <button
              type="button"
              aria-label="最小化"
              title="最小化"
              onClick={() => void window.electronAPI?.minimizeWindow?.()}
              className="h-full w-11 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={isMaximized ? '还原窗口' : '最大化'}
              title={isMaximized ? '还原窗口' : '最大化'}
              onClick={async () => {
                const next = await window.electronAPI?.toggleMaximizeWindow?.();
                if (typeof next === 'boolean') setIsMaximized(next);
              }}
              className="h-full w-11 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition"
            >
              {isMaximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
            </button>
            <button
              type="button"
              aria-label="关闭窗口"
              title="关闭窗口"
              onClick={() => void window.electronAPI?.closeWindow?.()}
              className="h-full w-11 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-[#d96c6c] hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
