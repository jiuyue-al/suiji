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
  Mic,
  MicOff,
  Image as ImageIcon,
  Music,
  Film,
} from 'lucide-react';
import { DocumentItem } from '../types';
import { DEFAULT_AI_PROVIDERS, useWorkspaceStore } from '../store/useWorkspaceStore';
import { callAIChat, ChatContentPart, ChatMessage } from '../utils/aiClient';
import { exportToMarkdown, parseMarkdown } from '../utils/importExport';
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
    | 'create_template';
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
  applied?: boolean;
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
  actions?: WorkspaceAction[];
}

function parseActionsFromReply(raw: string): { displayText: string; actions: WorkspaceAction[] } {
  const actions: WorkspaceAction[] = [];
  const regex = /```mubu-action\s*([\s\S]*?)```/gi;
  const displayText = raw.replace(regex, (_match, jsonBody: string) => {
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
  }).trim();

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

  if (!aiAssistantOpen) return null;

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

  const executeAction = (msgId: string, actionIdx: number, action: WorkspaceAction) => {
    const today = new Date().toISOString().slice(0, 10);

    if (action.type === 'create_document') {
      const targetFolder = action.folderName
        ? folders.find((f) => f.name.toLowerCase() === action.folderName!.toLowerCase())?.id ?? null
        : null;
      const parsed = action.markdown
        ? parseMarkdown(action.markdown, action.title || 'AI 生成文档')
        : { title: action.title || 'AI 生成文档', nodes: [createNode(action.content || '')] };
      if (action.category && !categories.includes(action.category)) addCategory(action.category);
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
      createFolder(action.folderName);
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
      if (!categories.includes(action.category)) addCategory(action.category);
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

    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.actions
          ? {
              ...m,
              actions: m.actions.map((a, idx) => (idx === actionIdx ? { ...a, applied: true } : a)),
            }
          : m
      )
    );
  };

  const ingestDroppedFiles = async (files: File[]) => {
    for (const file of files) {
      const lower = file.name.toLowerCase();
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
        const filePath = (file as File & { path?: string }).path;
        await attachAudioOrVideoByPath('audio', file.name, filePath);
      } else if (/\.(mp4|mov|mkv|webm|avi|m4v)$/.test(lower) || file.type.startsWith('video/')) {
        const filePath = (file as File & { path?: string }).path;
        await attachAudioOrVideoByPath('video', file.name, filePath);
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

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if ((!text && attachments.length === 0) || loading) return;

    const currentAttachments = attachments.slice();
    const imgAttachments = currentAttachments
      .filter((a) => a.kind === 'image' && a.dataUrl)
      .map((a) => ({ name: a.name, dataUrl: a.dataUrl! }));
    const fileLabelPrefix = (k: AssistantAttachment['kind']) =>
      k === 'image' ? '🖼️' : k === 'audio' ? '🎵' : k === 'video' ? '🎬' : '📄';

    const userMsg: AssistantMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text || `请分析我上传的 ${currentAttachments.length} 个附件`,
      attachedDocTitles: [
        ...attachedDocs.map((d) => d.title || '无标题文档'),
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
      if (text.includes('整理') && text.includes('层级') && currentDoc) {
        tidyActiveDocument();
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: '已使用内置规整引擎为您整理了当前文档层级！\n\n点击右上角齿轮配置任意 OpenAI 兼容 API（如 DeepSeek / OpenAI / Gemini / Ollama）后，我可以为您进行深度对话、改写大纲、自动创建看板排期与管理整个工作区。',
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
    try {
      const workspaceSummary = [
        `当前日期：${new Date().toISOString().slice(0, 10)}`,
        `当前接入的外部 API 模型：${activeProvider.name} · ${activeProvider.activeModel}（由用户在软件中主动配置的 API，若用户询问当前使用的是什么模型，请直接如实告知为 ${activeProvider.name} 的 ${activeProvider.activeModel}）`,
        `工作区概况：共 ${activeDocs.length} 篇文档、${folders.length} 个文件夹。`,
        `现有文件夹：${folders.slice(0, 20).map((f) => f.name).join('、') || '无'}`,
        `现有分类标签：${categories.join('、')}`,
        `项目看板板块：${kanbanColumns.map((c) => c.label).join('、')}`,
      ].join('\n');

      const docsContext = attachedDocs
        .map((d) => `【引用文档：《${d.title}》】\n${exportToMarkdown(d).slice(0, 5000)}`)
        .join('\n\n');

      const fileContext = currentAttachments
        .filter((a) => a.content)
        .map((a) => `\n\n【附加${a.kind === 'audio' ? '音频' : a.kind === 'video' ? '视频' : '文档'}：${a.name}】\n${a.content}`)
        .join('');

      const systemPrompt = `你是「随记」的内置全能 AI 智能助手，能回答问题、提炼整理文档，也能直接帮用户创建和管理整个软件（文档、大纲、文件夹、分类、便利贴、项目看板排期、模板）。

${workspaceSummary}

当用户的需求涉及对软件进行实际操作（例如：创建新文档、把整理好的大纲写入当前文档、新建文件夹、贴便利贴、添加看板排期、给文档归类、创建可复用模板）时，请先用简洁友好的中文回复，然后在回复末尾附带一个或多个 \`\`\`mubu-action 代码块（合法 JSON 对象或数组），支持的操作格式如下：
1. 创建文档：{"type":"create_document","label":"创建文档《标题》","title":"标题","folderName":"可选文件夹名","category":"可选分类","markdown":"# 标题\\n## 一级\\n- 内容"}
2. 重构/更新当前引用文档的大纲：{"type":"update_current_outline","label":"应用整理后的大纲到当前文档","markdown":"# 标题\\n## 一级\\n- 子项"}
3. 新建文件夹：{"type":"create_folder","label":"新建文件夹","folderName":"名称"}
4. 创建便利贴：{"type":"create_sticky_note","label":"贴上便利贴","title":"标题","content":"[ ] 事项1\\n[ ] 事项2"}
5. 添加看板排期：{"type":"create_kanban_task","label":"加入项目看板","title":"任务名","statusLabel":"选题灵感","startDate":"YYYY-MM-DD","endDate":"YYYY-MM-DD","content":"摘要说明"}
6. 文档归类：{"type":"categorize_doc","label":"归类文档","docTitle":"文档标题","category":"分类名"}
7. 创建模板：{"type":"create_template","label":"保存到模板中心","title":"模板名","category":"分类","content":"简短介绍","markdown":"# 模板名\\n## 模块1\\n- 占位提示"}

如用户只是普通问答或提炼总结，则无需输出 mubu-action 块。`;

      const promptText = `${docsContext}${fileContext}${docsContext || fileContext ? '\n\n用户需求：\n' : ''}${
        text || '请分析我上传的内容'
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

      const history: ChatMessage[] = [
        { role: 'system', content: systemPrompt },
        ...messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        {
          role: 'user',
          content: userContent,
        },
      ];

      const reply = await callAIChat(activeProvider, history);
      const { displayText, actions } = parseActionsFromReply(reply);

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: displayText || '已为您生成可执行的操作，点击下方卡片即可一键应用到工作区：',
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
    }
  };

  const quickPrompts = [
    { icon: '🔍', text: '提炼这篇文档的要点' },
    { icon: '📂', text: '整理这篇文档的层级并直接优化写入' },
    { icon: '🌐', text: '把我的想法转成结构化大纲并新建文档' },
    { icon: '📋', text: '根据这篇文档帮我拆解 3 个任务加入项目看板排期' },
  ];

  return (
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
        isMobile ? 'fixed inset-0 z-[90]' : 'relative shrink-0 h-full border-l'
      } border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col shadow-xl animate-fade-slide ${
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
                输入 @ 可引用任意文档，我可以直接帮你提炼整理、新建大纲、贴便利贴、安排看板排期与管理整个工作区
              </p>
            </div>

            <div className="space-y-2 mt-4">
              {quickPrompts.map((qp) => (
                <button
                  key={qp.text}
                  type="button"
                  onClick={() => void sendMessage(qp.text)}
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
                    {m.actions.map((act, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 shadow-xs text-xs"
                      >
                        <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                          {act.label}
                        </span>
                        {act.applied ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" /> 已执行
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => executeAction(m.id, idx, act)}
                            className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 px-2.5 py-1 text-[11px] font-semibold hover:opacity-90 shrink-0"
                          >
                            <Play className="w-3 h-3" /> 执行
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="inline-flex items-center gap-2 rounded-2xl bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> AI 正在思考...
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
            <div className="absolute bottom-full left-3 mb-2 w-56 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-1.5 z-30 animate-pop">
            <div className="px-2.5 py-1 text-[10px] font-semibold text-slate-400">上传附件给 AI 分析</div>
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
          {/* Attached document & multi-type file chips */}
          {(attachedDocs.length > 0 || attachments.length > 0 || attachingStatus) && (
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
            placeholder="拖入文档/图片/音视频、输入 @ 引用笔记，或描述你想让我帮你做什么..."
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
                title="上传图片 / 文档 / 音频 / 视频"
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
                disabled={(!input.trim() && attachments.length === 0) || loading}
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
            : '当前内容由自定义模型生成，支持直接应用操作并随时 Ctrl+Z 撤销'}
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
  );
};
