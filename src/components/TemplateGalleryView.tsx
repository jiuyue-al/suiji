import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { confirmDialog } from './ConfirmDialog';
import {
  Check,
  Trash2,
  Search,
  Tags,
  Plus,
  Pencil,
  X,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  FileText,
  Copy,
  FilePlus2,
  FolderOpen,
} from 'lucide-react';
import { CloverAIIcon } from './CloverAIIcon';
import { ThemedSelect } from './ThemedSelect';
import { DOCUMENT_TEMPLATES, DocumentTemplate } from '../data/templates';
import { OutlineNode, SavedTemplate, TagColor } from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { cloneTree, createNode } from '../utils/tree';

const DEFAULT_TEMPLATE_TAGS = Array.from(new Set(DOCUMENT_TEMPLATES.map((t) => t.category)));

const CATEGORY_EMOJI: Record<string, string> = {
  内容创作: '🎨',
  视频制作: '🎬',
  学习笔记: '📖',
  生活规划: '🌿',
  'AI 创作': '✨',
  工作协作: '📋',
};
const categoryEmoji = (c: string) => CATEGORY_EMOJI[c] ?? '✦';

const COLOR_TAG_OPTIONS: Array<{ key: TagColor; label: string; hex: string }> = [
  { key: 'gray', label: '石墨灰', hex: '#475569' },
  { key: 'blue', label: '雾霾蓝', hex: '#5c7fa3' },
  { key: 'green', label: '松针绿', hex: '#578c70' },
  { key: 'orange', label: '暖陶橙', hex: '#c48158' },
  { key: 'red', label: '玫瑰豆沙', hex: '#b87178' },
  { key: 'purple', label: '烟紫', hex: '#8271a6' },
];

// Harmonious, refined editorial stationery palette per tagColor (zero harsh neon gradients!)
const CARD_PALETTE: Record<
  TagColor,
  { surface: string; bar: string; badge: string; title: string; dot: string }
> = {
  none: {
    surface: 'bg-[#f6f6f7] dark:bg-slate-800/80',
    bar: 'bg-[#8f959e]',
    badge: 'bg-white/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700',
    title: 'text-slate-800 dark:text-slate-100',
    dot: '#8f959e',
  },
  gray: {
    surface: 'bg-[#f4f5f7] dark:bg-slate-800/80',
    bar: 'bg-[#64748b]',
    badge: 'bg-white/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700',
    title: 'text-slate-800 dark:text-slate-100',
    dot: '#64748b',
  },
  blue: {
    surface: 'bg-[#eef3f8] dark:bg-[#1e2733]',
    bar: 'bg-[#5c7fa3]',
    badge: 'bg-white/80 dark:bg-slate-900/50 text-[#3c5a78] dark:text-[#9ec0e2] border-[#d3e1ef] dark:border-[#32455a]',
    title: 'text-[#243b53] dark:text-[#e2ecf6]',
    dot: '#5c7fa3',
  },
  green: {
    surface: 'bg-[#edf5f0] dark:bg-[#1c2924]',
    bar: 'bg-[#578c70]',
    badge: 'bg-white/80 dark:bg-slate-900/50 text-[#34614a] dark:text-[#95c9ad] border-[#cde3d6] dark:border-[#2e483d]',
    title: 'text-[#214232] dark:text-[#e0f0e8]',
    dot: '#578c70',
  },
  yellow: {
    surface: 'bg-[#faf5e8] dark:bg-[#2b261b]',
    bar: 'bg-[#bfa054]',
    badge: 'bg-white/80 dark:bg-slate-900/50 text-[#7a6024] dark:text-[#dfd09e] border-[#ebe0c0] dark:border-[#4b422c]',
    title: 'text-[#4a3914] dark:text-[#f5eedc]',
    dot: '#bfa054',
  },
  orange: {
    surface: 'bg-[#faf1ea] dark:bg-[#2c221c]',
    bar: 'bg-[#c48158]',
    badge: 'bg-white/80 dark:bg-slate-900/50 text-[#804b2b] dark:text-[#e3b193] border-[#edd8c8] dark:border-[#4e3b30]',
    title: 'text-[#522e19] dark:text-[#f5e7de]',
    dot: '#c48158',
  },
  red: {
    surface: 'bg-[#f8efef] dark:bg-[#2b2023]',
    bar: 'bg-[#b87178]',
    badge: 'bg-white/80 dark:bg-slate-900/50 text-[#7d4147] dark:text-[#dfa5ab] border-[#ebd5d7] dark:border-[#4d3538]',
    title: 'text-[#50252a] dark:text-[#f3e3e5]',
    dot: '#b87178',
  },
  purple: {
    surface: 'bg-[#f3f0f8] dark:bg-[#24202e]',
    bar: 'bg-[#8271a6]',
    badge: 'bg-white/80 dark:bg-slate-900/50 text-[#534475] dark:text-[#beb1dc] border-[#dfd8ee] dark:border-[#3e3752]',
    title: 'text-[#352a4d] dark:text-[#eae5f5]',
    dot: '#8271a6',
  },
};

