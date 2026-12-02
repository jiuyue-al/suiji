import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  ArrowLeft,
  MessageSquarePlus,
  ArrowUp,
  Plus,
  AtSign,
  FileText,
  Sparkles,
  Settings,
  Settings2,
  Loader2,
  CheckCircle2,
  Play,
  Folder,
  FolderOpen,
  HardDrive,
  Mic,
  MicOff,
  Image as ImageIcon,
  Music,
  Film,
  CheckCheck,
} from 'lucide-react';
import { DocumentItem } from '../types';
import { DEFAULT_AI_PROVIDERS, useWorkspaceStore } from '../store/useWorkspaceStore';
import { callAIChat, ChatContentPart, ChatMessage } from '../utils/aiClient';
import {
  cleanImportedDocTitle,
  exportToMarkdown,
  parseMarkdown,
  parseObsidianMarkdown,
  parseOpml,
} from '../utils/importExport';
import { createNode } from '../utils/tree';
import { AIProviderManager, ModelQuickSwitcher } from './AIProviderManager';
import { useResizablePanel } from '../utils/useResizablePanel';
import { CloverAIIcon } from './CloverAIIcon';
import { AnchoredMenu } from './AnchoredMenu';
import { SharedAsrEngine, useSharedVoiceInput } from '../utils/useVoiceInput';
import { useIsMobile } from '../utils/platform';

interface WorkspaceAction {
  type:
    | 'create_document'
    | 'update_current_outline'
    | 'create_folder'
    | 'create_sticky_note'
    | 'create_kanban_task'
    | 'categorize_doc'
    | 'create_template'
    | 'import_local_folder'
    | 'import_local_files';
  label: string;
  title?: string;
  markdown?: string;
  folderName?: string;
  category?: string;
  content?: string;
  startDate?: string;
  endDate?: string;
  statusLabel?: string;
  docTitle?: string;
  /** 本地导入专用字段 */
  path?: string;
  paths?: string[];
  targetFolderName?: string;
  preserveSubfolders?: boolean;
  categoryMapping?: Record<string, string>;
  excludeFolders?: string[];
  includePaths?: string[];
  importImages?: boolean;
  maxFiles?: number;
  applied?: boolean;
  running?: boolean;
  resultSummary?: string;
}

interface MountedLocalFolder {
  id: string;
  dir: string;
  name: string;
  sourceType: 'obsidian' | 'logseq' | 'notion' | 'generic';
  noteFiles: number;
  totalFiles: number;
}

interface LocalReadToolCall {
  tool: 'list_dir' | 'read_file' | 'search_files';
  path: string;
  maxDepth?: number;
  maxEntries?: number;
  maxChars?: number;
  query?: string;
  ext?: string;
}

interface AssistantAttachment {
  id: string;
  kind: 'image' | 'document' | 'audio' | 'video';
  name: string;
  content?: string;
  dataUrl?: string;
}

interface AssistantMsg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachedDocTitles?: string[];
  attachedImages?: Array<{ name: string; dataUrl: string }>;
  toolTrace?: string[];
  actions?: WorkspaceAction[];
}

function getSourceTypeLabel(sourceType?: 'obsidian' | 'logseq' | 'notion' | 'generic'): string {
  switch (sourceType) {
    case 'obsidian':
      return 'Obsidian 笔记库';
    case 'logseq':
      return 'Logseq 笔记库';
    case 'notion':
      return 'Notion 导出库';
    default:
      return '本地文件夹';
  }
}

function parseReadToolsFromReply(raw: string): { cleanedText: string; calls: LocalReadToolCall[] } {
  const calls: LocalReadToolCall[] = [];
  const regex = /```suiji-read\s*([\s\S]*?)```/gi;
  const cleanedText = raw
    .replace(regex, (_match, jsonBody: string) => {
      try {
        const parsed = JSON.parse(jsonBody.trim());
        const list = Array.isArray(parsed) ? parsed : [parsed];
        for (const item of list) {
          if (
            item &&
            typeof item === 'object' &&
            (item.tool === 'list_dir' || item.tool === 'read_file' || item.tool === 'search_files') &&
            typeof item.path === 'string' &&
            item.path.trim()
          ) {
            calls.push(item as LocalReadToolCall);
          }
        }
      } catch {
        // ignore malformed block
      }
      return '';
    })
    .trim();
  return { cleanedText, calls };
}

function parseActionsFromReply(raw: string): { displayText: string; actions: WorkspaceAction[] } {
  const actions: WorkspaceAction[] = [];
  const regex = /```mubu-action\s*([\s\S]*?)```/gi;
  const displayText = raw
    .replace(/```suiji-read\s*[\s\S]*?```/gi, '')
    .replace(regex, (_match, jsonBody: string) => {
      try {
        const parsed = JSON.parse(jsonBody.trim());
        const list = Array.isArray(parsed) ? parsed : [parsed];
        for (const item of list) {
          if (item && typeof item === 'object' && item.type) {
            actions.push({
              ...item,
              label: item.label || getDefaultActionLabel(item),
            });
          }
        }
      } catch {
        // ignore malformed block
      }
      return '';
    })
    .trim();

  return { displayText, actions };
}

function getDefaultActionLabel(a: WorkspaceAction): string {
  switch (a.type) {
    case 'create_document':
      return `创建文档「${a.title || '新文档'}」`;
    case 'update_current_outline':
      return '将整理后的大纲写入当前文档';
    case 'create_folder':
      return `新建文件夹「${a.folderName || '新文件夹'}」`;
    case 'create_sticky_note':
      return '在便利贴墙贴上一张新便签';
    case 'create_kanban_task':
      return `添加看板排期「${a.title || '新任务'}」`;
    case 'categorize_doc':
      return `将「${a.docTitle || '文档'}」归类到「${a.category || ''}」`;
    case 'create_template':
      return `保存模板「${a.title || '新模板'}」到模板中心`;
    case 'import_local_folder':
      return `批量导入本地目录到「${a.targetFolderName || a.folderName || '导入笔记'}」`;
    case 'import_local_files':
      return `导入 ${a.paths?.length || 1} 个本地文件到「${a.targetFolderName || a.folderName || '随记'}」`;
    default:
      return '执行工作区操作';
  }
}

/**
 * 只有「真的把文档 / 文件夹拖进来」时才显示投放高亮。
 * 之前只要鼠标拖动任何东西（选中文字、拖片段、拖滚动条）经过面板，
 * 都会触发 dragover 并弹出「松手即可将文档加入…」，属于误报。
 */
function isAssistantDropDrag(e: React.DragEvent): boolean {
  const dt = e.dataTransfer;
  if (!dt) return false;
  const types = dt.types ? Array.from(dt.types as ArrayLike<string>) : [];
  return (
    types.includes('application/x-mubu-doc') ||
    types.includes('application/x-mubu-docs') ||
    types.includes('application/x-mubu-folder') ||
    types.includes('Files')
  );
}

