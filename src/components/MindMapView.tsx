import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  GitBranch,
  Palette,
  Plus,
  RotateCcw,
  Wand2,
  Sparkles,
  Loader2,
  CheckSquare,
  Square,
  ImagePlus,
  Trash2,
  Copy,
  Edit3,
  ChevronsUpDown,
  ChevronsDownUp,
  Film,
  X,
  Lock,
  Unlock,
  ChevronDown,
  Check,
  Undo2,
  Redo2,
  CornerDownRight,
  ListPlus,
} from 'lucide-react';
import { useIsMobile, useIsTablet } from '../utils/platform';
import {
  MediaEmbed,
  MindMapCustomTheme,
  MindMapEdgeStyle,
  MindMapLayout,
  MindMapTheme,
  OutlineNode,
} from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { findNode, flattenVisibleNodes, stripHtml } from '../utils/tree';
import { parseMarkdown } from '../utils/importExport';
import { callAIChat } from '../utils/aiClient';
import { computePopupPosition } from '../utils/colors';
import { InteractiveNodeImage } from './InteractiveNodeImage';

interface LayoutNode {
  id: string;
  label: string;
  hasText: boolean;
  icon?: string;
  note?: string;
  isTodo?: boolean;
  completed?: boolean;
  collapsed?: boolean;
  images: string[];
  embeds: MediaEmbed[];
  hasChildren: boolean;
  childCount: number;
  depth: number;
  branchIndex: number;
  x: number;
  y: number;
  w: number;
  h: number;
  side: 'left' | 'right' | 'center';
  offset: { dx: number; dy: number };
  children: LayoutNode[];
}

interface MindMapPalette {
  name: string;
  bg: string;
  rootFill: string;
  rootText: string;
  branches: string[];
  nodeFill: string;
  nodeText: string;
  nodeStroke: string;
}

const MINDMAP_LAYOUT_OPTIONS: { id: MindMapLayout; label: string; short: string; desc: string }[] = [
  { id: 'logic-right', label: '向右逻辑图', short: '向右逻辑', desc: '大纲向右层级展开' },
  { id: 'logic-left', label: '向左逻辑图', short: '向左逻辑', desc: '主题在右，向左延展' },
  { id: 'mindmap-both', label: '双向思维导图', short: '双向导图', desc: '中心发散，左右均衡' },
  { id: 'org-down', label: '向下组织图', short: '向下组织', desc: '自上而下树状架构' },
  { id: 'org-up', label: '向上树状图', short: '向上树状', desc: '自下而上归因溯源' },
  { id: 'fishbone', label: '鱼骨因果图', short: '鱼骨因果', desc: '主干水平，上下鱼刺' },
];

const MINDMAP_EDGE_OPTIONS: { id: MindMapEdgeStyle; label: string; desc: string }[] = [
  { id: 'curve', label: '贝塞尔曲线', desc: '柔和优雅的弧线连接' },
  { id: 'polyline', label: '直角折线', desc: '规整利落的工程折线' },
  { id: 'straight', label: '极简直线', desc: '直接紧凑的斜线连接' },
];

const THEMES: Record<MindMapTheme, MindMapPalette> = {
  ocean: {
    name: '清雅雾蓝',
    bg: '#f7f9fb',
    rootFill: '#5a7896',
    rootText: '#ffffff',
    branches: ['#6d8eab', '#6c9992', '#828eb5', '#b89a6a', '#b57e86', '#7b8a99'],
    nodeFill: '#ffffff',
    nodeText: '#262d36',
    nodeStroke: '#d8e0e8',
  },
  morandi: {
    name: '莫兰迪纸',
    bg: '#faf8f5',
    rootFill: '#6e7c85',
    rootText: '#ffffff',
    branches: ['#8d99ae', '#b58891', '#759987', '#c49b82', '#9587ad', '#889483'],
    nodeFill: '#ffffff',
    nodeText: '#2f323b',
    nodeStroke: '#e0dcd4',
  },
  emerald: {
    name: '松林青瓷',
    bg: '#f4f8f5',
    rootFill: '#56806c',
    rootText: '#ffffff',
    branches: ['#68947e', '#6c9c92', '#829c74', '#6d8ca3', '#b39d69', '#a67b80'],
    nodeFill: '#ffffff',
    nodeText: '#24382f',
    nodeStroke: '#d1e1d7',
  },
  amber: {
    name: '暖杏手账',
    bg: '#fbf8f2',
    rootFill: '#9c7356',
    rootText: '#ffffff',
    branches: ['#c28d6b', '#bda062', '#b07878', '#789485', '#8a82a6', '#9e856d'],
    nodeFill: '#ffffff',
    nodeText: '#3d2f26',
    nodeStroke: '#e8dfd0',
  },
  lavender: {
    name: '烟熏香芋',
    bg: '#f8f6fb',
    rootFill: '#7c6e96',
    rootText: '#ffffff',
    branches: ['#9384ad', '#7b95b0', '#b38998', '#7fa192', '#ba9d70', '#8b8ca3'],
    nodeFill: '#ffffff',
    nodeText: '#2f2a3b',
    nodeStroke: '#e2dced',
  },
  rose: {
    name: '陶土玫瑰',
    bg: '#faf6f6',
    rootFill: '#a37176',
    rootText: '#ffffff',
    branches: ['#bd888d', '#b89474', '#86998c', '#7e93ab', '#9886a8', '#a88c82'],
    nodeFill: '#ffffff',
    nodeText: '#3b292b',
    nodeStroke: '#eadcde',
  },
  oat: {
    name: '燕麦极简',
    bg: '#f7f6f2',
    rootFill: '#66635c',
    rootText: '#ffffff',
    branches: ['#8a857c', '#7c8d9c', '#7f9484', '#a89676', '#9c8287', '#898299'],
    nodeFill: '#ffffff',
    nodeText: '#2b2a27',
    nodeStroke: '#e2dfd8',
  },
  slate: {
    name: '深邃炭灰',
    bg: '#1b1e26',
    rootFill: '#3b4252',
    rootText: '#f3f4f7',
    branches: ['#7fa1c3', '#7ab09a', '#9c90bf', '#c9a975', '#c48b93', '#80a6b5'],
    nodeFill: '#262b36',
    nodeText: '#e7e9ee',
    nodeStroke: '#3c4352',
  },
};

function getNodeImages(n: OutlineNode): string[] {
  if (n.images && n.images.length > 0) return n.images.filter(Boolean);
  return n.image ? [n.image] : [];
}

function measureNodeBox(
  text: string,
  depth: number,
  baseFontSize: number,
  images: string[],
  embeds: MediaEmbed[],
  hasIcon: boolean,
  isTodo?: boolean
): { w: number; h: number; hasText: boolean } {
  const clean = text.replace(/\uFFFC/g, '').trim();
  const hasMedia = images.length > 0 || embeds.length > 0;
  const hasText = clean.length > 0 || !hasMedia;
  const display = clean || (hasMedia ? '' : '未命名节点');

  let units = 0;
  for (const ch of display) {
    units += /[\u4e00-\u9fa5\uff00-\uffff]/.test(ch) ? 1.85 : 1;
  }
  const fontSize = depth === 0 ? baseFontSize + 2 : depth === 1 ? baseFontSize : Math.max(12, baseFontSize - 1);
  const maxUnits = 30;
  const lines = hasText ? Math.max(1, Math.ceil(units / maxUnits)) : 0;
  const extraPrefixW = (hasIcon ? 20 : 0) + (isTodo ? 20 : 0);

  let w = hasText
    ? Math.min(
        330,
        Math.max(depth === 0 ? 140 : 96, Math.ceil(Math.min(units, maxUnits) * (fontSize * 0.66) + 42 + extraPrefixW))
      )
    : 188;

  let h = hasText ? Math.max(depth === 0 ? 48 : 38, lines * (fontSize + 9) + 18) : 14;

  if (images.length > 0) {
    const thumbCols = Math.min(2, images.length);
    w = Math.max(w, thumbCols === 1 ? 196 : 268);
    h += (images.length > 2 ? 128 : 112) + (hasText ? 6 : 8);
  }
  if (embeds.length > 0) {
    w = Math.max(w, 180);
    h += 24;
  }

  return { w, h, hasText };
}

function buildHorizontalTree(
  id: string,
  label: string,
  children: OutlineNode[],
  depth: number,
  branchIndex: number,
  side: 'left' | 'right',
  baseFontSize: number,
  meta?: {
    offset?: { dx: number; dy: number };
    note?: string;
    isTodo?: boolean;
    completed?: boolean;
    collapsed?: boolean;
    icon?: string;
    images?: string[];
    embeds?: MediaEmbed[];
  }
): { node: LayoutNode; subtreeHeight: number } {
  const images = meta?.images ?? [];
  const embeds = meta?.embeds ?? [];
  const { w, h, hasText } = measureNodeBox(
    label,
    depth,
    baseFontSize,
    images,
    embeds,
    Boolean(meta?.icon),
    meta?.isTodo
  );
  const gapY = 18;
  const visibleChildren = meta?.collapsed ? [] : children;

  const builtChildren = visibleChildren.map((c, idx) =>
    buildHorizontalTree(
      c.id,
      stripHtml(c.content),
      c.children,
      depth + 1,
      depth === 0 ? idx : branchIndex,
      side,
      baseFontSize,
      {
        offset: c.mindMapOffset,
        note: c.note,
        isTodo: c.isTodo,
        completed: c.completed,
        collapsed: c.collapsed,
        icon: c.icon,
        images: getNodeImages(c),
        embeds: c.embeds ?? [],
      }
    )
  );

  const childrenTotalH =
    builtChildren.length > 0
      ? builtChildren.reduce((acc, item) => acc + item.subtreeHeight, 0) + (builtChildren.length - 1) * gapY
      : 0;

  return {
    node: {
      id,
      label: label.replace(/\uFFFC/g, '').trim() || (images.length > 0 || embeds.length > 0 ? '' : '未命名节点'),
      hasText,
      icon: meta?.icon,
      note: meta?.note,
      isTodo: meta?.isTodo,
      completed: meta?.completed,
      collapsed: meta?.collapsed,
      images,
      embeds,
      hasChildren: children.length > 0,
      childCount: children.length,
      depth,
      branchIndex,
      x: 0,
      y: 0,
      w,
      h,
      side,
      offset: meta?.offset ?? { dx: 0, dy: 0 },
      children: builtChildren.map((b) => b.node),
    },
    subtreeHeight: Math.max(h, childrenTotalH),
  };
}

function assignHorizontalCoords(
  node: LayoutNode,
  x: number,
  topY: number,
  subtreeHeight: number,
  side: 'left' | 'right',
  heightMap: Map<string, number>,
  accDx = 0,
  accDy = 0
) {
  const gapX = 58;
  const gapY = 18;
  const totalDx = accDx + node.offset.dx;
  const totalDy = accDy + node.offset.dy;

  node.x = x + totalDx;
  node.y = topY + subtreeHeight / 2 - node.h / 2 + totalDy;

  if (node.children.length === 0) return;

  const totalH =
    node.children.reduce((acc, c) => acc + (heightMap.get(c.id) ?? c.h), 0) +
    (node.children.length - 1) * gapY;

  let curY = topY + (subtreeHeight - totalH) / 2;
  for (const child of node.children) {
    const ch = heightMap.get(child.id) ?? child.h;
    const baseX = side === 'right' ? x + node.w + gapX : x - gapX - child.w;
    assignHorizontalCoords(child, baseX, curY, ch, side, heightMap, totalDx, totalDy);
    curY += ch + gapY;
  }
}

function buildOrgTree(
  id: string,
  label: string,
  children: OutlineNode[],
  depth: number,
  branchIndex: number,
  baseFontSize: number,
  meta?: {
    offset?: { dx: number; dy: number };
    note?: string;
    isTodo?: boolean;
    completed?: boolean;
    collapsed?: boolean;
    icon?: string;
    images?: string[];
    embeds?: MediaEmbed[];
  }
): { node: LayoutNode; subtreeWidth: number } {
  const images = meta?.images ?? [];
  const embeds = meta?.embeds ?? [];
  const { w, h, hasText } = measureNodeBox(
    label,
    depth,
    baseFontSize,
    images,
    embeds,
    Boolean(meta?.icon),
    meta?.isTodo
  );
  const gapX = 24;
  const visibleChildren = meta?.collapsed ? [] : children;

  const built = visibleChildren.map((c, idx) =>
    buildOrgTree(c.id, stripHtml(c.content), c.children, depth + 1, depth === 0 ? idx : branchIndex, baseFontSize, {
      offset: c.mindMapOffset,
      note: c.note,
      isTodo: c.isTodo,
      completed: c.completed,
      collapsed: c.collapsed,
      icon: c.icon,
      images: getNodeImages(c),
      embeds: c.embeds ?? [],
    })
  );

  const childrenW =
    built.length > 0
      ? built.reduce((acc, b) => acc + b.subtreeWidth, 0) + (built.length - 1) * gapX
      : 0;

  return {
    node: {
      id,
      label: label.replace(/\uFFFC/g, '').trim() || (images.length > 0 || embeds.length > 0 ? '' : '未命名节点'),
      hasText,
      icon: meta?.icon,
      note: meta?.note,
      isTodo: meta?.isTodo,
      completed: meta?.completed,
      collapsed: meta?.collapsed,
      images,
      embeds,
      hasChildren: children.length > 0,
      childCount: children.length,
      depth,
      branchIndex,
      x: 0,
      y: 0,
      w,
      h,
      side: 'center',
      offset: meta?.offset ?? { dx: 0, dy: 0 },
      children: built.map((b) => b.node),
    },
    subtreeWidth: Math.max(w, childrenW),
  };
}

function assignOrgCoords(
  node: LayoutNode,
  leftX: number,
  y: number,
  subtreeWidth: number,
  widthMap: Map<string, number>,
  accDx = 0,
  accDy = 0
) {
  const gapY = 58;
  const gapX = 24;
  const totalDx = accDx + node.offset.dx;
  const totalDy = accDy + node.offset.dy;

  node.x = leftX + subtreeWidth / 2 - node.w / 2 + totalDx;
  node.y = y + totalDy;

  if (node.children.length === 0) return;

  const totalW =
    node.children.reduce((acc, c) => acc + (widthMap.get(c.id) ?? c.w), 0) +
    (node.children.length - 1) * gapX;

  let curX = leftX + (subtreeWidth - totalW) / 2;
  for (const child of node.children) {
    const cw = widthMap.get(child.id) ?? child.w;
    assignOrgCoords(child, curX, y + node.h + gapY, cw, widthMap, totalDx, totalDy);
    curX += cw + gapX;
  }
}