function stripHtmlSimple(html: string): string {
  return html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
}

function nodesToIndentText(nodes: OutlineNode[], depth = 0): string {
  const lines: string[] = [];
  for (const n of nodes) {
    const clean = stripHtmlSimple(n.content || '');
    if (clean) {
      lines.push(`${'  '.repeat(depth)}${clean}`);
    }
    if (n.children && n.children.length > 0) {
      const sub = nodesToIndentText(n.children, depth + 1);
      if (sub) lines.push(sub);
    }
  }
  return lines.join('\n');
}

function indentTextToNodes(raw: string): OutlineNode[] {
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [createNode('主题 1')];
  const roots: OutlineNode[] = [];
  const stack: Array<{ depth: number; node: OutlineNode }> = [];

  for (const line of lines) {
    const expanded = line.replace(/\t/g, '  ');
    const leadingSpaces = expanded.match(/^ */)?.[0].length ?? 0;
    const depth = Math.floor(leadingSpaces / 2);
    const text = expanded.trim().replace(/^[-*•]\s+/, '');
    const node = createNode(text);
    if (depth === 0) {
      node.heading = 2;
    }
    while (stack.length > 0 && stack[stack.length - 1].depth >= depth) {
      stack.pop();
    }
    if (stack.length === 0) {
      roots.push(node);
    } else {
      stack[stack.length - 1].node.children.push(node);
    }
    stack.push({ depth, node });
  }
  return roots.length > 0 ? roots : [createNode('主题 1')];
}

function countOutlineNodes(nodes: OutlineNode[]): number {
  let c = 0;
  for (const n of nodes) {
    c += 1;
    if (n.children?.length) c += countOutlineNodes(n.children);
  }
  return c;
}

type TemplateEditorState = {
  editingCustomId: string | null;
  title: string;
  subtitle: string;
  category: string;
  colorTag: TagColor;
  outlineText: string;
  initialOutlineText: string;
  preservedNodes?: OutlineNode[];
};

type CardContextMenuState = {
  x: number;
  y: number;
  kind: 'custom' | 'builtin';
  customTpl?: SavedTemplate;
  builtinTpl?: DocumentTemplate;
};

