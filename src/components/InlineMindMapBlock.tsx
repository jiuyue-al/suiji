import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  Crosshair,
  X,
  ArrowLeftRight,
  ArrowRight,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { InlineMindMapNode, OutlineNode } from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

interface InlineMindMapBlockProps {
  node: OutlineNode;
}

interface LayoutBox {
  id: string;
  text: string;
  lines: string[];
  depth: number;
  side: 'left' | 'right' | 'center';
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  dx: number;
  dy: number;
  w: number;
  h: number;
  parentId: string | null;
}

function makeDefaultInlineTree(): InlineMindMapNode {
  return {
    id: 'imm-root',
    text: '主题',
    children: [
      { id: 'imm-b1', text: '分支主题', children: [] },
      { id: 'imm-b2', text: '分支主题', children: [] },
    ],
  };
}

function wrapTextLines(text: string, maxCharsPerLine: number): string[] {
  const clean = text.trim() || '未命名';
  const out: string[] = [];
  let cur = '';
  let units = 0;
  for (const ch of Array.from(clean)) {
    const chUnits = ch.charCodeAt(0) > 255 ? 1 : 0.56;
    if (units + chUnits > maxCharsPerLine && cur) {
      out.push(cur);
      cur = ch;
      units = chUnits;
    } else {
      cur += ch;
      units += chUnits;
    }
  }
  if (cur) out.push(cur);
  return out.slice(0, 6);
}

function measureBox(text: string, depth: number): { lines: string[]; w: number; h: number } {
  const maxChars = depth === 0 ? 12 : depth === 1 ? 15 : 18;
  const lines = wrapTextLines(text, maxChars);
  let maxUnits = 3.2;
  for (const l of lines) {
    let u = 0;
    for (const ch of Array.from(l)) u += ch.charCodeAt(0) > 255 ? 1 : 0.56;
    if (u > maxUnits) maxUnits = u;
  }
  const fontSize = depth === 0 ? 14 : depth === 1 ? 12.5 : 11.5;
  const padX = depth === 0 ? 32 : depth === 1 ? 26 : 18;
  const padY = depth === 0 ? 20 : depth === 1 ? 16 : 12;
  const lineH = fontSize * 1.45;
  return {
    lines,
    w: Math.round(Math.min(260, Math.max(76, maxUnits * fontSize + padX))),
    h: Math.round(lines.length * lineH + padY),
  };
}

function layoutSubtree(
  n: InlineMindMapNode,
  depth: number,
  side: 'left' | 'right',
  parentId: string
): { boxes: LayoutBox[]; totalH: number } {
  const { lines, w, h } = measureBox(n.text, depth);
  const gapX = depth === 1 ? 48 : 38;
  const gapY = 14;
  const dx = n.dx ?? 0;
  const dy = n.dy ?? 0;

  if (!n.children || n.children.length === 0) {
    return {
      boxes: [
        {
          id: n.id,
          text: n.text,
          lines,
          depth,
          side,
          x: dx,
          y: dy,
          baseX: 0,
          baseY: 0,
          dx,
          dy,
          w,
          h,
          parentId,
        },
      ],
      totalH: h,
    };
  }

  const childLayouts = n.children.map((c) => layoutSubtree(c, depth + 1, side, n.id));
  const childrenTotalH =
    childLayouts.reduce((acc, cl) => acc + cl.totalH, 0) + gapY * Math.max(0, childLayouts.length - 1);
  const totalH = Math.max(h, childrenTotalH);
  const rootY = (totalH - h) / 2;

  const boxes: LayoutBox[] = [
    {
      id: n.id,
      text: n.text,
      lines,
      depth,
      side,
      x: dx,
      y: rootY + dy,
      baseX: 0,
      baseY: rootY,
      dx,
      dy,
      w,
      h,
      parentId,
    },
  ];
  let curY = (totalH - childrenTotalH) / 2;
  for (const cl of childLayouts) {
    for (const b of cl.boxes) {
      const bx = side === 'right' ? w + gapX + b.baseX : -(gapX + b.w) + b.baseX;
      const by = curY + b.baseY;
      boxes.push({
        ...b,
        baseX: bx,
        baseY: by,
        x: bx + b.dx,
        y: by + b.dy,
      });
    }
    curY += cl.totalH + gapY;
  }

  return { boxes, totalH };
}

