import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ListTree, Pin, PinOff, X } from 'lucide-react';
import { OutlineNode } from '../types';
import { stripHtml } from '../utils/tree';

interface NavItem {
  id: string;
  text: string;
  preview: string;
  depth: number;
}

const MAX_DEPTH = 3;
const MAX_TICKS = 44;
const PIN_KEY = 'suiji-outline-nav-pinned';

function buildPreview(n: OutlineNode): string {
  const parts: string[] = [];
  if (n.note?.trim()) parts.push(n.note.trim());
  for (const ch of n.children.slice(0, 3)) {
    const t = stripHtml(ch.content).replace(/\uFFFC/g, '').trim();
    if (t) parts.push(t);
  }
  return parts.join(' · ');
}

function collect(nodes: OutlineNode[], depth: number, out: NavItem[]) {
  for (const n of nodes) {
    const text = stripHtml(n.content).replace(/\uFFFC/g, '').trim();
    if (text) out.push({ id: n.id, text, preview: buildPreview(n), depth });
    if (!n.collapsed && depth < MAX_DEPTH - 1 && n.children.length > 0) {
      collect(n.children, depth + 1, out);
    }
  }
}

/**
 * Right-hand document outline navigator:
 * - Static zero-jitter ticks aligned to the right edge (tracks all the way to the very last item on bottom scroll)
 * - Hovering any tick glides a sleek Antigravity-style floating preview card alongside the hovered tick (zero dead gaps)
 * - Clicking a tick jumps straight to that section; clicking the outline icon toggles/pins the full outline drawer
 */
