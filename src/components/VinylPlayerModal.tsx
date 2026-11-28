import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Play,
  Pause,
  Shuffle,
  Volume2,
  VolumeX,
  Repeat,
  Disc3,
  Sparkles,
  Crown,
  Heart,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { LoveVinylCanvas, LoveVinylPalette } from './LoveVinylCanvas';

export type VinylCdId = 'cd_a' | 'cd_b' | 'cd_c';

interface CdMetadata {
  id: VinylCdId;
  shortLabel: string;
  title: string;
  subtitle: string;
  quote: string;
  achievementId: string;
}

const CD_COLLECTION: CdMetadata[] = [
  {
    id: 'cd_a',
    shortLabel: 'CD I · 山海落日',
    title: '送给阿落的情书 · 山海落日版',
    subtitle: 'LOVE YOU UNTIL THE END OF THE WORLD',
    quote: '“地球没有你一样会转，但我不是地球，我也不能没有你。”',
    achievementId: 'ach_play_cd_a',
  },
  {
    id: 'cd_b',
    shortLabel: 'CD II · 摩天轮',
    title: '送给阿落的情书 · 摩天轮版',
    subtitle: 'LOVE YOU UNTIL THE END OF THE WORLD',
    quote: '“摩天轮转过最高点的时候，晚风和星光都替我抱紧了你。”',
    achievementId: 'ach_play_cd_b',
  },
  {
    id: 'cd_c',
    shortLabel: 'CD III · 纯白毛衣',
    title: '最单纯的爱情 · 专属生成艺术彩胶',
    subtitle: 'PUREST LOVE · ㄌㄧㄠˋ ㄩˋ ㄊㄧㄥˊ ㄨㄛˇ ㄞˋ ㄋㄧˇ',
    quote: '“盘上了双脚细细的编织纯白色的毛衣，勾勾手我们说好走下去。”',
    achievementId: 'ach_play_cd_c',
  },
];

