import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  FolderPlus,
  Upload,
  LayoutGrid,
  List,
  Table2,
  GalleryHorizontalEnd,
  Star,
  Trash2,
  RotateCcw,
  ChevronRight,
  ArrowUpDown,
  Pencil,
  Check,
  Kanban,
  Sparkles,
  FolderInput,
  PanelRightOpen,
  Share2,
  Copy,
  Wand2,
  Tag,
  Palette,
  X,
  FileText,
  LayoutTemplate,
  GitMerge,
} from 'lucide-react';
import { DocumentItem, FolderItem, OutlineNode, TagColor } from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { createDocumentFromImport } from '../utils/importExport';
import { countStats, stripHtml } from '../utils/tree';
import { CloverAIIcon } from './CloverAIIcon';
import { getTagColorsForScheme, getTagSchemeLabel, resolveTagVisual } from '../utils/colors';
import { ConfirmDialog } from './ConfirmDialog';
import { AnchoredMenu } from './AnchoredMenu';
import { MobileDocumentsView } from './MobileDocumentsView';
import { useDeviceMode } from '../utils/platform';

function findFirstImage(nodes: OutlineNode[]): string | null {
  for (const n of nodes) {
    if (n.image) return n.image;
    const childImg = findFirstImage(n.children);
    if (childImg) return childImg;
  }
  return null;
}

function getPreviewText(nodes: OutlineNode[]): string {
  const parts: string[] = [];
  const walk = (list: OutlineNode[]) => {
    for (const n of list) {
      if (parts.length >= 6) return;
      const t = stripHtml(n.content).trim();
      if (t) parts.push(t);
      walk(n.children);
    }
  };
  walk(nodes);
  return parts.join(' · ');
}

const FolderGlyph: React.FC<{ colorTag?: TagColor; customColor?: string; className?: string }> = ({
  colorTag = 'none',
  customColor,
  className = 'w-14 h-12',
}) => {
  const fill = resolveTagVisual(colorTag, customColor).folderFill;
  return (
    <svg viewBox="0 0 64 52" fill="none" className={className}>
      <path
        d="M4 11C4 7.68629 6.68629 5 10 5H22.8C24.5 5 26.1 5.8 27.1 7.2L30 11H54C57.3137 11 60 13.6863 60 17V41C60 44.3137 57.3137 47 54 47H10C6.68629 47 4 44.3137 4 41V11Z"
        fill={fill}
        fillOpacity="0.82"
      />
      <path
        d="M4 16H60V41C60 44.3137 57.3137 47 54 47H10C6.68629 47 4 44.3137 4 41V16Z"
        fill={fill}
      />
    </svg>
  );
};

const DocGlyph: React.FC<{ colorTag?: TagColor; customColor?: string; className?: string }> = ({
  colorTag = 'none',
  customColor,
  className = 'w-12 h-14',
}) => {
  const visual = resolveTagVisual(colorTag, customColor);
  const accent = visual.hasColor ? visual.hex : undefined;
  return (
    <svg viewBox="0 0 52 62" fill="none" className={className}>
      <rect
        x="3"
        y="3"
        width="46"
        height="56"
        rx="6"
        className="fill-white dark:fill-slate-800 stroke-slate-300 dark:stroke-slate-600 group-hover:stroke-neutral-500 transition-colors"
        strokeWidth="2"
      />
      {accent && <rect x="3" y="3" width="46" height="8" rx="4" fill={accent} />}
      <circle cx="14" cy="20" r="2.2" fill={accent || '#8b95a2'} />
      <rect x="20" y="18" width="20" height="3.8" rx="1.9" className="fill-slate-400 dark:fill-slate-500" />
      <circle cx="14" cy="30" r="2.2" className="fill-slate-400 dark:fill-slate-500" />
      <rect x="20" y="28" width="16" height="3.8" rx="1.9" className="fill-slate-300 dark:fill-slate-600" />
      <circle cx="19" cy="40" r="2" className="fill-slate-400 dark:fill-slate-500" />
      <rect x="24" y="38" width="15" height="3.6" rx="1.8" className="fill-slate-300 dark:fill-slate-600" />
      <circle cx="14" cy="50" r="2.2" className="fill-slate-400 dark:fill-slate-500" />
      <rect x="20" y="48" width="18" height="3.8" rx="1.9" className="fill-slate-300 dark:fill-slate-600" />
    </svg>
  );
};