function assignOrgCoordsUp(
  node: LayoutNode,
  leftX: number,
  bottomY: number,
  subtreeWidth: number,
  widthMap: Map<string, number>,
  accDx = 0,
  accDy = 0
) {
  const gapY = 58;
  const gapX = 24;
  const totalDx = accDx + node.offset.dx;
  const totalDy = accDy + node.offset.dy;

  node.x = leftX + subtreeWidth / 2 - node.w / 2 + totalDx;
  node.y = bottomY - node.h + totalDy;

  if (node.children.length === 0) return;

  const totalW =
    node.children.reduce((acc, c) => acc + (widthMap.get(c.id) ?? c.w), 0) +
    (node.children.length - 1) * gapX;

  let curX = leftX + (subtreeWidth - totalW) / 2;
  for (const child of node.children) {
    const cw = widthMap.get(child.id) ?? child.w;
    assignOrgCoordsUp(child, curX, bottomY - node.h - gapY, cw, widthMap, totalDx, totalDy);
    curX += cw + gapX;
  }
}

function computeLayout(
  rootTitle: string,
  nodes: OutlineNode[],
  layout: MindMapLayout,
  baseFontSize: number,
  liveOffsets: Record<string, { dx: number; dy: number }>
): LayoutNode {
  const applyLiveOffset = (n: OutlineNode): OutlineNode => ({
    ...n,
    mindMapOffset: liveOffsets[n.id] ?? n.mindMapOffset,
    children: n.children.map(applyLiveOffset),
  });
  const effectiveNodes = nodes.map(applyLiveOffset);

  if (layout === 'org-down' || layout === 'org-up') {
    const widthMap = new Map<string, number>();
    const built = buildOrgTree('__root__', rootTitle, effectiveNodes, 0, 0, baseFontSize);
    const recordWidths = (n: LayoutNode): number => {
      const cw =
        n.children.length > 0
          ? n.children.reduce((a, c) => a + recordWidths(c), 0) + (n.children.length - 1) * 24
          : 0;
      const sw = Math.max(n.w, cw);
      widthMap.set(n.id, sw);
      return sw;
    };
    const totalW = recordWidths(built.node);
    if (layout === 'org-up') {
      assignOrgCoordsUp(built.node, -totalW / 2, 0, totalW, widthMap);
    } else {
      assignOrgCoords(built.node, -totalW / 2, 0, totalW, widthMap);
    }
    return built.node;
  }

  const heightMap = new Map<string, number>();
  const recordHeights = (n: LayoutNode): number => {
    const ch =
      n.children.length > 0
        ? n.children.reduce((a, c) => a + recordHeights(c), 0) + (n.children.length - 1) * 18
        : 0;
    const sh = Math.max(n.h, ch);
    heightMap.set(n.id, sh);
    return sh;
  };

  if (layout === 'logic-right' || layout === 'logic-left') {
    const dir = layout === 'logic-left' ? 'left' : 'right';
    const built = buildHorizontalTree('__root__', rootTitle, effectiveNodes, 0, 0, dir, baseFontSize);
    const totalH = recordHeights(built.node);
    assignHorizontalCoords(built.node, 0, -totalH / 2, totalH, dir, heightMap);
    return built.node;
  }

  if (layout === 'fishbone') {
    const { w, h } = measureNodeBox(rootTitle, 0, baseFontSize, [], [], false);
    const branches = effectiveNodes.map((c, idx) =>
      buildHorizontalTree(c.id, stripHtml(c.content), c.children, 1, idx, 'right', baseFontSize, {
        offset: c.mindMapOffset,
        note: c.note,
        isTodo: c.isTodo,
        completed: c.completed,
        collapsed: c.collapsed,
        icon: c.icon,
        images: getNodeImages(c),
        embeds: c.embeds ?? [],
      })
    );
    branches.forEach((b) => recordHeights(b.node));

    const root: LayoutNode = {
      id: '__root__',
      label: rootTitle,
      hasText: true,
      images: [],
      embeds: [],
      hasChildren: effectiveNodes.length > 0,
      childCount: effectiveNodes.length,
      depth: 0,
      branchIndex: 0,
      x: 0,
      y: -h / 2,
      w,
      h,
      side: 'right',
      offset: { dx: 0, dy: 0 },
      children: branches.map((b) => b.node),
    };

    const getSubtreeWidth = (n: LayoutNode): number => {
      if (n.children.length === 0) return n.w;
      return n.w + 58 + Math.max(...n.children.map(getSubtreeWidth));
    };

    let topX = root.x + root.w + 76;
    let botX = root.x + root.w + 136;
    const spineGap = 54;
    const colGap = 48;

    branches.forEach((item, idx) => {
      const ch = heightMap.get(item.node.id) ?? item.node.h;
      const cw = getSubtreeWidth(item.node);
      if (idx % 2 === 0) {
        // Upper rib
        assignHorizontalCoords(item.node, topX, -spineGap - ch, ch, 'right', heightMap);
        topX += cw + colGap;
      } else {
        // Lower rib
        assignHorizontalCoords(item.node, botX, spineGap, ch, 'right', heightMap);
        botX += cw + colGap;
      }
    });

    return root;
  }

  const { w, h } = measureNodeBox(rootTitle, 0, baseFontSize, [], [], false);
  const rightRaw = effectiveNodes.filter((n, i) =>
    n.mindMapSide ? n.mindMapSide === 'right' : i % 2 === 0
  );
  const leftRaw = effectiveNodes.filter((n, i) =>
    n.mindMapSide ? n.mindMapSide === 'left' : i % 2 === 1
  );

  const rightChildren = rightRaw.map((c, idx) =>
    buildHorizontalTree(c.id, stripHtml(c.content), c.children, 1, idx * 2, 'right', baseFontSize, {
      offset: c.mindMapOffset,
      note: c.note,
      isTodo: c.isTodo,
      completed: c.completed,
      collapsed: c.collapsed,
      icon: c.icon,
      images: getNodeImages(c),
      embeds: c.embeds ?? [],
    })
  );
  const leftChildren = leftRaw.map((c, idx) =>
    buildHorizontalTree(c.id, stripHtml(c.content), c.children, 1, idx * 2 + 1, 'left', baseFontSize, {
      offset: c.mindMapOffset,
      note: c.note,
      isTodo: c.isTodo,
      completed: c.completed,
      collapsed: c.collapsed,
      icon: c.icon,
      images: getNodeImages(c),
      embeds: c.embeds ?? [],
    })
  );

  rightChildren.forEach((b) => recordHeights(b.node));
  leftChildren.forEach((b) => recordHeights(b.node));

  const root: LayoutNode = {
    id: '__root__',
    label: rootTitle,
    hasText: true,
    images: [],
    embeds: [],
    hasChildren: effectiveNodes.length > 0,
    childCount: effectiveNodes.length,
    depth: 0,
    branchIndex: 0,
    x: -w / 2,
    y: -h / 2,
    w,
    h,
    side: 'center',
    offset: { dx: 0, dy: 0 },
    children: [...rightChildren.map((b) => b.node), ...leftChildren.map((b) => b.node)],
  };

  const gapY = 18;
  const gapX = 64;

  const rightTotalH =
    rightChildren.reduce((a, b) => a + (heightMap.get(b.node.id) ?? b.node.h), 0) +
    Math.max(0, rightChildren.length - 1) * gapY;
  let ry = -rightTotalH / 2;
  for (const item of rightChildren) {
    const ch = heightMap.get(item.node.id) ?? item.node.h;
    assignHorizontalCoords(item.node, root.x + root.w + gapX, ry, ch, 'right', heightMap);
    ry += ch + gapY;
  }

  const leftTotalH =
    leftChildren.reduce((a, b) => a + (heightMap.get(b.node.id) ?? b.node.h), 0) +
    Math.max(0, leftChildren.length - 1) * gapY;
  let ly = -leftTotalH / 2;
  for (const item of leftChildren) {
    const ch = heightMap.get(item.node.id) ?? item.node.h;
    assignHorizontalCoords(item.node, root.x - gapX - item.node.w, ly, ch, 'left', heightMap);
    ly += ch + gapY;
  }

  return root;
}