const TIMED_LYRICS: Array<{ at: number; line: string }> = [
  { at: 0, line: '♪ 前奏 · 静夜钢琴与大提琴缓缓流淌…' },
  { at: 31, line: '静静的夜晚 收到你的信息' },
  { at: 39, line: '你总能给我不断 小小的惊喜' },
  { at: 46, line: '亲爱的 听着你离去以前送的 CD' },
  { at: 54, line: '盘上了双脚细细的编织 纯白色的毛衣' },
  { at: 64, line: '让我静静的抱着你 感觉你温柔的呼吸' },
  { at: 72, line: '回忆你对我说的每一句 幸福填满小小的心' },
  { at: 80, line: '让我紧紧的抱着你 心与心再没有距离' },
  { at: 88, line: '勾勾手我们说好走下去 这就是最单纯的爱情' },
  { at: 114, line: '纯白的天空 飘起片片雪花' },
  { at: 122, line: '多年陪伴的我 心里面都是你' },
  { at: 129, line: '亲爱的 遥远的你 要照顾好自己' },
  { at: 136, line: '有没有穿上 我为你编织 那白色的毛衣' },
  { at: 147, line: '让我静静的抱着你 感觉你温柔的呼吸' },
  { at: 162, line: '让我紧紧的抱着你 心与心再没有距离' },
  { at: 170, line: '勾勾手我们说好走下去 这就是最单纯的爱情' },
  { at: 188, line: '让我静静的抱着你 时间一点一点的在消逝' },
  { at: 204, line: '我相信你也一定要相信 这就是最单纯的爱情' },
];

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const LayeredSleeveVinylArtwork: React.FC<{
  folder: 'cd_a' | 'cd_b';
  playing: boolean;
}> = ({ folder, playing }) => {
  const [slidOut, setSlidOut] = useState(false);

  useEffect(() => {
    setSlidOut(false);
    const t = window.setTimeout(() => setSlidOut(true), 60);
    return () => window.clearTimeout(t);
  }, [folder]);

  const base = `./cd/${folder}`;

  return (
    <div className="relative w-full max-w-[350px] aspect-square rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-lg select-none">
      <img
        src={`${base}/01_backdrop.webp`}
        alt=""
        draggable={false}
        className="absolute inset-0 w-full h-full object-cover"
      />

      <div
        style={{
          transform: slidOut ? 'translateX(0%)' : 'translateX(-24%)',
          transition: 'transform 820ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="absolute inset-0"
      >
        <img
          src={`${base}/02_disc_shadow.webp`}
          alt=""
          draggable={false}
          className="absolute inset-0 w-full h-full object-contain pointer-events-none"
        />
        <img
          src={`${base}/03_vinyl_disc.webp`}
          alt=""
          draggable={false}
          className="absolute inset-0 w-full h-full object-contain pointer-events-none"
        />
        <img
          src={`${base}/04_vinyl_label_artwork.webp`}
          alt=""
          draggable={false}
          style={{
            transformOrigin: '70.8125% 50.3958%',
            animationPlayState: playing ? 'running' : 'paused',
          }}
          className="suiji-vinyl-spin absolute inset-0 w-full h-full object-contain pointer-events-none"
        />
      </div>

      <img
        src={`${base}/05_sleeve_shadow.webp`}
        alt=""
        draggable={false}
        className="absolute inset-0 w-full h-full object-contain pointer-events-none"
      />
      <img
        src={`${base}/06_sleeve_cover_artwork.webp`}
        alt=""
        draggable={false}
        className="absolute inset-0 w-full h-full object-contain pointer-events-none"
      />
      <img
        src={`${base}/07_sleeve_gloss_and_edges.webp`}
        alt=""
        draggable={false}
        className="absolute inset-0 w-full h-full object-contain pointer-events-none"
      />
    </div>
  );
};

export const VinylPlayerModal: React.FC = () => {
  const {
    cdModalOpen,
    cdFinaleMode,
    activeCdId,
    closeCdPlayer,
    setActiveCdId,
    unlockAchievement,
    theme,
  } = useWorkspaceStore();

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const listenedSecRef = useRef<number>(0);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(244);
  const [muted, setMuted] = useState(false);
  const [loop, setLoop] = useState(true);
  const [lovePalette, setLovePalette] = useState<LoveVinylPalette>('rose');

  const currentCd = CD_COLLECTION.find((c) => c.id === activeCdId) ?? CD_COLLECTION[2];

  useEffect(() => {
    if (!cdModalOpen) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setPlaying(false);
      return;
    }
    unlockAchievement(currentCd.achievementId);
    const el = audioRef.current;
    if (el) {
      el.volume = 0.85;
      el.play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    }
  }, [cdModalOpen, currentCd.achievementId, unlockAchievement]);

  useEffect(() => {
    if (!cdModalOpen || !playing) return;
    const iv = window.setInterval(() => {
      listenedSecRef.current += 1;
      if (listenedSecRef.current >= 15) {
        unlockAchievement('ach_listen_full');
      }
    }, 1000);
    return () => window.clearInterval(iv);
  }, [cdModalOpen, playing, unlockAchievement]);

  useEffect(() => {
    if (!cdModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCdPlayer();
      if (e.key === ' ' && (document.activeElement as HTMLElement)?.tagName !== 'INPUT') {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cdModalOpen, playing]);

  if (!cdModalOpen) return null;

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().then(() => setPlaying(true));
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  const pickRandomCd = () => {
    const others = CD_COLLECTION.filter((c) => c.id !== activeCdId);
    const pick = others[Math.floor(Math.random() * others.length)] ?? CD_COLLECTION[0];
    setActiveCdId(pick.id);
    unlockAchievement(pick.achievementId);
    if (audioRef.current && audioRef.current.paused) {
      void audioRef.current.play().then(() => setPlaying(true));
    }
  };

  let activeLyric = TIMED_LYRICS[0].line;
  for (const item of TIMED_LYRICS) {
    if (currentTime >= item.at) activeLyric = item.line;
  }

  return createPortal(
    <div
      onClick={closeCdPlayer}
      className="fixed inset-0 z-[1280] flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4 select-none overflow-hidden"
    >
      {/* Gentle Morandi stationery petals during 37/37 Grand Finale */}
      {cdFinaleMode && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden">
          {Array.from({ length: 20 }, (_, i) => (
            <span
              key={i}
              style={{
                left: `${4 + ((i * 39) % 92)}%`,
                top: '-32px',
                color: i % 2 === 0 ? '#cbb474' : '#c48686',
                fontSize: `${12 + (i % 4) * 4}px`,
                animationDelay: `${(i % 8) * 0.25}s`,
                animationDuration: `${3.6 + (i % 4) * 0.7}s`,
                ['--egg-drift' as string]: `${(i % 2 === 0 ? 1 : -1) * 24}px`,
              }}
              className="suiji-egg-fall fixed pointer-events-none opacity-80"
            >
              {i % 3 === 0 ? '✦' : i % 3 === 1 ? '♥' : '❀'}
            </span>
          ))}
        </div>
      )}

      {/* Unified Suiji Modal Shell (--app-bg + --ui-sidebar-bg + --ui-accent*) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[760px] rounded-2xl border border-slate-200 dark:border-slate-700/90 bg-[var(--app-bg)] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden animate-pop"
      >
        <audio
          ref={audioRef}
          src="./cd/purest_love.mp3"
          loop={loop}
          muted={muted}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
              setDuration(e.currentTarget.duration);
            }
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />

        {/* 37/37 Platinum Celebration Top Banner (Morandi Warm Gold & Accent Soft) */}
        {cdFinaleMode && (
          <div className="px-6 py-3.5 bg-[#f6f2e4] dark:bg-amber-950/35 border-b border-[#e5dec6] dark:border-amber-800/40 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="size-8 shrink-0 rounded-xl bg-white/85 dark:bg-slate-800 border border-[#e5dec6] dark:border-amber-800/50 flex items-center justify-center text-[#786532] dark:text-[#e0cfa0]">
                <Crown className="size-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#786532] dark:text-[#e0cfa0] flex items-center gap-1.5">
                  <span>恭喜达成 37 / 37 全成就圆满彩蛋 · 37℃ 恒温的热爱</span>
                  <Sparkles className="size-3.5 shrink-0" />
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                  已为你随机取出一张典藏黑胶，自动奏响《最单纯的爱情》
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Header Bar matching SettingsModal & AboutModal */}
        <div className="px-6 py-3.5 border-b border-slate-200/80 dark:border-slate-800 bg-[var(--ui-sidebar-bg)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100 mr-2">
              <Disc3 className={`size-4 text-[var(--ui-accent-text)] ${playing ? 'animate-spin' : ''}`} />
              典藏唱片馆
            </span>
            {CD_COLLECTION.map((cd) => {
              const active = cd.id === activeCdId;
              return (
                <button
                  key={cd.id}
                  type="button"
                  onClick={() => {
                    setActiveCdId(cd.id);
                    unlockAchievement(cd.achievementId);
                  }}
                  className={`rounded-xl px-2.5 py-1 text-xs font-medium transition border ${
                    active
                      ? 'bg-white dark:bg-slate-800 border-[var(--ui-accent-border)] text-[var(--ui-accent-text)] font-semibold shadow-2xs'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                  }`}
                >
                  {cd.shortLabel}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-label="关闭唱片机"
            onClick={closeCdPlayer}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Main Turntable Body */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-6 flex flex-col items-center justify-center">
            {activeCdId === 'cd_c' ? (
              <div className="flex flex-col items-center gap-2.5">
                <div className="w-[260px] rounded-2xl overflow-hidden shadow-lg border border-slate-200/90 dark:border-slate-700/80">
                  <LoveVinylCanvas
                    playing={playing}
                    palette={lovePalette}
                    isDark={theme === 'dark'}
                    className="w-full h-auto"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-[11px]">
                  {(
                    [
                      { id: 'rose', label: '陶土玫瑰胶' },
                      { id: 'sunset', label: '暖杏珊瑚胶' },
                      { id: 'lilac', label: '烟熏香芋胶' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setLovePalette(p.id)}
                      className={`px-2.5 py-1 rounded-lg border transition ${
                        lovePalette === p.id
                          ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <LayeredSleeveVinylArtwork folder={activeCdId} playing={playing} />
            )}
          </div>

          <div className="md:col-span-6 flex flex-col justify-between space-y-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--ui-accent-text)] tracking-wider">
                <Heart className="size-3 text-[#c48686] fill-[#c48686]" />
                {currentCd.subtitle}
              </div>
              <h3 className="mt-2 text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
                {currentCd.title}
              </h3>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {currentCd.quote}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/85 dark:border-slate-800 bg-[var(--ui-sidebar-bg)] px-4 py-3.5">
              <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                <span>正在播放 · 《最单纯的爱情》</span>
                <span className="font-mono">{playing ? 'PLAYING 33⅓ RPM' : 'PAUSED'}</span>
              </div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 min-h-[18px] transition-all">
                {activeLyric}
              </div>
            </div>

            <div className="space-y-1.5">
              <input
                type="range"
                min={0}
                max={Math.max(1, duration)}
                step={0.5}
                value={Math.min(currentTime, duration)}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setCurrentTime(next);
                  if (audioRef.current) audioRef.current.currentTime = next;
                }}
                className="w-full accent-[var(--ui-accent)] cursor-pointer h-1.5"
              />
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] hover:bg-[var(--ui-accent-hover)] text-[var(--ui-accent-text)] px-4 py-2 text-xs font-semibold transition"
                >
                  {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                  {playing ? '暂停唱片' : '播放唱片'}
                </button>

                <button
                  type="button"
                  onClick={pickRandomCd}
                  title="随机切换一张典藏黑胶"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--app-bg)] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-200 transition"
                >
                  <Shuffle className="size-3.5" /> 随机换碟
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setLoop((v) => !v)}
                  title={loop ? '单曲循环已开启' : '单曲循环已关闭'}
                  className={`p-2 rounded-xl border transition ${
                    loop
                      ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                      : 'border-transparent text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Repeat className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMuted((v) => !v)}
                  title={muted ? '取消静音' : '静音'}
                  className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