export const TemplateGalleryView: React.FC = () => {
  const {
    customTemplates,
    folders,
    documents,
    sidebarFilter,
    settings,
    updateSettings,
    createDocument,
    addCustomTemplate,
    updateCustomTemplate,
    deleteCustomTemplate,
    setAiModalOpen,
  } = useWorkspaceStore();

  const [selectedCat, setSelectedCat] = useState<string>('全部');
  const [targetFolderPref, setTargetFolderPref] = useState<string>('__current__');
  const [q, setQ] = useState('');
  const [managingTags, setManagingTags] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');
  const [renamingTag, setRenamingTag] = useState<{ oldName: string; value: string } | null>(null);
  const [editingCardTagId, setEditingCardTagId] = useState<string | null>(null);

  // Right-click menu, template editor modal & import-from-doc modal
  const [cardCtxMenu, setCardCtxMenu] = useState<CardContextMenuState | null>(null);
  const [editorModal, setEditorModal] = useState<TemplateEditorState | null>(null);
  const [importDocModalOpen, setImportDocModalOpen] = useState(false);
  const [importDocSearch, setImportDocSearch] = useState('');

  // Resolve currently selected folder from sidebar (if any)
  const selectedFolder = useMemo(() => {
    if (!sidebarFilter || ['all', 'root', 'recent', 'starred', 'trash'].includes(sidebarFilter)) {
      return null;
    }
    const rawId = sidebarFilter.startsWith('folder:') ? sidebarFilter.slice(7) : sidebarFilter;
    return folders.find((f) => f.id === rawId) ?? null;
  }, [sidebarFilter, folders]);

  const tagOverrides = settings.templateTagOverrides ?? {};
  const managedTags = useMemo(() => {
    const base = settings.templateTags && settings.templateTags.length > 0 ? settings.templateTags : DEFAULT_TEMPLATE_TAGS;
    const extras = customTemplates.map((t) => tagOverrides[t.id] ?? t.category).filter((c) => !base.includes(c));
    return Array.from(new Set([...base, ...extras]));
  }, [settings.templateTags, customTemplates, tagOverrides]);

  const getTemplateTag = (id: string, fallback: string) => tagOverrides[id] ?? fallback;

  const matchQ = (t: { title: string; subtitle: string; category: string; id: string }) => {
    if (!q.trim()) return true;
    const kw = q.trim().toLowerCase();
    const tag = getTemplateTag(t.id, t.category);
    return `${t.title}${t.subtitle}${tag}`.toLowerCase().includes(kw);
  };

  const allCategories = [
    '全部',
    ...(customTemplates.length > 0 ? ['我的模板'] : []),
    ...managedTags,
  ];

  const countForCategory = (cat: string) => {
    if (cat === '全部') return DOCUMENT_TEMPLATES.length + customTemplates.length;
    if (cat === '我的模板') return customTemplates.length;
    const builtinCount = DOCUMENT_TEMPLATES.filter((t) => getTemplateTag(t.id, t.category) === cat).length;
    const customCount = customTemplates.filter((t) => getTemplateTag(t.id, t.category) === cat).length;
    return builtinCount + customCount;
  };

  const filteredCustom =
    selectedCat === '全部' || selectedCat === '我的模板'
      ? customTemplates
      : customTemplates.filter((t) => getTemplateTag(t.id, t.category) === selectedCat);

  const filteredBuiltin =
    selectedCat === '我的模板'
      ? []
      : selectedCat === '全部'
        ? DOCUMENT_TEMPLATES
        : DOCUMENT_TEMPLATES.filter((t) => getTemplateTag(t.id, t.category) === selectedCat);

  const saveTags = (nextTags: string[], nextOverrides?: Record<string, string>) => {
    updateSettings({
      templateTags: nextTags,
      ...(nextOverrides ? { templateTagOverrides: nextOverrides } : {}),
    });
  };

  const handleAddTag = () => {
    const trimmed = newTagInput.trim();
    if (!trimmed || managedTags.includes(trimmed)) {
      setNewTagInput('');
      return;
    }
    saveTags([...managedTags, trimmed]);
    setNewTagInput('');
  };

  const handleRenameTag = (oldName: string, nextNameRaw: string) => {
    const nextName = nextNameRaw.trim();
    setRenamingTag(null);
    if (!nextName || nextName === oldName || managedTags.includes(nextName)) return;
    const nextTags = managedTags.map((t) => (t === oldName ? nextName : t));
    const nextOverrides: Record<string, string> = { ...tagOverrides };
    for (const tpl of DOCUMENT_TEMPLATES) {
      if (getTemplateTag(tpl.id, tpl.category) === oldName) nextOverrides[tpl.id] = nextName;
    }
    for (const tpl of customTemplates) {
      if (getTemplateTag(tpl.id, tpl.category) === oldName) nextOverrides[tpl.id] = nextName;
    }
    saveTags(nextTags, nextOverrides);
    if (selectedCat === oldName) setSelectedCat(nextName);
  };

  const handleDeleteTag = (tagName: string) => {
    const nextTags = managedTags.filter((t) => t !== tagName);
    saveTags(nextTags);
    if (selectedCat === tagName) setSelectedCat('全部');
  };

  const handleMoveTag = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= managedTags.length) return;
    const next = [...managedTags];
    [next[index], next[target]] = [next[target], next[index]];
    saveTags(next);
  };

  const handleAssignTemplateTag = (tplId: string, nextTag: string) => {
    updateSettings({
      templateTagOverrides: { ...tagOverrides, [tplId]: nextTag },
    });
    setEditingCardTagId(null);
  };

  // Explicit folder selection -> follow current selected folder (or root if no folder selected)
  const resolveTargetFolderId = (): string | null => {
    if (targetFolderPref === '__root__') return null;
    if (targetFolderPref === '__current__') {
      return selectedFolder ? selectedFolder.id : null;
    }
    return folders.some((f) => f.id === targetFolderPref) ? targetFolderPref : null;
  };

  const useBuiltinTemplate = (tpl: DocumentTemplate) => {
    const cat = getTemplateTag(tpl.id, tpl.category);
    createDocument(tpl.title, resolveTargetFolderId(), {
      nodes: tpl.buildNodes(),
      category: cat,
      colorTag: tpl.colorTag,
    });
  };

  const useSavedTemplate = (tpl: SavedTemplate) => {
    const cat = getTemplateTag(tpl.id, tpl.category);
    createDocument(tpl.title, resolveTargetFolderId(), {
      nodes: cloneTree(tpl.nodes),
      category: cat,
      colorTag: tpl.colorTag,
    });
  };

  const openNewTemplateEditor = () => {
    const starterText = '背景与目标\n  核心问题：\n  预期成果：\n关键步骤\n  第一步：\n  第二步：\n复盘与备注\n  待补充事项';
    setEditorModal({
      editingCustomId: null,
      title: '',
      subtitle: '',
      category: managedTags[0] || '内容创作',
      colorTag: 'blue',
      outlineText: starterText,
      initialOutlineText: starterText,
    });
  };

  const openEditCustomTemplate = (tpl: SavedTemplate) => {
    const txt = nodesToIndentText(tpl.nodes);
    setEditorModal({
      editingCustomId: tpl.id,
      title: tpl.title,
      subtitle: tpl.subtitle,
      category: getTemplateTag(tpl.id, tpl.category),
      colorTag: tpl.colorTag || 'purple',
      outlineText: txt,
      initialOutlineText: txt,
      preservedNodes: tpl.nodes,
    });
  };

  const openEditBuiltinAsCustom = (tpl: DocumentTemplate) => {
    const nodes = tpl.buildNodes();
    const txt = nodesToIndentText(nodes);
    setEditorModal({
      editingCustomId: null,
      title: `${tpl.title}（自定义版）`,
      subtitle: tpl.subtitle,
      category: getTemplateTag(tpl.id, tpl.category),
      colorTag: tpl.colorTag || 'blue',
      outlineText: txt,
      initialOutlineText: txt,
      preservedNodes: nodes,
    });
  };

  const duplicateTemplateAsCustom = (kind: 'custom' | 'builtin', tpl: SavedTemplate | DocumentTemplate) => {
    const nodes = kind === 'custom' ? cloneTree((tpl as SavedTemplate).nodes) : (tpl as DocumentTemplate).buildNodes();
    const cat = getTemplateTag(tpl.id, tpl.category);
    const colorTag: TagColor = tpl.colorTag || 'purple';
    addCustomTemplate({
      title: `${tpl.title}（副本）`,
      subtitle: tpl.subtitle,
      category: cat,
      colorTag,
      accent: CARD_PALETTE[colorTag]?.dot ?? '#8271a6',
      nodes,
    });
  };

  const handleSaveEditorModal = () => {
    if (!editorModal) return;
    const title = editorModal.title.trim() || '未命名自定义模板';
    const subtitle = editorModal.subtitle.trim() || '自定义结构化大纲模板';
    const category = editorModal.category.trim() || '内容创作';
    const accent = CARD_PALETTE[editorModal.colorTag]?.dot ?? '#5c7fa3';
    const nodes =
      editorModal.preservedNodes && editorModal.outlineText === editorModal.initialOutlineText
        ? cloneTree(editorModal.preservedNodes)
        : indentTextToNodes(editorModal.outlineText);

    if (editorModal.editingCustomId) {
      updateCustomTemplate(editorModal.editingCustomId, {
        title,
        subtitle,
        category,
        colorTag: editorModal.colorTag,
        accent,
        nodes,
      });
      if (tagOverrides[editorModal.editingCustomId]) {
        updateSettings({
          templateTagOverrides: { ...tagOverrides, [editorModal.editingCustomId]: category },
        });
      }
    } else {
      addCustomTemplate({
        title,
        subtitle,
        category,
        colorTag: editorModal.colorTag,
        accent,
        nodes,
      });
    }
    setEditorModal(null);
  };

  const activeDocsForImport = useMemo(() => {
    const kw = importDocSearch.trim().toLowerCase();
    return documents
      .filter((d) => !d.deleted)
      .filter((d) => !kw || (d.title || '无标题文档').toLowerCase().includes(kw))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }, [documents, importDocSearch]);

  const handleImportDocAsTemplate = (docId: string, openEditorAfter: boolean) => {
    const doc = documents.find((d) => d.id === docId);
    if (!doc) return;
    const cloned = cloneTree(doc.nodes);
    const title = (doc.title || '无标题文档').trim();
    const cat = doc.category && managedTags.includes(doc.category) ? doc.category : managedTags[0] || '内容创作';
    const colorTag: TagColor = doc.colorTag && doc.colorTag !== 'none' ? doc.colorTag : 'blue';
    const subtitle = `源自文档「${title}」（共 ${countOutlineNodes(cloned)} 个节点）`;

    if (openEditorAfter) {
      const txt = nodesToIndentText(cloned);
      setImportDocModalOpen(false);
      setEditorModal({
        editingCustomId: null,
        title,
        subtitle,
        category: cat,
        colorTag,
        outlineText: txt,
        initialOutlineText: txt,
        preservedNodes: cloned,
      });
    } else {
      addCustomTemplate({
        title,
        subtitle,
        category: cat,
        colorTag,
        accent: CARD_PALETTE[colorTag]?.dot ?? '#5c7fa3',
        nodes: cloned,
      });
      setImportDocModalOpen(false);
      setSelectedCat('我的模板');
    }
  };

  const openCardMenu = (
    e: React.MouseEvent,
    payload: Omit<CardContextMenuState, 'x' | 'y'>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const menuW = 210;
    const menuH = payload.kind === 'custom' ? 215 : 175;
    const x = Math.min(e.clientX, window.innerWidth - menuW - 12);
    const y = Math.min(e.clientY, window.innerHeight - menuH - 12);
    setCardCtxMenu({ x: Math.max(8, x), y: Math.max(8, y), ...payload });
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-[var(--app-bg)] animate-fade-slide">
      <div className="mx-auto w-full max-w-[2200px] px-6 sm:px-10 py-8 pb-24">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50 text-balance">
              精选模板中心
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 text-pretty">
              右键任意模板可编辑、复制或改归类 · 默认存入当前选中文件夹（未选文件夹则存入根目录）
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span className="text-[11px] whitespace-nowrap">使用后存入</span>
              <ThemedSelect
                size="xs"
                value={targetFolderPref}
                onChange={(val) => setTargetFolderPref(val)}
                options={[
                  {
                    value: '__current__',
                    label: selectedFolder ? `当前文件夹：${selectedFolder.name}` : '当前位置：根目录文档',
                  },
                  { value: '__root__', label: '固定存入：根目录文档' },
                  ...folders.map((f) => ({ value: f.id, label: f.name })),
                ]}
              />
            </div>
            <button
              type="button"
              onClick={() => setImportDocModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              <FileText className="size-3.5" /> 从文档选为模板
            </button>
            <button
              type="button"
              onClick={openNewTemplateEditor}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              <Plus className="size-3.5" /> 新建模板
            </button>
            <button
              type="button"
              onClick={() => setManagingTags((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                managingTags
                  ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <Tags className="size-3.5" /> {managingTags ? '完成标签整理' : '梳理标签'}
            </button>
            <button
              type="button"
              onClick={() => setAiModalOpen(true, 'template')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ui-accent)] text-white px-4 py-2 text-xs font-medium shadow-xs hover:opacity-90 transition"
            >
              <CloverAIIcon className="size-3.5" /> AI 智能创建模板
            </button>
          </div>
        </div>

        {/* Category pills + Search */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {allCategories.map((c) => {
            const count = countForCategory(c);
            return (
              <button
                key={c}
                type="button"
                onClick={() => setSelectedCat(c)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  selectedCat === c
                    ? 'bg-[var(--ui-accent)] text-white font-semibold shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                <span>{c}</span>
                <span
                  className={`text-[10px] tabular-nums ${
                    selectedCat === c ? 'opacity-80' : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
          <div className="relative ml-auto flex items-center">
            <Search className="size-3.5 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜索模板或标签..."
              className="w-48 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 outline-none focus:border-slate-400"
            />
          </div>
        </div>

        {/* Inline Custom Tag Manager Drawer */}
        {managingTags && (
          <div className="mb-6 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/85 dark:bg-slate-900/70 p-4 space-y-3 animate-pop">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                标签梳理与自定义（支持新建、改名、排序、删除；点击下方任意模板卡片左上角标签可直接重新归类）
              </div>
              <button
                type="button"
                onClick={async () => {
                  const ok = await confirmDialog({
                    title: '恢复默认模板标签',
                    message: '确定要恢复默认模板标签与归类吗？（按 Ctrl+Z 可撤回）',
                    confirmText: '恢复默认',
                    tone: 'accent',
                  });
                  if (!ok) return;
                  updateSettings({ templateTags: undefined, templateTagOverrides: undefined });
                  setSelectedCat('全部');
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <RotateCcw className="size-3" /> 恢复默认标签
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {managedTags.map((tag, idx) => {
                const isRenaming = renamingTag?.oldName === tag;
                return (
                  <div
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200 shadow-2xs"
                  >
                    {isRenaming ? (
                      <input
                        autoFocus
                        value={renamingTag.value}
                        onChange={(e) => setRenamingTag({ oldName: tag, value: e.target.value })}
                        onBlur={() => handleRenameTag(tag, renamingTag.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRenameTag(tag, renamingTag.value);
                          if (e.key === 'Escape') setRenamingTag(null);
                        }}
                        className="w-24 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 px-1.5 py-0.5 text-xs outline-none"
                      />
                    ) : (
                      <span className="font-medium">{tag}</span>
                    )}
                    <button
                      type="button"
                      title="左移"
                      disabled={idx === 0}
                      onClick={() => handleMoveTag(idx, -1)}
                      className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-25"
                    >
                      <ChevronLeft className="size-3" />
                    </button>
                    <button
                      type="button"
                      title="右移"
                      disabled={idx === managedTags.length - 1}
                      onClick={() => handleMoveTag(idx, 1)}
                      className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-25"
                    >
                      <ChevronRight className="size-3" />
                    </button>
                    <button
                      type="button"
                      title="重命名"
                      onClick={() => setRenamingTag({ oldName: tag, value: tag })}
                      className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <Pencil className="size-3" />
                    </button>
                    <button
                      type="button"
                      title="移除标签"
                      onClick={() => handleDeleteTag(tag)}
                      className="p-0.5 text-slate-400 hover:text-[var(--ui-danger)]"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                );
              })}

              <div className="inline-flex items-center gap-1 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-white/80 dark:bg-slate-800/80 px-2 py-0.5">
                <input
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddTag();
                  }}
                  placeholder="输入新标签名..."
                  className="w-28 bg-transparent px-1 py-1 text-xs text-slate-700 dark:text-slate-200 outline-none placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="inline-flex items-center gap-0.5 rounded-lg bg-[var(--ui-accent)] text-white px-2 py-1 text-[11px] font-medium hover:opacity-90"
                >
                  <Plus className="size-3" /> 添加
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Editorial Stationery Template Cards */}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-5 mt-4">
          {filteredCustom.filter(matchQ).map((tpl) => {
            const pal = CARD_PALETTE[tpl.colorTag] ?? CARD_PALETTE.purple;
            const currentTag = getTemplateTag(tpl.id, tpl.category);
            return (
              <div
                key={tpl.id}
                onClick={() => useSavedTemplate(tpl)}
                onContextMenu={(e) => openCardMenu(e, { kind: 'custom', customTpl: tpl })}
                className="card-interactive group relative cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div className={`h-1 w-full ${pal.bar}`} />
                <div className={`relative px-5 pt-4 pb-5 ${pal.surface}`}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    {editingCardTagId === tpl.id ? (
                      <select
                        autoFocus
                        value={currentTag}
                        onClick={(e) => e.stopPropagation()}
                        onBlur={() => setEditingCardTagId(null)}
                        onChange={(e) => handleAssignTemplateTag(tpl.id, e.target.value)}
                        className="rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 outline-none"
                      >
                        {managedTags.map((tag) => (
                          <option key={tag} value={tag}>
                            {tag}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <button
                        type="button"
                        title="点击修改此模板所属标签"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingCardTagId(tpl.id);
                        }}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium hover:brightness-95 transition ${pal.badge}`}
                      >
                        <span className="size-1.5 rounded-full" style={{ backgroundColor: pal.dot }} />
                        {currentTag} · 我的模板
                      </button>
                    )}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                      <button
                        type="button"
                        aria-label={`编辑自定义模板 ${tpl.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditCustomTemplate(tpl);
                        }}
                        title="编辑模板内容与样式"
                        className="p-1 rounded-lg bg-white/75 dark:bg-slate-800/75 text-slate-500 hover:text-[var(--ui-accent-text)] transition"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`删除自定义模板 ${tpl.title}`}
                        onClick={async (e) => {
                          e.stopPropagation();
                          const ok = await confirmDialog({
                            title: '删除自定义模板',
                            message: `确定要删除模板「${tpl.title}」吗？`,
                            confirmText: '删除',
                            tone: 'danger',
                          });
                          if (ok) deleteCustomTemplate(tpl.id);
                        }}
                        title="删除此自定义模板"
                        className="p-1 rounded-lg bg-white/75 dark:bg-slate-800/75 text-slate-400 hover:text-[var(--ui-danger)] transition"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className={`text-[15px] font-semibold leading-snug text-balance ${pal.title}`}>
                      {tpl.title}
                    </h3>
                    <span className="text-xl shrink-0 opacity-85" aria-hidden>
                      {categoryEmoji(currentTag)}
                    </span>
                  </div>
                </div>
                <div className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2 text-pretty">
                    {tpl.subtitle}
                  </p>
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 group-hover:bg-[var(--ui-accent)] group-hover:text-white group-hover:border-transparent px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 transition">
                    <Check className="size-3" /> 使用
                  </span>
                </div>
              </div>
            );
          })}

          {filteredBuiltin.filter(matchQ).map((tpl) => {
            const pal = CARD_PALETTE[tpl.colorTag] ?? CARD_PALETTE.gray;
            const currentTag = getTemplateTag(tpl.id, tpl.category);
            return (
              <div
                key={tpl.id}
                onClick={() => useBuiltinTemplate(tpl)}
                onContextMenu={(e) => openCardMenu(e, { kind: 'builtin', builtinTpl: tpl })}
                className="card-interactive group cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div className={`h-1 w-full ${pal.bar}`} />
                <div className={`relative px-5 pt-4 pb-5 ${pal.surface}`}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    {editingCardTagId === tpl.id ? (
                      <select
                        autoFocus
                        value={currentTag}
                        onClick={(e) => e.stopPropagation()}
                        onBlur={() => setEditingCardTagId(null)}
                        onChange={(e) => handleAssignTemplateTag(tpl.id, e.target.value)}
                        className="rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 outline-none"
                      >
                        {managedTags.map((tag) => (
                          <option key={tag} value={tag}>
                            {tag}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <button
                        type="button"
                        title="点击修改此模板所属标签"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingCardTagId(tpl.id);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium hover:brightness-95 transition ${pal.badge}`}
                      >
                        <span className="size-1.5 rounded-full" style={{ backgroundColor: pal.dot }} />
                        {currentTag}
                      </button>
                    )}
                    <span className="text-xl opacity-85 transition-transform duration-200 group-hover:scale-110" aria-hidden>
                      {tpl.emoji ?? categoryEmoji(currentTag)}
                    </span>
                  </div>
                  <h3 className={`text-[15px] font-semibold leading-snug text-balance ${pal.title}`}>
                    {tpl.title}
                  </h3>
                </div>
                <div className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2 text-pretty">
                    {tpl.subtitle}
                  </p>
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 group-hover:bg-[var(--ui-accent)] group-hover:text-white group-hover:border-transparent px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 transition">
                    <Check className="size-3" /> 使用
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right-Click Context Menu Portal */}
      {cardCtxMenu &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[990]"
              onClick={() => setCardCtxMenu(null)}
              onContextMenu={(e) => {
                e.preventDefault();
                setCardCtxMenu(null);
              }}
            />
            <div
              style={{ left: cardCtxMenu.x, top: cardCtxMenu.y }}
              className="fixed z-[1000] w-52 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-2xl text-xs animate-pop"
            >
              <div className="px-2.5 py-1 text-[10px] font-semibold text-slate-400 truncate">
                {cardCtxMenu.kind === 'custom' ? cardCtxMenu.customTpl?.title : cardCtxMenu.builtinTpl?.title}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (cardCtxMenu.kind === 'custom' && cardCtxMenu.customTpl) {
                    useSavedTemplate(cardCtxMenu.customTpl);
                  } else if (cardCtxMenu.builtinTpl) {
                    useBuiltinTemplate(cardCtxMenu.builtinTpl);
                  }
                  setCardCtxMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--ui-accent-soft)] hover:text-[var(--ui-accent-text)] font-medium text-slate-800 dark:text-slate-100"
              >
                <FilePlus2 className="size-3.5" /> 使用此模板创建文档
              </button>
              <button
                type="button"
                onClick={() => {
                  if (cardCtxMenu.kind === 'custom' && cardCtxMenu.customTpl) {
                    openEditCustomTemplate(cardCtxMenu.customTpl);
                  } else if (cardCtxMenu.builtinTpl) {
                    openEditBuiltinAsCustom(cardCtxMenu.builtinTpl);
                  }
                  setCardCtxMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <Pencil className="size-3.5" />
                {cardCtxMenu.kind === 'custom' ? '编辑模板内容与样式' : '基于此模板自定义修改'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (cardCtxMenu.kind === 'custom' && cardCtxMenu.customTpl) {
                    duplicateTemplateAsCustom('custom', cardCtxMenu.customTpl);
                  } else if (cardCtxMenu.builtinTpl) {
                    duplicateTemplateAsCustom('builtin', cardCtxMenu.builtinTpl);
                  }
                  setCardCtxMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <Copy className="size-3.5" /> 复制为我的自定义模板
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = cardCtxMenu.kind === 'custom' ? cardCtxMenu.customTpl?.id : cardCtxMenu.builtinTpl?.id;
                  if (id) setEditingCardTagId(id);
                  setCardCtxMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <Tags className="size-3.5" /> 修改分类标签
              </button>
              {cardCtxMenu.kind === 'custom' && cardCtxMenu.customTpl && (
                <>
                  <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                  <button
                    type="button"
                    onClick={async () => {
                      const target = cardCtxMenu.customTpl!;
                      setCardCtxMenu(null);
                      const ok = await confirmDialog({
                        title: '删除自定义模板',
                        message: `确定要删除模板「${target.title}」吗？`,
                        confirmText: '删除',
                        tone: 'danger',
                      });
                      if (ok) deleteCustomTemplate(target.id);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                  >
                    <Trash2 className="size-3.5" /> 删除此自定义模板
                  </button>
                </>
              )}
            </div>
          </>,
          document.body
        )}

      {/* Custom / Edit Template Modal */}
      {editorModal &&
        createPortal(
          <div
            onClick={() => setEditorModal(null)}
            className="fixed inset-0 z-[1050] flex items-center justify-center bg-slate-900/40 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4 animate-pop"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {editorModal.editingCustomId ? '编辑自定义模板' : '创建自定义模板'}
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    保存后将出现在模板中心顶部，随时可一键复用或右键再次修改
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditorModal(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">模板标题</label>
                  <input
                    autoFocus
                    value={editorModal.title}
                    onChange={(e) => setEditorModal({ ...editorModal, title: e.target.value })}
                    placeholder="例如：短视频分镜与剪辑清单"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">模板分类</label>
                  <ThemedSelect
                    size="sm"
                    value={editorModal.category}
                    onChange={(val) => setEditorModal({ ...editorModal, category: val })}
                    options={managedTags.map((t) => ({ value: t, label: t }))}
                  />
                </div>
              </div>

              <div className="text-xs">
                <label className="block text-[11px] font-medium text-slate-500 mb-1">简介说明</label>
                <input
                  value={editorModal.subtitle}
                  onChange={(e) => setEditorModal({ ...editorModal, subtitle: e.target.value })}
                  placeholder="一句话描述模板适用场景与结构亮点..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
                />
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 px-3 py-2">
                <span className="text-[11px] font-medium text-slate-500">卡片封面色调</span>
                <div className="flex items-center gap-2">
                  {COLOR_TAG_OPTIONS.map((c) => {
                    const active = editorModal.colorTag === c.key;
                    return (
                      <button
                        key={c.key}
                        type="button"
                        title={c.label}
                        onClick={() => setEditorModal({ ...editorModal, colorTag: c.key })}
                        className="size-5 rounded-full transition-transform"
                        style={{
                          backgroundColor: c.hex,
                          boxShadow: active ? `0 0 0 2px #ffffff, 0 0 0 3.5px ${c.hex}` : 'inset 0 0 0 1px rgba(15,23,42,0.12)',
                          transform: active ? 'scale(1.12)' : undefined,
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="text-xs">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-medium text-slate-500">模板大纲结构（每 2 个空格代表下一层级）</label>
                  <span className="text-[10px] text-slate-400">支持 Tab / 空格缩进</span>
                </div>
                <textarea
                  rows={9}
                  value={editorModal.outlineText}
                  onChange={(e) => setEditorModal({ ...editorModal, outlineText: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab') {
                      e.preventDefault();
                      const el = e.currentTarget;
                      const start = el.selectionStart;
                      const end = el.selectionEnd;
                      const next =
                        editorModal.outlineText.slice(0, start) + '  ' + editorModal.outlineText.slice(end);
                      setEditorModal({ ...editorModal, outlineText: next });
                      requestAnimationFrame(() => {
                        el.selectionStart = el.selectionEnd = start + 2;
                      });
                    }
                  }}
                  placeholder={'一级章节\n  二级要点\n    三级细节'}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-2.5 text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)] resize-y"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditorModal(null)}
                  className="rounded-xl px-3.5 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleSaveEditorModal}
                  className="rounded-xl bg-[var(--ui-accent)] text-white px-4 py-2 text-xs font-semibold hover:opacity-90 shadow-xs"
                >
                  {editorModal.editingCustomId ? '保存修改' : '保存为我的模板'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Import Document as Template Modal */}
      {importDocModalOpen &&
        createPortal(
          <div
            onClick={() => setImportDocModalOpen(false)}
            className="fixed inset-0 z-[1050] flex items-center justify-center bg-slate-900/40 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-3.5 animate-pop"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">从已有文档选为模板</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    将任意文档的大纲结构一键沉淀为可复用模板（保留原文档不受影响）
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImportDocModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="relative flex items-center">
                <Search className="size-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  autoFocus
                  value={importDocSearch}
                  onChange={(e) => setImportDocSearch(e.target.value)}
                  placeholder="搜索我的文档..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
                />
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800">
                {activeDocsForImport.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">未找到匹配的文档</div>
                ) : (
                  activeDocsForImport.slice(0, 60).map((doc) => {
                    const folderName = doc.folderId
                      ? folders.find((f) => f.id === doc.folderId)?.name || '根目录'
                      : '根目录';
                    const nodeCount = countOutlineNodes(doc.nodes);
                    return (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                            {doc.title || '无标题文档'}
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                            <span className="inline-flex items-center gap-0.5">
                              <FolderOpen className="size-2.5" /> {folderName}
                            </span>
                            <span>·</span>
                            <span>{nodeCount} 个节点</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleImportDocAsTemplate(doc.id, true)}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                          >
                            编辑后保存
                          </button>
                          <button
                            type="button"
                            onClick={() => handleImportDocAsTemplate(doc.id, false)}
                            className="rounded-lg bg-[var(--ui-accent)] text-white px-2.5 py-1 text-[11px] font-medium hover:opacity-90"
                          >
                            直接设为模板
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
