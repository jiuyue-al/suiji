import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, ListTree, Pin, PinOff } from 'lucide-react';
import { OutlineNode } from '../types';
import { stripHtml } from '../utils/tree';

interface NavItem {
  id: string;
  text: string;
  depth: number;
}

const MAX_DEPTH = 3;
const PIN_KEY = 'suiji-outline-nav-pinned';

function collect(nodes: OutlineNode[], depth: number, out: NavItem[]) {
  for (const n of nodes) {
    const text = stripHtml(n.content).replace(/\uFFFC/g, '').trim();
    if (text) out.push({ id: n.id, text, depth });
    if (depth < MAX_DEPTH - 1 && n.children.length > 0) collect(n.children, depth + 1, out);
  }
}

/**
 * Right-hand document outline: exact 1-to-1 ticks for each outline entry,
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
  const [expanded, setExpanded] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const rafRef = useRef(0);
  const hoverOpenTimer = useRef<number | null>(null);
  const hoverCloseTimer = useRef<number | null>(null);

  // 悬停展开：进 120ms 后打开、离开 220ms 后收起，避免鼠标掠过时反复开合造成"跳动"
  const scheduleHoverOpen = () => {
    if (hoverCloseTimer.current) {
      window.clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = null;
    }
    if (hover) return;
    if (hoverOpenTimer.current) window.clearTimeout(hoverOpenTimer.current);
    hoverOpenTimer.current = window.setTimeout(() => setHover(true), 120);
  };
  const scheduleHoverClose = () => {
    if (hoverOpenTimer.current) {
      window.clearTimeout(hoverOpenTimer.current);
      hoverOpenTimer.current = null;
    }
    if (hoverCloseTimer.current) window.clearTimeout(hoverCloseTimer.current);
    hoverCloseTimer.current = window.setTimeout(() => setHover(false), 220);
  };
  useEffect(
    () => () => {
      if (hoverOpenTimer.current) window.clearTimeout(hoverOpenTimer.current);
      if (hoverCloseTimer.current) window.clearTimeout(hoverCloseTimer.current);
    },
    [],
  );

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        // 滚到最底部时，最后一条一定算作"当前"（否则末尾节点永远差一截，导览条跟不上）
        const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 4;
        if (atBottom) {
          const last = [...items].reverse().find((it) => el.querySelector(`[data-outline-node-id="${it.id}"]`));
          setActiveId(last?.id ?? items[items.length - 1]?.id ?? null);
          return;
        }
        const top = el.getBoundingClientRect().top + 110;
        let current: string | null = null;
        for (const it of items) {
          const node = el.querySelector<HTMLElement>(`[data-outline-node-id="${it.id}"]`);
          if (!node) continue;
          if (node.getBoundingClientRect().top <= top) current = it.id;
          else break;
        }
        setActiveId(current ?? items[0]?.id ?? null);
      });
    };
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(rafRef.current);
    };
  }, [items, scrollRef]);

  if (items.length === 0) return null;

  const open = pinned || expanded || hover;
  const goTo = (id: string) => {
    const el = scrollRef.current;
    const node = el?.querySelector<HTMLElement>(`[data-outline-node-id="${id}"]`);
    if (!el || !node) return;
    const delta = node.getBoundingClientRect().top - el.getBoundingClientRect().top - 80;
    el.scrollTo({ top: el.scrollTop + delta, behavior: 'smooth' });
    setActiveId(id);
  };

  // Exact 1-to-1 ticks matching the document's outline rows (capped cleanly at 60 if very long)
  const ticks = items.length <= 60 ? items : items.filter((_, i) => i % Math.ceil(items.length / 60) === 0 || items[i].id === activeId);

  return (
    <div className="sticky top-0 z-20 h-0 w-full pointer-events-none">
      <div
        className="pointer-events-auto absolute right-2 top-20"
        onMouseEnter={scheduleHoverOpen}
        onMouseLeave={scheduleHoverClose}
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
              <button
                type="button"
                aria-label="收起大纲导航"
                title="收起"
                onClick={() => setExpanded(false)}
                className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>
            <ul className="space-y-px">
              {items.map((it) => (
                <li key={it.id}>
                  <button
                    type="button"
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
            className="flex w-7 flex-col items-end gap-[6px] py-2 pr-1 cursor-pointer"
            title="点击展开大纲导航"
            onClick={() => setExpanded(true)}
          >
            {ticks.map((it) => (
              <span
                key={it.id}
                className={`block h-[2px] rounded-full transition-colors ${
                  activeId === it.id ? 'bg-slate-700 dark:bg-slate-200' : 'bg-slate-300 dark:bg-slate-600'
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
