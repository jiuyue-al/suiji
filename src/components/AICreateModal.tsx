import React, { useState } from 'react';
import { Sparkles, X, Settings2, Loader2, Plus, LayoutTemplate, Check } from 'lucide-react';
import { DEFAULT_AI_OUTLINE_PRESETS, DEFAULT_AI_PROVIDERS, useWorkspaceStore } from '../store/useWorkspaceStore';
import { parseMarkdown } from '../utils/importExport';
import { createNode } from '../utils/tree';
import { callAIChat } from '../utils/aiClient';
import { AIProviderManager, ModelQuickSwitcher } from './AIProviderManager';

const TEMPLATE_ACCENTS = [
  { id: 'slate', label: '极简岩灰', cls: 'from-slate-600 to-slate-800', tag: 'gray' as const },
  { id: 'blue', label: '雾霾浅蓝', cls: 'from-[#6b8aa8] to-[#4a6785]', tag: 'blue' as const },
  { id: 'green', label: '鼠尾草绿', cls: 'from-[#6f9982] to-[#4b735d]', tag: 'green' as const },
  { id: 'amber', label: '暖杏流金', cls: 'from-[#c8a26b] to-[#a87c49]', tag: 'orange' as const },
  { id: 'rose', label: '陶土玫瑰', cls: 'from-[#bc7e82] to-[#915a5f]', tag: 'red' as const },
  { id: 'purple', label: '烟熏香芋', cls: 'from-[#8f7fa9] to-[#685a82]', tag: 'purple' as const },
];

