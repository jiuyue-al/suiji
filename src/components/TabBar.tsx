import React, { useEffect, useRef, useState } from 'react';
import {
  Folder,
  FileText,
  Kanban,
  StickyNote,
  Share2,
  LayoutTemplate,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Disc3,
  KeyRound,
} from 'lucide-react';
import { OpenTab } from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { CloverAIIcon } from './CloverAIIcon';

const TabIcon: React.FC<{ kind: OpenTab['kind'] }> = ({ kind }) => {
  if (kind === 'editor') return <FileText className="size-3.5 shrink-0 opacity-70" />;
  if (kind === 'kanban') return <Kanban className="size-3.5 shrink-0 opacity-70" />;
  if (kind === 'notes') return <StickyNote className="size-3.5 shrink-0 opacity-70" />;
  if (kind === 'graph') return <Share2 className="size-3.5 shrink-0 opacity-70" />;
  if (kind === 'templates') return <LayoutTemplate className="size-3.5 shrink-0 opacity-70" />;
  if (kind === 'ai-create') return <CloverAIIcon className="size-3.5 shrink-0 text-[var(--ui-accent)]" />;
  if (kind === 'vinyl') return <Disc3 className="size-3.5 shrink-0 text-[var(--ui-accent)]" />;
  if (kind === 'passwords') return <KeyRound className="size-3.5 shrink-0 opacity-75" />;
  return <Folder className="size-3.5 shrink-0 opacity-70" />;
};

export const TabBar: React.FC = () => {
  const { openTabs, activeTabId, switchTab, closeTab, reorderTabs, setSidebarFilter } =
    useWorkspaceStore();
  const [dragTabId, setDragTabId] = useState<string | null>(null);
  const [hoveredTabId, setHoveredTabId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollArrows = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateScrollArrows();
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(updateScrollArrows);
    ro.observe(el);
    return () => ro.disconnect();
  }, [openTabs.length]);

  useEffect(() => {
    if (!activeTabId) return;
    const el = scrollRef.current;
    const target = tabRefs.current[activeTabId];
    if (el && target) {
      const margin = 52;
      const tabLeft = target.offsetLeft;
      const tabRight = tabLeft + target.offsetWidth;
      const viewLeft = el.scrollLeft;
      const viewRight = viewLeft + el.clientWidth;
      if (tabLeft < viewLeft + margin) {
        el.scrollTo({ left: Math.max(0, tabLeft - margin), behavior: 'smooth' });
      } else if (tabRight > viewRight - margin) {
        el.scrollTo({ left: tabRight - el.clientWidth + margin, behavior: 'smooth' });
      }
    }
    const timer = window.setTimeout(updateScrollArrows, 280);
    return () => window.clearTimeout(timer);
  }, [activeTabId, openTabs.length]);

  const scrollByStep = (dir: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  if (openTabs.length === 0) return null;

  return (
    <div className="relative h-9 shrink-0 flex items-center bg-[var(--ui-sidebar-bg)] border-b border-slate-200/80 dark:border-slate-800 select-none overflow-hidden">
      <button
        type="button"
        onClick={() => scrollByStep(-1)}
        title="向左查看标签页"
        aria-hidden={!canScrollLeft}
        tabIndex={canScrollLeft ? 0 : -1}
        className={`absolute left-0 top-0 bottom-0 z-10 w-7 flex items-center justify-center bg-gradient-to-r from-[var(--ui-sidebar-bg)] via-[var(--ui-sidebar-bg)] to-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-opacity duration-150 ${
          canScrollLeft ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>
      <div
        ref={scrollRef}
        onScroll={updateScrollArrows}
        onWheel={(e) => {
          const el = scrollRef.current;
          if (!el || el.scrollWidth <= el.clientWidth) return;
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            el.scrollLeft += e.deltaY;
            updateScrollArrows();
          }
        }}
        className="w-full h-full flex items-center gap-1 px-2.5 overflow-x-auto no-scrollbar"
      >
      {openTabs.map((tab) => {
        const isActive = tab.id === activeTabId;
        return (
          <div
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            draggable
            onDragStart={(e) => {
              setDragTabId(tab.id);
              e.dataTransfer.setData('application/x-mubu-tab', tab.id);
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (dragTabId && dragTabId !== tab.id) {
                reorderTabs(dragTabId, tab.id);
              }
              setDragTabId(null);
            }}
            onDragEnd={() => setDragTabId(null)}
            onMouseEnter={() => setHoveredTabId(tab.id)}
            onMouseLeave={() => setHoveredTabId((prev) => (prev === tab.id ? null : prev))}
            onMouseDown={(e) => {
              if (e.button === 1) {
                e.preventDefault();
                closeTab(tab.id);
              }
            }}
            onClick={() => switchTab(tab.id)}
            title={tab.title}
            className={`group relative flex items-center gap-1.5 h-7 max-w-[175px] min-w-[90px] rounded-lg px-2.5 text-xs cursor-pointer transition-all shrink-0 border ${
              isActive
                ? 'bg-white dark:bg-slate-800 border-slate-200/90 dark:border-slate-700 text-slate-900 dark:text-slate-50 font-medium shadow-xs'
                : 'bg-slate-200/45 dark:bg-slate-900/60 border-transparent text-slate-500 dark:text-slate-400 hover:bg-white/75 dark:hover:bg-slate-800/60 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <TabIcon kind={tab.kind} />
            <span className="truncate flex-1">{tab.title}</span>
            {openTabs.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(tab.id);
                }}
                title="关闭标签页"
                className={`p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 shrink-0 ${
                  isActive || hoveredTabId === tab.id
                    ? 'opacity-70 hover:opacity-100'
                    : 'opacity-0 group-hover:opacity-70'
                }`}
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        );
      })}

      <button
        type="button"
        onClick={() => setSidebarFilter('all')}
        title="打开我的文档总览"
        className="w-7 h-7 shrink-0 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-800 transition mr-5"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
      </div>
      <button
        type="button"
        onClick={() => scrollByStep(1)}
        title="向右查看标签页"
        aria-hidden={!canScrollRight}
        tabIndex={canScrollRight ? 0 : -1}
        className={`absolute right-0 top-0 bottom-0 z-10 w-7 flex items-center justify-center bg-gradient-to-l from-[var(--ui-sidebar-bg)] via-[var(--ui-sidebar-bg)] to-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-opacity duration-150 ${
          canScrollRight ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
