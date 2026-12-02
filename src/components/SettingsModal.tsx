import React, { useEffect, useState } from 'react';
import { IMAGE_COMPRESS_PRESETS, type ImageCompressLevel } from '../utils/imageCompress';
import { confirmDialog } from './ConfirmDialog';
import {
  X,
  Palette,
  Type,
  Network,
  Database,
  RotateCcw,
  Download,
  MonitorDown,
  Sun,
  Moon,
  Sparkles,
  FolderOpen,
  FolderInput,
  Package,
  Upload,
  Compass,
  Keyboard,
  Info,
  Trophy,
  Disc3,
  KeyRound,
  Copy,
  Check,
  Smartphone,
  Github,
  ExternalLink,
  ShieldCheck,
  User,
  Tag,
  Trash2,
  Pencil,
  Plus,
  MessageSquareHeart,
  Bug,
  Lightbulb,
  HelpCircle,
  Send,
  ChevronRight,
} from 'lucide-react';
import { useDeviceMode } from '../utils/platform';
import { APP_LANGUAGE_OPTIONS, useI18n } from '../utils/i18n';
import { formatAssetSize } from '../utils/updater';
import {
  buildIssueMarkdown,
  buildIssueUrl,
  collectEnvInfo,
  submitFeedbackDirect,
  flushFeedbackQueue,
  getQueuedFeedbackCount,
  type FeedbackKind,
} from '../utils/feedback';
import { ACHIEVEMENTS, TOTAL_ACHIEVEMENTS } from '../data/achievements';
import { AchievementIcon } from './AchievementIcon';
import { resolveFontFamilyStack } from '../utils/fonts';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { AIProviderManager } from './AIProviderManager';
import { CloverAIIcon } from './CloverAIIcon';
import {
  EditorFontFamily,
  EditorWidthMode,
  TagColor,
  MindMapEdgeStyle,
  MindMapLayout,
  MindMapTheme,
} from '../types';
import { adjustColorSaturation, TAG_COLOR_SCHEMES, UI_SURFACE_THEMES, UI_THEME_PALETTES } from '../utils/colors';
import { DesignSpecCard } from './DesignSpecCard';
import { ImageLightbox } from './ImageLightbox';
import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_DEFINITIONS,
  ShortcutActionId,
  eventToShortcut,
  formatShortcutLabel,
  getEffectiveShortcut,
  toElectronAccelerator,
} from '../utils/shortcuts';

type TabKey = 'mobile' | 'appearance' | 'editor' | 'mindmap' | 'shortcuts' | 'ai' | 'achievements' | 'data' | 'feedback' | 'about';

