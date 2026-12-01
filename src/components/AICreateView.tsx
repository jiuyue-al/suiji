import React, { useEffect, useRef, useState } from 'react';
import {
  Settings2,
  Loader2,
  Plus,
  LayoutTemplate,
  Check,
  X,
  FileText,
  ArrowRight,
  Folder,
  Mic,
  Image as ImageIcon,
  FileUp,
  FolderOutput,
  ChevronDown,
  Tag,
} from 'lucide-react';
import {
  DEFAULT_AI_OUTLINE_PRESETS,
  DEFAULT_AI_PROVIDERS,
  useWorkspaceStore,
} from '../store/useWorkspaceStore';
import { exportToMarkdown, parseMarkdown } from '../utils/importExport';
import { createNode } from '../utils/tree';
import { callAIChat } from '../utils/aiClient';
import { AIProviderManager, ModelQuickSwitcher } from './AIProviderManager';
import { AIToolsPanel } from './AIToolsPanel';
import { CloverAIIcon } from './CloverAIIcon';
import { useDeviceMode } from '../utils/platform';

const TEMPLATE_ACCENTS = [
  { id: 'slate', label: '极简岩灰', cls: 'from-slate-500 to-slate-700', tag: 'gray' as const },
  { id: 'blue', label: '雾霾浅蓝', cls: 'from-[#6b8aa8] to-[#4a6785]', tag: 'blue' as const },
  { id: 'green', label: '鼠尾草绿', cls: 'from-[#6f9982] to-[#4b735d]', tag: 'green' as const },
  { id: 'amber', label: '暖杏流金', cls: 'from-[#c8a26b] to-[#a87c49]', tag: 'orange' as const },
  { id: 'rose', label: '陶土玫瑰', cls: 'from-[#bc7e82] to-[#915a5f]', tag: 'red' as const },
  { id: 'purple', label: '烟熏香芋', cls: 'from-[#8f7fa9] to-[#685a82]', tag: 'purple' as const },
];

const QUICK_INSPIRATIONS = [
  '拆解一部悬疑短片的镜头语言与情绪节奏',
  '规划一套 AE 粒子与光效教程系列的 10 期选题库',
  '写一份双人播客节目的大纲与互动话题清单',
  '制定未来 30 天的个人自媒体内容增长执行计划',
];

