import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Search,
  RefreshCw,
  SlidersHorizontal,
  Play,
  Pause,
  X,
  PanelRightOpen,
  ExternalLink,
  Folder,
  FileText,
  ArrowLeft,
  Focus,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { extractTags, stripHtml } from '../utils/tree';
import { MORANDI_KANBAN_SWATCHES } from '../utils/colors';

interface SimNode {
  id: string;
  label: string;
  kind: 'folder' | 'doc';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  degree: number;
  hv: number;
  vis: number;
  pinned?: boolean;
  createdAt: number;
  docId?: string;
  folderId?: string;
  folderName?: string;
  snippet?: string;
}

interface SimEdge {
  from: string;
  to: string;
  kind: 'folder' | 'link' | 'tag';
}

export const PageGraphView: React.FC = () => {
  const {
    folders,
    documents,
    theme,
    selectDocument,
    setSidePreviewDocId,
    setSidebarFilter,
  } = useWorkspaceStore();
  const isDark = theme === 'dark';

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Camera refs (zero React state churn during 60fps pan/zoom/sim!)
  const camCur = useRef({ x: 560, y: 360, k: 0.85 });
  const camTarget = useRef({ x: 560, y: 360, k: 0.85 });
  const userMovedRef = useRef(false);

  // Interaction refs
  const hoveredIdRef = useRef<string | null>(null);
  const hoveredRawIdRef = useRef<string | null>(null);
  const hoverDwellTimerRef = useRef<number | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const isolatedIdRef = useRef<string | null>(null);
  const dragNodeRef = useRef<{ id: string; moved: boolean; startX: number; startY: number } | null>(null);
  const panningRef = useRef<{ startX: number; startY: number; px: number; py: number } | null>(null);
  const alphaRef = useRef(0.92);
  const savedPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  // React UI state (only for lightweight HUD overlays)
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isolatedId, setIsolatedId] = useState<string | null>(null);
  const [cursorMode, setCursorMode] = useState<'grab' | 'grabbing' | 'pointer'>('grab');
  const [query, setQuery] = useState('');
  const [filterFolderId, setFilterFolderId] = useState<string>('all');
  const [layoutSeed, setLayoutSeed] = useState(0);

  // Graph settings
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showFolders, setShowFolders] = useState(true);
  const [showTagEdges, setShowTagEdges] = useState(true);
  const [hideOrphans, setHideOrphans] = useState(false);
  const [showArrows, setShowArrows] = useState(false);
  const [centerForce, setCenterForce] = useState(0.24);
  const [repelForce, setRepelForce] = useState(1.05);
  const [linkDistance, setLinkDistance] = useState(150);
  const [nodeScale, setNodeScale] = useState(1.0);
  const [labelThreshold, setLabelThreshold] = useState(0.95);

  // Time-lapse growth animation
  const [animPlaying, setAnimPlaying] = useState(false);
  const [animProgress, setAnimProgress] = useState(1);
  const animProgressRef = useRef(1);
  animProgressRef.current = animProgress;

  // Sync React state into refs for the Canvas loop
  selectedIdRef.current = selectedId;
  isolatedIdRef.current = isolatedId;

  const paramsRef = useRef({
    centerForce,
    repelForce,
    linkDistance,
    nodeScale,
    labelThreshold,
    showArrows,
    isDark,
    query,
  });
  paramsRef.current = {
    centerForce,
    repelForce,
    linkDistance,
    nodeScale,
    labelThreshold,
    showArrows,
    isDark,
    query,
  };

  const topology = useMemo(() => {
    const allActiveDocs = documents.filter((d) => !d.deleted);
    const activeDocs =
      filterFolderId === 'all'
        ? allActiveDocs.slice(0, 220)
        : allActiveDocs.filter((d) => d.folderId === filterFolderId);

    const folderNameMap = new Map(folders.map((f) => [f.id, f.name]));
    const folderColorMap = new Map<string, string>();
    folders.forEach((f, idx) => {
      folderColorMap.set(f.id, MORANDI_KANBAN_SWATCHES[idx % MORANDI_KANBAN_SWATCHES.length]);
    });

    const relevantFolderIds = new Set(activeDocs.map((d) => d.folderId).filter(Boolean) as string[]);
    const visibleFolders = showFolders
      ? filterFolderId === 'all'
        ? folders.filter((f) => relevantFolderIds.has(f.id))
        : folders.filter((f) => f.id === filterFolderId)
      : [];

    const gNodes: SimNode[] = [];
    const gEdges: SimEdge[] = [];

    // Spread folders generously in a wide golden spiral so clusters start cleanly separated
    visibleFolders.forEach((f, idx) => {
      const a = idx * 2.39996;
      const r = visibleFolders.length === 1 ? 0 : 210 + Math.sqrt(idx + 1) * 125;
      gNodes.push({
        id: `f:${f.id}`,
        label: f.name,
        kind: 'folder',
        x: Math.cos(a) * r,
        y: Math.sin(a) * r,
        vx: 0,
        vy: 0,
        r: 12,
        color: folderColorMap.get(f.id) || '#7b97b4',
        degree: 0,
        hv: 0,
        vis: 1,
        createdAt: f.createdAt || 0,
        folderId: f.id,
      });
    });

    const folderPosMap = new Map(gNodes.map((n) => [n.folderId, { x: n.x, y: n.y }]));
    const folderDocCount = new Map<string, number>();
    const titleToDocId = new Map<string, string>();
    activeDocs.forEach((d) => {
      if (d.title) titleToDocId.set(d.title.trim().toLowerCase(), d.id);
    });

    const tagToDocs = new Map<string, string[]>();

    activeDocs.forEach((doc, idx) => {
      const fPos = doc.folderId ? folderPosMap.get(doc.folderId) : undefined;
      const countInFolder = doc.folderId ? folderDocCount.get(doc.folderId) ?? 0 : idx;
      if (doc.folderId) folderDocCount.set(doc.folderId, countInFolder + 1);

      const a = countInFolder * 2.39996;
      const localR = fPos ? 95 + Math.sqrt(countInFolder + 1) * 34 : 240 + Math.sqrt(idx + 1) * 42;
      const x = (fPos?.x ?? 0) + Math.cos(a) * localR;
      const y = (fPos?.y ?? 0) + Math.sin(a) * localR;

      if (showFolders && doc.folderId && folderPosMap.has(doc.folderId)) {
        gEdges.push({ from: `f:${doc.folderId}`, to: `d:${doc.id}`, kind: 'folder' });
      }

      const firstText = doc.nodes
        .slice(0, 3)
        .map((n) => stripHtml(n.content).trim())
        .filter(Boolean)
        .join(' · ')
        .slice(0, 90);

      gNodes.push({
        id: `d:${doc.id}`,
        label: doc.title || '无标题文档',
        kind: 'doc',
        x,
        y,
        vx: 0,
        vy: 0,
        r: 5.5,
        color: (doc.folderId && folderColorMap.get(doc.folderId)) || '#94a3b8',
        degree: 0,
        hv: 0,
        vis: 1,
        createdAt: doc.createdAt || 0,
        docId: doc.id,
        folderId: doc.folderId ?? undefined,
        folderName: doc.folderId ? folderNameMap.get(doc.folderId) : undefined,
        snippet: firstText,
      });

      const allText = doc.nodes.map((n) => stripHtml(n.content)).join(' ');
      const wikiMatches = allText.matchAll(/\[\[([^\]]+)\]\]/g);
      for (const m of wikiMatches) {
        const targetId = titleToDocId.get(m[1].trim().toLowerCase());
        if (targetId && targetId !== doc.id) {
          gEdges.push({ from: `d:${doc.id}`, to: `d:${targetId}`, kind: 'link' });
        }
      }

      if (showTagEdges) {
        const tags = extractTags(doc.nodes);
        for (const t of tags) {
          const arr = tagToDocs.get(t) ?? [];
          arr.push(doc.id);
          tagToDocs.set(t, arr);
        }
      }
    });

    if (showTagEdges) {
      for (const [, docIds] of tagToDocs) {
        for (let i = 0; i < Math.min(docIds.length - 1, 5); i++) {
          gEdges.push({ from: `d:${docIds[i]}`, to: `d:${docIds[i + 1]}`, kind: 'tag' });
        }
      }
    }

    const degMap = new Map<string, number>();
    const adjMap = new Map<string, Set<string>>();
    for (const e of gEdges) {
      degMap.set(e.from, (degMap.get(e.from) ?? 0) + 1);
      degMap.set(e.to, (degMap.get(e.to) ?? 0) + 1);
      if (!adjMap.has(e.from)) adjMap.set(e.from, new Set());
      if (!adjMap.has(e.to)) adjMap.set(e.to, new Set());
      adjMap.get(e.from)!.add(e.to);
      adjMap.get(e.to)!.add(e.from);
    }

    const finalNodes = hideOrphans ? gNodes.filter((n) => (degMap.get(n.id) ?? 0) > 0) : gNodes;
    const nodeIdSet = new Set(finalNodes.map((n) => n.id));
    const finalEdges = gEdges.filter((e) => nodeIdSet.has(e.from) && nodeIdSet.has(e.to));

    for (const n of finalNodes) {
      n.degree = degMap.get(n.id) ?? 0;
      n.r =
        n.kind === 'folder'
          ? Math.min(18, 9.5 + Math.sqrt(n.degree) * 1.5)
          : Math.min(10, 5 + Math.sqrt(n.degree) * 0.9);
    }

    const orderedIdsByTime = [...finalNodes]
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((n) => ({ id: n.id, createdAt: n.createdAt }));

    return {
      nodes: finalNodes,
      edges: finalEdges,
      adjMap,
      orderedIdsByTime,
    };
  }, [folders, documents, filterFolderId, showFolders, showTagEdges, hideOrphans, layoutSeed]);

  const simNodesRef = useRef<SimNode[]>([]);

  const fitNodes = (subset?: SimNode[]) => {
    const box = containerRef.current;
    const list = subset && subset.length > 0 ? subset : simNodesRef.current;
    if (!box || list.length === 0) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of list) {
      minX = Math.min(minX, n.x);
      maxX = Math.max(maxX, n.x);
      minY = Math.min(minY, n.y);
      maxY = Math.max(maxY, n.y);
    }
    const rect = box.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;
    const bw = Math.max(160, maxX - minX + 120);
    const bh = Math.max(160, maxY - minY + 120);
    const k = Math.max(0.22, Math.min(1.45, (rect.width - 140) / bw, (rect.height - 170) / bh));
    camTarget.current = {
      k,
      x: rect.width / 2 - ((minX + maxX) / 2) * k,
      y: rect.height / 2 + 12 - ((minY + maxY) / 2) * k,
    };
  };

  // Enter / exit isolated single-node connection view
  const enterIsolateView = (nodeId: string) => {
    const nodes = simNodesRef.current;
    const center = nodes.find((n) => n.id === nodeId);
    if (!center) return;

    // Save full-graph positions once before first isolation
    if (!isolatedIdRef.current) {
      savedPositionsRef.current.clear();
      nodes.forEach((n) => savedPositionsRef.current.set(n.id, { x: n.x, y: n.y }));
    }

    const neighbors = Array.from(topology.adjMap.get(nodeId) ?? []);
    const neighborNodes = neighbors
      .map((id) => nodes.find((n) => n.id === id))
      .filter((n): n is SimNode => Boolean(n));

    // Arrange center at (0,0) and fan neighbors evenly on spacious rings with ZERO label overlap!
    center.x = 0;
    center.y = 0;
    center.vx = 0;
    center.vy = 0;

    const count = neighborNodes.length;
    if (count > 0) {
      const innerMax = 14;
      const ring1Count = Math.min(count, innerMax);
      const ring1Radius = Math.max(175, ring1Count * 22);
      const ring2Count = Math.max(0, count - innerMax);
      const ring2Radius = ring1Radius + 150;

      neighborNodes.forEach((nb, i) => {
        if (i < ring1Count) {
          const angle = (i / ring1Count) * Math.PI * 2 - Math.PI / 2;
          nb.x = Math.cos(angle) * ring1Radius;
          nb.y = Math.sin(angle) * ring1Radius;
        } else {
          const j = i - ring1Count;
          const angle = ((j + 0.5) / Math.max(1, ring2Count)) * Math.PI * 2 - Math.PI / 2;
          nb.x = Math.cos(angle) * ring2Radius;
          nb.y = Math.sin(angle) * ring2Radius;
        }
        nb.vx = 0;
        nb.vy = 0;
      });
    }

    setIsolatedId(nodeId);
    setSelectedId(nodeId);
    alphaRef.current = 0.2;
    userMovedRef.current = false;
    requestAnimationFrame(() => fitNodes([center, ...neighborNodes]));
  };

  const exitIsolateView = () => {
    const nodes = simNodesRef.current;
    if (savedPositionsRef.current.size > 0) {
      nodes.forEach((n) => {
        const prev = savedPositionsRef.current.get(n.id);
        if (prev) {
          n.x = prev.x;
          n.y = prev.y;
          n.vx = 0;
          n.vy = 0;
        }
      });
    }
    setIsolatedId(null);
    alphaRef.current = 0.15;
    userMovedRef.current = false;
    requestAnimationFrame(() => fitNodes(nodes));
  };

  // Initialize simulation nodes on topology change
  useEffect(() => {
    simNodesRef.current = topology.nodes.map((n) => ({ ...n }));
    setIsolatedId(null);
    savedPositionsRef.current.clear();
    alphaRef.current = 0.92;
    userMovedRef.current = false;
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      camCur.current = { x: rect.width / 2, y: rect.height / 2, k: 0.78 };
      camTarget.current = { ...camCur.current };
    }
    const fitTimer = setTimeout(() => {
      if (!userMovedRef.current) fitNodes();
    }, 900);
    return () => clearTimeout(fitTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topology]);

  // Gently reheat physics on slider changes
  useEffect(() => {
    alphaRef.current = Math.max(alphaRef.current, 0.48);
  }, [centerForce, repelForce, linkDistance]);

  // Escape exits isolated mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isolatedIdRef.current) {
        exitIsolateView();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Time-lapse growth animation
  useEffect(() => {
    if (!animPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      alphaRef.current = Math.max(alphaRef.current, 0.12);
      setAnimProgress((p) => {
        const next = p + dt * 0.14;
        if (next >= 1) {
          setAnimPlaying(false);
          return 1;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animPlaying]);

  // High-DPI ResizeObserver + 60fps Canvas Physics & Render Loop (ZERO React re-renders per frame!)
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let cssW = container.clientWidth || 800;
    let cssH = container.clientHeight || 600;
    let dpr = Math.min(2, window.devicePixelRatio || 1);

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dw = rect.width - cssW;
      const dh = rect.height - cssH;
      cssW = rect.width;
      cssH = rect.height;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      if (Math.abs(dw) > 1 || Math.abs(dh) > 1) {
        camCur.current.x += dw / 2;
        camCur.current.y += dh / 2;
        camTarget.current.x += dw / 2;
        camTarget.current.y += dh / 2;
      }
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(container);

    const ctx = canvas.getContext('2d');
    if (!ctx) return () => ro.disconnect();

    let rafId = 0;
    let dashOffset = 0;

    // Pre-build index map for fast edge lookup
    const nodeIdxMap = new Map<string, number>();
    const rebuildIndexMap = (list: SimNode[]) => {
      nodeIdxMap.clear();
      for (let i = 0; i < list.length; i++) nodeIdxMap.set(list[i].id, i);
    };

    const loop = () => {
      const allNodes = simNodesRef.current;
      const iso = isolatedIdRef.current;
      const p = paramsRef.current;

      // Determine active visible node subset
      let activeNodes: SimNode[];
      let activeSet: Set<string> | null = null;
      if (iso) {
        activeSet = new Set<string>([iso]);
        topology.adjMap.get(iso)?.forEach((nb) => activeSet!.add(nb));
        activeNodes = allNodes.filter((n) => activeSet!.has(n.id));
      } else if (animProgressRef.current < 0.999) {
        const count = Math.max(1, Math.ceil(topology.orderedIdsByTime.length * animProgressRef.current));
        activeSet = new Set(topology.orderedIdsByTime.slice(0, count).map((x) => x.id));
        activeNodes = allNodes.filter((n) => activeSet!.has(n.id));
      } else {
        activeNodes = allNodes;
      }

      // 1. Force simulation step (spacious, collision-free, ultra-smooth)
      const alpha = alphaRef.current;
      const draggingId = dragNodeRef.current?.id ?? null;
      if (alpha > 0.003 || draggingId) {
        const effAlpha = Math.max(alpha, draggingId ? 0.24 : 0);
        rebuildIndexMap(activeNodes);
        const len = activeNodes.length;
        const repulseStrength = (iso ? 1200 : 880) * p.repelForce;
        const minLabelGap = iso ? 82 : 52;

        // Repulsion + explicit label-spacing collision push
        for (let i = 0; i < len; i++) {
          const a = activeNodes[i];
          for (let j = i + 1; j < len; j++) {
            const b = activeNodes[j];
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            let distSq = dx * dx + dy * dy;
            if (distSq < 9) {
              const ang = ((i * 7 + j * 13) % 360) * (Math.PI / 180);
              dx = Math.cos(ang) * 4;
              dy = Math.sin(ang) * 4;
              distSq = 16;
            }
            if (distSq > 300000) continue; // fast spatial cutoff (~547px)
            const dist = Math.sqrt(distSq);
            const hubMul =
              a.kind === 'folder' && b.kind === 'folder'
                ? 2.8
                : a.kind === 'folder' || b.kind === 'folder'
                ? 1.6
                : 1.15;

            let force = Math.min(9, ((repulseStrength * hubMul) / distSq) * effAlpha);

            // Hard soft-collision boundary so dragged clusters NEVER pile up on top of each other!
            const minDist = (a.r + b.r) * p.nodeScale + minLabelGap;
            if (dist < minDist) {
              force += ((minDist - dist) / minDist) * 2.4 * effAlpha;
            }

            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            a.vx -= fx;
            a.vy -= fy;
            b.vx += fx;
            b.vy += fy;
          }
        }

        // Spring edges (generous radius proportional to folder degree so 17+ docs never clump!)
        for (let i = 0; i < topology.edges.length; i++) {
          const e = topology.edges[i];
          const ia = nodeIdxMap.get(e.from);
          const ib = nodeIdxMap.get(e.to);
          if (ia === undefined || ib === undefined) continue;
          const a = activeNodes[ia];
          const b = activeNodes[ib];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const maxDeg = Math.max(a.degree, b.degree);
          const degSpread = e.kind === 'folder' ? Math.sqrt(maxDeg) * 28 : 0;
          const ideal = iso
            ? Math.max(175, p.linkDistance * 1.2 + degSpread * 0.6)
            : e.kind === 'folder'
            ? Math.max(p.linkDistance * 0.9, 92 + degSpread)
            : e.kind === 'link'
            ? p.linkDistance * 1.15
            : p.linkDistance * 1.3;
          const k = (e.kind === 'folder' ? 0.04 : 0.022) * effAlpha;
          const force = (dist - ideal) * k;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          a.vx += fx;
          a.vy += fy;
          b.vx -= fx;
          b.vy -= fy;
        }

        // Gentle gravity + viscous damping
        const grav = (iso ? 0.002 : 0.006 * p.centerForce) * effAlpha;
        for (let i = 0; i < len; i++) {
          const n = activeNodes[i];
          if (n.id === draggingId || n.pinned || (iso && n.id === iso)) {
            n.vx = 0;
            n.vy = 0;
            continue;
          }
          n.vx -= n.x * grav;
          n.vy -= n.y * grav;
          n.vx *= 0.78;
          n.vy *= 0.78;
          const speed = Math.hypot(n.vx, n.vy);
          if (speed > 10) {
            n.vx = (n.vx / speed) * 10;
            n.vy = (n.vy / speed) * 10;
          }
          n.x += n.vx;
          n.y += n.vy;
        }

        alphaRef.current = Math.max(0.002, alpha * 0.982);
      }

      // 2. Smooth, calm camera easing
      const tg = camTarget.current;
      const cu = camCur.current;
      cu.x += (tg.x - cu.x) * 0.11;
      cu.y += (tg.y - cu.y) * 0.11;
      cu.k += (tg.k - cu.k) * 0.11;

      // 3. Smooth hover & focus interpolation
      const focusId = hoveredIdRef.current ?? selectedIdRef.current;
      for (let i = 0; i < activeNodes.length; i++) {
        const n = activeNodes[i];
        const goal = focusId === n.id ? 1 : 0;
        n.hv += (goal - n.hv) * 0.12;
      }

      // Gentle, slow flowing dash speed (calm & fluid instead of frantic)
      dashOffset = (dashOffset - 0.2) % 26;
      const pulsePhase = 0.5 + 0.5 * Math.sin(performance.now() * 0.0024);

      // 4. Canvas Rendering (Crisp, hardware-accelerated 60fps!)
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Solid background (eliminates any black resize flash!)
      ctx.fillStyle = p.isDark ? '#14171f' : '#f8f8f7';
      ctx.fillRect(0, 0, cssW, cssH);

      // Subtle dot grid aligned with camera pan/zoom
      const gridStep = 28 * cu.k;
      if (gridStep >= 10) {
        const ox = ((cu.x % gridStep) + gridStep) % gridStep;
        const oy = ((cu.y % gridStep) + gridStep) % gridStep;
        ctx.fillStyle = p.isDark ? 'rgba(148,163,184,0.11)' : 'rgba(100,116,139,0.14)';
        for (let gx = ox; gx < cssW; gx += gridStep) {
          for (let gy = oy; gy < cssH; gy += gridStep) {
            ctx.fillRect(gx, gy, 1.3, 1.3);
          }
        }
      }

      // World transform
      ctx.translate(cu.x, cu.y);
      ctx.scale(cu.k, cu.k);

      // Build lookup for active nodes
      const nodeMap = new Map<string, SimNode>();
      for (let i = 0; i < activeNodes.length; i++) nodeMap.set(activeNodes[i].id, activeNodes[i]);

      let connectedSet: Set<string> | null = null;
      if (focusId && !iso) {
        connectedSet = new Set<string>([focusId]);
        topology.adjMap.get(focusId)?.forEach((nb) => connectedSet!.add(nb));
      }

      const qLower = p.query.trim().toLowerCase();

      // Smoothly interpolate every node's visibility opacity (no jarring snap/flicker!)
      for (let i = 0; i < activeNodes.length; i++) {
        const n = activeNodes[i];
        const matchQuery = !qLower || n.label.toLowerCase().includes(qLower);
        const isNeighbor = connectedSet ? connectedSet.has(n.id) : false;
        const isActive = (!connectedSet || isNeighbor) && matchQuery;
        const targetVis = isActive ? 1 : 0.16;
        n.vis += (targetVis - n.vis) * 0.14;
        if (Math.abs(targetVis - n.vis) < 0.004) n.vis = targetVis;
      }

      // Draw edges
      for (let i = 0; i < topology.edges.length; i++) {
        const e = topology.edges[i];
        const a = nodeMap.get(e.from);
        const b = nodeMap.get(e.to);
        if (!a || !b) continue;

        const isFocusEdge =
          iso !== null || (connectedSet !== null && connectedSet.has(e.from) && connectedSet.has(e.to));
        const pairVis = Math.min(a.vis, b.vis);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);

        if (isFocusEdge && (focusId || iso)) {
          ctx.strokeStyle = a.color;
          ctx.globalAlpha = (iso ? 0.58 : 0.78) * pairVis;
          ctx.lineWidth = (iso ? 1.45 : 1.7) / Math.max(0.55, Math.sqrt(cu.k));
          ctx.setLineDash([7, 6]);
          ctx.lineDashOffset = dashOffset;
        } else {
          ctx.strokeStyle =
            e.kind === 'link'
              ? '#c49b82'
              : e.kind === 'tag'
              ? '#7fa68f'
              : p.isDark
              ? '#475569'
              : '#cbd5e1';
          ctx.globalAlpha = 0.45 * pairVis;
          ctx.lineWidth = (e.kind === 'link' ? 1.4 : 0.9) / Math.max(0.55, Math.sqrt(cu.k));
          if (e.kind === 'tag') ctx.setLineDash([3, 3]);
        }
        ctx.stroke();

        // Optional arrowheads
        if (p.showArrows && pairVis > 0.35) {
          const angle = Math.atan2(b.y - a.y, b.x - a.x);
          const tipX = b.x - Math.cos(angle) * (b.r * p.nodeScale + 4);
          const tipY = b.y - Math.sin(angle) * (b.r * p.nodeScale + 4);
          const size = 6;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(tipX - size * Math.cos(angle - 0.45), tipY - size * Math.sin(angle - 0.45));
          ctx.lineTo(tipX - size * Math.cos(angle + 0.45), tipY - size * Math.sin(angle + 0.45));
          ctx.closePath();
          ctx.fillStyle = ctx.strokeStyle;
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw nodes & crisp labels
      for (let i = 0; i < activeNodes.length; i++) {
        const n = activeNodes[i];
        const matchQuery = !qLower || n.label.toLowerCase().includes(qLower);
        const isFocused = focusId === n.id || iso === n.id;
        const isNeighbor = connectedSet ? connectedSet.has(n.id) : false;
        const isSelected = selectedIdRef.current === n.id || iso === n.id;
        const radius = (n.r + 2.4 * n.hv) * p.nodeScale * (1 + 0.1 * n.hv);

        ctx.save();
        ctx.globalAlpha = n.vis;

        // Soft breathing halo on hover/focus/selected/isolated center
        if (n.hv > 0.04 || isSelected) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, radius + 5.5 + pulsePhase * 2.2, 0, Math.PI * 2);
          ctx.fillStyle = n.color;
          ctx.globalAlpha = n.vis * (0.17 + pulsePhase * 0.05) * Math.max(n.hv, isSelected ? 0.9 : 0);
          ctx.fill();
          ctx.globalAlpha = n.vis;
        }

        // Main circle
        ctx.beginPath();
        ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = n.color;
        ctx.fill();

        // Crisp inner separator ring (never a harsh black outline!)
        ctx.lineWidth = isSelected ? 2.2 : n.kind === 'folder' ? 2 : 1.3;
        ctx.strokeStyle = p.isDark ? '#14171f' : '#ffffff';
        ctx.stroke();

        // Refined outer accent ring in the node's own color when selected / isolated
        if (isSelected) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, radius + 3.2, 0, Math.PI * 2);
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = n.color;
          ctx.globalAlpha = n.vis * 0.88;
          ctx.stroke();
          ctx.globalAlpha = n.vis;
        }

        // Labels (always visible in isolated mode, on folders, hovered/connected, or zoomed in)
        const showLabel =
          iso !== null ||
          n.kind === 'folder' ||
          isFocused ||
          isNeighbor ||
          (qLower.length > 0 && matchQuery) ||
          (n.degree >= 6 && cu.k >= 0.5) ||
          cu.k >= p.labelThreshold;

        if (showLabel) {
          const text = n.label.length > 16 ? `${n.label.slice(0, 16)}…` : n.label;
          const fontSize = n.kind === 'folder' || iso === n.id ? 12 : 10.5;
          const uiFont =
            getComputedStyle(document.documentElement).getPropertyValue('--app-ui-font').trim() ||
            '"PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.font = `${n.kind === 'folder' || isFocused ? 600 : 400} ${fontSize}px ${uiFont}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 3.2;
          ctx.strokeStyle = p.isDark ? 'rgba(20,23,31,0.92)' : 'rgba(248,248,247,0.94)';
          ctx.strokeText(text, n.x, n.y + radius + 5);
          ctx.fillStyle = p.isDark ? '#e2e8f0' : '#334155';
          ctx.fillText(text, n.x, n.y + radius + 5);
        }

        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      if (hoverDwellTimerRef.current !== null) {
        window.clearTimeout(hoverDwellTimerRef.current);
        hoverDwellTimerRef.current = null;
      }
    };
  }, [topology]);

  // Fast canvas coordinate hit-testing
  const hitTestNode = (clientX: number, clientY: number): SimNode | null => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const cu = camCur.current;
    const wx = (clientX - rect.left - cu.x) / cu.k;
    const wy = (clientY - rect.top - cu.y) / cu.k;

    const iso = isolatedIdRef.current;
    const allowed = iso
      ? new Set<string>([iso, ...(topology.adjMap.get(iso) ?? [])])
      : null;

    const nodes = simNodesRef.current;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      if (allowed && !allowed.has(n.id)) continue;
      const hitR = Math.max(n.r * paramsRef.current.nodeScale + 7, 13 / Math.max(0.5, cu.k));
      const dx = wx - n.x;
      const dy = wy - n.y;
      if (dx * dx + dy * dy <= hitR * hitR) {
        return n;
      }
    }
    return null;
  };

  const zoomBy = (factor: number) => {
    const box = containerRef.current;
    const tg = camTarget.current;
    const k2 = Math.min(2.8, Math.max(0.22, tg.k * factor));
    const cx = (box?.clientWidth ?? 800) / 2;
    const cy = (box?.clientHeight ?? 600) / 2;
    tg.x = cx - (cx - tg.x) * (k2 / tg.k);
    tg.y = cy - (cy - tg.y) * (k2 / tg.k);
    tg.k = k2;
    userMovedRef.current = true;
  };

  const selectedNode = useMemo(
    () => (selectedId ? topology.nodes.find((n) => n.id === selectedId) ?? null : null),
    [selectedId, topology.nodes]
  );

  const isolatedNode = useMemo(
    () => (isolatedId ? topology.nodes.find((n) => n.id === isolatedId) ?? null : null),
    [isolatedId, topology.nodes]
  );

  const visibleCount = isolatedId
    ? 1 + (topology.adjMap.get(isolatedId)?.size ?? 0)
    : animProgress >= 0.999
    ? topology.nodes.length
    : Math.max(1, Math.ceil(topology.orderedIdsByTime.length * animProgress));

  const currentEvoDate = useMemo(() => {
    const item = topology.orderedIdsByTime[Math.min(topology.orderedIdsByTime.length - 1, visibleCount - 1)];
    if (!item?.createdAt) return '';
    const d = new Date(item.createdAt);
    return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, [topology.orderedIdsByTime, visibleCount]);

  const lastTouchTimeRef = useRef(0);

  // Native non-passive touch pan & pinch-zoom for mobile/tablet graph canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let gesture:
      | {
          mode: 'pan';
          startX: number;
          startY: number;
          px: number;
          py: number;
          moved: boolean;
        }
      | {
          mode: 'pinch';
          startDist: number;
          startK: number;
          startMidX: number;
          startMidY: number;
          px: number;
          py: number;
        }
      | null = null;

    const beginPinch = (t1: Touch, t2: Touch) => {
      const rect = canvas.getBoundingClientRect();
      const startDist = Math.max(10, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
      const startMidX = (t1.clientX + t2.clientX) / 2 - rect.left;
      const startMidY = (t1.clientY + t2.clientY) / 2 - rect.top;
      userMovedRef.current = true;
      camTarget.current = { ...camCur.current };
      gesture = {
        mode: 'pinch',
        startDist,
        startK: camCur.current.k,
        startMidX,
        startMidY,
        px: camCur.current.x,
        py: camCur.current.y,
      };
    };

    const onTouchStart = (e: TouchEvent) => {
      lastTouchTimeRef.current = Date.now();
      if (e.touches.length >= 2) {
        if (e.cancelable) e.preventDefault();
        beginPinch(e.touches[0], e.touches[1]);
        return;
      }
      if (e.touches.length === 1) {
        const t = e.touches[0];
        userMovedRef.current = true;
        camTarget.current = { ...camCur.current };
        gesture = {
          mode: 'pan',
          startX: t.clientX,
          startY: t.clientY,
          px: camCur.current.x,
          py: camCur.current.y,
          moved: false,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!gesture) return;
      lastTouchTimeRef.current = Date.now();
      if (e.touches.length >= 2) {
        if (e.cancelable) e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        if (gesture.mode !== 'pinch') {
          beginPinch(t1, t2);
          return;
        }
        const rect = canvas.getBoundingClientRect();
        const dist = Math.max(10, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
        const curMidX = (t1.clientX + t2.clientX) / 2 - rect.left;
        const curMidY = (t1.clientY + t2.clientY) / 2 - rect.top;
        const nextK = Math.min(2.8, Math.max(0.22, gesture.startK * (dist / gesture.startDist)));
        const ratio = nextK / gesture.startK;
        const nx = curMidX - (gesture.startMidX - gesture.px) * ratio;
        const ny = curMidY - (gesture.startMidY - gesture.py) * ratio;
        camCur.current = { x: nx, y: ny, k: nextK };
        camTarget.current = { x: nx, y: ny, k: nextK };
        return;
      }
      if (e.touches.length === 1 && gesture.mode === 'pan') {
        const t = e.touches[0];
        const dx = t.clientX - gesture.startX;
        const dy = t.clientY - gesture.startY;
        if (!gesture.moved && Math.hypot(dx, dy) < 5) return;
        gesture.moved = true;
        if (e.cancelable) e.preventDefault();
        const nx = gesture.px + dx;
        const ny = gesture.py + dy;
        camCur.current.x = nx;
        camCur.current.y = ny;
        camTarget.current.x = nx;
        camTarget.current.y = ny;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      lastTouchTimeRef.current = Date.now();
      if (e.touches.length >= 2) {
        beginPinch(e.touches[0], e.touches[1]);
        return;
      }
      if (e.touches.length === 1) {
        const t = e.touches[0];
        gesture = {
          mode: 'pan',
          startX: t.clientX,
          startY: t.clientY,
          px: camCur.current.x,
          py: camCur.current.y,
          moved: true,
        };
        return;
      }
      if (gesture && gesture.mode === 'pan' && !gesture.moved) {
        const hit = hitTestNode(gesture.startX, gesture.startY);
        setSelectedId(hit?.id ?? null);
      }
      gesture = null;
    };

    const onGesture = (e: Event) => {
      if (e.cancelable) e.preventDefault();
    };

    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', onTouchEnd, { passive: false });
    canvas.addEventListener('gesturestart', onGesture, { passive: false });
    canvas.addEventListener('gesturechange', onGesture, { passive: false });
    return () => {
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchEnd);
      canvas.removeEventListener('gesturestart', onGesture);
      canvas.removeEventListener('gesturechange', onGesture);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative flex-1 h-full overflow-hidden bg-[#f8f8f7] dark:bg-[#14171f] select-none animate-fade-slide"
    >
      {/* Hardware-Accelerated 60fps Canvas */}
      <canvas
        ref={canvasRef}
        style={{ touchAction: 'none' }}
        className={`block w-full h-full touch-none ${
          cursorMode === 'grabbing' ? 'cursor-grabbing' : cursorMode === 'pointer' ? 'cursor-pointer' : 'cursor-grab'
        }`}
        onWheel={(e) => {
          const rect = containerRef.current?.getBoundingClientRect();
          if (!rect) return;
          const tg = camTarget.current;
          const k2 = Math.min(2.8, Math.max(0.22, tg.k * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          tg.x = mx - (mx - tg.x) * (k2 / tg.k);
          tg.y = my - (my - tg.y) * (k2 / tg.k);
          tg.k = k2;
          userMovedRef.current = true;
        }}
        onMouseDown={(e) => {
          if (Date.now() - lastTouchTimeRef.current < 650) return;
          if (e.button !== 0 && e.button !== 1) return;
          const hit = e.button === 0 ? hitTestNode(e.clientX, e.clientY) : null;
          if (hit) {
            dragNodeRef.current = { id: hit.id, moved: false, startX: e.clientX, startY: e.clientY };
            setCursorMode('grabbing');
            return;
          }
          userMovedRef.current = true;
          camTarget.current = { ...camCur.current };
          panningRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            px: camCur.current.x,
            py: camCur.current.y,
          };
          setCursorMode('grabbing');
        }}
        onMouseMove={(e) => {
          if (dragNodeRef.current && containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            const cu = camCur.current;
            const wx = (e.clientX - rect.left - cu.x) / cu.k;
            const wy = (e.clientY - rect.top - cu.y) / cu.k;
            const node = simNodesRef.current.find((n) => n.id === dragNodeRef.current?.id);
            if (node) {
              if (Math.hypot(e.clientX - dragNodeRef.current.startX, e.clientY - dragNodeRef.current.startY) > 3) {
                dragNodeRef.current.moved = true;
                node.pinned = true;
              }
              node.x = wx;
              node.y = wy;
              node.vx = 0;
              node.vy = 0;
              alphaRef.current = Math.max(alphaRef.current, 0.25);
            }
            return;
          }
          if (panningRef.current) {
            const nx = panningRef.current.px + (e.clientX - panningRef.current.startX);
            const ny = panningRef.current.py + (e.clientY - panningRef.current.startY);
            camCur.current.x = nx;
            camCur.current.y = ny;
            camTarget.current.x = nx;
            camTarget.current.y = ny;
            return;
          }
          const hit = hitTestNode(e.clientX, e.clientY);
          const nextRawId = hit?.id ?? null;
          setCursorMode(hit ? 'pointer' : 'grab');
          if (nextRawId !== hoveredRawIdRef.current) {
            hoveredRawIdRef.current = nextRawId;
            if (hoverDwellTimerRef.current !== null) {
              window.clearTimeout(hoverDwellTimerRef.current);
              hoverDwellTimerRef.current = null;
            }
            if (!nextRawId) {
              hoveredIdRef.current = null;
            } else {
              // 500ms dwell intent before highlighting/dimming graph so passing the cursor never flickers
              hoverDwellTimerRef.current = window.setTimeout(() => {
                hoverDwellTimerRef.current = null;
                if (hoveredRawIdRef.current === nextRawId && !dragNodeRef.current && !panningRef.current) {
                  hoveredIdRef.current = nextRawId;
                }
              }, 500);
            }
          }
        }}
        onMouseUp={(e) => {
          if (dragNodeRef.current) {
            const wasMoved = dragNodeRef.current.moved;
            const id = dragNodeRef.current.id;
            dragNodeRef.current = null;
            if (!wasMoved) setSelectedId(id);
          } else if (panningRef.current) {
            const dist = Math.hypot(
              e.clientX - panningRef.current.startX,
              e.clientY - panningRef.current.startY
            );
            panningRef.current = null;
            if (dist < 4) setSelectedId(null);
          }
          const hit = hitTestNode(e.clientX, e.clientY);
          setCursorMode(hit ? 'pointer' : 'grab');
        }}
        onMouseLeave={() => {
          dragNodeRef.current = null;
          panningRef.current = null;
          hoveredRawIdRef.current = null;
          hoveredIdRef.current = null;
          if (hoverDwellTimerRef.current !== null) {
            window.clearTimeout(hoverDwellTimerRef.current);
            hoverDwellTimerRef.current = null;
          }
          setCursorMode('grab');
        }}
        onDoubleClick={(e) => {
          const hit = hitTestNode(e.clientX, e.clientY);
          if (hit) {
            enterIsolateView(hit.id);
          } else if (isolatedIdRef.current) {
            exitIsolateView();
          }
        }}
      />

      {/* Top Floating Bar */}
      <div className="absolute top-4 left-5 right-5 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur px-4 py-2 shadow-sm">
          <div className="text-sm font-bold text-slate-800 dark:text-slate-100">知识关系图谱</div>
          <div className="text-[11px] text-slate-400">
            {visibleCount} 个节点 · 单击选中详情 · 双击节点单独查看连线 · 拖拽平滑分散
          </div>
        </div>

        {/* Isolated Single-Node Banner */}
        {isolatedNode && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-[#d6e0ea] dark:border-slate-700 bg-[#eef3f8]/95 dark:bg-slate-800/95 backdrop-blur px-3.5 py-1.5 shadow-sm text-xs animate-pop">
            <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: isolatedNode.color }} />
            <span className="font-semibold text-[#3f5973] dark:text-slate-100 max-w-[180px] truncate">
              {isolatedNode.label}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {isolatedNode.degree} 条关系
            </span>
            <button
              type="button"
              onClick={exitIsolateView}
              className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100"
            >
              <ArrowLeft className="size-3" /> 返回完整图谱 (Esc)
            </button>
          </div>
        )}

        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur px-2.5 py-1.5 shadow-sm text-xs">
          <select
            value={filterFolderId}
            onChange={(e) => setFilterFolderId(e.target.value)}
            className="bg-slate-100 dark:bg-slate-800 rounded-lg px-2 py-1 text-xs outline-none cursor-pointer text-slate-700 dark:text-slate-200"
          >
            <option value="all">全部文件夹</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                📁 {f.name}
              </option>
            ))}
          </select>

          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索高亮..."
              className="w-28 bg-slate-100 dark:bg-slate-800 rounded-lg pl-7 pr-2 py-1 text-xs outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (isolatedId) exitIsolateView();
              if (animPlaying) {
                setAnimPlaying(false);
              } else {
                setAnimProgress(0.02);
                setAnimPlaying(true);
              }
            }}
            title="播放笔记成长演进动画"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
              animPlaying
                ? 'bg-[#f1eef6] dark:bg-[#2a2636] text-[#63567a] dark:text-[#bfb5d4]'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {animPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            演进动画
          </button>

          <button
            type="button"
            onClick={() => setLayoutSeed((s) => s + 1)}
            title="重新分散整理布局"
            className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-600 dark:text-slate-300"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => zoomBy(1 / 1.3)} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => zoomBy(1.3)} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              userMovedRef.current = false;
              if (isolatedId) {
                const sub = simNodesRef.current.filter(
                  (n) => n.id === isolatedId || topology.adjMap.get(isolatedId)?.has(n.id)
                );
                fitNodes(sub);
              } else {
                fitNodes();
              }
            }}
            title="自适应居中"
            className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            title="图谱显示与物理力学设置"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
              settingsOpen
                ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> 设置
          </button>
        </div>
      </div>

      {/* Collapsible Graph Settings Panel */}
      {settingsOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-18 right-5 z-30 w-72 rounded-2xl border border-slate-200/95 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 shadow-2xl space-y-3 animate-pop"
        >
          <div className="flex items-center justify-between px-1">
            <span className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-100">图谱设置</span>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/75 dark:border-slate-700/60 p-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-700 dark:text-slate-200">
              <span className="w-1 h-3.5 rounded-full bg-[var(--ui-accent)]" />
              <span>过滤器</span>
            </div>
            <label className="flex items-center justify-between cursor-pointer text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">
              <span>显示文件夹聚类节点</span>
              <input
                type="checkbox"
                checked={showFolders}
                onChange={(e) => setShowFolders(e.target.checked)}
                className="w-3.5 h-3.5 accent-[var(--ui-accent)] rounded cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">
              <span>显示 #标签 共现连线</span>
              <input
                type="checkbox"
                checked={showTagEdges}
                onChange={(e) => setShowTagEdges(e.target.checked)}
                className="w-3.5 h-3.5 accent-[var(--ui-accent)] rounded cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">
              <span>隐藏孤立无连接笔记</span>
              <input
                type="checkbox"
                checked={hideOrphans}
                onChange={(e) => setHideOrphans(e.target.checked)}
                className="w-3.5 h-3.5 accent-[var(--ui-accent)] rounded cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">
              <span>连线方向箭头</span>
              <input
                type="checkbox"
                checked={showArrows}
                onChange={(e) => setShowArrows(e.target.checked)}
                className="w-3.5 h-3.5 accent-[var(--ui-accent)] rounded cursor-pointer"
              />
            </label>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/75 dark:border-slate-700/60 p-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-700 dark:text-slate-200">
              <span className="w-1 h-3.5 rounded-full bg-[var(--ui-accent)]" />
              <span>显示与分散力学</span>
            </div>
            <div>
              <div className="flex justify-between text-[12px] font-medium text-slate-700 dark:text-slate-200 mb-1">
                <span>节点大小</span>
                <span className="font-mono text-[11.5px] text-slate-500 dark:text-slate-400">{Math.round(nodeScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.6}
                step={0.1}
                value={nodeScale}
                onChange={(e) => setNodeScale(Number(e.target.value))}
                className="w-full accent-[var(--ui-accent)]"
              />
            </div>
            <div>
              <div className="flex justify-between text-[12px] font-medium text-slate-700 dark:text-slate-200 mb-1">
                <span>文字显现阈值</span>
                <span className="font-mono text-[11.5px] text-slate-500 dark:text-slate-400">{Math.round(labelThreshold * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.35}
                max={1.4}
                step={0.05}
                value={labelThreshold}
                onChange={(e) => setLabelThreshold(Number(e.target.value))}
                className="w-full accent-[var(--ui-accent)]"
              />
            </div>
            <div>
              <div className="flex justify-between text-[12px] font-medium text-slate-700 dark:text-slate-200 mb-1">
                <span>节点分散斥力</span>
                <span className="font-mono text-[11.5px] text-slate-500 dark:text-slate-400">{repelForce.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.2}
                step={0.1}
                value={repelForce}
                onChange={(e) => setRepelForce(Number(e.target.value))}
                className="w-full accent-[var(--ui-accent)]"
              />
            </div>
            <div>
              <div className="flex justify-between text-[12px] font-medium text-slate-700 dark:text-slate-200 mb-1">
                <span>连线距离</span>
                <span className="font-mono text-[11.5px] text-slate-500 dark:text-slate-400">{linkDistance}px</span>
              </div>
              <input
                type="range"
                min={80}
                max={260}
                step={10}
                value={linkDistance}
                onChange={(e) => setLinkDistance(Number(e.target.value))}
                className="w-full accent-[var(--ui-accent)]"
              />
            </div>
            <div>
              <div className="flex justify-between text-[12px] font-medium text-slate-700 dark:text-slate-200 mb-1">
                <span>向心引力</span>
                <span className="font-mono text-[11.5px] text-slate-500 dark:text-slate-400">{centerForce.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.8}
                step={0.05}
                value={centerForce}
                onChange={(e) => setCenterForce(Number(e.target.value))}
                className="w-full accent-[var(--ui-accent)]"
              />
            </div>
          </div>
        </div>
      )}

      {/* Selected Node Floating Inspector Card */}
      {selectedNode && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-5 right-5 z-30 w-72 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur p-4 shadow-2xl text-xs space-y-2.5 animate-pop"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: selectedNode.color }}
              />
              <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                {selectedNode.label}
              </span>
            </div>
            <button type="button" onClick={() => setSelectedId(null)} className="text-slate-400">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              {selectedNode.kind === 'folder' ? <Folder className="w-3 h-3" /> : <FileText className="w-3 h-3" />}
              {selectedNode.kind === 'folder' ? '文件夹枢纽' : selectedNode.folderName || '根目录文档'}
            </span>
            <span>· {selectedNode.degree} 条关联</span>
          </div>

          {selectedNode.snippet && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
              {selectedNode.snippet}
            </p>
          )}

          <div className="flex flex-col gap-1.5 pt-1">
            <button
              type="button"
              onClick={() =>
                isolatedId === selectedNode.id ? exitIsolateView() : enterIsolateView(selectedNode.id)
              }
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#eef3f8] dark:bg-slate-800 text-[#476482] dark:text-slate-200 border border-[#dce6f0] dark:border-slate-700 py-1.5 font-medium hover:bg-[#e3ecf5] dark:hover:bg-slate-700"
            >
              <Focus className="w-3.5 h-3.5" />
              {isolatedId === selectedNode.id ? '返回完整关系图谱' : '单独查看此节点连线（双击）'}
            </button>

            <div className="flex items-center gap-2">
              {selectedNode.kind === 'doc' && selectedNode.docId ? (
                <>
                  <button
                    type="button"
                    onClick={() => setSidePreviewDocId(selectedNode.docId!)}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-slate-200/90 dark:bg-slate-700 text-slate-900 dark:text-white py-1.5 font-medium hover:bg-slate-300 dark:hover:bg-slate-600"
                  >
                    <PanelRightOpen className="w-3.5 h-3.5" /> 侧边栏编辑
                  </button>
                  <button
                    type="button"
                    onClick={() => selectDocument(selectedNode.docId!)}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> 全屏打开
                  </button>
                </>
              ) : selectedNode.folderId ? (
                <button
                  type="button"
                  onClick={() => setSidebarFilter(selectedNode.folderId!)}
                  className="w-full inline-flex items-center justify-center gap-1 rounded-xl bg-slate-200/90 dark:bg-slate-700 text-slate-900 dark:text-white py-1.5 font-medium hover:bg-slate-300 dark:hover:bg-slate-600"
                >
                  <Folder className="w-3.5 h-3.5" /> 进入该文件夹
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Time-lapse progress scrubber */}
      {(animPlaying || animProgress < 1) && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-5 left-5 z-20 flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 backdrop-blur px-3 py-1.5 text-[11px]"
        >
          <span className="text-slate-500">演进进度</span>
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.01}
            value={animProgress}
            onChange={(e) => {
              setAnimPlaying(false);
              setAnimProgress(Number(e.target.value));
            }}
            className="w-32 accent-slate-600"
          />
          <span className="tabular-nums text-slate-500 dark:text-slate-300 font-medium">
            {currentEvoDate ? `${currentEvoDate} · ` : ''}
            {visibleCount}/{topology.nodes.length}
          </span>
          <span className="tabular-nums text-slate-400">{Math.round(animProgress * 100)}%</span>
        </div>
      )}
    </div>
  );
};
