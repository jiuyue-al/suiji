import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  RefreshCw,
  Check,
  ChevronDown,
  Loader2,
  KeyRound,
  Cpu,
  X,
} from 'lucide-react';
import { AIProviderProfile } from '../types';
import { DEFAULT_AI_PROVIDERS, useWorkspaceStore } from '../store/useWorkspaceStore';
import {
  fetchProviderModels,
  normalizeBaseUrl,
  PROVIDER_TEMPLATES,
  resolveSpeechCapability,
} from '../utils/aiClient';

export const ModelQuickSwitcher: React.FC<{
  onOpenManage?: () => void;
  compact?: boolean;
}> = ({ onOpenManage, compact = false }) => {
  const { settings, setActiveAIProvider } = useWorkspaceStore();
  const [open, setOpen] = useState(false);

  const providers = settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
  const activeProvider =
    providers.find((p) => p.id === settings.activeProviderId) ?? providers[0];
  const activeModel = activeProvider?.activeModel || settings.aiConfig.model || '未选择模型';

  return (
    <div className="relative max-w-full">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex max-w-full items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        } font-medium text-slate-700 dark:text-slate-200`}
      >
        <Cpu className="w-3.5 h-3.5 text-[var(--ui-accent)] shrink-0" />
        <span className="max-w-[150px] truncate">
          {activeProvider?.name ? `${activeProvider.name} · ` : ''}
          {activeModel}
        </span>
        <ChevronDown className="w-3 h-3 opacity-60 shrink-0" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-[990]" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-9 z-[999] w-68 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-2xl text-xs animate-pop">
            {providers.map((prov) => (
              <div key={prov.id} className="mb-1.5 last:mb-0">
                <div className="px-2 py-1 flex items-center justify-between text-[10px] font-semibold text-slate-400">
                  <span className="truncate">{prov.name}</span>
                  <span
                    className={
                      prov.apiKey
                        ? 'px-1.5 py-0.5 rounded bg-[#edf3ef] dark:bg-emerald-950/40 text-[#4c735c] dark:text-[#98bca6]'
                        : 'px-1.5 py-0.5 rounded bg-[#f6f1e6] dark:bg-amber-950/40 text-[#8a6e3e] dark:text-[#d4bc8c]'
                    }
                  >
                    {prov.apiKey ? '已配置 Key' : '未填 Key'}
                  </span>
                </div>
                <div className="space-y-0.5">
                  {(prov.models.length > 0 ? prov.models : [prov.activeModel].filter(Boolean)).map((m) => {
                    const selected =
                      prov.id === activeProvider?.id && m === activeModel;
                    return (
                      <button
                        key={`${prov.id}-${m}`}
                        type="button"
                        onClick={() => {
                          setActiveAIProvider(prov.id, m);
                          setOpen(false);
                        }}
                        className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition ${
                          selected
                            ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 font-medium'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <span className="truncate">{m}</span>
                        {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {onOpenManage && (
              <div className="mt-1 pt-1 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenManage();
                  }}
                  className="w-full rounded-lg px-2.5 py-1.5 text-left text-[var(--ui-accent-text)] font-medium hover:bg-[var(--ui-accent-soft)] transition"
                >
                  + 管理多渠道 API 与模型列表...
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export const AIProviderManager: React.FC = () => {
  const {
    settings,
    addAIProvider,
    updateAIProvider,
    deleteAIProvider,
    setActiveAIProvider,
  } = useWorkspaceStore();

  const providers = settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
  const [selectedId, setSelectedId] = useState<string>(
    settings.activeProviderId ?? providers[0]?.id ?? ''
  );
  const [fetching, setFetching] = useState(false);
  const [fetchMsg, setFetchMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [fetchedCandidates, setFetchedCandidates] = useState<string[]>([]);
  const [manualModel, setManualModel] = useState('');
  const [addingPreset, setAddingPreset] = useState(false);

  const selected: AIProviderProfile | undefined =
    providers.find((p) => p.id === selectedId) ?? providers[0];

  const handleFetchModels = async () => {
    if (!selected) return;
    setFetching(true);
    setFetchMsg(null);
    const res = await fetchProviderModels({ baseUrl: selected.baseUrl, apiKey: selected.apiKey });
    setFetching(false);
    if (res.ok && res.models.length > 0) {
      // Auto-update normalized URL if user entered e.g. platform.deepseek.com
      const patch: Partial<AIProviderProfile> = {};
      if (res.normalizedUrl !== selected.baseUrl) {
        patch.baseUrl = res.normalizedUrl;
      }
      // Automatically merge top models if provider list is small or replace candidates for picking
      const merged = Array.from(new Set([...selected.models, ...res.models.slice(0, 12)]));
      patch.models = merged;
      if (!selected.activeModel || !merged.includes(selected.activeModel)) {
        patch.activeModel = res.models[0];
      }
      updateAIProvider(selected.id, patch);
      setFetchedCandidates(res.models);
      setFetchMsg({ ok: true, text: `已自动获取到 ${res.models.length} 个模型，点击下方即可勾选添加或切换！` });
    } else {
      setFetchMsg({ ok: false, text: res.error || '未能获取到模型列表，请检查 Base URL 和 API Key' });
    }
  };

  const handleAddManualModel = () => {
    if (!selected || !manualModel.trim()) return;
    const m = manualModel.trim();
    const models = selected.models.includes(m) ? selected.models : [...selected.models, m];
    updateAIProvider(selected.id, { models, activeModel: m });
    setActiveAIProvider(selected.id, m);
    setManualModel('');
  };

  const toggleModelInProvider = (modelName: string) => {
    if (!selected) return;
    const exists = selected.models.includes(modelName);
    if (exists && selected.models.length <= 1) return;
    const nextModels = exists
      ? selected.models.filter((m) => m !== modelName)
      : [...selected.models, modelName];
    updateAIProvider(selected.id, {
      models: nextModels,
      activeModel: exists && selected.activeModel === modelName ? nextModels[0] : selected.activeModel,
    });
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/50 p-3.5 space-y-3 text-xs">
      {/* Provider Tabs Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        {providers.map((p) => {
          const isEditing = p.id === selected?.id;
          const isActiveGlobal = p.id === settings.activeProviderId;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setSelectedId(p.id);
                setFetchedCandidates([]);
                setFetchMsg(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-medium transition border ${
                isEditing
                  ? 'bg-[var(--ui-accent)] text-white border-transparent shadow-xs'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isActiveGlobal ? 'bg-emerald-400' : p.apiKey ? 'bg-slate-400' : 'bg-slate-300'
                }`}
              />
              {p.name}
            </button>
          );
        })}

        <div className="relative">
          <button
            type="button"
            onClick={() => setAddingPreset((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 px-2.5 py-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            <Plus className="w-3.5 h-3.5" /> 添加渠道
          </button>

          {addingPreset && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setAddingPreset(false)} />
              <div className="absolute left-0 top-9 z-40 w-52 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 shadow-xl animate-pop">
                {PROVIDER_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.name}
                    type="button"
                    onClick={() => {
                      const id = addAIProvider({
                        name: tpl.name,
                        baseUrl: tpl.baseUrl,
                        apiKey: '',
                        models: [...tpl.defaultModels],
                        activeModel: tpl.defaultModels[0],
                        supportsSpeechToText: tpl.supportsSpeechToText,
                        speechModel: tpl.speechModel,
                      });
                      setSelectedId(id);
                      setAddingPreset(false);
                    }}
                    className="w-full text-left rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span>{tpl.name}</span>
                      <span
                        className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-medium ${
                          tpl.supportsSpeechToText
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        }`}
                      >
                        {tpl.supportsSpeechToText ? '可转写' : '仅对话'}
                      </span>
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const id = addAIProvider({
                      name: '自定义中转站',
                      baseUrl: 'https://api.openai.com/v1',
                      apiKey: '',
                      models: ['gpt-4o-mini'],
                      activeModel: 'gpt-4o-mini',
                    });
                    setSelectedId(id);
                    setAddingPreset(false);
                  }}
                  className="w-full text-left rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-[var(--ui-accent-text)] font-medium"
                >
                  + 空白自定义 OpenAI 兼容 API
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Selected Provider Editor */}
      {selected && (
        <div className="space-y-2.5 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">渠道名称</label>
              <input
                value={selected.name}
                onChange={(e) => updateAIProvider(selected.id, { name: e.target.value })}
                placeholder="例如：DeepSeek / 我的中转站"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">
                API Base URL（自动规范 /v1）
              </label>
              <input
                value={selected.baseUrl}
                onChange={(e) => updateAIProvider(selected.id, { baseUrl: e.target.value })}
                onBlur={() => {
                  const norm = normalizeBaseUrl(selected.baseUrl);
                  if (norm !== selected.baseUrl) updateAIProvider(selected.id, { baseUrl: norm });
                }}
                placeholder="https://api.deepseek.com/v1"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 outline-none font-mono text-[11px]"
              />
            </div>
          </div>

          <div>
            <label className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
              <span className="flex items-center gap-1">
                <KeyRound className="w-3 h-3" /> API Key（仅安全存储在您本机）
              </span>
              {providers.length > 1 && (
                <button
                  type="button"
                  onClick={() => deleteAIProvider(selected.id)}
                  className="text-red-500 hover:underline inline-flex items-center gap-0.5"
                >
                  <Trash2 className="w-3 h-3" /> 删除此渠道
                </button>
              )}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="password"
                value={selected.apiKey}
                onChange={(e) => updateAIProvider(selected.id, { apiKey: e.target.value })}
                placeholder="sk-..."
                className="flex-1 min-w-[140px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 outline-none"
              />
              <button
                type="button"
                disabled={fetching}
                onClick={handleFetchModels}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ui-accent)] text-white px-3 py-1.5 font-medium hover:opacity-90 disabled:opacity-50 shrink-0 transition"
              >
                {fetching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                自动获取模型
              </button>
            </div>
          </div>

          {/* 能力标注：语音转写（决定「转文字」是否能把音频交给这个渠道） */}
          {(() => {
            const cap = resolveSpeechCapability(selected);
            return (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-400">语音转写能力</span>
                  <label className="inline-flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cap.supported}
                      onChange={(e) =>
                        updateAIProvider(selected.id, {
                          supportsSpeechToText: e.target.checked,
                          speechModel: selected.speechModel || cap.model || '',
                        })
                      }
                    />
                    支持 /audio/transcriptions
                  </label>
                </div>
                {cap.supported ? (
                  <div className="flex items-center gap-1.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                    可用 · 转写模型
                    <input
                      value={selected.speechModel ?? cap.model ?? ''}
                      onChange={(e) => updateAIProvider(selected.id, { speechModel: e.target.value })}
                      placeholder="whisper-1 / glm-asr-2512 / mimo-v2.5-asr"
                      className="flex-1 min-w-0 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] outline-none"
                    />
                  </div>
                ) : (
                  <div className="text-[10px] leading-relaxed text-amber-700 dark:text-amber-300">
                    {cap.reason}
                  </div>
                )}
              </div>
            );
          })()}

          {fetchMsg && (
            <div
              className={`rounded-lg px-2.5 py-1.5 text-[11px] break-all ${
                fetchMsg.ok
                  ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent-border)]'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800'
              }`}
            >
              {fetchMsg.text}
            </div>
          )}

          {/* Configured Models (Click to activate!) */}
          <div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1.5">
              <span>已添加的模型（点击设为当前使用模型）</span>
              {settings.activeProviderId !== selected.id && (
                <button
                  type="button"
                  onClick={() => setActiveAIProvider(selected.id, selected.activeModel)}
                  className="text-[var(--ui-accent-text)] font-medium hover:underline"
                >
                  设为当前渠道
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selected.models.map((m) => {
                const isActive =
                  settings.activeProviderId === selected.id && selected.activeModel === m;
                return (
                  <div
                    key={m}
                    onClick={() => setActiveAIProvider(selected.id, m)}
                    className={`group inline-flex items-center gap-1 rounded-lg px-2 py-1 cursor-pointer border transition ${
                      isActive
                        ? 'bg-[var(--ui-accent)] text-white border-transparent font-medium shadow-xs'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                    }`}
                  >
                    {isActive && <Check className="w-3 h-3" />}
                    <span>{m}</span>
                    {selected.models.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleModelInProvider(m);
                        }}
                        className="opacity-50 hover:opacity-100 ml-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Manual add model input */}
            <div className="mt-2 flex items-center gap-1.5">
              <input
                value={manualModel}
                onChange={(e) => setManualModel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddManualModel();
                  }
                }}
                placeholder="手动输入模型 ID 添加（如 deepseek-chat / gemini-2.5-pro）..."
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] outline-none"
              />
              <button
                type="button"
                onClick={handleAddManualModel}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-2.5 py-1 text-[11px] font-medium"
              >
                + 添加模型
              </button>
            </div>
          </div>

          {/* All Fetched Remote Models Picker (if fetched more than initial subset) */}
          {fetchedCandidates.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 max-h-32 overflow-y-auto">
              <div className="text-[10px] text-slate-400 mb-1">
                接口返回的全部可用模型（点击加入/移除）：
              </div>
              <div className="flex flex-wrap gap-1">
                {fetchedCandidates.slice(0, 60).map((m) => {
                  const added = selected.models.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => toggleModelInProvider(m)}
                      className={`rounded-md px-2 py-0.5 text-[10px] transition ${
                        added
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-medium'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      {added ? '✓ ' : '+ '}
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
