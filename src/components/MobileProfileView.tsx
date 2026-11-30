import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronRight,
  ChevronLeft,
  ChevronUp,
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
  MessageSquareHeart,
  X,
  Share2,
  Download,
  Copy,
  Check,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { TOTAL_ACHIEVEMENTS } from '../data/achievements';
import { countStats } from '../utils/tree';
import { UI_THEME_PALETTES } from '../utils/colors';
import { getChineseDayMeta } from '../utils/chineseCalendar';
import { CloverAIIcon } from './CloverAIIcon';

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
    updateBadgeVisible,
    availableUpdate,
    openCdPlayer,
    selectDocument,
    createDocument,
  } = useWorkspaceStore();

  const monthSwipeStartXRef = useRef<number | null>(null);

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
    const daysInMonth = new Date(y, m, 0).getDate();
    const weekNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const cn = getChineseDayMeta(y, m, d);
    return {
      dateLabel: `${m}月${d}日`,
      weekday: weekNames[now.getDay()],
      year: y,
      month: m,
      day: d,
      daysInMonth,
      cn,
    };
  }, []);

  const stats = useMemo(() => {
    const activeDocs = documents.filter((d) => !d.deleted);
    const trashedDocs = documents.filter((d) => d.deleted);
    const starredDocs = activeDocs.filter((d) => d.starred);

    let totalWords = 0;
    let earliestTs = Date.now();
    const dayKey = (y: number, m: number, d: number) => `${y}-${m}-${d}`;
    const dayDocsMap = new Map<string, typeof activeDocs>();
    const dayActivityMap = new Map<string, number>();

    const markActivity = (ts: number, doc?: (typeof activeDocs)[number]) => {
      if (!ts || !Number.isFinite(ts)) return;
      const dt = new Date(ts);
      const k = dayKey(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
      dayActivityMap.set(k, (dayActivityMap.get(k) ?? 0) + 1);
      if (doc) {
        const list = dayDocsMap.get(k) ?? [];
        if (!list.some((x) => x.id === doc.id)) {
          list.push(doc);
          dayDocsMap.set(k, list);
        }
      }
    };

    for (const doc of activeDocs) {
      totalWords += countStats(doc.nodes).wordCount;
      if (doc.createdAt < earliestTs) earliestTs = doc.createdAt;
      markActivity(doc.updatedAt, doc);
      markActivity(doc.createdAt, doc);
    }
    for (const sn of stickyNotes) {
      if (sn.createdAt < earliestTs) earliestTs = sn.createdAt;
      markActivity(sn.updatedAt || sn.createdAt);
    }

    const daysUsed = Math.max(1, Math.floor((Date.now() - earliestTs) / 86400000) + 1);

    // Build last 6 months (oldest -> current month) for multi-month usage overview & share card
    const recentMonths = Array.from({ length: 6 }, (_, offsetIdx) => {
      const shift = 5 - offsetIdx;
      const targetDate = new Date(todayMeta.year, todayMeta.month - 1 - shift, 1);
      const y = targetDate.getFullYear();
      const m = targetDate.getMonth() + 1;
      const totalDays = new Date(y, m, 0).getDate();
      const isCurrentMonth = y === todayMeta.year && m === todayMeta.month;

      let activeDaysCount = 0;
      let longestStreak = 0;
      let curStreak = 0;
      const monthUniqueDocs = new Map<string, (typeof activeDocs)[number]>();

      const days = Array.from({ length: totalDays }, (_, i) => {
        const dayNum = i + 1;
        const k = dayKey(y, m, dayNum);
        const docs = dayDocsMap.get(k) ?? [];
        const activityCount = dayActivityMap.get(k) ?? 0;
        const isToday = isCurrentMonth && dayNum === todayMeta.day;
        const isFuture = isCurrentMonth && dayNum > todayMeta.day;
        const isPast = !isToday && !isFuture;

        if (activityCount > 0 && !isFuture) {
          activeDaysCount++;
          curStreak++;
          if (curStreak > longestStreak) longestStreak = curStreak;
          docs.forEach((d) => monthUniqueDocs.set(d.id, d));
        } else {
          curStreak = 0;
        }

        return {
          dayNum,
          docs,
          activityCount,
          isPast,
          isToday,
          isFuture,
        };
      });

      let monthWords = 0;
      monthUniqueDocs.forEach((d) => {
        monthWords += countStats(d.nodes).wordCount;
      });

      return {
        key: `${y}-${m}`,
        year: y,
        month: m,
        label: `${m}月`,
        fullLabel: `${y}年${m}月`,
        totalDays,
        activeDaysCount,
        longestStreak,
        docCount: monthUniqueDocs.size,
        monthWords,
        isCurrentMonth,
        days,
      };
    });

    const currentMonthStats = recentMonths[recentMonths.length - 1];

    return {
      docCount: activeDocs.length,
      folderCount: folders.length,
      starredCount: starredDocs.length,
      trashCount: trashedDocs.length,
      stickyCount: stickyNotes.length,
      totalWords,
      daysUsed,
      monthDays: currentMonthStats.days,
      currentMonthActiveDays: currentMonthStats.activeDaysCount,
      recentMonths,
      unlockedCount: Object.keys(unlockedAchievements).length,
    };
  }, [documents, folders, stickyNotes, unlockedAchievements, todayMeta]);

  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [activityMonthIdx, setActivityMonthIdx] = useState(5); // default to current month (last item of 6)
  const [modalSelectedDay, setModalSelectedDay] = useState<number | null>(null);
  const [shareCardUrl, setShareCardUrl] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const swipeStartYRef = useRef<number | null>(null);
  const [swipePullPx, setSwipePullPx] = useState(0);

  const generateShareCard = (monthIndex = activityMonthIdx) => {
    const mStat = stats.recentMonths[monthIndex] ?? stats.recentMonths[stats.recentMonths.length - 1];
    const ratio = 2;
    const W = 420;
    const H = 600;
    const canvas = document.createElement('canvas');
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(ratio, ratio);

    const isDark = theme === 'dark';
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--ui-accent').trim() || '#637d96';
    const bg = isDark ? '#1c2028' : '#faf9f7';
    const cardBg = isDark ? '#252a35' : '#ffffff';
    const border = isDark ? '#353b48' : '#e5e7eb';
    const ink = isDark ? '#f1f5f9' : '#1e293b';
    const subInk = isDark ? '#94a3b8' : '#64748b';

    // Outer background
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Inner rounded card
    const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    drawRoundRect(20, 20, W - 40, H - 40, 26);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Top subtle accent bar
    drawRoundRect(44, 42, 36, 5, 2.5);
    ctx.fillStyle = accent;
    ctx.fill();

    // Header text
    ctx.fillStyle = subInk;
    ctx.font = '600 12px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('随记 · 创作时间印记', 44, 70);

    ctx.fillStyle = ink;
    ctx.font = '700 26px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(mStat.fullLabel, 44, 104);

    ctx.fillStyle = subInk;
    ctx.font = '400 12px "PingFang SC", "Microsoft YaHei", sans-serif';
    const subLine = mStat.isCurrentMonth
      ? `本月第 ${todayMeta.day} / ${mStat.totalDays} 天 · 农历${todayMeta.cn.lunarText}`
      : `共 ${mStat.totalDays} 天 · 活跃记录 ${mStat.activeDaysCount} 天`;
    ctx.fillText(subLine, 44, 126);

    // Dot matrix box
    drawRoundRect(44, 148, W - 88, 210, 18);
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.03)' : '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();

    const cols = 7;
    const cellGapX = 42;
    const cellGapY = 34;
    const startX = 76;
    const startY = 180;
    mStat.days.forEach((d, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = startX + col * cellGapX;
      const cy = startY + row * cellGapY;

      if (d.isToday) {
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.2;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.beginPath();
      ctx.arc(cx, cy, d.isToday ? 7.5 : d.activityCount > 0 ? 7 : 5.5, 0, Math.PI * 2);
      if (d.isFuture) {
        ctx.fillStyle = isDark ? '#334155' : '#e2e8f0';
        ctx.globalAlpha = 0.7;
      } else {
        ctx.fillStyle = accent;
        ctx.globalAlpha = d.isToday ? 1 : d.activityCount >= 2 ? 0.92 : d.activityCount === 1 ? 0.62 : 0.2;
      }
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    // Legend row
    ctx.font = '400 11px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = subInk;
    ctx.fillText('● 有记录', 56, 342);
    ctx.fillText('◉ 今日', 132, 342);
    ctx.fillText(`记录率 ${Math.round((mStat.activeDaysCount / Math.max(1, mStat.isCurrentMonth ? todayMeta.day : mStat.totalDays)) * 100)}%`, 268, 342);

    // 3 Metrics row
    const metrics = [
      { val: `${mStat.activeDaysCount}`, label: '活跃记录天数' },
      { val: `${mStat.docCount}`, label: '当月创作篇数' },
      { val: formatWordCount(mStat.monthWords), label: '当月记录字数' },
    ];
    metrics.forEach((m, i) => {
      const bx = 44 + i * 114;
      drawRoundRect(bx, 376, 104, 72, 14);
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc';
      ctx.fill();
      ctx.fillStyle = ink;
      ctx.font = '700 20px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(m.val, bx + 52, 408);
      ctx.fillStyle = subInk;
      ctx.font = '400 10.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(m.label, bx + 52, 432);
    });
    ctx.textAlign = 'left';

    // Footer motto & brand
    ctx.strokeStyle = border;
    ctx.beginPath();
    ctx.moveTo(44, 476);
    ctx.lineTo(W - 44, 476);
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.font = '600 13px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('每一颗亮起的点，都是认真思考的痕迹。', 44, 506);

    ctx.fillStyle = subInk;
    ctx.font = '400 11px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`随记 SuiJi · 相伴第 ${stats.daysUsed} 天 · 累计 ${formatWordCount(stats.totalWords)} 字`, 44, 534);

    setShareCardUrl(canvas.toDataURL('image/png'));
    setShareFeedback(null);
  };

  const handleSaveShareCard = () => {
    if (!shareCardUrl) return;
    const mStat = stats.recentMonths[activityMonthIdx];
    const a = document.createElement('a');
    a.href = shareCardUrl;
    a.download = `随记-${mStat?.fullLabel || '月度记录'}-创作卡片.png`;
    a.click();
    setShareFeedback('已保存高清分享卡片');
  };

  const handleNativeShareCard = async () => {
    if (!shareCardUrl) return;
    try {
      const res = await fetch(shareCardUrl);
      const blob = await res.blob();
      const file = new File([blob], 'suiji-monthly-card.png', { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: '我的随记创作印记',
          text: '用随记记录的每一天思考印记',
          files: [file],
        });
        setShareFeedback('已呼出系统分享');
        return;
      }
      if (navigator.clipboard && 'ClipboardItem' in window) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setShareFeedback('已复制卡片图片到剪贴板');
        return;
      }
    } catch {
      // fall back to download
    }
    handleSaveShareCard();
  };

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

        {/* Today's Live Calendar + Weather + Interactive Monthly Day-Dots Card */}
        <div
          style={{ animationDelay: '55ms' }}
          className="animate-card-in rounded-3xl bg-[var(--app-bg)] border border-slate-200/70 dark:border-slate-800 p-4 space-y-3 shadow-[0_2px_12px_rgba(15,23,42,0.03)]"
        >
          <div className="flex items-center justify-between gap-3">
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
                    {todayMeta.year}年 · {todayMeta.weekday} · 本月 {todayMeta.day}/{todayMeta.daysInMonth}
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

            {/* Unified Right-Side Monthly Day-Dots Block (Tap anywhere on this block to open swipeable multi-month view!) */}
            <button
              type="button"
              onClick={() => {
                setActivityMonthIdx(stats.recentMonths.length - 1);
                setModalSelectedDay(null);
                setActivityModalOpen(true);
              }}
              aria-label="查看本月与多月记录点阵"
              className="mobile-spring-btn flex flex-col items-end gap-1.5 shrink-0 rounded-2xl bg-slate-50/90 dark:bg-slate-800/55 border border-slate-200/70 dark:border-slate-700/70 px-2.5 py-2 active:scale-[0.97] transition text-right"
            >
              <div className="grid grid-cols-7 gap-1.5" aria-hidden="true">
                {stats.monthDays.map((item) => {
                  const hasActivity = item.activityCount > 0;
                  return (
                    <span
                      key={item.dayNum}
                      className={`size-3 rounded-full flex items-center justify-center transition ${
                        item.isToday ? 'ring-2 ring-[var(--ui-accent)]/45 scale-110' : ''
                      }`}
                    >
                      <span
                        className={`block rounded-full ${
                          item.isFuture
                            ? 'size-2 bg-slate-200/80 dark:bg-slate-700/70'
                            : item.isToday || hasActivity
                            ? 'size-2.5'
                            : 'size-2'
                        }`}
                        style={
                          !item.isFuture
                            ? {
                                backgroundColor: 'var(--ui-accent)',
                                opacity: item.isToday
                                  ? 1
                                  : item.activityCount >= 2
                                  ? 0.92
                                  : item.activityCount === 1
                                  ? 0.62
                                  : 0.18,
                              }
                            : undefined
                        }
                      />
                    </span>
                  );
                })}
              </div>

              <div className="inline-flex items-center gap-0.5 text-[10px] text-[var(--ui-accent-text)] font-medium">
                <span>本月 {stats.currentMonthActiveDays} 天</span>
                <ChevronRight className="size-3" />
              </div>
            </button>
          </div>

          {/* Compact Same-Hue Legend & Multi-Month Entry */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[10.5px] text-slate-400">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full" style={{ backgroundColor: 'var(--ui-accent)', opacity: 0.88 }} />
                <span>有记录</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className="size-2 rounded-full ring-2 ring-[var(--ui-accent)]/40"
                  style={{ backgroundColor: 'var(--ui-accent)' }}
                />
                <span>今日第 {todayMeta.day} 天</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setActivityMonthIdx(stats.recentMonths.length - 1);
                setModalSelectedDay(null);
                setActivityModalOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] px-2.5 py-0.5 text-[10.5px] font-medium active:scale-95 transition"
            >
              <Share2 className="size-2.5" /> 统计与分享卡
            </button>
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
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-0.5 scroll-smooth">
            {UI_THEME_PALETTES.map((p) => {
              const active = (settings.uiPalette || 'slate-blue') === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={(e) => {
                    updateSettings({ uiPalette: p.id });
                    e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                  }}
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
            { icon: CloverAIIcon, label: 'AI 智能创作', action: () => setMainView('ai-create') },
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
              <span className="font-medium">本地数据、备份与软件更新</span>
            </span>
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              {updateBadgeVisible && availableUpdate ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  NEW v{availableUpdate.latest}
                </span>
              ) : (
                <span>纯本地存储</span>
              )}
              <ChevronRight className="size-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => openSettingsTab('suiji:open-feedback-tab')}
            className="w-full flex items-center justify-between px-4 py-3.5 text-sm text-slate-800 dark:text-slate-100 active:bg-slate-50 dark:active:bg-slate-800/60 transition"
          >
            <span className="flex items-center gap-3">
              <MessageSquareHeart className="size-[18px] text-[var(--ui-accent)]" />
              <span className="font-medium">问题反馈与建议</span>
            </span>
            <ChevronRight className="size-4 text-slate-400" />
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

      {/* Multi-Month Usage & Activity Dot Matrix Modal (Swipe up to generate share card!) */}
      {activityModalOpen &&
        createPortal(
          (() => {
            const curMonth = stats.recentMonths[activityMonthIdx] ?? stats.recentMonths[stats.recentMonths.length - 1];
            const maxActiveInWindow = Math.max(1, ...stats.recentMonths.map((m) => m.activeDaysCount));
            const pickedDayInfo =
              modalSelectedDay !== null ? curMonth.days.find((d) => d.dayNum === modalSelectedDay) ?? null : null;

            return (
              <div
                data-floating-panel="true"
                onClick={() => setActivityModalOpen(false)}
                className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-900/45"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-[390px] max-h-[88dvh] overflow-y-auto rounded-3xl border border-slate-200/85 dark:border-slate-700/85 bg-[var(--app-bg)] shadow-2xl p-4 space-y-3.5 animate-pop"
                >
                  {/* Header with Month Switcher */}
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        月度记录与使用情况
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        近 6 个月创作轨迹 · 点击任意日期查看记录
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="关闭统计弹窗"
                      onClick={() => setActivityModalOpen(false)}
                      className="size-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 shrink-0"
                    >
                      <X className="size-4" />
                    </button>
                  </div>

                  {/* 6-Month Mini Trend Bar Switcher */}
                  <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/45 p-3">
                    <div className="grid grid-cols-6 gap-1.5 items-end h-16">
                      {stats.recentMonths.map((m, idx) => {
                        const isSelected = idx === activityMonthIdx;
                        const hPct = Math.max(14, Math.round((m.activeDaysCount / maxActiveInWindow) * 100));
                        return (
                          <button
                            key={m.key}
                            type="button"
                            onClick={() => {
                              setActivityMonthIdx(idx);
                              setModalSelectedDay(null);
                            }}
                            className="flex flex-col items-center justify-end gap-1 h-full group"
                          >
                            <span
                              className={`text-[9.5px] tabular-nums font-medium ${
                                isSelected ? 'text-[var(--ui-accent-text)]' : 'text-slate-400'
                              }`}
                            >
                              {m.activeDaysCount}天
                            </span>
                            <div className="w-full flex-1 flex items-end justify-center">
                              <span
                                style={{
                                  height: `${hPct}%`,
                                  backgroundColor: 'var(--ui-accent)',
                                  opacity: isSelected ? 1 : m.activeDaysCount > 0 ? 0.35 : 0.14,
                                }}
                                className="w-5 rounded-t-md rounded-b-xs transition-all"
                              />
                            </div>
                            <span
                              className={`text-[10px] ${
                                isSelected
                                  ? 'font-bold text-slate-900 dark:text-slate-100'
                                  : 'text-slate-400'
                              }`}
                            >
                              {m.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Selected Month Header + Prev/Next */}
                  <div className="flex items-center justify-between px-1">
                    <button
                      type="button"
                      disabled={activityMonthIdx <= 0}
                      onClick={() => {
                        setActivityMonthIdx((i) => Math.max(0, i - 1));
                        setModalSelectedDay(null);
                      }}
                      className="size-8 rounded-full flex items-center justify-center text-slate-500 disabled:opacity-30 active:bg-slate-100 dark:active:bg-slate-800"
                    >
                      <ChevronLeft className="size-4" />
                    </button>
                    <div className="text-center">
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {curMonth.fullLabel}
                      </div>
                      <div className="text-[10.5px] text-slate-400">
                        {curMonth.isCurrentMonth
                          ? `今日第 ${todayMeta.day} / ${curMonth.totalDays} 天`
                          : `共 ${curMonth.totalDays} 天`}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={activityMonthIdx >= stats.recentMonths.length - 1}
                      onClick={() => {
                        setActivityMonthIdx((i) => Math.min(stats.recentMonths.length - 1, i + 1));
                        setModalSelectedDay(null);
                      }}
                      className="size-8 rounded-full flex items-center justify-center text-slate-500 disabled:opacity-30 active:bg-slate-100 dark:active:bg-slate-800"
                    >
                      <ChevronRight className="size-4" />
                    </button>
                  </div>

                  {/* Selected Month Full 7-Column Same-Hue Dot Matrix (Swipe Left/Right to switch months!) */}
                  <div
                    onTouchStart={(e) => {
                      monthSwipeStartXRef.current = e.touches[0]?.clientX ?? null;
                    }}
                    onTouchEnd={(e) => {
                      if (monthSwipeStartXRef.current === null) return;
                      const endX = e.changedTouches[0]?.clientX ?? monthSwipeStartXRef.current;
                      const dx = endX - monthSwipeStartXRef.current;
                      monthSwipeStartXRef.current = null;
                      if (Math.abs(dx) >= 42) {
                        if (dx < 0) {
                          setActivityMonthIdx((i) => Math.min(stats.recentMonths.length - 1, i + 1));
                          setModalSelectedDay(null);
                        } else {
                          setActivityMonthIdx((i) => Math.max(0, i - 1));
                          setModalSelectedDay(null);
                        }
                      }
                    }}
                    className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/35 p-3.5 space-y-2.5 touch-pan-y select-none"
                  >
                    <div className="text-center text-[10px] text-slate-400">
                      ← 左右滑动切换月份 · 点击任意圆点查看当日记录 →
                    </div>
                    <div className="grid grid-cols-7 gap-2 justify-items-center">
                      {curMonth.days.map((d) => {
                        const selected = modalSelectedDay === d.dayNum;
                        const hasActivity = d.activityCount > 0;
                        return (
                          <button
                            key={d.dayNum}
                            type="button"
                            onClick={() => setModalSelectedDay((cur) => (cur === d.dayNum ? null : d.dayNum))}
                            className={`size-7 rounded-full flex flex-col items-center justify-center transition relative ${
                              selected
                                ? 'bg-[var(--ui-accent-soft)] ring-1.5 ring-[var(--ui-accent)]'
                                : 'active:bg-slate-100 dark:active:bg-slate-800'
                            }`}
                          >
                            <span
                              className={`block rounded-full ${
                                d.isToday ? 'size-3.5 ring-2 ring-[var(--ui-accent)]/40' : hasActivity ? 'size-3' : 'size-2'
                              } ${d.isFuture ? 'bg-slate-200 dark:bg-slate-700' : ''}`}
                              style={
                                !d.isFuture
                                  ? {
                                      backgroundColor: 'var(--ui-accent)',
                                      opacity: d.isToday
                                        ? 1
                                        : d.activityCount >= 2
                                        ? 0.92
                                        : d.activityCount === 1
                                        ? 0.62
                                        : 0.18,
                                    }
                                  : undefined
                              }
                            />
                            <span className="text-[8.5px] tabular-nums text-slate-400 leading-none mt-0.5">
                              {d.dayNum}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {pickedDayInfo && (
                      <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {curMonth.month}月{pickedDayInfo.dayNum}日
                            {pickedDayInfo.isToday ? ' · 今天' : ''}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {pickedDayInfo.activityCount > 0
                              ? `${pickedDayInfo.activityCount} 次记录`
                              : '无记录'}
                          </span>
                        </div>
                        {pickedDayInfo.docs.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {pickedDayInfo.docs.slice(0, 4).map((doc) => (
                              <button
                                key={doc.id}
                                type="button"
                                onClick={() => {
                                  setActivityModalOpen(false);
                                  selectDocument(doc.id);
                                }}
                                className="max-w-full truncate rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-200"
                              >
                                {doc.title || '无标题文档'}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Month Metrics Grid */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 py-2.5 px-1">
                      <div className="text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {curMonth.activeDaysCount}
                      </div>
                      <div className="text-[10px] text-slate-400">活跃天数</div>
                    </div>
                    <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 py-2.5 px-1">
                      <div className="text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {curMonth.docCount}
                      </div>
                      <div className="text-[10px] text-slate-400">创作文档</div>
                    </div>
                    <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 py-2.5 px-1">
                      <div className="text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {curMonth.longestStreak}天
                      </div>
                      <div className="text-[10px] text-slate-400">最长连记</div>
                    </div>
                  </div>

                  {/* Swipe-Up Handle Bar to Generate Share Card */}
                  <div
                    onTouchStart={(e) => {
                      swipeStartYRef.current = e.touches[0].clientY;
                      setSwipePullPx(0);
                    }}
                    onTouchMove={(e) => {
                      if (swipeStartYRef.current === null) return;
                      const dy = swipeStartYRef.current - e.touches[0].clientY;
                      if (dy > 0) setSwipePullPx(Math.min(48, dy));
                    }}
                    onTouchEnd={() => {
                      if (swipePullPx >= 32) {
                        generateShareCard(activityMonthIdx);
                      }
                      swipeStartYRef.current = null;
                      setSwipePullPx(0);
                    }}
                    onClick={() => generateShareCard(activityMonthIdx)}
                    style={{
                      transform: swipePullPx > 0 ? `translateY(-${Math.round(swipePullPx * 0.35)}px)` : undefined,
                    }}
                    className="cursor-pointer select-none rounded-2xl bg-[var(--ui-accent)] text-white py-3 px-4 flex flex-col items-center justify-center gap-0.5 shadow-sm active:scale-[0.98] transition"
                  >
                    <ChevronUp className="size-4 animate-bounce" />
                    <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                      <Share2 className="size-3.5" /> 上滑或点击生成创作分享卡片
                    </span>
                  </div>
                </div>
              </div>
            );
          })(),
          document.body
        )}

      {/* Generated Monthly Share Card Preview Modal */}
      {shareCardUrl &&
        createPortal(
          <div
            data-floating-panel="true"
            onClick={() => setShareCardUrl(null)}
            className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-slate-900/60"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[360px] rounded-3xl bg-[var(--app-bg)] border border-slate-200/85 dark:border-slate-700/85 shadow-2xl p-4 space-y-3 animate-pop"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">创作纪念分享卡片</span>
                <button
                  type="button"
                  aria-label="关闭分享卡片"
                  onClick={() => setShareCardUrl(null)}
                  className="size-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="rounded-2xl overflow-hidden border border-slate-200/70 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
                <img
                  src={shareCardUrl}
                  alt="随记月度创作分享卡片"
                  className="w-full h-auto block max-h-[58dvh] object-contain mx-auto"
                />
              </div>

              {shareFeedback && (
                <div className="text-center text-xs text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-1">
                  <Check className="size-3.5" /> {shareFeedback}
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveShareCard}
                  className="flex-1 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 active:bg-slate-100 dark:active:bg-slate-800"
                >
                  <Download className="size-3.5" /> 保存图片
                </button>
                <button
                  type="button"
                  onClick={() => void handleNativeShareCard()}
                  className="flex-[1.3] py-2.5 rounded-2xl bg-[var(--ui-accent)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] transition"
                >
                  {'share' in navigator ? <Share2 className="size-3.5" /> : <Copy className="size-3.5" />}
                  {'share' in navigator ? '立即分享' : '复制卡片'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
