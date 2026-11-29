import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  Star,
  Trash2,
  Settings,
  Trophy,
  Info,
  Kanban,
  StickyNote,
  Network,
  LayoutTemplate,
  Sparkles,
  Sun,
  Moon,
  HardDrive,
  Disc3,
  Cloud,
  CloudRain,
  CloudSnow,
  CloudSun,
  CloudLightning,
  CloudFog,
  RefreshCw,
  CalendarDays,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { TOTAL_ACHIEVEMENTS } from '../data/achievements';
import { countStats } from '../utils/tree';
import { UI_THEME_PALETTES } from '../utils/colors';
import { getChineseDayMeta } from '../utils/chineseCalendar';

function formatWordCount(count: number): string {
  if (count >= 10000) return `${(count / 10000).toFixed(1)}w`;
  return String(count);
}

interface WeatherState {
  temp: number;
  code: number;
  updatedAt: number;
  source: 'gps' | 'default';
}

const WEATHER_CACHE_KEY = 'suiji-mobile-weather-v1';

function describeWeatherCode(code: number): { label: string; kind: 'sun' | 'partly' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm' } {
  if (code === 0) return { label: '晴', kind: 'sun' };
  if (code <= 2) return { label: '晴间多云', kind: 'partly' };
  if (code === 3) return { label: '阴', kind: 'cloud' };
  if (code === 45 || code === 48) return { label: '有雾', kind: 'fog' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { label: '有雨', kind: 'rain' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: '有雪', kind: 'snow' };
  if (code >= 95) return { label: '雷雨', kind: 'storm' };
  return { label: '多云', kind: 'partly' };
}

const WeatherGlyph: React.FC<{ kind: ReturnType<typeof describeWeatherCode>['kind']; className?: string }> = ({
  kind,
  className = 'size-5',
}) => {
  if (kind === 'sun') return <Sun className={`${className} text-amber-400`} />;
  if (kind === 'partly') return <CloudSun className={`${className} text-amber-400`} />;
  if (kind === 'rain') return <CloudRain className={`${className} text-sky-500`} />;
  if (kind === 'snow') return <CloudSnow className={`${className} text-sky-300`} />;
  if (kind === 'storm') return <CloudLightning className={`${className} text-indigo-400`} />;
  if (kind === 'fog') return <CloudFog className={`${className} text-slate-400`} />;
  return <Cloud className={`${className} text-slate-400`} />;
};

export const MobileProfileView: React.FC = () => {
  const {
    documents,
    folders,
    stickyNotes,
    unlockedAchievements,
    secretCodeUnlocked,
    settings,
    updateSettings,
    theme,
    toggleTheme,
    setMainView,
    updateViewMemory,
    setSidebarFilter,
    setSettingsOpen,
    openCdPlayer,
  } = useWorkspaceStore();

  const [weather, setWeather] = useState<WeatherState | null>(() => {
    try {
      const raw = localStorage.getItem(WEATHER_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WeatherState;
        if (typeof parsed.temp === 'number' && typeof parsed.code === 'number') return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [weatherLoading, setWeatherLoading] = useState(false);

  const fetchLocalWeather = (force = false) => {
    if (!force && weather && Date.now() - weather.updatedAt < 30 * 60 * 1000) return;
    setWeatherLoading(true);

    const loadCoords = async (lat: number, lon: number, source: 'gps' | 'default') => {
      try {
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&current=temperature_2m,weather_code&timezone=auto`
        );
        if (!res.ok) throw new Error('weather fetch failed');
        const json = await res.json();
        const cur = json?.current;
        if (typeof cur?.temperature_2m === 'number') {
          const next: WeatherState = {
            temp: Math.round(cur.temperature_2m),
            code: Number(cur.weather_code ?? 0),
            updatedAt: Date.now(),
            source,
          };
          setWeather(next);
          try {
            localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
        }
      } catch {
        // Offline or blocked -> keep graceful date-only view
      } finally {
        setWeatherLoading(false);
      }
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => void loadCoords(pos.coords.latitude, pos.coords.longitude, 'gps'),
        () => void loadCoords(31.23, 121.47, 'default'),
        { timeout: 4500, maximumAge: 15 * 60 * 1000 }
      );
    } else {
      void loadCoords(31.23, 121.47, 'default');
    }
  };

  useEffect(() => {
    fetchLocalWeather(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const todayMeta = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    const weekNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const cn = getChineseDayMeta(y, m, d);
    return {
      dateLabel: `${m}月${d}日`,
      weekday: weekNames[now.getDay()],
      year: y,
      cn,
    };
  }, []);

  const stats = useMemo(() => {
    const activeDocs = documents.filter((d) => !d.deleted);
    const trashedDocs = documents.filter((d) => d.deleted);
    const starredDocs = activeDocs.filter((d) => d.starred);

    let totalWords = 0;
    let earliestTs = Date.now();
    const dayActivity = new Map<string, number>();

    for (const doc of activeDocs) {
      totalWords += countStats(doc.nodes).wordCount;
      if (doc.createdAt < earliestTs) earliestTs = doc.createdAt;
      const d = new Date(doc.updatedAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      dayActivity.set(key, (dayActivity.get(key) ?? 0) + 1);
    }

    const daysUsed = Math.max(1, Math.floor((Date.now() - earliestTs) / 86400000) + 1);

    // Build 5-week (35-day) activity heatmap dots
    const heatmap: number[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = 34; i >= 0; i--) {
      const dt = new Date(today.getTime() - i * 86400000);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      heatmap.push(dayActivity.get(key) ?? 0);
    }

    return {
      docCount: activeDocs.length,
      folderCount: folders.length,
      starredCount: starredDocs.length,
      trashCount: trashedDocs.length,
      stickyCount: stickyNotes.length,
      totalWords,
      daysUsed,
      heatmap,
      unlockedCount: Object.keys(unlockedAchievements).length,
    };
  }, [documents, folders, stickyNotes, unlockedAchievements]);

  const openSettingsTab = (tabEvent?: string) => {
    if (tabEvent) window.dispatchEvent(new CustomEvent(tabEvent));
    setSettingsOpen(true);
  };

  const weatherDesc = weather ? describeWeatherCode(weather.code) : null;

  return (
    <div className="flex-1 min-w-0 h-full overflow-y-auto bg-slate-50/80 dark:bg-slate-950/90">
      <div className="max-w-lg mx-auto px-4 pt-4 pb-28 space-y-3.5">
        {/* Top Metrics Strip */}
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-card-in rounded-3xl bg-[var(--app-bg)] border border-slate-200/70 dark:border-slate-800 px-4 py-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)]"
        >
          <div className="text-center text-[11px] text-slate-400 mb-3 tracking-wide">
            随记 · 本地知识空间
          </div>
          <div className="grid grid-cols-3 divide-x divide-slate-100 dark:divide-slate-800 text-center">
            <div>
              <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
                {stats.daysUsed}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">相伴天数</div>
            </div>
            <div>
              <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
                {stats.docCount}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">文档篇数</div>
            </div>
            <div>
              <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
                {formatWordCount(stats.totalWords)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">累计字数</div>
            </div>
          </div>
        </div>

        {/* Today's Live Calendar + Weather + 35-Day Activity Dots Card */}
        <div
          style={{ animationDelay: '55ms' }}
          className="animate-card-in rounded-3xl bg-[var(--app-bg)] border border-slate-200/70 dark:border-slate-800 p-4 flex items-center justify-between gap-3 shadow-[0_2px_12px_rgba(15,23,42,0.03)]"
        >
          <div className="min-w-0 flex-1 space-y-2">
            {/* Local Date + Lunar Calendar (tap to jump to Calendar view!) */}
            <button
              type="button"
              onClick={() => {
                updateViewMemory({ kanbanSubView: 'calendar' });
                setMainView('kanban');
              }}
              className="mobile-spring-btn text-left block w-full group"
            >
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <CalendarDays className="size-3.5 text-[var(--ui-accent)]" />
                <span>
                  {todayMeta.year}年 · {todayMeta.weekday}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {todayMeta.dateLabel}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    todayMeta.cn.badgeType === 'festival'
                      ? 'bg-rose-100/80 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300'
                      : todayMeta.cn.badgeType === 'term'
                      ? 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                  }`}
                >
                  {todayMeta.cn.festival || todayMeta.cn.solarTerm || `农历${todayMeta.cn.lunarText}`}
                </span>
              </div>
            </button>

            {/* Live Local Weather Strip */}
            <div className="flex items-center gap-2 pt-0.5">
              {weather && weatherDesc ? (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100/85 dark:bg-slate-800/80 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200">
                  <WeatherGlyph kind={weatherDesc.kind} className="size-3.5" />
                  <span className="font-semibold tabular-nums">{weather.temp}°C</span>
                  <span className="text-slate-500 dark:text-slate-400">{weatherDesc.label}</span>
                </div>
              ) : (
                <span className="text-[11px] text-slate-400">
                  {weatherLoading ? '正在获取本地天气...' : '本地离线模式'}
                </span>
              )}
              <button
                type="button"
                aria-label="刷新本地天气"
                onClick={() => fetchLocalWeather(true)}
                className="mobile-spring-btn p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <RefreshCw className={`size-3 ${weatherLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 shrink-0">
            {stats.heatmap.map((cnt, idx) => (
              <span
                key={idx}
                className="size-2.5 rounded-full transition"
                style={{
                  backgroundColor: cnt > 0 ? 'var(--ui-accent)' : undefined,
                  opacity: cnt === 0 ? 1 : cnt >= 3 ? 1 : cnt === 2 ? 0.65 : 0.38,
                }}
              >
                {cnt === 0 && (
                  <span className="block size-2.5 rounded-full bg-slate-200/70 dark:bg-slate-800" />
                )}
              </span>
            ))}
          </div>
        </div>

        {/* Quick Settings Card (1-Tap Theme, Palette, Font Size, Nav Style) */}
        <div
          style={{ animationDelay: '105ms' }}
          className="animate-card-in rounded-3xl bg-[var(--app-bg)] border border-slate-200/70 dark:border-slate-800 p-4 space-y-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.03)]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">快捷设置</span>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="text-[11px] font-medium text-[var(--ui-accent-text)] hover:underline"
            >
              全部设置 →
            </button>
          </div>

          {/* Dark/Light + Nav Style */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={toggleTheme}
              className="mobile-spring-btn flex items-center justify-between rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 px-3 py-2.5"
            >
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {theme === 'dark' ? '深色模式' : '浅色模式'}
              </span>
              {theme === 'dark' ? (
                <Sun className="size-4 text-amber-400" />
              ) : (
                <Moon className="size-4 text-slate-500" />
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                updateSettings({
                  mobileNavStyle: (settings.mobileNavStyle ?? 'floating') === 'floating' ? 'docked' : 'floating',
                })
              }
              className="mobile-spring-btn flex items-center justify-between rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 px-3 py-2.5"
            >
              <span className="font-medium text-slate-700 dark:text-slate-200">底栏风格</span>
              <span className="text-[11px] font-semibold text-[var(--ui-accent-text)]">
                {(settings.mobileNavStyle ?? 'floating') === 'floating' ? '悬浮胶囊' : '贴底通栏'}
              </span>
            </button>
          </div>

          {/* Font Size Quick Stepper */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 px-3 py-2 text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-200">正文字号</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateSettings({ fontSize: Math.max(13, (settings.fontSize || 15) - 1) })}
                className="mobile-spring-btn h-7 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200"
              >
                A-
              </button>
              <span className="w-10 text-center tabular-nums font-semibold text-[var(--ui-accent-text)]">
                {settings.fontSize || 15}px
              </span>
              <button
                type="button"
                onClick={() => updateSettings({ fontSize: Math.min(22, (settings.fontSize || 15) + 1) })}
                className="mobile-spring-btn h-7 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200"
              >
                A+
              </button>
            </div>
          </div>

          {/* Theme Palette Swatches */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-0.5">
            {UI_THEME_PALETTES.map((p) => {
              const active = (settings.uiPalette || 'slate-blue') === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => updateSettings({ uiPalette: p.id })}
                  className={`mobile-spring-btn shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 border text-[11px] font-medium ${
                    active
                      ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                      : 'border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span className="size-3 rounded-full" style={{ backgroundColor: p.accent }} />
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Group 1: Creative Workspaces */}
        <div
          style={{ animationDelay: '155ms' }}
          className="animate-card-in rounded-3xl bg-[var(--app-bg)] border border-slate-200/70 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden shadow-[0_2px_12px_rgba(15,23,42,0.03)]"
        >
          {[
            { icon: Kanban, label: '项目看板与排期', action: () => setMainView('kanban') },
            { icon: StickyNote, label: '灵感便利贴墙', badge: stats.stickyCount > 0 ? String(stats.stickyCount) : undefined, action: () => setMainView('notes') },
            { icon: Network, label: '知识关系图谱', action: () => setMainView('graph') },
            { icon: LayoutTemplate, label: '模板中心', action: () => setMainView('templates') },
            { icon: Sparkles, label: 'AI 智能创作', action: () => setMainView('ai-create') },
          ].map((row) => {
            const Icon = row.icon;
            return (
              <button
                key={row.label}
                type="button"
                onClick={row.action}
                className="w-full flex items-center justify-between px-4 py-3.5 text-sm text-slate-800 dark:text-slate-100 active:bg-slate-50 dark:active:bg-slate-800/60 transition"
              >
                <span className="flex items-center gap-3">
                  <Icon className="size-[18px] text-slate-500 dark:text-slate-400" />
                  <span className="font-medium">{row.label}</span>
                </span>
                <span className="flex items-center gap-1.5 text-xs text-slate-400">
                  {row.badge && <span>{row.badge}</span>}
                  <ChevronRight className="size-4" />
                </span>
              </button>
            );
          })}
        </div>

        {/* Group 2: Favorites, Achievements & Trash */}
        <div
          style={{ animationDelay: '205ms' }}
          className="animate-card-in rounded-3xl bg-[var(--app-bg)] border border-slate-200/70 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden shadow-[0_2px_12px_rgba(15,23,42,0.03)]"
        >
          <button
            type="button"
            onClick={() => {
              setSidebarFilter('starred');
              setMainView('home');
            }}
            className="w-full flex items-center justify-between px-4 py-3.5 text-sm text-slate-800 dark:text-slate-100 active:bg-slate-50 dark:active:bg-slate-800/60 transition"
          >
            <span className="flex items-center gap-3">
              <Star className="size-[18px] text-slate-500 dark:text-slate-400" />
              <span className="font-medium">我的星标收藏</span>
            </span>
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <span>{stats.starredCount} 篇</span>
              <ChevronRight className="size-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => openSettingsTab('suiji:open-achievements-tab')}
            className="w-full flex items-center justify-between px-4 py-3.5 text-sm text-slate-800 dark:text-slate-100 active:bg-slate-50 dark:active:bg-slate-800/60 transition"
          >
            <span className="flex items-center gap-3">
              <Trophy className="size-[18px] text-slate-500 dark:text-slate-400" />
              <span className="font-medium">成就图鉴与典藏</span>
            </span>
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <span>
                {stats.unlockedCount}/{TOTAL_ACHIEVEMENTS}
              </span>
              <ChevronRight className="size-4" />
            </span>
          </button>

          {secretCodeUnlocked && (
            <button
              type="button"
              onClick={() => openCdPlayer('cd_a')}
              className="w-full flex items-center justify-between px-4 py-3.5 text-sm text-slate-800 dark:text-slate-100 active:bg-slate-50 dark:active:bg-slate-800/60 transition"
            >
              <span className="flex items-center gap-3">
                <Disc3 className="size-[18px] text-slate-500 dark:text-slate-400" />
                <span className="font-medium">黑胶典藏唱片机</span>
              </span>
              <ChevronRight className="size-4 text-slate-400" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setSidebarFilter('trash');
              setMainView('home');
            }}
            className="w-full flex items-center justify-between px-4 py-3.5 text-sm text-slate-800 dark:text-slate-100 active:bg-slate-50 dark:active:bg-slate-800/60 transition"
          >
            <span className="flex items-center gap-3">
              <Trash2 className="size-[18px] text-slate-500 dark:text-slate-400" />
              <span className="font-medium">回收站</span>
            </span>
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <span>{stats.trashCount > 0 ? `${stats.trashCount} 篇` : '空'}</span>
              <ChevronRight className="size-4" />
            </span>
          </button>
        </div>

        {/* Group 3: System & About */}
        <div
          style={{ animationDelay: '250ms' }}
          className="animate-card-in rounded-3xl bg-[var(--app-bg)] border border-slate-200/70 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden shadow-[0_2px_12px_rgba(15,23,42,0.03)]"
        >
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full flex items-center justify-between px-4 py-3.5 text-sm text-slate-800 dark:text-slate-100 active:bg-slate-50 dark:active:bg-slate-800/60 transition"
          >
            <span className="flex items-center gap-3">
              <Settings className="size-[18px] text-slate-500 dark:text-slate-400" />
              <span className="font-medium">通用与偏好设置</span>
            </span>
            <ChevronRight className="size-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => openSettingsTab('suiji:open-data-tab')}
            className="w-full flex items-center justify-between px-4 py-3.5 text-sm text-slate-800 dark:text-slate-100 active:bg-slate-50 dark:active:bg-slate-800/60 transition"
          >
            <span className="flex items-center gap-3">
              <HardDrive className="size-[18px] text-slate-500 dark:text-slate-400" />
              <span className="font-medium">本地数据与备份导出</span>
            </span>
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <span>纯本地存储</span>
              <ChevronRight className="size-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => openSettingsTab('suiji:open-about-tab')}
            className="w-full flex items-center justify-between px-4 py-3.5 text-sm text-slate-800 dark:text-slate-100 active:bg-slate-50 dark:active:bg-slate-800/60 transition"
          >
            <span className="flex items-center gap-3">
              <Info className="size-[18px] text-slate-500 dark:text-slate-400" />
              <span className="font-medium">关于随记 · GitHub</span>
            </span>
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <span>v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : ''}</span>
              <ChevronRight className="size-4" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
