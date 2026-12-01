import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Kanban,
  GanttChart,
  Calendar as CalendarIcon,
  Plus,
  Link2,
  ExternalLink,
  X,
  ChevronLeft,
  ChevronRight,
  Palette,
  PanelRightOpen,
  Trash2,
  GripVertical,
  Pencil,
  Columns3,
} from 'lucide-react';
import { DocumentItem } from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { ThemedSelect } from './ThemedSelect';
import { createNode } from '../utils/tree';
import { computePopupPosition, MORANDI_KANBAN_SWATCHES } from '../utils/colors';
import { getChineseDayMeta } from '../utils/chineseCalendar';

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return formatDate(d);
}

function diffDays(a: string, b: string): number {
  const da = new Date(a + 'T00:00:00').getTime();
  const db = new Date(b + 'T00:00:00').getTime();
  return Math.round((db - da) / 86400_000);
}

export const ProjectBoardView: React.FC = () => {
  const {
    documents,
    kanbanColumns,
    viewMemory,
    updateViewMemory,
    sidePreviewDocId,
    aiAssistantOpen,
    addKanbanColumn,
    updateKanbanColumn,
    deleteKanbanColumn,
    reorderKanbanColumns,
    createDocument,
    updateDocumentPatch,
    renameDocument,
    softDeleteDocument,
    selectDocument,
    setSidePreviewDocId,
  } = useWorkspaceStore();

  const rightInset = sidePreviewDocId || aiAssistantOpen ? 460 : 0;
  const boardRootRef = useRef<HTMLDivElement>(null);
  const [boardWidth, setBoardWidth] = useState<number>(0);
  useEffect(() => {
    const el = boardRootRef.current;
    if (!el) return;
    const update = () => setBoardWidth(el.clientWidth);
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => update());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const isCompactBoard = boardWidth > 0 ? boardWidth < 780 : rightInset > 0;
  const isUltraNarrowBoard = boardWidth > 0 ? boardWidth < 540 : false;

  const subView = viewMemory.kanbanSubView;
  const setSubView = (next: 'kanban' | 'timeline' | 'calendar') =>
    updateViewMemory({ kanbanSubView: next });

  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkSearch, setLinkSearch] = useState('');

  // Quick-add card inside column (stays in Kanban)
  const [creatingCol, setCreatingCol] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');

  // Custom column creation / rename / color / reorder
  const [addingCol, setAddingCol] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [editingColText, setEditingColText] = useState('');
  const [colColorPickerId, setColColorPickerId] = useState<string | null>(null);
  const [cardColorPickerId, setCardColorPickerId] = useState<string | null>(null);
  const [draggingColId, setDraggingColId] = useState<string | null>(null);
  // Persisted per-column card ordering so pointer drag supports both cross-column and in-column placement
  const [kanbanCardOrder, setKanbanCardOrder] = useState<Record<string, string[]>>(() => {
    try {
      const raw = localStorage.getItem('suiji-kanban-card-order-v1');
      return raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('suiji-kanban-card-order-v1', JSON.stringify(kanbanCardOrder));
    } catch {
      // ignore storage quota
    }
  }, [kanbanCardOrder]);

  // Pointer-based live Kanban card drag (feels like Timeline: pick up the actual block & open an interactive slot!)
  const [kanbanCardDrag, setKanbanCardDrag] = useState<{
    docId: string;
    sourceColId: string;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
    moved: boolean;
    targetColId: string;
    insertIndex: number;
  } | null>(null);
  const kanbanCardDragRef = useRef(kanbanCardDrag);
  kanbanCardDragRef.current = kanbanCardDrag;

  // Pointer-based Calendar event drag (replaces flaky HTML5 button DnD)
  const [calEventDrag, setCalEventDrag] = useState<{
    docId: string;
    title: string;
    color: string;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    offsetX: number;
    offsetY: number;
    width: number;
    moved: boolean;
    targetDateStr: string | null;
  } | null>(null);
  const calEventDragRef = useRef(calEventDrag);
  calEventDragRef.current = calEventDrag;

  // Timeline state + left-click drag on date header to shift dates smoothly!
  const timelineScrollRef = useRef<HTMLDivElement>(null);
  const [anchorDate, setAnchorDate] = useState(() => addDays(formatDate(new Date()), -4));
  const totalDays = 36;
  // 时间轴可调：列宽（每天像素）与行高（每条板块/文档行高度），可在工具条里增减
  const [dayWidth, setDayWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem('suiji-timeline-day-width'));
    return Number.isFinite(saved) && saved >= 32 && saved <= 96 ? saved : 48;
  });
  const [rowHeight, setRowHeight] = useState<number>(() => {
    const saved = Number(localStorage.getItem('suiji-timeline-row-height'));
    return Number.isFinite(saved) && saved >= 40 && saved <= 120 ? saved : 56;
  });
  useEffect(() => {
    localStorage.setItem('suiji-timeline-day-width', String(dayWidth));
  }, [dayWidth]);
  useEffect(() => {
    localStorage.setItem('suiji-timeline-row-height', String(rowHeight));
  }, [rowHeight]);
  const [headerDrag, setHeaderDrag] = useState<{ startX: number; origAnchor: string } | null>(null);
  const [panState, setPanState] = useState<{
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);

  // Timeline left-side quick add topic (syncs directly into chosen Kanban column!)
  const [timelineAddOpen, setTimelineAddOpen] = useState(false);
  const [timelineAddTitle, setTimelineAddTitle] = useState('');
  const [timelineAddColId, setTimelineAddColId] = useState<string>(kanbanColumns[0]?.id ?? 'idea');

  const [dragBar, setDragBar] = useState<{
    kind: 'doc' | 'block';
    docId: string;
    blockId?: string;
    mode: 'move' | 'resize-left' | 'resize-right';
    startX: number;
    origStart: string;
    origEnd: string;
    label?: string;
    color?: string;
    width?: number;
    grabOffsetX?: number;
    grabOffsetY?: number;
  } | null>(null);
  const [dragGhostPos, setDragGhostPos] = useState<{ x: number; y: number } | null>(null);
  const [previewDates, setPreviewDates] = useState<
    Record<string, { start: string; end: string; targetDocId?: string }>
  >({});
  const [editingBarId, setEditingBarId] = useState<string | null>(null);
  const [editingBarText, setEditingBarText] = useState('');
  const [editingBlockKey, setEditingBlockKey] = useState<string | null>(null);
  const [editingBlockText, setEditingBlockText] = useState('');
  const [timelineCustomColOpen, setTimelineCustomColOpen] = useState(false);
  const [timelineCustomColName, setTimelineCustomColName] = useState('');
  const [colorPickerId, setColorPickerId] = useState<string | null>(null);
  const dragMovedRef = useRef(false);
  const previewDatesRef = useRef(previewDates);
  previewDatesRef.current = previewDates;

  // Continuous vertical calendar state (-4 months .. +11 months)
  const calendarScrollRef = useRef<HTMLDivElement>(null);
  const currentMonthRef = useRef<HTMLDivElement>(null);
  const [monthRange, setMonthRange] = useState({ start: -3, end: 9 });
  const [hoveredDocId, setHoveredDocId] = useState<string | null>(null);
  const [hoveredDateStr, setHoveredDateStr] = useState<string | null>(null);
  const [dragOverDateStr, setDragOverDateStr] = useState<string | null>(null);

  // Calendar lower bound: January 2018
  const CAL_MIN_YEAR = 2018;
  const monthsFromNow = (year: number, month: number) => {
    const n = new Date();
    return (year - n.getFullYear()) * 12 + (month - 1 - n.getMonth());
  };
  const minMonthOffset = monthsFromNow(CAL_MIN_YEAR, 1);
  const [jumpTarget, setJumpTarget] = useState<string | null>(null);
  const jumpToMonth = (year: number, month: number) => {
    const off = monthsFromNow(year, month);
    setMonthRange((r) => ({
      start: Math.max(minMonthOffset, Math.min(r.start, off - 1)),
      end: Math.max(r.end, off + 2),
    }));
    setJumpTarget(`cal-month-${year}-${month}`);
  };
  useEffect(() => {
    if (!jumpTarget) return;
    const t = setTimeout(() => {
      document.getElementById(jumpTarget)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      setJumpTarget(null);
    }, 40);
    return () => clearTimeout(t);
  }, [jumpTarget, monthRange]);

  // Scroll to current month when entering vertical calendar
  useEffect(() => {
    if (subView === 'calendar') {
      const timer = setTimeout(() => {
        currentMonthRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior });
      }, 30);
      return () => clearTimeout(timer);
    }
  }, [subView]);

  // Unified Portal Context Menu (Kanban empty canvas, Timeline cells/bars, Calendar cells/events)
  const [ctxMenu, setCtxMenu] = useState<{
    kind: 'kanban-bg' | 'schedule';
    x: number;
    y: number;
    dateStr?: string;
    docId?: string;
  } | null>(null);

  const [quickDateCreate, setQuickDateCreate] = useState<{ dateStr: string; title: string; colId: string } | null>(
    null
  );
  // Daily task block modal (create / edit / custom-color any daily block inside a project row!)
  const [blockModal, setBlockModal] = useState<{
    docId: string;
    blockId?: string;
    title: string;
    startDate: string;
    spanDays: number;
    color: string;
  } | null>(null);
  const [cellRowCtx, setCellRowCtx] = useState<{
    x: number;
    y: number;
    docId: string;
    dateStr: string;
    blockId?: string;
  } | null>(null);
  const [timelineLeftW, setTimelineLeftW] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 132 : 188
  );
  const [resizingLeftCol, setResizingLeftCol] = useState(false);

  const startResizeTimelineLeft = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = timelineLeftW;
    setResizingLeftCol(true);
    const onMove = (ev: PointerEvent) => {
      const next = Math.min(340, Math.max(96, Math.round(startW + (ev.clientX - startX))));
      setTimelineLeftW(next);
    };
    const onUp = () => {
      setResizingLeftCol(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const saveTimelineBlock = () => {
    if (!blockModal || !blockModal.title.trim()) {
      setBlockModal(null);
      return;
    }
    const targetDoc = documents.find((d) => d.id === blockModal.docId);
    if (!targetDoc) {
      setBlockModal(null);
      return;
    }
    const existing = targetDoc.timelineBlocks ?? [];
    const endDate = addDays(blockModal.startDate, Math.max(0, blockModal.spanDays - 1));
    const nextBlocks = blockModal.blockId
      ? existing.map((b) =>
          b.id === blockModal.blockId
            ? { ...b, title: blockModal.title.trim(), startDate: blockModal.startDate, endDate, color: blockModal.color }
            : b
        )
      : [
          ...existing,
          {
            id: `tb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: blockModal.title.trim(),
            startDate: blockModal.startDate,
            endDate,
            color: blockModal.color,
          },
        ];
    updateDocumentPatch(targetDoc.id, { timelineBlocks: nextBlocks });
    setBlockModal(null);
  };

  const deleteTimelineBlock = (docId: string, blockId: string) => {
    const targetDoc = documents.find((d) => d.id === docId);
    if (!targetDoc) return;
    updateDocumentPatch(docId, {
      timelineBlocks: (targetDoc.timelineBlocks ?? []).filter((b) => b.id !== blockId),
    });
  };

  const activeDocs = useMemo(() => documents.filter((d) => !d.deleted), [documents]);
  const validColIds = useMemo(() => new Set(kanbanColumns.map((c) => c.id)), [kanbanColumns]);
  const projectDocs = useMemo(
    () => activeDocs.filter((d) => d.projectStatus && d.projectStatus !== 'none' && validColIds.has(d.projectStatus)),
    [activeDocs, validColIds]
  );
  const unlinkedDocs = useMemo(
    () =>
      activeDocs.filter(
        (d) =>
          (!d.projectStatus || d.projectStatus === 'none' || !validColIds.has(d.projectStatus)) &&
          (!linkSearch.trim() || d.title.toLowerCase().includes(linkSearch.trim().toLowerCase()))
      ),
    [activeDocs, validColIds, linkSearch]
  );

  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    // Re-read the system clock: at local midnight, on focus and every minute
    const refresh = () => setNowTick(Date.now());
    const id = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const todayStr = formatDate(new Date(nowTick));

  const commitQuickAdd = (status: string) => {
    const cleanTitle = newTitle.trim();
    if (!cleanTitle) {
      setCreatingCol(null);
      setNewSummary('');
      return;
    }
    const start = todayStr;
    const end = addDays(todayStr, 3);
    const colColor = kanbanColumns.find((c) => c.id === status)?.color ?? MORANDI_KANBAN_SWATCHES[1];
    const summaryText = newSummary.trim();
    createDocument(
      cleanTitle,
      null,
      {
        projectStatus: status,
        startDate: start,
        endDate: end,
        timelineColor: colColor,
        summary: summaryText || undefined,
        nodes: summaryText ? [createNode(summaryText)] : [createNode('')],
      },
      false
    );
    setNewTitle('');
    setNewSummary('');
    setCreatingCol(null);
  };

  const commitTimelineAdd = () => {
    const clean = timelineAddTitle.trim();
    if (!clean) {
      setTimelineAddOpen(false);
      return;
    }
    const targetCol = kanbanColumns.find((c) => c.id === timelineAddColId) ?? kanbanColumns[0];
    createDocument(
      clean,
      null,
      {
        projectStatus: targetCol?.id ?? 'idea',
        startDate: todayStr,
        endDate: addDays(todayStr, 3),
        timelineColor: targetCol?.color ?? MORANDI_KANBAN_SWATCHES[1],
        nodes: [createNode('')],
      },
      false
    );
    setTimelineAddTitle('');
    setTimelineAddOpen(false);
  };

  const commitQuickDateCreate = () => {
    if (!quickDateCreate || !quickDateCreate.title.trim()) {
      setQuickDateCreate(null);
      return;
    }
    const col = kanbanColumns.find((c) => c.id === quickDateCreate.colId) ?? kanbanColumns[0];
    createDocument(
      quickDateCreate.title.trim(),
      null,
      {
        projectStatus: col?.id ?? 'idea',
        startDate: quickDateCreate.dateStr,
        endDate: quickDateCreate.dateStr,
        timelineColor: col?.color ?? MORANDI_KANBAN_SWATCHES[1],
        nodes: [createNode('')],
      },
      false
    );
    setQuickDateCreate(null);
  };

  const commitAddColumn = () => {
    if (newColName.trim()) {
      addKanbanColumn(
        newColName.trim(),
        MORANDI_KANBAN_SWATCHES[kanbanColumns.length % MORANDI_KANBAN_SWATCHES.length]
      );
    }
    setNewColName('');
    setAddingCol(false);
  };

  const linkExistingDoc = (doc: DocumentItem) => {
    const firstCol = kanbanColumns[0];
    if (!firstCol) return;
    updateDocumentPatch(doc.id, {
      projectStatus: firstCol.id,
      startDate: doc.startDate ?? todayStr,
      endDate: doc.endDate ?? addDays(todayStr, 3),
      timelineColor: doc.timelineColor ?? firstCol.color,
    });
  };

  const timelineDays = useMemo(() => {
    return Array.from({ length: totalDays }, (_, i) => {
      const ds = addDays(anchorDate, i);
      const d = new Date(ds + 'T00:00:00');
      const cn = getChineseDayMeta(d.getFullYear(), d.getMonth() + 1, d.getDate());
      return {
        dateStr: ds,
        year: d.getFullYear(),
        day: d.getDate(),
        month: d.getMonth() + 1,
        weekday: ['日', '一', '二', '三', '四', '五', '六'][d.getDay()],
        isWeekend: d.getDay() === 0 || d.getDay() === 6,
        isToday: ds === todayStr,
        cn,
      };
    });
  }, [anchorDate, todayStr]);

  // Build continuous vertical calendar months list
  const verticalMonths = useMemo(() => {
    const now = new Date(`${todayStr}T00:00:00`);
    const list: {
      offset: number;
      year: number;
      month: number;
      label: string;
      isCurrent: boolean;
      cells: {
        dateStr: string;
        day: number;
        inMonth: boolean;
        isWeekend: boolean;
        cn: ReturnType<typeof getChineseDayMeta>;
      }[];
    }[] = [];

    for (let off = monthRange.start; off <= monthRange.end; off++) {
      const first = new Date(now.getFullYear(), now.getMonth() + off, 1);
      const startWeekday = first.getDay();
      const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
      const cells: typeof list[number]['cells'] = [];

      for (let i = 0; i < startWeekday; i++) {
        const d = new Date(first.getFullYear(), first.getMonth(), i - startWeekday + 1);
        cells.push({
          dateStr: formatDate(d),
          day: d.getDate(),
          inMonth: false,
          isWeekend: d.getDay() === 0 || d.getDay() === 6,
          cn: getChineseDayMeta(d.getFullYear(), d.getMonth() + 1, d.getDate()),
        });
      }
      for (let d = 1; d <= daysInMonth; d++) {
        const dt = new Date(first.getFullYear(), first.getMonth(), d);
        cells.push({
          dateStr: formatDate(dt),
          day: d,
          inMonth: true,
          isWeekend: dt.getDay() === 0 || dt.getDay() === 6,
          cn: getChineseDayMeta(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()),
        });
      }
      while (cells.length % 7 !== 0) {
        const idx = cells.length - startWeekday - daysInMonth + 1;
        const dt = new Date(first.getFullYear(), first.getMonth() + 1, idx);
        cells.push({
          dateStr: formatDate(dt),
          day: dt.getDate(),
          inMonth: false,
          isWeekend: dt.getDay() === 0 || dt.getDay() === 6,
          cn: getChineseDayMeta(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()),
        });
      }

      list.push({
        offset: off,
        year: first.getFullYear(),
        month: first.getMonth() + 1,
        label: `${first.getFullYear()} 年 ${first.getMonth() + 1} 月`,
        isCurrent: off === 0,
        cells,
      });
    }
    return list;
  }, [monthRange, todayStr]);

  // Window-level drag listeners so fast dragging or moving outside the container NEVER glitches or drops!
  useEffect(() => {
    if (!headerDrag && !panState && !dragBar) return;

    const onWinMove = (e: MouseEvent) => {
      if (headerDrag) {
        const dx = e.clientX - headerDrag.startX;
        const shiftDays = -Math.round(dx / dayWidth);
        setAnchorDate(addDays(headerDrag.origAnchor, shiftDays));
        return;
      }

      if (panState && timelineScrollRef.current) {
        const dx = e.clientX - panState.startX;
        const dy = e.clientY - panState.startY;
        timelineScrollRef.current.scrollLeft = panState.scrollLeft - dx;
        timelineScrollRef.current.scrollTop = panState.scrollTop - dy;
        return;
      }

      if (dragBar) {
        const dx = e.clientX - dragBar.startX;
        if (Math.abs(dx) > 3) dragMovedRef.current = true;
        const deltaDays = Math.round(dx / dayWidth);

        let nextStart = dragBar.origStart;
        let nextEnd = dragBar.origEnd;
        if (dragBar.mode === 'move') {
          nextStart = addDays(dragBar.origStart, deltaDays);
          nextEnd = addDays(dragBar.origEnd, deltaDays);
        } else if (dragBar.mode === 'resize-right') {
          const candidate = addDays(dragBar.origEnd, deltaDays);
          nextEnd = diffDays(nextStart, candidate) >= 0 ? candidate : nextStart;
        } else if (dragBar.mode === 'resize-left') {
          const candidate = addDays(dragBar.origStart, deltaDays);
          nextStart = diffDays(candidate, nextEnd) >= 0 ? candidate : nextEnd;
        }

        // Cross-row drop detection for BOTH main project bars and daily task blocks when dragging vertically to another row
        let targetDocId: string | undefined = dragBar.docId;
        if (dragBar.mode === 'move') {
          setDragGhostPos({ x: e.clientX, y: e.clientY });
          const elUnder = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
          const rowEl = elUnder?.closest('[data-timeline-row-doc-id]') as HTMLElement | null;
          const hoveredId = rowEl?.getAttribute('data-timeline-row-doc-id');
          if (hoveredId) {
            targetDocId = hoveredId;
            if (hoveredId !== dragBar.docId) dragMovedRef.current = true;
          }
        }

        const key = dragBar.kind === 'block' && dragBar.blockId ? `blk:${dragBar.blockId}` : dragBar.docId;
        setPreviewDates({ [key]: { start: nextStart, end: nextEnd, targetDocId } });
      }
    };

    const onWinUp = () => {
      if (headerDrag) setHeaderDrag(null);
      if (panState) setPanState(null);
      if (dragBar) {
        const key = dragBar.kind === 'block' && dragBar.blockId ? `blk:${dragBar.blockId}` : dragBar.docId;
        const preview = previewDatesRef.current[key];
        if (preview && dragMovedRef.current) {
          if (dragBar.kind === 'doc') {
            const targetId = preview.targetDocId || dragBar.docId;
            if (targetId === dragBar.docId) {
              updateDocumentPatch(dragBar.docId, { startDate: preview.start, endDate: preview.end });
            } else {
              const allDocs = useWorkspaceStore.getState().documents;
              const srcDoc = allDocs.find((d) => d.id === dragBar.docId);
              const dstDoc = allDocs.find((d) => d.id === targetId);
              if (srcDoc && dstDoc) {
                const colColor =
                  srcDoc.timelineColor ||
                  useWorkspaceStore.getState().kanbanColumns.find((c) => c.id === srcDoc.projectStatus)?.color ||
                  MORANDI_KANBAN_SWATCHES[1];
                const movedBlock = {
                  id: `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
                  title: srcDoc.title || '未命名日程',
                  startDate: preview.start,
                  endDate: preview.end,
                  color: colColor,
                };
                // Explicitly clear with '' so the original row does NOT regenerate a duplicate fallback bar!
                updateDocumentPatch(srcDoc.id, { startDate: '', endDate: '' });
                updateDocumentPatch(dstDoc.id, {
                  timelineBlocks: [...(dstDoc.timelineBlocks ?? []), movedBlock],
                });
              }
            }
          } else if (dragBar.kind === 'block' && dragBar.blockId) {
            const srcDoc = useWorkspaceStore.getState().documents.find((d) => d.id === dragBar.docId);
            const targetId = preview.targetDocId || dragBar.docId;
            if (srcDoc) {
              const blk = (srcDoc.timelineBlocks ?? []).find((b) => b.id === dragBar.blockId);
              if (blk) {
                const updatedBlk = { ...blk, startDate: preview.start, endDate: preview.end };
                if (targetId === dragBar.docId) {
                  updateDocumentPatch(dragBar.docId, {
                    timelineBlocks: (srcDoc.timelineBlocks ?? []).map((b) =>
                      b.id === dragBar.blockId ? updatedBlk : b
                    ),
                  });
                } else {
                  const dstDoc = useWorkspaceStore.getState().documents.find((d) => d.id === targetId);
                  if (dstDoc) {
                    updateDocumentPatch(dragBar.docId, {
                      timelineBlocks: (srcDoc.timelineBlocks ?? []).filter((b) => b.id !== dragBar.blockId),
                    });
                    updateDocumentPatch(targetId, {
                      timelineBlocks: [...(dstDoc.timelineBlocks ?? []), updatedBlk],
                    });
                  }
                }
              }
            }
          }
        }
        setDragBar(null);
        setDragGhostPos(null);
        setPreviewDates({});
        dragMovedRef.current = false;
      }
    };

    window.addEventListener('mousemove', onWinMove);
    window.addEventListener('mouseup', onWinUp);
    return () => {
      window.removeEventListener('mousemove', onWinMove);
      window.removeEventListener('mouseup', onWinUp);
    };
  }, [headerDrag, panState, dragBar, dayWidth, updateDocumentPatch]);

  // Helper: get ordered cards in a Kanban column
  const getOrderedColumnItems = (colId: string) => {
    const raw = projectDocs.filter((d) => d.projectStatus === colId);
    const order = kanbanCardOrder[colId];
    if (!order || order.length === 0) return raw;
    const rank = new Map(order.map((id, idx) => [id, idx]));
    return [...raw].sort((a, b) => {
      const ra = rank.has(a.id) ? rank.get(a.id)! : 999999;
      const rb = rank.has(b.id) ? rank.get(b.id)! : 999999;
      return ra - rb;
    });
  };

  // Window-level pointer listeners for Kanban live-card dragging (pick up the actual card + open interactive slot)
  useEffect(() => {
    if (!kanbanCardDrag) return;
    const onMove = (e: PointerEvent) => {
      const cur = kanbanCardDragRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      const moved = cur.moved || dist > 5;
      if (!moved) return;

      // Hit-test Kanban columns by bounding rect (generous vertical tolerance below short columns)
      const colEls = Array.from(document.querySelectorAll<HTMLElement>('[data-kanban-col]'));
      let targetColId = cur.targetColId;
      let matchedColEl: HTMLElement | null = null;
      for (const el of colEls) {
        const r = el.getBoundingClientRect();
        if (e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 12 && e.clientY <= r.bottom + 80) {
          targetColId = el.getAttribute('data-kanban-col') || targetColId;
          matchedColEl = el;
          break;
        }
      }

      // Compute exact insertion index inside matched column
      let insertIndex = cur.insertIndex;
      if (matchedColEl) {
        const cardEls = Array.from(matchedColEl.querySelectorAll<HTMLElement>('[data-kanban-card]')).filter(
          (el) => el.getAttribute('data-kanban-card') !== cur.docId
        );
        let idx = cardEls.length;
        for (let i = 0; i < cardEls.length; i++) {
          const cr = cardEls[i].getBoundingClientRect();
          if (e.clientY < cr.top + cr.height / 2) {
            idx = i;
            break;
          }
        }
        insertIndex = idx;
      }

      setKanbanCardDrag((prev) =>
        prev
          ? {
              ...prev,
              curX: e.clientX,
              curY: e.clientY,
              moved: true,
              targetColId,
              insertIndex,
            }
          : null
      );
    };

    const onUp = () => {
      const cur = kanbanCardDragRef.current;
      if (cur && cur.moved && cur.targetColId) {
        const allDocs = useWorkspaceStore.getState().documents;
        const draggedDoc = allDocs.find((d) => d.id === cur.docId);
        if (draggedDoc) {
          if (draggedDoc.projectStatus !== cur.targetColId) {
            updateDocumentPatch(cur.docId, {
              projectStatus: cur.targetColId,
              startDate: draggedDoc.startDate ?? todayStr,
              endDate: draggedDoc.endDate ?? addDays(todayStr, 3),
            });
          }
          setKanbanCardOrder((prev) => {
            const next = { ...prev };
            // Remove from source column list
            const srcBase =
              prev[cur.sourceColId] ??
              allDocs
                .filter((d) => !d.deleted && d.projectStatus === cur.sourceColId)
                .map((d) => d.id);
            next[cur.sourceColId] = srcBase.filter((id) => id !== cur.docId);

            // Insert at exact index in target column list
            const dstBase =
              cur.targetColId === cur.sourceColId
                ? next[cur.sourceColId]
                : (
                    prev[cur.targetColId] ??
                    allDocs
                      .filter((d) => !d.deleted && d.projectStatus === cur.targetColId)
                      .map((d) => d.id)
                  ).filter((id) => id !== cur.docId);
            const clampedIdx = Math.max(0, Math.min(cur.insertIndex, dstBase.length));
            const nextDst = [...dstBase];
            nextDst.splice(clampedIdx, 0, cur.docId);
            next[cur.targetColId] = nextDst;
            return next;
          });
        }
      }
      setKanbanCardDrag(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [Boolean(kanbanCardDrag), todayStr, updateDocumentPatch]);

  // Window-level pointer listeners for Calendar event dragging (reliable across all dates!)
  useEffect(() => {
    if (!calEventDrag) return;
    const onMove = (e: PointerEvent) => {
      const cur = calEventDragRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      const moved = cur.moved || dist > 4;
      if (!moved) return;

      const elUnder = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const cellEl = elUnder?.closest('[data-cal-date]') as HTMLElement | null;
      const targetDateStr = cellEl?.getAttribute('data-cal-date') || null;
      setDragOverDateStr(targetDateStr);
      setCalEventDrag((prev) =>
        prev ? { ...prev, curX: e.clientX, curY: e.clientY, moved: true, targetDateStr } : null
      );
    };

    const onUp = () => {
      const cur = calEventDragRef.current;
      setDragOverDateStr(null);
      if (cur) {
        if (cur.moved && cur.targetDateStr) {
          const orig = useWorkspaceStore.getState().documents.find((d) => d.id === cur.docId);
          if (orig) {
            const origStart = orig.startDate || todayStr;
            const origEnd = orig.endDate || origStart;
            const span = Math.max(0, diffDays(origStart, origEnd));
            updateDocumentPatch(cur.docId, {
              startDate: cur.targetDateStr,
              endDate: addDays(cur.targetDateStr, span),
            });
          }
        } else if (!cur.moved) {
          setSidePreviewDocId(cur.docId);
        }
      }
      setCalEventDrag(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [Boolean(calEventDrag), todayStr, updateDocumentPatch, setSidePreviewDocId]);

  const openScheduleMenu = (e: React.MouseEvent, payload: { dateStr?: string; docId?: string }) => {
    e.preventDefault();
    e.stopPropagation();
    const pos = computePopupPosition(e.clientX, e.clientY, 224, payload.docId ? 310 : 120, 1, rightInset);
    setCtxMenu({ kind: 'schedule', x: pos.left, y: pos.top, ...payload });
  };

  const openKanbanBgMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const pos = computePopupPosition(e.clientX, e.clientY, 210, 150, 1, rightInset);
    setCtxMenu({ kind: 'kanban-bg', x: pos.left, y: pos.top });
  };

  const ctxDoc = ctxMenu?.docId ? documents.find((d) => d.id === ctxMenu.docId) ?? null : null;

  return (
    <div
      ref={boardRootRef}
      className="flex-1 h-full flex flex-col bg-white dark:bg-slate-900 overflow-hidden animate-fade-slide"
    >
      {/* Header */}
      <div className="px-4 sm:px-8 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50">内容项目看板与排期</h1>
          <p className="hidden sm:block text-xs text-slate-400 mt-0.5">
            看板自适应窗口上下滚动 · 右键空白处快速新建板块 · 时间轴可左键拖动日期与左侧加选题 · 日历上下滚动浏览
          </p>
        </div>

        <div className="w-full sm:w-auto flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-medium shrink-0">
            <button
              type="button"
              onClick={() => setSubView('kanban')}
              className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 ${
                subView === 'kanban'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" /> 看板
            </button>
            <button
              type="button"
              onClick={() => setSubView('timeline')}
              className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 ${
                subView === 'timeline'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              <GanttChart className="w-3.5 h-3.5" /> 时间轴
            </button>
            <button
              type="button"
              onClick={() => setSubView('calendar')}
              className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 ${
                subView === 'calendar'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" /> 日历
            </button>
          </div>

          <button
            type="button"
            onClick={() => setLinkModalOpen(true)}
            className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <Link2 className="w-3.5 h-3.5" /> 导入文档
          </button>

          <button
            type="button"
            onClick={() => setCreatingCol(kanbanColumns[0]?.id ?? null)}
            className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-xl bg-[var(--ui-accent)] text-white px-3 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold hover:opacity-90 shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" /> 新建选题
          </button>
        </div>
      </div>

      {/* 1. KANBAN VIEW (Responsive multi-row vertical grid + right-click context menu!) */}
      {subView === 'kanban' && (
        <div
          onContextMenu={openKanbanBgMenu}
          className="flex-1 overflow-y-auto overflow-x-hidden p-6"
        >
          <div
            className={`grid gap-4 items-start pb-20 ${
              isUltraNarrowBoard
                ? 'grid-cols-1'
                : isCompactBoard
                ? 'grid-cols-1 sm:grid-cols-2'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
            }`}
          >
            {kanbanColumns.map((col) => {
              const items = getOrderedColumnItems(col.id);
              const isEditingThisCol = editingColId === col.id;
              const isCardDropTarget = Boolean(kanbanCardDrag?.moved && kanbanCardDrag.targetColId === col.id);

              return (
                <div
                  key={col.id}
                  data-kanban-col={col.id}
                  onDragOver={(e) => {
                    if (draggingColId) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const draggedCol = e.dataTransfer.getData('application/x-mubu-kanban-col');
                    if (draggedCol && draggedCol !== col.id) {
                      reorderKanbanColumns(draggedCol, col.id);
                      setDraggingColId(null);
                    }
                  }}
                  style={{ borderTopColor: col.color }}
                  className={`flex flex-col rounded-2xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 border-t-4 p-3 shadow-xs transition-all duration-150 ${
                    draggingColId === col.id ? 'opacity-60 scale-[0.98]' : ''
                  } ${
                    isCardDropTarget
                      ? 'ring-2 ring-[var(--ui-accent)]/55 bg-[var(--ui-accent-soft)]/50 dark:bg-[var(--ui-accent-soft)]/25 shadow-md'
                      : ''
                  }`}
                >
                  {/* Column Header */}
                  <div
                    draggable
                    onDragStart={(e) => {
                      setDraggingColId(col.id);
                      e.dataTransfer.setData('application/x-mubu-kanban-col', col.id);
                    }}
                    onDragEnd={() => setDraggingColId(null)}
                    className="group/col relative flex items-center justify-between px-1 pb-2.5 cursor-grab active:cursor-grabbing"
                  >
                    {isEditingThisCol ? (
                      <input
                        autoFocus
                        value={editingColText}
                        onChange={(e) => setEditingColText(e.target.value)}
                        onBlur={() => {
                          if (editingColText.trim()) updateKanbanColumn(col.id, { label: editingColText.trim() });
                          setEditingColId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            if (editingColText.trim()) updateKanbanColumn(col.id, { label: editingColText.trim() });
                            setEditingColId(null);
                          }
                          if (e.key === 'Escape') setEditingColId(null);
                        }}
                        className="w-36 rounded border border-slate-400 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-xs font-bold outline-none"
                      />
                    ) : (
                      <div
                        onDoubleClick={() => {
                          setEditingColId(col.id);
                          setEditingColText(col.label);
                        }}
                        title="拖拽调整板块顺序 · 双击修改名称"
                        className="flex items-center gap-1.5 min-w-0"
                      >
                        <GripVertical className="w-3 h-3 text-slate-300 dark:text-slate-600 shrink-0" />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setColColorPickerId(colColorPickerId === col.id ? null : col.id);
                          }}
                          title="点击自定义板块颜色"
                          className="w-3 h-3 rounded-full shrink-0 ring-2 ring-black/5 hover:scale-125 transition"
                          style={{ backgroundColor: col.color }}
                        />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{col.label}</span>
                        <span className="rounded-full bg-slate-200/80 dark:bg-slate-800 px-1.5 text-[10px] font-semibold text-slate-500">
                          {items.length}
                        </span>
                      </div>
                    )}

                    {colColorPickerId === col.id && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute left-0 top-8 z-30 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 shadow-xl flex flex-wrap items-center gap-1.5 w-48 animate-pop"
                      >
                        {MORANDI_KANBAN_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => {
                              updateKanbanColumn(col.id, { color: hex });
                              setColColorPickerId(null);
                            }}
                            className="w-4 h-4 rounded-full border border-black/10 hover:scale-110 transition"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                        <label className="inline-flex items-center gap-1 text-[10px] text-slate-500 cursor-pointer ml-1">
                          <Palette className="w-3 h-3" />
                          <input
                            type="color"
                            value={col.color}
                            onChange={(e) => updateKanbanColumn(col.id, { color: e.target.value })}
                            className="sr-only"
                          />
                          自选
                        </label>
                      </div>
                    )}

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => setCreatingCol(col.id)}
                        title="在此板块添加选题"
                        className="p-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      {kanbanColumns.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteKanbanColumn(col.id)}
                          title="删除此板块（文档保留）"
                          className="opacity-0 group-hover/col:opacity-100 p-1 rounded-md hover:bg-red-100 text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quick inline create card */}
                  {creatingCol === col.id && (
                    <div
                      onBlur={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                          commitQuickAdd(col.id);
                        }
                      }}
                      className="mb-2.5 rounded-xl border border-slate-400 bg-white dark:bg-slate-900 p-2.5 shadow-sm space-y-1.5 animate-pop"
                    >
                      <input
                        autoFocus
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitQuickAdd(col.id);
                          }
                          if (e.key === 'Escape') {
                            setCreatingCol(null);
                            setNewTitle('');
                            setNewSummary('');
                          }
                        }}
                        placeholder="输入选题标题（回车确认）..."
                        className="w-full text-xs font-semibold bg-transparent outline-none text-slate-800 dark:text-slate-100"
                      />
                      <textarea
                        rows={2}
                        value={newSummary}
                        onChange={(e) => setNewSummary(e.target.value)}
                        placeholder="写点初步想法或要点（可选）..."
                        className="w-full resize-none text-[11px] bg-slate-50 dark:bg-slate-800/60 rounded-lg p-1.5 outline-none text-slate-600 dark:text-slate-300"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCreatingCol(null);
                            setNewTitle('');
                            setNewSummary('');
                          }}
                          className="px-2 py-0.5 text-[11px] text-slate-400"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={() => commitQuickAdd(col.id)}
                          className="rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white px-2.5 py-0.5 text-[11px] font-semibold"
                        >
                          添加
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Cards (smoothly animated collapsible drop slots so cards glide up & down!) */}
                  <div className="max-h-[560px] overflow-y-auto pr-0.5">
                    {(() => {
                      const visibleItems = kanbanCardDrag?.moved
                        ? items.filter((d) => d.id !== kanbanCardDrag.docId)
                        : items;
                      const showSlot = isCardDropTarget && kanbanCardDrag?.moved;
                      const slotIndex = showSlot
                        ? Math.max(0, Math.min(kanbanCardDrag!.insertIndex, visibleItems.length))
                        : -1;
                      const slotHeight = kanbanCardDrag ? Math.max(88, Math.min(180, kanbanCardDrag.height)) : 110;

                      const renderCollapsibleSlot = (idx: number) => {
                        const active = showSlot && slotIndex === idx;
                        const isEndSlot = idx === visibleItems.length;
                        return (
                          <div
                            key={`slot-${col.id}-${idx}`}
                            style={{
                              height: active ? slotHeight : 0,
                              marginTop: active && isEndSlot && visibleItems.length > 0 ? 10 : 0,
                              marginBottom: active && !isEndSlot ? 10 : 0,
                              opacity: active ? 1 : 0,
                              transition:
                                'height 240ms cubic-bezier(0.22, 1, 0.36, 1), margin-top 240ms cubic-bezier(0.22, 1, 0.36, 1), margin-bottom 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease',
                            }}
                            className="overflow-hidden pointer-events-none"
                          >
                            <div className="h-full w-full rounded-xl border-2 border-dashed border-[var(--ui-accent)]/60 bg-[var(--ui-accent-soft)]/55 flex items-center justify-center text-[11px] font-medium text-[var(--ui-accent-text)]">
                              松手放入「{col.label}」
                            </div>
                          </div>
                        );
                      };

                      const nodes: React.ReactNode[] = [];
                      visibleItems.forEach((doc, idx) => {
                        nodes.push(renderCollapsibleSlot(idx));
                        const cardAccent = doc.timelineColor || col.color;
                        const startVal = doc.startDate || todayStr;
                        const endVal = doc.endDate || addDays(startVal, 3);
                        nodes.push(
                          <div
                            key={doc.id}
                            data-kanban-card={doc.id}
                            onPointerDown={(e) => {
                              if (e.button !== 0) return;
                              const target = e.target as HTMLElement | null;
                              if (target?.closest('button, input, textarea, label, select, a')) return;
                              const r = e.currentTarget.getBoundingClientRect();
                              setKanbanCardDrag({
                                docId: doc.id,
                                sourceColId: col.id,
                                startX: e.clientX,
                                startY: e.clientY,
                                curX: e.clientX,
                                curY: e.clientY,
                                offsetX: e.clientX - r.left,
                                offsetY: e.clientY - r.top,
                                width: r.width,
                                height: r.height,
                                moved: false,
                                targetColId: col.id,
                                insertIndex: idx,
                              });
                            }}
                            onContextMenu={(e) => openScheduleMenu(e, { docId: doc.id })}
                            style={{ borderLeftColor: cardAccent }}
                            className={`card-interactive group relative ${idx < visibleItems.length - 1 ? 'mb-2.5' : ''} rounded-xl border border-slate-200/80 dark:border-slate-800 border-l-4 bg-white dark:bg-slate-900 p-3 shadow-xs cursor-grab active:cursor-grabbing overflow-hidden select-none transition-all duration-200`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCardColorPickerId(cardColorPickerId === doc.id ? null : doc.id);
                                  }}
                                  title="自定义卡片颜色"
                                  className="w-2.5 h-2.5 rounded-full shrink-0 hover:scale-125 transition"
                                  style={{ backgroundColor: cardAccent }}
                                />
                                <h3 className="text-[13px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                                  {doc.title || '无标题文档'}
                                </h3>
                              </div>
                              <button
                                type="button"
                                onClick={() => updateDocumentPatch(doc.id, { projectStatus: 'none' })}
                                title="移出看板（文档保留）"
                                className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-red-500"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {cardColorPickerId === doc.id && (
                              <div className="mt-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-1.5 flex flex-wrap items-center gap-1.5 animate-pop">
                                {MORANDI_KANBAN_SWATCHES.map((hex) => (
                                  <button
                                    key={hex}
                                    type="button"
                                    onClick={() => {
                                      updateDocumentPatch(doc.id, { timelineColor: hex });
                                      setCardColorPickerId(null);
                                    }}
                                    className="w-4 h-4 rounded-full border border-black/10"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                                <label className="inline-flex items-center gap-0.5 text-[10px] text-slate-500 cursor-pointer">
                                  <Palette className="w-3 h-3" />
                                  <input
                                    type="color"
                                    value={cardAccent}
                                    onChange={(e) => updateDocumentPatch(doc.id, { timelineColor: e.target.value })}
                                    className="sr-only"
                                  />
                                  自选
                                </label>
                              </div>
                            )}

                            <textarea
                              rows={2}
                              value={doc.summary ?? ''}
                              onChange={(e) => updateDocumentPatch(doc.id, { summary: e.target.value })}
                              placeholder="点击这里快速记录要点..."
                              className="mt-1.5 w-full resize-none bg-transparent text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600 select-text"
                            />

                            {/* Crisp non-clipping date range pills */}
                            <div className="mt-2 flex items-center gap-1.5 text-[10.5px] text-slate-600 dark:text-slate-300">
                              <label className="relative flex-1 min-w-0 inline-flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 px-1.5 py-1 cursor-pointer transition">
                                <span className="tabular-nums font-medium whitespace-nowrap">
                                  {startVal.replace(/-/g, '/')}
                                </span>
                                <input
                                  type="date"
                                  value={startVal}
                                  onClick={(e) => {
                                    try {
                                      (e.currentTarget as HTMLInputElement).showPicker?.();
                                    } catch {
                                      // ignore
                                    }
                                  }}
                                  onChange={(e) => updateDocumentPatch(doc.id, { startDate: e.target.value })}
                                  className="absolute inset-0 opacity-0 cursor-pointer"
                                />
                              </label>
                              <span className="shrink-0 text-slate-400 text-[10px]">→</span>
                              <label className="relative flex-1 min-w-0 inline-flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 px-1.5 py-1 cursor-pointer transition">
                                <span className="tabular-nums font-medium whitespace-nowrap">
                                  {endVal.replace(/-/g, '/')}
                                </span>
                                <input
                                  type="date"
                                  value={endVal}
                                  onClick={(e) => {
                                    try {
                                      (e.currentTarget as HTMLInputElement).showPicker?.();
                                    } catch {
                                      // ignore
                                    }
                                  }}
                                  onChange={(e) => updateDocumentPatch(doc.id, { endDate: e.target.value })}
                                  className="absolute inset-0 opacity-0 cursor-pointer"
                                />
                              </label>
                            </div>

                            <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                              <button
                                type="button"
                                onClick={() => setSidePreviewDocId(doc.id)}
                                className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 font-medium"
                              >
                                <PanelRightOpen className="w-3 h-3" /> 侧边栏编辑
                              </button>
                              <button
                                type="button"
                                onClick={() => selectDocument(doc.id)}
                                className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200 hover:underline"
                              >
                                详细编辑 <ExternalLink className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      });
                      nodes.push(renderCollapsibleSlot(visibleItems.length));
                      return nodes;
                    })()}
                  </div>
                </div>
              );
            })}

            {/* Add Custom Column Card */}
            <div>
              {addingCol ? (
                <div className="rounded-2xl border border-slate-400 bg-white dark:bg-slate-900 p-3 shadow-sm animate-pop">
                  <input
                    autoFocus
                    value={newColName}
                    onChange={(e) => setNewColName(e.target.value)}
                    onBlur={commitAddColumn}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitAddColumn();
                      if (e.key === 'Escape') {
                        setAddingCol(false);
                        setNewColName('');
                      }
                    }}
                    placeholder="新板块名称（如：待剪辑）..."
                    className="w-full text-xs bg-transparent outline-none text-slate-800 dark:text-slate-100"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingCol(true)}
                  className="w-full rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/30 py-5 text-xs font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> 自定义新增板块
                </button>
              )}
            </div>
          </div>

          {/* Floating live Kanban card following cursor via Portal */}
          {kanbanCardDrag?.moved &&
            (() => {
              const draggedDoc = documents.find((d) => d.id === kanbanCardDrag.docId);
              if (!draggedDoc) return null;
              const srcCol = kanbanColumns.find((c) => c.id === kanbanCardDrag.sourceColId);
              const cardAccent = draggedDoc.timelineColor || srcCol?.color || MORANDI_KANBAN_SWATCHES[1];
              const startVal = draggedDoc.startDate || todayStr;
              const endVal = draggedDoc.endDate || addDays(startVal, 3);
              return createPortal(
                <div
                  style={{
                    left: Math.round(kanbanCardDrag.curX - kanbanCardDrag.offsetX),
                    top: Math.round(kanbanCardDrag.curY - kanbanCardDrag.offsetY),
                    width: Math.round(kanbanCardDrag.width),
                    borderLeftColor: cardAccent,
                  }}
                  className="fixed z-[120] pointer-events-none rounded-xl border border-slate-200 dark:border-slate-700 border-l-4 bg-white dark:bg-slate-900 p-3 shadow-2xl ring-2 ring-[var(--ui-accent)]/60 scale-[1.02] rotate-[1deg]"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cardAccent }} />
                    <h3 className="text-[13px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {draggedDoc.title || '无标题文档'}
                    </h3>
                  </div>
                  {draggedDoc.summary ? (
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 line-clamp-2">
                      {draggedDoc.summary}
                    </p>
                  ) : (
                    <p className="mt-1.5 text-[11px] text-slate-300 dark:text-slate-600">点击这里快速记录要点...</p>
                  )}
                  <div className="mt-2 flex items-center gap-1.5 text-[10.5px] text-slate-600 dark:text-slate-300">
                    <span className="flex-1 text-center rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-1 tabular-nums font-medium">
                      {startVal.replace(/-/g, '/')}
                    </span>
                    <span className="text-slate-400 text-[10px]">→</span>
                    <span className="flex-1 text-center rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-1 tabular-nums font-medium">
                      {endVal.replace(/-/g, '/')}
                    </span>
                  </div>
                </div>,
                document.body
              );
            })()}
        </div>
      )}

      {/* 2. TIMELINE VIEW (Left-click drag date header + Left column inline add topic!) */}
      {subView === 'timeline' && (
        <div className="flex-1 flex flex-col overflow-hidden select-none">
          <div className="px-3 sm:px-6 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setAnchorDate(addDays(anchorDate, -30))}
                title="上一个月"
                className="shrink-0 whitespace-nowrap px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]"
              >
                « 上月
              </button>
              <button
                type="button"
                onClick={() => setAnchorDate(addDays(anchorDate, -7))}
                title="上一周"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] text-[var(--ui-accent-text)] font-semibold tabular-nums">
                {timelineDays[0]?.year}年 {timelineDays[0]?.month}月
                {timelineDays[timelineDays.length - 1]?.month !== timelineDays[0]?.month
                  ? ` — ${timelineDays[timelineDays.length - 1]?.year !== timelineDays[0]?.year ? `${timelineDays[timelineDays.length - 1]?.year}年 ` : ''}${timelineDays[timelineDays.length - 1]?.month}月`
                  : ''}
              </span>
              <button
                type="button"
                onClick={() => setAnchorDate(addDays(anchorDate, 7))}
                title="下一周"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setAnchorDate(addDays(todayStr, -4))}
                className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
              >
                回到今天
              </button>
              <button
                type="button"
                onClick={() => setAnchorDate(addDays(anchorDate, 30))}
                title="下一个月"
                className="shrink-0 whitespace-nowrap px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]"
              >
                下月 »
              </button>

              {/* 时间轴尺寸调节：列宽 / 行高 */}
              <div className="order-first shrink-0 flex items-center gap-0.5 pl-1.5 ml-0.5 border-l border-slate-200 dark:border-slate-700">
                <span className="text-[10px] text-slate-400 mr-0.5">列</span>
                <button
                  type="button"
                  onClick={() => setDayWidth((w) => Math.max(32, w - 8))}
                  title="时间轴列宽减小"
                  className="shrink-0 w-6 h-6 inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => setDayWidth((w) => Math.min(96, w + 8))}
                  title="时间轴列宽增大"
                  className="shrink-0 w-6 h-6 inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                >
                  +
                </button>
              </div>

              <div className="order-first shrink-0 flex items-center gap-0.5 pl-1.5">
                <span className="text-[10px] text-slate-400 mr-0.5">行</span>
                <button
                  type="button"
                  onClick={() => setRowHeight((h) => Math.max(40, h - 8))}
                  title="板块行高减小"
                  className="shrink-0 w-6 h-6 inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => setRowHeight((h) => Math.min(120, h + 8))}
                  title="板块行高增大"
                  className="shrink-0 w-6 h-6 inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                >
                  +
                </button>
              </div>
            </div>
            <span className="hidden lg:inline text-[11px] text-slate-400">
              右键任意日期格子可写入每日日程块并自定义颜色 · 左键按住日期栏可左右拖动
            </span>
          </div>

          <div
            ref={timelineScrollRef}
            onMouseDown={(e) => {
              if (e.button === 1) {
                e.preventDefault();
                const sc = timelineScrollRef.current;
                if (!sc) return;
                setPanState({
                  startX: e.clientX,
                  startY: e.clientY,
                  scrollLeft: sc.scrollLeft,
                  scrollTop: sc.scrollTop,
                });
              }
            }}
            className={`flex-1 overflow-auto ${panState || headerDrag ? 'cursor-grabbing' : ''}`}
          >
            <div style={{ width: timelineLeftW + totalDays * dayWidth }} className="min-h-full relative pb-28">
              {/* Sticky Date Header — Left-click & drag horizontally to move dates! */}
              <div className="sticky top-0 z-10 flex border-b border-slate-200 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur">
                <div
                  style={{ width: timelineLeftW }}
                  className="relative shrink-0 px-3 py-2 text-xs font-semibold text-slate-500 border-r border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1"
                >
                  <span className="truncate">项目 / 选题 ({projectDocs.length})</span>
                  <button
                    type="button"
                    onClick={() => setTimelineAddOpen(true)}
                    className="p-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0"
                    title="在左侧新增选题（自动同步到看板）"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  {/* Draggable Column Resize Handle */}
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    title="左右拖动调整左侧项目栏宽度"
                    onPointerDown={startResizeTimelineLeft}
                    className={`absolute top-0 right-0 bottom-0 w-2.5 -mr-1 cursor-col-resize z-20 flex items-center justify-center touch-none ${
                      resizingLeftCol ? 'bg-[var(--ui-accent)]/30' : 'hover:bg-[var(--ui-accent)]/20'
                    }`}
                  >
                    <div className="w-0.5 h-5 rounded-full bg-slate-300 dark:bg-slate-600" />
                  </div>
                </div>
                <div
                  onMouseDown={(e) => {
                    if (e.button === 0) {
                      e.preventDefault();
                      setHeaderDrag({ startX: e.clientX, origAnchor: anchorDate });
                    }
                  }}
                  title="鼠标左键按住左右拖动日期"
                  className="flex flex-col cursor-ew-resize"
                >
                  {/* Year & Month Band */}
                  <div className="flex border-b border-slate-200/70 dark:border-slate-800/80 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {(() => {
                      const groups: { key: string; label: string; count: number }[] = [];
                      for (const d of timelineDays) {
                        const key = `${d.year}-${d.month}`;
                        const last = groups[groups.length - 1];
                        if (last && last.key === key) last.count += 1;
                        else groups.push({ key, label: `${d.year}年 ${d.month}月`, count: 1 });
                      }
                      return groups.map((g) => (
                        <div
                          key={g.key}
                          style={{ width: g.count * dayWidth }}
                          className="shrink-0 px-2.5 py-1 border-r border-slate-200/80 dark:border-slate-800 truncate"
                        >
                          {g.label}
                        </div>
                      ));
                    })()}
                  </div>
                  {/* Day Cells */}
                  <div className="flex">
                    {timelineDays.map((d) => (
                      <div
                        key={d.dateStr}
                        style={{ width: dayWidth }}
                        onContextMenu={(e) => openScheduleMenu(e, { dateStr: d.dateStr })}
                        className={`shrink-0 py-1 text-center border-r border-slate-100 dark:border-slate-800/80 ${
                          d.isToday
                            ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white font-bold'
                            : d.isWeekend
                            ? 'bg-slate-100/60 dark:bg-slate-800/30 text-slate-400'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <div className="text-[10px] opacity-70">{d.weekday}</div>
                        <div className="text-xs leading-tight">{d.day === 1 ? `${d.month}/1` : d.day}</div>
                        {(d.cn.festival || d.cn.solarTerm) && (
                          <div className="text-[9px] truncate px-0.5 text-emerald-600 dark:text-emerald-400">
                            {d.cn.festival || d.cn.solarTerm}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {projectDocs.map((doc) => {
                const effStart = previewDates[doc.id]?.start ?? doc.startDate ?? todayStr;
                const effEnd = previewDates[doc.id]?.end ?? doc.endDate ?? addDays(effStart, 3);
                const offsetDays = diffDays(anchorDate, effStart);
                const spanDays = Math.max(1, diffDays(effStart, effEnd) + 1);
                const leftPx = offsetDays * dayWidth;
                const widthPx = spanDays * dayWidth - 6;
                const barColor =
                  doc.timelineColor ||
                  kanbanColumns.find((c) => c.id === doc.projectStatus)?.color ||
                  MORANDI_KANBAN_SWATCHES[1];

                const activeDragKey =
                  dragBar?.kind === 'block' && dragBar.blockId
                    ? `blk:${dragBar.blockId}`
                    : dragBar?.docId;
                const isCrossRowTarget =
                  Boolean(activeDragKey) &&
                  dragBar?.mode === 'move' &&
                  previewDates[activeDragKey!]?.targetDocId === doc.id &&
                  dragBar.docId !== doc.id;

                return (
                  <div
                    key={doc.id}
                    data-timeline-row-doc-id={doc.id}
                    style={{
                      height: rowHeight,
                      ...(isCrossRowTarget
                        ? { backgroundColor: 'color-mix(in srgb, var(--ui-accent) 22%, transparent)' }
                        : {}),
                    }}
                    className={`flex items-center border-b border-slate-100 dark:border-slate-800/80 transition-colors ${
                      isCrossRowTarget
                        ? 'ring-2 ring-inset ring-[var(--ui-accent)]'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                    }`}
                  >
                    <div
                      style={{ width: timelineLeftW }}
                      className="shrink-0 px-2.5 sm:px-3 h-full flex items-center justify-between gap-1.5 border-r border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80"
                    >
                      <button
                        type="button"
                        onClick={() => selectDocument(doc.id)}
                        className="truncate text-xs font-medium text-slate-700 dark:text-slate-200 hover:underline text-left flex-1"
                      >
                        {doc.title || '无标题文档'}
                      </button>
                      <div className="relative flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => setSidePreviewDocId(doc.id)}
                          title="侧边栏编辑"
                          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
                        >
                          <PanelRightOpen className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setColorPickerId(colorPickerId === doc.id ? null : doc.id)}
                          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
                        >
                          <Palette className="w-3.5 h-3.5" />
                        </button>
                        {colorPickerId === doc.id && (
                          <div className="absolute right-0 top-7 z-30 flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 shadow-xl w-44 animate-pop">
                            {MORANDI_KANBAN_SWATCHES.map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => {
                                  updateDocumentPatch(doc.id, { timelineColor: c });
                                  setColorPickerId(null);
                                }}
                                className="w-4 h-4 rounded-full border border-white shadow-xs"
                                style={{ backgroundColor: c }}
                              />
                            ))}
                            <label className="text-[10px] text-slate-500 cursor-pointer px-1">
                              自选
                              <input
                                type="color"
                                value={barColor}
                                onChange={(e) => updateDocumentPatch(doc.id, { timelineColor: e.target.value })}
                                className="sr-only"
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="relative flex-1 h-full overflow-hidden">
                      <div className="absolute inset-0 flex">
                        {timelineDays.map((d) => (
                          <div
                            key={d.dateStr}
                            style={{ width: dayWidth }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setCtxMenu(null);
                              setCellRowCtx({ x: e.clientX, y: e.clientY, docId: doc.id, dateStr: d.dateStr });
                            }}
                            title={`右键在 ${d.dateStr} 写入每日日程块`}
                            className={`shrink-0 h-full border-r border-slate-100/80 dark:border-slate-800/50 hover:bg-slate-100/60 dark:hover:bg-slate-800/40 transition-colors ${
                              d.isToday ? 'bg-slate-100/70 dark:bg-slate-800/40' : ''
                            }`}
                          />
                        ))}
                      </div>

                      {/* Custom Daily Task Blocks inside this project row — draggable, cross-row movable, resizable & double-click editable! */}
                      {(doc.timelineBlocks ?? []).map((blk) => {
                        const blkKey = `blk:${blk.id}`;
                        const blkPreview = previewDates[blkKey];
                        const bEffStart = blkPreview?.start ?? blk.startDate;
                        const bEffEnd = blkPreview?.end ?? blk.endDate;
                        const bOffset = diffDays(anchorDate, bEffStart);
                        const bSpan = Math.max(1, diffDays(bEffStart, bEffEnd) + 1);
                        const bLeft = bOffset * dayWidth + 3;
                        const bWidth = Math.max(44, bSpan * dayWidth - 6);
                        const isDraggingThis = dragBar?.kind === 'block' && dragBar.blockId === blk.id;
                        const isEditingThis = editingBlockKey === blkKey;
                        return (
                          <div
                            key={blk.id}
                            style={{
                              left: bLeft,
                              width: bWidth,
                              backgroundColor: blk.color || barColor,
                            }}
                            onMouseDown={(e) => {
                              if (e.button !== 0 || isEditingThis) return;
                              e.stopPropagation();
                              dragMovedRef.current = false;
                              const r = e.currentTarget.getBoundingClientRect();
                              setDragBar({
                                kind: 'block',
                                docId: doc.id,
                                blockId: blk.id,
                                mode: 'move',
                                startX: e.clientX,
                                origStart: bEffStart,
                                origEnd: bEffEnd,
                                label: `${blk.title}${bSpan > 1 ? ` (${bSpan}天)` : ''}`,
                                color: blk.color || barColor,
                                width: bWidth,
                                grabOffsetX: e.clientX - r.left,
                                grabOffsetY: e.clientY - r.top,
                              });
                              setDragGhostPos({ x: e.clientX, y: e.clientY });
                            }}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              setEditingBlockKey(blkKey);
                              setEditingBlockText(blk.title);
                            }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setCtxMenu(null);
                              setCellRowCtx({
                                x: e.clientX,
                                y: e.clientY,
                                docId: doc.id,
                                dateStr: blk.startDate,
                                blockId: blk.id,
                              });
                            }}
                            title={`${blk.title}（${bEffStart} ~ ${bEffEnd}，${bSpan}天）· 拖动移动/跨行 · 左右拉宽 · 双击改字 · 右键改色/删除`}
                            className={`absolute top-2.5 z-[6] h-9 rounded-xl text-white shadow-sm flex items-center px-3 cursor-grab active:cursor-grabbing hover:shadow-md hover:brightness-105 border border-white/25 transition-opacity duration-150 ${
                              isDraggingThis && dragBar?.mode === 'move' && dragGhostPos
                                ? 'opacity-25 scale-[0.98]'
                                : isDraggingThis
                                ? 'opacity-90 ring-2 ring-white/80 z-[15]'
                                : ''
                            }`}
                          >
                            {/* Left resize handle */}
                            <div
                              onMouseDown={(e) => {
                                if (e.button !== 0) return;
                                e.stopPropagation();
                                dragMovedRef.current = false;
                                setDragBar({
                                  kind: 'block',
                                  docId: doc.id,
                                  blockId: blk.id,
                                  mode: 'resize-left',
                                  startX: e.clientX,
                                  origStart: bEffStart,
                                  origEnd: bEffEnd,
                                });
                              }}
                              className="absolute left-0 top-0 bottom-0 w-2.5 cursor-ew-resize rounded-l-xl hover:bg-black/20"
                            />
                            {isEditingThis ? (
                              <input
                                autoFocus
                                value={editingBlockText}
                                onChange={(e) => setEditingBlockText(e.target.value)}
                                onMouseDown={(e) => e.stopPropagation()}
                                onBlur={() => {
                                  if (editingBlockText.trim()) {
                                    updateDocumentPatch(doc.id, {
                                      timelineBlocks: (doc.timelineBlocks ?? []).map((b) =>
                                        b.id === blk.id ? { ...b, title: editingBlockText.trim() } : b
                                      ),
                                    });
                                  }
                                  setEditingBlockKey(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    if (editingBlockText.trim()) {
                                      updateDocumentPatch(doc.id, {
                                        timelineBlocks: (doc.timelineBlocks ?? []).map((b) =>
                                          b.id === blk.id ? { ...b, title: editingBlockText.trim() } : b
                                        ),
                                      });
                                    }
                                    setEditingBlockKey(null);
                                  }
                                  if (e.key === 'Escape') setEditingBlockKey(null);
                                }}
                                className="w-full bg-white/95 text-slate-900 text-xs rounded px-1.5 py-0.5 outline-none"
                              />
                            ) : (
                              <span className="truncate text-xs font-medium">
                                {blk.title}
                                {bSpan > 1 ? ` (${bSpan}天)` : ''}
                              </span>
                            )}
                            {/* Right resize handle */}
                            <div
                              onMouseDown={(e) => {
                                if (e.button !== 0) return;
                                e.stopPropagation();
                                dragMovedRef.current = false;
                                setDragBar({
                                  kind: 'block',
                                  docId: doc.id,
                                  blockId: blk.id,
                                  mode: 'resize-right',
                                  startX: e.clientX,
                                  origStart: bEffStart,
                                  origEnd: bEffEnd,
                                });
                              }}
                              className="absolute right-0 top-0 bottom-0 w-2.5 cursor-ew-resize rounded-r-xl hover:bg-black/20"
                            />
                          </div>
                        );
                      })}

                      {doc.startDate !== '' && (
                      <div
                        style={{
                          left: leftPx + 3,
                          width: Math.max(44, widthPx),
                          backgroundColor: barColor,
                        }}
                        onContextMenu={(e) => openScheduleMenu(e, { docId: doc.id, dateStr: effStart })}
                        onMouseDown={(e) => {
                          if (e.button !== 0 || editingBarId === doc.id) return;
                          e.stopPropagation();
                          dragMovedRef.current = false;
                          const r = e.currentTarget.getBoundingClientRect();
                          setDragBar({
                            kind: 'doc',
                            docId: doc.id,
                            mode: 'move',
                            startX: e.clientX,
                            origStart: effStart,
                            origEnd: effEnd,
                            label: `${doc.title || '无标题文档'} (${spanDays}天)`,
                            color: barColor,
                            width: Math.max(44, widthPx),
                            grabOffsetX: e.clientX - r.left,
                            grabOffsetY: e.clientY - r.top,
                          });
                          setDragGhostPos({ x: e.clientX, y: e.clientY });
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setEditingBarId(doc.id);
                          setEditingBarText(doc.title);
                        }}
                        className={`absolute top-2.5 h-9 rounded-xl text-white shadow-sm flex items-center px-3 cursor-grab active:cursor-grabbing hover:shadow-md hover:brightness-105 transition-opacity duration-150 ${
                          dragBar?.kind === 'doc' && dragBar.docId === doc.id && dragBar.mode === 'move' && dragGhostPos
                            ? 'opacity-25 scale-[0.98]'
                            : ''
                        }`}
                      >
                        <div
                          onMouseDown={(e) => {
                            if (e.button !== 0) return;
                            e.stopPropagation();
                            dragMovedRef.current = false;
                            setDragBar({
                              kind: 'doc',
                              docId: doc.id,
                              mode: 'resize-left',
                              startX: e.clientX,
                              origStart: effStart,
                              origEnd: effEnd,
                            });
                          }}
                          className="absolute left-0 top-0 bottom-0 w-2.5 cursor-ew-resize rounded-l-xl hover:bg-black/20"
                        />

                        {editingBarId === doc.id ? (
                          <input
                            autoFocus
                            value={editingBarText}
                            onChange={(e) => setEditingBarText(e.target.value)}
                            onBlur={() => {
                              if (editingBarText.trim()) renameDocument(doc.id, editingBarText.trim());
                              setEditingBarId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                if (editingBarText.trim()) renameDocument(doc.id, editingBarText.trim());
                                setEditingBarId(null);
                              }
                              if (e.key === 'Escape') setEditingBarId(null);
                            }}
                            className="w-full bg-white/95 text-slate-900 text-xs rounded px-1.5 py-0.5 outline-none"
                          />
                        ) : (
                          <span className="truncate text-xs font-semibold">
                            {doc.title || '无标题文档'} ({spanDays}天)
                          </span>
                        )}

                        <div
                          onMouseDown={(e) => {
                            if (e.button !== 0) return;
                            e.stopPropagation();
                            dragMovedRef.current = false;
                            setDragBar({
                              kind: 'doc',
                              docId: doc.id,
                              mode: 'resize-right',
                              startX: e.clientX,
                              origStart: effStart,
                              origEnd: effEnd,
                            });
                          }}
                          className="absolute right-0 top-0 bottom-0 w-2.5 cursor-ew-resize rounded-r-xl hover:bg-black/20"
                        />
                      </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Silky 60fps floating dragged timeline block — Portaled to document.body so fixed coords NEVER drift inside transformed containers! */}
              {dragBar &&
                dragBar.mode === 'move' &&
                dragGhostPos &&
                createPortal(
                  <div
                    style={{
                      left: Math.round(dragGhostPos.x - (dragBar.grabOffsetX ?? 40)),
                      top: Math.round(dragGhostPos.y - (dragBar.grabOffsetY ?? 18)),
                      width: Math.max(64, dragBar.width ?? 120),
                      backgroundColor: dragBar.color || 'var(--ui-accent)',
                    }}
                    className="fixed z-[120] h-9 rounded-xl text-white px-3 flex items-center text-xs font-semibold shadow-2xl ring-2 ring-white/85 pointer-events-none"
                  >
                    <span className="truncate">{dragBar.label || '拖动日程块'}</span>
                  </div>,
                  document.body
                )}

              {/* Left-side Inline Add Topic Row (Auto-syncs to chosen Kanban Column!) */}
              <div className="flex min-h-[76px] border-b border-slate-100 dark:border-slate-800/60">
                <div
                  style={{ width: timelineLeftW }}
                  className="shrink-0 border-r border-slate-200 dark:border-slate-800 px-2.5 sm:px-3 py-2.5"
                >
                  {timelineAddOpen ? (
                    <div className="space-y-1.5 animate-pop">
                      <input
                        autoFocus
                        value={timelineAddTitle}
                        onChange={(e) => setTimelineAddTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitTimelineAdd();
                          if (e.key === 'Escape') setTimelineAddOpen(false);
                        }}
                        placeholder="输入新选题名称..."
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs outline-none"
                      />
                      <div className="flex items-center justify-between gap-1.5">
                        <select
                          value={timelineAddColId}
                          onChange={(e) => {
                            if (e.target.value === '__custom__') {
                              setTimelineCustomColOpen(true);
                              setTimelineCustomColName('');
                            } else {
                              setTimelineAddColId(e.target.value);
                            }
                          }}
                          className="flex-1 min-w-0 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-1.5 text-xs text-slate-700 dark:text-slate-200 outline-none"
                        >
                          {kanbanColumns.map((c) => (
                            <option key={c.id} value={c.id}>
                              板块：{c.label}
                            </option>
                          ))}
                          <option value="__custom__">+ 自定义新板块…</option>
                        </select>
                        <button
                          type="button"
                          onClick={commitTimelineAdd}
                          className="rounded-md bg-[var(--ui-accent)] text-white px-2.5 py-1.5 text-xs font-medium shrink-0 hover:opacity-90"
                        >
                          确定
                        </button>
                      </div>
                      {timelineCustomColOpen && (
                        <div className="flex items-center gap-1 pt-0.5 animate-pop">
                          <input
                            autoFocus
                            value={timelineCustomColName}
                            onChange={(e) => setTimelineCustomColName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && timelineCustomColName.trim()) {
                                const name = timelineCustomColName.trim();
                                addKanbanColumn(
                                  name,
                                  MORANDI_KANBAN_SWATCHES[kanbanColumns.length % MORANDI_KANBAN_SWATCHES.length]
                                );
                                setTimeout(() => {
                                  const cols = useWorkspaceStore.getState().kanbanColumns;
                                  const created = cols[cols.length - 1];
                                  if (created) setTimelineAddColId(created.id);
                                }, 0);
                                setTimelineCustomColOpen(false);
                                setTimelineCustomColName('');
                              }
                              if (e.key === 'Escape') setTimelineCustomColOpen(false);
                            }}
                            placeholder="新板块名（回车同步看板）"
                            className="flex-1 min-w-0 rounded-md border border-[var(--ui-accent-border)] bg-white dark:bg-slate-900 px-2 py-1 text-xs outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!timelineCustomColName.trim()) return;
                              const name = timelineCustomColName.trim();
                              addKanbanColumn(
                                name,
                                MORANDI_KANBAN_SWATCHES[kanbanColumns.length % MORANDI_KANBAN_SWATCHES.length]
                              );
                              setTimeout(() => {
                                const cols = useWorkspaceStore.getState().kanbanColumns;
                                const created = cols[cols.length - 1];
                                if (created) setTimelineAddColId(created.id);
                              }, 0);
                              setTimelineCustomColOpen(false);
                              setTimelineCustomColName('');
                            }}
                            className="rounded-md bg-slate-200 dark:bg-slate-700 px-2 py-1 text-xs font-medium shrink-0"
                          >
                            添加
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setTimelineAddColId(kanbanColumns[0]?.id ?? 'idea');
                        setTimelineAddOpen(true);
                      }}
                      className="w-full flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-2.5 py-2 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
                    >
                      <Plus className="w-3.5 h-3.5" /> 新增选题（同步看板）
                    </button>
                  )}
                </div>

                <div className="flex flex-1">
                  {timelineDays.map((d) => (
                    <div
                      key={d.dateStr}
                      style={{ width: dayWidth }}
                      onContextMenu={(e) => openScheduleMenu(e, { dateStr: d.dateStr })}
                      className="shrink-0 h-full border-r border-slate-100/60 dark:border-slate-800/40 hover:bg-slate-100/60 dark:hover:bg-slate-800/30 transition-colors"
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. CONTINUOUS VERTICAL SCROLL CALENDAR VIEW */}
      {subView === 'calendar' && (
        <div className="flex-1 flex flex-col overflow-hidden select-none">
          <div className="px-3 sm:px-6 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            {!isCompactBoard && (
              <span className="hidden xl:inline text-[11px] text-slate-400">
                上下滚动页面浏览全年日期 · 拖动日程卡片到其他日期改排期 · 右键日期新建或删除 · 含农历与二十四节气
              </span>
            )}
            <div className="flex flex-wrap items-center gap-1.5 w-full xl:w-auto">
              <button
                type="button"
                disabled={monthRange.start <= minMonthOffset}
                onClick={() => setMonthRange((r) => ({ ...r, start: Math.max(minMonthOffset, r.start - 6) }))}
                className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                {monthRange.start <= minMonthOffset ? '已到 2018 年 1 月' : '+ 加载更早月份'}
              </button>
              <select
                value=""
                onChange={(e) => {
                  if (!e.target.value) return;
                  const [y, m] = e.target.value.split('-').map(Number);
                  jumpToMonth(y, m);
                }}
                className="shrink-0 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="">跳转到…</option>
                {Array.from({ length: new Date().getFullYear() + 3 - CAL_MIN_YEAR + 1 }, (_, i) => new Date().getFullYear() + 3 - i).map((y) => (
                  <optgroup key={y} label={`${y} 年`}>
                    {Array.from({ length: 12 }, (_, k) => k + 1).map((mo) => (
                      <option key={mo} value={`${y}-${mo}`}>
                        {y} 年 {mo} 月
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  currentMonthRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
                }
                className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg bg-slate-200/90 dark:bg-slate-700 text-slate-900 dark:text-white font-semibold"
              >
                回到本月
              </button>
              <button
                type="button"
                onClick={() => setMonthRange((r) => ({ ...r, end: r.end + 3 }))}
                className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                + 加载更多月份
              </button>
            </div>
          </div>

          {/* Continuous Vertically Scrollable Months */}
          <div ref={calendarScrollRef} className="flex-1 overflow-y-auto px-2.5 sm:px-6 py-4 pb-28 space-y-6 sm:space-y-8">
            {verticalMonths.map((m) => (
              <div id={`cal-month-${m.year}-${m.month}`} key={`${m.year}-${m.month}`} ref={m.isCurrent ? currentMonthRef : undefined}>
                <div className="flex items-center gap-2 mb-2">
                  <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">{m.label}</h2>
                  {m.isCurrent && (
                    <span className="rounded-full bg-[var(--ui-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ui-accent-text)]">
                      本月
                    </span>
                  )}
                </div>

                {/* Compact Weekday Header — shown on mobile AND whenever the right sidebar squeezes the calendar! */}
                <div
                  className={`grid grid-cols-7 text-center text-[11px] font-medium text-slate-400 pb-1.5 ${
                    isCompactBoard ? '' : 'sm:hidden'
                  }`}
                >
                  {['日', '一', '二', '三', '四', '五', '六'].map((w, idx) => (
                    <span key={w} className={idx === 0 || idx === 6 ? 'text-rose-400' : ''}>
                      {w}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-7 border-t border-l border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                  {m.cells.map((cell) => {
                    const dayDocs = projectDocs.filter((d) => {
                      const s = d.startDate || formatDate(new Date(d.createdAt));
                      const e = d.endDate || s;
                      return cell.dateStr >= s && cell.dateStr <= e;
                    });
                    const isToday = cell.dateStr === todayStr;
                    const cellHoverKey = `${m.year}-${m.month}-${cell.dateStr}`;
                    const isHoveredCell = hoveredDateStr === cellHoverKey;
                    const hasHoveredEvent = hoveredDocId && dayDocs.some((d) => d.id === hoveredDocId);
                    const isDragTarget = dragOverDateStr === cell.dateStr;

                    return (
                      <div
                        key={`${m.month}-${cell.dateStr}`}
                        data-cal-date={cell.dateStr}
                        onMouseEnter={() => setHoveredDateStr(cellHoverKey)}
                        onMouseLeave={() => setHoveredDateStr((cur) => (cur === cellHoverKey ? null : cur))}
                        onContextMenu={(e) => openScheduleMenu(e, { dateStr: cell.dateStr })}
                        className={`group/cell min-w-0 overflow-hidden min-h-[78px] sm:min-h-[104px] p-1 sm:p-1.5 border-r border-b border-slate-200 dark:border-slate-800 transition-colors duration-150 flex flex-col ${
                          isDragTarget
                            ? 'bg-sky-50 dark:bg-sky-950/40 ring-2 ring-inset ring-sky-400'
                            : hasHoveredEvent
                            ? 'bg-amber-50/70 dark:bg-amber-950/25'
                            : isHoveredCell
                            ? 'bg-slate-100/80 dark:bg-slate-800/55'
                            : cell.inMonth
                            ? cell.isWeekend
                              ? 'bg-slate-50/50 dark:bg-slate-900/70'
                              : 'bg-white dark:bg-slate-900'
                            : 'bg-slate-50/70 dark:bg-slate-950/40 opacity-45'
                        }`}
                      >
                        <div
                          className={`flex items-center justify-between gap-1 mb-1 min-w-0 ${
                            isUltraNarrowBoard ? 'flex-col' : 'flex-row'
                          }`}
                        >
                          <div
                            className={`text-xs w-6 h-6 flex items-center justify-center rounded-full shrink-0 ${
                              isToday
                                ? 'bg-[var(--ui-accent)] text-white font-bold shadow-xs'
                                : isHoveredCell
                                ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white font-semibold'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {cell.day}
                          </div>
                          {!isCompactBoard && (
                            <span
                              className={`hidden sm:inline text-[10px] mr-auto whitespace-nowrap truncate ${
                                cell.isWeekend ? 'text-rose-400 dark:text-rose-300' : 'text-slate-400 dark:text-slate-500'
                              } ${isToday ? 'font-bold' : ''}`}
                            >
                              {isToday ? '今天 · ' : ''}周{['日', '一', '二', '三', '四', '五', '六'][new Date(`${cell.dateStr}T00:00:00`).getDay()]}
                            </span>
                          )}

                          <span
                            className={`text-[10px] leading-tight whitespace-nowrap truncate max-w-full px-1 rounded ${
                              cell.cn.badgeType === 'festival'
                                ? 'bg-rose-100/80 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-medium'
                                : cell.cn.badgeType === 'term'
                                ? 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-medium'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {cell.cn.displayBadge}
                          </span>
                        </div>

                        <div className="space-y-1 flex-1 overflow-hidden">
                          {dayDocs.slice(0, 4).map((d) => {
                            const isThisHovered = hoveredDocId === d.id;
                            const isDraggingThis = Boolean(calEventDrag?.moved && calEventDrag.docId === d.id);
                            const pillColor = d.timelineColor || MORANDI_KANBAN_SWATCHES[1];
                            return (
                              <button
                                key={d.id}
                                type="button"
                                onPointerDown={(e) => {
                                  if (e.button !== 0) return;
                                  e.stopPropagation();
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  setCalEventDrag({
                                    docId: d.id,
                                    title: d.title || '无标题文档',
                                    color: pillColor,
                                    startX: e.clientX,
                                    startY: e.clientY,
                                    curX: e.clientX,
                                    curY: e.clientY,
                                    offsetX: e.clientX - rect.left,
                                    offsetY: e.clientY - rect.top,
                                    width: rect.width,
                                    moved: false,
                                    targetDateStr: cell.dateStr,
                                  });
                                }}
                                onMouseEnter={() => setHoveredDocId(d.id)}
                                onMouseLeave={() => setHoveredDocId(null)}
                                onContextMenu={(e) => openScheduleMenu(e, { docId: d.id, dateStr: cell.dateStr })}
                                style={{ backgroundColor: pillColor }}
                                className={`w-full text-left truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium text-white cursor-grab active:cursor-grabbing transition-[opacity,filter,box-shadow] duration-150 ${
                                  isDraggingThis
                                    ? 'opacity-30'
                                    : isThisHovered
                                    ? 'brightness-110 ring-2 ring-inset ring-white/80 shadow-xs'
                                    : 'hover:opacity-95'
                                }`}
                              >
                                {d.title || '无标题文档'}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setQuickDateCreate({
                              dateStr: cell.dateStr,
                              title: '',
                              colId: kanbanColumns[0]?.id ?? 'idea',
                            })
                          }
                          className="opacity-0 group-hover/cell:opacity-100 mt-0.5 text-[10px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-left px-1 transition-opacity"
                        >
                          + 新建
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Floating live Calendar event pill following cursor via Portal */}
          {calEventDrag?.moved &&
            createPortal(
              <div
                style={{
                  left: Math.round(calEventDrag.curX - calEventDrag.offsetX),
                  top: Math.round(calEventDrag.curY - calEventDrag.offsetY),
                  width: Math.max(88, Math.round(calEventDrag.width)),
                  backgroundColor: calEventDrag.color,
                }}
                className="fixed z-[120] pointer-events-none rounded-md px-2 py-1 text-[11px] font-semibold text-white shadow-xl ring-2 ring-white/85 truncate"
              >
                {calEventDrag.title}
              </div>,
              document.body
            )}
        </div>
      )}

      {/* Unified Portal Right-Click Context Menu (Always follows mouse, auto-adjusts to avoid occlusion!) */}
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
              style={{ left: ctxMenu.x, top: ctxMenu.y }}
              className="fixed z-[999] w-52 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-2xl text-xs animate-pop"
            >
              {ctxMenu.kind === 'kanban-bg' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingCol(true);
                      setCtxMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium text-slate-800 dark:text-slate-100"
                  >
                    <Columns3 className="w-3.5 h-3.5" /> 新建看板板块
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreatingCol(kanbanColumns[0]?.id ?? null);
                      setCtxMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                  >
                    <Plus className="w-3.5 h-3.5" /> 新建选题卡片
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLinkModalOpen(true);
                      setCtxMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                  >
                    <Link2 className="w-3.5 h-3.5" /> 导入已有文档
                  </button>
                </>
              ) : ctxDoc ? (
                <>
                  <div className="px-2.5 py-1 text-[10px] font-semibold text-slate-400 truncate">
                    {ctxDoc.title || '无标题文档'}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSidePreviewDocId(ctxDoc.id);
                      setCtxMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    <PanelRightOpen className="w-3.5 h-3.5" /> 在侧边栏编辑
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      selectDocument(ctxDoc.id);
                      setCtxMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Pencil className="w-3.5 h-3.5" /> 打开全屏编辑
                  </button>
                  <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                  <div className="px-2.5 py-1 text-[10px] text-slate-400">排期颜色</div>
                  <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-1.5">
                    {MORANDI_KANBAN_SWATCHES.slice(0, 8).map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => {
                          updateDocumentPatch(ctxDoc.id, { timelineColor: hex });
                          setCtxMenu(null);
                        }}
                        className="w-4 h-4 rounded-full border border-black/10"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      updateDocumentPatch(ctxDoc.id, { projectStatus: 'none' });
                      setCtxMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                  >
                    <X className="w-3.5 h-3.5" /> 移出排期（保留文档）
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      softDeleteDocument(ctxDoc.id);
                      setCtxMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> 删除此日程文档
                  </button>
                </>
              ) : (
                <>
                  <div className="px-2.5 py-1 text-[10px] text-slate-400">
                    日期：{ctxMenu.dateStr}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (ctxMenu.dateStr) {
                        setQuickDateCreate({
                          dateStr: ctxMenu.dateStr,
                          title: '',
                          colId: kanbanColumns[0]?.id ?? 'idea',
                        });
                      }
                      setCtxMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium text-slate-800 dark:text-slate-100"
                  >
                    <Plus className="w-3.5 h-3.5" /> 在此日期新建排期项目
                  </button>
                </>
              )}
            </div>
          </>,
          document.body
        )}

      {/* Timeline Row-Cell / Daily Block Right-Click Context Menu */}
      {cellRowCtx &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[9940]" onClick={() => setCellRowCtx(null)} />
            <div
              style={{
                left: Math.min(cellRowCtx.x + 4, window.innerWidth - 224),
                top: Math.min(cellRowCtx.y + 4, window.innerHeight - 220),
              }}
              className="fixed z-[9950] w-52 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-2xl text-xs space-y-0.5 animate-pop"
            >
              <div className="px-2.5 py-1 text-[10px] text-slate-400">日期：{cellRowCtx.dateStr}</div>
              {cellRowCtx.blockId ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const d = documents.find((x) => x.id === cellRowCtx.docId);
                      const blk = d?.timelineBlocks?.find((b) => b.id === cellRowCtx.blockId);
                      if (d && blk) {
                        setBlockModal({
                          docId: d.id,
                          blockId: blk.id,
                          title: blk.title,
                          startDate: blk.startDate,
                          spanDays: Math.max(1, diffDays(blk.startDate, blk.endDate) + 1),
                          color: blk.color || d.timelineColor || MORANDI_KANBAN_SWATCHES[1],
                        });
                      }
                      setCellRowCtx(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    <Pencil className="w-3.5 h-3.5" /> 编辑日程块内容
                  </button>
                  <div className="px-2.5 py-1 text-[10px] text-slate-400">自定义块颜色</div>
                  <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-1.5">
                    {MORANDI_KANBAN_SWATCHES.slice(0, 8).map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => {
                          const d = documents.find((x) => x.id === cellRowCtx.docId);
                          if (d) {
                            updateDocumentPatch(d.id, {
                              timelineBlocks: (d.timelineBlocks ?? []).map((b) =>
                                b.id === cellRowCtx.blockId ? { ...b, color: hex } : b
                              ),
                            });
                          }
                          setCellRowCtx(null);
                        }}
                        className="w-4 h-4 rounded-full border border-black/10"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <label className="text-[10px] text-slate-500 cursor-pointer px-1 border border-dashed border-slate-300 rounded">
                      自选
                      <input
                        type="color"
                        defaultValue="#637d96"
                        onChange={(e) => {
                          const d = documents.find((x) => x.id === cellRowCtx.docId);
                          if (d) {
                            updateDocumentPatch(d.id, {
                              timelineBlocks: (d.timelineBlocks ?? []).map((b) =>
                                b.id === cellRowCtx.blockId ? { ...b, color: e.target.value } : b
                              ),
                            });
                          }
                        }}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      deleteTimelineBlock(cellRowCtx.docId, cellRowCtx.blockId!);
                      setCellRowCtx(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> 删除此日程块
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const d = documents.find((x) => x.id === cellRowCtx.docId);
                      setBlockModal({
                        docId: cellRowCtx.docId,
                        title: '',
                        startDate: cellRowCtx.dateStr,
                        spanDays: 1,
                        color: d?.timelineColor || MORANDI_KANBAN_SWATCHES[2],
                      });
                      setCellRowCtx(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium text-[var(--ui-accent-text)]"
                  >
                    <Plus className="w-3.5 h-3.5 text-[var(--ui-accent)]" /> 在此格子写入日程块…
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickDateCreate({
                        dateStr: cellRowCtx.dateStr,
                        title: '',
                        colId: kanbanColumns[0]?.id ?? 'idea',
                      });
                      setCellRowCtx(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                  >
                    <Plus className="w-3.5 h-3.5" /> 新建独立排期项目
                  </button>
                </>
              )}
            </div>
          </>,
          document.body
        )}

      {/* Daily Task Block Create / Edit Modal */}
      {blockModal && (
        <div
          onClick={() => setBlockModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4 animate-pop"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {blockModal.blockId ? '编辑每日日程块' : `在 ${blockModal.startDate} 写入日程块`}
              </h3>
              <button
                type="button"
                onClick={() => setBlockModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">今日安排 / 节点内容</label>
                <input
                  autoFocus
                  value={blockModal.title}
                  onChange={(e) => setBlockModal({ ...blockModal, title: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveTimelineBlock();
                  }}
                  placeholder="例如：完成分镜脚本 / 剪辑初版 / 对接配乐…"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none focus:border-[var(--ui-accent)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">开始日期</label>
                  <input
                    type="date"
                    value={blockModal.startDate}
                    onChange={(e) => setBlockModal({ ...blockModal, startDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">持续天数</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={blockModal.spanDays}
                    onChange={(e) =>
                      setBlockModal({ ...blockModal, spanDays: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1.5">自定义颜色</label>
                <div className="flex flex-wrap items-center gap-2">
                  {MORANDI_KANBAN_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setBlockModal({ ...blockModal, color: hex })}
                      className={`w-5 h-5 rounded-full border-2 transition ${
                        blockModal.color === hex ? 'border-slate-800 dark:border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <label className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 px-2 py-0.5 text-[11px] text-slate-500 cursor-pointer">
                    <span>自选色</span>
                    <input
                      type="color"
                      value={blockModal.color}
                      onChange={(e) => setBlockModal({ ...blockModal, color: e.target.value })}
                      className="w-4 h-4 rounded cursor-pointer border-0 bg-transparent"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              {blockModal.blockId ? (
                <button
                  type="button"
                  onClick={() => {
                    deleteTimelineBlock(blockModal.docId, blockModal.blockId!);
                    setBlockModal(null);
                  }}
                  className="rounded-xl px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  删除此块
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBlockModal(null)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={saveTimelineBlock}
                  className="rounded-xl bg-[var(--ui-accent)] text-white px-4 py-1.5 text-xs font-medium hover:opacity-90"
                >
                  保存日程块
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Create Scheduled Item Modal */}
      {quickDateCreate && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
          onClick={() => setQuickDateCreate(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-2xl space-y-3 animate-pop"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                在 {quickDateCreate.dateStr} 新建排期
              </span>
              <button type="button" onClick={() => setQuickDateCreate(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              autoFocus
              value={quickDateCreate.title}
              onChange={(e) => setQuickDateCreate({ ...quickDateCreate, title: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitQuickDateCreate();
                if (e.key === 'Escape') setQuickDateCreate(null);
              }}
              placeholder="输入项目 / 选题 / 日程标题..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-slate-500"
            />
            <ThemedSelect
              value={quickDateCreate.colId}
              onChange={(val) => setQuickDateCreate({ ...quickDateCreate, colId: val })}
              className="w-full"
              options={kanbanColumns.map((c) => ({
                value: c.id,
                label: `同步到看板板块：${c.label}`,
              }))}
            />
            <div className="flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setQuickDateCreate(null)}
                className="rounded-lg px-3 py-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                取消
              </button>
              <button
                type="button"
                onClick={commitQuickDateCreate}
                className="rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white px-3.5 py-1.5 font-semibold"
              >
                确认新建
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Link existing document modal */}
      {linkModalOpen && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
          onClick={() => setLinkModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-pop"
          >
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-800 dark:text-slate-100">从已有文档加入项目看板</span>
              <button type="button" onClick={() => setLinkModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 border-b border-slate-100 dark:border-slate-800">
              <input
                autoFocus
                value={linkSearch}
                onChange={(e) => setLinkSearch(e.target.value)}
                placeholder="搜索文档标题..."
                className="w-full rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs outline-none"
              />
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {unlinkedDocs.slice(0, 60).map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between rounded-xl px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <span className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                    {doc.title || '无标题文档'}
                  </span>
                  <button
                    type="button"
                    onClick={() => linkExistingDoc(doc)}
                    className="shrink-0 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white hover:bg-slate-300 dark:hover:bg-slate-600 px-2.5 py-1 text-[11px] font-medium"
                  >
                    + 加入看板
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
