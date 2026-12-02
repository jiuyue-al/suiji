import React, { useRef, useState } from 'react';
import {
  Home,
  Plus,
  SlidersHorizontal,
  Kanban,
  StickyNote,
  FileText,
  Network,
  Sparkles,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { findNodePath } from '../utils/tree';
import { CloverAIIcon } from './CloverAIIcon';

/** Larger sharp 4-pointed cross-star with delicate starlight accents (四芒十字星 + 星光点缀) */
const CrossStarIcon: React.FC<{ className?: string; active?: boolean }> = ({
  className = 'size-7',
  active = false,
}) => (
  <svg viewBox="0 0 28 28" fill="currentColor" className={className} aria-hidden="true">
    {/* Primary sharp slender 4-point cross star */}
    <path d="M13 1.5C13.45 9.8 15.2 13.55 25.5 14C15.2 14.45 13.45 18.2 13 26.5C12.55 18.2 10.8 14.45 0.5 14C10.8 13.55 12.55 9.8 13 1.5Z" />
    {/* Delicate companion micro-sparkle top-right */}
    <path
      d="M22.2 3.2C22.38 5.25 22.95 6.02 25.2 6.2C22.95 6.38 22.38 7.15 22.2 9.2C22.02 7.15 21.45 6.38 19.2 6.2C21.45 6.02 22.02 5.25 22.2 3.2Z"
      className={active ? 'animate-star-twinkle origin-center' : 'opacity-75'}
    />
    {/* Tiny starlight glimmer dot bottom-left */}
    <circle cx="5.2" cy="22.4" r="1.15" className={active ? 'animate-star-twinkle' : 'opacity-60'} />
  </svg>
);

interface MobileBottomBarProps {
  onOpenCreate: () => void;
  variant?: 'mobile' | 'tablet';
}

export const MobileBottomBar: React.FC<MobileBottomBarProps> = ({
  onOpenCreate,
  variant = 'mobile',
}) => {
  const {
    mainView,
    setMainView,
    sidebarFilter,
    setSidebarFilter,
    folders,
    documents,
    activeDocumentId,
    viewMode,
    zoomNodeId,
    setZoomNodeId,
    settings,
    setSettingsOpen,
    updateBadgeVisible,
    availableUpdate,
    aiAssistantOpen,
    setAiAssistantOpen,
    createDocument,
    setViewMode,
  } = useWorkspaceStore();

  const [tapPulse, setTapPulse] = useState<'home' | 'board' | 'plus' | 'ai' | 'star' | null>(null);
  const [tabletCollapsed, setTabletCollapsed] = useState(false);
  const longPressRef = useRef<number | null>(null);
  const longPressedRef = useRef(false);

  const triggerPulse = (key: 'home' | 'board' | 'plus' | 'ai' | 'star') => {
    setTapPulse(null);
    requestAnimationFrame(() => {
      setTapPulse(key);
      window.setTimeout(() => setTapPulse((cur) => (cur === key ? null : cur)), 420);
    });
  };

  const navStyle = settings.mobileNavStyle ?? 'floating';
  const plusAction = settings.mobilePlusAction ?? 'sheet';

  const handlePlusClick = () => {
    if (longPressedRef.current) {
      longPressedRef.current = false;
      return;
    }
    triggerPulse('plus');
    if (plusAction === 'quick-doc') {
      const currentFolder = folders.find((f) => f.id === sidebarFilter);
      setViewMode('outline');
      createDocument('', currentFolder ? currentFolder.id : null);
    } else {
      onOpenCreate();
    }
  };

  const handlePlusTouchStart = () => {
    longPressedRef.current = false;
    if (plusAction === 'quick-doc') {
      longPressRef.current = window.setTimeout(() => {
        longPressedRef.current = true;
        onOpenCreate();
      }, 420);
    }
  };

  const handlePlusTouchEnd = () => {
    if (longPressRef.current) {
      window.clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  };

  const handleHomeTap = () => {
    triggerPulse('home');
    setAiAssistantOpen(false);
    if (mainView === 'home' && sidebarFilter !== 'all') {
      setSidebarFilter('all');
    } else {
      setMainView('home');
    }
  };

  // Tablet Floating Creation Dock (stays available in overview & editor, with Back + Create + Settings)
  if (variant === 'tablet') {
    const currentFolder = folders.find((f) => f.id === sidebarFilter);
    const targetFolderId = currentFolder ? currentFolder.id : null;
    const canGoBack = mainView !== 'home' || Boolean(currentFolder);
    const handleTabletBack = () => {
      if (mainView === 'editor' && zoomNodeId) {
        const doc = documents.find((d) => d.id === activeDocumentId);
        if (doc) {
          const path = findNodePath(doc.nodes, zoomNodeId) ?? [];
          setZoomNodeId(path.length >= 2 ? path[path.length - 2].id : null);
          return;
        }
      }
      if (mainView !== 'home') {
        setMainView('home');
      } else if (currentFolder) {
        setSidebarFilter(currentFolder.parentId || 'all');
      }
    };
    if (tabletCollapsed) {
      return (
        <div
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}
          className="fixed right-4 z-40 pointer-events-none"
        >
          <button
            type="button"
            aria-label="展开平板底部工具栏"
            onClick={() => setTabletCollapsed(false)}
            className="pointer-events-auto mobile-spring-btn h-11 px-3.5 rounded-full border border-slate-200/85 dark:border-slate-700/80 bg-[var(--app-bg)]/95 dark:bg-slate-900/95 backdrop-blur-md shadow-[0_8px_24px_rgba(15,23,42,0.14)] inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <ChevronUp className="size-4 text-[var(--ui-accent)]" />
            <span>工具栏</span>
          </button>
        </div>
      );
    }
    return (
      <div
        style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}
        className="fixed left-1/2 -translate-x-1/2 z-40 pointer-events-none"
      >
        <nav
          aria-label="平板底部快捷新建栏"
          className="pointer-events-auto flex items-center gap-1 h-12 px-2 rounded-full border border-slate-200/85 dark:border-slate-700/80 bg-[var(--app-bg)]/95 dark:bg-slate-900/95 backdrop-blur-md shadow-[0_8px_28px_rgba(15,23,42,0.12)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.45)] whitespace-nowrap"
        >
          {canGoBack ? (
            <button
              type="button"
              aria-label="返回"
              onClick={handleTabletBack}
              className="mobile-spring-btn h-9 px-3 rounded-full inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <ArrowLeft className="size-4" />
              <span>返回</span>
            </button>
          ) : (
            <button
              type="button"
              aria-label="首页"
              onClick={handleHomeTap}
              className="mobile-spring-btn size-9 rounded-full inline-flex items-center justify-center text-[var(--ui-accent-text)] bg-[var(--ui-accent-soft)] shrink-0"
            >
              <Home className="size-4" />
            </button>
          )}

          <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

          <button
            type="button"
            onClick={() => {
              if (mainView === 'editor') {
                setViewMode('outline');
              } else {
                createDocument('', targetFolderId);
                setViewMode('outline');
              }
            }}
            className={`mobile-spring-btn h-9 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-medium shrink-0 ${
              mainView === 'editor' && viewMode === 'outline'
                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FileText className="size-3.5 text-[var(--ui-accent)]" />
            <span>大纲</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (mainView === 'editor') {
                setViewMode('mindmap');
              } else {
                createDocument('', targetFolderId);
                setViewMode('mindmap');
              }
            }}
            className={`mobile-spring-btn h-9 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-medium shrink-0 ${
              mainView === 'editor' && viewMode === 'mindmap'
                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Network className="size-3.5 text-[var(--ui-accent)]" />
            <span>导图</span>
          </button>

          <button
            type="button"
            aria-label="打开新建面板"
            onClick={onOpenCreate}
            className="mobile-spring-btn h-9 px-5 rounded-full bg-[var(--ui-accent)] text-white inline-flex items-center gap-1.5 text-xs font-semibold shadow-sm shrink-0"
          >
            <Plus className="size-4 stroke-[2.5]" />
            <span>新建</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAiAssistantOpen(false);
              setMainView('ai-create');
            }}
            className="mobile-spring-btn h-9 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <CloverAIIcon className="size-4 text-[var(--ui-accent)]" />
            <span>AI</span>
          </button>

          <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

          <button
            type="button"
            aria-label="偏好设置"
            title={
              updateBadgeVisible && availableUpdate
                ? `发现新版本 v${availableUpdate.latest}，点击查看更新`
                : '偏好设置'
            }
            onClick={() => {
              setSettingsOpen(true);
              if (updateBadgeVisible) {
                setTimeout(() => window.dispatchEvent(new CustomEvent('suiji:open-data-tab')), 0);
              }
            }}
            className="relative mobile-spring-btn size-9 rounded-full inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <SlidersHorizontal className="size-4" />
            {updateBadgeVisible && (
              <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-rose-500 ring-2 ring-[var(--app-bg)] dark:ring-slate-900" />
            )}
          </button>

          <button
            type="button"
            aria-label="收起底部工具栏"
            title="收起底部工具栏"
            onClick={() => setTabletCollapsed(true)}
            className="mobile-spring-btn size-8 rounded-full inline-flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <ChevronDown className="size-4" />
          </button>
        </nav>
      </div>
    );
  }

  if (navStyle === 'docked') {
    return (
      <nav
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        className="shrink-0 border-t border-slate-200/80 dark:border-slate-800 bg-[var(--ui-chrome-bg)]/95 dark:bg-slate-900/95 backdrop-blur-md flex items-center justify-around px-2 pt-1.5 pb-1.5 z-40"
      >
        <button
          type="button"
          onClick={handleHomeTap}
          className={`mobile-spring-btn flex flex-col items-center gap-0.5 min-w-[54px] py-1.5 rounded-xl text-[10px] font-medium active:scale-95 transition ${
            !aiAssistantOpen && mainView === 'home'
              ? 'text-[var(--ui-accent-text)]'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Home className={`size-[19px] ${tapPulse === 'home' ? 'animate-nav-bounce' : ''}`} />
          <span>文档</span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerPulse('board');
            setAiAssistantOpen(false);
            setMainView(mainView === 'kanban' ? 'notes' : 'kanban');
          }}
          className={`mobile-spring-btn flex flex-col items-center gap-0.5 min-w-[54px] py-1.5 rounded-xl text-[10px] font-medium active:scale-95 transition ${
            !aiAssistantOpen && (mainView === 'kanban' || mainView === 'notes')
              ? 'text-[var(--ui-accent-text)]'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {mainView === 'notes' ? (
            <StickyNote className={`size-[19px] ${tapPulse === 'board' ? 'animate-nav-bounce' : ''}`} />
          ) : (
            <Kanban className={`size-[19px] ${tapPulse === 'board' ? 'animate-nav-bounce' : ''}`} />
          )}
          <span>{mainView === 'notes' ? '便利贴' : '看板'}</span>
        </button>

        <button
          type="button"
          data-tour="mobile-create-btn"
          aria-label="新建内容"
          onClick={handlePlusClick}
          onTouchStart={handlePlusTouchStart}
          onTouchEnd={handlePlusTouchEnd}
          className="mobile-spring-btn h-10 px-6 rounded-full bg-[var(--ui-accent)] text-white flex items-center justify-center shadow-md active:scale-95 transition"
        >
          <Plus
            className={`size-5 stroke-[2.5] transition-transform duration-300 ${
              tapPulse === 'plus' ? 'rotate-90 scale-110' : ''
            }`}
          />
        </button>

        <button
          type="button"
          onClick={() => {
            triggerPulse('ai');
            setAiAssistantOpen(!aiAssistantOpen);
          }}
          className={`mobile-spring-btn flex flex-col items-center gap-0.5 min-w-[54px] py-1.5 rounded-xl text-[10px] font-medium active:scale-95 transition ${
            aiAssistantOpen
              ? 'text-[var(--ui-accent-text)]'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <CloverAIIcon
            className={`size-[19px] transition-transform duration-300 ${
              tapPulse === 'ai' ? 'animate-star-pop' : ''
            } ${
              aiAssistantOpen ? 'text-[var(--ui-accent)]' : 'text-slate-500 dark:text-slate-400'
            }`}
          />
          <span>AI 助手</span>
        </button>

        <button
          type="button"
          data-tour="mobile-space-tab"
          onClick={() => {
            triggerPulse('star');
            setAiAssistantOpen(false);
            setMainView('profile');
          }}
          className={`relative mobile-spring-btn flex flex-col items-center gap-0.5 min-w-[54px] py-1.5 rounded-xl text-[10px] font-medium active:scale-95 transition ${
            !aiAssistantOpen && mainView === 'profile'
              ? 'text-[var(--ui-accent-text)]'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <span className="relative">
            <CrossStarIcon
              className={`size-[19px] ${tapPulse === 'star' ? 'animate-star-pop' : ''}`}
              active={!aiAssistantOpen && mainView === 'profile'}
            />
            {updateBadgeVisible && (
              <span className="absolute -top-0.5 -right-1 size-2 rounded-full bg-rose-500 ring-2 ring-[var(--ui-chrome-bg)] dark:ring-slate-900" />
            )}
          </span>
          <span>空间</span>
        </button>
      </nav>
    );
  }

  // Default: Clean, airy 3-button floating pill (Home / + / Larger Starlight Cross-Star) with tactile spring animations
  const isHomeActive = !aiAssistantOpen && mainView === 'home';
  const isProfileActive = !aiAssistantOpen && mainView === 'profile';

  return (
    <div
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)' }}
      className="fixed left-1/2 -translate-x-1/2 z-40 pointer-events-none"
    >
      <nav
        aria-label="底部快捷导航"
        className="pointer-events-auto flex items-center justify-between gap-2 h-14 px-3 rounded-full border border-slate-200/85 dark:border-slate-700/80 bg-[var(--app-bg)]/95 dark:bg-slate-900/95 backdrop-blur-md shadow-[0_8px_28px_rgba(15,23,42,0.12)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.5)] min-w-[268px]"
      >
        {/* Home / Documents */}
        <button
          type="button"
          data-tour="mobile-home-tab"
          aria-label="文档首页"
          onClick={handleHomeTap}
          className={`mobile-spring-btn size-11 rounded-full flex items-center justify-center ${
            isHomeActive
              ? 'text-[var(--ui-accent-text)] bg-[var(--ui-accent-soft)] shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Home className={`size-5 ${tapPulse === 'home' ? 'animate-nav-bounce' : ''}`} />
        </button>

        {/* Prominent Center + Pill Button */}
        <button
          type="button"
          data-tour="mobile-create-btn"
          aria-label="新建文档或文件夹"
          onClick={handlePlusClick}
          onTouchStart={handlePlusTouchStart}
          onTouchEnd={handlePlusTouchEnd}
          className="mobile-spring-btn h-10 px-8 rounded-full bg-[var(--ui-accent)] text-white flex items-center justify-center shadow-md hover:brightness-105"
        >
          <Plus
            className={`size-5 stroke-[2.5] transition-transform duration-300 ${
              tapPulse === 'plus' ? 'rotate-90 scale-110' : ''
            }`}
          />
        </button>

        {/* Larger Starlight 4-Point Cross-Star: My Space */}
        <button
          type="button"
          data-tour="mobile-space-tab"
          aria-label="我的空间"
          onClick={() => {
            triggerPulse('star');
            setAiAssistantOpen(false);
            setMainView('profile');
          }}
          className={`relative mobile-spring-btn size-11 rounded-full flex items-center justify-center ${
            isProfileActive
              ? 'text-[var(--ui-accent-text)] bg-[var(--ui-accent-soft)] shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <CrossStarIcon
            className={`size-[26px] ${tapPulse === 'star' ? 'animate-star-pop' : ''}`}
            active={isProfileActive}
          />
          {updateBadgeVisible && (
            <span className="absolute top-2 right-2 size-2 rounded-full bg-rose-500 ring-2 ring-[var(--app-bg)] dark:ring-slate-900" />
          )}
        </button>
      </nav>
    </div>
  );
};