export const AICreateModal: React.FC = () => {
  const {
    aiModalOpen,
    aiModalMode,
    setAiModalOpen,
    settings,
    categories,
    createDocument,
    addAIOutlinePreset,
    deleteAIOutlinePreset,
    addCustomTemplate,
    setMainView,
  } = useWorkspaceStore();

  const [prompt, setPrompt] = useState('');
  // Optional style selection: string | null (clicking active style deselects it!)
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [addingPreset, setAddingPreset] = useState(false);
  const [newPresetLabel, setNewPresetLabel] = useState('');
  const [newPresetInst, setNewPresetInst] = useState('');

  // Template mode fields
  const [tplCategory, setTplCategory] = useState(categories[0] || 'AI 创作');
  const [tplAccentIdx, setTplAccentIdx] = useState(1);

  const [showApiConfig, setShowApiConfig] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!aiModalOpen) return null;

  const isTemplateMode = aiModalMode === 'template';
  const presets = settings.aiOutlinePresets ?? DEFAULT_AI_OUTLINE_PRESETS;
  const providers = settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
  const activeProvider =
    providers.find((p) => p.id === settings.activeProviderId) ?? providers[0];
  const hasApiKey = Boolean(activeProvider?.apiKey?.trim());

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
        createNode('核心受众与价值主张：'),
      ],
    }),
    createNode(isTpl ? '核心结构模块（可自由增删）' : '主体内容拆解', {
      heading: 2,
      blockBg: 'yellow',
      embedMindMap: true,
      children: [
        createNode('第一部分：引入与问题定义'),
        createNode('第二部分：核心展开与关键细节'),
        createNode('第三部分：高潮结论与行动建议'),
      ],
    }),
    createNode('检查清单与后续行动', {
      heading: 2,
      blockBg: 'green',
      children: [
        createNode('收集关键参考资料与视觉素材'),
        createNode('排期至内容项目看板跟踪进度'),
      ],
    }),
  ];

  const handleGenerate = async () => {
    const topic = prompt.trim();
    if (!topic) return;
    setError(null);

    const chosenPreset = presets.find((p) => p.id === selectedPresetId);
    const chosenAccent = TEMPLATE_ACCENTS[tplAccentIdx] ?? TEMPLATE_ACCENTS[0];

    if (!hasApiKey || !activeProvider) {
      const nodes = buildOfflineNodes(topic, isTemplateMode);
      if (isTemplateMode) {
        addCustomTemplate({
          title: topic.slice(0, 26),
          subtitle: chosenPreset ? `${chosenPreset.label} · 自定义可复用模板` : 'AI 智能定制可复用结构模板',
          category: tplCategory,
          accent: chosenAccent.cls,
          colorTag: chosenAccent.tag,
          nodes,
        });
        setMainView('templates');
      } else {
        createDocument(topic.slice(0, 28), null, { nodes, category: 'AI 创作' });
      }
      setAiModalOpen(false);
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

      // Extract optional subtitle quote line in template mode
      const quoteLine = md.match(/^>\s*(.+)$/m)?.[1]?.trim();
      const cleanedMd = md.replace(/^>\s*.+$/m, '');
      const parsed = parseMarkdown(cleanedMd, topic.slice(0, 26));

      if (isTemplateMode) {
        addCustomTemplate({
          title: parsed.title,
          subtitle: quoteLine || (chosenPreset ? `${chosenPreset.label} · AI 定制模板` : 'AI 定制可复用模板'),
          category: tplCategory,
          accent: chosenAccent.cls,
          colorTag: chosenAccent.tag,
          nodes: parsed.nodes,
        });
        setMainView('templates');
      } else {
        createDocument(parsed.title, null, { nodes: parsed.nodes, category: 'AI 创作' });
      }

      setAiModalOpen(false);
      setPrompt('');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
      onClick={() => setAiModalOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-pop"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
              {isTemplateMode ? <LayoutTemplate className="size-4" /> : <Sparkles className="size-4" />}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 text-balance">
                {isTemplateMode ? 'AI 智能创建模板' : 'AI 智能创建大纲'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {isTemplateMode
                  ? '生成后将保存到模板中心，随时可一键复用'
                  : hasApiKey
                  ? `已连接 ${activeProvider?.name} (${activeProvider?.activeModel})`
                  : '未配置 API Key 时将使用内置结构引擎'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <ModelQuickSwitcher compact onOpenManage={() => setShowApiConfig(true)} />
            <button
              type="button"
              onClick={() => setShowApiConfig((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs transition ${
                showApiConfig
                  ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 font-medium'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Settings2 className="size-3.5" /> 多 API 管理
            </button>
            <button
              type="button"
              aria-label="关闭弹窗"
              onClick={() => setAiModalOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {showApiConfig && <AIProviderManager />}

          {/* Template category & cover theme selector (only in template mode) */}
          {isTemplateMode && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-slate-400 text-[11px]">模板分类</span>
                <select
                  value={tplCategory}
                  onChange={(e) => setTplCategory(e.target.value)}
                  className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs outline-none"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 text-[11px]">封面色调</span>
                {TEMPLATE_ACCENTS.map((a, i) => (
                  <button
                    key={a.id}
                    type="button"
                    title={a.label}
                    onClick={() => setTplAccentIdx(i)}
                    className={`w-5 h-5 rounded-full bg-gradient-to-br ${a.cls} transition ${
                      tplAccentIdx === i ? 'ring-2 ring-neutral-800 dark:ring-white scale-110' : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Optional & Customizable Outline Style Chips */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] text-slate-400">
                风格参考（可选，再次点击取消选中；可自由新增自定义风格）
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {presets.map((s) => {
                const isSelected = selectedPresetId === s.id;
                return (
                  <div
                    key={s.id}
                    onClick={() => setSelectedPresetId(isSelected ? null : s.id)}
                    title={s.instruction}
                    className={`group inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium border cursor-pointer transition ${
                      isSelected
                        ? 'border-transparent bg-neutral-800 dark:bg-neutral-200 text-white dark:text-neutral-900 shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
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
              <div className="mt-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-2.5 flex flex-col gap-2 text-xs animate-pop">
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
                    className="rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 px-3 py-1.5 font-semibold"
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

          <textarea
            rows={4}
            autoFocus
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              isTemplateMode
                ? '描述你想定制的可复用模板，例如：「一套用于每期 B 站影视特效教程的脚本与工程检查模板」...'
                : '输入你想创作的主题、视频选题或零散想法，不选上方风格也可完全自由发挥...'
            }
            className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-3 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-neutral-500"
          />

          {error && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3 py-2 text-xs text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setAiModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              取消
            </button>
            <button
              type="button"
              disabled={loading || !prompt.trim()}
              onClick={handleGenerate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 text-xs font-medium shadow-xs hover:bg-slate-700 dark:hover:bg-slate-200 disabled:opacity-40"
            >
              {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
              {loading
                ? isTemplateMode
                  ? '正在生成模板...'
                  : '正在生成大纲...'
                : isTemplateMode
                ? '创建模板'
                : hasApiKey
                ? '生成大纲'
                : '生成结构大纲'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
