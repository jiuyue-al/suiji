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
  ListMusic,
  FolderPlus,
  Link2,
  Trash2,
  Music,
  ExternalLink,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { LoveVinylCanvas, LoveVinylPalette } from './LoveVinylCanvas';

type CustomTrackKind = 'local' | 'audio-url' | 'netease-song' | 'netease-playlist';

interface CustomVinylTrack {
  id: string;
  kind: CustomTrackKind;
  title: string;
  src: string;
  neteaseId?: string;
}

const VOLUME_STORAGE_KEY = 'suiji_vinyl_volume_v1';
const PLAYLIST_STORAGE_KEY = 'suiji_vinyl_playlist_v1';

function loadSavedTracks(): CustomVinylTrack[] {
  try {
    const raw = localStorage.getItem(PLAYLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (t): t is CustomVinylTrack =>
        t &&
        typeof t.id === 'string' &&
        typeof t.title === 'string' &&
        typeof t.src === 'string' &&
        t.kind !== 'local'
    );
  } catch {
    return [];
  }
}

function parseMusicLink(rawInput: string, customName?: string): CustomVinylTrack | null {
  const text = rawInput.trim();
  if (!text) return null;
  const urlMatch = text.match(/https?:\/\/[^\s]+/i);
  const url = urlMatch ? urlMatch[0] : text;
  const id = `trk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  // NetEase Cloud Music song: music.163.com/#/song?id=xxx or /m/song?id=xxx or /song/xxx
  const neSong = url.match(/music\.163\.com\/(?:#\/|m\/)?song(?:\?[^#]*\bid=|\/)(\d+)/i);
  if (neSong) {
    const neId = neSong[1];
    return {
      id,
      kind: 'netease-song',
      title: customName?.trim() || `网易云单曲 #${neId}`,
      src: url,
      neteaseId: neId,
    };
  }

  // NetEase Cloud Music playlist: music.163.com/#/playlist?id=xxx or /m/playlist?id=xxx
  const nePlaylist = url.match(/music\.163\.com\/(?:#\/|m\/)?playlist(?:\?[^#]*\bid=|\/)(\d+)/i);
  if (nePlaylist) {
    const neId = nePlaylist[1];
    return {
      id,
      kind: 'netease-playlist',
      title: customName?.trim() || `网易云歌单 #${neId}`,
      src: url,
      neteaseId: neId,
    };
  }

  // Direct audio URL
  if (/^https?:\/\//i.test(url)) {
    const fallbackName = (() => {
      try {
        const pathname = new URL(url).pathname;
        const base = decodeURIComponent(pathname.split('/').pop() || '');
        return base.replace(/\.[a-z0-9]{2,5}$/i, '') || '在线音频';
      } catch {
        return '在线音频';
      }
    })();
    return {
      id,
      kind: 'audio-url',
      title: customName?.trim() || fallbackName,
      src: url,
    };
  }

  return null;
}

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
    title: '白色毛衣 · 专属生成艺术彩胶',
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
    setMainView,
    unlockAchievement,
    theme,
  } = useWorkspaceStore();

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const listenedSecRef = useRef<number>(0);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(244);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(VOLUME_STORAGE_KEY));
      if (Number.isFinite(saved) && saved >= 0 && saved <= 1) return saved;
    } catch {
      // ignore
    }
    return 0.85;
  });
  const [loop, setLoop] = useState(true);
  const [lovePalette, setLovePalette] = useState<LoveVinylPalette>('rose');
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [customTracks, setCustomTracks] = useState<CustomVinylTrack[]>(() => loadSavedTracks());
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [linkInput, setLinkInput] = useState('');
  const [linkTitleInput, setLinkTitleInput] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  const activeCustomTrack = customTracks.find((t) => t.id === activeTrackId) ?? null;
  const isNeteaseActive =
    activeCustomTrack?.kind === 'netease-song' || activeCustomTrack?.kind === 'netease-playlist';
  const audioSrc =
    activeCustomTrack && !isNeteaseActive ? activeCustomTrack.src : './cd/purest_love.mp3';

  const currentCd = CD_COLLECTION.find((c) => c.id === activeCdId) ?? CD_COLLECTION[2];

  useEffect(() => {
    try {
      const persistable = customTracks.filter((t) => t.kind !== 'local');
      localStorage.setItem(PLAYLIST_STORAGE_KEY, JSON.stringify(persistable));
    } catch {
      // ignore
    }
  }, [customTracks]);

  useEffect(() => {
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(volume));
    } catch {
      // ignore
    }
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  useEffect(() => {
    if (!cdModalOpen) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setPlaying(false);
      return;
    }
    unlockAchievement(currentCd.achievementId);
    if (isNeteaseActive) {
      if (audioRef.current) audioRef.current.pause();
      setPlaying(true);
      return;
    }
    const el = audioRef.current;
    if (el) {
      el.volume = muted ? 0 : volume;
      el.play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cdModalOpen, currentCd.achievementId, unlockAchievement, audioSrc, isNeteaseActive]);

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

  const handleImportLocalFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: CustomVinylTrack[] = [];
    Array.from(files).forEach((file, idx) => {
      const objUrl = URL.createObjectURL(file);
      const title = file.name.replace(/\.[^.]+$/, '') || '本地音乐';
      added.push({
        id: `loc_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        kind: 'local',
        title,
        src: objUrl,
      });
    });
    if (added.length > 0) {
      setCustomTracks((prev) => [...added, ...prev]);
      setActiveTrackId(added[0].id);
      setCurrentTime(0);
    }
  };

  const handleAddLink = () => {
    const parsed = parseMusicLink(linkInput, linkTitleInput);
    if (!parsed) {
      setLinkError('请输入有效的网易云单曲/歌单链接或音频直链（http/https）');
      return;
    }
    setLinkError(null);
    setCustomTracks((prev) => [parsed, ...prev]);
    setActiveTrackId(parsed.id);
    setLinkInput('');
    setLinkTitleInput('');
    setCurrentTime(0);
  };

  const handleRemoveTrack = (id: string) => {
    setCustomTracks((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target?.kind === 'local') {
        try {
          URL.revokeObjectURL(target.src);
        } catch {
          // ignore
        }
      }
      return prev.filter((t) => t.id !== id);
    });
    if (activeTrackId === id) {
      setActiveTrackId(null);
      setCurrentTime(0);
    }
  };

  let activeLyric = TIMED_LYRICS[0].line;
  for (const item of TIMED_LYRICS) {
    if (currentTime >= item.at) activeLyric = item.line;
  }

  const VINYL_THEMES: Array<{ id: LoveVinylPalette; label: string; dot: string }> = [
    { id: 'rose', label: '陶土玫瑰', dot: '#CE7A89' },
    { id: 'sunset', label: '暖杏珊瑚', dot: '#CC8E6C' },
    { id: 'lilac', label: '烟熏香芋', dot: '#9A8AB3' },
    { id: 'mistblue', label: '雾海灰蓝', dot: '#7593B0' },
    { id: 'sage', label: '鼠尾草绿', dot: '#82A088' },
    { id: 'amber', label: '焦糖琥珀', dot: '#C49E5D' },
    { id: 'moonlight', label: '月光银白', dot: '#BEC5D0' },
    { id: 'midnight', label: '午夜黑胶', dot: '#323743' },
  ];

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
          src={audioSrc}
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
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleImportLocalFiles(e.target.files);
            e.target.value = '';
          }}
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
                  <Disc3 className="size-3.5 shrink-0" />
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                  已为你随机取出一张典藏黑胶，自动奏响《白色毛衣》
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
            <button
              type="button"
              onClick={() => setPlaylistOpen((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-medium transition border ${
                playlistOpen
                  ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent-border)] text-[var(--ui-accent-text)] font-semibold'
                  : 'border-slate-200/80 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
              }`}
            >
              <ListMusic className="size-3.5" />
              <span>我的歌单{customTracks.length > 0 ? ` (${customTracks.length})` : ''}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                closeCdPlayer();
                setMainView('vinyl');
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] hover:bg-[var(--ui-accent-hover)] px-2.5 py-1 text-xs font-semibold text-[var(--ui-accent-text)] transition"
            >
              <Disc3 className="size-3.5" /> 进入黑胶工坊
            </button>
            <button
              type="button"
              aria-label="关闭唱片机"
              onClick={closeCdPlayer}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Main Turntable Body */}
        <div className="p-5 sm:p-6 max-h-[82vh] overflow-y-auto space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-6 flex flex-col items-center justify-center">
            {activeCdId === 'cd_c' ? (
              <div className="flex flex-col items-center gap-2.5 w-full">
                <div className="w-[248px] sm:w-[260px] rounded-2xl overflow-hidden shadow-lg border border-slate-200/90 dark:border-slate-700/80">
                  <LoveVinylCanvas
                    playing={playing}
                    palette={lovePalette}
                    isDark={theme === 'dark'}
                    className="w-full h-auto"
                  />
                </div>
                <div className="grid grid-cols-4 gap-1.5 w-full max-w-[300px] text-[11px]">
                  {VINYL_THEMES.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setLovePalette(p.id)}
                      className={`inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded-lg border transition truncate ${
                        lovePalette === p.id
                          ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className="size-2 rounded-full shrink-0 border border-black/10"
                        style={{ backgroundColor: p.dot }}
                      />
                      <span className="truncate">{p.label}</span>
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
                {activeCustomTrack ? 'MY VINYL LIBRARY' : currentCd.subtitle}
              </div>
              <h3 className="mt-2 text-base font-bold tracking-tight text-slate-900 dark:text-slate-50 truncate">
                {activeCustomTrack ? activeCustomTrack.title : currentCd.title}
              </h3>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {activeCustomTrack
                  ? activeCustomTrack.kind === 'local'
                    ? '本地音乐库导入 · 正在通过随记黑胶唱片机播放'
                    : isNeteaseActive
                    ? '网易云音乐外链播控 · 若该歌曲为 VIP 受限可点下方在浏览器打开'
                    : '在线音频直链 · 正在通过随记黑胶唱片机播放'
                  : currentCd.quote}
              </p>
            </div>

            {isNeteaseActive && activeCustomTrack?.neteaseId ? (
              <div className="rounded-xl border border-slate-200/85 dark:border-slate-800 bg-[var(--ui-sidebar-bg)] p-3 space-y-2">
                <iframe
                  title={activeCustomTrack.title}
                  frameBorder={0}
                  width="100%"
                  height={activeCustomTrack.kind === 'netease-playlist' ? 120 : 86}
                  src={`https://music.163.com/outchain/player?type=${
                    activeCustomTrack.kind === 'netease-playlist' ? 0 : 2
                  }&id=${activeCustomTrack.neteaseId}&auto=1&height=${
                    activeCustomTrack.kind === 'netease-playlist' ? 100 : 66
                  }`}
                  className="rounded-lg bg-transparent"
                />
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <button
                    type="button"
                    onClick={() => setActiveTrackId(null)}
                    className="hover:text-[var(--ui-accent-text)] transition"
                  >
                    ← 返回《白色毛衣》原声
                  </button>
                  <a
                    href={activeCustomTrack.src}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[var(--ui-accent-text)] transition"
                  >
                    <ExternalLink className="size-3" /> 在网易云打开
                  </a>
                </div>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-slate-200/85 dark:border-slate-800 bg-[var(--ui-sidebar-bg)] px-4 py-3.5">
                  <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                    <span className="truncate pr-2">
                      正在播放 · {activeCustomTrack ? activeCustomTrack.title : '《白色毛衣》'}
                    </span>
                    <span className="font-mono shrink-0">{playing ? 'PLAYING 33⅓ RPM' : 'PAUSED'}</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 min-h-[18px] transition-all truncate">
                    {activeCustomTrack ? '♪ 享受属于你的专属黑胶旋律...' : activeLyric}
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

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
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

                  <div className="flex items-center gap-1.5">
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
                      {muted || volume === 0 ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={muted ? 0 : volume}
                      title={`音量 ${Math.round((muted ? 0 : volume) * 100)}%`}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setVolume(v);
                        if (v > 0 && muted) setMuted(false);
                      }}
                      className="w-20 accent-[var(--ui-accent)] cursor-pointer h-1.5"
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Custom Music Library & NetEase Link Drawer */}
        {playlistOpen && (
          <div className="rounded-2xl border border-slate-200/85 dark:border-slate-800 bg-[var(--ui-sidebar-bg)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                <Music className="size-3.5 text-[var(--ui-accent-text)]" />
                我的黑胶歌单（支持本地音乐库 / 网易云链接 / 音频直链）
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] hover:bg-[var(--ui-accent-hover)] text-[var(--ui-accent-text)] px-3 py-1.5 text-xs font-semibold transition"
              >
                <FolderPlus className="size-3.5" /> 导入本地音频
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={linkInput}
                onChange={(e) => {
                  setLinkInput(e.target.value);
                  if (linkError) setLinkError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddLink();
                }}
                placeholder="粘贴网易云单曲/歌单链接，或 MP3 音频直链..."
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--app-bg)] dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
              />
              <input
                type="text"
                value={linkTitleInput}
                onChange={(e) => setLinkTitleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddLink();
                }}
                placeholder="歌曲备注名（可选）"
                className="sm:w-36 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--app-bg)] dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
              />
              <button
                type="button"
                onClick={handleAddLink}
                className="shrink-0 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--app-bg)] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
              >
                <Link2 className="size-3.5" /> 添加链接
              </button>
            </div>
            {linkError && <div className="text-[11px] text-rose-500">{linkError}</div>}

            <div className="max-h-36 overflow-y-auto space-y-1 pr-0.5">
              <button
                type="button"
                onClick={() => {
                  setActiveTrackId(null);
                  setCurrentTime(0);
                }}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs transition ${
                  activeTrackId === null
                    ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="truncate">♪ 《白色毛衣》 · 典藏内置原声</span>
                <span className="text-[10px] opacity-65 shrink-0">内置</span>
              </button>

              {customTracks.map((trk) => {
                const active = activeTrackId === trk.id;
                const badge =
                  trk.kind === 'local'
                    ? '本地'
                    : trk.kind === 'netease-playlist'
                    ? '网易云歌单'
                    : trk.kind === 'netease-song'
                    ? '网易云'
                    : '直链';
                return (
                  <div
                    key={trk.id}
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs transition ${
                      active
                        ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTrackId(trk.id);
                        setCurrentTime(0);
                      }}
                      className="flex-1 min-w-0 text-left truncate"
                    >
                      ♪ {trk.title}
                    </button>
                    <span className="text-[10px] opacity-65 shrink-0">{badge}</span>
                    <button
                      type="button"
                      aria-label="移除歌曲"
                      onClick={() => handleRemoveTrack(trk.id)}
                      className="p-1 rounded-lg text-rose-500/80 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition shrink-0"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        </div>
      </div>
    </div>,
    document.body
  );
};
