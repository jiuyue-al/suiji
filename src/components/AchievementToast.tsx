import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Trophy } from 'lucide-react';
import {
  ACHIEVEMENTS,
  AchievementDef,
  TOTAL_ACHIEVEMENTS,
  playAchievementChime,
} from '../data/achievements';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { AchievementIcon } from './AchievementIcon';
import { useDeviceMode } from '../utils/platform';

/**
 * Steam-inspired bottom-right slide-in achievement toast, unified 100% with
 * 「随记」's semantic theme variables (--app-bg, --ui-sidebar-bg, --ui-accent*)
 * and low-saturation Morandi accents across both Light and Dark modes.
 */
const RARITY_ACCENT: Record<
  AchievementDef['rarity'],
  { label: string; dot: string }
> = {
  common: { label: '解锁成就', dot: 'var(--ui-accent)' },
  rare: { label: '稀有成就', dot: '#7fa68f' },
  epic: { label: '珍藏成就', dot: '#c48686' },
  legendary: { label: '传奇成就', dot: '#cbb474' },
};

export const AchievementToast: React.FC = () => {
  const {
    achievementQueue,
    shiftAchievementToast,
    unlockedAchievements,
    setSettingsOpen,
  } = useWorkspaceStore();

  const deviceMode = useDeviceMode();
  const isMobile = deviceMode === 'mobile';
  const isTablet = deviceMode === 'tablet';

  const [current, setCurrent] = useState<AchievementDef | null>(null);
  const [exiting, setExiting] = useState(false);

  const currentId = achievementQueue[0] ?? null;

  useEffect(() => {
    if (!currentId) {
      setCurrent(null);
      return;
    }
    const def = ACHIEVEMENTS.find((a) => a.id === currentId);
    if (!def) {
      shiftAchievementToast();
      return;
    }
    setExiting(false);
    setCurrent(def);
    playAchievementChime(def.rarity);

    const exitTimer = window.setTimeout(() => {
      setExiting(true);
    }, 3900);
    const nextTimer = window.setTimeout(() => {
      shiftAchievementToast();
    }, 4250);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(nextTimer);
    };
  }, [currentId, shiftAchievementToast]);

  if (!current) return null;

  const meta = RARITY_ACCENT[current.rarity];
  const unlockedCount = Object.keys(unlockedAchievements).length;
  const pct = Math.min(100, Math.round((unlockedCount / TOTAL_ACHIEVEMENTS) * 100));

  const containerStyle: React.CSSProperties | undefined = isMobile
    ? { top: 'calc(env(safe-area-inset-top, 0px) + 12px)' }
    : isTablet
    ? { top: 'calc(env(safe-area-inset-top, 0px) + 56px)' }
    : undefined;

  const containerPosClass = isMobile
    ? 'left-1/2 -translate-x-1/2'
    : isTablet
    ? 'right-4'
    : 'right-5 bottom-5';

  const cardSizeClass = isMobile
    ? 'w-[min(292px,calc(100vw-24px))] rounded-2xl'
    : isTablet
    ? 'w-[296px] max-w-[85vw] rounded-2xl'
    : 'w-[336px] max-w-[90vw] rounded-2xl';

  return createPortal(
    <div
      style={containerStyle}
      className={`fixed ${containerPosClass} z-[1450] pointer-events-none select-none`}
    >
      <div
        onClick={() => {
          window.dispatchEvent(new CustomEvent('suiji:open-achievements-tab'));
          setSettingsOpen(true);
          shiftAchievementToast();
        }}
        title="点击打开「偏好设置 → 成就与典藏」查看或复制线索"
        style={{ backgroundColor: 'var(--app-bg)' }}
        className={`pointer-events-auto cursor-pointer relative ${cardSizeClass} border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#222631] text-slate-900 dark:text-slate-100 shadow-[0_14px_38px_rgba(15,23,42,0.14)] dark:shadow-[0_16px_42px_rgba(0,0,0,0.58)] overflow-hidden ${
          exiting ? 'suiji-steam-out' : 'suiji-steam-in'
        }`}
      >
        {/* Subtle 2px top Morandi/Theme accent line */}
        <div
          style={{ backgroundColor: meta.dot }}
          className="h-[2px] w-full opacity-85"
        />

        <div className={isMobile ? 'p-2.5 flex items-center gap-2.5' : isTablet ? 'p-3 flex items-center gap-2.5' : 'p-3.5 flex items-center gap-3'}>
          {/* Unified Vector Emblem Box */}
          <div
            className={`relative ${
              isMobile ? 'size-9 rounded-lg' : isTablet ? 'size-10 rounded-xl' : 'size-11 rounded-xl'
            } shrink-0 bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] text-[var(--ui-accent-text)] flex items-center justify-center overflow-hidden`}
          >
            <div className="suiji-shimmer-sweep pointer-events-none absolute inset-0" />
            <AchievementIcon
              iconKey={current.iconKey}
              className={`${isMobile ? 'size-4' : 'size-5'} relative z-10`}
            />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-[var(--ui-accent-text)]">
                <Trophy className="size-3" />
                {meta.label}
              </span>
              <span className="text-[10px] font-mono tabular-nums text-slate-400">
                {unlockedCount} / {TOTAL_ACHIEVEMENTS}
              </span>
            </div>

            <div className={`mt-0.5 ${isMobile ? 'text-[11.5px]' : 'text-xs'} font-bold text-slate-900 dark:text-slate-100 truncate`}>
              {current.title}
            </div>
            <div className={`mt-0.5 ${isMobile ? 'text-[10.5px]' : 'text-[11px]'} text-slate-500 dark:text-slate-400 truncate`}>
              {current.description}
            </div>
          </div>
        </div>

        {/* Bottom Progress Hairline */}
        <div className={`${isMobile ? 'h-[3px]' : 'h-1'} w-full bg-slate-100 dark:bg-slate-800`}>
          <div
            style={{ width: `${pct}%`, backgroundColor: meta.dot }}
            className="h-full transition-all duration-500 opacity-80"
          />
        </div>
      </div>
    </div>,
    document.body
  );
};
