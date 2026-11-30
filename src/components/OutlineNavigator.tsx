import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ListTree, Pin, PinOff } from 'lucide-react';
import { OutlineNode } from '../types';
import { stripHtml } from '../utils/tree';

interface NavItem {
  id: string;
  text: string;
  depth: number;
}

const MAX_DEPTH = 3;
const MAX_TICKS = 44;
const PIN_KEY = 'suiji-outline-nav-pinned';

function collect(nodes: OutlineNode[], depth: number, out: NavItem[]) {
  for (const n of nodes) {
    const text = stripHtml(n.content).replace(/\uFFFC/g, '').trim();
    if (text) out.push({ id: n.id, text, depth });
    if (!n.collapsed && depth < MAX_DEPTH - 1 && n.children.length > 0) {
      collect(n.children, depth + 1, out);
    }
  }
}

/**
 * Right-hand document outline: stable static ticks (zero layout jitter on scroll),
 * sliding smoothly in from right to left on hover (or pinned open).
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

  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(() => localStorage.getItem(PIN_KEY) === '1');
  const [activeId, setActiveId] = useState<string | null>(null);
  const rafRef = useRef(0);
  const clickLockUntilRef = useRef(0);
  const listRef = useRef<HTMLUListElement>(null);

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
        const containerRect = el.getBoundingClientRect();
        const threshold = containerRect.top + 110;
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

  const open = hover || pinned;

  // Keep active entry scrolled into view inside the expanded outline panel
  useEffect(() => {
    if (!open || !activeId || !listRef.current) return;
    const btn = listRef.current.querySelector<HTMLElement>(`[data-nav-item-id="${activeId}"]`);
    btn?.scrollIntoView({ block: 'nearest' });
  }, [open, activeId]);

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

  return (
    <div className="sticky top-0 z-20 h-0 w-full pointer-events-none">
      <div
        data-floating-panel="true"
        className="pointer-events-auto absolute right-2 top-20"
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {open ? (
          <div className="w-60 max-h-[68dvh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 p-2 shadow-lg animate-slide-from-right">
            <div className="flex items-center justify-between px-1.5 pb-1.5 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1 tabular-nums">
                <ListTree className="size-3.5" aria-hidden /> 纲要 ({items.length})
              </span>
              <button
                type="button"
                aria-label={pinned ? '取消固定纲要' : '固定纲要'}
                title={pinned ? '取消固定' : '固定显示'}
                onClick={() => {
                  const next = !pinned;
                  setPinned(next);
                  localStorage.setItem(PIN_KEY, next ? '1' : '0');
                }}
                className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                {pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
              </button>
            </div>
            <ul ref={listRef} className="space-y-px">
              {items.map((it) => (
                <li key={it.id}>
                  <button
                    type="button"
                    data-nav-item-id={it.id}
                    title={it.text}
                    onClick={() => goTo(it.id)}
                    style={{ paddingLeft: 8 + it.depth * 14 }}
                    className={`w-full truncate rounded-md py-1 pr-2 text-left text-[12px] leading-5 transition-colors ${
                      activeId === it.id
                        ? 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white font-medium'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700/60 hover:text-slate-800 dark:hover:text-slate-100'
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
            className="flex w-7 max-h-[calc(100dvh-200px)] overflow-hidden flex-col items-end gap-[5px] py-2 pr-1 cursor-pointer"
            aria-hidden
          >
            {ticks.map((it, idx) => (
              <span
                key={it.id}
                className={`block h-[2px] shrink-0 rounded-full transition-colors ${
                  idx === activeTickIdx ? 'bg-slate-700 dark:bg-slate-200' : 'bg-slate-300 dark:bg-slate-600'
                }`}
                style={{ width: it.depth === 0 ? 16 : it.depth === 1 ? 11 : 7 }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