export const MindMapView: React.FC = () => {
  const {
    documents,
    activeDocumentId,
    zoomNodeId,
    mindMapLayout,
    mindMapTheme,
    settings,
    setMindMapLayout,
    setMindMapTheme,
    updateSettings,
    updateNodePatch,
    updateNodeContent,
    updateNodeOffset,
    resetMindMapOffsets,
    tidyActiveDocument,
    toggleCollapseAll,
    updateNodes,
    moveNodeByDrag,
    insertChildNode,
    insertSiblingAfter,
    deleteNode,
    batchDeleteNodes,
    renameDocument,
    undo,
    redo,
  } = useWorkspaceStore();

  const [aiOrganizing, setAiOrganizing] = useState(false);
  const [mindToast, setMindToast] = useState<string | null>(null);
  const flashMind = (msg: string) => {
    setMindToast(msg);
    setTimeout(() => setMindToast(null), 2400);
  };

  const doc = documents.find((d) => d.id === activeDocumentId);
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const paletteBtnRef = useRef<HTMLButtonElement>(null);
  const layoutBtnRef = useRef<HTMLButtonElement>(null);
  const edgeBtnRef = useRef<HTMLButtonElement>(null);

  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const scaleRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const svgGroupRef = useRef<SVGGElement>(null);
  scaleRef.current = scale;
  panRef.current = pan;

  const [isPanning, setIsPanning] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const isMobile = useIsMobile();
  const isTablet = useIsTablet();
  const [mobileStyleOpen, setMobileStyleOpen] = useState(false);
  const [mobileModeOpen, setMobileModeOpen] = useState(false);
  const [zoomBadge, setZoomBadge] = useState<number | null>(null);
  const zoomBadgeTimerRef = useRef<number | null>(null);
  const mindMapLocked = Boolean(settings.mobileMindMapLocked);
  const mindMapLockedRef = useRef(mindMapLocked);
  mindMapLockedRef.current = mindMapLocked;
  const lastTouchTimeRef = useRef(0);
  const lastTapRef = useRef<{ nodeId: string; time: number } | null>(null);
  const touchGestureRef = useRef<{
    mode: 'pan' | 'pinch';
    startX: number;
    startY: number;
    panX: number;
    panY: number;
    startDist: number;
    startScale: number;
    startMidX: number;
    startMidY: number;
    moved: boolean;
    tapNodeId: string | null;
    tapOnAction: boolean;
  } | null>(null);

  // Multi-selection & marquee box selection
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const primarySelectedId = selectedIds[selectedIds.length - 1] ?? null;
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  // Palette & custom color popover + custom dropdown menus
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [palettePos, setPalettePos] = useState<{ left: number; top: number }>({ left: 100, top: 80 });
  const [layoutMenuOpen, setLayoutMenuOpen] = useState(false);
  const [layoutMenuPos, setLayoutMenuPos] = useState<{ left: number; top: number }>({ left: 24, top: 64 });
  const [edgeMenuOpen, setEdgeMenuOpen] = useState(false);
  const [edgeMenuPos, setEdgeMenuPos] = useState<{ left: number; top: number }>({ left: 260, top: 64 });

  // Right-click context menu
  const [ctxMenu, setCtxMenu] = useState<{ left: number; top: number; nodeId: string | null } | null>(null);

  // Free-drag state for one or multiple selected nodes
  const [draggingNodes, setDraggingNodes] = useState<{
    leadId: string;
    items: { id: string; origDx: number; origDy: number }[];
    startClientX: number;
    startClientY: number;
    moved: boolean;
  } | null>(null);
  const [liveOffsets, setLiveOffsets] = useState<Record<string, { dx: number; dy: number }>>({});
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [dropPosition, setDropPosition] = useState<'inside' | 'before' | 'after'>('inside');
  const [wireConnect, setWireConnect] = useState<{
    sourceId: string;
    portSide?: 'left' | 'right';
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    moved: boolean;
    hoverTargetId: string | null;
  } | null>(null);
  const [wireCreateMenu, setWireCreateMenu] = useState<{
    sourceId: string;
    portSide?: 'left' | 'right';
    clientX: number;
    clientY: number;
    worldX: number;
    worldY: number;
  } | null>(null);

  const basePalette = THEMES[mindMapTheme] ?? THEMES.ocean;
  const customTheme = settings.mindMapCustomTheme;
  const palette: MindMapPalette = useMemo(() => {
    if (!customTheme?.enabled) return basePalette;
    return {
      ...basePalette,
      bg: customTheme.bg || basePalette.bg,
      rootFill: customTheme.rootFill || basePalette.rootFill,
      rootText: customTheme.rootText || basePalette.rootText,
      nodeFill: customTheme.nodeFill || basePalette.nodeFill,
      nodeText: customTheme.nodeText || basePalette.nodeText,
      nodeStroke: customTheme.nodeStroke || basePalette.nodeStroke,
      branches: customTheme.branchColor
        ? [customTheme.branchColor, ...basePalette.branches.slice(1)]
        : basePalette.branches,
    };
  }, [basePalette, customTheme]);

  const updateCustomTheme = (patch: Partial<MindMapCustomTheme>) => {
    updateSettings({
      mindMapCustomTheme: {
        ...(settings.mindMapCustomTheme ?? {}),
        enabled: true,
        ...patch,
      },
    });
  };

  const nodeRadius = settings.mindMapNodeRadius ?? 10;
  const edgeStyle: MindMapEdgeStyle = settings.mindMapEdgeStyle ?? 'curve';
  const baseFontSize = Math.min(18, Math.max(12, settings.fontSize - 1));

  const zoomedNode = doc && zoomNodeId ? findNode(doc.nodes, zoomNodeId) : null;
  const rootTitle = zoomedNode ? stripHtml(zoomedNode.content) || '未命名节点' : doc?.title || '无标题文档';
  const rootChildren = zoomedNode ? zoomedNode.children : doc?.nodes ?? [];

  const layoutRoot = useMemo(
    () => computeLayout(rootTitle, rootChildren, mindMapLayout, baseFontSize, liveOffsets),
    [rootTitle, rootChildren, mindMapLayout, baseFontSize, liveOffsets]
  );

  const { allNodes, edges, bounds } = useMemo(() => {
    const list: LayoutNode[] = [];
    const edgeList: { from: LayoutNode; to: LayoutNode; color: string }[] = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    const walk = (n: LayoutNode) => {
      list.push(n);
      minX = Math.min(minX, n.x);
      maxX = Math.max(maxX, n.x + n.w);
      minY = Math.min(minY, n.y);
      maxY = Math.max(maxY, n.y + n.h);
      for (const c of n.children) {
        const color = palette.branches[c.branchIndex % palette.branches.length];
        edgeList.push({ from: n, to: c, color });
        walk(c);
      }
    };
    walk(layoutRoot);
    return {
      allNodes: list,
      edges: edgeList,
      bounds: { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY },
    };
  }, [layoutRoot, palette]);

  const allNodesRef = useRef(allNodes);
  allNodesRef.current = allNodes;

  const showZoomBadge = (s: number) => {
    setZoomBadge(Math.round(s * 100));
    if (zoomBadgeTimerRef.current) window.clearTimeout(zoomBadgeTimerRef.current);
    zoomBadgeTimerRef.current = window.setTimeout(() => {
      setZoomBadge(null);
      zoomBadgeTimerRef.current = null;
    }, 900);
  };

  const applyTransform = (nextScale: number, nextPan: { x: number; y: number }) => {
    scaleRef.current = nextScale;
    panRef.current = nextPan;
    if (svgGroupRef.current) {
      svgGroupRef.current.setAttribute('transform', `translate(${nextPan.x}, ${nextPan.y}) scale(${nextScale})`);
    }
    setScale(nextScale);
    setPan(nextPan);
  };

  const fitView = () => {
    const el = containerRef.current;
    if (!el || !isFinite(bounds.width)) return;
    const cw = el.clientWidth;
    const ch = el.clientHeight;
    if (cw < 40 || ch < 40) return;
    const padX = cw < 640 ? 28 : 88;
    const padY = cw < 640 ? 64 : 88;
    const nextScale = Math.min(
      1.15,
      Math.max(0.15, Math.min((cw - padX) / (bounds.width || 1), (ch - padY) / (bounds.height || 1)))
    );
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cy = (bounds.minY + bounds.maxY) / 2;
    applyTransform(nextScale, { x: cw / 2 - cx * nextScale, y: ch / 2 - cy * nextScale });
  };

  useEffect(() => {
    const id = requestAnimationFrame(fitView);
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDocumentId, mindMapLayout, zoomNodeId]);

  // Native non-passive touch & pinch-zoom gesture handler (works reliably on iOS Safari, Android WebView & Capacitor)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const isControlTarget = (target: EventTarget | null) => {
      const node = target as HTMLElement | null;
      if (!node || !node.closest) return false;
      return Boolean(node.closest('[data-mindmap-control="true"]'));
    };

    const isInteractiveInput = (target: EventTarget | null) => {
      const node = target as HTMLElement | null;
      if (!node || !node.closest) return false;
      return Boolean(node.closest('input, textarea, select, [contenteditable="true"]'));
    };

    const isNodeActionTarget = (target: EventTarget | null) => {
      const node = target as HTMLElement | null;
      if (!node || !node.closest) return false;
      return Boolean(node.closest('button, [data-mindmap-action="true"]'));
    };

    const startPinch = (t1: Touch, t2: Touch) => {
      const rect = el.getBoundingClientRect();
      const dist = Math.max(10, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
      const startMidX = (t1.clientX + t2.clientX) / 2 - rect.left;
      const startMidY = (t1.clientY + t2.clientY) / 2 - rect.top;
      touchGestureRef.current = {
        mode: 'pinch',
        startX: startMidX,
        startY: startMidY,
        panX: panRef.current.x,
        panY: panRef.current.y,
        startDist: dist,
        startScale: scaleRef.current,
        startMidX,
        startMidY,
        moved: true,
        tapNodeId: null,
        tapOnAction: false,
      };
    };

    const onTouchStart = (e: TouchEvent) => {
      if (isControlTarget(e.target) || isInteractiveInput(e.target)) return;
      lastTouchTimeRef.current = Date.now();
      setCtxMenu(null);

      if (e.touches.length >= 2) {
        if (e.cancelable) e.preventDefault();
        startPinch(e.touches[0], e.touches[1]);
        return;
      }

      if (e.touches.length === 1) {
        const t = e.touches[0];
        const targetEl = e.target as HTMLElement | null;
        const nodeEl = targetEl?.closest?.<HTMLElement>('[data-mindmap-node-id]') ?? null;
        touchGestureRef.current = {
          mode: 'pan',
          startX: t.clientX,
          startY: t.clientY,
          panX: panRef.current.x,
          panY: panRef.current.y,
          startDist: 0,
          startScale: scaleRef.current,
          startMidX: 0,
          startMidY: 0,
          moved: false,
          tapNodeId: nodeEl?.dataset.mindmapNodeId ?? null,
          tapOnAction: isNodeActionTarget(e.target),
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      const g = touchGestureRef.current;
      if (!g) return;
      lastTouchTimeRef.current = Date.now();

      if (e.touches.length >= 2) {
        if (e.cancelable) e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        if (g.mode !== 'pinch') {
          startPinch(t1, t2);
          return;
        }
        const rect = el.getBoundingClientRect();
        const dist = Math.max(10, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
        const curMidX = (t1.clientX + t2.clientX) / 2 - rect.left;
        const curMidY = (t1.clientY + t2.clientY) / 2 - rect.top;
        const nextScale = Math.min(2.5, Math.max(0.15, g.startScale * (dist / g.startDist)));
        const ratio = nextScale / g.startScale;
        const nextPan = {
          x: curMidX - (g.startMidX - g.panX) * ratio,
          y: curMidY - (g.startMidY - g.panY) * ratio,
        };
        applyTransform(nextScale, nextPan);
        showZoomBadge(nextScale);
        return;
      }

      if (e.touches.length === 1 && g.mode === 'pan') {
        const t = e.touches[0];
        const dx = t.clientX - g.startX;
        const dy = t.clientY - g.startY;
        if (!g.moved && Math.hypot(dx, dy) < 5) return;
        g.moved = true;
        if (e.cancelable) e.preventDefault();
        applyTransform(scaleRef.current, {
          x: g.panX + dx,
          y: g.panY + dy,
        });
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      const g = touchGestureRef.current;
      lastTouchTimeRef.current = Date.now();

      // Seamless multi-finger downgrade: 3->2 keeps pinching, 2->1 seamlessly switches to single-finger pan!
      if (e.touches.length >= 2) {
        startPinch(e.touches[0], e.touches[1]);
        return;
      }
      if (e.touches.length === 1) {
        const t = e.touches[0];
        touchGestureRef.current = {
          mode: 'pan',
          startX: t.clientX,
          startY: t.clientY,
          panX: panRef.current.x,
          panY: panRef.current.y,
          startDist: 0,
          startScale: scaleRef.current,
          startMidX: 0,
          startMidY: 0,
          moved: true,
          tapNodeId: null,
          tapOnAction: false,
        };
        return;
      }

      // All fingers lifted: handle clean tap (select / double-tap edit) when not dragged
      if (g && g.mode === 'pan' && !g.moved && !g.tapOnAction) {
        if (!mindMapLockedRef.current) {
          if (g.tapNodeId) {
            const tappedId = g.tapNodeId;
            setSelectedIds([tappedId]);
            const now = Date.now();
            if (lastTapRef.current && lastTapRef.current.nodeId === tappedId && now - lastTapRef.current.time < 340) {
              lastTapRef.current = null;
              const found = allNodesRef.current.find((n) => n.id === tappedId);
              if (found) {
                setEditingId(tappedId);
                setEditingText(found.label);
              }
            } else {
              lastTapRef.current = { nodeId: tappedId, time: now };
            }
          } else {
            lastTapRef.current = null;
            setSelectedIds([]);
          }
        }
      }
      touchGestureRef.current = null;
    };

    const onGesture = (e: Event) => {
      if (e.cancelable) e.preventDefault();
    };

    const onWheelNative = (e: WheelEvent) => {
      if (e.cancelable) e.preventDefault();
      const rect = el.getBoundingClientRect();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const curScale = scaleRef.current;
      const curPan = panRef.current;
      const nextScale = Math.min(2.5, Math.max(0.15, curScale * factor));
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      applyTransform(nextScale, {
        x: mx - (mx - curPan.x) * (nextScale / curScale),
        y: my - (my - curPan.y) * (nextScale / curScale),
      });
    };

    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: false });
    el.addEventListener('touchcancel', onTouchEnd, { passive: false });
    el.addEventListener('gesturestart', onGesture, { passive: false });
    el.addEventListener('gesturechange', onGesture, { passive: false });
    el.addEventListener('wheel', onWheelNative, { passive: false });
    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('gesturestart', onGesture);
      el.removeEventListener('gesturechange', onGesture);
      el.removeEventListener('wheel', onWheelNative);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDocumentId, Boolean(doc)]);

  // Keep SVG centered cleanly on window or split-pane resize (prevents black edge/clipping!)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let prevW = el.clientWidth;
    let prevH = el.clientHeight;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 20 || rect.height < 20) return;
      const dw = rect.width - prevW;
      const dh = rect.height - prevH;
      prevW = rect.width;
      prevH = rect.height;
      if (Math.abs(dw) > 1 || Math.abs(dh) > 1) {
        setPan((p) => ({ x: p.x + dw / 2, y: p.y + dh / 2 }));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Track Spacebar for Space+Drag panning
  useEffect(() => {
    const isTypingTarget = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
    };
    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !editingId && !isTypingTarget(e.target)) {
        e.preventDefault();
        setSpaceHeld(true);
      }
      if (e.key === 'Escape') {
        setCtxMenu(null);
        setPaletteOpen(false);
        setLayoutMenuOpen(false);
        setEdgeMenuOpen(false);
        setSelectedIds([]);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceHeld(false);
    };
    const onBlur = () => setSpaceHeld(false);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [editingId]);

  // Node keyboard shortcuts (Tab / Enter / Delete / Ctrl+C)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (selectedIds.length === 0 || editingId) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        const idSet = new Set(selectedIds);
        const texts = allNodes.filter((n) => idSet.has(n.id)).map((n) => n.label).filter(Boolean);
        if (texts.length > 0) {
          navigator.clipboard.writeText(texts.join('\n'));
          flashMind(`已复制 ${texts.length} 个节点`);
        }
        return;
      }

      if (primarySelectedId === '__root__') {
        if (e.key === 'Tab' && doc && doc.nodes[0]) {
          e.preventDefault();
          const newId = insertChildNode(zoomNodeId ?? doc.nodes[0].id, '新分支');
          if (newId) setSelectedIds([newId]);
        }
        return;
      }
      if (e.key === 'Tab' && primarySelectedId) {
        e.preventDefault();
        const id = insertChildNode(primarySelectedId, '子主题');
        if (id) setSelectedIds([id]);
      } else if (e.key === 'Enter' && primarySelectedId) {
        e.preventDefault();
        const id = insertSiblingAfter(primarySelectedId, '同级主题');
        if (id) setSelectedIds([id]);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        const deletable = selectedIds.filter((id) => id !== '__root__');
        if (deletable.length === 1) {
          deleteNode(deletable[0]);
        } else if (deletable.length > 1) {
          batchDeleteNodes(deletable);
        }
        setSelectedIds([]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedIds, primarySelectedId, editingId, doc, zoomNodeId, allNodes, insertChildNode, insertSiblingAfter, deleteNode, batchDeleteNodes]);

  if (!doc) return null;

  const handleMindMapAIOrganize = async () => {
    const { aiConfig } = settings;
    if (!aiConfig.apiKey.trim()) {
      tidyActiveDocument();
      setLiveOffsets({});
      setTimeout(fitView, 60);
      flashMind('已执行一键规整并重新排版（设置中填入 API Key 可用 AI 深度重构）');
      return;
    }
    setAiOrganizing(true);
    try {
      const lines = flattenVisibleNodes(doc.nodes, null)
        .map((n) => `- ${stripHtml(n.content).trim()}`)
        .filter((s) => s.length > 2)
        .join('\n');
      const md = await callAIChat(
        { baseUrl: aiConfig.baseUrl, apiKey: aiConfig.apiKey, activeModel: aiConfig.model },
        [
          {
            role: 'system',
            content:
              '你是思维导图结构优化专家。请将用户的笔记提炼成适合思维导图展示的精炼树形 Markdown 列表（3-6个一级核心分支，每个分支2-4个简短要点，去掉废话与重复），仅输出 Markdown 列表。',
          },
          { role: 'user', content: `主题：${doc.title}\n\n原始内容：\n${lines}` },
        ],
        { temperature: 0.4 }
      );
      if (md.trim()) {
        const parsed = parseMarkdown(md, doc.title);
        updateNodes(parsed.nodes, true);
        setLiveOffsets({});
        setTimeout(fitView, 80);
        flashMind('AI 已为您重新规整思维导图结构（Ctrl+Z 可撤销）');
      }
    } catch {
      tidyActiveDocument();
      setLiveOffsets({});
      setTimeout(fitView, 60);
      flashMind('API 暂不可用，已自动执行一键规整');
    } finally {
      setAiOrganizing(false);
    }
  };

  const commitEdit = () => {
    if (!editingId) return;
    const trimmed = editingText.trim();
    if (editingId === '__root__') {
      if (!zoomNodeId && trimmed) renameDocument(doc.id, trimmed);
      else if (zoomNodeId && trimmed) updateNodeContent(zoomNodeId, trimmed);
    } else {
      updateNodeContent(editingId, trimmed);
    }
    setEditingId(null);
  };

  const handleInsertImageToNode = async (nodeId: string) => {
    setCtxMenu(null);
    if (nodeId === '__root__') return;
    const target = findNode(doc.nodes, nodeId);
    if (!target) return;
    const addImg = (url: string) => {
      const existing = getNodeImages(target);
      const next = [...existing, url];
      updateNodePatch(nodeId, { image: next[0], images: next.length > 1 ? next : undefined });
    };
    if (window.electronAPI?.pickImage) {
      const res = await window.electronAPI.pickImage();
      if (res.ok && res.dataUrl) addImg(res.dataUrl);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') addImg(reader.result);
      };
      reader.readAsDataURL(f);
    };
    input.click();
  };

  const renderEdgePath = (from: LayoutNode, to: LayoutNode): string => {
    const fromCx = from.x + from.w / 2;
    const toCx = to.x + to.w / 2;
    const fromCy = from.y + from.h / 2;
    const toCy = to.y + to.h / 2;

    if (mindMapLayout === 'org-down' || mindMapLayout === 'org-up') {
      const x1 = fromCx;
      const y1 = toCy >= fromCy ? from.y + from.h : from.y;
      const x2 = toCx;
      const y2 = toCy >= fromCy ? to.y : to.y + to.h;
      const my = (y1 + y2) / 2;
      if (edgeStyle === 'straight') return `M ${x1} ${y1} L ${x2} ${y2}`;
      if (edgeStyle === 'polyline') return `M ${x1} ${y1} L ${x1} ${my} L ${x2} ${my} L ${x2} ${y2}`;
      return `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
    }

    if (mindMapLayout === 'fishbone' && from.depth === 0) {
      const spineY = fromCy;
      const xStart = from.x + from.w;
      const ribAttachX = Math.max(xStart + 18, to.x - 36);
      const x2 = to.x;
      const y2 = toCy;
      if (edgeStyle === 'curve') {
        return `M ${xStart} ${spineY} L ${ribAttachX} ${spineY} Q ${ribAttachX + 12} ${y2}, ${x2} ${y2}`;
      }
      return `M ${xStart} ${spineY} L ${ribAttachX} ${spineY} L ${x2} ${y2}`;
    }

    const isLeft = toCx < fromCx;
    const x1 = isLeft ? from.x : from.x + from.w;
    const y1 = fromCy;
    const x2 = isLeft ? to.x + to.w : to.x;
    const y2 = toCy;
    const mx = (x1 + x2) / 2;

    if (edgeStyle === 'straight') return `M ${x1} ${y1} L ${x2} ${y2}`;
    if (edgeStyle === 'polyline') return `M ${x1} ${y1} L ${mx} ${y1} L ${mx} ${y2} L ${x2} ${y2}`;
    return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
  };

  const buildStandaloneSvg = (): string => {
    const pad = 48;
    const vx = bounds.minX - pad;
    const vy = bounds.minY - pad;
    const vw = bounds.width + pad * 2;
    const vh = bounds.height + pad * 2;

    const edgeMarkup = edges
      .map(
        (e) =>
          `<path d="${renderEdgePath(e.from, e.to)}" fill="none" stroke="${e.color}" stroke-width="${
            e.from.depth === 0 ? 2.5 : 1.8
          }" stroke-linecap="round" />`
      )
      .join('');

    const esc = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const nodeMarkup = allNodes
      .map((n) => {
        const branchColor = palette.branches[n.branchIndex % palette.branches.length];
        const fill = n.depth === 0 ? palette.rootFill : palette.nodeFill;
        const stroke = n.depth === 0 ? palette.rootFill : n.depth === 1 ? branchColor : palette.nodeStroke;
        const textFill = n.depth === 0 ? palette.rootText : palette.nodeText;
        const imgMarkup =
          n.images.length > 0
            ? `<image href="${esc(n.images[0])}" x="${n.x + 10}" y="${n.y + (n.hasText ? 34 : 8)}" width="${n.w - 20}" height="${Math.min(100, n.h - (n.hasText ? 42 : 16))}" preserveAspectRatio="xMidYMid meet" />`
            : '';
        const textY = n.images.length > 0 ? n.y + 22 : n.y + n.h / 2 + 5;
        return `<g>
          <rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${nodeRadius}" fill="${fill}" stroke="${stroke}" stroke-width="${n.depth <= 1 ? 2 : 1.2}" />
          ${
            n.hasText
              ? `<text x="${n.x + n.w / 2}" y="${textY}" text-anchor="middle" fill="${textFill}" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="${
                  n.depth === 0 ? baseFontSize + 1 : baseFontSize - 1
                }" font-weight="${n.depth === 0 ? 700 : n.depth === 1 ? 600 : 400}">${esc(n.label)}</text>`
              : ''
          }
          ${imgMarkup}
        </g>`;
      })
      .join('');

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(vw)}" height="${Math.ceil(
      vh
    )}" viewBox="${vx} ${vy} ${vw} ${vh}">
      <rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${palette.bg}" />
      ${edgeMarkup}
      ${nodeMarkup}
    </svg>`;
  };

  const handleExportSvg = async () => {
    const svg = buildStandaloneSvg();
    if (window.electronAPI) {
      await window.electronAPI.exportFile({
        defaultName: `${doc.title || 'mindmap'}.svg`,
        filters: [{ name: 'SVG 矢量图', extensions: ['svg'] }],
        content: svg,
      });
    }
  };

  const handleExportPng = async () => {
    const svg = buildStandaloneSvg();
    const pad = 48;
    const vw = Math.ceil(bounds.width + pad * 2);
    const vh = Math.ceil(bounds.height + pad * 2);
    const img = new Image();
    const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    img.onload = async () => {
      const ratio = 2;
      const canvas = document.createElement('canvas');
      canvas.width = vw * ratio;
      canvas.height = vh * ratio;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(ratio, ratio);
        ctx.drawImage(img, 0, 0, vw, vh);
        const dataUrl = canvas.toDataURL('image/png');
        if (window.electronAPI) {
          await window.electronAPI.exportFile({
            defaultName: `${doc.title || 'mindmap'}.png`,
            filters: [{ name: 'PNG 高清图片', extensions: ['png'] }],
            content: dataUrl,
            isBase64: true,
          });
        }
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (wireConnect && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const worldX = (e.clientX - rect.left - pan.x) / scale;
      const worldY = (e.clientY - rect.top - pan.y) / scale;
      const dist = Math.hypot(worldX - wireConnect.startX, worldY - wireConnect.startY);
      const moved = wireConnect.moved || dist > 8;
      const hit = moved
        ? allNodes.find(
            (n) =>
              n.id !== wireConnect.sourceId &&
              n.id !== '__root__' &&
              worldX >= n.x - 6 &&
              worldX <= n.x + n.w + 6 &&
              worldY >= n.y - 6 &&
              worldY <= n.y + n.h + 6
          )
        : undefined;
      setWireConnect((prev) =>
        prev
          ? {
              ...prev,
              curX: worldX,
              curY: worldY,
              moved,
              hoverTargetId: hit?.id ?? null,
            }
          : null
      );
      setDropTargetId(hit?.id ?? null);
      return;
    }

    if (draggingNodes) {
      const deltaX = (e.clientX - draggingNodes.startClientX) / scale;
      const deltaY = (e.clientY - draggingNodes.startClientY) / scale;
      if (!draggingNodes.moved && Math.hypot(deltaX, deltaY) < 4) return;

      setDraggingNodes((prev) => (prev ? { ...prev, moved: true } : null));
      const nextLive: Record<string, { dx: number; dy: number }> = {};
      draggingNodes.items.forEach((it) => {
        nextLive[it.id] = { dx: it.origDx + deltaX, dy: it.origDy + deltaY };
      });
      setLiveOffsets(nextLive);

      // Direct drag-and-drop hierarchy reparenting & sibling reordering (no Shift needed!):
      // Drag onto target center -> become child ('inside'); top/bottom edge -> reorder as sibling ('before'/'after').
      if (
        draggingNodes.items.length === 1 &&
        draggingNodes.leadId !== '__root__' &&
        containerRef.current
      ) {
        const rect = containerRef.current.getBoundingClientRect();
        const worldX = (e.clientX - rect.left - pan.x) / scale;
        const worldY = (e.clientY - rect.top - pan.y) / scale;
        const hitPadY = 8;
        const hit = allNodes.find(
          (n) =>
            n.id !== draggingNodes.leadId &&
            n.id !== '__root__' &&
            worldX >= n.x - 6 &&
            worldX <= n.x + n.w + 6 &&
            worldY >= n.y - hitPadY &&
            worldY <= n.y + n.h + hitPadY
        );
        if (hit) {
          const relY = (worldY - hit.y) / Math.max(1, hit.h);
          const pos: 'inside' | 'before' | 'after' =
            hit.depth === 0
              ? 'inside'
              : relY < 0.24
              ? 'before'
              : relY > 0.76
              ? 'after'
              : 'inside';
          setDropTargetId(hit.id);
          setDropPosition(pos);
        } else {
          setDropTargetId(null);
        }
      } else {
        setDropTargetId(null);
      }
      return;
    }

    if (isPanning) {
      setPan({
        x: panStartRef.current.panX + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.panY + (e.clientY - panStartRef.current.y),
      });
      return;
    }

    if (marquee && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const x2 = e.clientX - rect.left;
      const y2 = e.clientY - rect.top;
      setMarquee((prev) => (prev ? { ...prev, x2, y2 } : null));

      const minSx = Math.min(marquee.x1, x2);
      const maxSx = Math.max(marquee.x1, x2);
      const minSy = Math.min(marquee.y1, y2);
      const maxSy = Math.max(marquee.y1, y2);
      if (maxSx - minSx > 4 || maxSy - minSy > 4) {
        const wx1 = (minSx - pan.x) / scale;
        const wx2 = (maxSx - pan.x) / scale;
        const wy1 = (minSy - pan.y) / scale;
        const wy2 = (maxSy - pan.y) / scale;
        const hits = allNodes
          .filter((n) => n.x + n.w >= wx1 && n.x <= wx2 && n.y + n.h >= wy1 && n.y <= wy2)
          .map((n) => n.id);
        setSelectedIds(hits);
      }
    }
  };

  const handleCanvasMouseUp = (e?: React.MouseEvent) => {
    if (wireConnect) {
      const { sourceId, portSide, moved, hoverTargetId, curX, curY } = wireConnect;
      setWireConnect(null);
      setDropTargetId(null);
      if (moved && hoverTargetId && sourceId !== '__root__') {
        // Node-based wire connect: attach target node as child of source node
        moveNodeByDrag(hoverTargetId, sourceId, 'inside');
        updateNodeOffset(hoverTargetId, 0, 0);
        setSelectedIds([hoverTargetId]);
      } else if (moved) {
        // Dragged wire to empty space: pop up level & type picker right at the drop point!
        const cx = e?.clientX ?? window.innerWidth / 2;
        const cy = e?.clientY ?? window.innerHeight / 2;
        setWireCreateMenu({
          sourceId,
          portSide,
          clientX: Math.max(12, Math.min(window.innerWidth - 200, cx + 6)),
          clientY: Math.max(12, Math.min(window.innerHeight - 190, cy + 6)),
          worldX: curX,
          worldY: curY,
        });
      } else if (sourceId === '__root__' && !zoomNodeId && doc && doc.nodes.length > 0) {
        // Clicking or dragging + from the center root creates a brand-new TOP-LEVEL branch on the chosen side!
        const lastTop = doc.nodes[doc.nodes.length - 1];
        const created = insertSiblingAfter(lastTop.id, '新节点');
        if (created) {
          const chosenSide: 'left' | 'right' =
            portSide ?? (mindMapLayout === 'logic-left' ? 'left' : 'right');
          if (mindMapLayout === 'mindmap-both') {
            updateNodePatch(created, { mindMapSide: chosenSide });
          }
          if (moved) {
            const rootN = allNodes.find((n) => n.id === '__root__');
            if (rootN) {
              const approxNewW = 92;
              const approxNewH = 38;
              const defaultX =
                chosenSide === 'left' ? rootN.x - 64 - approxNewW : rootN.x + rootN.w + 64;
              const defaultY = rootN.y + rootN.h / 2 - approxNewH / 2;
              const desiredX = chosenSide === 'left' ? curX - approxNewW : curX;
              const desiredY = curY - approxNewH / 2;
              updateNodeOffset(created, Math.round(desiredX - defaultX), Math.round(desiredY - defaultY));
            }
          }
          setSelectedIds([created]);
          setEditingId(created);
          setEditingText('新节点');
        }
      } else {
        const targetParentId = sourceId === '__root__' ? zoomNodeId ?? doc?.nodes[0]?.id : sourceId;
        if (targetParentId) {
          const created = insertChildNode(targetParentId, '新节点');
          if (created) {
            if (moved) {
              const srcNode = allNodes.find((n) => n.id === sourceId);
              if (srcNode) {
                const isDown = mindMapLayout === 'org-down';
                const isUp = mindMapLayout === 'org-up';
                const isLeft = !isDown && !isUp && srcNode.side === 'left';
                const approxNewW = 92;
                const approxNewH = 38;
                const defaultX = isDown || isUp
                  ? srcNode.x + srcNode.w / 2 - approxNewW / 2
                  : isLeft
                  ? srcNode.x - 68 - approxNewW
                  : srcNode.x + srcNode.w + 68;
                const defaultY = isDown
                  ? srcNode.y + srcNode.h + 56
                  : isUp
                  ? srcNode.y - 56 - approxNewH
                  : srcNode.y + srcNode.h / 2 - approxNewH / 2;
                const desiredX = isLeft ? curX - approxNewW : curX;
                const desiredY = curY - approxNewH / 2;
                updateNodeOffset(
                  created,
                  Math.round(desiredX - defaultX),
                  Math.round(desiredY - defaultY)
                );
              }
            }
            setSelectedIds([created]);
            setEditingId(created);
            setEditingText('新节点');
          }
        }
      }
      return;
    }

    if (draggingNodes) {
      if (draggingNodes.moved) {
        if (dropTargetId && draggingNodes.items.length === 1) {
          moveNodeByDrag(draggingNodes.leadId, dropTargetId, dropPosition);
          updateNodeOffset(draggingNodes.leadId, 0, 0);
        } else {
          const rootNode = allNodes.find((n) => n.id === '__root__');
          draggingNodes.items.forEach((it) => {
            const offset = liveOffsets[it.id];
            if (offset) {
              // In bidirectional mode, dragging a depth-1 branch across the center flips its side cleanly!
              const nodeMeta = allNodes.find((n) => n.id === it.id);
              if (
                mindMapLayout === 'mindmap-both' &&
                nodeMeta &&
                nodeMeta.depth === 1 &&
                rootNode
              ) {
                const centerRootX = rootNode.x + rootNode.w / 2;
                const draggedCenterX = nodeMeta.x + nodeMeta.w / 2 + (offset.dx - it.origDx);
                if (nodeMeta.side === 'right' && draggedCenterX < centerRootX - 20) {
                  updateNodePatch(it.id, { mindMapSide: 'left' });
                  updateNodeOffset(it.id, 0, Math.round(offset.dy));
                  return;
                }
                if (nodeMeta.side === 'left' && draggedCenterX > centerRootX + 20) {
                  updateNodePatch(it.id, { mindMapSide: 'right' });
                  updateNodeOffset(it.id, 0, Math.round(offset.dy));
                  return;
                }
              }
              updateNodeOffset(it.id, Math.round(offset.dx), Math.round(offset.dy));
            }
          });
        }
      }
      setDraggingNodes(null);
      setDropTargetId(null);
      setLiveOffsets({});
    }
    setIsPanning(false);
    setMarquee(null);
  };

  const ctxNode = ctxMenu?.nodeId ? allNodes.find((n) => n.id === ctxMenu.nodeId) ?? null : null;

  return (
    <div
      ref={containerRef}
      style={{ backgroundColor: palette.bg, touchAction: 'none' }}
      className="relative flex-1 h-full overflow-hidden select-none touch-none"
      onContextMenu={(e) => {
        e.preventDefault();
        const nodeEl = (e.target as HTMLElement).closest<HTMLElement>('[data-mindmap-node-id]');
        const nid = nodeEl?.dataset.mindmapNodeId ?? null;
        if (nid && !selectedIds.includes(nid)) {
          setSelectedIds([nid]);
        }
        const pos = computePopupPosition(e.clientX, e.clientY, 212, nid ? 330 : 210);
        setCtxMenu({ left: pos.left, top: pos.top, nodeId: nid });
      }}
      onMouseDown={(e) => {
        // Ignore synthetic mouse events fired right after touch gestures on mobile/tablet
        if (Date.now() - lastTouchTimeRef.current < 650) return;
        setCtxMenu(null);
        // Middle mouse button OR Space+Left drag => pan canvas immediately!
        if (e.button === 1 || (e.button === 0 && spaceHeld)) {
          e.preventDefault();
          setIsPanning(true);
          panStartRef.current = { x: e.clientX, y: e.clientY, panX: panRef.current.x, panY: panRef.current.y };
          return;
        }
        if (e.button !== 0) return;
        if ((e.target as HTMLElement).closest('[data-mindmap-node="true"]')) return;
        // Normal Left drag on empty canvas => marquee box selection!
        setSelectedIds([]);
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          setMarquee({ x1: x, y1: y, x2: x, y2: y });
        }
      }}
      onMouseMove={handleCanvasMouseMove}
      onMouseUp={handleCanvasMouseUp}
      onMouseLeave={handleCanvasMouseUp}
    >
      {/* Top Floating Mind Map Control Panel (Desktop & Tablet) */}
      <div
        data-mindmap-control="true"
        className="hidden md:flex absolute top-3.5 left-4 right-4 z-20 flex-wrap items-center justify-between gap-2 pointer-events-none"
      >
        {/* Left: Layout & Visual Style Capsule */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="pointer-events-auto flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 px-2 py-1 shadow-sm text-xs"
        >
          <div className="flex items-center pr-1.5 border-r border-slate-200 dark:border-slate-700">
            <button
              ref={layoutBtnRef}
              type="button"
              aria-label="思维导图布局"
              onClick={() => {
                setPaletteOpen(false);
                setEdgeMenuOpen(false);
                if (!layoutMenuOpen && layoutBtnRef.current) {
                  const r = layoutBtnRef.current.getBoundingClientRect();
                  setLayoutMenuPos({
                    left: Math.max(12, Math.min(window.innerWidth - 236, r.left)),
                    top: r.bottom + 8,
                  });
                }
                setLayoutMenuOpen((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-medium transition ${
                layoutMenuOpen
                  ? 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70'
              }`}
            >
              <GitBranch className="size-3.5 text-[var(--ui-accent)]" />
              <span>{MINDMAP_LAYOUT_OPTIONS.find((o) => o.id === mindMapLayout)?.label ?? '向右逻辑图'}</span>
              <ChevronDown
                className={`size-3 text-slate-400 transition-transform ${layoutMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          <div className="flex items-center gap-1 pr-2 border-r border-slate-200 dark:border-slate-700">
            <button
              ref={paletteBtnRef}
              type="button"
              onClick={() => {
                setLayoutMenuOpen(false);
                setEdgeMenuOpen(false);
                if (!paletteOpen && paletteBtnRef.current) {
                  const r = paletteBtnRef.current.getBoundingClientRect();
                  setPalettePos({
                    left: Math.max(12, Math.min(window.innerWidth - 310, r.left)),
                    top: r.bottom + 8,
                  });
                }
                setPaletteOpen((v) => !v);
              }}
              title="配色方案与自定义调色"
              className={`inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 transition ${
                paletteOpen || customTheme?.enabled
                  ? 'bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-white'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Palette className="size-3.5" />
              <span className="text-[11px]">调色</span>
            </button>
            {(Object.keys(THEMES) as MindMapTheme[]).slice(0, 6).map((k) => (
              <button
                key={k}
                type="button"
                title={THEMES[k].name}
                aria-label={`导图主题：${THEMES[k].name}`}
                onClick={() => {
                  setMindMapTheme(k);
                  updateSettings({ mindMapCustomTheme: { ...(settings.mindMapCustomTheme ?? {}), enabled: false } });
                }}
                style={{ backgroundColor: THEMES[k].rootFill }}
                className={`size-4 rounded-full transition ${
                  !customTheme?.enabled && mindMapTheme === k
                    ? 'ring-2 ring-slate-700 dark:ring-slate-200 ring-offset-1 dark:ring-offset-slate-800 scale-110'
                    : 'opacity-75 hover:opacity-100'
                }`}
              />
            ))}
          </div>

          <button
            ref={edgeBtnRef}
            type="button"
            aria-label="连线风格"
            onClick={() => {
              setLayoutMenuOpen(false);
              setPaletteOpen(false);
              if (!edgeMenuOpen && edgeBtnRef.current) {
                const r = edgeBtnRef.current.getBoundingClientRect();
                setEdgeMenuPos({
                  left: Math.max(12, Math.min(window.innerWidth - 208, r.left)),
                  top: r.bottom + 8,
                });
              }
              setEdgeMenuOpen((v) => !v);
            }}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 transition ${
              edgeMenuOpen
                ? 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/70'
            }`}
          >
            <span>
              {MINDMAP_EDGE_OPTIONS.find((o) => o.id === (settings.mindMapEdgeStyle ?? 'curve'))?.label ?? '贝塞尔曲线'}
            </span>
            <ChevronDown
              className={`size-3 text-slate-400 transition-transform ${edgeMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {/* Right: Actions & Export Capsule */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="pointer-events-auto flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 px-2 py-1 shadow-sm text-xs"
        >
          {selectedIds.length > 1 && (
            <span className="px-2 py-0.5 rounded-md bg-[#eef3f8] dark:bg-slate-700 text-[#4c6b8a] dark:text-slate-200 text-[11px] font-medium">
              已选 {selectedIds.length} 项
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              tidyActiveDocument();
              setLiveOffsets({});
              setTimeout(fitView, 60);
              flashMind('已清理空节点、拆分长段并一键规整排版');
            }}
            title="清理空节点、优化层级并一键规整导图"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 bg-[#eef3f0] dark:bg-[#222d27] text-[#4c6b5a] dark:text-[#a6c4b3] hover:bg-[#e3ece7] font-medium"
          >
            <Wand2 className="size-3.5" /> 一键规整
          </button>

          <button
            type="button"
            disabled={aiOrganizing}
            onClick={handleMindMapAIOrganize}
            title="用 AI 智能归纳与优化导图层级"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 bg-[#f1eef6] dark:bg-[#272434] text-[#63567a] dark:text-[#bfb5d4] hover:bg-[#e7e2f0] font-medium disabled:opacity-50"
          >
            {aiOrganizing ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
            AI 整理
          </button>

          <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5" />
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-700 dark:bg-slate-200 hover:bg-slate-600 dark:hover:bg-slate-100 text-white dark:text-slate-900 px-2.5 py-1 font-medium transition"
          >
            <Download className="size-3" /> PNG
          </button>
          <button
            type="button"
            onClick={handleExportSvg}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-200 px-2 py-1 font-medium transition"
          >
            SVG
          </button>
        </div>
      </div>

      {/* MindMap Layout Mode Dropdown Popover (Portal) */}
      {layoutMenuOpen &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[990]" onClick={() => setLayoutMenuOpen(false)} />
            <div
              data-floating-panel="true"
              style={{ left: layoutMenuPos.left, top: layoutMenuPos.top }}
              onMouseDown={(e) => e.stopPropagation()}
              className="fixed z-[1000] w-56 rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 backdrop-blur-md p-1.5 shadow-2xl text-xs space-y-0.5 animate-pop select-none"
            >
              <div className="px-2.5 py-1 text-[10px] font-semibold text-slate-400">选择导图结构模式</div>
              {MINDMAP_LAYOUT_OPTIONS.map((opt) => {
                const active = mindMapLayout === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setMindMapLayout(opt.id);
                      setLayoutMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                      active
                        ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs leading-tight">{opt.label}</div>
                      <div className="text-[10px] text-slate-400 dark:text-slate-400 mt-0.5 font-normal">
                        {opt.desc}
                      </div>
                    </div>
                    {active && <Check className="size-3.5 shrink-0 text-[var(--ui-accent)]" />}
                  </button>
                );
              })}
            </div>
          </>,
          document.body
        )}

      {/* Edge Style Dropdown Popover (Portal) */}
      {edgeMenuOpen &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[990]" onClick={() => setEdgeMenuOpen(false)} />
            <div
              data-floating-panel="true"
              style={{ left: edgeMenuPos.left, top: edgeMenuPos.top }}
              onMouseDown={(e) => e.stopPropagation()}
              className="fixed z-[1000] w-48 rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 backdrop-blur-md p-1.5 shadow-2xl text-xs space-y-0.5 animate-pop select-none"
            >
              <div className="px-2.5 py-1 text-[10px] font-semibold text-slate-400">连线风格</div>
              {MINDMAP_EDGE_OPTIONS.map((opt) => {
                const active = (settings.mindMapEdgeStyle ?? 'curve') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      updateSettings({ mindMapEdgeStyle: opt.id });
                      setEdgeMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                      active
                        ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs leading-tight">{opt.label}</div>
                      <div className="text-[10px] text-slate-400 dark:text-slate-400 mt-0.5 font-normal">
                        {opt.desc}
                      </div>
                    </div>
                    {active && <Check className="size-3.5 shrink-0 text-[var(--ui-accent)]" />}
                  </button>
                );
              })}
            </div>
          </>,
          document.body
        )}

      {/* Palette & Custom Color Picker Popover (Portal) */}
      {paletteOpen &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[990]" onClick={() => setPaletteOpen(false)} />
            <div
              style={{ left: palettePos.left, top: palettePos.top }}
              onMouseDown={(e) => e.stopPropagation()}
              className="fixed z-[1000] w-72 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-2xl text-xs space-y-3.5 animate-pop"
            >
              <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-100">
                <span>导图配色方案与自定义调色</span>
                <button type="button" onClick={() => setPaletteOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="size-3.5" />
                </button>
              </div>

              <div>
                <div className="text-[10px] font-semibold text-slate-400 mb-1.5">低饱和高明度预设</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(THEMES) as MindMapTheme[]).map((k) => {
                    const t = THEMES[k];
                    const active = !customTheme?.enabled && mindMapTheme === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          setMindMapTheme(k);
                          updateSettings({ mindMapCustomTheme: { ...(settings.mindMapCustomTheme ?? {}), enabled: false } });
                        }}
                        className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition ${
                          active
                            ? 'border-slate-700 dark:border-slate-200 bg-slate-100 dark:bg-slate-700 font-medium'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50'
                        }`}
                      >
                        <span className="flex items-center -space-x-1 shrink-0">
                          <span className="size-3.5 rounded-full border border-white" style={{ backgroundColor: t.rootFill }} />
                          <span className="size-3.5 rounded-full border border-white" style={{ backgroundColor: t.branches[0] }} />
                          <span className="size-3.5 rounded-full border border-slate-200" style={{ backgroundColor: t.bg }} />
                        </span>
                        <span className="truncate text-[11px] text-slate-700 dark:text-slate-200">{t.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-slate-400">自定义调色</span>
                  {customTheme?.enabled && (
                    <button
                      type="button"
                      onClick={() => updateSettings({ mindMapCustomTheme: undefined })}
                      className="text-[10px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      恢复预设
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'bg', label: '画布背景', val: palette.bg },
                      { key: 'rootFill', label: '中心主题', val: palette.rootFill },
                      { key: 'nodeFill', label: '节点底色', val: palette.nodeFill },
                      { key: 'branchColor', label: '连线主色', val: palette.branches[0] },
                      { key: 'nodeText', label: '节点文字', val: palette.nodeText },
                      { key: 'nodeStroke', label: '节点边框', val: palette.nodeStroke },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50"
                    >
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">{item.label}</span>
                      <input
                        type="color"
                        value={item.val}
                        onChange={(e) => updateCustomTheme({ [item.key]: e.target.value })}
                        className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </>,
          document.body
        )}

      {/* Right-Click Context Menu (Portal) */}
      {ctxMenu &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[990]"
              onClick={() => setCtxMenu(null)}
              onContextMenu={(e) => {
                e.preventDefault();
                setCtxMenu(null);
              }}
            />
            <div
              style={{ left: ctxMenu.left, top: ctxMenu.top }}
              onMouseDown={(e) => e.stopPropagation()}
              className="fixed z-[1000] w-52 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 shadow-2xl text-xs animate-pop select-none"
            >
              {ctxNode ? (
                <>
                  <div className="px-2.5 py-1 text-[10px] font-medium text-slate-400 truncate">
                    {selectedIds.length > 1 ? `已选 ${selectedIds.length} 个节点` : ctxNode.label || '图片节点'}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = ctxNode.id === '__root__' ? zoomNodeId ?? doc.nodes[0]?.id : ctxNode.id;
                      if (targetId) {
                        const created = insertChildNode(targetId, '子主题');
                        if (created) setSelectedIds([created]);
                      }
                      setCtxMenu(null);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Plus className="size-3.5 text-slate-500" /> 添加子节点
                    </span>
                    <span className="text-[10px] text-slate-400">Tab</span>
                  </button>
                  {ctxNode.id !== '__root__' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const created = insertSiblingAfter(ctxNode.id, '同级主题');
                          if (created) setSelectedIds([created]);
                          setCtxMenu(null);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Plus className="size-3.5 text-slate-500" /> 添加同级节点
                        </span>
                        <span className="text-[10px] text-slate-400">Enter</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(ctxNode.id);
                          setEditingText(ctxNode.label);
                          setCtxMenu(null);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        <Edit3 className="size-3.5 text-slate-500" /> 编辑文字
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateNodePatch(ctxNode.id, {
                            isTodo: !ctxNode.isTodo,
                            completed: ctxNode.isTodo ? false : ctxNode.completed,
                          });
                          setCtxMenu(null);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        <CheckSquare className="size-3.5 text-[#5c8a72]" /> {ctxNode.isTodo ? '取消待办' : '转为待办事项'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleInsertImageToNode(ctxNode.id)}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        <ImagePlus className="size-3.5 text-slate-500" /> 插入图片
                      </button>
                      {ctxNode.hasChildren && (
                        <button
                          type="button"
                          onClick={() => {
                            updateNodePatch(ctxNode.id, { collapsed: !ctxNode.collapsed });
                            setCtxMenu(null);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                        >
                          {ctxNode.collapsed ? <ChevronsUpDown className="size-3.5 text-slate-500" /> : <ChevronsDownUp className="size-3.5 text-slate-500" />}
                          {ctxNode.collapsed ? '展开分支' : '折叠分支'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(ctxNode.label);
                          flashMind('已复制节点文字');
                          setCtxMenu(null);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        <Copy className="size-3.5 text-slate-500" /> 复制文字
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateNodeOffset(ctxNode.id, 0, 0);
                          setCtxMenu(null);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        <RotateCcw className="size-3.5 text-slate-500" /> 重置位置偏移
                      </button>
                      <div className="my-1 h-px bg-slate-100 dark:bg-slate-700" />
                      <button
                        type="button"
                        onClick={() => {
                          const targets = selectedIds.filter((id) => id !== '__root__');
                          if (targets.length > 1) batchDeleteNodes(targets);
                          else deleteNode(ctxNode.id);
                          setSelectedIds([]);
                          setCtxMenu(null);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[#f7ecec] dark:hover:bg-red-950/40 text-[#b05a5a] dark:text-red-400"
                      >
                        <Trash2 className="size-3.5" /> {selectedIds.length > 1 ? `删除所选 (${selectedIds.length})` : '删除节点'}
                      </button>
                    </>
                  )}
                </>
              ) : (
                <>
                  <div className="px-2.5 py-1 text-[10px] font-medium text-slate-400">导图画布</div>
                  <button
                    type="button"
                    onClick={() => {
                      fitView();
                      setCtxMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                  >
                    <Maximize2 className="size-3.5 text-slate-500" /> 居中适应画布
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toggleCollapseAll(false);
                      setCtxMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                  >
                    <ChevronsUpDown className="size-3.5 text-slate-500" /> 全部展开
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toggleCollapseAll(true);
                      setCtxMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                  >
                    <ChevronsDownUp className="size-3.5 text-slate-500" /> 全部折叠
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetMindMapOffsets();
                      setLiveOffsets({});
                      setTimeout(fitView, 30);
                      setCtxMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                  >
                    <RotateCcw className="size-3.5 text-slate-500" /> 重置所有手动偏移
                  </button>
                  <div className="my-1 h-px bg-slate-100 dark:bg-slate-700" />
                  <button
                    type="button"
                    onClick={() => {
                      void handleExportPng();
                      setCtxMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                  >
                    <Download className="size-3.5 text-slate-500" /> 导出 PNG 图片
                  </button>
                </>
              )}
            </div>
          </>,
          document.body
        )}

      {/* Bottom-Right Dedicated Zoom & Fit Capsule (Desktop & Tablet) */}
      <div
        data-mindmap-control="true"
        onMouseDown={(e) => e.stopPropagation()}
        className={`hidden md:flex absolute ${
          isTablet ? 'bottom-20 right-4' : 'bottom-3.5 right-4'
        } z-20 items-center gap-0.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 px-1.5 py-1 shadow-sm text-xs`}
      >
        {isTablet && !mindMapLocked && primarySelectedId && primarySelectedId !== '__root__' && (
          <>
            <button
              type="button"
              aria-label="添加子节点"
              onClick={() => {
                const created = insertChildNode(primarySelectedId, '新节点');
                if (created) setSelectedIds([created]);
              }}
              title="为当前选中节点添加子节点"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--ui-accent)] text-white font-medium hover:opacity-90"
            >
              <Plus className="size-3.5" /> 子节点
            </button>
            <div className="w-px h-3.5 bg-slate-200 dark:bg-slate-700 mx-0.5" />
          </>
        )}
        {isTablet && (
          <>
            <button
              type="button"
              aria-label={mindMapLocked ? '解锁导图编辑' : '锁定防误触'}
              onClick={() => {
                const next = !mindMapLocked;
                updateSettings({ mobileMindMapLocked: next });
                flashMind(next ? '已锁定防误触（单指平移 / 双指缩放）' : '已解锁导图编辑');
              }}
              title={mindMapLocked ? '已锁定防误触（点击解锁）' : '锁定防误触（纯浏览手势）'}
              className={`p-1.5 rounded-lg transition ${
                mindMapLocked
                  ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300'
              }`}
            >
              {mindMapLocked ? <Lock className="size-3.5" /> : <Unlock className="size-3.5" />}
            </button>
            <div className="w-px h-3.5 bg-slate-200 dark:bg-slate-700 mx-0.5" />
          </>
        )}
        <button
          type="button"
          aria-label="重置手动拖动偏移"
          onClick={() => {
            resetMindMapOffsets();
            setLiveOffsets({});
            setTimeout(fitView, 30);
          }}
          title="重置手动拖动偏移"
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300"
        >
          <RotateCcw className="size-3.5" />
        </button>
        <div className="w-px h-3.5 bg-slate-200 dark:bg-slate-700 mx-0.5" />
        <button
          type="button"
          aria-label="缩小"
          onClick={() => setScale((s) => Math.max(0.15, s - 0.15))}
          title="缩小"
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
        >
          <ZoomOut className="size-3.5" />
        </button>
        <span className="w-11 text-center tabular-nums text-[11px] font-medium text-slate-600 dark:text-slate-300">
          {Math.round(scale * 100)}%
        </span>
        <button
          type="button"
          aria-label="放大"
          onClick={() => setScale((s) => Math.min(2.5, s + 0.15))}
          title="放大"
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
        >
          <ZoomIn className="size-3.5" />
        </button>
        <button
          type="button"
          aria-label="居中适应画布"
          onClick={fitView}
          title="居中适应画布"
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
        >
          <Maximize2 className="size-3.5" />
        </button>
      </div>

      {/* Hint badge */}
      {mindToast && (
        <div className="absolute top-16 right-4 z-30 rounded-xl bg-slate-900 text-white px-3.5 py-2 text-xs shadow-xl animate-pop pointer-events-none">
          {mindToast}
        </div>
      )}
      {zoomBadge !== null && (isMobile || isTablet) && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 rounded-full bg-slate-900/80 dark:bg-slate-800/90 text-white px-3 py-1 text-xs font-medium tabular-nums shadow-md backdrop-blur-sm pointer-events-none">
          {zoomBadge}%
        </div>
      )}
      {!isTablet && (
        <div className="hidden md:block absolute bottom-3 left-3 z-10 rounded-lg bg-white/85 dark:bg-slate-800/85 backdrop-blur px-2.5 py-1 text-[11px] text-slate-500 dark:text-slate-400 border border-slate-200/70 dark:border-slate-700 pointer-events-none">
          左键拖拽框选 · 中键 / 空格+拖拽平移画布 · 右键菜单 · 直接拖节点到其他节点上改层级/排序 · 双击编辑
        </div>
      )}

      {/* Mobile Floating Bottom Bar: switches cleanly between Browse Dock & Node Edit Toolbar */}
      {isMobile && (() => {
        const selectedNode = primarySelectedId
          ? allNodes.find((n) => n.id === primarySelectedId) ?? null
          : null;
        const showNodeToolbar = !mindMapLocked && Boolean(selectedNode);
        const currentLayoutMeta =
          MINDMAP_LAYOUT_OPTIONS.find((o) => o.id === mindMapLayout) ?? MINDMAP_LAYOUT_OPTIONS[0];
        const anyCollapsed = allNodes.some((n) => n.depth > 0 && n.collapsed);

        return (
          <>
            {/* Mobile MindMap Mode Column Picker Popover (above bottom bar) */}
            {mobileModeOpen &&
              createPortal(
                <>
                  <div
                    className="fixed inset-0 z-[125] bg-slate-900/35"
                    onClick={() => setMobileModeOpen(false)}
                  />
                  <div
                    data-floating-panel="true"
                    data-mindmap-control="true"
                    style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 74px)' }}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    className="fixed left-1/2 -translate-x-1/2 z-[130] w-[min(320px,calc(100vw-24px))] rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-2 shadow-2xl animate-pop select-none"
                  >
                    <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-100 dark:border-slate-800 mb-1">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100">思维导图模式</span>
                      <span className="text-[10px] text-slate-400">共 6 套结构</span>
                    </div>
                    <div className="space-y-0.5 max-h-[46dvh] overflow-y-auto">
                      {MINDMAP_LAYOUT_OPTIONS.map((opt) => {
                        const active = mindMapLayout === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setMindMapLayout(opt.id);
                              setMobileModeOpen(false);
                              setTimeout(fitView, 60);
                            }}
                            className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition ${
                              active
                                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                                : 'text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs leading-tight whitespace-nowrap">{opt.label}</div>
                              <div className="text-[10px] text-slate-400 mt-0.5 font-normal truncate">{opt.desc}</div>
                            </div>
                            {active && <Check className="size-4 shrink-0 text-[var(--ui-accent)]" />}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1 px-1">
                      {MINDMAP_EDGE_OPTIONS.map((edge) => {
                        const active = (settings.mindMapEdgeStyle ?? 'curve') === edge.id;
                        return (
                          <button
                            key={edge.id}
                            type="button"
                            onClick={() => updateSettings({ mindMapEdgeStyle: edge.id })}
                            className={`flex-1 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition ${
                              active
                                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent-border)]'
                                : 'text-slate-500 dark:text-slate-400 active:bg-slate-100 dark:active:bg-slate-800'
                            }`}
                          >
                            {edge.label.replace('贝塞尔', '').replace('直角', '').replace('极简', '')}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>,
                document.body
              )}

            <div
              data-mindmap-control="true"
              style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)' }}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              className="fixed left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200/90 dark:border-slate-700/85 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-[0_10px_30px_rgba(15,23,42,0.14)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.55)] px-1.5 py-1.5"
            >
              {showNodeToolbar && selectedNode ? (
                /* Node-Selected Rich Horizontal Editing Bar (XMind / Mubu style, zero line wrap!) */
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar touch-pan-x">
                  <button
                    type="button"
                    aria-label="添加子节点"
                    onClick={() => {
                      const targetId =
                        selectedNode.id === '__root__' ? zoomNodeId ?? doc.nodes[0]?.id : selectedNode.id;
                      if (targetId) {
                        const created = insertChildNode(targetId, '新节点');
                        if (created) {
                          setSelectedIds([created]);
                          setEditingId(created);
                          setEditingText('新节点');
                        }
                      }
                    }}
                    className="shrink-0 whitespace-nowrap h-9 px-3 rounded-xl bg-[var(--ui-accent)] text-white text-xs font-semibold inline-flex items-center gap-1 active:scale-95 transition"
                  >
                    <CornerDownRight className="size-3.5 shrink-0" />
                    <span>子节点</span>
                  </button>

                  {selectedNode.id !== '__root__' && (
                    <button
                      type="button"
                      aria-label="添加同级节点"
                      onClick={() => {
                        const created = insertSiblingAfter(selectedNode.id, '同级节点');
                        if (created) {
                          setSelectedIds([created]);
                          setEditingId(created);
                          setEditingText('同级节点');
                        }
                      }}
                      className="shrink-0 whitespace-nowrap h-9 px-2.5 rounded-xl bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] text-xs font-medium inline-flex items-center gap-1 active:scale-95 transition"
                    >
                      <ListPlus className="size-3.5 shrink-0" />
                      <span>同级</span>
                    </button>
                  )}

                  <button
                    type="button"
                    aria-label="编辑节点文字"
                    onClick={() => {
                      setEditingId(selectedNode.id);
                      setEditingText(selectedNode.label);
                    }}
                    className="shrink-0 whitespace-nowrap h-9 px-2.5 rounded-xl text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800 text-xs font-medium inline-flex items-center gap-1"
                  >
                    <Edit3 className="size-3.5 shrink-0" />
                    <span>编辑</span>
                  </button>

                  <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

                  {selectedNode.id !== '__root__' && (
                    <>
                      <button
                        type="button"
                        aria-label={selectedNode.isTodo ? '切换待办状态' : '转为待办'}
                        onClick={() => {
                          if (!selectedNode.isTodo) {
                            updateNodePatch(selectedNode.id, { isTodo: true, completed: false });
                            flashMind('已转为待办事项');
                          } else {
                            updateNodePatch(selectedNode.id, { completed: !selectedNode.completed });
                          }
                        }}
                        className={`shrink-0 whitespace-nowrap size-9 rounded-xl inline-flex items-center justify-center transition ${
                          selectedNode.isTodo
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800'
                        }`}
                      >
                        <CheckSquare className="size-4" />
                      </button>

                      <button
                        type="button"
                        aria-label="插入图片"
                        onClick={() => void handleInsertImageToNode(selectedNode.id)}
                        className="shrink-0 size-9 rounded-xl inline-flex items-center justify-center text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800"
                      >
                        <ImagePlus className="size-4" />
                      </button>
                    </>
                  )}

                  {selectedNode.hasChildren && selectedNode.id !== '__root__' && (
                    <button
                      type="button"
                      aria-label={selectedNode.collapsed ? '展开分支' : '折叠分支'}
                      onClick={() => updateNodePatch(selectedNode.id, { collapsed: !selectedNode.collapsed })}
                      className="shrink-0 size-9 rounded-xl inline-flex items-center justify-center text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800"
                    >
                      {selectedNode.collapsed ? (
                        <ChevronsUpDown className="size-4" />
                      ) : (
                        <ChevronsDownUp className="size-4" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    aria-label="复制节点文字"
                    onClick={() => {
                      navigator.clipboard?.writeText(selectedNode.label);
                      flashMind('已复制节点文字');
                    }}
                    className="shrink-0 size-9 rounded-xl inline-flex items-center justify-center text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    <Copy className="size-4" />
                  </button>

                  <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

                  <button
                    type="button"
                    aria-label="撤销"
                    onClick={() => undo()}
                    className="shrink-0 size-9 rounded-xl inline-flex items-center justify-center text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    <Undo2 className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="重做"
                    onClick={() => redo()}
                    className="shrink-0 size-9 rounded-xl inline-flex items-center justify-center text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    <Redo2 className="size-4" />
                  </button>

                  {selectedNode.id !== '__root__' && (
                    <button
                      type="button"
                      aria-label="删除节点"
                      onClick={() => {
                        deleteNode(selectedNode.id);
                        setSelectedIds([]);
                        flashMind('已删除节点（可撤销）');
                      }}
                      className="shrink-0 size-9 rounded-xl inline-flex items-center justify-center text-rose-500 active:bg-rose-50 dark:active:bg-rose-950/40"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    aria-label="退出选中"
                    onClick={() => setSelectedIds([])}
                    className="shrink-0 size-9 rounded-xl inline-flex items-center justify-center text-slate-400 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ) : (
                /* Browse & Structure Mode Dock (with Mode Picker Column Trigger) */
                <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar touch-pan-x">
                  <button
                    type="button"
                    aria-label="切换思维导图模式"
                    onClick={() => {
                      setMobileStyleOpen(false);
                      setMobileModeOpen((v) => !v);
                    }}
                    className={`shrink-0 whitespace-nowrap h-8.5 px-2 rounded-xl inline-flex items-center gap-1 text-xs font-medium transition ${
                      mobileModeOpen
                        ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                        : 'text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800'
                    }`}
                  >
                    <GitBranch className="size-3.5 shrink-0 text-[var(--ui-accent)]" />
                    <span>{currentLayoutMeta.short}</span>
                    <ChevronDown
                      className={`size-3 text-slate-400 shrink-0 transition-transform ${
                        mobileModeOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

                  <button
                    type="button"
                    aria-label="导图主题与样式"
                    onClick={() => {
                      setMobileModeOpen(false);
                      setMobileStyleOpen(true);
                    }}
                    className="shrink-0 size-8.5 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    <Palette className="size-[17px]" />
                  </button>

                  <button
                    type="button"
                    aria-label="居中适应画布"
                    onClick={fitView}
                    className="shrink-0 size-8.5 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    <Maximize2 className="size-[17px]" />
                  </button>

                  <button
                    type="button"
                    aria-label={anyCollapsed ? '全部展开' : '全部折叠'}
                    onClick={() => {
                      toggleCollapseAll(!anyCollapsed);
                      setTimeout(fitView, 60);
                    }}
                    className="shrink-0 size-8.5 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    {anyCollapsed ? (
                      <ChevronsUpDown className="size-[17px]" />
                    ) : (
                      <ChevronsDownUp className="size-[17px]" />
                    )}
                  </button>

                  <button
                    type="button"
                    aria-label="一键规整排版"
                    onClick={() => {
                      tidyActiveDocument();
                      setLiveOffsets({});
                      setTimeout(fitView, 60);
                      flashMind('已一键规整思维导图排版');
                    }}
                    className="shrink-0 size-8.5 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    <Wand2 className="size-[16px]" />
                  </button>

                  <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />

                  <button
                    type="button"
                    aria-label="撤销"
                    onClick={() => undo()}
                    className="shrink-0 size-8.5 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    <Undo2 className="size-[16px]" />
                  </button>

                  <button
                    type="button"
                    aria-label={mindMapLocked ? '解锁编辑' : '锁定防误触'}
                    onClick={() => {
                      const next = !mindMapLocked;
                      updateSettings({ mobileMindMapLocked: next });
                      flashMind(next ? '已锁定防误触（单指平移 / 双指缩放）' : '已解锁导图编辑');
                    }}
                    className={`shrink-0 size-8.5 rounded-xl flex items-center justify-center transition ${
                      mindMapLocked
                        ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                        : 'text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800'
                    }`}
                  >
                    {mindMapLocked ? <Lock className="size-[16px]" /> : <Unlock className="size-[16px]" />}
                  </button>
                </div>
              )}
            </div>
          </>
        );
      })()}

      {/* Mobile Dedicated Node Text Editor Sheet (16px font prevents iOS zoom, crystal clear at any canvas scale) */}
      {isMobile &&
        editingId &&
        createPortal(
          <div
            data-floating-panel="true"
            data-mindmap-control="true"
            onClick={() => commitEdit()}
            className="fixed inset-0 z-[140] flex flex-col justify-end bg-slate-900/40"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
              className="w-full rounded-t-2xl border-t border-slate-200/90 dark:border-slate-700 bg-[var(--app-bg)] dark:bg-slate-900 shadow-2xl px-4 pt-3 space-y-2.5 animate-sheet-up"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {editingId === '__root__' ? '编辑中心主题' : '编辑节点内容'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="px-2.5 py-1 rounded-lg text-xs text-slate-500 dark:text-slate-400 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => commitEdit()}
                    className="px-3 py-1 rounded-lg bg-[var(--ui-accent)] text-white text-xs font-semibold active:opacity-90"
                  >
                    完成
                  </button>
                </div>
              </div>
              <textarea
                autoFocus
                rows={2}
                value={editingText}
                placeholder="输入节点文字…"
                onFocus={(e) => {
                  const v = e.currentTarget.value.trim();
                  if (['新节点', '同级节点', '子主题', '同级主题', '新分支', '未命名节点'].includes(v)) {
                    e.currentTarget.select();
                  } else {
                    const len = e.currentTarget.value.length;
                    e.currentTarget.setSelectionRange(len, len);
                  }
                }}
                onChange={(e) => setEditingText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    commitEdit();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setEditingId(null);
                  }
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-2.5 text-[16px] leading-snug text-slate-900 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)] resize-none"
              />
            </div>
          </div>,
          document.body
        )}

      {/* Mobile MindMap Style & Layout Bottom Sheet */}
      {isMobile &&
        mobileStyleOpen &&
        createPortal(
          <div
            data-floating-panel="true"
            onClick={() => setMobileStyleOpen(false)}
            className="fixed inset-0 z-[130] flex flex-col justify-end bg-slate-900/45"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 18px)' }}
              className="w-full rounded-t-3xl bg-[var(--app-bg)] border-t border-slate-200/80 dark:border-slate-700/80 shadow-2xl px-5 pt-3 space-y-4 animate-sheet-up text-xs"
            >
              <div className="mx-auto w-10 h-1 rounded-full bg-slate-300/80 dark:bg-slate-600/80" />
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">导图风格与布局</span>
                <button
                  type="button"
                  onClick={() => setMobileStyleOpen(false)}
                  className="size-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div>
                <div className="text-[11px] font-medium text-slate-400 mb-2">结构布局</div>
                <div className="grid grid-cols-3 gap-2">
                  {MINDMAP_LAYOUT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setMindMapLayout(opt.id);
                        setTimeout(fitView, 60);
                      }}
                      className={`py-2.5 rounded-xl font-medium border transition ${
                        mindMapLayout === opt.id
                          ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {opt.short}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-medium text-slate-400 mb-2">配色主题</div>
                <div className="grid grid-cols-4 gap-2">
                  {(Object.keys(THEMES) as MindMapTheme[]).map((k) => {
                    const active = !customTheme?.enabled && mindMapTheme === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          setMindMapTheme(k);
                          updateSettings({
                            mindMapCustomTheme: { ...(settings.mindMapCustomTheme ?? {}), enabled: false },
                          });
                        }}
                        className={`flex flex-col items-center gap-1.5 py-2 rounded-xl border transition ${
                          active
                            ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)]'
                            : 'border-slate-200/80 dark:border-slate-700'
                        }`}
                      >
                        <span
                          className="size-5 rounded-full shadow-xs"
                          style={{ backgroundColor: THEMES[k].rootFill }}
                        />
                        <span className="text-[11px] text-slate-700 dark:text-slate-200">
                          {THEMES[k].name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-medium text-slate-400 mb-2">连线样式</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'curve', label: '贝塞尔曲线' },
                      { id: 'polyline', label: '折线' },
                      { id: 'straight', label: '直线' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateSettings({ mindMapEdgeStyle: opt.id })}
                      className={`py-2 rounded-xl font-medium border transition ${
                        (settings.mindMapEdgeStyle ?? 'curve') === opt.id
                          ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Marquee Box Selection Overlay */}
      {marquee && (Math.abs(marquee.x2 - marquee.x1) > 4 || Math.abs(marquee.y2 - marquee.y1) > 4) && (
        <div
          style={{
            left: Math.min(marquee.x1, marquee.x2),
            top: Math.min(marquee.y1, marquee.y2),
            width: Math.abs(marquee.x2 - marquee.x1),
            height: Math.abs(marquee.y2 - marquee.y1),
          }}
          className="absolute z-15 pointer-events-none rounded-md border border-[#5a7d9e] bg-[#5a7d9e]/12"
        />
      )}

      {/* Main SVG Canvas */}
      <svg
        ref={svgRef}
        style={{ touchAction: 'none' }}
        className={`w-full h-full touch-none ${
          isPanning ? 'cursor-grabbing' : spaceHeld ? 'cursor-grab' : draggingNodes ? 'cursor-move' : 'cursor-default'
        }`}
      >
        <g ref={svgGroupRef} transform={`translate(${pan.x}, ${pan.y}) scale(${scale})`}>
          {edges.map((e) => (
            <path
              key={`${e.from.id}-${e.to.id}`}
              d={renderEdgePath(e.from, e.to)}
              fill="none"
              stroke={e.color}
              strokeWidth={e.from.depth === 0 ? 2.5 : 1.8}
              strokeLinecap="round"
            />
          ))}

          {allNodes.map((n) => {
            const branchColor = palette.branches[n.branchIndex % palette.branches.length];
            const isSelected = selectedIds.includes(n.id);
            const isEditing = editingId === n.id;
            const isDropTarget = dropTargetId === n.id;
            const fill = n.depth === 0 ? palette.rootFill : palette.nodeFill;
            const stroke = isDropTarget
              ? '#5a7d9e'
              : isSelected
              ? '#5a7d9e'
              : n.depth === 0
              ? palette.rootFill
              : n.depth === 1
              ? branchColor
              : palette.nodeStroke;
            const textColor = n.depth === 0 ? palette.rootText : palette.nodeText;

            return (
              <g
                key={n.id}
                data-mindmap-node="true"
                data-mindmap-node-id={n.id}
                onMouseDown={(e) => {
                  if (Date.now() - lastTouchTimeRef.current < 650) return;
                  if (e.button === 1 || spaceHeld) return; // let canvas pan handler take over!
                  if (e.button !== 0 || editingId === n.id) return;
                  if (mindMapLocked) return;
                  e.stopPropagation();

                  let nextSelected = selectedIds;
                  if (e.ctrlKey || e.metaKey || e.shiftKey) {
                    nextSelected = selectedIds.includes(n.id)
                      ? selectedIds.filter((id) => id !== n.id)
                      : [...selectedIds, n.id];
                    setSelectedIds(nextSelected);
                  } else if (!selectedIds.includes(n.id)) {
                    nextSelected = [n.id];
                    setSelectedIds(nextSelected);
                  }

                  if (n.id !== '__root__') {
                    const dragGroupIds = nextSelected.includes(n.id)
                      ? nextSelected.filter((id) => id !== '__root__')
                      : [n.id];
                    const items = dragGroupIds
                      .map((id) => allNodes.find((x) => x.id === id))
                      .filter((x): x is LayoutNode => Boolean(x))
                      .map((x) => ({ id: x.id, origDx: x.offset.dx, origDy: x.offset.dy }));

                    setDraggingNodes({
                      leadId: n.id,
                      items,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      moved: false,
                    });
                  } else {
                    // Dragging the center title block smoothly moves the entire mind map!
                    setIsPanning(true);
                    panStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
                  }
                }}
                onDoubleClick={(e) => {
                  if (mindMapLocked) return;
                  e.stopPropagation();
                  setDraggingNodes(null);
                  setEditingId(n.id);
                  setEditingText(n.label);
                }}
                className={
                  spaceHeld
                    ? 'cursor-grab'
                    : n.id === '__root__'
                    ? 'cursor-pointer'
                    : 'cursor-grab active:cursor-grabbing'
                }
              >
                <rect
                  x={n.x}
                  y={n.y}
                  width={n.w}
                  height={n.h}
                  rx={n.depth === 0 ? Math.min(20, nodeRadius + 2) : nodeRadius}
                  fill={fill}
                  stroke={isDropTarget && dropPosition === 'inside' ? 'var(--ui-accent)' : stroke}
                  strokeDasharray={isDropTarget && dropPosition === 'inside' ? '5 3' : undefined}
                  strokeWidth={
                    (isDropTarget && dropPosition === 'inside') || isSelected
                      ? 2.4
                      : n.depth <= 1
                      ? 2
                      : 1.2
                  }
                  style={{
                    filter:
                      isEditing
                        ? 'drop-shadow(0 4px 14px rgba(90,125,158,0.26))'
                        : draggingNodes?.leadId === n.id
                        ? 'drop-shadow(0 8px 16px rgba(15,23,42,0.16))'
                        : n.depth <= 1
                        ? 'drop-shadow(0 2px 6px rgba(15,23,42,0.07))'
                        : undefined,
                  }}
                />

                {/* Drop indicator bar / badge when dragging another node onto this node */}
                {isDropTarget && draggingNodes && dropPosition === 'inside' && (
                  <g className="pointer-events-none">
                    <rect
                      x={n.x + n.w / 2 - 42}
                      y={n.y - 24}
                      width={84}
                      height={18}
                      rx={9}
                      fill="var(--ui-accent)"
                    />
                    <text
                      x={n.x + n.w / 2}
                      y={n.y - 11.5}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={600}
                      fill="#ffffff"
                    >
                      松手设为子节点
                    </text>
                  </g>
                )}
                {isDropTarget && draggingNodes && (dropPosition === 'before' || dropPosition === 'after') && (
                  <g className="pointer-events-none">
                    <line
                      x1={n.x - 6}
                      y1={dropPosition === 'before' ? n.y - 6 : n.y + n.h + 6}
                      x2={n.x + n.w + 6}
                      y2={dropPosition === 'before' ? n.y - 6 : n.y + n.h + 6}
                      stroke="var(--ui-accent)"
                      strokeWidth={3}
                      strokeLinecap="round"
                    />
                    <circle
                      cx={n.x - 6}
                      cy={dropPosition === 'before' ? n.y - 6 : n.y + n.h + 6}
                      r={4}
                      fill="var(--ui-accent)"
                    />
                    <circle
                      cx={n.x + n.w + 6}
                      cy={dropPosition === 'before' ? n.y - 6 : n.y + n.h + 6}
                      r={4}
                      fill="var(--ui-accent)"
                    />
                  </g>
                )}

                {isEditing && !isMobile ? (
                  <foreignObject x={n.x + 8} y={n.y + 5} width={Math.max(24, n.w - 16)} height={Math.max(24, n.h - 10)}>
                    <div className="w-full h-full flex items-center justify-center">
                      <textarea
                        autoFocus
                        rows={1}
                        value={editingText}
                        onMouseDown={(e) => e.stopPropagation()}
                        onFocus={(e) => {
                          const v = e.currentTarget.value.trim();
                          if (['新节点', '同级节点', '子主题', '同级主题', '新分支', '未命名节点'].includes(v)) {
                            e.currentTarget.select();
                          } else {
                            const len = e.currentTarget.value.length;
                            e.currentTarget.setSelectionRange(len, len);
                          }
                        }}
                        onChange={(e) => setEditingText(e.target.value)}
                        onBlur={commitEdit}
                        onKeyDown={(e) => {
                          if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            commitEdit();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setEditingId(null);
                          }
                        }}
                        style={{
                          color: textColor,
                          caretColor: textColor,
                          fontSize:
                            n.depth === 0
                              ? `${baseFontSize + 1}px`
                              : n.depth === 1
                              ? `${baseFontSize}px`
                              : `${Math.max(12, baseFontSize - 1)}px`,
                        }}
                        className={`w-full max-h-full bg-transparent border-0 outline-none resize-none overflow-y-auto no-scrollbar text-center leading-snug p-0 m-0 ${
                          n.depth === 0 ? 'font-bold' : n.depth === 1 ? 'font-semibold' : ''
                        }`}
                      />
                    </div>
                  </foreignObject>
                ) : (
                  <foreignObject x={n.x + 8} y={n.y + 5} width={n.w - 16} height={n.h - 10}>
                    <div
                      style={{
                        color: textColor,
                        fontSize:
                          n.depth === 0
                            ? `${baseFontSize + 1}px`
                            : n.depth === 1
                            ? `${baseFontSize}px`
                            : `${Math.max(12, baseFontSize - 1)}px`,
                      }}
                      className="w-full h-full flex flex-col items-center justify-center gap-1.5 overflow-hidden"
                    >
                      {n.hasText && (
                        <div
                          className={`w-full flex items-center justify-center gap-1 text-center leading-snug break-words ${
                            n.depth === 0 ? 'font-bold' : n.depth === 1 ? 'font-semibold' : ''
                          } ${n.completed ? 'line-through opacity-60' : ''}`}
                        >
                          {n.isTodo && (
                            <button
                              type="button"
                              onMouseDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                updateNodePatch(n.id, { completed: !n.completed });
                              }}
                              className="shrink-0"
                            >
                              {n.completed ? (
                                <CheckSquare className="w-3.5 h-3.5 text-[#5c8a72]" />
                              ) : (
                                <Square className="w-3.5 h-3.5 opacity-70" />
                              )}
                            </button>
                          )}
                          {n.icon && <span className="shrink-0">{n.icon}</span>}
                          <span className="min-w-0 break-words">{n.label}</span>
                        </div>
                      )}

                      {n.images.length > 0 && (
                        <div className="w-full flex items-center justify-center gap-1.5">
                          {n.images.slice(0, 2).map((src, idx) => (
                            <InteractiveNodeImage
                              key={idx}
                              src={src}
                              compact
                              className="max-h-[102px] max-w-full w-full object-contain rounded-lg border border-black/10 cursor-zoom-in bg-slate-50/60"
                              onReplace={(nextSrc) => {
                                const nextList = n.images.map((item, i) => (i === idx ? nextSrc : item));
                                updateNodePatch(n.id, {
                                  image: nextList[0],
                                  images: nextList.length > 1 ? nextList : undefined,
                                });
                              }}
                              onDelete={() => {
                                const rest = n.images.filter((_, i) => i !== idx);
                                updateNodePatch(n.id, {
                                  image: rest[0],
                                  images: rest.length > 1 ? rest : undefined,
                                });
                              }}
                            />
                          ))}
                        </div>
                      )}

                      {n.embeds.length > 0 && (
                        <div className="inline-flex items-center gap-1 rounded-full bg-black/5 dark:bg-white/10 px-2 py-0.5 text-[10px] opacity-80">
                          <Film className="w-2.5 h-2.5" />
                          <span className="truncate max-w-[140px]">{n.embeds[0].title || '嵌入媒体'}</span>
                        </div>
                      )}
                    </div>
                  </foreignObject>
                )}

                {n.depth > 0 && n.hasChildren && (
                  <g
                    data-mindmap-action="true"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      updateNodePatch(n.id, { collapsed: !n.collapsed });
                    }}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={
                        mindMapLayout === 'org-down' || mindMapLayout === 'org-up'
                          ? n.x + n.w / 2
                          : n.side === 'left'
                          ? n.x - 9
                          : n.x + n.w + 9
                      }
                      cy={
                        mindMapLayout === 'org-down'
                          ? n.y + n.h + 9
                          : mindMapLayout === 'org-up'
                          ? n.y - 9
                          : n.y + n.h / 2
                      }
                      r={8}
                      fill={n.collapsed ? branchColor : '#ffffff'}
                      stroke={branchColor}
                      strokeWidth={1.5}
                    />
                    <text
                      x={
                        mindMapLayout === 'org-down' || mindMapLayout === 'org-up'
                          ? n.x + n.w / 2
                          : n.side === 'left'
                          ? n.x - 9
                          : n.x + n.w + 9
                      }
                      y={
                        (mindMapLayout === 'org-down'
                          ? n.y + n.h + 9
                          : mindMapLayout === 'org-up'
                          ? n.y - 9
                          : n.y + n.h / 2) + 3.5
                      }
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill={n.collapsed ? '#ffffff' : branchColor}
                    >
                      {n.collapsed ? n.childCount : '−'}
                    </text>
                  </g>
                )}

                {isSelected &&
                  selectedIds.length === 1 &&
                  !draggingNodes &&
                  !mindMapLocked &&
                  !isEditing &&
                  (() => {
                    const isDown = mindMapLayout === 'org-down';
                    const isUp = mindMapLayout === 'org-up';
                    const isBothRoot = n.id === '__root__' && mindMapLayout === 'mindmap-both';
                    const ports: Array<{ side?: 'left' | 'right'; portX: number; portY: number; stubX: number; stubY: number; tip: string }> = isBothRoot
                      ? [
                          {
                            side: 'left',
                            portX: n.x - 14,
                            portY: n.y + n.h / 2,
                            stubX: n.x,
                            stubY: n.y + n.h / 2,
                            tip: '单击或拖线在左侧新建分支',
                          },
                          {
                            side: 'right',
                            portX: n.x + n.w + 14,
                            portY: n.y + n.h / 2,
                            stubX: n.x + n.w,
                            stubY: n.y + n.h / 2,
                            tip: '单击或拖线在右侧新建分支',
                          },
                        ]
                      : (() => {
                          const isLeft = !isDown && !isUp && (n.side === 'left' || (n.id === '__root__' && mindMapLayout === 'logic-left'));
                          const gap = n.hasChildren && n.id !== '__root__' ? 26 : 14;
                          const portX =
                            isDown || isUp
                              ? n.x + n.w / 2
                              : isLeft
                              ? n.x - gap
                              : n.x + n.w + gap;
                          const portY = isDown
                            ? n.y + n.h + gap
                            : isUp
                            ? n.y - gap
                            : n.y + n.h / 2;
                          const stubX =
                            isDown || isUp ? n.x + n.w / 2 : isLeft ? n.x : n.x + n.w;
                          const stubY = isDown ? n.y + n.h : isUp ? n.y : n.y + n.h / 2;
                          return [
                            {
                              side: isLeft ? 'left' : 'right',
                              portX,
                              portY,
                              stubX,
                              stubY,
                              tip: '单击快速新建子节点 · 按住拖拽拉出连线新建或连接节点',
                            },
                          ];
                        })();

                    return (
                      <>
                        {ports.map((pt, idx) => (
                          <g
                            key={pt.side ?? idx}
                            data-mindmap-action="true"
                            className="cursor-crosshair"
                            onMouseDown={(e) => {
                              if (e.button !== 0) return;
                              e.stopPropagation();
                              e.preventDefault();
                              setWireConnect({
                                sourceId: n.id,
                                portSide: pt.side,
                                startX: pt.portX,
                                startY: pt.portY,
                                curX: pt.portX,
                                curY: pt.portY,
                                moved: false,
                                hoverTargetId: null,
                              });
                            }}
                          >
                            <title>{pt.tip}</title>
                            <line
                              x1={pt.stubX}
                              y1={pt.stubY}
                              x2={pt.portX}
                              y2={pt.portY}
                              stroke={branchColor}
                              strokeWidth={1.6}
                              opacity={0.75}
                            />
                            <circle cx={pt.portX} cy={pt.portY} r={14} fill="transparent" />
                            <circle
                              cx={pt.portX}
                              cy={pt.portY}
                              r={9.5}
                              fill={branchColor}
                              stroke={palette.nodeFill}
                              strokeWidth={1.8}
                            />
                            <path
                              d={`M ${pt.portX - 4} ${pt.portY} H ${pt.portX + 4} M ${pt.portX} ${pt.portY - 4} V ${pt.portY + 4}`}
                              stroke="#ffffff"
                              strokeWidth={1.7}
                              strokeLinecap="round"
                            />
                          </g>
                        ))}
                      </>
                    );
                  })()}
              </g>
            );
          })}

          {/* Live Node-Style Drag Wire Preview */}
          {wireConnect && wireConnect.moved && (() => {
            const dx = wireConnect.curX - wireConnect.startX;
            const dy = wireConnect.curY - wireConnect.startY;
            const cOff = Math.max(36, Math.abs(dx) * 0.45);
            const pathD =
              Math.abs(dy) > Math.abs(dx) * 1.4
                ? `M ${wireConnect.startX} ${wireConnect.startY} C ${wireConnect.startX} ${wireConnect.startY + dy * 0.5}, ${wireConnect.curX} ${wireConnect.curY - dy * 0.5}, ${wireConnect.curX} ${wireConnect.curY}`
                : `M ${wireConnect.startX} ${wireConnect.startY} C ${wireConnect.startX + (dx >= 0 ? cOff : -cOff)} ${wireConnect.startY}, ${wireConnect.curX - (dx >= 0 ? cOff : -cOff)} ${wireConnect.curY}, ${wireConnect.curX} ${wireConnect.curY}`;
            return (
              <g className="pointer-events-none">
                <path
                  d={pathD}
                  fill="none"
                  stroke="var(--ui-accent, #5a7d9e)"
                  strokeWidth={2.4}
                  strokeDasharray={wireConnect.hoverTargetId ? undefined : '6 4'}
                  strokeLinecap="round"
                />
                <circle
                  cx={wireConnect.curX}
                  cy={wireConnect.curY}
                  r={wireConnect.hoverTargetId ? 6 : 4.5}
                  fill="var(--ui-accent, #5a7d9e)"
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
                {!wireConnect.hoverTargetId && (
                  <g transform={`translate(${wireConnect.curX + 12}, ${wireConnect.curY - 14})`}>
                    <rect
                      x={0}
                      y={0}
                      width={74}
                      height={28}
                      rx={8}
                      fill={palette.nodeFill}
                      stroke="var(--ui-accent, #5a7d9e)"
                      strokeWidth={1.4}
                      strokeDasharray="4 3"
                    />
                    <text
                      x={37}
                      y={18}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fill={palette.nodeText}
                    >
                      + 新节点
                    </text>
                  </g>
                )}
              </g>
            );
          })()}
        </g>
      </svg>

      {/* Wire-Drop Node Level & Type Picker Popover */}
      {wireCreateMenu &&
        createPortal(
          (() => {
            const m = wireCreateMenu;
            const isRootSource = m.sourceId === '__root__';
            const isTopLevelSource = doc?.nodes.some((n) => n.id === m.sourceId) ?? false;
            const hasTopNodes = (doc?.nodes.length ?? 0) > 0;
            const canCreateTop =
              !zoomNodeId && hasTopNodes && (isRootSource || !isTopLevelSource);
            const topLabel =
              mindMapLayout === 'mindmap-both'
                ? m.portSide === 'left'
                  ? '新建左侧一级主题'
                  : '新建右侧一级主题'
                : '新建一级主题（顶层）';

            const options: Array<{
              id: 'child' | 'sibling' | 'top' | 'todo';
              label: string;
            }> = [];

            if (!isRootSource) {
              options.push({ id: 'child', label: '新建子节点（下级）' });
              options.push({ id: 'sibling', label: '新建同级节点（并列）' });
              options.push({ id: 'todo', label: '新建待办子节点' });
            }
            if (canCreateTop) {
              options.push({ id: 'top', label: topLabel });
            }
            if (isRootSource && hasTopNodes && !zoomNodeId) {
              options.push({ id: 'todo', label: '新建待办主题' });
            }

            if (options.length === 0) return null;

            return (
              <>
                <div
                  className="fixed inset-0 z-[9990]"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setWireCreateMenu(null);
                  }}
                />
                <div
                  style={{ left: m.clientX, top: m.clientY }}
                  onMouseDown={(e) => e.stopPropagation()}
                  className="fixed z-[9995] w-48 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-2xl text-xs space-y-0.5 animate-pop"
                >
                  <div className="px-2.5 py-1 text-[10px] font-semibold text-slate-400">
                    选择要建立的节点级别
                  </div>
                  {options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setWireCreateMenu(null);
                        let created: string | null = null;
                        const chosenSide: 'left' | 'right' =
                          m.portSide ?? (mindMapLayout === 'logic-left' ? 'left' : 'right');

                        if (opt.id === 'top' && doc && doc.nodes.length > 0) {
                          const lastTop = doc.nodes[doc.nodes.length - 1];
                          created = insertSiblingAfter(lastTop.id, '新主题');
                          if (created && mindMapLayout === 'mindmap-both') {
                            updateNodePatch(created, { mindMapSide: chosenSide });
                          }
                        } else if (opt.id === 'sibling' && !isRootSource) {
                          created = insertSiblingAfter(m.sourceId, '同级节点');
                          if (created && isTopLevelSource && mindMapLayout === 'mindmap-both') {
                            const srcNode = doc?.nodes.find((n) => n.id === m.sourceId);
                            if (srcNode?.mindMapSide) {
                              updateNodePatch(created, { mindMapSide: srcNode.mindMapSide });
                            }
                          }
                        } else if (opt.id === 'todo' && isRootSource && doc && doc.nodes.length > 0) {
                          const lastTop = doc.nodes[doc.nodes.length - 1];
                          created = insertSiblingAfter(lastTop.id, '待办事项');
                          if (created) {
                            updateNodePatch(created, {
                              isTodo: true,
                              completed: false,
                              ...(mindMapLayout === 'mindmap-both'
                                ? { mindMapSide: chosenSide }
                                : {}),
                            });
                          }
                        } else if (!isRootSource) {
                          created = insertChildNode(
                            m.sourceId,
                            opt.id === 'todo' ? '待办事项' : '新节点'
                          );
                          if (created && opt.id === 'todo') {
                            updateNodePatch(created, { isTodo: true, completed: false });
                          }
                        }

                        if (created) {
                          setSelectedIds([created]);
                          setEditingId(created);
                          setEditingText(
                            opt.id === 'top'
                              ? '新主题'
                              : opt.id === 'sibling'
                              ? '同级节点'
                              : opt.id === 'todo'
                              ? '待办事项'
                              : '新节点'
                          );
                        }
                      }}
                      className="w-full cursor-pointer text-left rounded-xl px-2.5 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-[var(--ui-accent-soft)] hover:text-[var(--ui-accent-text)] font-medium transition"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </>
            );
          })(),
          document.body
        )}
    </div>
  );
};