function computeStandaloneLayout(root: InlineMindMapNode, mode: 'both' | 'right'): LayoutBox[] {
  const { lines, w: rootW, h: rootH } = measureBox(root.text, 0);
  const gapX = 52;
  const gapY = 16;

  const allChildren = root.children || [];
  const rightChildren = mode === 'right' ? allChildren : allChildren.filter((_, idx) => idx % 2 === 0);
  const leftChildren = mode === 'right' ? [] : allChildren.filter((_, idx) => idx % 2 === 1);

  const rightLayouts = rightChildren.map((c) => layoutSubtree(c, 1, 'right', root.id));
  const leftLayouts = leftChildren.map((c) => layoutSubtree(c, 1, 'left', root.id));

  const rightTotalH =
    rightLayouts.reduce((a, l) => a + l.totalH, 0) + gapY * Math.max(0, rightLayouts.length - 1);
  const leftTotalH =
    leftLayouts.reduce((a, l) => a + l.totalH, 0) + gapY * Math.max(0, leftLayouts.length - 1);

  const rdx = root.dx ?? 0;
  const rdy = root.dy ?? 0;

  const boxes: LayoutBox[] = [
    {
      id: root.id,
      text: root.text,
      lines,
      depth: 0,
      side: 'center',
      baseX: -rootW / 2,
      baseY: -rootH / 2,
      dx: rdx,
      dy: rdy,
      x: -rootW / 2 + rdx,
      y: -rootH / 2 + rdy,
      w: rootW,
      h: rootH,
      parentId: null,
    },
  ];

  let rY = -rightTotalH / 2;
  for (const rl of rightLayouts) {
    for (const b of rl.boxes) {
      const bx = rootW / 2 + gapX + b.baseX;
      const by = rY + b.baseY;
      boxes.push({ ...b, baseX: bx, baseY: by, x: bx + b.dx, y: by + b.dy });
    }
    rY += rl.totalH + gapY;
  }

  let lY = -leftTotalH / 2;
  for (const ll of leftLayouts) {
    const rootChildW = ll.boxes[0]?.w ?? 100;
    for (const b of ll.boxes) {
      const bx = -rootW / 2 - gapX - rootChildW + b.baseX;
      const by = lY + b.baseY;
      boxes.push({ ...b, baseX: bx, baseY: by, x: bx + b.dx, y: by + b.dy });
    }
    lY += ll.totalH + gapY;
  }

  return boxes;
}

// Pure tree manipulation helpers for standalone inline mindmap
function mapTree(n: InlineMindMapNode, fn: (item: InlineMindMapNode) => InlineMindMapNode): InlineMindMapNode {
  const mapped = fn(n);
  return { ...mapped, children: mapped.children.map((c) => mapTree(c, fn)) };
}

function removeFromTree(n: InlineMindMapNode, targetId: string): { tree: InlineMindMapNode; removed: InlineMindMapNode | null } {
  let removed: InlineMindMapNode | null = null;
  const walk = (item: InlineMindMapNode): InlineMindMapNode => {
    const kept: InlineMindMapNode[] = [];
    for (const c of item.children) {
      if (c.id === targetId) {
        removed = c;
      } else {
        kept.push(walk(c));
      }
    }
    return { ...item, children: kept };
  };
  return { tree: walk(n), removed };
}

function isDescendant(root: InlineMindMapNode, ancestorId: string, candidateId: string): boolean {
  const find = (item: InlineMindMapNode): InlineMindMapNode | null => {
    if (item.id === ancestorId) return item;
    for (const c of item.children) {
      const hit = find(c);
      if (hit) return hit;
    }
    return null;
  };
  const anc = find(root);
  if (!anc) return false;
  const contains = (item: InlineMindMapNode): boolean => {
    if (item.id === candidateId) return true;
    return item.children.some(contains);
  };
  return contains(anc);
}

