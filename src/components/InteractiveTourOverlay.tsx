import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  MousePointerClick,
  Sparkles,
  X,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { useDeviceMode } from '../utils/platform';
import { useI18n } from '../utils/i18n';

interface TourStep {
  id: string;
  selector: string;
  title: string;
  actionHint: string;
  description: string;
  keys?: string[];
  /** Clicking the highlighted real UI element will perform it and advance the tour */
  advanceOnTargetClick?: boolean;
  /** Prepare workspace state before measuring the target */
  prepare?: () => void;
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const InteractiveTourOverlay: React.FC = () => {
  const deviceMode = useDeviceMode();
  const isMobile = deviceMode === 'mobile';
  const { t } = useI18n();
  const {
    documents,
    activeDocumentId,
    selectDocument,
    setMainView,
    setViewMode,
    setSidebarOpen,
    setAiAssistantOpen,
  } = useWorkspaceStore();

  const [active, setActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<Rect | null>(null);
  const [cardPos, setCardPos] = useState<{ top: number; left: number }>({ top: 120, left: 120 });
  const cardRef = useRef<HTMLDivElement>(null);

  const ensureEditorOpen = useCallback(() => {
    const activeDoc =
      documents.find((d) => d.id === activeDocumentId && !d.deleted) ||
      documents.find((d) => !d.deleted);
    if (activeDoc) {
      selectDocument(activeDoc.id);
    } else {
      setMainView('editor');
    }
    setViewMode('outline');
  }, [documents, activeDocumentId, selectDocument, setMainView, setViewMode]);

  const steps: TourStep[] = useMemo(() => {
    if (isMobile) {
      return [
        {
          id: 'mobile-create',
          selector: '[data-tour="mobile-create-btn"]',
          title: '1. 点击「+」速建一切',
          actionHint: '点一下高亮的「+」按钮，或点下方下一步',
          description:
            '居中「+」可一键创建大纲笔记、思维导图、文件夹、自由画板、便利贴，也内置「拍照扫描 · 提取文字」。',
          advanceOnTargetClick: true,
          prepare: () => {
            setAiAssistantOpen(false);
            setMainView('home');
          },
        },
        {
          id: 'mobile-home',
          selector: '[data-tour="mobile-home-tab"]',
          title: '2. 首页文档与文件夹管理',
          actionHint: '点击条目右侧「···」可改色、移动或收藏',
          description:
            '所有笔记与文件夹都在这里集中管理；进入文档后，底部工具条支持一键新建、缩进、折叠与语音转文字。',
          prepare: () => {
            setMainView('home');
          },
        },
        {
          id: 'mobile-space',
          selector: '[data-tour="mobile-space-tab"]',
          title: '3. 我的空间与全局设置',
          actionHint: '点击进入空间查看月度足迹与更多工具',
          description:
            '在「空间」里可以查看近 6 个月创作日期点阵、进入项目看板/日历/便利贴墙/模板库，以及调整外观与备份数据。',
          advanceOnTargetClick: true,
          prepare: () => {
            setMainView('home');
          },
        },
      ];
    }

    return [
      {
        id: 'desktop-new-doc',
        selector: '[data-tour="new-doc"]',
        title: '1. 快速新建大纲笔记',
        actionHint: '试着点一下高亮按钮新建笔记，或点「下一步」继续',
        description:
          '点击这里可随时新建一篇大纲笔记；在左侧文件夹上右键可创建子文件夹、改色标注或直接拖入文档归类。',
        keys: ['Ctrl + N'],
        advanceOnTargetClick: true,
        prepare: () => {
          setSidebarOpen(true);
          ensureEditorOpen();
        },
      },
      {
        id: 'desktop-view-switcher',
        selector: '[data-tour="view-switcher"]',
        title: '2. 一份内容，四种视角秒切',
        actionHint: '点击「实时分屏」或「思维导图」试试联动效果',
        description:
          '大纲笔记、左大纲右导图实时分屏、6 套思维导图与真材质自由画板共享同一份数据，任一侧编辑都会毫秒级同步。',
        advanceOnTargetClick: true,
        prepare: () => {
          ensureEditorOpen();
        },
      },
      {
        id: 'desktop-outline',
        selector: '[data-tour="outline-editor"]',
        title: '3. 大纲实操：回车、缩进与斜杠菜单',
        actionHint: '点进任意行试按 Enter 新建、Tab 缩进、输入 / 插块',
        description:
          '像列提纲一样自由思考：Enter 新建同级、Shift+Enter 新建子级、Tab/Shift+Tab 升降级，输入「/」可插入互动表格与独立内嵌导图。',
        keys: ['Enter', 'Tab', 'Ctrl + .', '/'],
        prepare: () => {
          ensureEditorOpen();
        },
      },
      {
        id: 'desktop-ai',
        selector: '[data-tour="ai-assistant"]',
        title: '4. 随记星芒 AI 助手',
        actionHint: '点击展开右侧 AI 抽屉，支持 @ 引用任意笔记',
        description:
          '整理零散想法、润色大纲、把方案一键拆解成看板任务，或拖入多篇文档进行跨文档总结分析。',
        keys: ['Ctrl + Space'],
        advanceOnTargetClick: true,
        prepare: () => {
          ensureEditorOpen();
        },
      },
      {
        id: 'desktop-settings',
        selector: '[data-tour="settings-btn"]',
        title: '5. 个性化外观、快捷键与换机备份',
        actionHint: '随时在这里切换 12 套配色、配置快捷键或重看本指引',
        description:
          '支持自定义全局配色与饱和度、导入背景图、导出完整换机迁移包（.zip）及检查更新。所有偏好修改均支持 Ctrl+Z 撤回。',
        keys: ['Ctrl + ,'],
        prepare: () => {
          setAiAssistantOpen(false);
        },
      },
    ];
  }, [isMobile, ensureEditorOpen, setSidebarOpen, setAiAssistantOpen, setMainView]);

  const currentStep = steps[stepIndex] ?? null;

  const stopTour = useCallback(() => {
    setActive(false);
    setStepIndex(0);
    setTargetRect(null);
  }, []);

  const goNext = useCallback(() => {
    if (stepIndex >= steps.length - 1) {
      stopTour();
    } else {
      setStepIndex((i) => i + 1);
    }
  }, [stepIndex, steps.length, stopTour]);

  const goPrev = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  // Listen for global start event
  useEffect(() => {
    const onStart = () => {
      setStepIndex(0);
      setActive(true);
    };
    window.addEventListener('suiji:start-interactive-tour', onStart);
    return () => window.removeEventListener('suiji:start-interactive-tour', onStart);
  }, []);

  // Prepare view when step changes
  useEffect(() => {
    if (!active || !currentStep) return;
    currentStep.prepare?.();
  }, [active, currentStep]);

  // Measure target rect and keep it synced on resize/scroll/layout changes
  useEffect(() => {
    if (!active || !currentStep) return;

    const measure = () => {
      const el = document.querySelector(currentStep.selector) as HTMLElement | null;
      if (!el) {
        setTargetRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) {
        setTargetRect(null);
        return;
      }
      const pad = 6;
      setTargetRect({
        top: Math.max(4, r.top - pad),
        left: Math.max(4, r.left - pad),
        width: Math.min(window.innerWidth - 8, r.width + pad * 2),
        height: Math.min(window.innerHeight - 8, r.height + pad * 2),
      });
    };

    const t1 = window.setTimeout(measure, 60);
    const t2 = window.setTimeout(measure, 260);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [active, currentStep]);

  // Advance when user clicks the real target element
  useEffect(() => {
    if (!active || !currentStep?.advanceOnTargetClick) return;
    const onClick = (e: MouseEvent) => {
      const el = document.querySelector(currentStep.selector);
      if (el && e.target instanceof Node && el.contains(e.target)) {
        window.setTimeout(() => {
          goNext();
        }, 220);
      }
    };
    window.addEventListener('click', onClick, true);
    return () => window.removeEventListener('click', onClick, true);
  }, [active, currentStep, goNext]);

  // Keyboard navigation (Escape / ArrowRight / ArrowLeft)
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stopTour();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, stopTour]);

  // Position floating tooltip card safely inside viewport
  useLayoutEffect(() => {
    if (!active) return;
    const cardW = cardRef.current?.offsetWidth ?? (isMobile ? Math.min(340, window.innerWidth - 24) : 340);
    const cardH = cardRef.current?.offsetHeight ?? 210;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 14;

    if (!targetRect) {
      setCardPos({
        top: Math.max(margin, Math.round((vh - cardH) / 2)),
        left: Math.max(margin, Math.round((vw - cardW) / 2)),
      });
      return;
    }

    const spaceBelow = vh - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;
    const spaceRight = vw - (targetRect.left + targetRect.width);
    const spaceLeft = targetRect.left;

    let top = targetRect.top + targetRect.height + margin;
    let left = targetRect.left + targetRect.width / 2 - cardW / 2;

    if (spaceBelow >= cardH + margin) {
      top = targetRect.top + targetRect.height + margin;
    } else if (spaceAbove >= cardH + margin) {
      top = targetRect.top - cardH - margin;
    } else if (spaceRight >= cardW + margin) {
      top = targetRect.top + targetRect.height / 2 - cardH / 2;
      left = targetRect.left + targetRect.width + margin;
    } else if (spaceLeft >= cardW + margin) {
      top = targetRect.top + targetRect.height / 2 - cardH / 2;
      left = targetRect.left - cardW - margin;
    } else {
      top = Math.max(margin, Math.round((vh - cardH) / 2));
      left = Math.max(margin, Math.round((vw - cardW) / 2));
    }

    top = Math.max(margin, Math.min(vh - cardH - margin, Math.round(top)));
    left = Math.max(margin, Math.min(vw - cardW - margin, Math.round(left)));
    setCardPos({ top, left });
  }, [active, targetRect, stepIndex, isMobile]);

  if (!active || !currentStep) return null;

  return createPortal(
    <div className="fixed inset-0 z-[1300] pointer-events-none select-none">
      {/* 4-panel dim scrim around the spotlight target so the target itself remains clickable */}
      {targetRect ? (
        <>
          <div
            className="fixed left-0 right-0 top-0 bg-slate-950/50 backdrop-blur-[1px] pointer-events-auto transition-all duration-200"
            style={{ height: targetRect.top }}
            onClick={stopTour}
          />
          <div
            className="fixed left-0 right-0 bottom-0 bg-slate-950/50 backdrop-blur-[1px] pointer-events-auto transition-all duration-200"
            style={{ top: targetRect.top + targetRect.height }}
            onClick={stopTour}
          />
          <div
            className="fixed left-0 bg-slate-950/50 backdrop-blur-[1px] pointer-events-auto transition-all duration-200"
            style={{
              top: targetRect.top,
              height: targetRect.height,
              width: targetRect.left,
            }}
            onClick={stopTour}
          />
          <div
            className="fixed right-0 bg-slate-950/50 backdrop-blur-[1px] pointer-events-auto transition-all duration-200"
            style={{
              top: targetRect.top,
              height: targetRect.height,
              left: targetRect.left + targetRect.width,
            }}
            onClick={stopTour}
          />

          {/* Glowing accent ring around the real UI element */}
          <div
            className="fixed rounded-xl border-2 border-[var(--ui-accent)] shadow-[0_0_0_4px_rgba(99,125,150,0.22)] pointer-events-none transition-all duration-200"
            style={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
            }}
          >
            <span className="absolute -inset-1 rounded-xl border border-[var(--ui-accent)]/60 animate-ping opacity-40" />
          </div>
        </>
      ) : (
        <div
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px] pointer-events-auto"
          onClick={stopTour}
        />
      )}