export const AICreateView: React.FC = () => {
  const {
    aiModalMode,
    setAiModalOpen,
    settings,
    categories,
    folders,
    documents,
    customTemplates,
    createDocument,
    selectDocument,
    addAIOutlinePreset,
    deleteAIOutlinePreset,
    addCategory,
    addCustomTemplate,
    setMainView,
  } = useWorkspaceStore();

  const deviceMode = useDeviceMode();
  const isMobile = deviceMode === 'mobile';
  const isTouch = deviceMode === 'mobile' || deviceMode === 'tablet';

  const [mode, setMode] = useState<'document' | 'template' | 'audio' | 'image' | 'doc'>(aiModalMode);
  const [prompt, setPrompt] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [targetFolderId, setTargetFolderId] = useState<string>('');
  const [localOutputDir, setLocalOutputDir] = useState<string>(() => {
    try {
      return localStorage.getItem('suiji-ai-local-output-dir') || '';
    } catch {
      return '';
    }
  });
  const [targetCategory, setTargetCategory] = useState<string>(categories[0] || 'AI 创作');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const handlePickLocalOutputDir = async (): Promise<string | null> => {
    if (!window.electronAPI?.pickOutputDir) return null;
    const res = await window.electronAPI.pickOutputDir('选择智能创建结果的本地输出文件夹');
    if (res.ok && res.dir) {
      setLocalOutputDir(res.dir);
      try {
        localStorage.setItem('suiji-ai-local-output-dir', res.dir);
      } catch {
        // ignore
      }
      return res.dir;
    }
    return null;
  };

  const clearLocalOutputDir = () => {
    setLocalOutputDir('');
    try {
      localStorage.removeItem('suiji-ai-local-output-dir');
    } catch {
      // ignore
    }
  };
  const [addingCat, setAddingCat] = useState(false);
  const [newCatInput, setNewCatInput] = useState('');
  const [tplAccentIdx, setTplAccentIdx] = useState(1);

  const [addingPreset, setAddingPreset] = useState(false);
  const [newPresetLabel, setNewPresetLabel] = useState('');
  const [newPresetInst, setNewPresetInst] = useState('');

  const [showApiConfig, setShowApiConfig] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const folderMenuRef = useRef<HTMLDivElement>(null);
  const categoryMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!folderMenuOpen && !categoryMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (folderMenuOpen && folderMenuRef.current && !folderMenuRef.current.contains(t)) {
        setFolderMenuOpen(false);
      }
      if (categoryMenuOpen && categoryMenuRef.current && !categoryMenuRef.current.contains(t)) {
        setCategoryMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFolderMenuOpen(false);
        setCategoryMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [folderMenuOpen, categoryMenuOpen]);

  // Sync if user jumped here specifically for template mode
  React.useEffect(() => {
    setMode(aiModalMode);
  }, [aiModalMode]);

  const isTemplateMode = mode === 'template';
  const presets = settings.aiOutlinePresets ?? DEFAULT_AI_OUTLINE_PRESETS;
  const providers = settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
  const activeProvider =
    providers.find((p) => p.id === settings.activeProviderId) ?? providers[0];
  const hasApiKey = Boolean(activeProvider?.apiKey?.trim());

  const recentAiDocs = documents
    .filter((d) => !d.deleted && d.category === 'AI 创作')
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 6);

  const handleAddCustomPreset = () => {
    if (!newPresetLabel.trim()) return;
    addAIOutlinePreset(newPresetLabel.trim(), newPresetInst.trim() || newPresetLabel.trim());
    setNewPresetLabel('');
    setNewPresetInst('');
    setAddingPreset(false);
  };

  const buildOfflineNodes = (topic: string, isTpl: boolean) => [
    createNode(isTpl ? '目标与核心定位（填写你的主题）' : '核心定位与目标', {
      heading: 2,
      blockBg: 'blue',
      children: [
        createNode(isTpl ? `适用场景：${topic}` : `主题方向：${topic}`),
        createNode('核心受众与情绪价值：'),
      ],
    }),
    createNode(isTpl ? '主体结构模块（可自由增删）' : '主体内容拆解', {
      heading: 2,
      blockBg: 'yellow',
      embedMindMap: true,
      children: [
        createNode('第一部分：引入与核心问题'),
        createNode('第二部分：关键论点 / 情节推进'),
        createNode('第三部分：高潮结论与行动建议'),
      ],
    }),
    createNode('素材清单与后续排期', {
      heading: 2,
      blockBg: 'green',
      children: [
        createNode('收集视觉参考与案例素材'),
        createNode('推送到项目看板排期跟进'),
      ],
    }),
  ];

  const handleGenerate = async () => {
    const topic = prompt.trim();
    if (!topic) return;
    setError(null);

    const chosenPreset = presets.find((p) => p.id === selectedPresetId);
    const chosenAccent = TEMPLATE_ACCENTS[tplAccentIdx] ?? TEMPLATE_ACCENTS[0];
    const folderId = targetFolderId || null;

    if (!hasApiKey || !activeProvider) {
      const nodes = buildOfflineNodes(topic, isTemplateMode);
      if (isTemplateMode) {
        addCustomTemplate({
          title: topic.slice(0, 26),
          subtitle: chosenPreset ? `${chosenPreset.label} · 自定义可复用模板` : 'AI 定制可复用结构模板',
          category: targetCategory,
          accent: chosenAccent.cls,
          colorTag: chosenAccent.tag,
          nodes,
        });
        setMainView('templates');
      } else {
        createDocument(topic.slice(0, 28), folderId, { nodes, category: targetCategory || 'AI 创作' });
      }
      if (localOutputDir && window.electronAPI?.saveToLocalDir) {
        const mdText = exportToMarkdown({
          id: 'tmp',
          title: topic.slice(0, 28),
          folderId: null,
          nodes,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
        const saved = await window.electronAPI.saveToLocalDir({
          dir: localOutputDir,
          fileName: `${topic.slice(0, 28)}.md`,
          content: mdText,
        });
        if (saved.ok) setExportNotice(`已同步导出到电脑目录：${saved.filePath}`);
      }
      setPrompt('');
      return;
    }

    setLoading(true);
    try {
      const systemPrompt = isTemplateMode
        ? '你是一个专业的知识管理与模板设计师。请根据用户需求设计一份【通用可复用模板】，严格输出清晰的多级 Markdown 无序列表大纲（第一行用 # 写简洁的模板标题，第二行用 > 写一句20字以内的模板简介，下面用 ## 和 - 嵌套列表，留出清晰的填空占位提示），不要输出多余解释。'
        : '你是一个专业的大纲笔记与内容创作助手。请严格输出清晰的多级 Markdown 无序列表大纲（第一行用 # 写文档标题，下面用 ## 和 - 嵌套列表），不要输出多余解释。';

      const styleClause = chosenPreset
        ? `参考风格方向：「${chosenPreset.label}」（${chosenPreset.instruction}）。\n`
        : '';

      const userPrompt = isTemplateMode
        ? `${styleClause}请围绕以下需求创建一份高质量、可反复套用的中文大纲模板：\n${topic}`
        : `${styleClause}请围绕以下主题生成一份详细、可直接编辑的中文大纲：\n${topic}`;

      const md = await callAIChat(activeProvider, [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ]);

      const quoteLine = md.match(/^>\s*(.+)$/m)?.[1]?.trim();
      const cleanedMd = md.replace(/^>\s*.+$/m, '');
      const parsed = parseMarkdown(cleanedMd, topic.slice(0, 26));

      if (isTemplateMode) {
        addCustomTemplate({
          title: parsed.title,
          subtitle: quoteLine || (chosenPreset ? `${chosenPreset.label} · AI 定制模板` : 'AI 定制可复用模板'),
          category: targetCategory,
          accent: chosenAccent.cls,
          colorTag: chosenAccent.tag,
          nodes: parsed.nodes,
        });
        setMainView('templates');
      } else {
        createDocument(parsed.title, folderId, {
          nodes: parsed.nodes,
          category: targetCategory || 'AI 创作',
        });
      }
      if (localOutputDir && window.electronAPI?.saveToLocalDir) {
        const saved = await window.electronAPI.saveToLocalDir({
          dir: localOutputDir,
          fileName: `${parsed.title || topic.slice(0, 26)}.md`,
          content: cleanedMd,
        });
        if (saved.ok) setExportNotice(`已同步导出到电脑目录：${saved.filePath}`);
      }
      setPrompt('');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-[var(--app-bg)] animate-fade-slide">
      <div
        className={`mx-auto max-w-4xl ${
          isMobile
            ? 'px-3.5 py-4 pb-28 space-y-4'
            : isTouch
            ? 'px-5 py-6 pb-24 space-y-5'
            : 'px-8 py-8 pb-24 space-y-6'
        }`}
      >
        {/* Top Studio Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent)] flex items-center justify-center shadow-xs shrink-0">
              {isTemplateMode ? <LayoutTemplate className="size-5" /> : <CloverAIIcon className="size-6" />}
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-50 text-balance">
                AI 智能创建
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 text-pretty">
                {hasApiKey
                  ? `当前模型：${activeProvider?.name} · ${activeProvider?.activeModel}`
                  : '未配置 API Key 时也可使用内置结构引擎；支持自由添加多个模型渠道'}
              </p>
            </div>
          </div>

          <div className={`flex items-center gap-2 ${isMobile ? 'w-full' : ''}`}>
            <div className={isMobile ? 'flex-1 min-w-0' : ''}>
              <ModelQuickSwitcher onOpenManage={() => setShowApiConfig(true)} />
            </div>
            <button
              type="button"
              onClick={() => setShowApiConfig((v) => !v)}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
                showApiConfig
                  ? 'bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Settings2 className="size-3.5" /> {isMobile ? 'API 管理' : '多 API 管理'}
            </button>
          </div>
        </div>

        {/* Collapsible Multi-Provider Manager */}
        {showApiConfig && <AIProviderManager />}

        {/* Main Studio Card */}
        <div
          className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs ${
            isMobile ? 'p-4 space-y-4' : isTouch ? 'p-5 space-y-4' : 'p-6 space-y-5'
          }`}
        >
          {/* Mode Switcher & Target Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800">
            <div
              className={`inline-flex items-center rounded-xl bg-slate-100/90 dark:bg-slate-800/90 p-1 text-xs font-medium gap-0.5 ${
                isTouch ? 'flex-nowrap overflow-x-auto no-scrollbar max-w-full w-full sm:w-auto' : 'flex-wrap'
              }`}
            >
              <button
                type="button"
                onClick={(e) => {
                  setMode('document');
                  setAiModalOpen(true, 'document');
                  if (isTouch) e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                }}
                className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  mode === 'document'
                    ? 'bg-white dark:bg-slate-700 text-[var(--ui-accent-text)] shadow-xs ring-1 ring-[var(--ui-accent-border)]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <FileText className="size-3.5" /> 生成大纲
              </button>
              <button
                type="button"
                onClick={(e) => {
                  setMode('template');
                  setAiModalOpen(true, 'template');
                  if (isTouch) e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                }}
                className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  mode === 'template'
                    ? 'bg-white dark:bg-slate-700 text-[var(--ui-accent-text)] shadow-xs ring-1 ring-[var(--ui-accent-border)]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LayoutTemplate className="size-3.5" /> 创建模板
              </button>
              <button
                type="button"
                onClick={(e) => {
                  setMode('audio');
                  if (isTouch) e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                }}
                className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  mode === 'audio'
                    ? 'bg-white dark:bg-slate-700 text-[var(--ui-accent-text)] shadow-xs ring-1 ring-[var(--ui-accent-border)]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Mic className="size-3.5" /> 语音/音频
              </button>
              <button
                type="button"
                onClick={(e) => {
                  setMode('image');
                  if (isTouch) e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                }}
                className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  mode === 'image'
                    ? 'bg-white dark:bg-slate-700 text-[var(--ui-accent-text)] shadow-xs ring-1 ring-[var(--ui-accent-border)]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ImageIcon className="size-3.5" /> {isMobile ? '图片工具' : '图片识别 / 压缩'}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  setMode('doc');
                  if (isTouch) e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                }}
                className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  mode === 'doc'
                    ? 'bg-white dark:bg-slate-700 text-[var(--ui-accent-text)] shadow-xs ring-1 ring-[var(--ui-accent-border)]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <FileUp className="size-3.5" /> {isMobile ? '文档转换' : '文档提取/转换'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {!isTemplateMode && (
                <div ref={folderMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setFolderMenuOpen((v) => !v);
                      setCategoryMenuOpen(false);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      folderMenuOpen
                        ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:border-[var(--ui-accent-border)]'
                    }`}
                  >
                    <Folder className="w-3.5 h-3.5 text-[var(--ui-accent)] shrink-0" />
                    <span className="max-w-[130px] truncate">
                      {targetFolderId
                        ? folders.find((f) => f.id === targetFolderId)?.name || '保存到根目录'
                        : '保存到根目录'}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 opacity-60 transition-transform ${folderMenuOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {folderMenuOpen && (
                    <div className="absolute left-0 top-full mt-1.5 z-40 w-52 max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl space-y-0.5 animate-pop">
                      <button
                        type="button"
                        onClick={() => {
                          setTargetFolderId('');
                          setFolderMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                          targetFolderId === ''
                            ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Folder className="w-3.5 h-3.5 opacity-70 shrink-0" />
                          <span className="truncate">保存到根目录</span>
                        </span>
                        {targetFolderId === '' && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                      {folders.map((f) => {
                        const active = targetFolderId === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              setTargetFolderId(f.id);
                              setFolderMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                              active
                                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="flex items-center gap-2 truncate">
                              <Folder className="w-3.5 h-3.5 text-[var(--ui-accent)] opacity-80 shrink-0" />
                              <span className="truncate">{f.name}</span>
                            </span>
                            {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div ref={categoryMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryMenuOpen((v) => !v);
                    setFolderMenuOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    categoryMenuOpen
                      ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:border-[var(--ui-accent-border)]'
                  }`}
                >
                  <Tag className="w-3.5 h-3.5 text-[var(--ui-accent)] shrink-0" />
                  <span className="max-w-[110px] truncate">分类：{targetCategory}</span>
                  <ChevronDown className={`w-3.5 h-3.5 opacity-60 transition-transform ${categoryMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {categoryMenuOpen && (
                  <div className="absolute left-0 top-full mt-1.5 z-40 w-44 max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl space-y-0.5 animate-pop">
                    {categories.map((c) => {
                      const active = targetCategory === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            setTargetCategory(c);
                            setCategoryMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                            active
                              ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="truncate">{c}</span>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {addingCat ? (
                <div className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1">
                  <input
                    autoFocus
                    value={newCatInput}
                    onChange={(e) => setNewCatInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newCatInput.trim()) {
                        const clean = newCatInput.trim();
                        addCategory(clean);
                        setTargetCategory(clean);
                        setNewCatInput('');
                        setAddingCat(false);
                      }
                      if (e.key === 'Escape') {
                        setNewCatInput('');
                        setAddingCat(false);
                      }
                    }}
                    onBlur={() => {
                      if (newCatInput.trim()) {
                        const clean = newCatInput.trim();
                        addCategory(clean);
                        setTargetCategory(clean);
                      }
                      setNewCatInput('');
                      setAddingCat(false);
                    }}
                    placeholder="输入新分类..."
                    className="w-24 bg-transparent text-xs outline-none"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingCat(true)}
                  className="inline-flex items-center gap-0.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 px-2 py-1 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  <Plus className="w-3 h-3" /> 自定义分类
                </button>
              )}

              {/* Local PC Output Directory Selector (Desktop only) */}
              {!isTouch && (
                <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/70 px-2 py-1">
                  <FolderOutput className="w-3.5 h-3.5 text-[var(--ui-accent)] shrink-0" />
                  <button
                    type="button"
                    onClick={() => void handlePickLocalOutputDir()}
                    title={localOutputDir ? `当前本地导出目录：${localOutputDir}（点击更换）` : '选择电脑本地文件夹，生成/转换的文件可直接保存到此目录'}
                    className="text-[11px] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white max-w-[180px] truncate"
                  >
                    {localOutputDir ? `导出目录：${localOutputDir}` : '选择电脑导出目录'}
                  </button>
                  {localOutputDir && (
                    <button
                      type="button"
                      onClick={clearLocalOutputDir}
                      title="清除本地导出目录"
                      className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {exportNotice && (
            <div className="rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] px-3.5 py-2 text-xs text-[var(--ui-accent-text)] flex items-center justify-between">
              <span className="truncate">{exportNotice}</span>
              <button type="button" onClick={() => setExportNotice(null)} className="ml-2 opacity-60 hover:opacity-100">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Tool Tabs vs Outline/Template Generator */}
          {(mode === 'audio' || mode === 'image' || mode === 'doc') ? (
            <AIToolsPanel
              tab={mode}
              activeProvider={activeProvider}
              hasApiKey={hasApiKey}
              targetFolderId={targetFolderId}
              targetCategory={targetCategory}
              localOutputDir={localOutputDir}
              onPickLocalOutputDir={handlePickLocalOutputDir}
            />
          ) : (
            <>
          {/* Template Accent Picker */}
          {isTemplateMode && (
            <div className="flex flex-wrap items-center gap-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 border border-slate-100 dark:border-slate-800">
              <span className="text-slate-400 text-[11px]">模板卡片色调</span>
              {TEMPLATE_ACCENTS.map((a, i) => (
                <button
                  key={a.id}
                  type="button"
                  title={a.label}
                  onClick={() => setTplAccentIdx(i)}
                  className={`w-5 h-5 rounded-full bg-gradient-to-br ${a.cls} transition ${
                    tplAccentIdx === i ? 'ring-2 ring-slate-600 dark:ring-white scale-110' : 'opacity-70 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          )}

          {/* Optional & Customizable Style Presets */}
          <div>
            <div className="text-[11px] text-slate-400 mb-2">
              风格方向（可选，再次点击取消选中；支持自定义添加常用风格）
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {presets.map((s) => {
                const isSelected = selectedPresetId === s.id;
                return (
                  <div
                    key={s.id}
                    onClick={() => setSelectedPresetId(isSelected ? null : s.id)}
                    title={s.instruction}
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium border cursor-pointer transition ${
                      isSelected
                        ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[var(--ui-accent-border)] hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3" />}
                    <span>{s.label}</span>
                    {!s.isBuiltin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (selectedPresetId === s.id) setSelectedPresetId(null);
                          deleteAIOutlinePreset(s.id);
                        }}
                        className="opacity-50 hover:opacity-100 ml-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => setAddingPreset((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <Plus className="w-3 h-3" /> 自定义风格
              </button>
            </div>

            {addingPreset && (
              <div className="mt-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3 flex flex-col gap-2 text-xs animate-pop">
                <div className="flex items-center gap-2">
                  <input
                    autoFocus
                    value={newPresetLabel}
                    onChange={(e) => setNewPresetLabel(e.target.value)}
                    placeholder="风格名称（如：B站拉片拆解 / 播客提纲）"
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomPreset}
                    className="rounded-lg bg-[var(--ui-accent)] text-white px-3 py-1.5 font-semibold hover:brightness-95 transition"
                  >
                    保存
                  </button>
                </div>
                <input
                  value={newPresetInst}
                  onChange={(e) => setNewPresetInst(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddCustomPreset();
                  }}
                  placeholder="可选：补充结构要求，例如「包含镜头景别、运镜、转场和配乐拆解」..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 outline-none"
                />
              </div>
            )}
          </div>

          {/* Prompt Editor */}
          <textarea
            rows={isMobile ? 4 : 5}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                void handleGenerate();
              }
            }}
            placeholder={
              isTemplateMode
                ? `描述你想定制的可复用模板，例如：「一套用于每期教程的脚本与检查清单」…${isTouch ? '' : ' (Ctrl+Enter 生成)'}`
                : `输入你的主题、选题或零散想法，不选上方风格也可自由发挥…${isTouch ? '' : ' (Ctrl+Enter 生成)'}`
            }
            className={`w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 ${
              isMobile ? 'p-3.5 text-[13.5px]' : 'p-4 text-sm'
            } leading-relaxed text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)] focus:bg-white dark:focus:bg-slate-800 transition-colors`}
          />

          {/* Quick Inspiration Pills */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-slate-400">灵感示例（点击一键填入）</div>
            <div className={isTouch ? 'grid grid-cols-1 sm:grid-cols-2 gap-1.5' : 'flex flex-wrap items-center gap-1.5'}>
              {QUICK_INSPIRATIONS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setPrompt(sample)}
                  className={`rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-3 py-1.5 text-[11.5px] text-slate-600 dark:text-slate-300 text-left leading-snug active:scale-[0.99] transition`}
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          <div
            className={`flex items-center ${
              isTouch ? 'justify-end' : 'justify-between'
            } pt-2.5 border-t border-slate-100 dark:border-slate-800 gap-3`}
          >
            {!isTouch && (
              <span className="text-[11px] text-slate-400">
                按 Ctrl + Enter 快速开始生成
              </span>
            )}
            <button
              type="button"
              disabled={loading || !prompt.trim()}
              onClick={handleGenerate}
              className={`${
                isMobile ? 'w-full h-11 justify-center text-[13px]' : 'px-5 py-2 text-xs'
              } shrink-0 whitespace-nowrap inline-flex items-center gap-2 rounded-xl bg-[var(--ui-accent)] text-white font-semibold shadow-sm hover:brightness-95 active:scale-[0.98] disabled:opacity-45 transition`}
            >
              {loading ? <Loader2 className="size-3.5 animate-spin shrink-0" /> : <CloverAIIcon className="size-3.5 shrink-0" />}
              <span>
                {loading
                  ? isTemplateMode
                    ? '正在生成模板...'
                    : '正在生成大纲...'
                  : isTemplateMode
                  ? '创建模板'
                  : hasApiKey
                  ? '生成大纲'
                  : '生成结构大纲'}
              </span>
            </button>
          </div>
            </>
          )}
        </div>

        {/* Recent AI Creations & Custom Templates */}
        {(recentAiDocs.length > 0 || customTemplates.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentAiDocs.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  最近创建的大纲
                </div>
                <div className="space-y-1">
                  {recentAiDocs.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => selectDocument(d.id)}
                      className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <FileText className="size-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{d.title}</span>
                      </span>
                      <ArrowRight className="size-3 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {customTemplates.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                    已创建的模板 ({customTemplates.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setMainView('templates')}
                    className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:underline"
                  >
                    前往模板中心
                  </button>
                </div>
                <div className="space-y-1">
                  {customTemplates.slice(0, 6).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setMainView('templates')}
                      className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <LayoutTemplate className="size-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{tpl.title}</span>
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">{tpl.category}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