export const SettingsModal: React.FC = () => {
  const {
    settingsOpen,
    setSettingsOpen,
    setAboutOpen,
    unlockedAchievements,
    secretCodeUnlocked,
    redeemSecretCode,
    openCdPlayer,
    settings,
    updateSettings,
    resetSettings,
    hydrate,
    theme,
    setTheme,
    mindMapLayout,
    setMindMapLayout,
    mindMapTheme,
    setMindMapTheme,
    dataFilePath,
    folders,
    documents,
    categories,
    addCategory,
    deleteCategory,
    renameCategory,
    viewMemory,
    updateViewMemory,
    availableUpdate,
    updateCheckPhase,
    updateCheckError,
    updateBadgeVisible,
    checkAppUpdate,
    dismissUpdateBadge,
  } = useWorkspaceStore();

  const deviceMode = useDeviceMode();
  const isMobile = deviceMode === 'mobile';
  const { lang, setLang, t } = useI18n();
  const [tab, setTab] = useState<TabKey>(() => (deviceMode === 'desktop' ? 'editor' : 'mobile'));

  useEffect(() => {
    if (deviceMode === 'desktop' && tab === 'mobile') {
      setTab('editor');
    } else if (isMobile && tab === 'achievements') {
      setTab('mobile');
    }
  }, [deviceMode, isMobile, tab]);
  const [notice, setNotice] = useState<string | null>(null);
  const [previewQrSrc, setPreviewQrSrc] = useState<string | null>(null);
  const [recordingId, setRecordingId] = useState<ShortcutActionId | null>(null);
  const [secretInput, setSecretInput] = useState('');
  const [achFilter, setAchFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [copiedAchId, setCopiedAchId] = useState<string | null>(null);
  const [feedbackKind, setFeedbackKind] = useState<FeedbackKind>('bug');
  const [feedbackModule, setFeedbackModule] = useState<string>('');
  const [feedbackTitle, setFeedbackTitle] = useState('');
  const [feedbackDetail, setFeedbackDetail] = useState('');
  const [feedbackSteps, setFeedbackSteps] = useState('');
  const [feedbackContact, setFeedbackContact] = useState('');
  const [feedbackSending, setFeedbackSending] = useState(false);
  const [feedbackQueued, setFeedbackQueued] = useState(0);

  // 打开「反馈与支持」页时：读取待发队列并在联网时自动补发
  useEffect(() => {
    if (tab !== 'feedback') return;
    setFeedbackQueued(getQueuedFeedbackCount());
    let cancelled = false;
    void (async () => {
      const sent = await flushFeedbackQueue();
      if (cancelled) return;
      setFeedbackQueued(getQueuedFeedbackCount());
      if (sent > 0) flash('已自动补发 ' + sent + ' 条之前未发出的反馈');
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);
  const [feedbackSentInfo, setFeedbackSentInfo] = useState<{ issueNumber?: number; issueUrl?: string } | null>(null);
  const [mobileNavMenuOpen, setMobileNavMenuOpen] = useState(false);
  const mobileNavRef = React.useRef<HTMLElement>(null);
  const [newTagText, setNewTagText] = useState('');
  const [editingTag, setEditingTag] = useState<{ orig: string; text: string } | null>(null);
  const longPressTimerRef = React.useRef<number | null>(null);

  useEffect(() => {
    const onOpenAch = () => {
      if (isMobile) return;
      setTab('achievements');
    };
    const onOpenData = () => setTab('data');
    const onOpenAbout = () => setTab('about');
    const onOpenTags = () => setTab('mobile');
    const onOpenFeedback = () => setTab('feedback');
    window.addEventListener('suiji:open-achievements-tab', onOpenAch);
    window.addEventListener('suiji:open-data-tab', onOpenData);
    window.addEventListener('suiji:open-about-tab', onOpenAbout);
    window.addEventListener('suiji:open-tags-settings', onOpenTags);
    window.addEventListener('suiji:open-feedback-tab', onOpenFeedback);
    return () => {
      window.removeEventListener('suiji:open-achievements-tab', onOpenAch);
      window.removeEventListener('suiji:open-data-tab', onOpenData);
      window.removeEventListener('suiji:open-about-tab', onOpenAbout);
      window.removeEventListener('suiji:open-tags-settings', onOpenTags);
      window.removeEventListener('suiji:open-feedback-tab', onOpenFeedback);
    };
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2400);
  };

  const applyShortcutChange = (id: ShortcutActionId, nextCombo: string) => {
    const nextMap = { ...(settings.shortcuts ?? {}), [id]: nextCombo };
    updateSettings({ shortcuts: nextMap });
    if (
      id === 'spotlight' ||
      id === 'screenshot' ||
      id === 'pinClipboard' ||
      id === 'quickNote' ||
      id === 'toggleMainWindow'
    ) {
      void window.electronAPI
        ?.syncGlobalShortcuts?.({
          spotlight: toElectronAccelerator(getEffectiveShortcut(nextMap, 'spotlight')),
          screenshot: toElectronAccelerator(getEffectiveShortcut(nextMap, 'screenshot')),
          pinClipboard: toElectronAccelerator(getEffectiveShortcut(nextMap, 'pinClipboard')),
          quickNote: toElectronAccelerator(getEffectiveShortcut(nextMap, 'quickNote')),
          toggleMainWindow: toElectronAccelerator(getEffectiveShortcut(nextMap, 'toggleMainWindow')),
        })
        .then((res) => {
          if (nextCombo && res?.registered && res.registered[id] === false) {
            flash(`${formatShortcutLabel(nextCombo)} 已被其他软件（如 Snipaste）占用，请换绑其他键`);
          }
        });
    }
    flash(nextCombo ? `已绑定快捷键：${formatShortcutLabel(nextCombo)}` : '已清除该快捷键');
  };

  useEffect(() => {
    if (!recordingId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setRecordingId(null);
        return;
      }
      if (e.key === 'Backspace' && !e.ctrlKey && !e.altKey && !e.shiftKey) {
        applyShortcutChange(recordingId, '');
        setRecordingId(null);
        return;
      }
      const combo = eventToShortcut(e);
      if (!combo) return;

      // Check for duplicate binding with another action
      const conflict = SHORTCUT_DEFINITIONS.find(
        (d) =>
          d.id !== recordingId &&
          getEffectiveShortcut(settings.shortcuts, d.id).toLowerCase() === combo.toLowerCase()
      );
      if (conflict) {
        flash(`快捷键 ${formatShortcutLabel(combo)} 已被「${conflict.label}」占用，请换一个组合键`);
        return;
      }
      applyShortcutChange(recordingId, combo);
      setRecordingId(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordingId, settings.shortcuts]);

  useEffect(() => {
    if (!isMobile || !settingsOpen) return;
    const activeBtn = mobileNavRef.current?.querySelector<HTMLElement>('[data-settings-tab-active="true"]');
    activeBtn?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [tab, isMobile, settingsOpen]);

  useEffect(() => {
    if (settingsOpen && tab === 'data' && updateBadgeVisible) {
      dismissUpdateBadge();
    }
  }, [settingsOpen, tab, updateBadgeVisible, dismissUpdateBadge]);

  if (!settingsOpen) return null;

  const handleBackupAll = async () => {
    const content = JSON.stringify({ folders, documents, settings, exportedAt: new Date().toISOString() }, null, 2);
    if (window.electronAPI) {
      const res = await window.electronAPI.exportFile({
        defaultName: `suiji-backup-${new Date().toISOString().slice(0, 10)}.json`,
        filters: [{ name: '全量工作区备份 JSON', extensions: ['json'] }],
        content,
      });
      if (res.ok) flash('工作区全量备份已导出');
    }
  };

  const handleShortcut = async () => {
    if (!window.electronAPI?.createDesktopShortcut) return;
    const res = await window.electronAPI.createDesktopShortcut();
    flash(res.ok ? '已更新桌面白色图标快捷方式' : '创建失败');
  };

  const navItems = (
    [
      ...(deviceMode !== 'desktop'
        ? [{ id: 'mobile', label: deviceMode === 'tablet' ? t('settings.tab.tablet') : t('settings.tab.mobile'), icon: Smartphone }]
        : []),
      { id: 'editor', label: t('settings.tab.editor'), icon: Type },
      { id: 'mindmap', label: t('settings.tab.mindmap'), icon: Network },
      { id: 'appearance', label: t('settings.tab.appearance'), icon: Palette },
      ...(!isMobile ? [{ id: 'shortcuts', label: t('settings.tab.shortcuts'), icon: Keyboard }] : []),
      { id: 'ai', label: t('settings.tab.ai'), icon: CloverAIIcon },
      ...(!isMobile ? [{ id: 'achievements', label: t('settings.tab.achievements'), icon: Trophy }] : []),
      { id: 'data', label: t('settings.tab.data'), icon: Database },
      { id: 'feedback', label: t('settings.tab.feedback'), icon: MessageSquareHeart },
      { id: 'about', label: t('settings.tab.about'), icon: Info },
    ] as const
  );

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-0 sm:p-4"
      onClick={() => setSettingsOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={
          isMobile
            ? {
                paddingTop: 'env(safe-area-inset-top, 0px)',
                paddingBottom: 'env(safe-area-inset-bottom, 0px)',
              }
            : undefined
        }
        className="w-full sm:max-w-3xl h-full sm:h-[580px] flex flex-col sm:flex-row rounded-none sm:rounded-2xl border-0 sm:border border-slate-200 dark:border-slate-700 bg-[var(--app-bg)] shadow-2xl overflow-hidden"
      >
        {/* Left Navigation */}
        <div
          className={`w-full ${
            lang === 'en' || lang === 'zh-EN' ? 'sm:w-52' : 'sm:w-44'
          } shrink-0 border-b sm:border-b-0 sm:border-r border-slate-200 dark:border-slate-800 bg-[var(--ui-sidebar-bg)] p-2 sm:p-3 flex flex-col`}
        >
          <div className="flex sm:block items-center justify-between px-2 py-1.5 sm:px-2.5 sm:py-2">
            <div className="flex items-center gap-2">
              <span className="text-base sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                偏好设置
              </span>
              <button
                type="button"
                onClick={() => setMobileNavMenuOpen((v) => !v)}
                className={`sm:hidden inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium border transition ${
                  mobileNavMenuOpen
                    ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                    : 'border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span>{mobileNavMenuOpen ? '收起目录' : '全部设置项'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="sm:hidden size-8 rounded-full bg-slate-200/70 dark:bg-slate-800 flex items-center justify-center text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mobile Expandable 2-Column All-Settings Grid (zero hunting / zero clipped tabs!) */}
          {isMobile && mobileNavMenuOpen ? (
            <div className="grid grid-cols-2 gap-1.5 pt-1.5 pb-1 px-1 animate-pop">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id as TabKey);
                      setMobileNavMenuOpen(false);
                    }}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium border transition ${
                      active
                        ? 'bg-white dark:bg-slate-800 text-[var(--ui-accent-text)] border-[var(--ui-accent)] shadow-xs'
                        : 'bg-white/60 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-slate-700/70'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                    {item.id === 'data' && updateBadgeVisible && (
                      <span className="ml-auto inline-flex items-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold leading-none text-white">
                        NEW
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="relative sm:flex-1 sm:flex sm:flex-col sm:min-h-0">
              <nav
                ref={mobileNavRef}
                onWheel={(e) => {
                  if (isMobile && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                    e.currentTarget.scrollLeft += e.deltaY;
                  }
                }}
                className="flex sm:flex-1 sm:flex-col gap-1 sm:gap-0 sm:space-y-1 text-xs mt-1 overflow-x-auto sm:overflow-y-auto no-scrollbar pb-0.5 sm:pb-2 pr-6 sm:pr-0 touch-pan-x"
              >
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-settings-tab-active={active ? 'true' : undefined}
                      onClick={() => setTab(item.id as TabKey)}
                      className={`shrink-0 whitespace-nowrap w-auto sm:w-full flex items-center gap-2 rounded-xl px-2.5 py-2 font-medium transition ${
                        active
                          ? 'bg-white dark:bg-slate-800 text-[var(--ui-accent-text)] border border-[var(--ui-accent-border)] shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/50 border border-transparent'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                      {item.id === 'data' && updateBadgeVisible && (
                        <span className="ml-auto inline-flex items-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold leading-none text-white">
                          NEW
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
              {/* Subtle right-edge fade hint on mobile indicating horizontal swipe */}
              <div className="sm:hidden pointer-events-none absolute top-0 right-0 bottom-0 w-7 bg-gradient-to-l from-[var(--ui-sidebar-bg)] to-transparent" />
            </div>
          )}

          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 hidden sm:block">
            <button
              type="button"
              onClick={async () => {
                const ok = await confirmDialog({
                  title: '恢复默认界面偏好',
                  message: '确定要恢复默认 UI 界面偏好设置吗？（不会删除笔记与 AI 密钥，且支持 Ctrl+Z 撤回）',
                  confirmText: '恢复默认',
                  tone: 'accent',
                });
                if (!ok) return;
                resetSettings();
                flash('已恢复默认 UI 偏好设置（按 Ctrl+Z 可撤回）');
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" /> 恢复默认
            </button>
          </div>
        </div>

        {/* Right Content */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <div className="hidden sm:flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              {tab === 'mobile' && '手机与平板触控适配'}
              {tab === 'editor' && '编辑器与排版'}
              {tab === 'mindmap' && '思维导图偏好'}
              {tab === 'appearance' && '外观与主题'}
              {tab === 'shortcuts' && '快捷键与自定义绑定'}
              {tab === 'ai' && '多渠道 AI 模型与 API 配置'}
              {tab === 'achievements' && '成就图鉴与神秘代码典藏馆'}
              {tab === 'data' && '数据存储与系统'}
              {tab === 'feedback' && '问题反馈与功能建议'}
              {tab === 'about' && '关于随记'}
            </h2>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-5 sm:space-y-6 text-xs">
            {tab === 'mobile' && (
              <>
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 text-slate-600 dark:text-slate-300 leading-relaxed">
                  针对手机与平板触控场景优化：支持底部悬浮 <span className="font-semibold text-[var(--ui-accent-text)]">+</span> 快速新建、触控列表操作、思维导图双指缩放与单指平移，以及安全区自适应。
                </div>

                <div>
                  <div className="font-semibold text-slate-700 dark:text-slate-200 mb-2">手机底部导航栏风格</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'floating', title: '悬浮胶囊（推荐）', desc: '居中悬浮圆角胶囊，视野更通透' },
                        { id: 'docked', title: '贴底通栏', desc: '固定底栏，含文档/看板/AI 快捷入口' },
                      ] as const
                    ).map((opt) => {
                      const active = (settings.mobileNavStyle ?? 'floating') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateSettings({ mobileNavStyle: opt.id })}
                          className={`text-left rounded-xl border p-3 transition ${
                            active
                              ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="font-semibold">{opt.title}</div>
                          <div className="text-[11px] opacity-75 mt-0.5">{opt.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="font-semibold text-slate-700 dark:text-slate-200 mb-2">点击底部「+」按钮行为</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'sheet', title: '弹出新建面板', desc: '选择大纲、导图、画板、文件夹或导入' },
                        { id: 'quick-doc', title: '直接新建大纲', desc: '一键写笔记（长按 + 仍可打开完整面板）' },
                      ] as const
                    ).map((opt) => {
                      const active = (settings.mobilePlusAction ?? 'sheet') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateSettings({ mobilePlusAction: opt.id })}
                          className={`text-left rounded-xl border p-3 transition ${
                            active
                              ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="font-semibold">{opt.title}</div>
                          <div className="text-[11px] opacity-75 mt-0.5">{opt.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="font-semibold text-slate-700 dark:text-slate-200 mb-2">手机默认视图</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'list', label: '列表' },
                          { id: 'grid', label: '双列网格' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateSettings({ mobileOverviewMode: opt.id })}
                          className={`py-2 rounded-xl border font-medium transition ${
                            (settings.mobileOverviewMode ?? 'list') === opt.id
                              ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="font-semibold text-slate-700 dark:text-slate-200 mb-2">列表行距密度</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'comfortable', label: '舒适' },
                          { id: 'compact', label: '紧凑' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateSettings({ mobileListDensity: opt.id })}
                          className={`py-2 rounded-xl border font-medium transition ${
                            (settings.mobileListDensity ?? 'comfortable') === opt.id
                              ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-3 cursor-pointer">
                  <div>
                    <div className="font-semibold text-slate-700 dark:text-slate-200">思维导图触控防误触锁定</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      开启后浏览导图仅平移缩放，不会误触弹出输入法
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.mobileMindMapLocked)}
                    onChange={(e) => updateSettings({ mobileMindMapLocked: e.target.checked })}
                    className="size-4 accent-[var(--ui-accent)] rounded"
                  />
                </label>

                {/* Category Tag Management inside Settings */}
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                      <Tag className="size-3.5 text-[var(--ui-accent)]" />
                      <span>分类标签管理</span>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings.mobileCategoriesCollapsed)}
                        onChange={(e) => updateSettings({ mobileCategoriesCollapsed: e.target.checked })}
                        className="size-3.5 accent-[var(--ui-accent)] rounded"
                      />
                      <span>折叠顶部分类栏</span>
                    </label>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newTagText}
                      onChange={(e) => setNewTagText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newTagText.trim()) {
                          addCategory(newTagText.trim());
                          setNewTagText('');
                          flash('已新增分类标签');
                        }
                      }}
                      placeholder="输入新分类标签名称..."
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
                    />
                    <button
                      type="button"
                      disabled={!newTagText.trim()}
                      onClick={() => {
                        if (!newTagText.trim()) return;
                        addCategory(newTagText.trim());
                        setNewTagText('');
                        flash('已新增分类标签');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-[var(--ui-accent)] text-white px-3 py-2 text-xs font-medium disabled:opacity-40 shrink-0"
                    >
                      <Plus className="size-3.5" /> 添加
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {categories.length === 0 ? (
                      <span className="text-[11px] text-slate-400">暂无分类标签，可在上方新建</span>
                    ) : (
                      categories.map((cat) => {
                        const isEd = editingTag?.orig === cat;
                        const cnt = documents.filter((d) => !d.deleted && d.category === cat).length;
                        if (isEd) {
                          return (
                            <div
                              key={cat}
                              className="inline-flex items-center gap-1 rounded-full border border-[var(--ui-accent)] bg-white dark:bg-slate-800 px-2 py-0.5"
                            >
                              <input
                                autoFocus
                                value={editingTag.text}
                                onChange={(e) => setEditingTag({ orig: cat, text: e.target.value })}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    const next = editingTag.text.trim();
                                    if (next && next !== cat) {
                                      renameCategory(cat, next);
                                      if (viewMemory.overviewCategory === cat) {
                                        updateViewMemory({ overviewCategory: next });
                                      }
                                      flash('已重命名分类标签');
                                    }
                                    setEditingTag(null);
                                  } else if (e.key === 'Escape') {
                                    setEditingTag(null);
                                  }
                                }}
                                className="w-20 bg-transparent text-xs outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const next = editingTag.text.trim();
                                  if (next && next !== cat) {
                                    renameCategory(cat, next);
                                    if (viewMemory.overviewCategory === cat) {
                                      updateViewMemory({ overviewCategory: next });
                                    }
                                    flash('已重命名分类标签');
                                  }
                                  setEditingTag(null);
                                }}
                                className="text-[var(--ui-accent)]"
                              >
                                <Check className="size-3" />
                              </button>
                            </div>
                          );
                        }
                        return (
                          <div
                            key={cat}
                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/80 pl-2.5 pr-1.5 py-1 text-[11px] text-slate-700 dark:text-slate-200"
                          >
                            <span>{cat}</span>
                            <span className="text-[10px] text-slate-400">({cnt})</span>
                            <button
                              type="button"
                              title="重命名"
                              onClick={() => setEditingTag({ orig: cat, text: cat })}
                              className="p-0.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400"
                            >
                              <Pencil className="size-2.5" />
                            </button>
                            <button
                              type="button"
                              title="删除标签"
                              onClick={() => {
                                if (viewMemory.overviewCategory === cat) {
                                  updateViewMemory({ overviewCategory: '全部' });
                                }
                                deleteCategory(cat);
                                flash(`已删除标签「${cat}」`);
                              }}
                              className="p-0.5 rounded-full hover:bg-rose-100 dark:hover:bg-rose-950/50 text-rose-500"
                            >
                              <Trash2 className="size-2.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Quick Theme Palette Picker inside Mobile Settings */}
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">整体主题配色</span>
                    <button
                      type="button"
                      onClick={() => setTab('appearance')}
                      className="text-[11px] font-medium text-[var(--ui-accent-text)] hover:underline"
                    >
                      自定义取色与纸张 →
                    </button>
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                    {UI_THEME_PALETTES.map((p) => {
                      const active = (settings.uiPalette || 'morandi-slate') === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => updateSettings({ uiPalette: p.id })}
                          title={p.label}
                          className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 border text-[11px] font-medium transition ${
                            active
                              ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span className="size-3 rounded-full shrink-0" style={{ backgroundColor: p.accent }} />
                          <span>{p.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Mobile quick footer actions (stays inside Settings!) */}
                <div className="sm:hidden pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTab('about')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] py-2.5 text-xs font-medium text-[var(--ui-accent-text)]"
                  >
                    <Info className="w-3.5 h-3.5" /> 关于随记
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmDialog({
                        title: '恢复默认界面偏好',
                        message: '确定要恢复默认 UI 界面偏好设置吗？（不会删除笔记与 AI 密钥，且支持 Ctrl+Z 撤回）',
                        confirmText: '恢复默认',
                        tone: 'accent',
                      });
                      if (!ok) return;
                      resetSettings();
                      flash('已恢复默认 UI 偏好设置（按 Ctrl+Z 可撤回）');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> 恢复默认
                  </button>
                </div>
              </>
            )}

            {tab === 'about' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-[var(--ui-sidebar-bg)] p-4 flex items-center gap-3.5">
                  <div className="size-12 shrink-0 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center shadow-xs overflow-hidden">
                    <img src="./icon.png" alt="随记 SuiJi" className="size-9 object-contain" draggable={false} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-slate-900 dark:text-slate-100">随记 (SuiJi)</span>
                      <span className="rounded-full border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ui-accent-text)]">
                        v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : ''}
                      </span>
                      {!isMobile && (
                        <button
                          type="button"
                          onClick={() => setTab('achievements')}
                          className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-0.5 text-[11px] text-slate-600 dark:text-slate-300"
                        >
                          <Trophy className="size-3 text-amber-500" />
                          成就 {Object.keys(unlockedAchievements).length}/{TOTAL_ACHIEVEMENTS}
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      大纲笔记 · 思维导图 · 知识图谱 · 美学手账画板
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)]/70 p-3 flex items-center gap-2.5">
                    <User className="size-4 text-[var(--ui-accent-text)] shrink-0" />
                    <div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">开发者</div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">九月</div>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 p-3 flex items-center gap-2.5">
                    <ShieldCheck className="size-4 text-[var(--ui-accent-text)] shrink-0" />
                    <div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">数据隐私</div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">纯本地优先存储</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 p-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="size-8 shrink-0 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200">
                      <Github className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">GitHub 仓库地址</div>
                      <a
                        href="https://github.com/jiuyue-al/suiji"
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium text-[var(--ui-accent-text)] hover:underline truncate block select-text"
                      >
                        https://github.com/jiuyue-al/suiji.git
                      </a>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText?.('https://github.com/jiuyue-al/suiji.git');
                        flash('已复制 GitHub 仓库地址');
                      }}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100"
                      title="复制链接"
                    >
                      <Copy className="size-3.5" />
                    </button>
                    <a
                      href="https://github.com/jiuyue-al/suiji"
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100"
                      title="在浏览器打开"
                    >
                      <ExternalLink className="size-3.5" />
                    </a>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-3.5 space-y-2 text-slate-600 dark:text-slate-300 leading-relaxed">
                  <div>· 多维知识空间：大纲笔记、双向思维导图、实时分屏、25 套美学手账自由画板、项目看板与农历日历、高帧率关系图谱。</div>
                  <div>· 全平台自适应：Windows / macOS 桌面端、平板端与手机 PWA / Capacitor 原生触控布局。</div>
                  <div>· 零云端绑定：所有笔记与图片保存在本机目录，支持一键换机迁移与多格式导出。</div>
                </div>
              </div>
            )}

            {tab === 'editor' && (
              <>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">正文字号</span>
                    <span className="tabular-nums font-semibold text-[var(--ui-accent-text)]">{settings.fontSize} px</span>
                  </div>
                  <input
                    type="range"
                    min={13}
                    max={22}
                    step={1}
                    value={settings.fontSize}
                    onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}
                    className="w-full accent-[var(--ui-accent)] cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                    <span>紧凑 (13px)</span>
                    <span>标准 (15px)</span>
                    <span>大号 (22px)</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">行间距</span>
                    <span className="tabular-nums font-semibold text-[var(--ui-accent-text)]">{settings.lineHeight.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={1.4}
                    max={2.0}
                    step={0.05}
                    value={settings.lineHeight}
                    onChange={(e) => updateSettings({ lineHeight: Number(e.target.value) })}
                    className="w-full accent-[var(--ui-accent)] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">字体风格</span>
                    <button
                      type="button"
                      onClick={async () => {
                        if (window.electronAPI?.pickFont) {
                          const res = await window.electronAPI.pickFont();
                          if (res.ok && res.name && res.dataUrl) {
                            const existing = settings.customFonts ?? [];
                            const next = [
                              ...existing.filter((f) => f.name !== res.name),
                              { name: res.name, dataUrl: res.dataUrl },
                            ];
                            updateSettings({ customFonts: next, fontFamily: res.name });
                            flash(`已导入并应用自定义字体：${res.name}`);
                          }
                        } else {
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = '.ttf,.otf,.woff,.woff2';
                          input.onchange = () => {
                            const file = input.files?.[0];
                            if (!file) return;
                            const name = file.name.replace(/\.[^.]+$/, '');
                            const r = new FileReader();
                            r.onload = () => {
                              const dataUrl = String(r.result || '');
                              const existing = settings.customFonts ?? [];
                              const next = [...existing.filter((f) => f.name !== name), { name, dataUrl }];
                              updateSettings({ customFonts: next, fontFamily: name });
                              flash(`已导入并应用自定义字体：${name}`);
                            };
                            r.readAsDataURL(file);
                          };
                          input.click();
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    >
                      <Upload className="size-3" /> 导入自定义字体 (.ttf/.otf/.woff2)
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        { id: 'sans', label: '系统默认' },
                        { id: 'modern-sans', label: '现代无衬线' },
                        { id: 'serif', label: '优雅衬线体' },
                        { id: 'mono', label: '等宽代码体' },
                      ] as { id: EditorFontFamily; label: string }[]
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => updateSettings({ fontFamily: f.id })}
                        className={`rounded-xl border py-2 px-2.5 font-medium transition ${
                          settings.fontFamily === f.id
                            ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  {(settings.customFonts?.length ?? 0) > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {settings.customFonts!.map((cf) => {
                        const active = settings.fontFamily === cf.name;
                        return (
                          <div
                            key={cf.name}
                            onClick={() => updateSettings({ fontFamily: cf.name })}
                            style={{ fontFamily: resolveFontFamilyStack(cf.name) }}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs cursor-pointer transition ${
                              active
                                ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="truncate max-w-[140px]">{cf.name}</span>
                            <button
                              type="button"
                              title="移除此自定义字体"
                              onClick={(e) => {
                                e.stopPropagation();
                                const rest = (settings.customFonts ?? []).filter((x) => x.name !== cf.name);
                                updateSettings({
                                  customFonts: rest,
                                  fontFamily: settings.fontFamily === cf.name ? 'sans' : settings.fontFamily,
                                });
                              }}
                              className="opacity-50 hover:opacity-100"
                            >
                              <X className="size-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Global Software UI Font Size & Zoom Controls */}
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                    <div>
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                        <span>整体软件界面字号</span>
                        <span className="tabular-nums text-[var(--ui-accent-text)]">{settings.uiFontSize ?? 16} px</span>
                      </div>
                      <input
                        type="range"
                        min={13}
                        max={20}
                        step={1}
                        value={settings.uiFontSize ?? 16}
                        onChange={(e) => updateSettings({ uiFontSize: Number(e.target.value) })}
                        className="w-full accent-[var(--ui-accent)]"
                      />
                      <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                        <span>紧凑 13px</span>
                        <span>标准 16px</span>
                        <span>舒适 20px</span>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                        <span>整体软件 UI 缩放</span>
                        <span className="tabular-nums text-[var(--ui-accent-text)]">
                          {Math.round((settings.uiScale ?? 1) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.85}
                        max={1.25}
                        step={0.05}
                        value={settings.uiScale ?? 1}
                        onChange={(e) => updateSettings({ uiScale: Number(e.target.value) })}
                        className="w-full accent-[var(--ui-accent)]"
                      />
                      <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                        <span>85%</span>
                        <span>100%</span>
                        <span>125%</span>
                      </div>
                    </div>
                  </div>

                  {/* Global Small / Caption Text Customizer */}
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                    <div>
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                        <span>全局小字字号</span>
                        <span className="tabular-nums text-[var(--ui-accent-text)]">
                          {settings.uiSmallTextSize ?? 12} px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={11}
                        max={15}
                        step={0.5}
                        value={settings.uiSmallTextSize ?? 12}
                        onChange={(e) => updateSettings({ uiSmallTextSize: Number(e.target.value) })}
                        className="w-full accent-[var(--ui-accent)]"
                      />
                      <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                        <span>精致 11px</span>
                        <span>默认 12px</span>
                        <span>清晰 15px</span>
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                        全局小字粗细
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'normal', label: '常规' },
                            { id: 'medium', label: '适中' },
                            { id: 'semibold', label: '加粗' },
                          ] as const
                        ).map((wt) => {
                          const active = (settings.uiSmallTextWeight ?? 'normal') === wt.id;
                          return (
                            <button
                              key={wt.id}
                              type="button"
                              onClick={() => updateSettings({ uiSmallTextWeight: wt.id })}
                              className={`rounded-lg border py-1.5 px-2 text-xs transition ${
                                wt.id === 'semibold'
                                  ? 'font-semibold'
                                  : wt.id === 'medium'
                                    ? 'font-medium'
                                    : 'font-normal'
                              } ${
                                active
                                  ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] shadow-2xs'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              {wt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Font Scope & Font Weight Controls */}
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                    <div>
                      <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        字体应用范围
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'document', label: '仅文档内容' },
                            { id: 'global', label: '全软件界面' },
                          ] as const
                        ).map((sc) => {
                          const active = (settings.fontScope ?? 'document') === sc.id;
                          return (
                            <button
                              key={sc.id}
                              type="button"
                              onClick={() => {
                                updateSettings({ fontScope: sc.id });
                                flash(sc.id === 'global' ? '字体已切换为全软件生效' : '字体已切换为仅文档内容生效');
                              }}
                              className={`rounded-lg border py-1.5 px-2 text-[11px] font-medium transition ${
                                active
                                  ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              {sc.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        字体粗细（字重）
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'normal', label: '普通' },
                            { id: 'medium', label: '适中' },
                            { id: 'bold', label: '加粗' },
                          ] as const
                        ).map((w) => {
                          const active = (settings.fontWeight ?? 'normal') === w.id;
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => updateSettings({ fontWeight: w.id })}
                              className={`rounded-lg border py-1.5 px-2 text-[11px] transition ${
                                w.id === 'bold' ? 'font-bold' : w.id === 'medium' ? 'font-medium' : 'font-normal'
                              } ${
                                active
                                  ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              {w.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[10.5px] text-slate-400">
                    提示：若导入的自定义字体缺少生僻字或符号，系统会自动使用默认中文字体补齐，不会出现乱码方框。
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">页面内容宽度</span>
                    <span className="text-[11px] font-mono text-[var(--ui-accent-text)]">
                      {settings.editorWidth === 'full'
                        ? '100% 全宽'
                        : `${
                            settings.editorMaxWidth ??
                            (settings.editorWidth === 'narrow'
                              ? 720
                              : settings.editorWidth === 'wide'
                              ? 1280
                              : 960)
                          } px`}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        { id: 'narrow', label: '专注窄版' },
                        { id: 'medium', label: '标准适中' },
                        { id: 'wide', label: '宽屏视野' },
                        { id: 'full', label: '全宽铺满' },
                      ] as { id: EditorWidthMode; label: string }[]
                    ).map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => updateSettings({ editorWidth: w.id, editorMaxWidth: undefined })}
                        className={`rounded-xl border py-2 px-2 font-medium transition ${
                          settings.editorWidth === w.id
                            ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                  {settings.editorWidth !== 'full' && (
                    <div className="mt-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3 py-2.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                        <span>自定义版心宽度（自由微调文档容器宽度）</span>
                        <span>640px ~ 1800px</span>
                      </div>
                      <input
                        type="range"
                        min={640}
                        max={1800}
                        step={20}
                        value={
                          settings.editorMaxWidth ??
                          (settings.editorWidth === 'narrow'
                            ? 720
                            : settings.editorWidth === 'wide'
                            ? 1280
                            : 960)
                        }
                        onChange={(e) => updateSettings({ editorMaxWidth: Number(e.target.value) })}
                        className="w-full accent-[var(--ui-accent)]"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-3 pt-1">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-medium text-slate-700 dark:text-slate-200">显示大纲层级引导竖线</span>
                    <input
                      type="checkbox"
                      checked={settings.showGuideLines}
                      onChange={(e) => updateSettings({ showGuideLines: e.target.checked })}
                      className="w-4 h-4 accent-[var(--ui-accent)]"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-medium text-slate-700 dark:text-slate-200">显示底部字数与节点统计</span>
                    <input
                      type="checkbox"
                      checked={settings.showBottomStats}
                      onChange={(e) => updateSettings({ showBottomStats: e.target.checked })}
                      className="w-4 h-4 accent-[var(--ui-accent)]"
                    />
                  </label>
                </div>
              </>
            )}

            {tab === 'mindmap' && (() => {
              const PREVIEW_PALETTES: Record<
                MindMapTheme,
                { label: string; bg: string; root: string; rootText: string; branches: string[]; nodeBg: string; nodeText: string; stroke: string }
              > = {
                ocean: { label: '清雅雾蓝', bg: '#f7f9fb', root: '#5a7896', rootText: '#ffffff', branches: ['#6d8eab', '#6c9992', '#828eb5'], nodeBg: '#ffffff', nodeText: '#262d36', stroke: '#d8e0e8' },
                emerald: { label: '松林青瓷', bg: '#f4f8f5', root: '#56806c', rootText: '#ffffff', branches: ['#68947e', '#6c9c92', '#829c74'], nodeBg: '#ffffff', nodeText: '#24382f', stroke: '#d1e1d7' },
                morandi: { label: '莫兰迪纸', bg: '#faf8f5', root: '#6e7c85', rootText: '#ffffff', branches: ['#8d99ae', '#b58891', '#759987'], nodeBg: '#ffffff', nodeText: '#2f323b', stroke: '#e0dcd4' },
                amber: { label: '暖杏手账', bg: '#fbf8f2', root: '#9c7356', rootText: '#ffffff', branches: ['#c28d6b', '#bda062', '#789485'], nodeBg: '#ffffff', nodeText: '#3d2f26', stroke: '#e8dfd0' },
                lavender: { label: '烟熏香芋', bg: '#f8f6fb', root: '#7c6e96', rootText: '#ffffff', branches: ['#9587ad', '#b58891', '#6d8eab'], nodeBg: '#ffffff', nodeText: '#2f2b38', stroke: '#e2dce8' },
                rose: { label: '干枯玫瑰', bg: '#fbf6f7', root: '#9e6b73', rootText: '#ffffff', branches: ['#b58891', '#c49b82', '#8d99ae'], nodeBg: '#ffffff', nodeText: '#3a292d', stroke: '#ebd8dc' },
                oat: { label: '燕麦拿铁', bg: '#f9f6f0', root: '#8c7a66', rootText: '#ffffff', branches: ['#a6927c', '#789485', '#b89a6a'], nodeBg: '#ffffff', nodeText: '#352e26', stroke: '#e5ddd0' },
                slate: { label: '深邃炭黑', bg: '#181c24', root: '#3b4a62', rootText: '#f8fafc', branches: ['#6d8eab', '#6c9992', '#9587ad'], nodeBg: '#232936', nodeText: '#e2e8f0', stroke: '#334155' },
              };
              const pal = PREVIEW_PALETTES[mindMapTheme] ?? PREVIEW_PALETTES.ocean;
              const edgeStyle = settings.mindMapEdgeStyle ?? 'curve';
              const rx = Math.min(13, Math.max(2, Math.round((settings.mindMapNodeRadius ?? 10) * 0.65)));

              const makeEdge = (x1: number, y1: number, x2: number, y2: number, vertical = false) => {
                if (edgeStyle === 'straight') return `M ${x1} ${y1} L ${x2} ${y2}`;
                if (edgeStyle === 'polyline') {
                  if (vertical) {
                    const my = (y1 + y2) / 2;
                    return `M ${x1} ${y1} L ${x1} ${my} L ${x2} ${my} L ${x2} ${y2}`;
                  }
                  const mx = (x1 + x2) / 2;
                  return `M ${x1} ${y1} L ${mx} ${y1} L ${mx} ${y2} L ${x2} ${y2}`;
                }
                if (vertical) {
                  const my = (y1 + y2) / 2;
                  return `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
                }
                const mx = (x1 + x2) / 2;
                return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
              };

              return (
              <>
                {/* Live Interactive MindMap Preview Card */}
                <div className="rounded-2xl border border-slate-200/85 dark:border-slate-700/80 overflow-hidden shadow-xs">
                  <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-200/70 dark:border-slate-800 bg-[var(--ui-sidebar-bg)] text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">实时样式预览</span>
                  </div>
                  <div style={{ backgroundColor: pal.bg }} className="w-full h-[156px] flex items-center justify-center transition-colors duration-300">
                    <svg viewBox="0 0 360 148" className="w-full h-full max-w-[380px]" fill="none">
                      {mindMapLayout === 'logic-right' && (
                        <>
                          {/* Edges */}
                          <path d={makeEdge(98, 74, 152, 34)} stroke={pal.branches[0]} strokeWidth="2" strokeLinecap="round" />
                          <path d={makeEdge(98, 74, 152, 74)} stroke={pal.branches[1]} strokeWidth="2" strokeLinecap="round" />
                          <path d={makeEdge(98, 74, 152, 114)} stroke={pal.branches[2]} strokeWidth="2" strokeLinecap="round" />
                          <path d={makeEdge(226, 34, 266, 22)} stroke={pal.branches[0]} strokeWidth="1.5" strokeLinecap="round" />
                          <path d={makeEdge(226, 34, 266, 46)} stroke={pal.branches[0]} strokeWidth="1.5" strokeLinecap="round" />
                          {/* Root */}
                          <rect x="22" y="58" width="76" height="32" rx={rx} fill={pal.root} />
                          <text x="60" y="78" textAnchor="middle" fill={pal.rootText} fontSize="11" fontWeight="600">核心主题</text>
                          {/* Level 1 */}
                          {[
                            { y: 21, label: '灵感收集', c: pal.branches[0] },
                            { y: 61, label: '结构拆解', c: pal.branches[1] },
                            { y: 101, label: '视觉呈现', c: pal.branches[2] },
                          ].map((n) => (
                            <g key={n.label}>
                              <rect x="152" y={n.y} width="74" height="26" rx={rx} fill={pal.nodeBg} stroke={n.c} strokeWidth="1.4" />
                              <text x="189" y={n.y + 17} textAnchor="middle" fill={pal.nodeText} fontSize="10">{n.label}</text>
                            </g>
                          ))}
                          {/* Level 2 */}
                          {[
                            { y: 12, label: '大纲笔记' },
                            { y: 36, label: '随手速记' },
                          ].map((n) => (
                            <g key={n.label}>
                              <rect x="266" y={n.y} width="66" height="20" rx={Math.max(2, rx - 2)} fill={pal.nodeBg} stroke={pal.stroke} strokeWidth="1.2" />
                              <text x="299" y={n.y + 13.5} textAnchor="middle" fill={pal.nodeText} fontSize="9">{n.label}</text>
                            </g>
                          ))}
                        </>
                      )}

                      {mindMapLayout === 'mindmap-both' && (
                        <>
                          {/* Left & Right Edges */}
                          <path d={makeEdge(142, 74, 96, 42)} stroke={pal.branches[0]} strokeWidth="2" strokeLinecap="round" />
                          <path d={makeEdge(142, 74, 96, 106)} stroke={pal.branches[2]} strokeWidth="2" strokeLinecap="round" />
                          <path d={makeEdge(218, 74, 264, 42)} stroke={pal.branches[1]} strokeWidth="2" strokeLinecap="round" />
                          <path d={makeEdge(218, 74, 264, 106)} stroke={pal.branches[0]} strokeWidth="2" strokeLinecap="round" />
                          {/* Center Root */}
                          <rect x="142" y="58" width="76" height="32" rx={rx} fill={pal.root} />
                          <text x="180" y="78" textAnchor="middle" fill={pal.rootText} fontSize="11" fontWeight="600">核心主题</text>
                          {/* Left Nodes */}
                          {[
                            { y: 29, label: '背景思考', c: pal.branches[0] },
                            { y: 93, label: '参考资料', c: pal.branches[2] },
                          ].map((n) => (
                            <g key={n.label}>
                              <rect x="24" y={n.y} width="72" height="26" rx={rx} fill={pal.nodeBg} stroke={n.c} strokeWidth="1.4" />
                              <text x="60" y={n.y + 17} textAnchor="middle" fill={pal.nodeText} fontSize="10">{n.label}</text>
                            </g>
                          ))}
                          {/* Right Nodes */}
                          {[
                            { y: 29, label: '核心方案', c: pal.branches[1] },
                            { y: 93, label: '落地排期', c: pal.branches[0] },
                          ].map((n) => (
                            <g key={n.label}>
                              <rect x="264" y={n.y} width="72" height="26" rx={rx} fill={pal.nodeBg} stroke={n.c} strokeWidth="1.4" />
                              <text x="300" y={n.y + 17} textAnchor="middle" fill={pal.nodeText} fontSize="10">{n.label}</text>
                            </g>
                          ))}
                        </>
                      )}

                      {mindMapLayout === 'org-down' && (
                        <>
                          {/* Top-down Edges */}
                          <path d={makeEdge(180, 48, 72, 92, true)} stroke={pal.branches[0]} strokeWidth="2" strokeLinecap="round" />
                          <path d={makeEdge(180, 48, 180, 92, true)} stroke={pal.branches[1]} strokeWidth="2" strokeLinecap="round" />
                          <path d={makeEdge(180, 48, 288, 92, true)} stroke={pal.branches[2]} strokeWidth="2" strokeLinecap="round" />
                          {/* Top Root */}
                          <rect x="136" y="16" width="88" height="32" rx={rx} fill={pal.root} />
                          <text x="180" y="36" textAnchor="middle" fill={pal.rootText} fontSize="11" fontWeight="600">项目总览</text>
                          {/* Bottom Row */}
                          {[
                            { x: 34, label: '策划阶段', c: pal.branches[0] },
                            { x: 142, label: '制作执行', c: pal.branches[1] },
                            { x: 250, label: '复盘发布', c: pal.branches[2] },
                          ].map((n) => (
                            <g key={n.label}>
                              <rect x={n.x} y="92" width="76" height="28" rx={rx} fill={pal.nodeBg} stroke={n.c} strokeWidth="1.4" />
                              <text x={n.x + 38} y="110" textAnchor="middle" fill={pal.nodeText} fontSize="10">{n.label}</text>
                            </g>
                          ))}
                        </>
                      )}

                      {mindMapLayout === 'logic-left' && (
                        <>
                          <path d={makeEdge(262, 74, 208, 34)} stroke={pal.branches[0]} strokeWidth="2" strokeLinecap="round" />
                          <path d={makeEdge(262, 74, 208, 74)} stroke={pal.branches[1]} strokeWidth="2" strokeLinecap="round" />
                          <path d={makeEdge(262, 74, 208, 114)} stroke={pal.branches[2]} strokeWidth="2" strokeLinecap="round" />
                          <rect x="262" y="58" width="76" height="32" rx={rx} fill={pal.root} />
                          <text x="300" y="78" textAnchor="middle" fill={pal.rootText} fontSize="11" fontWeight="600">核心主题</text>
                          {[
                            { y: 21, label: '问题定位', c: pal.branches[0] },
                            { y: 61, label: '关键依据', c: pal.branches[1] },
                            { y: 101, label: '行动清单', c: pal.branches[2] },
                          ].map((n) => (
                            <g key={n.label}>
                              <rect x="134" y={n.y} width="74" height="26" rx={rx} fill={pal.nodeBg} stroke={n.c} strokeWidth="1.4" />
                              <text x="171" y={n.y + 17} textAnchor="middle" fill={pal.nodeText} fontSize="10">{n.label}</text>
                            </g>
                          ))}
                        </>
                      )}

                      {mindMapLayout === 'org-up' && (
                        <>
                          <path d={makeEdge(180, 100, 72, 56, true)} stroke={pal.branches[0]} strokeWidth="2" strokeLinecap="round" />
                          <path d={makeEdge(180, 100, 180, 56, true)} stroke={pal.branches[1]} strokeWidth="2" strokeLinecap="round" />
                          <path d={makeEdge(180, 100, 288, 56, true)} stroke={pal.branches[2]} strokeWidth="2" strokeLinecap="round" />
                          <rect x="136" y="100" width="88" height="32" rx={rx} fill={pal.root} />
                          <text x="180" y="120" textAnchor="middle" fill={pal.rootText} fontSize="11" fontWeight="600">核心结论</text>
                          {[
                            { x: 34, label: '论据一', c: pal.branches[0] },
                            { x: 142, label: '论据二', c: pal.branches[1] },
                            { x: 250, label: '论据三', c: pal.branches[2] },
                          ].map((n) => (
                            <g key={n.label}>
                              <rect x={n.x} y="28" width="76" height="28" rx={rx} fill={pal.nodeBg} stroke={n.c} strokeWidth="1.4" />
                              <text x={n.x + 38} y="46" textAnchor="middle" fill={pal.nodeText} fontSize="10">{n.label}</text>
                            </g>
                          ))}
                        </>
                      )}

                      {mindMapLayout === 'fishbone' && (
                        <>
                          <line x1="98" y1="74" x2="328" y2="74" stroke={pal.root} strokeWidth="2.4" strokeLinecap="round" />
                          <path d="M 150 74 L 180 34" stroke={pal.branches[0]} strokeWidth="2" strokeLinecap="round" />
                          <path d="M 195 74 L 225 114" stroke={pal.branches[1]} strokeWidth="2" strokeLinecap="round" />
                          <path d="M 255 74 L 285 34" stroke={pal.branches[2]} strokeWidth="2" strokeLinecap="round" />
                          <rect x="20" y="58" width="78" height="32" rx={rx} fill={pal.root} />
                          <text x="59" y="78" textAnchor="middle" fill={pal.rootText} fontSize="11" fontWeight="600">核心议题</text>
                          <rect x="150" y="16" width="66" height="24" rx={rx} fill={pal.nodeBg} stroke={pal.branches[0]} strokeWidth="1.4" />
                          <text x="183" y="32" textAnchor="middle" fill={pal.nodeText} fontSize="9.5">人员因素</text>
                          <rect x="195" y="106" width="66" height="24" rx={rx} fill={pal.nodeBg} stroke={pal.branches[1]} strokeWidth="1.4" />
                          <text x="228" y="122" textAnchor="middle" fill={pal.nodeText} fontSize="9.5">流程环节</text>
                          <rect x="255" y="16" width="66" height="24" rx={rx} fill={pal.nodeBg} stroke={pal.branches[2]} strokeWidth="1.4" />
                          <text x="288" y="32" textAnchor="middle" fill={pal.nodeText} fontSize="9.5">工具方法</text>
                        </>
                      )}
                    </svg>
                  </div>
                </div>

                <div>
                  <div className="font-semibold text-slate-700 dark:text-slate-200 mb-2">默认导图结构</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'logic-right', label: '向右逻辑图' },
                        { id: 'logic-left', label: '向左逻辑图' },
                        { id: 'mindmap-both', label: '双向思维导图' },
                        { id: 'org-down', label: '向下组织图' },
                        { id: 'org-up', label: '向上树状图' },
                        { id: 'fishbone', label: '鱼骨因果图' },
                      ] as { id: MindMapLayout; label: string }[]
                    ).map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setMindMapLayout(l.id)}
                        className={`rounded-xl border py-2 px-2.5 font-medium transition ${
                          mindMapLayout === l.id
                            ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] shadow-xs'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="font-semibold text-slate-700 dark:text-slate-200 mb-2">连线样式</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'curve', label: '平滑贝塞尔曲线' },
                        { id: 'polyline', label: '直角折线' },
                        { id: 'straight', label: '极简直线' },
                      ] as { id: MindMapEdgeStyle; label: string }[]
                    ).map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => updateSettings({ mindMapEdgeStyle: e.id })}
                        className={`rounded-xl border py-2 px-2.5 font-medium transition ${
                          settings.mindMapEdgeStyle === e.id
                            ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] shadow-xs'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {e.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">节点边框圆角</span>
                    <span className="tabular-nums font-semibold text-[var(--ui-accent-text)]">{settings.mindMapNodeRadius} px</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={22}
                    step={1}
                    value={settings.mindMapNodeRadius}
                    onChange={(e) => updateSettings({ mindMapNodeRadius: Number(e.target.value) })}
                    className="w-full accent-[var(--ui-accent)] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="font-semibold text-slate-700 dark:text-slate-200 mb-2">默认配色方案</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(Object.keys(PREVIEW_PALETTES) as MindMapTheme[]).map((id) => {
                      const item = PREVIEW_PALETTES[id];
                      const active = mindMapTheme === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setMindMapTheme(id)}
                          className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 font-medium transition ${
                            active
                              ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] shadow-xs'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span
                            className="size-4 rounded-full shrink-0 border border-black/10"
                            style={{ backgroundColor: item.root }}
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
              );
            })()}

            {tab === 'appearance' && (
              <>
                {/* Interface Language Selector */}
                <div className="rounded-xl border border-slate-200/85 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/40 p-3.5 space-y-2.5">
                  <div className="flex flex-col gap-0.5">
                    <div className="font-semibold text-slate-800 dark:text-slate-100">{t('lang.title')}</div>
                    <span className="text-[11px] text-slate-400 leading-relaxed">{t('lang.desc')}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {APP_LANGUAGE_OPTIONS.map((opt) => {
                      const active = lang === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setLang(opt.id);
                            flash(`已切换界面语言：${opt.label}`);
                          }}
                          className={`rounded-xl border px-3 py-2 text-left transition min-w-0 ${
                            active
                              ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] shadow-2xs'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold whitespace-nowrap truncate">{opt.label}</span>
                            {active && <Check className="size-3.5 shrink-0" />}
                          </div>
                          <div className="text-[10px] opacity-70 mt-0.5 whitespace-nowrap truncate">{opt.sample}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="font-semibold text-slate-700 dark:text-slate-200 mb-2">界面明暗模式</div>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setTheme('light')}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 font-medium transition ${
                        theme === 'light'
                          ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Sun className="w-4 h-4" /> 极简浅色
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme('dark')}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 font-medium transition ${
                        theme === 'dark'
                          ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Moon className="w-4 h-4" /> 护眼深色
                    </button>
                  </div>
                </div>

                {/* Unified UI Theme Palette Swatches + Custom Color Card */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">整体 UI 美学配色方案</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {UI_THEME_PALETTES.map((p) => {
                      const active = (settings.uiPalette ?? 'morandi-slate') === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            updateSettings({
                              uiPalette: p.id,
                              ...(p.recommendedSurface ? { uiSurface: p.recommendedSurface } : {}),
                            });
                            flash(`已切换美学配色：${p.label}`);
                          }}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                            active
                              ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] shadow-xs'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-medium truncate">{p.label}</div>
                            <div className="text-[10px] opacity-70 truncate">{p.tag}</div>
                          </div>
                          <div className="flex items-center -space-x-1 shrink-0">
                            {p.swatches.map((hex, i) => (
                              <span
                                key={i}
                                className="w-3.5 h-3.5 rounded-full border border-white dark:border-slate-900 shadow-xs"
                                style={{ backgroundColor: adjustColorSaturation(hex, settings.uiSaturation ?? 100) }}
                              />
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Live Visual Design Spec Preview Card */}
                  <div className="mt-3">
                    <DesignSpecCard
                      paletteId={settings.uiPalette}
                      saturation={settings.uiSaturation ?? 100}
                      customPalette={settings.customUiPalette}
                    />
                  </div>

                  {/* Global UI & Tag Saturation Control */}
                  <div className="mt-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/75 dark:bg-slate-800/45 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">全局色彩饱和度</span>
                      <div className="flex items-center gap-2">
                        {(settings.uiSaturation ?? 100) !== 100 && (
                          <button
                            type="button"
                            onClick={() => updateSettings({ uiSaturation: 100 })}
                            className="text-[11px] text-slate-400 hover:text-[var(--ui-accent-text)] transition"
                          >
                            恢复 100%
                          </button>
                        )}
                        <span className="tabular-nums font-semibold text-[var(--ui-accent-text)]">
                          {settings.uiSaturation ?? 100}%
                        </span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={180}
                      step={5}
                      value={settings.uiSaturation ?? 100}
                      onChange={(e) => updateSettings({ uiSaturation: Number(e.target.value) })}
                      className="w-full accent-[var(--ui-accent)] cursor-pointer"
                    />
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { label: '柔和低饱和', value: 70 },
                        { label: '默认均衡', value: 100 },
                        { label: '清透鲜明', value: 135 },
                        { label: '高饱和活力', value: 170 },
                      ].map((preset) => {
                        const isSel = (settings.uiSaturation ?? 100) === preset.value;
                        return (
                          <button
                            key={preset.value}
                            type="button"
                            onClick={() => updateSettings({ uiSaturation: preset.value })}
                            className={`rounded-lg border py-1.5 px-1.5 text-[11px] font-medium transition ${
                              isSel
                                ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] shadow-2xs'
                                : 'border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Custom Palette Builder (always seeded from active palette so users can fine-tune any preset!) */}
                  {(() => {
                    const sat = settings.uiSaturation ?? 100;
                    const activePreset =
                      UI_THEME_PALETTES.find((x) => x.id === settings.uiPalette) ??
                      UI_THEME_PALETTES.find((x) => x.id === 'morandi-slate') ??
                      UI_THEME_PALETTES[0];
                    const activeSurf =
                      UI_SURFACE_THEMES.find((x) => x.id === settings.uiSurface) ?? UI_SURFACE_THEMES[0];
                    const isCustom = settings.uiPalette === 'custom';
                    const seedAccent =
                      isCustom && settings.customUiPalette?.accent
                        ? settings.customUiPalette.accent
                        : adjustColorSaturation(activePreset.accent, sat);
                    const seedSecondary =
                      isCustom && settings.customUiPalette?.secondary
                        ? settings.customUiPalette.secondary
                        : adjustColorSaturation(activePreset.secondary, sat);
                    const seedDanger =
                      isCustom && settings.customUiPalette?.danger
                        ? settings.customUiPalette.danger
                        : adjustColorSaturation(activePreset.danger, sat);
                    const presetSoftHex = activePreset.softLight.startsWith('#')
                      ? adjustColorSaturation(activePreset.softLight, sat)
                      : '#f3f3f4';
                    const seedSoftBg =
                      isCustom && settings.customUiPalette?.softBg
                        ? settings.customUiPalette.softBg
                        : presetSoftHex;
                    const seedSurfaceBg =
                      isCustom && settings.customUiPalette?.surfaceBg
                        ? settings.customUiPalette.surfaceBg
                        : settings.uiSurface === 'custom' && settings.customUiSurface?.appBg
                          ? settings.customUiSurface.appBg
                          : activeSurf.appBg;
                    const seedSidebarHighlight =
                      isCustom && settings.customUiPalette?.sidebarHighlight
                        ? settings.customUiPalette.sidebarHighlight
                        : seedAccent;
                    const baseSeed = {
                      accent: seedAccent,
                      secondary: seedSecondary,
                      danger: seedDanger,
                      softBg: seedSoftBg,
                      surfaceBg: seedSurfaceBg,
                      sidebarHighlight: seedSidebarHighlight,
                    };
                    return (
                  <div
                    className={`mt-2.5 rounded-xl border p-3 transition ${
                      isCustom
                        ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)]'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-slate-700 dark:text-slate-200">自定义配色规范</span>
                      <div className="flex flex-wrap items-center gap-3 text-[11px]">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
                          <span>主色</span>
                          <input
                            type="color"
                            value={seedAccent}
                            onChange={(e) =>
                              updateSettings({
                                uiPalette: 'custom',
                                customUiPalette: {
                                  ...baseSeed,
                                  accent: e.target.value,
                                },
                              })
                            }
                            className="w-6 h-5 rounded cursor-pointer border border-slate-300 dark:border-slate-600 bg-transparent"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
                          <span>次色</span>
                          <input
                            type="color"
                            value={seedSecondary}
                            onChange={(e) =>
                              updateSettings({
                                uiPalette: 'custom',
                                customUiPalette: {
                                  ...baseSeed,
                                  secondary: e.target.value,
                                },
                              })
                            }
                            className="w-6 h-5 rounded cursor-pointer border border-slate-300 dark:border-slate-600 bg-transparent"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
                          <span>警示色</span>
                          <input
                            type="color"
                            value={seedDanger}
                            onChange={(e) =>
                              updateSettings({
                                uiPalette: 'custom',
                                customUiPalette: {
                                  ...baseSeed,
                                  danger: e.target.value,
                                },
                              })
                            }
                            className="w-6 h-5 rounded cursor-pointer border border-slate-300 dark:border-slate-600 bg-transparent"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
                          <span>柔和底色</span>
                          <input
                            type="color"
                            value={seedSoftBg}
                            onChange={(e) =>
                              updateSettings({
                                uiPalette: 'custom',
                                customUiPalette: {
                                  ...baseSeed,
                                  softBg: e.target.value,
                                },
                              })
                            }
                            className="w-6 h-5 rounded cursor-pointer border border-slate-300 dark:border-slate-600 bg-transparent"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
                          <span>界面底色</span>
                          <input
                            type="color"
                            value={seedSurfaceBg}
                            onChange={(e) =>
                              updateSettings({
                                uiPalette: 'custom',
                                customUiPalette: {
                                  ...baseSeed,
                                  surfaceBg: e.target.value,
                                },
                              })
                            }
                            className="w-6 h-5 rounded cursor-pointer border border-slate-300 dark:border-slate-600 bg-transparent"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
                          <span>侧栏高亮</span>
                          <input
                            type="color"
                            value={seedSidebarHighlight}
                            onChange={(e) =>
                              updateSettings({
                                uiPalette: 'custom',
                                customUiPalette: {
                                  ...baseSeed,
                                  sidebarHighlight: e.target.value,
                                },
                              })
                            }
                            className="w-6 h-5 rounded cursor-pointer border border-slate-300 dark:border-slate-600 bg-transparent"
                          />
                        </label>
                        {isCustom && (
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await confirmDialog({
                                title: '恢复默认配色方案',
                                message: '确定恢复默认配色方案吗？（按 Ctrl+Z 可撤回）',
                                confirmText: '恢复默认',
                                tone: 'accent',
                              });
                              if (!ok) return;
                              updateSettings({ uiPalette: 'morandi-slate', customUiPalette: undefined });
                            }}
                            className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline"
                          >
                            恢复默认
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-2.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const raw = window.prompt(
                            '粘贴色卡 JSON 或 1~5 个十六进制色值（顺序：主色 次色 警示色 柔和底色 界面底色）：\n例如：#111111 #666666 #d92d20 #f3f3f4 #ffffff',
                            ''
                          );
                          if (!raw || !raw.trim()) return;
                          try {
                            const parsed = JSON.parse(raw);
                            const accent = parsed.accent || parsed.primary;
                            if (typeof accent === 'string' && /^#[0-9a-fA-F]{3,6}$/.test(accent.trim())) {
                              updateSettings({
                                uiPalette: 'custom',
                                customUiPalette: {
                                  accent: accent.trim(),
                                  secondary: parsed.secondary || seedSecondary,
                                  danger: parsed.danger || seedDanger,
                                  softBg: parsed.softBg || undefined,
                                  surfaceBg: parsed.surfaceBg || undefined,
                                },
                              });
                              flash('已一键导入自定义色卡');
                              return;
                            }
                          } catch {
                            // fall through to hex extraction
                          }
                          const hexes = raw.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g);
                          if (hexes && hexes.length > 0) {
                            updateSettings({
                              uiPalette: 'custom',
                              customUiPalette: {
                                accent: hexes[0],
                                secondary: hexes[1] || seedSecondary,
                                danger: hexes[2] || seedDanger,
                                softBg: hexes[3] || undefined,
                                surfaceBg: hexes[4] || undefined,
                              },
                            });
                            flash(`已自动识别并导入 ${hexes.length} 个色值`);
                          } else {
                            flash('未识别到有效色值，请输入如 #111111 #666666 #d92d20');
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                      >
                        <Upload className="size-3" /> 一键导入色卡
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const payload = JSON.stringify(
                            {
                              primary: seedAccent,
                              secondary: seedSecondary,
                              danger: seedDanger,
                              softBg: seedSoftBg,
                              surfaceBg: seedSurfaceBg,
                              sidebarHighlight: seedSidebarHighlight,
                            },
                            null,
                            2
                          );
                          try {
                            await navigator.clipboard.writeText(payload);
                            flash('已复制当前色卡 JSON，可分享或在其他设备一键导入');
                          } catch {
                            flash('复制失败，请手动复制');
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                      >
                        <Copy className="size-3" /> 复制色卡 JSON
                      </button>
                    </div>
                  </div>
                    );
                  })()}
                </div>

                {/* Document & Folder Tag Color Scheme Selector */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">文件与文件夹标注色板</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {TAG_COLOR_SCHEMES.map((scheme) => {
                      const active =
                        (settings.tagColorScheme ?? 'morandi') === scheme.id &&
                        !settings.customTagColors;
                      return (
                        <button
                          key={scheme.id}
                          type="button"
                          onClick={() => {
                            updateSettings({ tagColorScheme: scheme.id, customTagColors: undefined });
                            flash(`已切换文件标注色板：${scheme.label}`);
                          }}
                          className={`flex flex-col gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                            active
                              ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] shadow-xs'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold">{scheme.label}</span>
                            <span className="text-[10px] opacity-70">{scheme.desc}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {scheme.colors.map((c) => (
                              <span
                                key={c.id}
                                title={c.label}
                                className="size-4 rounded-full border border-white/70 dark:border-slate-900 shadow-2xs"
                                style={{
                                  backgroundColor:
                                    c.id === 'none'
                                      ? c.hex
                                      : adjustColorSaturation(c.hex, settings.uiSaturation ?? 100),
                                }}
                              />
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Tag Color Pickers & One-Click Palette Import */}
                  {(() => {
                    const activeSchemeObj =
                      TAG_COLOR_SCHEMES.find((s) => s.id === (settings.tagColorScheme ?? 'morandi')) ??
                      TAG_COLOR_SCHEMES[0];
                    const editableSwatches = activeSchemeObj.colors.filter((c) => c.id !== 'none');
                    const hasCustomTags = Boolean(
                      settings.customTagColors && Object.keys(settings.customTagColors).length > 0
                    );
                    const resolveSwatchHex = (id: Exclude<TagColor, 'none'>, fallback: string) =>
                      settings.customTagColors?.[id] || fallback;

                    return (
                      <div className="mt-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11.5px] font-medium text-slate-600 dark:text-slate-300">
                            自定义标注色（点击色点微调，自动继承当前色板）
                          </span>
                          <div className="flex items-center gap-1.5">
                            <label className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[var(--ui-accent-border)] hover:text-[var(--ui-accent-text)] px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer transition">
                              <Upload className="size-3" /> 导入色卡
                              <input
                                type="file"
                                accept=".json,.txt,.css,.gpl"
                                className="sr-only"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!file) return;
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    const raw = String(reader.result || '');
                                    const hexMatches = raw.match(/#[0-9a-fA-F]{6}\b/g);
                                    if (!hexMatches || hexMatches.length === 0) {
                                      flash('未在文件中识别到有效 #HEX 颜色值');
                                      return;
                                    }
                                    const nextCustom: Partial<Record<Exclude<TagColor, 'none'>, string>> = {
                                      ...(settings.customTagColors || {}),
                                    };
                                    editableSwatches.forEach((sw, idx) => {
                                      const picked = hexMatches[idx % hexMatches.length];
                                      if (picked && sw.id !== 'none') {
                                        nextCustom[sw.id] = picked.toLowerCase();
                                      }
                                    });
                                    updateSettings({ customTagColors: nextCustom });
                                    flash(`已导入 ${Math.min(hexMatches.length, editableSwatches.length)} 组自定义标注色`);
                                  };
                                  reader.readAsText(file);
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                const obj: Record<string, string> = {};
                                editableSwatches.forEach((sw) => {
                                  if (sw.id !== 'none') {
                                    obj[sw.id] = resolveSwatchHex(sw.id, sw.hex);
                                  }
                                });
                                void navigator.clipboard?.writeText(JSON.stringify(obj, null, 2));
                                flash('已复制当前标注色卡 JSON 到剪贴板');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[var(--ui-accent-border)] hover:text-[var(--ui-accent-text)] px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 transition"
                            >
                              <Copy className="size-3" /> 复制 JSON
                            </button>
                            {hasCustomTags && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const ok = await confirmDialog({
                                    title: '恢复默认标注色板',
                                    message: '确定清除自定义标注色并恢复当前预设色板吗？（按 Ctrl+Z 可撤回）',
                                    confirmText: '恢复默认',
                                    tone: 'accent',
                                  });
                                  if (!ok) return;
                                  updateSettings({ customTagColors: undefined });
                                  flash('已恢复预设标注色板');
                                }}
                                className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline px-1"
                              >
                                恢复默认
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {editableSwatches.map((sw) => {
                            if (sw.id === 'none') return null;
                            const id = sw.id;
                            const curHex = resolveSwatchHex(id, sw.hex);
                            return (
                              <label
                                key={id}
                                title={`点击自定义「${sw.label}」颜色（当前 ${curHex}）`}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[var(--ui-accent-border)] px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer transition"
                              >
                                <span
                                  className="size-3.5 rounded-full border border-black/10 dark:border-white/20 shrink-0"
                                  style={{ backgroundColor: curHex }}
                                />
                                <span>{sw.label}</span>
                                <input
                                  type="color"
                                  value={curHex}
                                  onChange={(e) => {
                                    const seeded: Partial<Record<Exclude<TagColor, 'none'>, string>> = {};
                                    editableSwatches.forEach((item) => {
                                      if (item.id !== 'none') {
                                        seeded[item.id] = resolveSwatchHex(item.id, item.hex);
                                      }
                                    });
                                    seeded[id] = e.target.value;
                                    updateSettings({ customTagColors: seeded });
                                  }}
                                  className="sr-only"
                                />
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Overall UI Shell / Surface Background Color Theme */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">整体 UI 界面底色</span>
                    <span className="text-[11px] text-slate-400">作用于侧边栏、标签栏与页面整体背景</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {UI_SURFACE_THEMES.map((s) => {
                      const active = (settings.uiSurface ?? 'pure-white') === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            updateSettings({ uiSurface: s.id });
                            flash(`已切换整体界面底色：${s.label}`);
                          }}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                            active
                              ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] shadow-xs'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-medium truncate">{s.label}</div>
                            <div className="text-[10px] opacity-70 truncate">{s.tag}</div>
                          </div>
                          <div className="flex items-center -space-x-1 shrink-0">
                            <span
                              className="w-4 h-4 rounded-full border border-slate-300/80 dark:border-slate-600 shadow-2xs"
                              style={{ backgroundColor: s.sidebarBg }}
                            />
                            <span
                              className="w-4 h-4 rounded-full border border-slate-300/80 dark:border-slate-600 shadow-2xs"
                              style={{ backgroundColor: s.appBg }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-medium text-slate-600 dark:text-slate-300">自定义整体底色</span>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
                        <span>页面主底色</span>
                        <input
                          type="color"
                          value={
                            (settings.uiSurface === 'custom' ? settings.customUiSurface?.appBg : undefined) ||
                            UI_SURFACE_THEMES.find((x) => x.id === settings.uiSurface)?.appBg ||
                            (theme === 'dark' ? '#1d2028' : '#ffffff')
                          }
                          onChange={(e) => {
                            const curSidebar =
                              (settings.uiSurface === 'custom' ? settings.customUiSurface?.sidebarBg : undefined) ||
                              UI_SURFACE_THEMES.find((x) => x.id === settings.uiSurface)?.sidebarBg ||
                              (theme === 'dark' ? '#161920' : '#f5f6f8');
                            updateSettings({
                              uiSurface: 'custom',
                              customUiSurface: {
                                appBg: e.target.value,
                                sidebarBg: curSidebar,
                              },
                            });
                          }}
                          className="w-6 h-5 rounded cursor-pointer border border-slate-300 dark:border-slate-600 bg-transparent"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
                        <span>侧边/顶栏色</span>
                        <input
                          type="color"
                          value={
                            (settings.uiSurface === 'custom' ? settings.customUiSurface?.sidebarBg : undefined) ||
                            UI_SURFACE_THEMES.find((x) => x.id === settings.uiSurface)?.sidebarBg ||
                            (theme === 'dark' ? '#161920' : '#f8f8f9')
                          }
                          onChange={(e) => {
                            const curApp =
                              (settings.uiSurface === 'custom' ? settings.customUiSurface?.appBg : undefined) ||
                              UI_SURFACE_THEMES.find((x) => x.id === settings.uiSurface)?.appBg ||
                              (theme === 'dark' ? '#1d2028' : '#ffffff');
                            updateSettings({
                              uiSurface: 'custom',
                              customUiSurface: {
                                appBg: curApp,
                                sidebarBg: e.target.value,
                              },
                            });
                          }}
                          className="w-6 h-5 rounded cursor-pointer border border-slate-300 dark:border-slate-600 bg-transparent"
                        />
                      </label>
                      {settings.uiSurface && settings.uiSurface !== 'pure-white' && (
                        <button
                          type="button"
                          onClick={() => updateSettings({ uiSurface: 'pure-white', customUiSurface: undefined })}
                          className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline"
                        >
                          重置
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">界面 UI 整体缩放大小</span>
                    <span className="tabular-nums font-semibold text-[var(--ui-accent-text)]">
                      {Math.round((settings.uiScale ?? 1) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.85}
                    max={1.25}
                    step={0.05}
                    value={settings.uiScale ?? 1}
                    onChange={(e) => updateSettings({ uiScale: Number(e.target.value) })}
                    className="w-full accent-[var(--ui-accent)] cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                    <span>精致紧凑 (85%)</span>
                    <span>标准 (100%)</span>
                    <span>大屏清晰 (125%)</span>
                  </div>
                </div>

                {/* Global Spotlight (Ctrl+Space) Customizer */}
                {(() => {
                  const sp = settings.spotlightStyle ?? {};
                  const patchSp = (patch: Partial<NonNullable<typeof settings.spotlightStyle>>) =>
                    updateSettings({ spotlightStyle: { ...sp, ...patch } });
                  const op = sp.opacity ?? 36;
                  const rad = sp.borderRadius ?? 26;
                  const bw = sp.borderWidth ?? 1;
                  const minR = sp.minRows ?? 3;
                  const sh = sp.shadowLevel ?? 'medium';
                  const topGlow = sp.topGlow !== false;
                  const glassSheen = sp.glassSheen !== false;
                  const previewBg = sp.bgColor?.trim() || (theme === 'dark' ? '#0f172a' : '#ffffff');
                  const previewBorder =
                    sp.borderColor?.trim() || (theme === 'dark' ? 'rgba(148,163,184,0.32)' : 'rgba(148,163,184,0.48)');
                  const previewGlow = sp.glowColor?.trim() || 'var(--ui-accent)';
                  const presets: Array<{
                    label: string;
                    style: NonNullable<typeof settings.spotlightStyle>;
                  }> = [
                    {
                      label: '液态玻璃',
                      style: {
                        opacity: 36,
                        borderRadius: 26,
                        borderWidth: 1,
                        borderColor: 'rgba(255,255,255,0.68)',
                        bgColor: '#ffffff',
                        glassSheen: true,
                        topGlow: true,
                        shadowLevel: 'deep',
                      },
                    },
                    {
                      label: '极简纯白',
                      style: {
                        opacity: 100,
                        borderRadius: 20,
                        borderWidth: 1,
                        borderColor: '',
                        topGlow: false,
                        glassSheen: false,
                        shadowLevel: 'soft',
                        bgColor: '',
                      },
                    },
                    {
                      label: '柔光玻璃',
                      style: {
                        opacity: 88,
                        borderRadius: 24,
                        borderWidth: 1,
                        borderColor: '',
                        topGlow: true,
                        glowColor: '',
                        glassSheen: true,
                        shadowLevel: 'medium',
                        bgColor: '',
                      },
                    },
                    {
                      label: '极光高亮边',
                      style: {
                        opacity: 94,
                        borderRadius: 22,
                        borderWidth: 1.5,
                        borderColor: '#60a5fa',
                        topGlow: true,
                        glowColor: '#3b82f6',
                        glassSheen: true,
                        shadowLevel: 'deep',
                        bgColor: '',
                      },
                    },
                    {
                      label: '深邃曜石',
                      style: {
                        opacity: 92,
                        borderRadius: 22,
                        borderWidth: 1,
                        borderColor: '#475569',
                        topGlow: true,
                        glowColor: '#818cf8',
                        glassSheen: true,
                        shadowLevel: 'deep',
                        bgColor: '#0f172a',
                      },
                    },
                  ];

                  return (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-slate-700 dark:text-slate-200">
                            全局智能调板自定义外观
                          </div>
                          <div className="text-[11px] text-slate-400">
                            自由捏出喜欢的质感：透明度、柔光玻璃、圆角、描边、顶部高亮流光边与默认行数
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirmDialog({
                              title: '重置智能调板外观',
                              message: '确定恢复智能调板默认外观吗？（按 Ctrl+Z 可撤回）',
                              confirmText: '恢复默认',
                              tone: 'accent',
                            });
                            if (!ok) return;
                            updateSettings({ spotlightStyle: undefined });
                            flash('已恢复智能调板默认外观');
                          }}
                          className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline shrink-0"
                        >
                          重置调板
                        </button>
                      </div>

                      {/* Live Mini Preview */}
                      <div className="rounded-xl bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:12px_12px] p-4 flex justify-center">
                        <div
                          style={{
                            borderRadius: `${rad}px`,
                            borderWidth: `${bw}px`,
                            borderStyle: 'solid',
                            borderColor: previewBorder,
                            backgroundColor: previewBg,
                            opacity: op / 100,
                            boxShadow:
                              sh === 'none'
                                ? 'none'
                                : sh === 'soft'
                                ? '0 4px 10px rgba(15,23,42,0.10)'
                                : sh === 'deep'
                                ? '0 12px 24px rgba(15,23,42,0.24)'
                                : '0 8px 16px rgba(15,23,42,0.14)',
                          }}
                          className="relative w-full max-w-[360px] px-3.5 py-2.5 overflow-hidden transition-all"
                        >
                          {topGlow && (
                            <div
                              style={{
                                background: `linear-gradient(90deg, transparent, ${previewGlow}, transparent)`,
                                opacity: 0.7,
                              }}
                              className="pointer-events-none absolute inset-x-3 top-0 h-[1.5px]"
                            />
                          )}
                          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
                            <CloverAIIcon className="size-3.5 text-[var(--ui-accent)] shrink-0" />
                            <span>输入想法、修改大纲，或让 AI 操控随记…</span>
                          </div>
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="rounded-md bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] px-2 py-0.5 font-medium">
                              智能操控
                            </span>
                            <span className="text-slate-400">
                              {op}% · R{rad} · {minR}行
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* 5 Quick Presets */}
                      <div className="grid grid-cols-5 gap-1.5">
                        {presets.map((p) => {
                          const ps = p.style;
                          const matchedByValues =
                            (ps.opacity ?? 96) === op &&
                            (ps.borderRadius ?? 24) === rad &&
                            (ps.borderWidth ?? 1) === bw &&
                            (ps.shadowLevel ?? 'medium') === sh &&
                            (ps.bgColor || '') === (sp.bgColor || '') &&
                            (ps.topGlow ?? true) === topGlow;
                          const isActive = sp.presetLabel
                            ? sp.presetLabel === p.label
                            : matchedByValues;
                          return (
                            <button
                              key={p.label}
                              type="button"
                              aria-pressed={isActive}
                              onClick={() => {
                                updateSettings({
                                  spotlightStyle: {
                                    ...sp,
                                    borderColor: '',
                                    glowColor: '',
                                    bgColor: '',
                                    ...p.style,
                                    presetLabel: p.label,
                                  },
                                });
                                flash(`已应用调板预设：${p.label}`);
                              }}
                              className={`rounded-lg border py-1.5 px-1 text-[11px] whitespace-nowrap truncate transition ${
                                isActive
                                  ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold ring-1 ring-[var(--ui-accent)]/40 shadow-xs'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium text-slate-600 dark:text-slate-300 hover:border-[var(--ui-accent-border)] hover:text-[var(--ui-accent-text)]'
                              }`}
                            >
                              {p.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* Sliders */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                        <label className="space-y-1">
                          <div className="flex justify-between text-slate-600 dark:text-slate-300">
                            <span>面板透明度</span>
                            <span className="tabular-nums font-medium">{op}%</span>
                          </div>
                          <input
                            type="range"
                            min={18}
                            max={100}
                            step={1}
                            value={op}
                            onChange={(e) => patchSp({ opacity: Number(e.target.value) })}
                            className="w-full accent-[var(--ui-accent)] cursor-pointer"
                          />
                        </label>

                        <label className="space-y-1">
                          <div className="flex justify-between text-slate-600 dark:text-slate-300">
                            <span>卡片圆角</span>
                            <span className="tabular-nums font-medium">{rad}px</span>
                          </div>
                          <input
                            type="range"
                            min={12}
                            max={30}
                            step={1}
                            value={rad}
                            onChange={(e) => patchSp({ borderRadius: Number(e.target.value) })}
                            className="w-full accent-[var(--ui-accent)] cursor-pointer"
                          />
                        </label>

                        <label className="space-y-1">
                          <div className="flex justify-between text-slate-600 dark:text-slate-300">
                            <span>外描边粗细</span>
                            <span className="tabular-nums font-medium">{bw}px</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={2.5}
                            step={0.5}
                            value={bw}
                            onChange={(e) => patchSp({ borderWidth: Number(e.target.value) })}
                            className="w-full accent-[var(--ui-accent)] cursor-pointer"
                          />
                        </label>

                        <div className="space-y-1">
                          <div className="flex justify-between text-slate-600 dark:text-slate-300">
                            <span>默认输入行数</span>
                            <span className="tabular-nums font-medium">{minR} 行</span>
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {[2, 3, 4, 5].map((r) => (
                              <button
                                key={r}
                                type="button"
                                onClick={() => patchSp({ minRows: r })}
                                className={`rounded-md border py-0.5 text-[11px] transition ${
                                  minR === r
                                    ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500'
                                }`}
                              >
                                {r}行
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Shadow + Toggles */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                        <div className="flex items-center gap-1">
                          <span className="text-slate-500 mr-1">阴影：</span>
                          {(
                            [
                              { id: 'none', label: '无' },
                              { id: 'soft', label: '轻柔' },
                              { id: 'medium', label: '标准' },
                              { id: 'deep', label: '立体' },
                            ] as const
                          ).map((lv) => (
                            <button
                              key={lv.id}
                              type="button"
                              onClick={() => patchSp({ shadowLevel: lv.id })}
                              className={`rounded-md border px-2 py-0.5 transition ${
                                sh === lv.id
                                  ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500'
                              }`}
                            >
                              {lv.label}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-3">
                          <label className="inline-flex items-center gap-1 cursor-pointer text-slate-600 dark:text-slate-300">
                            <input
                              type="checkbox"
                              checked={topGlow}
                              onChange={(e) => patchSp({ topGlow: e.target.checked })}
                              className="accent-[var(--ui-accent)]"
                            />
                            顶部高亮边
                          </label>
                          <label className="inline-flex items-center gap-1 cursor-pointer text-slate-600 dark:text-slate-300">
                            <input
                              type="checkbox"
                              checked={glassSheen}
                              onChange={(e) => patchSp({ glassSheen: e.target.checked })}
                              className="accent-[var(--ui-accent)]"
                            />
                            柔光玻璃质感
                          </label>
                        </div>
                      </div>

                      {/* Color Pickers */}
                      <div className="flex flex-wrap items-center gap-4 pt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <span>描边色</span>
                          <input
                            type="color"
                            value={sp.borderColor || '#94a3b8'}
                            onChange={(e) => patchSp({ borderColor: e.target.value })}
                            className="w-6 h-5 rounded border border-slate-300 dark:border-slate-600 bg-transparent cursor-pointer"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <span>高亮光色</span>
                          <input
                            type="color"
                            value={sp.glowColor || '#3b82f6'}
                            onChange={(e) => patchSp({ glowColor: e.target.value })}
                            className="w-6 h-5 rounded border border-slate-300 dark:border-slate-600 bg-transparent cursor-pointer"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <span>调板底色</span>
                          <input
                            type="color"
                            value={sp.bgColor || (theme === 'dark' ? '#0f172a' : '#ffffff')}
                            onChange={(e) => patchSp({ bgColor: e.target.value })}
                            className="w-6 h-5 rounded border border-slate-300 dark:border-slate-600 bg-transparent cursor-pointer"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })()}

                {/* Close Window Behavior right in Appearance & General */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5">
                  <div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      关闭主窗口时的行为
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      决定点击右上角关闭按钮时是最小化到系统托盘后台常驻、每次询问，还是直接退出软件。
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'tray', label: '最小化到托盘' },
                        { id: 'ask', label: '每次询问' },
                        { id: 'quit', label: '直接退出应用' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          updateSettings({ closeBehavior: opt.id });
                          flash(`已设置关闭窗口行为：${opt.label}`);
                        }}
                        className={`rounded-xl border py-2 px-2 text-center font-medium transition ${
                          (settings.closeBehavior ?? 'ask') === opt.id
                            ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === 'shortcuts' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    点击任意快捷键胶囊后直接按下目标组合键即可自定义；按 Backspace 可清除，按 Esc 取消录制。
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmDialog({
                        title: '恢复默认快捷键',
                        message: '确定恢复全部默认快捷键吗？（按 Ctrl+Z 可撤回）',
                        confirmText: '恢复默认',
                        tone: 'accent',
                      });
                      if (!ok) return;
                      updateSettings({ shortcuts: { ...DEFAULT_SHORTCUTS } });
                      void window.electronAPI?.syncGlobalShortcuts?.({
                        spotlight: toElectronAccelerator(DEFAULT_SHORTCUTS.spotlight),
                        screenshot: toElectronAccelerator(DEFAULT_SHORTCUTS.screenshot),
                        pinClipboard: toElectronAccelerator(DEFAULT_SHORTCUTS.pinClipboard),
                        quickNote: toElectronAccelerator(DEFAULT_SHORTCUTS.quickNote),
                        toggleMainWindow: toElectronAccelerator(DEFAULT_SHORTCUTS.toggleMainWindow),
                      });
                      flash('已恢复全部默认快捷键');
                    }}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="size-3" /> 恢复默认
                  </button>
                </div>

                {(['global', 'app'] as const).map((scope) => {
                  const items = SHORTCUT_DEFINITIONS.filter((d) => d.scope === scope);
                  return (
                    <div
                      key={scope}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 overflow-hidden"
                    >
                      <div className="px-3.5 py-2 border-b border-slate-200/70 dark:border-slate-700/70 bg-slate-100/70 dark:bg-slate-800/80 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {scope === 'global'
                          ? '全局快捷键（在任何软件界面或托盘后台下均可触发）'
                          : '应用内快捷键（在随记窗口内生效）'}
                      </div>
                      <div className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                        {items.map((item) => {
                          const current = getEffectiveShortcut(settings.shortcuts, item.id);
                          const isRecording = recordingId === item.id;
                          return (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white/80 dark:bg-slate-900/50"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-slate-800 dark:text-slate-100">
                                  {item.label}
                                </div>
                                <div className="text-[10px] text-slate-400 truncate mt-0.5">
                                  {item.description}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setRecordingId(isRecording ? null : item.id)}
                                  className={`min-w-[110px] rounded-lg border px-2.5 py-1 text-[11px] font-mono text-center transition ${
                                    isRecording
                                      ? 'border-[#5a7d9e] bg-[#eef3f8] dark:bg-slate-700 text-[#3e5975] dark:text-white animate-pulse'
                                      : current
                                      ? 'border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-slate-400'
                                      : 'border-dashed border-slate-300 dark:border-slate-600 text-slate-400 hover:text-slate-600'
                                  }`}
                                >
                                  {isRecording ? '请按键… (Esc取消)' : formatShortcutLabel(current)}
                                </button>
                                {current && !isRecording && (
                                  <button
                                    type="button"
                                    title="清除快捷键"
                                    onClick={() => applyShortcutChange(item.id, '')}
                                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600"
                                  >
                                    <X className="size-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {/* Built-in editor & mindmap quick reference */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 p-3.5 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    编辑与导图内置快捷操作
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                    <div className="flex justify-between"><span>创建下一层级</span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px]">Shift + Enter</kbd></div>
                    <div className="flex justify-between"><span>节点内换行</span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px]">Alt + Enter</kbd></div>
                    <div className="flex justify-between"><span>缩进 / 反缩进</span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px]">Tab / Shift+Tab</kbd></div>
                    <div className="flex justify-between"><span>勾选待办完成</span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px]">Ctrl + Enter</kbd></div>
                    <div className="flex justify-between"><span>导图平移画布</span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px]">中键 / 空格+拖</kbd></div>
                    <div className="flex justify-between"><span>撤销 / 重做</span><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px]">Ctrl+Z / Ctrl+Y</kbd></div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'ai' && (
              <div className="space-y-3">
                <p className="text-[11px] text-slate-400">
                  支持添加多个 OpenAI 兼容 API（DeepSeek / OpenAI / Gemini 代理 / 硅基流动 / Ollama），点击「自动获取模型」即可拉取全部模型并随时自由切换。
                </p>
                <AIProviderManager />
              </div>
            )}

            {tab === 'feedback' && (
              <div className="space-y-4">
                {/* 待发队列提示：网络不好时暂存，联网后自动重发 */}
                {feedbackQueued > 0 && (
                  <div className="rounded-xl border border-amber-300/70 dark:border-amber-500/40 bg-amber-50/80 dark:bg-amber-500/10 px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300 flex items-center justify-between gap-2">
                    <span>
                      有 {feedbackQueued} 条反馈暂存在本机（上次网络没发出去），联网后打开此页会自动重发
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const sent = await flushFeedbackQueue();
                        setFeedbackQueued(getQueuedFeedbackCount());
                        flash(sent > 0 ? `已补发 ${sent} 条反馈` : '仍未连上中转，稍后再试');
                      }}
                      className="shrink-0 rounded-lg border border-amber-400/60 px-2 py-1 text-[11px] font-medium hover:bg-amber-100/70 dark:hover:bg-amber-500/20"
                    >
                      立即重试
                    </button>
                  </div>
                )}

                {/* Warm Hero Header */}
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-[var(--ui-sidebar-bg)] p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-10 shrink-0 rounded-2xl bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] flex items-center justify-center text-[var(--ui-accent)]">
                      <MessageSquareHeart className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        帮助随记变得更好
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        填好后一键跳转到 GitHub 预填页面点提交即可，也可以直接复制内容发给我。
                      </p>
                    </div>
                  </div>
                  <a
                    href="https://github.com/jiuyue-al/suiji/issues"
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-[var(--ui-accent-border)] hover:text-[var(--ui-accent-text)] transition"
                  >
                    <Github className="size-3.5" />
                    <span>全部反馈</span>
                    <ChevronRight className="size-3" />
                  </a>
                </div>

                {/* Main Structured Feedback Card */}
                <div className="rounded-2xl border border-slate-200/85 dark:border-slate-700/80 bg-[var(--app-bg)] p-4 space-y-4">
                  {/* Step 1: Feedback Type */}
                  <div>
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-2">
                      1. 选择反馈类型
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(
                        [
                          { id: 'bug' as FeedbackKind, label: 'Bug 报错', icon: Bug },
                          { id: 'feature' as FeedbackKind, label: '功能建议', icon: Lightbulb },
                          { id: 'ui' as FeedbackKind, label: '界面体验', icon: Palette },
                          { id: 'question' as FeedbackKind, label: '使用咨询', icon: HelpCircle },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const active = feedbackKind === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setFeedbackKind(opt.id)}
                            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 px-2 text-xs font-medium transition ${
                              active
                                ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] shadow-xs'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                            }`}
                          >
                            <Icon className="size-3.5 shrink-0" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 2: Module Quick Chips */}
                  <div>
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-2">
                      2. 涉及模块（可选）
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {['大纲编辑', '思维导图', '自由画板', '看板/日历', '手机/平板适配', 'AI 助手', '导出与备份'].map(
                        (mod) => {
                          const active = feedbackModule === mod;
                          return (
                            <button
                              key={mod}
                              type="button"
                              onClick={() => setFeedbackModule(active ? '' : mod)}
                              className={`rounded-full px-2.5 py-1 text-[11px] font-medium border transition ${
                                active
                                  ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                                  : 'border-slate-200/80 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                              }`}
                            >
                              {mod}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>

                  {/* Step 3: Title & Details */}
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      3. 描述你的问题或想法
                    </div>
                    <input
                      value={feedbackTitle}
                      onChange={(e) => setFeedbackTitle(e.target.value)}
                      placeholder="一句话概括（例如：手机端切换思维导图后无法缩放）"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 px-3 py-2.5 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)] transition"
                    />

                    <textarea
                      value={feedbackDetail}
                      onChange={(e) => setFeedbackDetail(e.target.value)}
                      rows={4}
                      placeholder={
                        feedbackModule === '合作交流' || feedbackTitle.includes('合作咨询')
                          ? '请介绍合作方向（如品牌联名、内容测评、团队私有化定制、插件/主题共建）、预计周期与具体需求…'
                          : feedbackKind === 'bug'
                            ? '请描述遇到的问题：你在做什么操作、实际发生了什么、期望怎样表现…'
                            : feedbackKind === 'question'
                              ? '请描述你在使用过程中遇到的疑问或希望了解的功能用法…'
                              : feedbackKind === 'ui'
                                ? '请描述界面排版、配色或交互细节上的体验与改进建议…'
                                : '补充细节：希望新增什么功能、使用场景以及理想交互方式…'
                      }
                      className="w-full resize-y rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 px-3 py-2.5 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)] transition leading-relaxed"
                    />

                    {feedbackKind === 'bug' && (
                      <textarea
                        value={feedbackSteps}
                        onChange={(e) => setFeedbackSteps(e.target.value)}
                        rows={2}
                        placeholder="复现步骤（可选）：1. 打开…  2. 点击…  3. 出现…"
                        className="w-full resize-y rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)] transition"
                      />
                    )}

                    <input
                      value={feedbackContact}
                      onChange={(e) => setFeedbackContact(e.target.value)}
                      placeholder={
                        feedbackModule === '合作交流' || feedbackTitle.includes('合作咨询')
                          ? '联系方式（建议填写：微信 / 邮箱 / 飞书 / 小红书，方便尽快与你对接）'
                          : '联系方式（选填：邮箱 / 微信 / 小红书，方便修复后通知你）'
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)] transition"
                    />
                  </div>

                  {/* Environment Info Collapsible */}
                  <details className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 px-3 py-2">
                    <summary className="cursor-pointer text-[11px] font-medium text-slate-500 dark:text-slate-400 select-none">
                      自动附带的设备与版本信息（点击预览）
                    </summary>
                    <pre className="mt-2 whitespace-pre-wrap break-all text-[10px] leading-relaxed text-slate-500 dark:text-slate-400 font-mono">
{collectEnvInfo()}
                    </pre>
                  </details>

                  {/* Inline Direct-Send Success Banner */}
                  {feedbackSentInfo && (
                    <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/80 dark:bg-emerald-950/40 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-700 dark:text-emerald-300 animate-pop">
                      <span className="font-medium">
                        已成功发送反馈{feedbackSentInfo.issueNumber ? `（#${feedbackSentInfo.issueNumber}）` : ''}，感谢你的支持！
                      </span>
                      {feedbackSentInfo.issueUrl && (
                        <a
                          href={feedbackSentInfo.issueUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="underline shrink-0 font-semibold"
                        >
                          查看记录
                        </a>
                      )}
                    </div>
                  )}

                  {/* Action Buttons (Direct No-Jump Send + Mobile Share / Copy / GitHub Fallback) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={feedbackSending}
                        onClick={async () => {
                          if (!feedbackTitle.trim() && !feedbackDetail.trim()) {
                            flash('请至少填写一句话描述后再发送');
                            return;
                          }
                          const payload = {
                            kind: feedbackKind,
                            moduleTag: feedbackModule,
                            title: feedbackTitle,
                            detail: feedbackDetail,
                            steps: feedbackSteps,
                            contact: feedbackContact,
                          };
                          setFeedbackSentInfo(null);
                          setFeedbackSending(true);
                          const res = await submitFeedbackDirect(payload);
                          setFeedbackSending(false);
                          if (res.ok) {
                            setFeedbackSentInfo({ issueNumber: res.issueNumber, issueUrl: res.issueUrl });
                            setFeedbackTitle('');
                            setFeedbackDetail('');
                            setFeedbackSteps('');
                            flash('反馈已直接发送，无需跳转！');
                            return;
                          }
                          setFeedbackQueued(getQueuedFeedbackCount());
                          if (res.queued) {
                            flash(
                              `当前网络没连上中转，已存入待发队列（${getQueuedFeedbackCount()} 条），联网后打开此页会自动重发；也可用右侧「跳转仓库发送」立刻提交`,
                            );
                          } else if (res.error === '请求超时') {
                            flash('网络超时，结果未知：可能已经提交成功，请勿立即重复发送；稍后到 GitHub Issues 确认');
                          } else {
                            flash(`一键发送失败（${res.error || '网络异常'}），可点击右侧「跳转仓库发送」`);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ui-accent)] text-white px-4 py-2 text-xs font-semibold shadow-xs hover:opacity-90 active:scale-[0.98] disabled:opacity-50 transition"
                      >
                        <Send className="size-3.5" />
                        <span>{feedbackSending ? '正在发送…' : '一键发送'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={feedbackSending}
                        onClick={() => {
                          if (!feedbackTitle.trim() && !feedbackDetail.trim()) {
                            flash('请至少填写一句话描述后再发送');
                            return;
                          }
                          const url = buildIssueUrl({
                            kind: feedbackKind,
                            moduleTag: feedbackModule,
                            title: feedbackTitle,
                            detail: feedbackDetail,
                            steps: feedbackSteps,
                            contact: feedbackContact,
                          });
                          window.open(url, '_blank', 'noopener');
                          flash('已打开 GitHub 仓库预填页面，点一下 Submit 即可提交');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 active:scale-[0.98] disabled:opacity-50 transition"
                      >
                        <ExternalLink className="size-3.5" />
                        <span>跳转仓库发送</span>
                      </button>

                      {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!feedbackTitle.trim() && !feedbackDetail.trim()) {
                              flash('请先填写反馈内容');
                              return;
                            }
                            const md = buildIssueMarkdown({
                              kind: feedbackKind,
                              moduleTag: feedbackModule,
                              title: feedbackTitle,
                              detail: feedbackDetail,
                              steps: feedbackSteps,
                              contact: feedbackContact,
                            });
                            try {
                              await navigator.share({ title: `随记反馈：${feedbackTitle || '用户反馈'}`, text: md });
                            } catch {
                              // user cancelled share sheet
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                        >
                          <ExternalLink className="size-3.5" />
                          <span>系统分享发送</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={async () => {
                          const md = buildIssueMarkdown({
                            kind: feedbackKind,
                            moduleTag: feedbackModule,
                            title: feedbackTitle,
                            detail: feedbackDetail,
                            steps: feedbackSteps,
                            contact: feedbackContact,
                          });
                          try {
                            await navigator.clipboard.writeText(md);
                            flash('已复制完整反馈内容，可直接粘贴发送');
                          } catch {
                            flash('复制失败，请手动选中复制');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                      >
                        <Copy className="size-3.5" />
                        <span>复制反馈</span>
                      </button>
                    </div>

                    {(feedbackTitle || feedbackDetail || feedbackSteps || feedbackContact || feedbackModule) && (
                      <button
                        type="button"
                        onClick={() => {
                          setFeedbackModule('');
                          setFeedbackTitle('');
                          setFeedbackDetail('');
                          setFeedbackSteps('');
                          setFeedbackContact('');
                          flash('已清空表单');
                        }}
                        className="text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-2 py-1"
                      >
                        清空
                      </button>
                    )}
                  </div>
                </div>

                {/* Cooperation & Ecosystem Card */}
                <div className="rounded-2xl border border-slate-200/85 dark:border-slate-700/80 bg-[var(--app-bg)] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        商务合作与生态定制
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        欢迎品牌联名、创作者推荐、团队私有化定制与插件/主题生态合作
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFeedbackKind('feature');
                        setFeedbackModule('合作交流');
                        setFeedbackTitle('【合作咨询】');
                        flash('已在上方反馈框切入「合作咨询」模板，可直接填写发送');
                      }}
                      className="shrink-0 rounded-lg border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--ui-accent-hover)] transition"
                    >
                      发起合作咨询
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                    {[
                      { title: '创作者与媒体联名', desc: '小红书 / B站 / 播客测评与专属模板联名' },
                      { title: '功能定制与工作流', desc: '个人或小团队专属知识库与 AI 流程定制' },
                      { title: '生态与主题定制', desc: '专属美学主题、模板包与工作流扩展合作' },
                    ].map((c) => (
                      <div
                        key={c.title}
                        className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-2.5"
                      >
                        <div className="font-semibold text-slate-800 dark:text-slate-100">{c.title}</div>
                        <div className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{c.desc}</div>
                      </div>
                    ))}
                  </div>
                  {/* Author WeChat Contact QR (clickable lightbox zoom) */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                    <div className="space-y-1 text-center sm:text-left">
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        添加作者微信直联（九月）
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        商务合作、定制咨询或交流建议，扫码添加请备注「随记」
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewQrSrc('./contact-wechat.jpg')}
                      title="作者九月微信二维码"
                      className="group shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-1.5 shadow-2xs hover:border-[var(--ui-accent)] hover:shadow-md transition cursor-zoom-in flex flex-col items-center gap-1"
                    >
                      <img
                        src="./contact-wechat.jpg"
                        alt="作者九月微信二维码"
                        className="w-24 h-28 object-contain rounded-lg bg-white group-hover:scale-[1.03] transition-transform"
                      />
                      <span className="text-[10px] font-medium text-slate-500 group-hover:text-[var(--ui-accent-text)]">
                        微信联系九月
                      </span>
                    </button>
                  </div>
                </div>

                {/* Donation / Support Card (WeChat Pay & Alipay QR Codes) */}
                <div className="rounded-2xl border border-[var(--ui-accent-border)] bg-gradient-to-br from-[var(--ui-accent-soft)] via-[var(--app-bg)] to-[var(--app-bg)] p-4 space-y-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-50">
                      打赏支持 · 你的支持是我更新的最大动力
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                      「随记」由独立开发者九月持续打磨，坚持纯本地优先、零广告与纯净体验。如果它确实帮到了你的学习与创作，欢迎请作者喝杯咖啡！
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
                    <button
                      type="button"
                      onClick={() => setPreviewQrSrc('./donate-wechat.jpg')}
                      title="点击放大查看并可滚轮缩放"
                      className="group rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 flex flex-col items-center gap-2 shadow-xs hover:border-[var(--ui-accent)] hover:shadow-md transition cursor-zoom-in"
                    >
                      <img
                        src="./donate-wechat.jpg"
                        alt="微信赞赏码"
                        className="w-full max-w-[180px] aspect-[3/4] object-contain rounded-xl bg-white group-hover:scale-[1.02] transition-transform"
                      />
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        微信赞赏
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewQrSrc('./donate-alipay.jpg')}
                      title="点击查看大图"
                      className="group rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 flex flex-col items-center gap-2 shadow-xs hover:border-[var(--ui-accent)] hover:shadow-md transition cursor-zoom-in"
                    >
                      <img
                        src="./donate-alipay.jpg"
                        alt="支付宝赞赏码"
                        className="w-full max-w-[180px] aspect-[3/4] object-contain rounded-xl bg-white group-hover:scale-[1.02] transition-transform"
                      />
                      <span className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                        支付宝赞赏
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'data' && (
              <div className="space-y-4">
                {/* Software Update Check */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                        <Package className="size-3.5 text-[var(--ui-accent)]" />
                        <span>软件更新</span>
                        {availableUpdate && (
                          <span className="inline-flex items-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold leading-none text-white">
                            NEW v{availableUpdate.latest}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        当前版本 v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '—'} · 自动匹配本端安装包，覆盖安装保留全部笔记记录
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={updateCheckPhase === 'checking'}
                      onClick={() => void checkAppUpdate({ silent: false })}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] hover:bg-[var(--ui-accent-hover)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ui-accent-text)] disabled:opacity-60"
                    >
                      <Compass className="size-3.5" />
                      {updateCheckPhase === 'checking' ? '检查中…' : '检查更新'}
                    </button>
                  </div>

                  {updateCheckPhase === 'latest' && !availableUpdate && (
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Check className="size-3.5" /> 已是最新版本（v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '—'}）
                    </p>
                  )}

                  {availableUpdate && (
                    <div className="rounded-lg bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[11px] font-semibold text-[var(--ui-accent-text)]">
                          发现新版本 v{availableUpdate.latest}（当前 v{availableUpdate.current}）
                        </div>
                        {updateBadgeVisible && (
                          <button
                            type="button"
                            onClick={() => dismissUpdateBadge()}
                            className="text-[10px] text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 underline underline-offset-2"
                          >
                            暂不提醒此版本
                          </button>
                        )}
                      </div>
                      {availableUpdate.notes && (
                        <div className="max-h-32 overflow-y-auto whitespace-pre-wrap text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                          {availableUpdate.notes.slice(0, 800)}
                        </div>
                      )}
                      <div className="rounded-lg bg-white/70 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 px-2.5 py-1.5 text-[10.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">覆盖升级不丢数据：</span>
                        直接安装即可自动替换旧版本，您的全部笔记、图片、导图、画板与偏好设置都会完整保留（Windows 便携版替换主程序并保留同级 SuijiData 文件夹即可）。
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={availableUpdate.asset?.url ?? availableUpdate.pageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ui-accent)] text-white px-3 py-1.5 text-[11px] font-medium hover:opacity-90 shadow-xs"
                        >
                          <Download className="size-3.5" />
                          <span>
                            {availableUpdate.asset
                              ? `一键下载 ${availableUpdate.platformLabel}${
                                  availableUpdate.asset.size ? `（${formatAssetSize(availableUpdate.asset.size)}）` : ''
                                }`
                              : '前往下载新版本'}
                          </span>
                        </a>
                        <a
                          href={availableUpdate.pageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 px-2.5 py-1.5 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <ExternalLink className="size-3.5" /> 查看全部版本
                        </a>
                      </div>
                      {availableUpdate.asset && (
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          已为您自动匹配：{availableUpdate.asset.name}
                        </div>
                      )}
                    </div>
                  )}

                  {updateCheckPhase === 'error' && updateCheckError && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400">
                      检查失败：{updateCheckError}（可稍后重试，或直接访问 GitHub Releases）
                    </p>
                  )}
                </div>

                {/* Close Window / System Tray Behavior */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5">
                  <div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      关闭主窗口时的行为
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      最小化到右下角系统托盘后，点击图标可秒开窗口，右键托盘图标可快速新建文档、今日速记或彻底退出。
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'tray', label: '最小化到系统托盘' },
                        { id: 'ask', label: '每次关闭时询问' },
                        { id: 'quit', label: '直接退出应用' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          updateSettings({ closeBehavior: opt.id });
                          flash(`已设置关闭窗口行为：${opt.label}`);
                        }}
                        className={`rounded-xl border py-2 px-2 text-center font-medium transition ${
                          (settings.closeBehavior ?? 'ask') === opt.id
                            ? 'border-[#5a7d9e] bg-[#eef3f8] dark:bg-slate-800 text-[#425f7a] dark:text-slate-100'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Trash Auto-Cleanup Retention Setting */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5">
                  <div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      回收站自动清空周期
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      默认保留 7 天（一周），超过期限的回收站文档会在启动时自动清理释放空间。
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        { days: 3, label: '3 天' },
                        { days: 7, label: '7 天（默认）' },
                        { days: 14, label: '14 天' },
                        { days: 30, label: '30 天' },
                        { days: 0, label: '永久保留' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.days}
                        type="button"
                        onClick={() => {
                          updateSettings({ trashRetentionDays: opt.days });
                          flash(`已设置回收站自动清理：${opt.label}`);
                        }}
                        className={`shrink-0 whitespace-nowrap rounded-xl border py-1.5 px-3 text-xs text-center font-medium transition ${
                          (settings.trashRetentionDays ?? 7) === opt.days
                            ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 px-2.5 py-1 text-xs">
                      <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">自定义</span>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={
                          [0, 3, 7, 14, 30].includes(settings.trashRetentionDays ?? 7)
                            ? ''
                            : (settings.trashRetentionDays ?? 7)
                        }
                        placeholder="天数"
                        onChange={(e) => {
                          const v = parseInt(e.target.value, 10);
                          if (!Number.isNaN(v) && v >= 1 && v <= 365) {
                            updateSettings({ trashRetentionDays: v });
                          }
                        }}
                        className="w-14 rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-center text-xs font-medium text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
                      />
                      <span className="text-slate-500 dark:text-slate-400">天</span>
                    </div>
                  </div>
                </div>

                {/* Built-in Lossless-Grade Image Compression Level */}
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3.5 border border-slate-200/70 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        内置图片自动压缩（笔记 / 参考板）
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {IMAGE_COMPRESS_PRESETS[settings.imageCompressLevel ?? 'lossless'].desc}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(
                      ['off', 'lossless', 'balanced', 'compact'] as ImageCompressLevel[]
                    ).map((lvl) => {
                      const active = (settings.imageCompressLevel ?? 'lossless') === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => updateSettings({ imageCompressLevel: lvl })}
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-medium border transition ${
                            active
                              ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                          }`}
                        >
                          {IMAGE_COMPRESS_PRESETS[lvl].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3.5 border border-slate-200/70 dark:border-slate-700 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-400">本地文件存放位置</span>
                    <div className="flex items-center gap-1.5">
                      {window.electronAPI?.openDataDir && (
                        <button
                          type="button"
                          onClick={() => void window.electronAPI?.openDataDir?.()}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                        >
                          <FolderOpen className="size-3" /> 打开目录
                        </button>
                      )}
                      {window.electronAPI?.changeDataDir && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await window.electronAPI?.changeDataDir?.();
                            if (res?.ok) {
                              await hydrate();
                              flash(`已切换数据存放位置并完成迁移：${res.dir || res.path}`);
                            } else if (res && !res.canceled) {
                              flash(`切换目录失败：${res.error}`);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                        >
                          <FolderInput className="size-3" /> 更改位置
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all">
                    {dataFilePath || '浏览器本地存储 (localStorage)'}
                  </div>
                </div>

                {/* One-Click PC Migration */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5">
                  <div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      换电脑一键迁移打包
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 text-pretty">
                      将全部文档、文件夹、设置与本地图片打包为一个迁移包 (.zip)，在新电脑打开随记即可一键无缝还原。
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {window.electronAPI?.exportMigrationPack && (
                      <button
                        type="button"
                        onClick={async () => {
                          flash('正在打包全部文档与图片，请稍候...');
                          const res = await window.electronAPI?.exportMigrationPack?.();
                          if (res?.ok) flash(`一键换机迁移包已保存至：${res.filePath}`);
                          else if (res && !res.canceled) flash(`打包失败：${res.error}`);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-700 dark:bg-slate-200 text-white dark:text-slate-900 px-3.5 py-2 text-xs font-medium hover:opacity-90"
                      >
                        <Package className="size-3.5" /> 一键打包换机迁移包 (.zip)
                      </button>
                    )}
                    {window.electronAPI?.importMigrationPack && (
                      <button
                        type="button"
                        onClick={async () => {
                          flash('正在解包并恢复全部数据与图片...');
                          const res = await window.electronAPI?.importMigrationPack?.();
                          if (res?.ok) {
                            await hydrate();
                            flash('迁移包还原成功！所有文档与图片已无缝同步');
                          } else if (res && !res.canceled) {
                            flash(`导入失败：${res.error}`);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Upload className="size-3.5" /> 导入迁移包还原
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleBackupAll}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <Download className="size-3.5" /> 导出 JSON 文本备份
                  </button>
                  {window.electronAPI?.createDesktopShortcut && (
                    <button
                      type="button"
                      onClick={handleShortcut}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    >
                      <MonitorDown className="size-3.5" /> 更新桌面快捷方式
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      updateSettings({ onboardingCompleted: false });
                      setSettingsOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <Compass className="size-3.5" /> 重新运行新手偏好向导
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(false);
                      window.setTimeout(() => {
                        window.dispatchEvent(new CustomEvent('suiji:start-interactive-tour'));
                      }, 150);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--ui-accent-text)] hover:opacity-90 transition"
                  >
                    <Compass className="size-3.5" /> 启动实景操作指引
                  </button>
                </div>

                {/* Reset Settings & Factory UI Reset */}
                <div className="rounded-xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 p-3.5 space-y-2.5">
                  <div>
                    <div className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                      重置设置与界面初始化
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      将字体、配色、缩放、快捷键、悬浮位置等所有偏好恢复为出厂默认值（不会删除你的笔记文档）。
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirmDialog({
                          title: '重置全部偏好设置',
                          message: '确定要重置全部偏好设置（字体、配色、缩放、快捷键等）为默认值吗？\n你的笔记文档与文件夹会完整保留。',
                          confirmText: '确认重置',
                          tone: 'danger',
                        });
                        if (!ok) return;
                        try {
                          [
                            'suiji-voice-btn-pos',
                            'suiji-ai-drawer-width',
                            'suiji-ai-input-height',
                            'suiji-voice-proofread',
                          ].forEach((k) => localStorage.removeItem(k));
                        } catch {
                          // ignore
                        }
                        resetSettings();
                        flash('已重置全部偏好设置为出厂默认值（文档已保留）');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                    >
                      <RotateCcw className="size-3.5" /> 重置全部偏好设置
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirmDialog({
                          title: '重置偏好并重新引导',
                          message: '确定要重置偏好并重新进入首次初始化引导界面吗？\n你的笔记文档会保留，仅重置外观与偏好设置。',
                          confirmText: '确认重置',
                          tone: 'warning',
                        });
                        if (!ok) return;
                        try {
                          [
                            'suiji-voice-btn-pos',
                            'suiji-ai-drawer-width',
                            'suiji-ai-input-height',
                            'suiji-voice-proofread',
                            'suiji-asr-engine',
                            'suiji-asr-mic',
                          ].forEach((k) => localStorage.removeItem(k));
                        } catch {
                          // ignore
                        }
                        resetSettings();
                        updateSettings({ onboardingCompleted: false });
                        setSettingsOpen(false);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 text-white px-3 py-1.5 text-xs font-medium hover:bg-rose-700 transition"
                    >
                      <RotateCcw className="size-3.5" /> 重置并重新初始化引导
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'achievements' && (() => {
              const unlockedCount = Object.keys(unlockedAchievements).length;
              const pct = Math.min(100, Math.round((unlockedCount / TOTAL_ACHIEVEMENTS) * 100));
              const filteredAch = ACHIEVEMENTS.filter((a) => {
                const isUn = Boolean(unlockedAchievements[a.id]);
                if (achFilter === 'unlocked') return isUn;
                if (achFilter === 'locked') return !isUn;
                return true;
              });

              const handleRedeem = () => {
                if (!secretInput.trim()) return;
                const res = redeemSecretCode(secretInput);
                if (res === 'cd' || res === 'finale') {
                  setSecretInput('');
                } else {
                  flash('神秘代码未匹配，试试连点 5 次左上角「随记」寻找第 3 重彩蛋线索？');
                }
              };

              const copyAchievementClue = (achId: string, text: string) => {
                try {
                  void navigator.clipboard.writeText(text);
                  setCopiedAchId(achId);
                  flash(`已复制神秘代码「${text}」，直接粘贴到上方输入框即可兑换 CD！`);
                  window.setTimeout(() => {
                    setCopiedAchId((prev) => (prev === achId ? null : prev));
                  }, 2400);
                } catch {
                  // ignore
                }
              };

              return (
                <div className="space-y-4">
                  {/* Secret Code Redemption & Vinyl Turntable Entry (100% Unified Suiji Theme Tokens) */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[var(--ui-sidebar-bg)] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <KeyRound className="size-4 text-[var(--ui-accent-text)]" />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                          {secretCodeUnlocked ? '神秘代码兑换 · 典藏黑胶唱片机' : '神秘代码兑换'}
                        </span>
                      </div>
                      {secretCodeUnlocked && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--ui-accent-text)]">
                          <Disc3 className="size-3" /> 已永久解锁
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={secretInput}
                        onChange={(e) => setSecretInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRedeem();
                        }}
                        placeholder="粘贴或输入第 3 重彩蛋的神秘注音代码…"
                        style={{
                          fontFamily:
                            '"Microsoft JhengHei", "PingFang TC", "PingFang SC", "Microsoft YaHei UI", system-ui, sans-serif',
                        }}
                        className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--app-bg)] dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
                      />
                      <button
                        type="button"
                        onClick={handleRedeem}
                        className="shrink-0 rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] hover:bg-[var(--ui-accent-hover)] text-[var(--ui-accent-text)] px-4 py-2 text-xs font-semibold transition"
                      >
                        兑换解锁
                      </button>
                    </div>

                    {secretCodeUnlocked && (
                      <div className="pt-0.5 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSettingsOpen(false);
                            useWorkspaceStore.getState().setMainView('vinyl');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ui-accent)] text-white hover:brightness-95 px-3.5 py-1.5 text-xs font-semibold shadow-xs transition"
                        >
                          <Disc3 className="size-3.5" /> 进入黑胶唱片工坊
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            openCdPlayer(undefined, unlockedCount >= TOTAL_ACHIEVEMENTS);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] hover:bg-[var(--ui-accent-hover)] text-[var(--ui-accent-text)] px-3 py-1.5 text-xs font-semibold transition"
                        >
                          <Disc3 className="size-3.5" /> 播放《白色毛衣》
                        </button>
                        {(
                          [
                            { id: 'cd_a', label: 'CD I · 山海版' },
                            { id: 'cd_b', label: 'CD II · 摩天轮版' },
                            { id: 'cd_c', label: 'CD III · 爱情彩胶' },
                          ] as const
                        ).map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              openCdPlayer(c.id, false);
                            }}
                            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--app-bg)] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-200 transition"
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Unified Suiji Achievement Progress Card */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[var(--ui-sidebar-bg)] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Trophy className="size-4 text-[var(--ui-accent-text)]" />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                          随记成就图鉴 · {unlockedCount} / {TOTAL_ACHIEVEMENTS} ({pct}%)
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-[11px]">
                        {(
                          [
                            { id: 'all', label: '全部' },
                            { id: 'unlocked', label: '已解锁' },
                            { id: 'locked', label: '未解锁' },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setAchFilter(f.id)}
                            className={`px-2.5 py-0.5 rounded-lg border transition ${
                              achFilter === f.id
                                ? 'bg-[var(--app-bg)] dark:bg-slate-800 border-[var(--ui-accent-border)] text-[var(--ui-accent-text)] font-semibold'
                                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${pct}%`, backgroundColor: 'var(--ui-accent)' }}
                        className="h-full rounded-full transition-all duration-500"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      解锁第 3 重注音彩蛋后，点击或长按下方 #31 成就即可一键复制神秘代码；集齐全部 {TOTAL_ACHIEVEMENTS} 项将触发白金终章黑胶彩蛋。
                    </p>
                  </div>

                  {/* 37 Achievements Grid (Refined Collector Medallion Cards — Desktop, Tablet & Mobile) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {filteredAch.map((ach) => {
                      const unlockedAt = unlockedAchievements[ach.id];
                      const isUn = Boolean(unlockedAt);
                      const canCopy = Boolean(isUn && ach.copyText);
                      const isCopied = copiedAchId === ach.id;

                      return (
                        <div
                          key={ach.id}
                          onClick={() => {
                            if (canCopy && ach.copyText) {
                              copyAchievementClue(ach.id, ach.copyText);
                            }
                          }}
                          onPointerDown={() => {
                            if (canCopy && ach.copyText) {
                              const txt = ach.copyText;
                              longPressTimerRef.current = window.setTimeout(() => {
                                copyAchievementClue(ach.id, txt);
                              }, 420);
                            }
                          }}
                          onPointerUp={() => {
                            if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
                          }}
                          onPointerLeave={() => {
                            if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
                          }}
                          title={canCopy ? '点击或长按即可复制神秘注音代码' : undefined}
                          className={`group relative rounded-2xl border p-3 flex items-start gap-3 transition-all ${
                            canCopy
                              ? 'cursor-pointer hover:border-[var(--ui-accent)] hover:shadow-[0_4px_14px_rgba(15,23,42,0.06)]'
                              : ''
                          } ${
                            isUn
                              ? 'border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-[#212531] shadow-[0_2px_8px_rgba(15,23,42,0.03)]'
                              : 'border-slate-200/65 dark:border-slate-800/80 bg-slate-50/75 dark:bg-slate-900/45'
                          }`}
                        >
                          <div
                            className={`size-10 shrink-0 rounded-xl flex items-center justify-center border transition-transform ${
                              isUn
                                ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent-border)] text-[var(--ui-accent-text)] shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-none'
                                : 'bg-white/80 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700/70 text-slate-400'
                            }`}
                          >
                            <AchievementIcon
                              iconKey={ach.iconKey}
                              locked={!isUn && Boolean(ach.secret)}
                              className="size-[18px]"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums shrink-0 ${
                                    isUn
                                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300'
                                      : 'bg-slate-200/60 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500'
                                  }`}
                                >
                                  #{String(ach.index).padStart(2, '0')}
                                </span>
                                <span
                                  className={`text-[13px] font-semibold truncate ${
                                    isUn
                                      ? 'text-slate-900 dark:text-slate-100'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {ach.title}
                                </span>
                              </span>
                              {canCopy ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ui-accent-text)] shrink-0">
                                  {isCopied ? (
                                    <>
                                      <Check className="size-2.5" /> 已复制
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="size-2.5" /> 复制代码
                                    </>
                                  )}
                                </span>
                              ) : isUn ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ui-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ui-accent-text)] shrink-0">
                                  <span className="size-1.5 rounded-full bg-[var(--ui-accent)]" />
                                  已达成
                                </span>
                              ) : (
                                <span className="rounded-full bg-slate-200/70 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-400 dark:text-slate-500 shrink-0">
                                  未解锁
                                </span>
                              )}
                            </div>
                            <p
                              style={
                                canCopy
                                  ? {
                                      fontFamily:
                                        '"Microsoft JhengHei", "PingFang TC", "PingFang SC", "Microsoft YaHei UI", system-ui, sans-serif',
                                    }
                                  : undefined
                              }
                              className={`text-[11.5px] leading-relaxed line-clamp-2 mt-1.5 ${
                                isUn
                                  ? 'text-slate-600 dark:text-slate-300'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {isUn || !ach.secret
                                ? ach.description
                                : '隐藏彩蛋成就 · 连点随记图标探索即可解锁'}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>

          {notice && (
            <div className="px-6 py-2.5 bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] text-xs font-medium border-t border-[var(--ui-accent-border)]">
              {notice}
            </div>
          )}
        </div>
      </div>
      <ImageLightbox src={previewQrSrc} onClose={() => setPreviewQrSrc(null)} />
    </div>
  );
};