      {/* Floating Coach-Mark Card */}
      <div
        ref={cardRef}
        style={{ top: cardPos.top, left: cardPos.left }}
        className="fixed pointer-events-auto w-[min(344px,calc(100vw-24px))] rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-2xl p-4 text-slate-900 dark:text-slate-100 transition-all duration-200"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="size-7 rounded-lg bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] flex items-center justify-center shrink-0">
              <Compass className="size-3.5 text-[var(--ui-accent-text)]" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ui-accent-text)]">
                {t('tour.badge')} · {stepIndex + 1} / {steps.length}
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 leading-snug truncate">
                {currentStep.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={stopTour}
            title="退出指引 (Esc)"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Action callout pill */}
        <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ui-accent-text)]">
          {currentStep.advanceOnTargetClick ? (
            <MousePointerClick className="size-3.5 shrink-0" />
          ) : (
            <Sparkles className="size-3.5 shrink-0" />
          )}
          <span>{currentStep.actionHint}</span>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {currentStep.description}
        </p>

        {currentStep.keys && currentStep.keys.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {currentStep.keys.map((k) => (
              <kbd
                key={k}
                className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[10px] font-semibold text-slate-700 dark:text-slate-200"
              >
                {k}
              </kbd>
            ))}
          </div>
        )}

        {/* Progress dots + controls */}
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {steps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`第 ${idx + 1} 步`}
                onClick={() => setStepIndex(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex
                    ? 'w-5 bg-[var(--ui-accent)]'
                    : idx < stepIndex
                      ? 'w-2 bg-slate-400 dark:bg-slate-500'
                      : 'w-1.5 bg-slate-200 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={goPrev}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <ArrowLeft className="size-3" /> {t('common.prev')}
              </button>
            )}
            <button
              type="button"
              onClick={goNext}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent)] text-white px-3 py-1.5 text-xs font-semibold hover:opacity-90 transition shadow-xs"
            >
              {stepIndex >= steps.length - 1 ? (
                <>
                  <Check className="size-3.5" /> {t('common.done')}
                </>
              ) : (
                <>
                  {t('common.next')} <ArrowRight className="size-3" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