export const AIAssistantDrawer: React.FC = () => {
  const {
    aiAssistantOpen,
    setAiAssistantOpen,
    documents,
    folders,
    categories,
    kanbanColumns,
    activeDocumentId,
    mainView,
    settings,
    createDocument,
    createFolder,
    updateDocumentNodes,
    updateDocumentPatch,
    addStickyNote,
    addCategory,
    addCustomTemplate,
    tidyActiveDocument,
    autoClassifyDocuments,
    selectDocument,
    setMainView,
    setSettingsOpen,
  } = useWorkspaceStore();

  const [messages, setMessages] = useState<AssistantMsg[]>([]);
  const [input, setInput] = useState('');
  const [attachedDocIds, setAttachedDocIds] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<AssistantAttachment[]>([]);
  const [mountedFolders, setMountedFolders] = useState<MountedLocalFolder[]>([]);
  const [localAccessEnabled, setLocalAccessEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('suiji-ai-local-access');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const hasLocalFsBridge = Boolean(window.electronAPI?.aiListLocalDir);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [attachingStatus, setAttachingStatus] = useState('');
  const [inputHeight, setInputHeight] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('suiji-ai-input-height'));
      return Number.isFinite(saved) && saved >= 56 && saved <= 380 ? saved : 76;
    } catch {
      return 76;
    }
  });
  const inputResizeRef = useRef<{ startY: number; startH: number } | null>(null);
  const [mentionOpen, setMentionOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [dragOverDrawer, setDragOverDrawer] = useState(false);
  const [showApiPanel, setShowApiPanel] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState('');
  const [voiceMenu, setVoiceMenu] = useState<{ x: number; y: number } | null>(null);
  const voice = useSharedVoiceInput({
    onText: (seg) => setInput((prev) => (prev.trim() ? `${prev.trim()}${/[，。！？；：]$/.test(prev.trim()) ? '' : ' '}${seg}` : seg)),
    onReplaceLast: (oldSeg, newSeg) =>
      setInput((prev) => {
        const idx = prev.lastIndexOf(oldSeg);
        if (idx === -1) return prev;
        return `${prev.slice(0, idx)}${newSeg}${prev.slice(idx + oldSeg.length)}`;
      }),
  });
  const voiceActive = voice.active;
  const voiceInterim = voice.interim;
  const stopAssistantVoice = voice.stop;
  const toggleAssistantVoice = voice.toggle;

  const isMobile = useIsMobile();
  const listEndRef = useRef<HTMLDivElement>(null);
  const drawerPanel = useResizablePanel({
    storageKey: 'suiji-ai-drawer-width',
    defaultWidth: 400,
    minWidth: 300,
    maxWidth: 820,
    side: 'right',
    reserve: 460,
  });

  const activeDocs = useMemo(() => documents.filter((d) => !d.deleted), [documents]);
  const currentDoc = activeDocs.find((d) => d.id === activeDocumentId) ?? null;

  // Auto-attach active document when opening assistant in editor mode
  useEffect(() => {
    if (aiAssistantOpen && mainView === 'editor' && activeDocumentId) {
      setAttachedDocIds((prev) => (prev.length === 0 ? [activeDocumentId] : prev));
    }
  }, [aiAssistantOpen, mainView, activeDocumentId]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Show ALL documents in workspace sorted by recent updates (must stay above early return!)
  const mentionCandidates = useMemo(() => {
    const q = mentionQuery.trim().toLowerCase();
    const list = q
      ? activeDocs.filter((d) => {
          const folderName = folders.find((f) => f.id === d.folderId)?.name ?? '';
          return d.title.toLowerCase().includes(q) || folderName.toLowerCase().includes(q);
        })
      : [...activeDocs].sort((a, b) => b.updatedAt - a.updatedAt);
    return list;
  }, [activeDocs, folders, mentionQuery]);

  // Keep drawer mounted with symmetric slide/collapse animation (desktop 0fr<->1fr, mobile translateX)
  const providers = settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
  const activeProvider =
    providers.find((p) => p.id === settings.activeProviderId) ?? providers[0];
  const hasApiKey = Boolean(activeProvider?.apiKey?.trim());

  const attachedDocs: DocumentItem[] = attachedDocIds
    .map((id) => activeDocs.find((d) => d.id === id))
    .filter((d): d is DocumentItem => Boolean(d));

  // Accept dragging single or multiple documents, folders, OR local files (images/docs/audio/video)!
  const handleDropIntoAssistant = (e: React.DragEvent) => {
    const multiDocsRaw = e.dataTransfer.getData('application/x-mubu-docs');
    if (multiDocsRaw) {
      try {
        const ids: string[] = JSON.parse(multiDocsRaw);
        const valid = ids.filter((id) => activeDocs.some((d) => d.id === id));
        if (valid.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          setDragOverDrawer(false);
          setAttachedDocIds((prev) => Array.from(new Set([...prev, ...valid])));
          return;
        }
      } catch {
        // ignore
      }
    }

    const folderId = e.dataTransfer.getData('application/x-mubu-folder');
    const docId =
      e.dataTransfer.getData('application/x-mubu-doc') || e.dataTransfer.getData('text/plain');

    if (folderId) {
      e.preventDefault();
      e.stopPropagation();
      setDragOverDrawer(false);
      const folderDocs = activeDocs.filter((d) => d.folderId === folderId).slice(0, 20);
      if (folderDocs.length > 0) {
        setAttachedDocIds((prev) => Array.from(new Set([...prev, ...folderDocs.map((d) => d.id)])));
      }
      return;
    }

    if (docId && activeDocs.some((d) => d.id === docId)) {
      e.preventDefault();
      e.stopPropagation();
      setDragOverDrawer(false);
      setAttachedDocIds((prev) => (prev.includes(docId) ? prev : [...prev, docId]));
      return;
    }

    const droppedFiles = Array.from(e.dataTransfer.files || []);
    if (droppedFiles.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      setDragOverDrawer(false);
      void ingestDroppedFiles(droppedFiles);
      return;
    }
    setDragOverDrawer(false);
  };

  const toggleLocalAccess = () => {
    setLocalAccessEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('suiji-ai-local-access', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleMountLocalFolder = async () => {
    setAttachMenuOpen(false);
    if (!window.electronAPI?.aiPickLocalFolder) return;
    setAttachingStatus('正在扫描本地文件夹…');
    try {
      const res = await window.electronAPI.aiPickLocalFolder();
      if (res.ok && res.dir) {
        if (!localAccessEnabled) {
          setLocalAccessEnabled(true);
          try {
            localStorage.setItem('suiji-ai-local-access', '1');
          } catch {
            // ignore
          }
        }
        setMountedFolders((prev) => {
          if (prev.some((f) => f.dir.toLowerCase() === res.dir!.toLowerCase())) return prev;
          return [
            ...prev,
            {
              id: `lf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              dir: res.dir!,
              name: res.name || '本地文件夹',
              sourceType: res.sourceType || 'generic',
              noteFiles: res.noteFiles ?? 0,
              totalFiles: res.totalFiles ?? 0,
            },
          ];
        });
      }
    } finally {
      setAttachingStatus('');
    }
  };

  const setActionState = (
    msgId: string,
    actionIdx: number,
    patch: Partial<Pick<WorkspaceAction, 'applied' | 'running' | 'resultSummary'>>
  ) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.actions
          ? {
              ...m,
              actions: m.actions.map((a, idx) => (idx === actionIdx ? { ...a, ...patch } : a)),
            }
          : m
      )
    );
  };

  const ensureFolderByPath = (pathSegments: string[], rootParentId: string | null = null): string | null => {
    let parentId = rootParentId;
    for (const rawSeg of pathSegments) {
      const seg = rawSeg.trim();
      if (!seg || seg === '.') continue;
      const currentFolders = useWorkspaceStore.getState().folders;
      const existing = currentFolders.find(
        (f) => (f.parentId ?? null) === parentId && f.name.toLowerCase() === seg.toLowerCase()
      );
      if (existing) {
        parentId = existing.id;
      } else {
        parentId = createFolder(seg, parentId);
      }
    }
    return parentId;
  };

  const executeAction = async (msgId: string, actionIdx: number, action: WorkspaceAction) => {
    if (action.applied || action.running) return;
    const today = new Date().toISOString().slice(0, 10);

    if (action.type === 'import_local_folder' && action.path) {
      if (!window.electronAPI?.aiScanKnowledgeFolder) {
        setActionState(msgId, actionIdx, { resultSummary: '仅桌面端支持读取本地目录' });
        return;
      }
      setActionState(msgId, actionIdx, { running: true });
      try {
        const scan = await window.electronAPI.aiScanKnowledgeFolder({
          dirPath: action.path,
          excludeFolders: action.excludeFolders,
          includePaths: action.includePaths,
          importImages: action.importImages !== false,
          maxFiles: action.maxFiles ?? 200,
        });
        if (!scan.ok || !scan.files) {
          setActionState(msgId, actionIdx, {
            running: false,
            resultSummary: `导入失败：${scan.error || '无法读取目录'}`,
          });
          return;
        }
        const rootName = (action.targetFolderName || action.folderName || scan.name || '导入笔记').trim();
        const beforeFolderCount = useWorkspaceStore.getState().folders.length;
        const rootFolderId = ensureFolderByPath([rootName], null);
        const preserveSubfolders = action.preserveSubfolders !== false;
        let importedDocs = 0;

        for (const file of scan.files) {
          const targetFolderId =
            preserveSubfolders && file.folderPath
              ? ensureFolderByPath(file.folderPath.split('/').filter(Boolean), rootFolderId)
              : rootFolderId;

          let title = cleanImportedDocTitle(file.fileName);
          let nodes = [createNode('')];
          let detectedCat: string | undefined;

          if (file.ext === '.opml') {
            const parsed = parseOpml(file.content, file.fileName);
            title = parsed.title;
            nodes = parsed.nodes;
          } else {
            const parsed = parseObsidianMarkdown(file.content, file.fileName, file.images);
            title = parsed.title;
            nodes = parsed.nodes;
            detectedCat = parsed.category;
          }

          let mappedCat = action.category;
          if (action.categoryMapping) {
            const relLower = file.relativePath.toLowerCase();
            for (const [key, val] of Object.entries(action.categoryMapping)) {
              if (key && val && (relLower.includes(key.toLowerCase()) || file.folderPath.toLowerCase().includes(key.toLowerCase()))) {
                mappedCat = val;
                break;
              }
            }
          }
          const finalCat = mappedCat || detectedCat;
          if (finalCat && !useWorkspaceStore.getState().categories.includes(finalCat)) {
            addCategory(finalCat);
          }

          createDocument(
            title,
            targetFolderId,
            {
              nodes,
              category: finalCat,
            },
            false
          );
          importedDocs++;
        }

        const createdFolders = Math.max(0, useWorkspaceStore.getState().folders.length - beforeFolderCount);
        const imgPart = scan.importedImagesCount ? `、${scan.importedImagesCount} 张图片` : '';
        const truncPart = scan.truncated ? `（共 ${scan.totalMatched} 篇，已按上限导入前 ${importedDocs} 篇）` : '';
        setActionState(msgId, actionIdx, {
          running: false,
          applied: true,
          resultSummary: `已导入 ${importedDocs} 篇文档${createdFolders > 0 ? `、${createdFolders} 个文件夹` : ''}${imgPart}${truncPart}`,
        });
      } catch (err) {
        setActionState(msgId, actionIdx, {
          running: false,
          resultSummary: `导入出错：${err instanceof Error ? err.message : String(err)}`,
        });
      }
      return;
    }

    if (action.type === 'import_local_files' && action.paths && action.paths.length > 0) {
      if (!window.electronAPI?.aiReadLocalFile) {
        setActionState(msgId, actionIdx, { resultSummary: '仅桌面端支持读取本地文件' });
        return;
      }
      setActionState(msgId, actionIdx, { running: true });
      try {
        const targetFolderName = (action.targetFolderName || action.folderName || '').trim();
        const targetFolderId = targetFolderName ? ensureFolderByPath([targetFolderName], null) : null;
        if (action.category && !useWorkspaceStore.getState().categories.includes(action.category)) {
          addCategory(action.category);
        }
        let importedDocs = 0;
        for (const p of action.paths) {
          const readRes = await window.electronAPI.aiReadLocalFile({ filePath: p, maxChars: 60000 });
          if (!readRes.ok || readRes.content === undefined) continue;
          const fileName = readRes.fileName || p.split(/[\\/]/).pop() || '导入文档';
          if (readRes.ext === '.opml') {
            const parsed = parseOpml(readRes.content, fileName);
            createDocument(parsed.title, targetFolderId, { nodes: parsed.nodes, category: action.category }, action.paths.length === 1);
          } else {
            const parsed = parseObsidianMarkdown(readRes.content, fileName);
            const cat = action.category || parsed.category;
            if (cat && !useWorkspaceStore.getState().categories.includes(cat)) addCategory(cat);
            createDocument(parsed.title, targetFolderId, { nodes: parsed.nodes, category: cat }, action.paths.length === 1);
          }
          importedDocs++;
        }
        setActionState(msgId, actionIdx, {
          running: false,
          applied: importedDocs > 0,
          resultSummary: importedDocs > 0 ? `已成功导入 ${importedDocs} 篇本地文件` : '未能读取到可导入的文件',
        });
      } catch (err) {
        setActionState(msgId, actionIdx, {
          running: false,
          resultSummary: `导入出错：${err instanceof Error ? err.message : String(err)}`,
        });
      }
      return;
    }

    if (action.type === 'create_document') {
      const targetFolder = action.folderName
        ? ensureFolderByPath(action.folderName.split('/').filter(Boolean), null)
        : null;
      const parsed = action.markdown
        ? parseMarkdown(action.markdown, action.title || 'AI 生成文档')
        : { title: action.title || 'AI 生成文档', nodes: [createNode(action.content || '')] };
      if (action.category && !useWorkspaceStore.getState().categories.includes(action.category)) addCategory(action.category);
      createDocument(action.title || parsed.title, targetFolder, {
        nodes: parsed.nodes,
        category: action.category,
      });
    } else if (action.type === 'update_current_outline') {
      const targetDoc = attachedDocs[0] ?? currentDoc;
      if (targetDoc && action.markdown) {
        const parsed = parseMarkdown(action.markdown, targetDoc.title);
        updateDocumentNodes(targetDoc.id, parsed.nodes, true);
        selectDocument(targetDoc.id);
      }
    } else if (action.type === 'create_folder' && action.folderName) {
      ensureFolderByPath(action.folderName.split('/').filter(Boolean), null);
    } else if (action.type === 'create_sticky_note') {
      addStickyNote(action.content || action.title || '', 'yellow', {
        title: action.title,
        style: 'checklist',
        x: 60 + Math.round(Math.random() * 240),
        y: 50 + Math.round(Math.random() * 140),
      });
      setMainView('notes');
    } else if (action.type === 'create_kanban_task') {
      const col =
        kanbanColumns.find((c) => action.statusLabel && c.label.includes(action.statusLabel)) ??
        kanbanColumns[0];
      const parsed = action.markdown
        ? parseMarkdown(action.markdown, action.title || '新排期任务')
        : { title: action.title || '新排期任务', nodes: [createNode(action.content || '')] };
      createDocument(
        action.title || parsed.title,
        null,
        {
          projectStatus: col?.id ?? 'idea',
          startDate: action.startDate || today,
          endDate: action.endDate || action.startDate || today,
          timelineColor: col?.color,
          summary: action.content?.slice(0, 120),
          nodes: parsed.nodes,
        },
        false
      );
      setMainView('kanban');
    } else if (action.type === 'categorize_doc' && action.category) {
      if (!useWorkspaceStore.getState().categories.includes(action.category)) addCategory(action.category);
      const doc = action.docTitle
        ? activeDocs.find((d) => d.title.includes(action.docTitle!))
        : attachedDocs[0] ?? currentDoc;
      if (doc) updateDocumentPatch(doc.id, { category: action.category });
    } else if (action.type === 'create_template') {
      const parsed = action.markdown
        ? parseMarkdown(action.markdown, action.title || 'AI 定制模板')
        : { title: action.title || 'AI 定制模板', nodes: [createNode('模块一')] };
      addCustomTemplate({
        title: action.title || parsed.title,
        subtitle: action.content || '由 AI 智能助手创建的自定义模板',
        category: action.category || 'AI 创作',
        accent: 'from-[#6b8aa8] to-[#4a6785]',
        colorTag: 'blue',
        nodes: parsed.nodes,
      });
      setMainView('templates');
    }

    setActionState(msgId, actionIdx, { applied: true });
  };

  const executeAllActions = async (msgId: string, actions: WorkspaceAction[]) => {
    for (let i = 0; i < actions.length; i++) {
      if (!actions[i].applied && !actions[i].running) {
        await executeAction(msgId, i, actions[i]);
      }
    }
  };

  const ingestDroppedFiles = async (files: File[]) => {
    for (const file of files) {
      const lower = file.name.toLowerCase();
      const filePath = (file as File & { path?: string }).path;

      // If user dropped a local folder from Explorer/Finder, mount it for AI local reading
      if (filePath && !file.type && window.electronAPI?.aiListLocalDir) {
        const dirProbe = await window.electronAPI.aiListLocalDir({
          dirPath: filePath,
          maxDepth: 2,
          maxEntries: 60,
        });
        if (dirProbe.ok && dirProbe.dirPath) {
          setMountedFolders((prev) => {
            if (prev.some((f) => f.dir.toLowerCase() === dirProbe.dirPath!.toLowerCase())) return prev;
            return [
              ...prev,
              {
                id: `lf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                dir: dirProbe.dirPath!,
                name: dirProbe.name || file.name,
                sourceType: dirProbe.sourceType || 'generic',
                noteFiles: dirProbe.totalNoteFiles ?? 0,
                totalFiles: dirProbe.entries?.length ?? 0,
              },
            ];
          });
          continue;
        }
      }

      if (file.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg)$/.test(lower)) {
        const dataUrl = await new Promise<string | null>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(file);
        });
        if (dataUrl) {
          setAttachments((prev) => [
            ...prev,
            { id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, kind: 'image', name: file.name, dataUrl },
          ]);
        }
      } else if (/\.(mp3|wav|m4a|ogg|flac|aac|wma)$/.test(lower) || file.type.startsWith('audio/')) {
        await attachAudioOrVideoByPath('audio', file.name, filePath);
      } else if (/\.(mp4|mov|mkv|webm|avi|m4v)$/.test(lower) || file.type.startsWith('video/')) {
        await attachAudioOrVideoByPath('video', file.name, filePath);
      } else if (filePath && /\.(docx|pdf|doc|html|htm)$/.test(lower) && window.electronAPI?.aiReadLocalFile) {
        setAttachingStatus(`正在解析 ${file.name}…`);
        try {
          const readRes = await window.electronAPI.aiReadLocalFile({ filePath, maxChars: 12000 });
          setAttachments((prev) => [
            ...prev,
            {
              id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              kind: 'document',
              name: file.name,
              content: readRes.ok && readRes.content ? readRes.content : `（已附加文档：${file.name}）`,
            },
          ]);
        } finally {
          setAttachingStatus('');
        }
      } else {
        const txt = await file.text().catch(() => '');
        setAttachments((prev) => [
          ...prev,
          {
            id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: 'document',
            name: file.name,
            content: txt.slice(0, 12000) || `（已附加文档：${file.name}）`,
          },
        ]);
      }
    }
  };

  const attachAudioOrVideoByPath = async (kind: 'audio' | 'video', fileName: string, filePath?: string) => {
    let transcribed = '';
    if (filePath && window.electronAPI?.asrTranscribe) {
      setAttachingStatus(`正在提取${kind === 'video' ? '视频' : '音频'}语音文字：${fileName}…`);
      try {
        const res = await window.electronAPI.asrTranscribe({
          filePath,
          lang: 'zh',
          size: localStorage.getItem('suiji-asr-size') || 'small',
          fast: false,
        });
        if (res.ok && res.text?.trim()) {
          transcribed = res.text.trim();
        }
      } catch {
        // ignore, fall back to metadata note
      } finally {
        setAttachingStatus('');
      }
    }
    setAttachments((prev) => [
      ...prev,
      {
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind,
        name: fileName,
        content: transcribed
          ? `【${kind === 'video' ? '视频' : '音频'}转写逐字稿：${fileName}】\n${transcribed.slice(0, 12000)}`
          : `【已附加${kind === 'video' ? '视频' : '音频'}文件：${fileName}】（如需自动提取语音内容，请在「AI 智能创建 → 语音/音频」下载本地语音模型）`,
      },
    ]);
  };

  const handleUploadByKind = async (kind: 'image' | 'document' | 'audio' | 'video') => {
    setAttachMenuOpen(false);
    if (kind === 'image') {
      if (window.electronAPI?.pickImage) {
        const res = await window.electronAPI.pickImage();
        if (res.ok && res.dataUrl) {
          setAttachments((prev) => [
            ...prev,
            {
              id: `att-${Date.now()}`,
              kind: 'image',
              name: res.fileName || '图片',
              dataUrl: res.dataUrl,
            },
          ]);
        }
        return;
      }
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.multiple = true;
      inp.onchange = () => {
        if (inp.files) void ingestDroppedFiles(Array.from(inp.files));
      };
      inp.click();
      return;
    }

    if (kind === 'document') {
      if (window.electronAPI?.pickAndExtractDoc) {
        setAttachingStatus('正在解析文档正文…');
        try {
          const res = await window.electronAPI.pickAndExtractDoc();
          if (res.ok && res.text && res.fileName) {
            setAttachments((prev) => [
              ...prev,
              {
                id: `att-${Date.now()}`,
                kind: 'document',
                name: res.fileName!,
                content: res.text!.slice(0, 12000),
              },
            ]);
          }
        } finally {
          setAttachingStatus('');
        }
        return;
      }
      if (window.electronAPI?.importFile) {
        const res = await window.electronAPI.importFile();
        if (res.ok && res.content && res.fileName) {
          setAttachments((prev) => [
            ...prev,
            {
              id: `att-${Date.now()}`,
              kind: 'document',
              name: res.fileName!,
              content: res.content!.slice(0, 12000),
            },
          ]);
        }
      }
      return;
    }

    if (kind === 'audio' || kind === 'video') {
      if (window.electronAPI?.pickMedia) {
        const res = await window.electronAPI.pickMedia(kind);
        if (res.ok && res.fileName) {
          const rawPath = res.filePath || (res.fileUrl ? decodeURIComponent(res.fileUrl.replace(/^file:\/\/\/?/i, '')) : undefined);
          await attachAudioOrVideoByPath(kind, res.fileName, rawPath);
        }
        return;
      }
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = kind === 'audio' ? 'audio/*' : 'video/*';
      inp.onchange = () => {
        if (inp.files) void ingestDroppedFiles(Array.from(inp.files));
      };
      inp.click();
    }
  };

  const startInputResize = (e: React.PointerEvent) => {
    e.preventDefault();
    inputResizeRef.current = { startY: e.clientY, startH: inputHeight };
    const onMove = (ev: PointerEvent) => {
      if (!inputResizeRef.current) return;
      const dy = inputResizeRef.current.startY - ev.clientY;
      const next = Math.max(56, Math.min(380, inputResizeRef.current.startH + dy));
      setInputHeight(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (inputResizeRef.current) {
        try {
          localStorage.setItem('suiji-ai-input-height', String(inputHeight));
        } catch {
          // ignore
        }
      }
      inputResizeRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const runLocalReadTool = async (
    call: LocalReadToolCall
  ): Promise<{ trace: string; resultText: string }> => {
    if (!window.electronAPI) {
      return { trace: `无法读取 ${call.path}`, resultText: '错误：当前非桌面端环境，无法读取本地路径。' };
    }
    const shortName = call.path.split(/[\\/]/).filter(Boolean).pop() || call.path;
    if (call.tool === 'list_dir' && window.electronAPI.aiListLocalDir) {
      setLoadingStatus(`正在扫描目录：${shortName}…`);
      const res = await window.electronAPI.aiListLocalDir({
        dirPath: call.path,
        maxDepth: call.maxDepth ?? 3,
        maxEntries: call.maxEntries ?? 250,
      });
      if (!res.ok) {
        return { trace: `扫描失败 ${shortName}`, resultText: `list_dir("${call.path}") 失败：${res.error}` };
      }
      const treeLines = (res.entries || [])
        .map((e) => `${e.type === 'dir' ? '[目录]' : '[文件]'} ${e.relativePath}${e.size ? ` (${Math.max(1, Math.round(e.size / 1024))}KB)` : ''}`)
        .join('\n');
      const extSummary = Object.entries(res.extCounts || {})
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12)
        .map(([k, v]) => `${k}:${v}`)
        .join('、');
      return {
        trace: `已扫描 ${shortName} (${res.totalNoteFiles ?? 0} 篇笔记)`,
        resultText: [
          `list_dir("${res.dirPath}") 成功：`,
          `- 识别类型：${getSourceTypeLabel(res.sourceType)}`,
          `- 可导入笔记文件数：${res.totalNoteFiles ?? 0}`,
          `- 文件类型统计：${extSummary || '无'}`,
          res.truncated ? '- （目录较深/文件较多，已截断展示前部分）' : '',
          '目录树：',
          treeLines || '（空目录）',
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    if (call.tool === 'read_file' && window.electronAPI.aiReadLocalFile) {
      setLoadingStatus(`正在读取文件：${shortName}…`);
      const res = await window.electronAPI.aiReadLocalFile({
        filePath: call.path,
        maxChars: call.maxChars ?? 10000,
      });
      if (!res.ok) {
        return { trace: `读取失败 ${shortName}`, resultText: `read_file("${call.path}") 失败：${res.error}` };
      }
      return {
        trace: `已读取 ${res.fileName || shortName}`,
        resultText: `read_file("${res.filePath}") 成功（${res.totalChars ?? 0} 字${res.truncated ? '，已截断' : ''}）：\n${res.content || '（空文件）'}`,
      };
    }

    if (call.tool === 'search_files' && window.electronAPI.aiSearchLocalFiles) {
      setLoadingStatus(`正在检索「${call.query || ''}」…`);
      const res = await window.electronAPI.aiSearchLocalFiles({
        dirPath: call.path,
        query: call.query || '',
        ext: call.ext,
      });
      if (!res.ok) {
        return { trace: `检索失败 ${shortName}`, resultText: `search_files("${call.path}", "${call.query || ''}") 失败：${res.error}` };
      }
      const lines = (res.matches || [])
        .map((m) => `- ${m.relativePath}（命中${m.matchedIn === 'name' ? '文件名' : '正文'}）${m.snippet ? `：${m.snippet}` : ''}`)
        .join('\n');
      return {
        trace: `检索「${call.query || ''}」命中 ${res.matches?.length ?? 0} 项`,
        resultText: `search_files("${res.dirPath}", "${res.query}") 共扫描 ${res.scanned ?? 0} 个文件，命中 ${res.matches?.length ?? 0} 项：\n${lines || '（无匹配结果）'}`,
      };
    }

    return { trace: `未知工具 ${call.tool}`, resultText: `不支持的读取工具：${call.tool}` };
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if ((!text && attachments.length === 0 && mountedFolders.length === 0) || loading) return;

    const currentAttachments = attachments.slice();
    const currentMountedFolders = mountedFolders.slice();
    const imgAttachments = currentAttachments
      .filter((a) => a.kind === 'image' && a.dataUrl)
      .map((a) => ({ name: a.name, dataUrl: a.dataUrl! }));
    const fileLabelPrefix = (k: AssistantAttachment['kind']) =>
      k === 'image' ? '🖼️' : k === 'audio' ? '🎵' : k === 'video' ? '🎬' : '📄';

    const userMsg: AssistantMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content:
        text ||
        (currentMountedFolders.length > 0
          ? `请帮我分析并整理挂载的本地目录：${currentMountedFolders.map((f) => f.name).join('、')}`
          : `请分析我上传的 ${currentAttachments.length} 个附件`),
      attachedDocTitles: [
        ...attachedDocs.map((d) => d.title || '无标题文档'),
        ...currentMountedFolders.map((f) => `📁 ${f.name} (${f.noteFiles}篇)`),
        ...currentAttachments.map((a) => `${fileLabelPrefix(a.kind)} ${a.name}`),
      ],
      attachedImages: imgAttachments.length > 0 ? imgAttachments : undefined,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInput('');
    setAttachments([]);
    setMentionOpen(false);
    setAttachMenuOpen(false);

    // Offline helpful shortcuts when no API key is configured yet
    if (!hasApiKey || !activeProvider) {
      if (currentMountedFolders.length > 0) {
        const importActions: WorkspaceAction[] = currentMountedFolders.map((f) => ({
          type: 'import_local_folder',
          label: `一键导入「${f.name}」（${getSourceTypeLabel(f.sourceType)}，${f.noteFiles} 篇笔记）`,
          path: f.dir,
          targetFolderName: f.name,
          preserveSubfolders: true,
          importImages: true,
        }));
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content:
              '即使尚未配置云端 API Key，也可以直接将已挂载的本地笔记库完整导入随记（保留原目录层级、Obsidian 标签与本地图片）。\n\n若希望由 AI 先阅读内容并按主题重新分类整理，请点击右上角设置图标配置任意 API 渠道。',
            actions: importActions,
          },
        ]);
        return;
      }
      if (text.includes('整理') && text.includes('层级') && currentDoc) {
        tidyActiveDocument();
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: '已使用内置规整引擎为您整理了当前文档层级！\n\n点击右上角齿轮配置任意 OpenAI 兼容 API（如 DeepSeek / OpenAI / Gemini / Ollama）后，我可以为您进行深度对话、改写大纲、读取本地路径整理 Obsidian 等笔记库、自动创建看板排期与管理整个工作区。',
          },
        ]);
        return;
      }
      if (text.includes('自动分类')) {
        const cnt = autoClassifyDocuments();
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: cnt > 0 ? `已使用内置规则为您自动分类了 ${cnt} 篇文档！` : '当前所有文档均已归类完成。',
          },
        ]);
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: '尚未检测到可用的 API Key。请点击右上角「设置图标」添加一个 API 渠道（支持 DeepSeek / OpenAI / Gemini / Ollama 等，并可一键自动获取模型列表）！',
        },
      ]);
      setShowApiPanel(true);
      return;
    }

    setLoading(true);
    setLoadingStatus('AI 正在思考…');
    try {
      const canReadLocal = hasLocalFsBridge && localAccessEnabled;
      const workspaceSummary = [
        `当前日期：${new Date().toISOString().slice(0, 10)}`,
        `当前接入的外部 API 模型：${activeProvider.name} · ${activeProvider.activeModel}（由用户在软件中主动配置的 API，若用户询问当前使用的是什么模型，请直接如实告知为 ${activeProvider.name} 的 ${activeProvider.activeModel}）`,
        `工作区概况：共 ${activeDocs.length} 篇文档、${folders.length} 个文件夹。`,
        `现有文件夹：${folders.slice(0, 25).map((f) => f.name).join('、') || '无'}`,
        `现有分类标签：${categories.join('、')}`,
        `项目看板板块：${kanbanColumns.map((c) => c.label).join('、')}`,
        `本地文件只读权限：${canReadLocal ? '已开启（可主动读取用户提供的本地目录与文件，如 Obsidian / Logseq / Notion 导出目录或本地路径）' : '未开启'}`,
      ].join('\n');

      const docsContext = attachedDocs
        .map((d) => `【引用文档：《${d.title}》】\n${exportToMarkdown(d).slice(0, 5000)}`)
        .join('\n\n');

      const mountedFolderContext = currentMountedFolders
        .map(
          (f) =>
            `【已挂载本地目录：${f.name}】\n- 路径：${f.dir}\n- 类型：${getSourceTypeLabel(f.sourceType)}\n- 笔记文件数：${f.noteFiles}（总文件 ${f.totalFiles}）`
        )
        .join('\n\n');

      const fileContext = currentAttachments
        .filter((a) => a.content)
        .map((a) => `\n\n【附加${a.kind === 'audio' ? '音频' : a.kind === 'video' ? '视频' : '文档'}：${a.name}】\n${a.content}`)
        .join('');

      const localToolPrompt = canReadLocal
        ? `
【本地文件与路径读取能力（只读）】
当用户提到本地路径（如 D:\\Obsidian、C:\\Users\\...）、或已挂载本地目录、或希望把 Obsidian / Notion / Logseq / 本地文档整理进随记时，你可以先使用 \`\`\`suiji-read 代码块调用本地只读工具进行探查，系统会自动执行并把真实结果返回给你（最多支持连续 6 轮探查）：
- 扫描目录树：{"tool":"list_dir","path":"本地目录绝对路径","maxDepth":3}
- 读取单个文件：{"tool":"read_file","path":"本地文件绝对路径","maxChars":10000}
- 关键词检索：{"tool":"search_files","path":"本地目录绝对路径","query":"关键词","ext":".md"}
规则：
1. 如需探查本地路径，请只输出一个或多个 \`\`\`suiji-read 代码块（合法 JSON 对象或数组），不要凭空编造本地文件内容。
2. 探查完成后，向用户简明汇报目录结构与整理方案，并附带相应的 \`\`\`mubu-action 执行卡片让用户一键导入随记。
3. 整理批量笔记库（如 Obsidian / Logseq / Notion 导出目录）优先使用 import_local_folder（会自动保留嵌套子文件夹、解析 YAML 标签与 callout、并将本地相对路径图片一并导入）；如只需挑出特定文件归类到不同随记文件夹，可用多个 import_local_folder（带 includePaths）或 import_local_files。
`
        : '';

      const systemPrompt = `你是「随记」的内置全能 AI 智能助手，能回答问题、提炼整理文档，也能直接帮用户读取本地路径并创建、导入和管理整个软件（文档、大纲、文件夹、分类、便利贴、项目看板排期、模板）。

${workspaceSummary}
${localToolPrompt}
当用户的需求涉及对软件进行实际操作时，请先用简洁友好的中文回复，然后在回复末尾附带一个或多个 \`\`\`mubu-action 代码块（合法 JSON 对象或数组），支持的操作格式如下：
1. 创建文档：{"type":"create_document","label":"创建文档《标题》","title":"标题","folderName":"可选文件夹名（支持 A/B 多级路径）","category":"可选分类","markdown":"# 标题\\n## 一级\\n- 内容"}
2. 重构/更新当前引用文档的大纲：{"type":"update_current_outline","label":"应用整理后的大纲到当前文档","markdown":"# 标题\\n## 一级\\n- 子项"}
3. 新建文件夹：{"type":"create_folder","label":"新建文件夹","folderName":"名称（支持 A/B 多级路径）"}
4. 创建便利贴：{"type":"create_sticky_note","label":"贴上便利贴","title":"标题","content":"[ ] 事项1\\n[ ] 事项2"}
5. 添加看板排期：{"type":"create_kanban_task","label":"加入项目看板","title":"任务名","statusLabel":"选题灵感","startDate":"YYYY-MM-DD","endDate":"YYYY-MM-DD","content":"摘要说明"}
6. 文档归类：{"type":"categorize_doc","label":"归类文档","docTitle":"文档标题","category":"分类名"}
7. 创建模板：{"type":"create_template","label":"保存到模板中心","title":"模板名","category":"分类","content":"简短介绍","markdown":"# 模板名\\n## 模块1\\n- 占位提示"}
8. 批量导入本地目录 / Obsidian 笔记库：{"type":"import_local_folder","label":"导入 Obsidian 笔记库到「Obsidian」","path":"本地目录绝对路径","targetFolderName":"随记中的目标根文件夹名","preserveSubfolders":true,"category":"可选默认分类","categoryMapping":{"子目录关键词":"随记分类名"},"excludeFolders":["可选排除目录"],"includePaths":["可选只导入指定相对子路径"],"importImages":true,"maxFiles":200}
9. 导入指定本地文件：{"type":"import_local_files","label":"导入 3 篇本地文档到「学习笔记」","paths":["绝对路径1","绝对路径2"],"targetFolderName":"目标文件夹名","category":"可选分类"}

如用户只是普通问答或提炼总结，则无需输出 mubu-action 块。`;

      const contextBlocks = [docsContext, mountedFolderContext, fileContext].filter(Boolean).join('\n\n');
      const promptText = `${contextBlocks}${contextBlocks ? '\n\n用户需求：\n' : ''}${
        text || '请分析我挂载/上传的内容并给出整理方案'
      }`;
      const userContent: string | ChatContentPart[] =
        imgAttachments.length > 0
          ? [
              { type: 'text', text: promptText },
              ...imgAttachments.map((img) => ({
                type: 'image_url' as const,
                image_url: { url: img.dataUrl },
              })),
            ]
          : promptText;

      const loopMessages: ChatMessage[] = [
        { role: 'system', content: systemPrompt },
        ...messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        {
          role: 'user',
          content: userContent,
        },
      ];

      const toolTrace: string[] = [];
      let finalReply = '';

      for (let round = 0; round < 6; round++) {
        setLoadingStatus(round === 0 ? 'AI 正在思考…' : 'AI 正在汇总本地文件内容…');
        const reply = await callAIChat(activeProvider, loopMessages);
        const { calls } = parseReadToolsFromReply(reply);

        if (canReadLocal && calls.length > 0 && round < 5) {
          const results: string[] = [];
          for (const call of calls.slice(0, 6)) {
            const { trace, resultText } = await runLocalReadTool(call);
            toolTrace.push(trace);
            results.push(resultText);
          }
          loopMessages.push({ role: 'assistant', content: reply });
          loopMessages.push({
            role: 'user',
            content: `【系统自动返回的本地路径读取结果（第 ${round + 1} 轮）】\n${results.join('\n\n---\n\n')}\n\n请基于以上真实读取结果继续分析；如信息已足够，请直接向用户输出简洁清晰的回复与可执行的 mubu-action 卡片（不再输出 suiji-read）。`,
          });
          continue;
        }

        finalReply = reply;
        break;
      }

      const { displayText, actions } = parseActionsFromReply(finalReply);

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: displayText || '已为您生成可执行的操作，点击下方卡片即可一键应用到工作区：',
          toolTrace: toolTrace.length > 0 ? toolTrace : undefined,
          actions: actions.length > 0 ? actions : undefined,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: `请求失败：${err instanceof Error ? err.message : String(err)}`,
        },
      ]);
    } finally {
      setLoading(false);
      setLoadingStatus('');
    }
  };

  const quickPrompts = hasLocalFsBridge
    ? [
        { icon: '📁', text: '帮我读取本地 Obsidian 笔记库并分类整理进随记', pickFolder: true },
        { icon: '🔍', text: '提炼这篇文档的要点' },
        { icon: '📂', text: '整理这篇文档的层级并直接优化写入' },
        { icon: '📋', text: '根据这篇文档帮我拆解 3 个任务加入项目看板排期' },
      ]
    : [
        { icon: '🔍', text: '提炼这篇文档的要点' },
        { icon: '📂', text: '整理这篇文档的层级并直接优化写入' },
        { icon: '🌐', text: '把我的想法转成结构化大纲并新建文档' },
        { icon: '📋', text: '根据这篇文档帮我拆解 3 个任务加入项目看板排期' },
      ];

  return (
    <div
      aria-hidden={!aiAssistantOpen}
      style={
        isMobile
          ? {
              transform: aiAssistantOpen ? 'translateX(0)' : 'translateX(100%)',
              transition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
            }
          : {
              display: 'grid',
              gridTemplateColumns: aiAssistantOpen ? '1fr' : '0fr',
              opacity: aiAssistantOpen ? 1 : 0,
              transition: drawerPanel.dragging
                ? 'none'
                : 'grid-template-columns 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
            }
      }
      className={`${
        isMobile ? 'fixed inset-0 z-[90]' : 'shrink-0 h-full overflow-hidden'
      } ${aiAssistantOpen ? '' : 'pointer-events-none'}`}
    >
      <div className={isMobile ? 'h-full w-full flex' : 'min-w-0 h-full overflow-hidden flex'}>
    <aside
      onDragOver={(e) => {
        if (!isAssistantDropDrag(e)) return;
        e.preventDefault();
        setDragOverDrawer(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setDragOverDrawer(false);
        }
      }}
      onDrop={handleDropIntoAssistant}
      style={
        isMobile
          ? {
              width: '100%',
              paddingTop: 'env(safe-area-inset-top, 0px)',
              paddingBottom: 'env(safe-area-inset-bottom, 0px)',
            }
          : { width: drawerPanel.width }
      }
      className={`${
        isMobile ? 'w-full h-full' : 'relative shrink-0 h-full border-l'
      } border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col shadow-xl ${
        dragOverDrawer ? 'ring-1 ring-inset ring-slate-300 dark:ring-slate-600' : ''
      }`}
    >
      {/* 左边缘拖拽调整助手面板宽度（桌面端，双击恢复默认） */}
      {!isMobile && (
        <div
          onPointerDown={drawerPanel.onPointerDown}
          onDoubleClick={drawerPanel.reset}
          title="拖动调整面板宽度，双击恢复默认"
          className="group/resize absolute top-0 -left-[3px] z-50 h-full w-[6px] cursor-col-resize"
        >
          <div
            className={`mx-auto h-full w-[2px] rounded-full transition-colors ${
              drawerPanel.dragging ? 'bg-slate-400/70' : 'bg-transparent group-hover/resize:bg-slate-300/80'
            }`}
          />
        </div>
      )}
      {drawerPanel.dragging && <div className="fixed inset-0 z-[60] cursor-col-resize" />}
      {dragOverDrawer && (
        <div className="pointer-events-none absolute inset-3 z-40 rounded-2xl border-[1.5px] border-dashed border-slate-300 dark:border-slate-600 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md flex flex-col items-center justify-center gap-1.5 text-slate-600 dark:text-slate-300">
          <FileText className="w-6 h-6 text-slate-400" />
          <div className="text-xs font-semibold">松手即可将文档 / 文件夹加入 AI 分析上下文</div>
          <div className="text-[10px] opacity-80">支持连续拖入多个文档一起对比分析</div>
        </div>
      )}
      {/* Header */}
      <div
        className={`${
          isMobile ? 'h-14 px-2.5 gap-2' : 'h-12 px-3 gap-1.5'
        } border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0`}
      >
        {isMobile && (
          <button
            type="button"
            aria-label="返回"
            onClick={() => setAiAssistantOpen(false)}
            className="mobile-spring-btn size-10 -ml-1 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800 shrink-0"
          >
            <ArrowLeft className="size-5" />
          </button>
        )}

        <div className="min-w-0 flex-1">
          <ModelQuickSwitcher compact onOpenManage={() => setShowApiPanel((v) => !v)} />
        </div>

        <div className={`flex items-center ${isMobile ? 'gap-1' : 'gap-0.5'} shrink-0`}>
          {hasLocalFsBridge && !isMobile && (
            <button
              type="button"
              aria-label={localAccessEnabled ? '已开启本地路径只读权限' : '已关闭本地路径只读权限'}
              onClick={toggleLocalAccess}
              title={
                localAccessEnabled
                  ? '本地路径只读：已开启（AI 可读取本地路径并将 Obsidian 等笔记库整理进随记，点击关闭）'
                  : '本地路径只读：已关闭（点击开启）'
              }
              className={`p-1.5 rounded-lg flex items-center justify-center transition active:scale-95 ${
                localAccessEnabled
                  ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                  : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            aria-label="配置多 API 渠道与模型"
            onClick={() => setShowApiPanel((v) => !v)}
            title="配置多 API 渠道与模型"
            className={`${
              isMobile ? 'size-9 rounded-full' : 'p-1.5 rounded-lg'
            } flex items-center justify-center transition active:scale-95 ${
              showApiPanel
                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Settings2 className={isMobile ? 'size-[18px]' : 'w-3.5 h-3.5'} />
          </button>
          <button
            type="button"
            aria-label="开启新对话"
            onClick={() => {
              setMessages([]);
              setAttachments([]);
              setMountedFolders([]);
            }}
            title="开启新对话"
            className={`${
              isMobile ? 'size-9 rounded-full' : 'p-1.5 rounded-lg'
            } flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition`}
          >
            <MessageSquarePlus className={isMobile ? 'size-[18px]' : 'w-3.5 h-3.5'} />
          </button>
          {isMobile ? (
            <button
              type="button"
              aria-label="偏好设置"
              onClick={() => {
                setAiAssistantOpen(false);
                setSettingsOpen(true);
              }}
              title="打开偏好设置"
              className="size-9 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800 active:scale-95 transition"
            >
              <Settings className="size-[18px]" />
            </button>
          ) : (
            <button
              type="button"
              aria-label="关闭 AI 助手"
              onClick={() => setAiAssistantOpen(false)}
              title="关闭 AI 助手"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Multi-Provider Manager */}
      {showApiPanel && (
        <div className="p-3 border-b border-slate-100 dark:border-slate-800 max-h-72 overflow-y-auto bg-slate-50/70 dark:bg-slate-950/40">
          <AIProviderManager />
        </div>
      )}

      {/* Conversation Body */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col justify-between py-6">
            <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] text-[var(--ui-accent)] flex items-center justify-center mb-3 shadow-xs">
                <CloverAIIcon className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Hi，你想让我帮你做什么？
              </h3>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                {hasLocalFsBridge
                  ? '输入 @ 引用文档，或挂载本地目录 / 贴入路径，把 Obsidian 等笔记库整理进随记'
                  : '输入 @ 可引用任意文档，直接提炼整理、新建大纲、贴便利贴与排期'}
              </p>
            </div>

            <div className="space-y-2 mt-4">
              {quickPrompts.map((qp) => (
                <button
                  key={qp.text}
                  type="button"
                  onClick={() => {
                    if ('pickFolder' in qp && qp.pickFolder) {
                      void handleMountLocalFolder().then(() => {
                        setInput('请先扫描这个目录的结构和主要内容，给出合理的分类整理方案，然后帮我批量导入随记');
                      });
                    } else {
                      void sendMessage(qp.text);
                    }
                  }}
                  className={`w-full flex items-center gap-2.5 bg-slate-100/80 dark:bg-slate-800/70 hover:bg-slate-200/80 dark:hover:bg-slate-800 active:scale-[0.99] text-left font-medium text-slate-700 dark:text-slate-200 transition ${
                    isMobile ? 'rounded-2xl px-4 py-3 text-[13px]' : 'rounded-xl px-3.5 py-2.5 text-xs'
                  }`}
                >
                  <span>{qp.icon}</span>
                  <span>{qp.text}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                {m.attachedDocTitles && m.attachedDocTitles.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-1 justify-end">
                    {m.attachedDocTitles.map((t, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] text-slate-500"
                      >
                        <FileText className="w-2.5 h-2.5" /> {t}
                      </span>
                    ))}
                  </div>
                )}

                {m.toolTrace && m.toolTrace.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-1.5 max-w-[92%]">
                    {m.toolTrace.map((tr, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 rounded-md bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] px-2 py-0.5 text-[10px] font-medium text-[var(--ui-accent-text)]"
                      >
                        <HardDrive className="w-2.5 h-2.5 shrink-0" /> {tr}
                      </span>
                    ))}
                  </div>
                )}

                {m.attachedImages && m.attachedImages.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-1.5 justify-end">
                    {m.attachedImages.map((img, i) => (
                      <img
                        key={i}
                        src={img.dataUrl}
                        alt={img.name}
                        className="h-16 w-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shadow-xs"
                      />
                    ))}
                  </div>
                )}

                <div
                  className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-neutral-800 dark:bg-neutral-200 text-white dark:text-neutral-900'
                      : 'bg-slate-100/85 dark:bg-slate-800/85 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {m.content}
                </div>

                {m.actions && m.actions.length > 0 && (
                  <div className="mt-2 w-[92%] space-y-1.5">
                    {m.actions.filter((a) => !a.applied).length > 1 && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => void executeAllActions(m.id, m.actions!)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent)] text-white px-2.5 py-1 text-[11px] font-semibold hover:opacity-90 transition"
                        >
                          <CheckCheck className="w-3 h-3" /> 一键全部执行 ({m.actions.filter((a) => !a.applied).length})
                        </button>
                      </div>
                    )}
                    {m.actions.map((act, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 shadow-xs text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                            {act.label}
                          </span>
                          {act.running ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ui-accent-text)] shrink-0">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" /> 导入中
                            </span>
                          ) : act.applied ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" /> 已执行
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void executeAction(m.id, idx, act)}
                              className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 px-2.5 py-1 text-[11px] font-semibold hover:opacity-90 shrink-0"
                            >
                              <Play className="w-3 h-3" /> 执行
                            </button>
                          )}
                        </div>
                        {act.resultSummary && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {act.resultSummary}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="inline-flex items-center gap-2 rounded-2xl bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> {loadingStatus || 'AI 正在思考…'}
              </div>
            )}
            <div ref={listEndRef} />
          </>
        )}
      </div>

      {/* Input Area with vertical resize handle + multi-type upload + @ Document Mention Popover */}
      <div className="px-3 pb-3 pt-1 border-t border-slate-100 dark:border-slate-800 relative shrink-0">
        {/* 顶部拖拽调整对话框高度手柄（双击恢复默认） */}
        <div
          onPointerDown={startInputResize}
          onDoubleClick={() => {
            setInputHeight(76);
            try {
              localStorage.setItem('suiji-ai-input-height', '76');
            } catch {
              // ignore
            }
          }}
          title="上下拖动调整对话框大小，双击恢复默认"
          className="group/hresize -mt-1 mb-1.5 h-3 w-full cursor-ns-resize flex items-center justify-center"
        >
          <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 group-hover/hresize:bg-[var(--ui-accent)] transition-colors" />
        </div>

        {attachMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-20"
              onMouseDown={() => setAttachMenuOpen(false)}
              onClick={() => setAttachMenuOpen(false)}
            />
            <div className="absolute bottom-full left-3 mb-2 w-60 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-1.5 z-30 animate-pop">
            <div className="px-2.5 py-1 text-[10px] font-semibold text-slate-400">添加本地内容给 AI</div>
            {hasLocalFsBridge && (
              <button
                type="button"
                onClick={() => void handleMountLocalFolder()}
                className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-[var(--ui-accent-soft)] transition"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[var(--ui-accent)] shrink-0" />
                <div>
                  <div className="font-medium">挂载本地文件夹 / 笔记库</div>
                  <div className="text-[10px] text-slate-400">Obsidian / Notion / Logseq / 本地目录</div>
                </div>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleUploadByKind('image')}
              className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <ImageIcon className="w-3.5 h-3.5 text-blue-500 shrink-0" />
              <div>
                <div className="font-medium">上传图片</div>
                <div className="text-[10px] text-slate-400">PNG / JPG / WebP 识图分析</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => void handleUploadByKind('document')}
              className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <div>
                <div className="font-medium">上传文档</div>
                <div className="text-[10px] text-slate-400">Word / PDF / Markdown / TXT</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => void handleUploadByKind('audio')}
              className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <Music className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <div>
                <div className="font-medium">上传音频</div>
                <div className="text-[10px] text-slate-400">MP3 / WAV / M4A 自动转文字</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => void handleUploadByKind('video')}
              className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <Film className="w-3.5 h-3.5 text-violet-500 shrink-0" />
              <div>
                <div className="font-medium">上传视频</div>
                <div className="text-[10px] text-slate-400">MP4 / MOV / MKV 提取语音分析</div>
              </div>
            </button>
          </div>
          </>
        )}

        {mentionOpen && (
          <div className="absolute bottom-full left-3 right-3 mb-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-pop z-30">
            <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                全部文档 ({mentionCandidates.length})
              </span>
              <input
                autoFocus
                value={mentionQuery}
                onChange={(e) => setMentionQuery(e.target.value)}
                placeholder="搜索文档或文件夹名..."
                className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-md px-2 py-0.5 text-xs outline-none"
              />
              <button type="button" onClick={() => setMentionOpen(false)} className="text-slate-400">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto p-1.5 space-y-0.5">
              {mentionCandidates.map((doc) => {
                const already = attachedDocIds.includes(doc.id);
                const folderName = folders.find((f) => f.id === doc.folderId)?.name;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => {
                      if (!already) setAttachedDocIds((prev) => [...prev, doc.id]);
                      setMentionOpen(false);
                      setMentionQuery('');
                      setInput((v) => v.replace(/@$/, ''));
                    }}
                    className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                      already
                        ? 'bg-neutral-100 dark:bg-neutral-800 text-slate-400'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate font-medium">{doc.title || '无标题文档'}</span>
                    </span>
                    {folderName && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400 shrink-0">
                        <Folder className="w-2.5 h-2.5" /> {folderName}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-[#d9d2e8] dark:border-slate-700 bg-white dark:bg-slate-950/60 p-2.5 focus-within:ring-2 focus-within:ring-[#8f7fa9]/25 transition">
          {/* Attached document, mounted local folders & multi-type file chips */}
          {(attachedDocs.length > 0 || mountedFolders.length > 0 || attachments.length > 0 || attachingStatus) && (
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              {attachedDocs.map((doc) => (
                <span
                  key={doc.id}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 max-w-[180px]"
                >
                  <FileText className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="truncate">{doc.title || '无标题文档'}</span>
                  <button
                    type="button"
                    onClick={() => setAttachedDocIds((prev) => prev.filter((id) => id !== doc.id))}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {mountedFolders.map((lf) => (
                <span
                  key={lf.id}
                  title={lf.dir}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] px-2 py-0.5 text-[11px] font-medium text-[var(--ui-accent-text)] max-w-[230px]"
                >
                  <FolderOpen className="w-3 h-3 shrink-0" />
                  <span className="truncate">{lf.name}</span>
                  <span className="text-[10px] opacity-75 shrink-0">
                    {lf.sourceType === 'obsidian' ? 'Obsidian' : lf.sourceType === 'logseq' ? 'Logseq' : lf.sourceType === 'notion' ? 'Notion' : `${lf.noteFiles}篇`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMountedFolders((prev) => prev.filter((x) => x.id !== lf.id))}
                    className="opacity-65 hover:opacity-100"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {attachments.map((att) => (
                <span
                  key={att.id}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] text-slate-700 dark:text-slate-200 max-w-[200px]"
                >
                  {att.kind === 'image' && att.dataUrl ? (
                    <img src={att.dataUrl} alt={att.name} className="w-4 h-4 rounded object-cover shrink-0" />
                  ) : att.kind === 'audio' ? (
                    <Music className="w-3 h-3 text-amber-500 shrink-0" />
                  ) : att.kind === 'video' ? (
                    <Film className="w-3 h-3 text-violet-500 shrink-0" />
                  ) : (
                    <FileText className="w-3 h-3 text-emerald-500 shrink-0" />
                  )}
                  <span className="truncate">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== att.id))}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {attachingStatus && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent-soft)] px-2 py-0.5 text-[11px] text-[var(--ui-accent-text)]">
                  <Loader2 className="w-3 h-3 animate-spin" /> {attachingStatus}
                </span>
              )}
            </div>
          )}

          {voice.organizing && (
            <div className="mb-1.5 flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-3 py-1 text-[11px] font-medium shadow-sm animate-pop">
                <Loader2 className="w-3 h-3 animate-spin text-sky-400 dark:text-sky-600" />
                ✨ 智能整理中…
              </span>
            </div>
          )}

          {voiceActive && voiceInterim && (
            <div className="mb-1.5 rounded-lg bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] px-2.5 py-1 text-[11px] text-[var(--ui-accent-text)] flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
              <span className="truncate">实时识别：{voiceInterim}</span>
            </div>
          )}

          <textarea
            style={{ height: `${inputHeight}px` }}
            value={input}
            onDragOver={(e) => {
              if (!isAssistantDropDrag(e)) return;
              e.preventDefault();
              setDragOverDrawer(true);
            }}
            onDrop={handleDropIntoAssistant}
            onChange={(e) => {
              const val = e.target.value;
              setInput(val);
              if (val.endsWith('@')) {
                setMentionOpen(true);
                setMentionQuery('');
              }
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage();
              }
            }}
            placeholder={
              hasLocalFsBridge
                ? '输入 @ 引用笔记、贴入本地路径或挂载 Obsidian 文件夹整理进随记…'
                : '拖入文档/图片/音视频、输入 @ 引用笔记，或描述你想让我帮你做什么...'
            }
            className={`w-full resize-none bg-transparent leading-relaxed text-slate-800 dark:text-slate-100 outline-none placeholder:text-slate-400 ${
              isMobile ? 'text-[15px]' : 'text-xs'
            }`}
          />

          <div className="mt-1.5 flex items-center justify-between">
            <div className={`flex items-center ${isMobile ? 'gap-1.5' : 'gap-1'}`}>
              <button
                type="button"
                aria-label="添加附件"
                onClick={() => {
                  setMentionOpen(false);
                  setAttachMenuOpen((v) => !v);
                }}
                title="挂载本地文件夹 / 上传图片 / 文档 / 音频 / 视频"
                className={`${
                  isMobile ? 'size-9 rounded-xl' : 'w-7 h-7 rounded-lg'
                } flex items-center justify-center active:scale-95 transition ${
                  attachMenuOpen
                    ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Plus className={isMobile ? 'size-5' : 'w-4 h-4'} />
              </button>
              <button
                type="button"
                aria-label="引用文档"
                onClick={() => {
                  setMentionOpen((v) => !v);
                  setMentionQuery('');
                }}
                title="@ 引用工作区全部文档"
                className={`${
                  isMobile ? 'size-9 rounded-xl' : 'w-7 h-7 rounded-lg'
                } flex items-center justify-center active:scale-95 transition ${
                  mentionOpen
                    ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <AtSign className={isMobile ? 'size-[18px]' : 'w-3.5 h-3.5'} />
              </button>
              {hasLocalFsBridge && !isMobile && (
                <button
                  type="button"
                  aria-label="挂载本地文件夹或 Obsidian 笔记库"
                  onClick={() => void handleMountLocalFolder()}
                  title="挂载本地文件夹 / Obsidian / Notion 笔记库给 AI 读取整理"
                  className={`w-7 h-7 rounded-lg flex items-center justify-center active:scale-95 transition ${
                    mountedFolders.length > 0
                      ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                      : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className={`flex items-center ${isMobile ? 'gap-2' : 'gap-1.5'}`}>
              <button
                type="button"
                aria-label={voiceActive ? '停止语音输入' : '语音输入'}
                onClick={() => void toggleAssistantVoice()}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  void voice.refreshMics();
                  setVoiceMenu({ x: e.clientX, y: e.clientY });
                }}
                title={voiceActive ? '停止语音输入（右键切换模型/麦克风）' : '语音输入需求（右键切换本地模型 / API / 麦克风）'}
                className={`${
                  isMobile ? 'size-9' : 'w-7 h-7'
                } rounded-full flex items-center justify-center active:scale-95 transition ${
                  voiceActive
                    ? 'bg-rose-500 text-white ring-4 ring-rose-500/20'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[var(--ui-accent)]'
                }`}
              >
                {voiceActive ? (
                  <MicOff className={isMobile ? 'size-[18px]' : 'w-3.5 h-3.5'} />
                ) : (
                  <Mic className={isMobile ? 'size-[18px]' : 'w-3.5 h-3.5'} />
                )}
              </button>
              <button
                type="button"
                aria-label="发送消息"
                disabled={(!input.trim() && attachments.length === 0 && mountedFolders.length === 0) || loading}
                onClick={() => {
                  if (voiceActive) stopAssistantVoice();
                  void sendMessage();
                }}
                className={`${
                  isMobile ? 'size-9' : 'w-7 h-7'
                } rounded-full bg-[var(--ui-accent)] text-white hover:opacity-90 flex items-center justify-center disabled:opacity-35 active:scale-95 transition`}
              >
                <ArrowUp className={isMobile ? 'size-[18px]' : 'w-4 h-4'} />
              </button>
            </div>
          </div>
        </div>
        <div className="mt-1.5 text-center text-[10px] text-slate-400">
          {isMobile
            ? '由自定义模型生成，支持直接操作文档与随时撤销'
            : '当前内容由自定义模型生成，支持直接应用操作并随时撤销'}
        </div>
      </div>

      {/* Right-click Voice Engine & Microphone Picker for AI Assistant */}
      <AnchoredMenu anchor={voiceMenu} onClose={() => setVoiceMenu(null)} className="w-56">
        <div className="px-2.5 py-1 text-[10px] font-semibold text-slate-400">语音识别引擎</div>
        {(
          [
            { id: 'whisper', label: '本地 faster-whisper（推荐）' },
            { id: 'system', label: 'Windows 系统离线识别' },
            { id: 'api', label: '当前全局云端 API' },
          ] as { id: SharedAsrEngine; label: string }[]
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              voice.setEngine(opt.id);
              setVoiceMenu(null);
            }}
            className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
              voice.engine === opt.id
                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <span>{opt.label}</span>
            {voice.engine === opt.id && <CheckCircle2 className="size-3.5" />}
          </button>
        ))}
        {voice.mics.length > 0 && (
          <>
            <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
            <div className="px-2.5 py-1 text-[10px] font-semibold text-slate-400">麦克风设备</div>
            <button
              type="button"
              onClick={() => {
                voice.setMicId('');
                setVoiceMenu(null);
              }}
              className={`w-full text-left rounded-lg px-2.5 py-1 text-[11px] ${
                !voice.micId ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              系统默认麦克风
            </button>
            {voice.mics.map((m) => (
              <button
                key={m.deviceId}
                type="button"
                onClick={() => {
                  voice.setMicId(m.deviceId);
                  setVoiceMenu(null);
                }}
                className={`w-full text-left truncate rounded-lg px-2.5 py-1 text-[11px] ${
                  voice.micId === m.deviceId
                    ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {m.label}
              </button>
            ))}
          </>
        )}
      </AnchoredMenu>
    </aside>
      </div>
    </div>
  );
};