export const DocumentsOverview: React.FC = () => {
  const {
    folders,
    documents,
    categories,
    kanbanColumns,
    viewMemory,
    updateViewMemory,
    settings,
    theme,
    sidePreviewDocId,
    aiAssistantOpen,
    addCategory,
    deleteCategory,
    renameCategory,
    clearCategoryItems,
    reorderCategories,
    autoClassifyDocuments,
    sidebarFilter,
    setSidebarFilter,
    setAiModalOpen,
    setSidePreviewDocId,
    setShareDocId,
    selectDocument,
    createDocument,
    importDocument,
    importSharePackage,
    createFolder,
    renameFolder,
    updateFolderPatch,
    categorizeFolder,
    moveFolderToParent,
    reorderFolder,
    mergeFolders,
    deleteFolder,
    renameDocument,
    updateDocumentPatch,
    duplicateDocument,
    moveDocumentToFolder,
    reorderDocument,
    mergeDocuments,
    toggleStarDocument,
    softDeleteDocument,
    restoreDocument,
    permanentlyDeleteDocument,
    batchRestoreDocuments,
    batchPermanentlyDeleteDocuments,
    emptyTrash,
    updateSettings,
    setMainView,
  } = useWorkspaceStore();

  const isDark = theme === 'dark';
  const deviceMode = useDeviceMode();

  // Persisted view memory!
  const displayMode = viewMemory.overviewDisplayMode;
  const sortBy = viewMemory.overviewSortBy;
  const activeCategory = viewMemory.overviewCategory;

  const setDisplayMode = (mode: 'grid' | 'gallery' | 'table' | 'list') =>
    updateViewMemory({ overviewDisplayMode: mode });
  const setSortBy = (next: 'manual' | 'updated' | 'created' | 'title' | 'title-desc') =>
    updateViewMemory({ overviewSortBy: next });
  const setActiveCategory = (cat: string) =>
    updateViewMemory({ overviewCategory: cat });

  const [addingCat, setAddingCat] = useState(false);
  const [newCatText, setNewCatText] = useState('');
  const [catCtxMenu, setCatCtxMenu] = useState<{ cat: string; x: number; y: number } | null>(null);
  const [blankCtxMenu, setBlankCtxMenu] = useState<{ x: number; y: number } | null>(null);
  const [renamingCat, setRenamingCat] = useState<{ orig: string; text: string } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description?: string;
    confirmLabel?: string;
    onConfirm: () => void;
  } | null>(null);
  const [dragOverCat, setDragOverCat] = useState<string | null>(null);
  const [dragOverCanvas, setDragOverCanvas] = useState(false);
  const [dragOverCardId, setDragOverCardId] = useState<string | null>(null);

  // Universal marquee box-select & multi-select (works in ALL doc/folder views + Trash!)
  const [selectedTrashIds, setSelectedTrashIds] = useState<string[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [selectedFolderIds, setSelectedFolderIds] = useState<string[]>([]);
  const [batchMoveOpen, setBatchMoveOpen] = useState(false);
  const [batchCatOpen, setBatchCatOpen] = useState(false);
  const [trashMarquee, setTrashMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [trashCtxMenu, setTrashCtxMenu] = useState<{ x: number; y: number; ids: string[] } | null>(null);
  const trashRetentionDays = settings.trashRetentionDays ?? 7;

  useEffect(() => {
    setSelectedDocIds([]);
    setSelectedFolderIds([]);
    setSelectedTrashIds([]);
    setBatchMoveOpen(false);
    setBatchCatOpen(false);
  }, [sidebarFilter]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedDocIds([]);
        setSelectedFolderIds([]);
        setSelectedTrashIds([]);
        setBatchMoveOpen(false);
        setBatchCatOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameFolderText, setRenameFolderText] = useState('');
  const [renamingDocId, setRenamingDocId] = useState<string | null>(null);
  const [renameDocText, setRenameDocText] = useState('');

  // Unified right-click context menu for BOTH docs and folders
  const [ctxMenu, setCtxMenu] = useState<{ kind: 'doc' | 'folder'; id: string; x: number; y: number } | null>(null);
  const [moveSubOpen, setMoveSubOpen] = useState(false);
  const [catSubOpen, setCatSubOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const activeDocs = useMemo(() => documents.filter((d) => !d.deleted), [documents]);
  const trashedDocs = useMemo(() => documents.filter((d) => d.deleted), [documents]);
  const currentFolder = folders.find((f) => f.id === sidebarFilter) ?? null;

  const headingTitle =
    sidebarFilter === 'all'
      ? '我的文档'
      : sidebarFilter === 'root'
      ? '根目录文档'
      : sidebarFilter === 'recent'
      ? '最近编辑'
      : sidebarFilter === 'starred'
      ? '星标收藏'
      : sidebarFilter === 'trash'
      ? '回收站'
      : currentFolder?.name ?? '我的文档';

  const categorizedFolderIds = useMemo(() => {
    if (activeCategory === '全部') return new Set<string>();
    return new Set(folders.filter((f) => f.category === activeCategory).map((f) => f.id));
  }, [folders, activeCategory]);

  const visibleFolders = useMemo(() => {
    if (sidebarFilter !== 'all' && !currentFolder) return [];
    let list =
      sidebarFilter === 'all'
        ? folders.filter((f) => !f.parentId)
        : folders.filter((f) => f.parentId === sidebarFilter);

    if (activeCategory !== '全部') {
      // When filtering by category on root, show ALL folders tagged with that category
      list = folders.filter((f) => f.category === activeCategory);
    }
    return [...list].sort((a, b) => {
      if (sortBy === 'title') return a.name.localeCompare(b.name, 'zh-CN');
      if (sortBy === 'title-desc') return b.name.localeCompare(a.name, 'zh-CN');
      if (sortBy === 'manual') {
        return (
          (a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
          b.createdAt - a.createdAt
        );
      }
      return b.createdAt - a.createdAt;
    });
  }, [folders, sidebarFilter, currentFolder, sortBy, activeCategory]);

  const visibleDocs = useMemo(() => {
    let list = activeDocs;
    if (sidebarFilter === 'trash') {
      list =
        activeCategory !== '全部'
          ? trashedDocs.filter((d) => d.category === activeCategory)
          : trashedDocs;
    } else if (sidebarFilter === 'root') list = activeDocs.filter((d) => !d.folderId);
    else if (sidebarFilter === 'starred') list = activeDocs.filter((d) => d.starred);
    else if (sidebarFilter === 'recent') list = [...activeDocs].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 36);
    else if (sidebarFilter === 'all') {
      if (activeCategory !== '全部') {
        // Show all docs matching the category OR inside a folder matching that category!
        list = activeDocs.filter(
          (d) => d.category === activeCategory || (d.folderId && categorizedFolderIds.has(d.folderId))
        );
      } else {
        list =
          displayMode === 'table' || displayMode === 'gallery'
            ? activeDocs
            : activeDocs.filter((d) => !d.folderId);
      }
    } else {
      list = activeDocs.filter((d) => d.folderId === sidebarFilter);
      if (activeCategory !== '全部') {
        list = list.filter(
          (d) => d.category === activeCategory || (d.folderId && categorizedFolderIds.has(d.folderId))
        );
      }
    }

    if (activeCategory !== '全部' && (sidebarFilter === 'starred' || sidebarFilter === 'recent')) {
      list = list.filter(
        (d) => d.category === activeCategory || (d.folderId && categorizedFolderIds.has(d.folderId))
      );
    }

    return [...list].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title, 'zh-CN');
      if (sortBy === 'title-desc') return b.title.localeCompare(a.title, 'zh-CN');
      if (sortBy === 'created') return b.createdAt - a.createdAt;
      if (sortBy === 'manual') {
        return (
          (a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
          b.updatedAt - a.updatedAt
        );
      }
      return b.updatedAt - a.updatedAt;
    });
  }, [activeDocs, trashedDocs, sidebarFilter, sortBy, activeCategory, displayMode, categorizedFolderIds]);

  const commitNewCat = () => {
    if (newCatText.trim()) {
      addCategory(newCatText.trim());
      setActiveCategory(newCatText.trim());
    }
    setNewCatText('');
    setAddingCat(false);
  };

  const commitNewFolder = () => {
    if (newFolderName.trim()) {
      createFolder(newFolderName.trim(), currentFolder ? currentFolder.id : null);
    }
    setNewFolderName('');
    setCreatingFolder(false);
  };

  const handleImport = async () => {
    const targetFolder = currentFolder ? currentFolder.id : null;
    if (window.electronAPI) {
      const res = await window.electronAPI.importFile();
      if (res.ok && res.content && res.fileName) {
        if (res.ext === '.suiji' || res.ext === '.json') {
          try {
            const parsed = JSON.parse(res.content);
            if (parsed && parsed.kind === 'suiji-share-v1' && Array.isArray(parsed.documents)) {
              const count = importSharePackage(parsed.folders ?? [], parsed.documents, targetFolder);
              flash(`已成功导入随记分享包（共 ${count} 篇文档，含全部内嵌图片）`);
              return;
            }
          } catch {
            // fall through to standard import
          }
        }
        importDocument(createDocumentFromImport(res.fileName, res.ext ?? '.md', res.content, targetFolder));
      }
    }
  };

  const handleShareFolderPackage = async (folder: FolderItem) => {
    // Collect folder + all nested descendant folders + all docs inside them
    const folderIds = new Set<string>([folder.id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const f of folders) {
        if (f.parentId && folderIds.has(f.parentId) && !folderIds.has(f.id)) {
          folderIds.add(f.id);
          changed = true;
        }
      }
    }
    const bundleFolders = folders.filter((f) => folderIds.has(f.id));
    const bundleDocs = activeDocs.filter((d) => d.folderId && folderIds.has(d.folderId));
    const safeName = (folder.name || 'suiji-folder').replace(/[\\/:*?"<>|]/g, '_');
    const payload = {
      kind: 'suiji-share-v1',
      exportedAt: Date.now(),
      folders: bundleFolders,
      documents: bundleDocs,
    };
    if (window.electronAPI?.exportSharePackage) {
      const res = await window.electronAPI.exportSharePackage({
        defaultName: `${safeName}.suiji`,
        payload,
      });
      if (res.ok) flash(`已打包文件夹「${folder.name}」（${bundleDocs.length} 篇文档，含图片）`);
    } else if (window.electronAPI?.exportFile) {
      const res = await window.electronAPI.exportFile({
        defaultName: `${safeName}.suiji`,
        filters: [{ name: '随记分享包 (.suiji)', extensions: ['suiji'] }],
        content: JSON.stringify(payload, null, 2),
      });
      if (res.ok) flash(`已导出文件夹「${folder.name}」`);
    }
  };

  const openContextMenu = (e: React.MouseEvent, kind: 'doc' | 'folder', id: string) => {
    e.preventDefault();
    e.stopPropagation();
    setMoveSubOpen(false);
    setCatSubOpen(false);
    setBlankCtxMenu(null);
    setCatCtxMenu(null);
    setCtxMenu({ kind, id, x: e.clientX, y: e.clientY });
  };

  const ctxDoc: DocumentItem | null =
    ctxMenu?.kind === 'doc' ? activeDocs.find((d) => d.id === ctxMenu.id) ?? null : null;
  const ctxFolder: FolderItem | null =
    ctxMenu?.kind === 'folder' ? folders.find((f) => f.id === ctxMenu.id) ?? null : null;

  const handleDropToCategory = (e: React.DragEvent, targetCat: string) => {
    e.preventDefault();
    setDragOverCat(null);
    setDragOverCanvas(false);
    const draggedCat = e.dataTransfer.getData('application/x-mubu-category');
    if (draggedCat) {
      reorderCategories(draggedCat, targetCat);
      return;
    }
    const draggedFolder = e.dataTransfer.getData('application/x-mubu-folder');
    if (draggedFolder) {
      categorizeFolder(draggedFolder, targetCat);
      const fName = folders.find((f) => f.id === draggedFolder)?.name ?? '文件夹';
      flash(`已将「${fName}」及其文档归入「${targetCat}」`);
      return;
    }
    const multiDocsRaw = e.dataTransfer.getData('application/x-mubu-docs');
    if (multiDocsRaw) {
      try {
        const ids: string[] = JSON.parse(multiDocsRaw);
        const valid = ids.filter((id) => activeDocs.some((d) => d.id === id));
        if (valid.length > 0) {
          valid.forEach((id) => updateDocumentPatch(id, { category: targetCat }));
          flash(`已将 ${valid.length} 篇文档归入「${targetCat}」`);
          setSelectedDocIds([]);
          return;
        }
      } catch {
        // ignore
      }
    }
    const draggedDoc =
      e.dataTransfer.getData('application/x-mubu-doc') || e.dataTransfer.getData('text/plain');
    if (draggedDoc && activeDocs.some((d) => d.id === draggedDoc)) {
      updateDocumentPatch(draggedDoc, { category: targetCat });
      flash(`已将文档归入「${targetCat}」`);
    }
  };

  /** Unified drag-start helper: if dragging one item from a multi-selection, pack ALL selected docs together! */
  const handleDocDragStart = (e: React.DragEvent, docId: string) => {
    const batchIds = selectedDocIds.includes(docId) && selectedDocIds.length > 1 ? selectedDocIds : [docId];
    e.dataTransfer.setData('text/plain', docId);
    e.dataTransfer.setData('application/x-mubu-doc', docId);
    if (batchIds.length > 1) {
      e.dataTransfer.setData('application/x-mubu-docs', JSON.stringify(batchIds));
    }
  };

  if (deviceMode === 'mobile') {
    return (
      <MobileDocumentsView
        visibleFolders={visibleFolders}
        visibleDocs={visibleDocs}
        currentFolder={currentFolder}
        activeCategory={activeCategory}
        setActiveCategory={setActiveCategory}
      />
    );
  }

  return (
    <div
      onDragOver={(e) => {
        if (activeCategory !== '全部') {
          e.preventDefault();
          setDragOverCanvas(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOverCanvas(false);
      }}
      onDrop={(e) => {
        if (activeCategory !== '全部') {
          handleDropToCategory(e, activeCategory);
        } else {
          setDragOverCanvas(false);
        }
      }}
      onMouseDown={(e) => {
        if (e.button !== 0) return;
        const t = e.target as HTMLElement;
        if (
          t.closest(
            'button, select, input, textarea, [data-trash-doc-id], [data-overview-doc-id], [data-overview-folder-id]'
          )
        ) {
          return;
        }
        e.preventDefault();
        window.getSelection()?.removeAllRanges();
        if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
          setSelectedDocIds([]);
          setSelectedFolderIds([]);
          if (sidebarFilter === 'trash') setSelectedTrashIds([]);
          setBatchMoveOpen(false);
          setBatchCatOpen(false);
        }
        setTrashMarquee({ x1: e.clientX, y1: e.clientY, x2: e.clientX, y2: e.clientY });
      }}
      onMouseMove={(e) => {
        if (!trashMarquee) return;
        if (e.buttons === 0) {
          setTrashMarquee(null);
          return;
        }
        e.preventDefault();
        window.getSelection()?.removeAllRanges();
        const next = { ...trashMarquee, x2: e.clientX, y2: e.clientY };
        setTrashMarquee(next);
        const rx1 = Math.min(next.x1, next.x2);
        const rx2 = Math.max(next.x1, next.x2);
        const ry1 = Math.min(next.y1, next.y2);
        const ry2 = Math.max(next.y1, next.y2);
        if (rx2 - rx1 > 6 || ry2 - ry1 > 6) {
          if (sidebarFilter === 'trash') {
            const hits: string[] = [];
            document.querySelectorAll<HTMLElement>('[data-trash-doc-id]').forEach((el) => {
              const r = el.getBoundingClientRect();
              if (r.right >= rx1 && r.left <= rx2 && r.bottom >= ry1 && r.top <= ry2) {
                const id = el.dataset.trashDocId;
                if (id) hits.push(id);
              }
            });
            setSelectedTrashIds(hits);
          } else {
            const docHits: string[] = [];
            document.querySelectorAll<HTMLElement>('[data-overview-doc-id]').forEach((el) => {
              const r = el.getBoundingClientRect();
              if (r.right >= rx1 && r.left <= rx2 && r.bottom >= ry1 && r.top <= ry2) {
                const id = el.dataset.overviewDocId;
                if (id) docHits.push(id);
              }
            });
            const folderHits: string[] = [];
            document.querySelectorAll<HTMLElement>('[data-overview-folder-id]').forEach((el) => {
              const r = el.getBoundingClientRect();
              if (r.right >= rx1 && r.left <= rx2 && r.bottom >= ry1 && r.top <= ry2) {
                const id = el.dataset.overviewFolderId;
                if (id) folderHits.push(id);
              }
            });
            setSelectedDocIds(docHits);
            setSelectedFolderIds(folderHits);
          }
        }
      }}
      onMouseUp={() => {
        if (trashMarquee) setTrashMarquee(null);
      }}
      onContextMenu={(e) => {
        // Right-clicking blank area opens creation & sort menu at mouse cursor
        e.preventDefault();
        setCtxMenu(null);
        setCatCtxMenu(null);
        if (sidebarFilter === 'trash') {
          setTrashCtxMenu({
            x: e.clientX,
            y: e.clientY,
            ids: selectedTrashIds.length > 0 ? selectedTrashIds : visibleDocs.map((d) => d.id),
          });
        } else {
          setBlankCtxMenu({ x: e.clientX, y: e.clientY });
        }
      }}
      className={`@container relative flex-1 min-w-0 h-full overflow-y-auto bg-[var(--app-bg)] animate-fade-slide ${
        sidebarFilter === 'trash' || trashMarquee ? 'select-none' : ''
      } ${
        dragOverCanvas && activeCategory !== '全部'
          ? 'ring-2 ring-inset ring-slate-400/70 bg-slate-50/70 dark:bg-slate-800/30'
          : ''
      }`}
    >
      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[1000] rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 px-4 py-2 text-xs shadow-xl animate-pop">
          {toast}
        </div>
      )}

      <div className={`mx-auto w-full max-w-[2200px] px-4 py-6 @xl:px-8 @3xl:px-12 @3xl:py-8 ${deviceMode === 'tablet' ? 'pb-32' : 'pb-24'}`}>
        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-3">
          <button
            type="button"
            onClick={() => setSidebarFilter('all')}
            className="hover:text-slate-700 dark:hover:text-slate-200"
          >
            我的文档
          </button>
          {currentFolder && (
            <>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-slate-700 dark:text-slate-200 font-medium" data-no-i18n="true">{currentFolder.name}</span>
            </>
          )}
        </div>

        {/* Header & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {headingTitle}
          </h1>

          <div className="flex flex-wrap items-center gap-2">
            {sidebarFilter === 'trash' && (
              <>
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <span className="text-[11px] text-slate-400">自动清理：</span>
                  <select
                    value={trashRetentionDays}
                    onChange={(e) => {
                      const days = Number(e.target.value);
                      updateSettings({ trashRetentionDays: days });
                      flash(days === 0 ? '已设置为永久保留回收站文档' : `已设置回收站文档保留 ${days} 天后自动删除`);
                    }}
                    className="bg-transparent text-xs font-medium outline-none cursor-pointer"
                  >
                    <option value={3}>3 天</option>
                    <option value={7}>7 天（一周）</option>
                    <option value={14}>14 天</option>
                    <option value={30}>30 天</option>
                    <option value={0}>永久保留</option>
                  </select>
                </div>
                {visibleDocs.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTrashIds(
                          selectedTrashIds.length === visibleDocs.length ? [] : visibleDocs.map((d) => d.id)
                        )
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {selectedTrashIds.length === visibleDocs.length ? '取消全选' : '全选'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          title: `确认清空回收站（共 ${trashedDocs.length} 篇文档）？`,
                          description: '清空后所有回收站文档将被永久删除，无法恢复。',
                          confirmLabel: '清空回收站',
                          onConfirm: () => {
                            emptyTrash();
                            setSelectedTrashIds([]);
                            setConfirmState(null);
                            flash('已清空回收站');
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/80 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 px-3 py-1.5 text-xs font-medium hover:bg-rose-100 dark:hover:bg-rose-900/50"
                    >
                      <Trash2 className="size-3.5" /> 清空回收站
                    </button>
                  </>
                )}
              </>
            )}

            {sidebarFilter !== 'trash' && (
              <>
                <button
                  type="button"
                  onClick={() => createDocument('', currentFolder ? currentFolder.id : null)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ui-accent)] text-white hover:opacity-90 px-3.5 py-2 text-xs font-medium shadow-xs transition"
                >
                  <Plus className="size-3.5" /> 新建文档
                </button>
                <button
                  type="button"
                  onClick={() => setAiModalOpen(true, 'document')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100/90 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700 px-3 py-2 text-xs font-medium"
                >
                  <CloverAIIcon className="size-3.5 text-[var(--ui-accent)]" /> AI 创建
                </button>
                {(sidebarFilter === 'all' || currentFolder) && (
                  <button
                    type="button"
                    onClick={() => setCreatingFolder(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    <FolderPlus className="w-3.5 h-3.5" /> 文件夹
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleImport}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  <Upload className="w-3.5 h-3.5" /> 导入
                </button>
              </>
            )}

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />

            <button
              type="button"
              onClick={() => {
                const order: Array<'manual' | 'updated' | 'created' | 'title' | 'title-desc'> = [
                  'manual',
                  'updated',
                  'created',
                  'title',
                  'title-desc',
                ];
                const next = order[(order.indexOf(sortBy) + 1) % order.length];
                setSortBy(next);
              }}
              title="点击切换排序方式：自由排序 / 修改日期 / 创建日期 / 名称 A-Z / 名称 Z-A"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              {sortBy === 'manual'
                ? '自由排序'
                : sortBy === 'updated'
                ? '修改日期'
                : sortBy === 'created'
                ? '创建日期'
                : sortBy === 'title'
                ? '名称 A-Z'
                : '名称 Z-A'}
            </button>

            <div className="flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
              {(
                [
                  { id: 'grid', title: '图标网格', icon: LayoutGrid },
                  { id: 'gallery', title: '画廊卡片', icon: GalleryHorizontalEnd },
                  { id: 'table', title: '多维表格', icon: Table2 },
                  { id: 'list', title: '简洁列表', icon: List },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDisplayMode(m.id)}
                    title={m.title}
                    className={`p-1.5 rounded-md ${
                      displayMode === m.id
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Draggable Custom Categories (Drop ANY folder or doc from sidebar or overview to classify!) */}
        <div className="flex flex-wrap items-center gap-1.5 mb-7">
          <button
            type="button"
            onClick={() => setActiveCategory('全部')}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              activeCategory === '全部'
                ? 'bg-slate-200/95 dark:bg-slate-700 text-slate-900 dark:text-white font-semibold shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
            }`}
          >
            全部
          </button>

          {categories.map((cat) =>
            renamingCat && renamingCat.orig === cat ? (
              <div
                key={cat}
                className="inline-flex items-center gap-1 rounded-full border border-slate-400 dark:border-slate-500 bg-white dark:bg-slate-800 px-2.5 py-0.5"
              >
                <input
                  autoFocus
                  value={renamingCat.text}
                  onChange={(e) => setRenamingCat({ orig: cat, text: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const next = renamingCat.text.trim();
                      if (next && next !== cat) {
                        renameCategory(cat, next);
                        if (activeCategory === cat) setActiveCategory(next);
                        flash(`已将分类重命名为「${next}」`);
                      }
                      setRenamingCat(null);
                    }
                    if (e.key === 'Escape') setRenamingCat(null);
                  }}
                  onBlur={() => {
                    const next = renamingCat.text.trim();
                    if (next && next !== cat) {
                      renameCategory(cat, next);
                      if (activeCategory === cat) setActiveCategory(next);
                      flash(`已将分类重命名为「${next}」`);
                    }
                    setRenamingCat(null);
                  }}
                  className="w-24 bg-transparent text-xs outline-none text-slate-800 dark:text-slate-100"
                />
              </div>
            ) : (
              <div
                key={cat}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('application/x-mubu-category', cat)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCat(cat);
                }}
                onDragLeave={() => setDragOverCat(null)}
                onDrop={(e) => {
                  e.stopPropagation();
                  handleDropToCategory(e, cat);
                }}
                onClick={() => setActiveCategory(cat)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setCtxMenu(null);
                  setBlankCtxMenu(null);
                  setCatCtxMenu({ cat, x: e.clientX, y: e.clientY });
                }}
                title="拖动调整顺序 · 拖入文件归类 · 右键更多选项"
                className={`group/cat inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium cursor-pointer transition ${
                  dragOverCat === cat
                    ? 'ring-2 ring-slate-600 dark:ring-slate-300 bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white scale-105'
                    : activeCategory === cat
                    ? 'bg-slate-200/95 dark:bg-slate-700 text-slate-900 dark:text-white font-semibold shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                <span>{cat}</span>
                <button
                  type="button"
                  aria-label={`删除分类 ${cat}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmState({
                      title: `确认删除分类「${cat}」？`,
                      description: '删除后该分类下的文档和文件夹不会被删除，只会取消分类标记。',
                      confirmLabel: '确认删除',
                      onConfirm: () => {
                        deleteCategory(cat);
                        if (activeCategory === cat) setActiveCategory('全部');
                        flash(`已删除分类「${cat}」`);
                        setConfirmState(null);
                      },
                    });
                  }}
                  title={`删除分类「${cat}」`}
                  className="opacity-0 group-hover/cat:opacity-70 hover:!opacity-100 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/15 -mr-1"
                >
                  <X className="size-2.5" />
                </button>
              </div>
            )
          )}

          {addingCat ? (
            <div className="inline-flex items-center gap-1 rounded-full border border-neutral-400 bg-white dark:bg-slate-900 px-2.5 py-0.5">
              <input
                autoFocus
                value={newCatText}
                onChange={(e) => setNewCatText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitNewCat();
                  if (e.key === 'Escape') {
                    setNewCatText('');
                    setAddingCat(false);
                  }
                }}
                onBlur={commitNewCat}
                placeholder="新分类名..."
                className="w-24 text-xs bg-transparent outline-none"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAddingCat(true)}
              className="inline-flex items-center gap-0.5 rounded-full border border-dashed border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <Plus className="w-3 h-3" /> 自定义分类
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const count = autoClassifyDocuments();
              flash(count > 0 ? `已根据文档内容自动智能归类 ${count} 篇文档！` : '当前文档均已分类完成');
            }}
            title="根据文档标题、文件夹和内容自动匹配上方分类"
            className="ml-auto inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-3 py-1 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <Wand2 className="size-3 text-slate-400" /> 一键自动分类
          </button>
        </div>

        {/* Inline new folder bar */}
        {creatingFolder && (
          <div className="mb-6 flex items-center gap-2 max-w-sm rounded-xl border border-neutral-400 bg-neutral-50 dark:bg-neutral-800/40 px-3 py-2 animate-pop">
            <input
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onBlur={commitNewFolder}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitNewFolder();
                if (e.key === 'Escape') {
                  setNewFolderName('');
                  setCreatingFolder(false);
                }
              }}
              placeholder="输入新文件夹名称（回车或点空白处确认）..."
              className="flex-1 bg-transparent text-sm outline-none text-slate-800 dark:text-slate-100"
            />
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={commitNewFolder} className="p-1 text-neutral-700 dark:text-neutral-200">
              <Check className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Empty state when category has nothing yet */}
        {visibleFolders.length === 0 && visibleDocs.length === 0 && (
          <div className="py-20 text-center text-xs text-slate-400 space-y-2">
            <p>「{activeCategory}」下暂无内容</p>
            <p className="text-[11px] opacity-80">可将左侧或页面中的文件夹、文档直接拖拽到上方「{activeCategory}」标签完成归类</p>
          </div>
        )}

        {/* 1. GRID VIEW */}
        {displayMode === 'grid' && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-x-3 gap-y-5">
            {visibleFolders.map((folder) => {
              const count = activeDocs.filter((d) => d.folderId === folder.id).length;
              const isRenaming = renamingFolderId === folder.id;
              const isFolderSelected = selectedFolderIds.includes(folder.id);
              return (
                <div
                  key={folder.id}
                  data-overview-folder-id={folder.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('application/x-mubu-folder', folder.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragOverCardId(`folder:${folder.id}`);
                  }}
                  onDragLeave={() =>
                    setDragOverCardId((cur) => (cur === `folder:${folder.id}` ? null : cur))
                  }
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragOverCardId(null);
                    const rect = e.currentTarget.getBoundingClientRect();
                    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
                    const draggedFolderId = e.dataTransfer.getData('application/x-mubu-folder');
                    if (draggedFolderId && draggedFolderId !== folder.id) {
                      if (relX < 0.25) {
                        reorderFolder(draggedFolderId, folder.id, 'before');
                        setSortBy('manual');
                      } else if (relX > 0.75) {
                        reorderFolder(draggedFolderId, folder.id, 'after');
                        setSortBy('manual');
                      } else {
                        moveFolderToParent(draggedFolderId, folder.id);
                        flash(`已移入文件夹「${folder.name}」`);
                      }
                      return;
                    }
                    const draggedDocId =
                      e.dataTransfer.getData('application/x-mubu-doc') || e.dataTransfer.getData('text/plain');
                    if (draggedDocId) {
                      moveDocumentToFolder(draggedDocId, folder.id);
                      flash(`已移动到「${folder.name}」`);
                    }
                  }}
                  onContextMenu={(e) => openContextMenu(e, 'folder', folder.id)}
                  onClick={(e) => {
                    if (e.ctrlKey || e.metaKey) {
                      e.stopPropagation();
                      setSelectedFolderIds((prev) =>
                        prev.includes(folder.id) ? prev.filter((x) => x !== folder.id) : [...prev, folder.id]
                      );
                      return;
                    }
                    if (!isRenaming) setSidebarFilter(folder.id);
                  }}
                  className={`card-interactive group relative flex flex-col items-center min-w-0 rounded-2xl p-3 cursor-pointer hover:bg-neutral-100/90 dark:hover:bg-neutral-800/70 ${
                    isFolderSelected || dragOverCardId === `folder:${folder.id}`
                      ? 'ring-2 ring-[var(--ui-accent)] bg-[var(--ui-accent-soft)]'
                      : ''
                  }`}
                >
                  <div className="relative mb-2.5">
                    <FolderGlyph colorTag={folder.colorTag} customColor={folder.customColor} />
                    {count > 0 && (
                      <span className="absolute -bottom-1 -right-2 rounded-full bg-slate-200 dark:bg-slate-700 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                        {count}
                      </span>
                    )}
                  </div>

                  {isRenaming ? (
                    <input
                      autoFocus
                      value={renameFolderText}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setRenameFolderText(e.target.value)}
                      onBlur={() => {
                        if (renameFolderText.trim()) renameFolder(folder.id, renameFolderText.trim());
                        setRenamingFolderId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (renameFolderText.trim()) renameFolder(folder.id, renameFolderText.trim());
                          setRenamingFolderId(null);
                        }
                      }}
                      className="w-full text-center text-xs rounded border border-neutral-400 bg-white dark:bg-slate-900 px-1 py-0.5 outline-none"
                    />
                  ) : (
                    <div
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setRenamingFolderId(folder.id);
                        setRenameFolderText(folder.name);
                      }}
                      title="双击重命名 · 右键更多操作 · 可拖拽至上方分类"
                      data-no-i18n="true"
                      className="w-full text-center text-[13px] font-medium text-slate-700 dark:text-slate-200 line-clamp-2 leading-snug"
                    >
                      {folder.name}
                    </div>
                  )}
                  <div className="mt-1 text-[10px] text-slate-400">
                    {new Date(folder.createdAt).toLocaleDateString('zh-CN', { year: '2-digit', month: '2-digit', day: '2-digit' })}
                  </div>
                </div>
              );
            })}

            {visibleDocs.map((doc) => {
              const isRenaming = renamingDocId === doc.id;
              const isTrashSelected = doc.deleted && selectedTrashIds.includes(doc.id);
              const isDocSelected = !doc.deleted && selectedDocIds.includes(doc.id);
              const daysLeft =
                doc.deleted && trashRetentionDays > 0
                  ? Math.max(
                      0,
                      Math.ceil(
                        ((doc.deletedAt ?? doc.updatedAt) + trashRetentionDays * 86_400_000 - Date.now()) /
                          86_400_000
                      )
                    )
                  : null;
              return (
                <div
                  key={doc.id}
                  data-trash-doc-id={doc.deleted ? doc.id : undefined}
                  data-overview-doc-id={!doc.deleted ? doc.id : undefined}
                  draggable={!doc.deleted}
                  onDragStart={(e) => handleDocDragStart(e, doc.id)}
                  onDragOver={(e) => {
                    if (doc.deleted) return;
                    e.preventDefault();
                    e.stopPropagation();
                    setDragOverCardId(`doc:${doc.id}`);
                  }}
                  onDragLeave={() => setDragOverCardId((cur) => (cur === `doc:${doc.id}` ? null : cur))}
                  onDrop={(e) => {
                    if (doc.deleted) return;
                    e.preventDefault();
                    e.stopPropagation();
                    setDragOverCardId(null);
                    const draggedDocId =
                      e.dataTransfer.getData('application/x-mubu-doc') || e.dataTransfer.getData('text/plain');
                    if (!draggedDocId || draggedDocId === doc.id) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
                    if (relX < 0.28) {
                      reorderDocument(draggedDocId, doc.id, 'before');
                      setSortBy('manual');
                    } else if (relX > 0.72) {
                      reorderDocument(draggedDocId, doc.id, 'after');
                      setSortBy('manual');
                    } else {
                      mergeDocuments(draggedDocId, doc.id);
                      flash(`已合并到「${doc.title || '无标题文档'}」（Ctrl+Z 可撤回）`);
                    }
                  }}
                  onContextMenu={(e) => {
                    if (doc.deleted) {
                      e.preventDefault();
                      e.stopPropagation();
                      const ids = selectedTrashIds.includes(doc.id) ? selectedTrashIds : [doc.id];
                      if (!selectedTrashIds.includes(doc.id)) setSelectedTrashIds([doc.id]);
                      setTrashCtxMenu({ x: e.clientX, y: e.clientY, ids });
                    } else {
                      openContextMenu(e, 'doc', doc.id);
                    }
                  }}
                  onClick={(e) => {
                    if (doc.deleted) {
                      e.stopPropagation();
                      setSelectedTrashIds((prev) =>
                        prev.includes(doc.id) ? prev.filter((x) => x !== doc.id) : [...prev, doc.id]
                      );
                      return;
                    }
                    if (e.ctrlKey || e.metaKey) {
                      e.stopPropagation();
                      setSelectedDocIds((prev) =>
                        prev.includes(doc.id) ? prev.filter((x) => x !== doc.id) : [...prev, doc.id]
                      );
                      return;
                    }
                    if (!isRenaming) selectDocument(doc.id);
                  }}
                  className={`card-interactive group relative flex flex-col items-center min-w-0 rounded-2xl p-3 cursor-pointer hover:bg-neutral-100/90 dark:hover:bg-neutral-800/70 ${
                    isTrashSelected || isDocSelected
                      ? 'ring-2 ring-[var(--ui-accent)] bg-[var(--ui-accent-soft)]'
                      : dragOverCardId === `doc:${doc.id}`
                      ? 'ring-2 ring-[var(--ui-accent)] bg-[var(--ui-accent-soft)]'
                      : ''
                  }`}
                >
                  <div className="mb-2.5">
                    <DocGlyph colorTag={doc.colorTag} customColor={doc.customColor} />
                  </div>

                  {isRenaming ? (
                    <input
                      autoFocus
                      value={renameDocText}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setRenameDocText(e.target.value)}
                      onBlur={() => {
                        if (renameDocText.trim()) renameDocument(doc.id, renameDocText.trim());
                        setRenamingDocId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (renameDocText.trim()) renameDocument(doc.id, renameDocText.trim());
                          setRenamingDocId(null);
                        }
                        if (e.key === 'Escape') setRenamingDocId(null);
                      }}
                      className="w-full text-center text-xs rounded border border-neutral-400 bg-white dark:bg-slate-900 px-1 py-0.5 outline-none"
                    />
                  ) : (
                    <div
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setRenamingDocId(doc.id);
                        setRenameDocText(doc.title);
                      }}
                      title="双击重命名 · 右键更多操作"
                      data-no-i18n={doc.title ? 'true' : undefined}
                      className="w-full text-center text-[13px] font-medium text-slate-700 dark:text-slate-200 line-clamp-2 leading-snug"
                    >
                      {doc.title || '无标题文档'}
                    </div>
                  )}
                  <div className="mt-1 flex flex-wrap items-center justify-center gap-1 text-[10px] text-slate-400">
                    <span>
                      {new Date(sortBy === 'created' ? doc.createdAt : doc.updatedAt).toLocaleDateString('zh-CN', {
                        month: '2-digit',
                        day: '2-digit',
                      })}
                    </span>
                    {doc.deleted && doc.category && (
                      <span className="rounded bg-slate-100 dark:bg-slate-800 px-1 py-0.5 text-[9px] text-slate-500">
                        {doc.category}
                      </span>
                    )}
                    {daysLeft !== null && (
                      <span className="text-[9px] text-slate-400">剩{daysLeft}天</span>
                    )}
                  </div>

                  {doc.deleted ? (
                    <div className="absolute top-2 right-2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          restoreDocument(doc.id);
                        }}
                        className="p-1 rounded-md hover:bg-emerald-100 text-emerald-600"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmState({
                            title: `彻底删除「${doc.title || '无标题文档'}」？`,
                            description: '彻底删除后无法恢复，请确认是否继续。',
                            confirmLabel: '彻底删除',
                            onConfirm: () => {
                              permanentlyDeleteDocument(doc.id);
                              setConfirmState(null);
                            },
                          });
                        }}
                        className="p-1 rounded-md hover:bg-red-100 text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="absolute top-2 right-2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSidePreviewDocId(doc.id);
                        }}
                        title="在右侧边栏编辑"
                        className="p-1 rounded-md hover:bg-neutral-200 dark:hover:bg-neutral-700 text-slate-400 hover:text-neutral-800 dark:hover:text-white"
                      >
                        <PanelRightOpen className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleStarDocument(doc.id);
                        }}
                        className="p-1 rounded-md hover:bg-neutral-200 dark:hover:bg-neutral-700"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            doc.starred ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
                          }`}
                        />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 2. GALLERY VIEW */}
        {displayMode === 'gallery' && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-4">
            {visibleDocs.slice(0, 80).map((doc) => {
              const cover = findFirstImage(doc.nodes);
              const preview = getPreviewText(doc.nodes);
              const visual = resolveTagVisual(doc.colorTag, doc.customColor, isDark);
              const isRenaming = renamingDocId === doc.id;

              return (
                <div
                  key={doc.id}
                  draggable={!doc.deleted}
                  onDragStart={(e) => handleDocDragStart(e, doc.id)}
                  onContextMenu={(e) => !doc.deleted && openContextMenu(e, 'doc', doc.id)}
                  onClick={() => !doc.deleted && !isRenaming && selectDocument(doc.id)}
                  className="card-interactive group flex flex-col rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden cursor-pointer shadow-xs hover:shadow-md"
                >
                  <div className="h-36 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-100 dark:border-slate-800 overflow-hidden relative p-3.5">
                    {cover ? (
                      <img src={cover} alt="" className="w-full h-full object-cover rounded-lg" />
                    ) : (
                      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 line-clamp-6">
                        {preview || '空白文档，点击开始编辑...'}
                      </p>
                    )}
                    {visual.hasColor && (
                      <span
                        className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900"
                        style={{ backgroundColor: visual.hex }}
                      />
                    )}
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                    {isRenaming ? (
                      <input
                        autoFocus
                        value={renameDocText}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setRenameDocText(e.target.value)}
                        onBlur={() => {
                          if (renameDocText.trim()) renameDocument(doc.id, renameDocText.trim());
                          setRenamingDocId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            if (renameDocText.trim()) renameDocument(doc.id, renameDocText.trim());
                            setRenamingDocId(null);
                          }
                        }}
                        className="w-full text-xs font-bold rounded border border-neutral-400 px-1.5 py-0.5 outline-none"
                      />
                    ) : (
                      <div
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setRenamingDocId(doc.id);
                          setRenameDocText(doc.title);
                        }}
                        className="text-[13px] font-bold text-slate-800 dark:text-slate-100 truncate"
                      >
                        {doc.title || '无标题文档'}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      {doc.category && (
                        <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-slate-600 dark:text-slate-300">
                          {doc.category}
                        </span>
                      )}
                      <span className="ml-auto text-slate-400">
                        {new Date(doc.createdAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => createDocument('', currentFolder ? currentFolder.id : null)}
              className="h-56 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/30 flex flex-col items-center justify-center gap-2 text-xs text-slate-400 hover:text-neutral-700 dark:hover:text-neutral-200"
            >
              <Plus className="w-5 h-5" /> 创建记录
            </button>
          </div>
        )}

        {/* 3. MULTI-DIMENSIONAL TABLE VIEW */}
        {displayMode === 'table' && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2.5 px-3 font-semibold">文档主题（右键更多）</th>
                  <th className="py-2.5 px-3 font-semibold">图片</th>
                  <th className="py-2.5 px-3 font-semibold">分类</th>
                  <th className="py-2.5 px-3 font-semibold">所属文件夹</th>
                  <th className="py-2.5 px-3 font-semibold">项目看板</th>
                  <th className="py-2.5 px-3 font-semibold">日期</th>
                  <th className="py-2.5 px-3 font-semibold">节点数</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleDocs.slice(0, 120).map((doc) => {
                  const cover = findFirstImage(doc.nodes);
                  const stats = countStats(doc.nodes);
                  const folderName = folders.find((f) => f.id === doc.folderId)?.name ?? '根目录';
                  const visual = resolveTagVisual(doc.colorTag, doc.customColor, isDark);
                  return (
                    <tr
                      key={doc.id}
                      onContextMenu={(e) => openContextMenu(e, 'doc', doc.id)}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => selectDocument(doc.id)}
                          className="font-semibold text-slate-800 dark:text-slate-100 hover:underline text-left flex items-center gap-2 max-w-[240px]"
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: visual.hasColor ? visual.hex : '#cbd5e1' }}
                          />
                          <span className="truncate" data-no-i18n={doc.title ? 'true' : undefined}>{doc.title || '无标题文档'}</span>
                        </button>
                      </td>
                      <td className="py-2 px-3">
                        {cover ? (
                          <img src={cover} alt="" className="w-10 h-7 object-cover rounded border border-slate-200" />
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-2 px-3">
                        <select
                          value={doc.category || ''}
                          onChange={(e) => updateDocumentPatch(doc.id, { category: e.target.value || undefined })}
                          className="bg-slate-100 dark:bg-slate-800 rounded-md px-2 py-1 text-[11px] outline-none cursor-pointer"
                        >
                          <option value="">未分类</option>
                          {categories.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-3 text-slate-500">{folderName}</td>
                      <td className="py-2 px-3">
                        <select
                          value={doc.projectStatus || 'none'}
                          onChange={(e) => {
                            const next = e.target.value;
                            const today = new Date().toISOString().slice(0, 10);
                            updateDocumentPatch(doc.id, {
                              projectStatus: next,
                              startDate: next !== 'none' ? doc.startDate ?? today : doc.startDate,
                              endDate: next !== 'none' ? doc.endDate ?? today : doc.endDate,
                            });
                          }}
                          className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-1 text-[11px] font-medium outline-none cursor-pointer"
                        >
                          <option value="none">未排期</option>
                          {kanbanColumns.map((col) => (
                            <option key={col.id} value={col.id}>
                              {col.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-3 text-slate-500 tabular-nums">
                        {new Date(doc.createdAt).toLocaleDateString('zh-CN')}
                      </td>
                      <td className="py-2 px-3 text-slate-400 tabular-nums">{stats.nodeCount}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 4. LIST VIEW */}
        {displayMode === 'list' && (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            {visibleFolders.map((folder) => (
              <div
                key={folder.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('application/x-mubu-folder', folder.id)}
                onContextMenu={(e) => openContextMenu(e, 'folder', folder.id)}
                onClick={() => setSidebarFilter(folder.id)}
                className="flex items-center justify-between py-3 px-3 rounded-xl hover:bg-neutral-100/80 dark:hover:bg-neutral-800/50 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <FolderGlyph colorTag={folder.colorTag} customColor={folder.customColor} className="w-6 h-5" />
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-100" data-no-i18n="true">{folder.name}</span>
                </div>
                <span className="text-xs text-slate-400">
                  {activeDocs.filter((d) => d.folderId === folder.id).length} 篇
                </span>
              </div>
            ))}
            {visibleDocs.map((doc) => (
              <div
                key={doc.id}
                draggable={!doc.deleted}
                onDragStart={(e) => handleDocDragStart(e, doc.id)}
                onContextMenu={(e) => !doc.deleted && openContextMenu(e, 'doc', doc.id)}
                onClick={() => !doc.deleted && selectDocument(doc.id)}
                className="group flex items-center justify-between py-3 px-3 rounded-xl hover:bg-neutral-100/80 dark:hover:bg-neutral-800/50 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <DocGlyph colorTag={doc.colorTag} customColor={doc.customColor} className="w-5 h-6 shrink-0" />
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                    {doc.title || '无标题文档'}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSidePreviewDocId(doc.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] text-slate-600 dark:text-slate-300"
                  >
                    <PanelRightOpen className="w-3 h-3" /> 侧边编辑
                  </button>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {new Date(sortBy === 'created' ? doc.createdAt : doc.updatedAt).toLocaleDateString('zh-CN')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right-click Context Menu anchored tightly to cursor */}
      <AnchoredMenu
        anchor={ctxMenu && (ctxDoc || ctxFolder) ? { x: ctxMenu.x, y: ctxMenu.y } : null}
        onClose={() => setCtxMenu(null)}
        className="w-56"
      >
            {ctxDoc && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSidePreviewDocId(ctxDoc.id);
                    setCtxMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-900 dark:text-neutral-100 font-medium"
                >
                  <PanelRightOpen className="w-3.5 h-3.5" /> 在右侧边栏编辑
                </button>
                <button
                  type="button"
                  onClick={() => {
                    selectDocument(ctxDoc.id);
                    setCtxMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Pencil className="w-3.5 h-3.5" /> 在标签页打开
                </button>
                <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
              </>
            )}

            {/* Low-saturation Morandi Color Palette + Custom Picker */}
            <div className="px-2.5 py-1 flex items-center justify-between text-[10px] text-slate-400">
              <span>标注颜色（{getTagSchemeLabel(settings.tagColorScheme)}）</span>
              <label className="inline-flex items-center gap-1 cursor-pointer text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
                <Palette className="w-3 h-3" />
                <input
                  type="color"
                  value={
                    (ctxDoc?.customColor || ctxFolder?.customColor) ||
                    resolveTagVisual(ctxDoc?.colorTag ?? ctxFolder?.colorTag, undefined, isDark).hex
                  }
                  onChange={(e) => {
                    const hex = e.target.value;
                    if (ctxDoc) updateDocumentPatch(ctxDoc.id, { customColor: hex, colorTag: 'none' });
                    if (ctxFolder) updateFolderPatch(ctxFolder.id, { customColor: hex, colorTag: 'none' });
                  }}
                  className="sr-only"
                />
                自选
              </label>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 pb-1.5 flex-wrap">
              {getTagColorsForScheme(settings.tagColorScheme).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  onClick={() => {
                    if (ctxDoc) updateDocumentPatch(ctxDoc.id, { colorTag: c.id, customColor: undefined });
                    if (ctxFolder) updateFolderPatch(ctxFolder.id, { colorTag: c.id, customColor: undefined });
                    setCtxMenu(null);
                  }}
                  className="w-4 h-4 rounded-full border border-black/10 dark:border-white/15 hover:scale-110 transition"
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>

            <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />

            {/* Classify to category */}
            <button
              type="button"
              onClick={() => {
                setCatSubOpen((v) => !v);
                setMoveSubOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <span className="flex items-center gap-2">
                <Tag className="w-3.5 h-3.5" /> 分类到...
              </span>
              <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition ${catSubOpen ? 'rotate-90' : ''}`} />
            </button>
            {catSubOpen && (
              <div className="my-1 ml-2 max-h-36 overflow-y-auto rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-1 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    if (ctxDoc) updateDocumentPatch(ctxDoc.id, { category: undefined });
                    if (ctxFolder) categorizeFolder(ctxFolder.id, undefined);
                    setCtxMenu(null);
                  }}
                  className="w-full text-left rounded px-2 py-1 text-[11px] text-slate-400 hover:bg-white dark:hover:bg-slate-800"
                >
                  清除分类
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      if (ctxDoc) updateDocumentPatch(ctxDoc.id, { category: cat });
                      if (ctxFolder) categorizeFolder(ctxFolder.id, cat);
                      flash(`已归入「${cat}」`);
                      setCtxMenu(null);
                    }}
                    className="w-full text-left truncate rounded px-2 py-1 text-[11px] hover:bg-white dark:hover:bg-slate-800"
                  >
                    # {cat}
                  </button>
                ))}
              </div>
            )}

            {/* Move to folder */}
            <button
              type="button"
              onClick={() => {
                setMoveSubOpen((v) => !v);
                setCatSubOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <span className="flex items-center gap-2">
                <FolderInput className="w-3.5 h-3.5" /> 移动到文件夹...
              </span>
              <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition ${moveSubOpen ? 'rotate-90' : ''}`} />
            </button>
            {moveSubOpen && (
              <div className="my-1 ml-2 max-h-36 overflow-y-auto rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-1 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    if (ctxDoc) moveDocumentToFolder(ctxDoc.id, null);
                    if (ctxFolder) moveFolderToParent(ctxFolder.id, null);
                    setCtxMenu(null);
                  }}
                  className="w-full text-left rounded px-2 py-1 text-[11px] hover:bg-white dark:hover:bg-slate-800"
                >
                  📂 根目录
                </button>
                {folders
                  .filter((f) => !ctxFolder || f.id !== ctxFolder.id)
                  .map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        if (ctxDoc) moveDocumentToFolder(ctxDoc.id, f.id);
                        if (ctxFolder) moveFolderToParent(ctxFolder.id, f.id);
                        setCtxMenu(null);
                      }}
                      className="w-full text-left truncate rounded px-2 py-1 text-[11px] hover:bg-white dark:hover:bg-slate-800"
                    >
                      📁 {f.name}
                    </button>
                  ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                if (ctxDoc) {
                  setRenamingDocId(ctxDoc.id);
                  setRenameDocText(ctxDoc.title);
                }
                if (ctxFolder) {
                  setRenamingFolderId(ctxFolder.id);
                  setRenameFolderText(ctxFolder.name);
                }
                setCtxMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Pencil className="w-3.5 h-3.5" /> 重命名
            </button>

            {ctxDoc && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const today = new Date().toISOString().slice(0, 10);
                    updateDocumentPatch(ctxDoc.id, {
                      projectStatus: kanbanColumns[0]?.id ?? 'idea',
                      startDate: ctxDoc.startDate ?? today,
                      endDate: ctxDoc.endDate ?? today,
                    });
                    setCtxMenu(null);
                    flash('已加入项目看板');
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Kanban className="w-3.5 h-3.5" /> 加入项目看板
                </button>
                <button
                  type="button"
                  onClick={() => {
                    duplicateDocument(ctxDoc.id);
                    setCtxMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Copy className="w-3.5 h-3.5" /> 拷贝副本
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShareDocId(ctxDoc.id);
                    setCtxMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Share2 className="w-3.5 h-3.5" /> 分享 / 导出
                </button>
              </>
            )}

            {ctxFolder && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const target = ctxFolder;
                    setCtxMenu(null);
                    void handleShareFolderPackage(target);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Share2 className="size-3.5" /> 打包分享此文件夹 (.suiji)
                </button>
                {folders.filter((f) => f.id !== ctxFolder.id).length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = folders.find((f) => f.id !== ctxFolder.id);
                      if (target) {
                        mergeFolders(ctxFolder.id, target.id);
                        flash(`已将「${ctxFolder.name}」合并到「${target.name}」`);
                      }
                      setCtxMenu(null);
                    }}
                    className="hidden"
                  />
                )}
              </>
            )}

            <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
            <button
              type="button"
              onClick={() => {
                const targetDoc = ctxDoc;
                const targetFolder = ctxFolder;
                setCtxMenu(null);
                if (targetFolder) {
                  setConfirmState({
                    title: `确认删除文件夹「${targetFolder.name}」？`,
                    description: '文件夹内的文档将保留并移至根目录。',
                    confirmLabel: '删除文件夹',
                    onConfirm: () => {
                      deleteFolder(targetFolder.id);
                      setConfirmState(null);
                    },
                  });
                } else if (targetDoc) {
                  setConfirmState({
                    title: `将「${targetDoc.title || '无标题文档'}」移入回收站？`,
                    description: '移入回收站后仍可在左侧回收站中恢复。',
                    confirmLabel: '移入回收站',
                    onConfirm: () => {
                      softDeleteDocument(targetDoc.id);
                      setConfirmState(null);
                    },
                  });
                }
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
            >
              <Trash2 className="size-3.5" /> {ctxFolder ? '删除文件夹' : '移入回收站'}
            </button>
      </AnchoredMenu>

      {/* Category Tag Right-Click Context Menu */}
      <AnchoredMenu
        anchor={catCtxMenu ? { x: catCtxMenu.x, y: catCtxMenu.y } : null}
        onClose={() => setCatCtxMenu(null)}
        className="w-44"
      >
        {catCtxMenu && (
          <>
              <div className="px-2.5 py-1 text-[11px] font-medium text-slate-400 truncate">
                分类：{catCtxMenu.cat}
              </div>
              <button
                type="button"
                onClick={() => {
                  setRenamingCat({ orig: catCtxMenu.cat, text: catCtxMenu.cat });
                  setCatCtxMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <Pencil className="size-3.5 text-slate-400" /> 重命名分类
              </button>
              <button
                type="button"
                onClick={() => {
                  createDocument('', currentFolder ? currentFolder.id : null, {
                    category: catCtxMenu.cat,
                  });
                  setCatCtxMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <Plus className="size-3.5 text-slate-400" /> 在此分类新建文档
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = catCtxMenu.cat;
                  setCatCtxMenu(null);
                  setConfirmState({
                    title: `清空「${target}」下的所有归类？`,
                    description: '文档本身不会被删除，仅移除它们的该分类标签。',
                    confirmLabel: '确认清空',
                    onConfirm: () => {
                      clearCategoryItems(target);
                      flash(`已清空「${target}」下的归类`);
                      setConfirmState(null);
                    },
                  });
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <X className="size-3.5 text-slate-400" /> 清空此分类归类
              </button>
              <div className="my-1 h-px bg-slate-100 dark:bg-slate-700" />
              <button
                type="button"
                onClick={() => {
                  const target = catCtxMenu.cat;
                  setCatCtxMenu(null);
                  setConfirmState({
                    title: `确认删除分类「${target}」？`,
                    description: '删除后该分类下的文档和文件夹不会被删除，只会取消分类标记。',
                    confirmLabel: '确认删除',
                    onConfirm: () => {
                      deleteCategory(target);
                      if (activeCategory === target) setActiveCategory('全部');
                      flash(`已删除分类「${target}」`);
                      setConfirmState(null);
                    },
                  });
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                <Trash2 className="size-3.5" /> 删除分类
              </button>
          </>
        )}
      </AnchoredMenu>

      {/* Blank Canvas Right-Click Context Menu */}
      <AnchoredMenu
        anchor={blankCtxMenu}
        onClose={() => setBlankCtxMenu(null)}
        className="w-48"
      >
        <button
          type="button"
          onClick={() => {
            setBlankCtxMenu(null);
            createDocument('', currentFolder ? currentFolder.id : null, {
              category: activeCategory !== '全部' ? activeCategory : undefined,
            });
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <FileText className="w-3.5 h-3.5 text-slate-500" /> 新建文档
        </button>
        <button
          type="button"
          onClick={() => {
            setBlankCtxMenu(null);
            setCreatingFolder(true);
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <FolderPlus className="w-3.5 h-3.5 text-slate-500" /> 新建文件夹
        </button>
        <button
          type="button"
          onClick={() => {
            setBlankCtxMenu(null);
            void handleImport();
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Upload className="w-3.5 h-3.5 text-slate-500" /> 导入文件 (.md/.opml/.suiji)
        </button>
        <button
          type="button"
          onClick={() => {
            setBlankCtxMenu(null);
            setMainView('templates');
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <LayoutTemplate className="w-3.5 h-3.5 text-slate-500" /> 从模板创建
        </button>
        <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
        <div className="px-2.5 pt-0.5 pb-1 text-[10px] text-slate-400">排序方式</div>
        {(
          [
            { id: 'manual', label: '自由排序（支持拖拽）' },
            { id: 'updated', label: '按修改日期' },
            { id: 'created', label: '按创建日期' },
            { id: 'title', label: '按名称 A → Z' },
            { id: 'title-desc', label: '按名称 Z → A' },
          ] as const
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              setSortBy(opt.id);
              setBlankCtxMenu(null);
            }}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1 text-[11px] transition ${
              sortBy === opt.id
                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <span>{opt.label}</span>
          </button>
        ))}
      </AnchoredMenu>

      {/* Trash Marquee Selection Box (Portal to body so @container / transform NEVER offsets coordinates!) */}
      {trashMarquee &&
        (Math.abs(trashMarquee.x2 - trashMarquee.x1) > 6 || Math.abs(trashMarquee.y2 - trashMarquee.y1) > 6) &&
        createPortal(
          <div
            style={{
              left: Math.min(trashMarquee.x1, trashMarquee.x2),
              top: Math.min(trashMarquee.y1, trashMarquee.y2),
              width: Math.abs(trashMarquee.x2 - trashMarquee.x1),
              height: Math.abs(trashMarquee.y2 - trashMarquee.y1),
            }}
            className="fixed z-[9950] pointer-events-none border border-[var(--ui-accent)] bg-[var(--ui-accent-soft)]/55 rounded-md"
          />,
          document.body
        )}

      {/* Normal Views Floating Batch Action Bar — rendered via Portal to document.body pinned at TOP center! */}
      {sidebarFilter !== 'trash' &&
        (selectedDocIds.length > 0 || selectedFolderIds.length > 0) &&
        createPortal(
          <div className="fixed top-[88px] left-1/2 -translate-x-1/2 z-[9900] flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-4 py-2 shadow-2xl text-xs animate-pop">
          <span className="font-semibold text-[var(--ui-accent-text)]">
            已选 {selectedFolderIds.length > 0 ? `${selectedFolderIds.length} 个文件夹` : ''}
            {selectedFolderIds.length > 0 && selectedDocIds.length > 0 ? ' · ' : ''}
            {selectedDocIds.length > 0 ? `${selectedDocIds.length} 篇文档` : ''}
          </span>

          {/* Batch Move to Folder */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setBatchMoveOpen((v) => !v);
                setBatchCatOpen(false);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] text-[var(--ui-accent-text)] px-2.5 py-1 font-medium hover:bg-[var(--ui-accent-hover)]"
            >
              <FolderInput className="size-3.5" /> 移动到…
            </button>
            {batchMoveOpen && (
              <div className="absolute top-full left-0 mt-2 w-48 max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    selectedDocIds.forEach((id) => moveDocumentToFolder(id, null));
                    selectedFolderIds.forEach((id) => moveFolderToParent(id, null));
                    flash('已移动到根目录');
                    setSelectedDocIds([]);
                    setSelectedFolderIds([]);
                    setBatchMoveOpen(false);
                  }}
                  className="w-full text-left rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  根目录
                </button>
                {folders
                  .filter((f) => !selectedFolderIds.includes(f.id))
                  .map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        selectedDocIds.forEach((id) => moveDocumentToFolder(id, f.id));
                        selectedFolderIds.forEach((id) => moveFolderToParent(id, f.id));
                        flash(`已移动到「${f.name}」`);
                        setSelectedDocIds([]);
                        setSelectedFolderIds([]);
                        setBatchMoveOpen(false);
                      }}
                      className="w-full text-left truncate rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      📁 {f.name}
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Batch Categorize */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setBatchCatOpen((v) => !v);
                setBatchMoveOpen(false);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2.5 py-1 font-medium hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <Tag className="size-3.5" /> 分类到…
            </button>
            {batchCatOpen && (
              <div className="absolute top-full left-0 mt-2 w-40 max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl space-y-0.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      selectedDocIds.forEach((id) => updateDocumentPatch(id, { category: cat }));
                      selectedFolderIds.forEach((id) => categorizeFolder(id, cat));
                      flash(`已归类到「${cat}」`);
                      setSelectedDocIds([]);
                      setSelectedFolderIds([]);
                      setBatchCatOpen(false);
                    }}
                    className="w-full text-left truncate rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {cat}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    selectedDocIds.forEach((id) => updateDocumentPatch(id, { category: undefined }));
                    selectedFolderIds.forEach((id) => categorizeFolder(id, undefined));
                    flash('已取消分类');
                    setSelectedDocIds([]);
                    setSelectedFolderIds([]);
                    setBatchCatOpen(false);
                  }}
                  className="w-full text-left rounded-lg px-2.5 py-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  取消分类
                </button>
              </div>
            )}
          </div>

          {selectedDocIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                selectedDocIds.forEach((id) => updateDocumentPatch(id, { starred: true }));
                flash(`已将 ${selectedDocIds.length} 篇文档加入星标收藏`);
                setSelectedDocIds([]);
                setSelectedFolderIds([]);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2.5 py-1 font-medium hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <Star className="size-3.5 text-amber-500" /> 收藏
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const dIds = [...selectedDocIds];
              const fIds = [...selectedFolderIds];
              setConfirmState({
                title: `确认删除所选的 ${dIds.length + fIds.length} 项？`,
                description: '文档将移入回收站（可恢复），文件夹删除后其内部文档保留至根目录。',
                confirmLabel: '确认删除',
                onConfirm: () => {
                  dIds.forEach((id) => softDeleteDocument(id));
                  fIds.forEach((id) => deleteFolder(id));
                  setSelectedDocIds([]);
                  setSelectedFolderIds([]);
                  setConfirmState(null);
                  flash(`已删除 ${dIds.length + fIds.length} 项`);
                },
              });
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 px-2.5 py-1 font-medium hover:bg-rose-100"
          >
            <Trash2 className="size-3.5" /> 删除所选
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedDocIds([]);
              setSelectedFolderIds([]);
              setBatchMoveOpen(false);
              setBatchCatOpen(false);
            }}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <X className="size-3.5" />
          </button>
        </div>,
          document.body
        )}

      {/* Trash Floating Batch Action Bar — rendered via Portal pinned at TOP center! */}
      {sidebarFilter === 'trash' &&
        selectedTrashIds.length > 0 &&
        createPortal(
          <div className="fixed top-[88px] left-1/2 -translate-x-1/2 z-[9900] flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-4 py-2 shadow-2xl text-xs animate-pop">
          <span className="font-semibold text-[var(--ui-accent-text)]">
            已选 {selectedTrashIds.length} 篇
          </span>
          <button
            type="button"
            onClick={() => {
              batchRestoreDocuments(selectedTrashIds);
              flash(`已还原 ${selectedTrashIds.length} 篇文档`);
              setSelectedTrashIds([]);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] text-[var(--ui-accent-text)] px-3 py-1 font-medium hover:bg-[var(--ui-accent-hover)]"
          >
            <RotateCcw className="size-3.5" /> 批量还原
          </button>
          <button
            type="button"
            onClick={() => {
              const ids = [...selectedTrashIds];
              setConfirmState({
                title: `彻底删除选中的 ${ids.length} 篇文档？`,
                description: '彻底删除后无法恢复，请确认。',
                confirmLabel: '彻底删除',
                onConfirm: () => {
                  batchPermanentlyDeleteDocuments(ids);
                  setSelectedTrashIds([]);
                  setConfirmState(null);
                  flash(`已彻底删除 ${ids.length} 篇文档`);
                },
              });
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 px-3 py-1 font-medium hover:bg-rose-100"
          >
            <Trash2 className="size-3.5" /> 彻底删除
          </button>
          <button
            type="button"
            onClick={() => setSelectedTrashIds([])}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <X className="size-3.5" />
          </button>
        </div>,
          document.body
        )}

      {/* Trash Right-Click Context Menu */}
      <AnchoredMenu
        anchor={trashCtxMenu ? { x: trashCtxMenu.x, y: trashCtxMenu.y } : null}
        onClose={() => setTrashCtxMenu(null)}
        className="w-48"
      >
        {trashCtxMenu && (
          <>
            <div className="px-2.5 py-1 text-[10px] text-slate-400">
              回收站操作（{trashCtxMenu.ids.length} 篇）
            </div>
            <button
              type="button"
              onClick={() => {
                batchRestoreDocuments(trashCtxMenu.ids);
                flash(`已还原 ${trashCtxMenu.ids.length} 篇文档`);
                setSelectedTrashIds([]);
                setTrashCtxMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RotateCcw className="size-3.5 text-[var(--ui-accent)]" /> 还原所选文档
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedTrashIds(visibleDocs.map((d) => d.id));
                setTrashCtxMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Check className="size-3.5 text-slate-400" /> 全选当前列表
            </button>
            <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
            <button
              type="button"
              onClick={() => {
                const ids = [...trashCtxMenu.ids];
                setTrashCtxMenu(null);
                setConfirmState({
                  title: `彻底删除选中的 ${ids.length} 篇文档？`,
                  description: '彻底删除后无法恢复。',
                  confirmLabel: '彻底删除',
                  onConfirm: () => {
                    batchPermanentlyDeleteDocuments(ids);
                    setSelectedTrashIds([]);
                    setConfirmState(null);
                    flash(`已彻底删除 ${ids.length} 篇文档`);
                  },
                });
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="size-3.5" /> 永久删除所选
            </button>
          </>
        )}
      </AnchoredMenu>

      <ConfirmDialog
        open={!!confirmState}
        title={confirmState?.title ?? ''}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
};