export const InlineMindMapBlock: React.FC<InlineMindMapBlockProps> = ({ node }) => {
  const { updateNodePatch, theme } = useWorkspaceStore();
  const isDark = theme === 'dark';

  const tree: InlineMindMapNode = useMemo(
    () => node.inlineMindMapData ?? makeDefaultInlineTree(),
    [node.inlineMindMapData]
  );

  // Persist initial default tree once so edits stay stable
  useEffect(() => {
    if (!node.inlineMindMapData) {
      updateNodePatch(node.id, { inlineMindMapData: makeDefaultInlineTree() });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node.id]);

  const commitTree = (next: InlineMindMapNode) => {
    updateNodePatch(node.id, { inlineMindMapData: next });
  };

  const [layoutMode, setLayoutMode] = useState<'both' | 'right'>('both');
  const [fullScreen, setFullScreen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(tree.id);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingVal, setEditingVal] = useState('');
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const [draggingNode, setDraggingNode] = useState<{
    id: string;
    startClientX: number;
    startClientY: number;
    origDx: number;
    origDy: number;
    moved: boolean;
  } | null>(null);
  const [wireConnect, setWireConnect] = useState<{
    sourceId: string;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    moved: boolean;
    hoverTargetId: string | null;
  } | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const panStartRef = useRef({ x: 0, y: 0, px: 0, py: 0 });

  const boxes = useMemo(() => computeStandaloneLayout(tree, layoutMode), [tree, layoutMode]);
  const boxMap = useMemo(() => new Map(boxes.map((b) => [b.id, b])), [boxes]);

  const fitView = () => {
    const vp = viewportRef.current;
    if (!vp || boxes.length === 0) return;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const b of boxes) {
      if (b.x < minX) minX = b.x;
      if (b.x + b.w > maxX) maxX = b.x + b.w;
      if (b.y < minY) minY = b.y;
      if (b.y + b.h > maxY) maxY = b.y + b.h;
    }
    const contentW = Math.max(180, maxX - minX + 90);
    const contentH = Math.max(120, maxY - minY + 72);
    const nextScale = Math.min(1.05, Math.max(0.45, Math.min(vp.clientWidth / contentW, vp.clientHeight / contentH)));
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    setScale(nextScale);
    setPan({
      x: vp.clientWidth / 2 - midX * nextScale,
      y: vp.clientHeight / 2 - midY * nextScale,
    });
  };

  useEffect(() => {
    const t = window.setTimeout(fitView, 35);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutMode, fullScreen]);

  const addChildTo = (parentId: string, initialText = '分支主题', offset?: { dx: number; dy: number }) => {
    const newId = `imm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const next = mapTree(tree, (item) =>
      item.id === parentId
        ? {
            ...item,
            children: [
              ...item.children,
              { id: newId, text: initialText, children: [], dx: offset?.dx, dy: offset?.dy },
            ],
          }
        : item
    );
    commitTree(next);
    setSelectedId(newId);
    setEditingId(newId);
    setEditingVal(initialText);
  };

  const commitEdit = () => {
    if (!editingId) return;
    const clean = editingVal.trim() || '未命名';
    commitTree(mapTree(tree, (item) => (item.id === editingId ? { ...item, text: clean } : item)));
    setEditingId(null);
  };

  const deleteSelected = () => {
    if (!selectedId || selectedId === tree.id) return;
    const { tree: next } = removeFromTree(tree, selectedId);
    commitTree(next);
    setSelectedId(tree.id);
  };

  const reparentNode = (childId: string, newParentId: string) => {
    if (childId === tree.id || childId === newParentId) return;
    if (isDescendant(tree, childId, newParentId)) return; // prevent cycles
    const { tree: stripped, removed } = removeFromTree(tree, childId);
    if (!removed) return;
    const cleanedChild: InlineMindMapNode = { ...removed, dx: 0, dy: 0 };
    const next = mapTree(stripped, (item) =>
      item.id === newParentId ? { ...item, children: [...item.children, cleanedChild] } : item
    );
    commitTree(next);
    setSelectedId(childId);
  };

  const handleResetOffsets = () => {
    commitTree(mapTree(tree, (item) => ({ ...item, dx: 0, dy: 0 })));
    window.setTimeout(fitView, 25);
  };

  const renderCanvasContent = (isModal: boolean) => (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (editingId) return;
        if (e.key === 'Tab' && selectedId) {
          e.preventDefault();
          addChildTo(selectedId, '新分支');
        } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId && selectedId !== tree.id) {
          e.preventDefault();
          deleteSelected();
        } else if (e.key === 'Escape' && isModal) {
          setFullScreen(false);
        }
      }}
      tabIndex={0}
      className={
        isModal
          ? 'w-full h-full flex flex-col bg-[#f8f9fb] dark:bg-slate-950 outline-none'
          : 'my-2.5 rounded-2xl border border-slate-200/90 dark:border-slate-700/85 bg-[#f8f9fb] dark:bg-slate-900/90 shadow-xs overflow-hidden outline-none animate-pop'
      }
    >
      {/* Header Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-white dark:bg-slate-900 border-b border-slate-200/75 dark:border-slate-800 text-[11.5px]">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[var(--ui-accent-text)]">独立思维导图</span>
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            中键/拖空白平移 · Ctrl+滚轮缩放 · 拖 + 连线建节点 · 双击编辑
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setLayoutMode((m) => (m === 'both' ? 'right' : 'both'))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-[var(--ui-accent-border)] hover:text-[var(--ui-accent-text)] transition"
          >
            {layoutMode === 'both' ? <ArrowLeftRight className="size-3" /> : <ArrowRight className="size-3" />}
            {layoutMode === 'both' ? '双向' : '向右'}
          </button>
          <button
            type="button"
            onClick={() => addChildTo(selectedId || tree.id, '分支主题')}
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] text-[var(--ui-accent-text)] px-2 py-1 text-[11px] font-semibold hover:brightness-95 transition"
          >
            <Plus className="size-3" /> 添加分支
          </button>
          <button
            type="button"
            onClick={handleResetOffsets}
            title="一键规整排布"
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCcw className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.35, +(s - 0.15).toFixed(2)))}
            title="缩小"
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ZoomOut className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(2.2, +(s + 0.15).toFixed(2)))}
            title="放大"
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ZoomIn className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={fitView}
            title="自适应居中"
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Crosshair className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setFullScreen((v) => !v)}
            title={isModal ? '退出全屏' : '进入独立全屏专注制作'}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[var(--ui-accent-border)] hover:text-[var(--ui-accent-text)] transition"
          >
            {isModal ? <Minimize2 className="size-3" /> : <Maximize2 className="size-3" />}
            {isModal ? '退出全屏' : '全屏制作'}
          </button>
          {!isModal && (
            <button
              type="button"
              onClick={() => updateNodePatch(node.id, { embedMindMap: false })}
              title="收起独立导图（内容仍保留）"
              className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Infinite Canvas Viewport (Middle Mouse Button Pan + Drag Wire + Free Node Drag) */}
      <div
        ref={viewportRef}
        onAuxClick={(e) => {
          if (e.button === 1) e.preventDefault();
        }}
        onWheel={(e) => {
          if (!e.ctrlKey && !e.metaKey) return;
          e.preventDefault();
          const rect = viewportRef.current?.getBoundingClientRect();
          if (!rect) return;
          const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
          const nextScale = Math.min(2.2, Math.max(0.35, scale * factor));
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          setPan({
            x: mx - (mx - pan.x) * (nextScale / scale),
            y: my - (my - pan.y) * (nextScale / scale),
          });
          setScale(nextScale);
        }}
        onMouseDown={(e) => {
          // Middle mouse button ALWAYS pans canvas freely (even over nodes!)
          if (e.button === 1) {
            e.preventDefault();
            setIsPanning(true);
            panStartRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
            return;
          }
          if (e.button !== 0) return;
          if ((e.target as HTMLElement)?.closest('[data-inline-mm-node]')) return;
          setIsPanning(true);
          panStartRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
        }}
        onMouseMove={(e) => {
          if (wireConnect && viewportRef.current) {
            const rect = viewportRef.current.getBoundingClientRect();
            const wx = (e.clientX - rect.left - pan.x) / scale;
            const wy = (e.clientY - rect.top - pan.y) / scale;
            const moved = wireConnect.moved || Math.hypot(wx - wireConnect.startX, wy - wireConnect.startY) > 8;
            const hit = moved
              ? boxes.find(
                  (b) =>
                    b.id !== wireConnect.sourceId &&
                    b.id !== tree.id &&
                    wx >= b.x - 6 &&
                    wx <= b.x + b.w + 6 &&
                    wy >= b.y - 6 &&
                    wy <= b.y + b.h + 6
                )
              : undefined;
            setWireConnect((prev) =>
              prev ? { ...prev, curX: wx, curY: wy, moved, hoverTargetId: hit?.id ?? null } : null
            );
            return;
          }

          if (draggingNode) {
            const ddx = (e.clientX - draggingNode.startClientX) / scale;
            const ddy = (e.clientY - draggingNode.startClientY) / scale;
            if (!draggingNode.moved && Math.hypot(ddx, ddy) < 4) return;
            setDraggingNode((prev) => (prev ? { ...prev, moved: true } : null));
            commitTree(
              mapTree(tree, (item) =>
                item.id === draggingNode.id
                  ? { ...item, dx: Math.round(draggingNode.origDx + ddx), dy: Math.round(draggingNode.origDy + ddy) }
                  : item
              )
            );
            return;
          }

          if (isPanning) {
            setPan({
              x: panStartRef.current.px + (e.clientX - panStartRef.current.x),
              y: panStartRef.current.py + (e.clientY - panStartRef.current.y),
            });
          }
        }}
        onMouseUp={() => {
          if (wireConnect) {
            const { sourceId, moved, hoverTargetId, curX, curY } = wireConnect;
            setWireConnect(null);
            if (moved && hoverTargetId) {
              reparentNode(hoverTargetId, sourceId);
            } else if (moved) {
              const src = boxMap.get(sourceId);
              if (src) {
                const isLeft = src.side === 'left';
                const approxW = 92;
                const approxH = 38;
                const defX = isLeft ? src.x - 48 - approxW : src.x + src.w + 48;
                const defY = src.y + src.h / 2 - approxH / 2;
                addChildTo(sourceId, '分支主题', {
                  dx: Math.round((isLeft ? curX - approxW : curX) - defX),
                  dy: Math.round(curY - approxH / 2 - defY),
                });
              } else {
                addChildTo(sourceId, '分支主题');
              }
            } else {
              addChildTo(sourceId, '分支主题');
            }
          }
          setDraggingNode(null);
          setIsPanning(false);
        }}
        onMouseLeave={() => {
          setIsPanning(false);
          setDraggingNode(null);
        }}
        className={`relative w-full ${isModal ? 'flex-1 min-h-0' : 'h-[330px]'} overflow-hidden select-none ${
          isPanning ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        style={{
          backgroundImage: isDark
            ? 'radial-gradient(rgba(148,163,184,0.14) 1px, transparent 1px)'
            : 'radial-gradient(rgba(100,116,139,0.16) 1px, transparent 1px)',
          backgroundSize: `${Math.round(22 * scale)}px ${Math.round(22 * scale)}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      >
        <svg className="w-full h-full block">
          <g transform={`translate(${pan.x}, ${pan.y}) scale(${scale})`}>
            {/* Bezier Connectors */}
            {boxes.map((b) => {
              if (!b.parentId) return null;
              const parent = boxMap.get(b.parentId);
              if (!parent) return null;
              const isLeft = b.side === 'left';
              const x1 = isLeft ? parent.x : parent.x + parent.w;
              const y1 = parent.y + parent.h / 2;
              const x2 = isLeft ? b.x + b.w : b.x;
              const y2 = b.y + b.h / 2;
              const mx = (x1 + x2) / 2;
              return (
                <path
                  key={`e-${b.id}`}
                  d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke="var(--ui-accent, #5a7d9e)"
                  strokeOpacity={0.6}
                  strokeWidth={1.8}
                />
              );
            })}

            {/* Nodes */}
            {boxes.map((b) => {
              const isRoot = b.depth === 0;
              const isSelected = selectedId === b.id;
              const isEditing = editingId === b.id;
              const isWireTarget = wireConnect?.hoverTargetId === b.id;
              const fontSize = isRoot ? 14 : b.depth === 1 ? 12.5 : 11.5;
              const lineH = fontSize * 1.45;
              const startTextY = b.y + (b.h - b.lines.length * lineH) / 2 + fontSize * 0.85;
              const portX = b.side === 'left' ? b.x - 12 : b.x + b.w + 12;
              const portY = b.y + b.h / 2;
              const stubX = b.side === 'left' ? b.x : b.x + b.w;

              return (
                <g
                  key={b.id}
                  data-inline-mm-node="true"
                  className="cursor-pointer"
                  onMouseDown={(e) => {
                    if (e.button !== 0 || isEditing) return;
                    e.stopPropagation();
                    setSelectedId(b.id);
                    setDraggingNode({
                      id: b.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origDx: b.dx,
                      origDy: b.dy,
                      moved: false,
                    });
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(b.id);
                    setEditingId(b.id);
                    setEditingVal(b.text);
                  }}
                >
                  <rect
                    x={b.x}
                    y={b.y}
                    width={b.w}
                    height={b.h}
                    rx={isRoot ? 11 : 9}
                    fill={
                      isRoot
                        ? 'var(--ui-accent, #5a7d9e)'
                        : isDark
                          ? '#1e293b'
                          : '#ffffff'
                    }
                    stroke={
                      isWireTarget || isSelected
                        ? 'var(--ui-accent, #5a7d9e)'
                        : isRoot
                          ? 'transparent'
                          : isDark
                            ? '#334155'
                            : '#cbd5e1'
                    }
                    strokeWidth={isWireTarget ? 2.6 : isSelected ? 2 : 1.3}
                  />

                  {isEditing ? (
                    <foreignObject x={b.x + 5} y={b.y + 5} width={b.w - 10} height={b.h - 10}>
                      <input
                        autoFocus
                        value={editingVal}
                        onChange={(e) => setEditingVal(e.target.value)}
                        onBlur={commitEdit}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitEdit();
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="w-full h-full bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs text-center px-1.5 rounded outline-none"
                      />
                    </foreignObject>
                  ) : (
                    b.lines.map((line, li) => (
                      <text
                        key={li}
                        x={b.x + b.w / 2}
                        y={startTextY + li * lineH}
                        textAnchor="middle"
                        fontSize={fontSize}
                        fontWeight={isRoot ? 700 : b.depth === 1 ? 600 : 400}
                        fill={isRoot ? '#ffffff' : isDark ? '#e2e8f0' : '#334155'}
                      >
                        {line}
                      </text>
                    ))
                  )}

                  {/* Side-center + Port Socket (Click to add / Drag to wire-create or connect!) */}
                  {isSelected && !isEditing && (
                    <g
                      className="cursor-crosshair"
                      onMouseDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        e.preventDefault();
                        setWireConnect({
                          sourceId: b.id,
                          startX: portX,
                          startY: portY,
                          curX: portX,
                          curY: portY,
                          moved: false,
                          hoverTargetId: null,
                        });
                      }}
                    >
                      <title>单击新增分支 · 按住拖拽拉线新建或连接节点</title>
                      <line x1={stubX} y1={portY} x2={portX} y2={portY} stroke="var(--ui-accent, #5a7d9e)" strokeWidth={1.6} />
                      <circle cx={portX} cy={portY} r={14} fill="transparent" />
                      <circle
                        cx={portX}
                        cy={portY}
                        r={9}
                        fill="var(--ui-accent, #5a7d9e)"
                        stroke={isDark ? '#0f172a' : '#ffffff'}
                        strokeWidth={1.8}
                      />
                      <path
                        d={`M ${portX - 3.6} ${portY} H ${portX + 3.6} M ${portX} ${portY - 3.6} V ${portY + 3.6}`}
                        stroke="#ffffff"
                        strokeWidth={1.6}
                        strokeLinecap="round"
                      />
                    </g>
                  )}
                </g>
              );
            })}

            {/* Live Bezier Wire Preview */}
            {wireConnect && wireConnect.moved && (() => {
              const dx = wireConnect.curX - wireConnect.startX;
              const cOff = Math.max(32, Math.abs(dx) * 0.45);
              const d = `M ${wireConnect.startX} ${wireConnect.startY} C ${
                wireConnect.startX + (dx >= 0 ? cOff : -cOff)
              } ${wireConnect.startY}, ${
                wireConnect.curX - (dx >= 0 ? cOff : -cOff)
              } ${wireConnect.curY}, ${wireConnect.curX} ${wireConnect.curY}`;
              return (
                <g className="pointer-events-none">
                  <path
                    d={d}
                    fill="none"
                    stroke="var(--ui-accent, #5a7d9e)"
                    strokeWidth={2.2}
                    strokeDasharray={wireConnect.hoverTargetId ? undefined : '6 4'}
                    strokeLinecap="round"
                  />
                  <circle
                    cx={wireConnect.curX}
                    cy={wireConnect.curY}
                    r={wireConnect.hoverTargetId ? 6 : 4.5}
                    fill="var(--ui-accent, #5a7d9e)"
                    stroke="#ffffff"
                    strokeWidth={1.4}
                  />
                  {!wireConnect.hoverTargetId && (
                    <g transform={`translate(${wireConnect.curX + 10}, ${wireConnect.curY - 14})`}>
                      <rect
                        width={76}
                        height={28}
                        rx={8}
                        fill={isDark ? '#1e293b' : '#ffffff'}
                        stroke="var(--ui-accent, #5a7d9e)"
                        strokeWidth={1.3}
                        strokeDasharray="4 3"
                      />
                      <text
                        x={38}
                        y={18}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="600"
                        fill={isDark ? '#e2e8f0' : '#334155'}
                      >
                        + 分支主题
                      </text>
                    </g>
                  )}
                </g>
              );
            })()}
          </g>
        </svg>

        {/* Bottom-right Quick Delete + Zoom Pill */}
        <div className="absolute bottom-2.5 right-3 flex items-center gap-1.5">
          {selectedId && selectedId !== tree.id && (
            <button
              type="button"
              onClick={deleteSelected}
              className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800 px-2 py-0.5 text-[11px] font-medium text-rose-600 dark:text-rose-400 shadow-xs hover:bg-rose-50"
            >
              <Trash2 className="size-3" /> 删除选中节点
            </button>
          )}
          <span className="rounded-lg bg-white/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 px-2 py-0.5 text-[10.5px] font-mono text-slate-500">
            {Math.round(scale * 100)}%
          </span>
        </div>
      </div>
    </div>
  );

  if (fullScreen && typeof document !== 'undefined') {
    return (
      <>
        <div className="my-2.5 rounded-2xl border border-dashed border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)]/40 py-6 text-center text-xs text-[var(--ui-accent-text)]">
          正在全屏专注编辑独立思维导图…
        </div>
        {createPortal(
          <div className="fixed inset-0 z-[950] bg-slate-900/50 p-4 sm:p-6 flex items-center justify-center">
            <div className="w-full h-full max-w-[1560px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-2xl">
              {renderCanvasContent(true)}
            </div>
          </div>,
          document.body
        )}
      </>
    );
  }

  return renderCanvasContent(false);
};