export const OutlineNavigator: React.FC<{
  nodes: OutlineNode[];
  scrollRef: React.RefObject<HTMLDivElement>;
}> = ({ nodes, scrollRef }) => {
  const items = useMemo(() => {
    const out: NavItem[] = [];
    collect(nodes, 0, out);
    return out;
  }, [nodes]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pinned, setPinned] = useState(() => localStorage.getItem(PIN_KEY) === '1');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoverPos, setHoverPos] = useState<{ top: number; right: number }>({ top: 120, right: 44 });

  const rafRef = useRef(0);
  const clickLockUntilRef = useRef(0);
  const listRef = useRef<HTMLUListElement>(null);
  const railRef = useRef<HTMLDivElement>(null);

  // Stable sampled ticks (never mutates length on activeId change — eliminates vertical tick jumping!)
  const { ticks, idToTickIdx } = useMemo(() => {
    if (items.length <= MAX_TICKS) {
      const map = new Map<string, number>();
      items.forEach((it, i) => map.set(it.id, i));
      return { ticks: items, idToTickIdx: map };
    }
    const sampled: NavItem[] = [];
    const sampledIndices: number[] = [];
    for (let i = 0; i < MAX_TICKS; i++) {
      const idx = Math.min(items.length - 1, Math.round((i * (items.length - 1)) / (MAX_TICKS - 1)));
      if (sampledIndices.length === 0 || sampledIndices[sampledIndices.length - 1] !== idx) {
        sampled.push(items[idx]);
        sampledIndices.push(idx);
      }
    }
    const map = new Map<string, number>();
    let ptr = 0;
    for (let i = 0; i < items.length; i++) {
      while (
        ptr + 1 < sampledIndices.length &&
        Math.abs(sampledIndices[ptr + 1] - i) <= Math.abs(sampledIndices[ptr] - i)
      ) {
        ptr++;
      }
      map.set(items[i].id, ptr);
    }
    return { ticks: sampled, idToTickIdx: map };
  }, [items]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      if (Date.now() < clickLockUntilRef.current) return;
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        if (Date.now() < clickLockUntilRef.current) return;
        const maxScroll = el.scrollHeight - el.clientHeight;
        // When scrolled to the very bottom, always highlight the final item!
        if (maxScroll > 20 && el.scrollTop >= maxScroll - 24) {
          const lastId = items[items.length - 1]?.id ?? null;
          setActiveId((prev) => (prev === lastId ? prev : lastId));
          return;
        }
        const containerRect = el.getBoundingClientRect();
        // Smoothly shift the reading threshold down as scroll approaches the bottom
        const progress = maxScroll > 20 ? Math.max(0, Math.min(1, el.scrollTop / maxScroll)) : 0;
        const threshold = containerRect.top + 100 + progress * Math.min(260, containerRect.height * 0.42);
        let current: string | null = null;
        for (const it of items) {
          const node = el.querySelector<HTMLElement>(`[data-outline-node-id="${it.id}"]`);
          if (!node) continue;
          if (node.getBoundingClientRect().top <= threshold) current = it.id;
          else break;
        }
        const nextId = current ?? items[0]?.id ?? null;
        setActiveId((prev) => (prev === nextId ? prev : nextId));
      });
    };
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(rafRef.current);
    };
  }, [items, scrollRef]);

  const isDrawerVisible = drawerOpen || pinned;

  // Keep active entry scrolled into view inside the expanded outline panel
  useEffect(() => {
    if (!isDrawerVisible || !activeId || !listRef.current) return;
    const btn = listRef.current.querySelector<HTMLElement>(`[data-nav-item-id="${activeId}"]`);
    btn?.scrollIntoView({ block: 'nearest' });
  }, [isDrawerVisible, activeId]);

  if (items.length === 0) return null;

  const goTo = (id: string) => {
    const el = scrollRef.current;
    const node = el?.querySelector<HTMLElement>(`[data-outline-node-id="${id}"]`);
    if (!el || !node) return;
    clickLockUntilRef.current = Date.now() + 480;
    const delta = node.getBoundingClientRect().top - el.getBoundingClientRect().top - 80;
    el.scrollTo({ top: el.scrollTop + delta, behavior: 'smooth' });
    setActiveId(id);
  };

  const activeTickIdx = activeId ? (idToTickIdx.get(activeId) ?? 0) : 0;
  const hoveredItem = hoveredIdx !== null ? ticks[hoveredIdx] ?? null : null;

  return (
    <div className="sticky top-0 z-20 h-0 w-full pointer-events-none">
      <div
        data-floating-panel="true"
        className="pointer-events-auto absolute right-2 top-16"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {isDrawerVisible ? (
          <div className="w-64 max-h-[70dvh] flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xl animate-slide-from-right">
            <div className="shrink-0 flex items-center justify-between px-3 py-2 border-b border-slate-100 dark:border-slate-700/80 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
                <ListTree className="size-3.5 text-[var(--ui-accent)]" aria-hidden /> 纲要 ({items.length})
              </span>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  aria-label={pinned ? '取消固定纲要' : '固定纲要'}
                  title={pinned ? '取消固定' : '固定显示'}
                  onClick={() => {
                    const next = !pinned;
                    setPinned(next);
                    localStorage.setItem(PIN_KEY, next ? '1' : '0');
                  }}
                  className="rounded-md p-1 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                >
                  {pinned ? <PinOff className="size-3.5 text-[var(--ui-accent)]" /> : <Pin className="size-3.5" />}
                </button>
                {!pinned && (
                  <button
                    type="button"
                    aria-label="收起纲要"
                    title="收起纲要"
                    onClick={() => setDrawerOpen(false)}
                    className="rounded-md p-1 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
            </div>
            <ul ref={listRef} className="flex-1 min-h-0 overflow-y-auto p-2 space-y-0.5">
              {items.map((it) => (
                <li key={it.id}>
                  <button
                    type="button"
                    data-nav-item-id={it.id}
                    title={it.text}
                    onClick={() => goTo(it.id)}
                    style={{ paddingLeft: 8 + it.depth * 14 }}
                    className={`w-full truncate rounded-lg py-1.5 pr-2 text-left text-xs leading-5 transition-colors ${
                      activeId === it.id
                        ? 'bg-[var(--ui-sidebar-active-bg)] text-[var(--ui-sidebar-active-text)] ring-1 ring-inset ring-[var(--ui-sidebar-active-border)] font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-700/60 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {it.text}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div
            ref={railRef}
            className="relative flex flex-col items-end"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            {/* Compact toggle button to open/pin full outline drawer */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              title={`展开完整纲要 (${items.length})`}
              className="mb-1.5 p-1 rounded-lg text-slate-400 hover:text-[var(--ui-accent-text)] hover:bg-[var(--ui-accent-soft)] transition"
            >
              <ListTree className="size-3.5" />
            </button>

            {/* Contiguous zero-gap tick rail */}
            <div className="flex flex-col items-end max-h-[calc(100dvh-210px)] overflow-y-auto no-scrollbar pr-0.5">
              {ticks.map((it, idx) => {
                const isAct = idx === activeTickIdx;
                const isHov = idx === hoveredIdx;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => goTo(it.id)}
                    onMouseEnter={(e) => {
                      setHoveredIdx(idx);
                      const btnRect = e.currentTarget.getBoundingClientRect();
                      const cardH = 88;
                      const clampedTop = Math.round(
                        Math.max(56, Math.min(window.innerHeight - cardH - 16, btnRect.top - 16))
                      );
                      const rightPx = Math.round(window.innerWidth - btnRect.left + 8);
                      setHoverPos({ top: clampedTop, right: Math.max(36, rightPx) });
                    }}
                    className="group flex items-center justify-end w-8 py-[3px] pr-0.5 cursor-pointer focus:outline-none"
                    aria-label={it.text}
                  >
                    <span
                      className={`block rounded-full transition-all duration-150 ${
                        isAct
                          ? 'h-[2.5px] bg-slate-900 dark:bg-white'
                          : isHov
                            ? 'h-[2.5px] bg-[var(--ui-accent)]'
                            : 'h-[2px] bg-slate-300/90 dark:bg-slate-600 group-hover:bg-slate-500'
                      }`}
                      style={{
                        width: isAct || isHov ? 20 : it.depth === 0 ? 15 : it.depth === 1 ? 11 : 7,
                      }}
                    />
                  </button>
                );
              })}
            </div>

            {/* Smooth gliding floating preview card (Portaled to body & clamped inside viewport so bottom ticks NEVER clip!) */}
            {hoveredItem &&
              createPortal(
                <div
                  style={{ top: `${hoverPos.top}px`, right: `${hoverPos.right}px` }}
                  className="pointer-events-none fixed z-[85] w-[280px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 shadow-[0_8px_28px_rgba(15,23,42,0.14)] transition-[top] duration-150 ease-out"
                >
                  <div className="text-[13px] font-semibold text-slate-900 dark:text-slate-50 truncate leading-snug">
                    {hoveredItem.text}
                  </div>
                  {hoveredItem.preview && (
                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                      {hoveredItem.preview}
                    </div>
                  )}
                </div>,
                document.body
              )}
          </div>
        )}
      </div>
    </div>
  );
};
