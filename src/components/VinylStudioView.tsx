import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  Play,
  Pause,
  Download,
  Save,
  Trash2,
  Loader2,
  Music,
  Volume2,
  VolumeX,
  RotateCcw,
  Plus,
  BookOpen,
  Copy,
  Check,
  Heart,
  Repeat,
  Shuffle,
  FolderPlus,
  Link2,
  ListMusic,
  ExternalLink,
  X,
  SlidersHorizontal,
  Pin,
  Minus,
  Square,
  Maximize2,
  LogIn,
  FileText,
  Eye,
  EyeOff,
} from 'lucide-react';
import { DEFAULT_AI_PROVIDERS, useWorkspaceStore } from '../store/useWorkspaceStore';
import { callAIChat } from '../utils/aiClient';
import { CloverAIIcon } from './CloverAIIcon';
import { confirmDialog } from './ConfirmDialog';
import { LoveVinylCanvas, LoveVinylPalette } from './LoveVinylCanvas';
import VINYL_DESIGN_PROMPT_MD from '../data/vinylDesignPrompt.md?raw';

export type VinylSurfaceArt =
  | 'aurora-prism'
  | 'ink-koi'
  | 'celestial-orrery'
  | 'neon-wave'
  | 'amber-firefly'
  | 'sakura-drift'
  | 'rain-ripple'
  | 'velvet-stars';

export type VinylLabelStyle = 'aurora-foil' | 'astrolabe' | 'editorial' | 'botanical';

export interface VinylDesignSpec {
  id: string;
  name: string;
  title: string;
  subtitle: string;
  sideLabel: string;
  track1: string;
  track2: string;
  discOuterColor: string;
  discMidColor: string;
  discInnerColor: string;
  grooveSheenColor: string;
  auraColor: string;
  particleColor: string;
  labelBgColor: string;
  labelRingColor: string;
  labelTextColor: string;
  canvasBgColor: string;
  surfaceArt: VinylSurfaceArt;
  labelStyle: VinylLabelStyle;
  iridescence: number;
  speed: number;
  designNote?: string;
  isBuiltin?: boolean;
  collectorKind?: 'cd_a' | 'cd_b' | 'cd_c';
  quote?: string;
  achievementId?: string;
}

interface LyricLine {
  at: number;
  line: string;
}

interface CustomTrackItem {
  id: string;
  kind: 'local' | 'audio-url' | 'netease-song' | 'netease-playlist';
  title: string;
  src: string;
  neteaseId?: string;
}

interface LyricStyleConfig {
  color: string;
  size: 'sm' | 'md' | 'lg' | 'xl';
  align: 'center' | 'left';
  glow: boolean;
}

const SURFACE_ART_OPTIONS: Array<{ id: VinylSurfaceArt; label: string }> = [
  { id: 'aurora-prism', label: '浮光琉璃' },
  { id: 'ink-koi', label: '水墨锦鲤' },
  { id: 'celestial-orrery', label: '星轨星象' },
  { id: 'neon-wave', label: '赛博声波' },
  { id: 'amber-firefly', label: '琥珀萤火' },
  { id: 'sakura-drift', label: '樱吹流风' },
  { id: 'rain-ripple', label: '雨夜涟漪' },
  { id: 'velvet-stars', label: '丝绒星梦' },
];

const LABEL_STYLE_OPTIONS: Array<{ id: VinylLabelStyle; label: string }> = [
  { id: 'aurora-foil', label: '烫金流光' },
  { id: 'astrolabe', label: '星象刻度' },
  { id: 'editorial', label: '画报极简' },
  { id: 'botanical', label: '花枝印记' },
];

const LYRIC_COLOR_PRESETS = [
  { label: '晴空蓝', color: '#7dd3fc' },
  { label: '纯白星光', color: '#ffffff' },
  { label: '墨岩深蓝', color: '#1e293b' },
  { label: '暖金蜜蜡', color: '#fcd34d' },
  { label: '樱花粉', color: '#f9a8d4' },
  { label: '青瓷绿', color: '#6ee7b7' },
  { label: '丁香紫', color: '#c4b5fd' },
];

const LOVE_PALETTES: Array<{ id: LoveVinylPalette; label: string; dot: string }> = [
  { id: 'rose', label: '陶土玫瑰', dot: '#CE7A89' },
  { id: 'sunset', label: '暖杏珊瑚', dot: '#CC8E6C' },
  { id: 'lilac', label: '烟熏香芋', dot: '#9A8AB3' },
  { id: 'mistblue', label: '雾海灰蓝', dot: '#7593B0' },
  { id: 'sage', label: '鼠尾草绿', dot: '#82A088' },
  { id: 'amber', label: '焦糖琥珀', dot: '#C49E5D' },
  { id: 'moonlight', label: '月光银白', dot: '#BEC5D0' },
  { id: 'midnight', label: '午夜黑胶', dot: '#323743' },
];

// Unified Record Shelf: 3 Collector Editions + 5 Creative Generative Editions
const BUILTIN_VINYLS: VinylDesignSpec[] = [
  {
    id: 'aurora-glass',
    name: '浮光琉璃',
    title: 'AURORA GLASS',
    subtitle: '虹彩透胶与棱镜折射的声波画廊',
    sideLabel: '33⅓ RPM',
    track1: '1. PRISM PRELUDE',
    track2: '2. IRIDESCENT DRIFT',
    discOuterColor: '#3a5ba0',
    discMidColor: '#6f8fd6',
    discInnerColor: '#25396e',
    grooveSheenColor: '#e9d5ff',
    auraColor: '#818cf8',
    particleColor: '#f5f3ff',
    labelBgColor: '#faf7f2',
    labelRingColor: '#c5a46d',
    labelTextColor: '#2a3457',
    canvasBgColor: '#f6f7fb',
    surfaceArt: 'aurora-prism',
    labelStyle: 'aurora-foil',
    iridescence: 0.72,
    speed: 0.95,
    designNote: '半透明琉璃靛蓝配静态画廊柔光，点击盘面激起声波光环',
    isBuiltin: true,
  },
  {
    id: 'ink-koi',
    name: '水墨锦鲤',
    title: 'INK & KOI',
    subtitle: '青瓷釉面与写意锦鲤的东方留白',
    sideLabel: 'SIDE A',
    track1: '1. 兰亭水墨',
    track2: '2. 游鱼惊涟',
    discOuterColor: '#567d7b',
    discMidColor: '#7ea39f',
    discInnerColor: '#395756',
    grooveSheenColor: '#e6f2ef',
    auraColor: '#7da8a1',
    particleColor: '#f2f7f5',
    labelBgColor: '#f5f0e6',
    labelRingColor: '#b97b67',
    labelTextColor: '#2b3e3d',
    canvasBgColor: '#f5f4ef',
    surfaceArt: 'ink-koi',
    labelStyle: 'botanical',
    iridescence: 0.25,
    speed: 0.85,
    designNote: '青瓷釉彩胶面游弋朱砂墨鲤，轻点盘面荡开写意水波',
    isBuiltin: true,
  },
  {
    id: 'celestial-orrery',
    name: '星轨星象',
    title: 'CELESTIAL ORRERY',
    subtitle: '深空曜石胶与黄铜星象仪轨道',
    sideLabel: 'SIDE 1',
    track1: '1. ORBITAL NOCTURNE',
    track2: '2. GOLDEN EQUINOX',
    discOuterColor: '#191f3a',
    discMidColor: '#2e3660',
    discInnerColor: '#0e1224',
    grooveSheenColor: '#f6d186',
    auraColor: '#d9a452',
    particleColor: '#fef3c7',
    labelBgColor: '#1a1c2e',
    labelRingColor: '#d4a656',
    labelTextColor: '#f5dfa9',
    canvasBgColor: '#0f121d',
    surfaceArt: 'celestial-orrery',
    labelStyle: 'astrolabe',
    iridescence: 0.58,
    speed: 0.88,
    designNote: '曜石午夜胶面嵌刻烫金星环与绕行卫星',
    isBuiltin: true,
  },
  {
    id: 'tokyo-midnight',
    name: '东京午夜',
    title: 'TOKYO 1986',
    subtitle: '霓虹高架桥与 CityPop 模拟律动',
    sideLabel: 'SIDE B',
    track1: '1. MIDNIGHT EXPRESS',
    track2: '2. PLASTIC VELVET',
    discOuterColor: '#26234d',
    discMidColor: '#483578',
    discInnerColor: '#161430',
    grooveSheenColor: '#38bdf8',
    auraColor: '#f472b6',
    particleColor: '#67e8f9',
    labelBgColor: '#1c1836',
    labelRingColor: '#38bdf8',
    labelTextColor: '#f8fafc',
    canvasBgColor: '#10101e',
    surfaceArt: 'neon-wave',
    labelStyle: 'editorial',
    iridescence: 0.78,
    speed: 1.08,
    designNote: '紫靛霓虹胶面泛起青粉激光刻线，随节拍律动呼吸',
    isBuiltin: true,
  },
  {
    id: 'amber-forest',
    name: '琥珀松林',
    title: 'AMBER FOREST',
    subtitle: '暖蜜玳瑁胶与仲夏微光萤火',
    sideLabel: 'SIDE A',
    track1: '1. CEDAR & HONEY',
    track2: '2. FIREFLY WALTZ',
    discOuterColor: '#8d532b',
    discMidColor: '#be7c46',
    discInnerColor: '#593216',
    grooveSheenColor: '#fde68a',
    auraColor: '#e5a953',
    particleColor: '#fef08a',
    labelBgColor: '#f8eedc',
    labelRingColor: '#c58c4c',
    labelTextColor: '#4f2c14',
    canvasBgColor: '#f8f5ef',
    surfaceArt: 'amber-firefly',
    labelStyle: 'botanical',
    iridescence: 0.32,
    speed: 0.9,
    designNote: '复古蜜蜡琥珀盘面点缀暖金萤火，温润治愈',
    isBuiltin: true,
  },
  // 3 Special Collector Editions seamlessly unified on the same shelf!
  {
    id: 'collector-cd-c',
    name: '纯白毛衣',
    title: '白色毛衣 · 专属彩胶',
    subtitle: 'PUREST LOVE · ㄌㄧㄠˋ ㄩˋ ㄊㄧㄥˊ ㄨㄛˇ ㄞˋ ㄋㄧˇ',
    sideLabel: '37 / 37',
    track1: '1. 白色毛衣 · WHITE SWEATER',
    track2: '2. 最单纯的爱情',
    discOuterColor: '#ce7a89',
    discMidColor: '#e4a3b0',
    discInnerColor: '#a85a68',
    grooveSheenColor: '#fff1f2',
    auraColor: '#ce7a89',
    particleColor: '#ffffff',
    labelBgColor: '#fffaf5',
    labelRingColor: '#ce7a89',
    labelTextColor: '#7a3545',
    canvasBgColor: '#faf7f5',
    surfaceArt: 'velvet-stars',
    labelStyle: 'botanical',
    iridescence: 0.4,
    speed: 0.9,
    collectorKind: 'cd_c',
    quote: '“盘上了双脚细细的编织纯白色的毛衣，勾勾手我们说好走下去。”',
    achievementId: 'ach_play_cd_c',
    isBuiltin: true,
  },
  {
    id: 'collector-cd-a',
    name: '山海落日',
    title: '送给阿落的情书 · 山海落日版',
    subtitle: 'LOVE YOU UNTIL THE END OF THE WORLD',
    sideLabel: 'CD I',
    track1: '1. 白色毛衣 · 典藏原声',
    track2: '2. 山海落日 · SUNSET',
    discOuterColor: '#c4866b',
    discMidColor: '#dba68d',
    discInnerColor: '#8f5a44',
    grooveSheenColor: '#fff5eb',
    auraColor: '#cc8e6c',
    particleColor: '#fff7ed',
    labelBgColor: '#fbf5ee',
    labelRingColor: '#c4866b',
    labelTextColor: '#5c3424',
    canvasBgColor: '#faf6f2',
    surfaceArt: 'amber-firefly',
    labelStyle: 'editorial',
    iridescence: 0.35,
    speed: 0.9,
    collectorKind: 'cd_a',
    quote: '“地球没有你一样会转，但我不是地球，我也不能没有你。”',
    achievementId: 'ach_play_cd_a',
    isBuiltin: true,
  },
  {
    id: 'collector-cd-b',
    name: '摩天轮',
    title: '送给阿落的情书 · 摩天轮版',
    subtitle: 'LOVE YOU UNTIL THE END OF THE WORLD',
    sideLabel: 'CD II',
    track1: '1. 白色毛衣 · 典藏原声',
    track2: '2. 摩天轮晚风 · FERRIS WHEEL',
    discOuterColor: '#6d8aa8',
    discMidColor: '#95b0cc',
    discInnerColor: '#48627d',
    grooveSheenColor: '#f0f7ff',
    auraColor: '#7593b0',
    particleColor: '#f0f9ff',
    labelBgColor: '#f5f8fb',
    labelRingColor: '#7593b0',
    labelTextColor: '#2c4257',
    canvasBgColor: '#f5f7fa',
    surfaceArt: 'velvet-stars',
    labelStyle: 'editorial',
    iridescence: 0.4,
    speed: 0.9,
    collectorKind: 'cd_b',
    quote: '“摩天轮转过最高点的时候，晚风和星光都替我抱紧了你。”',
    achievementId: 'ach_play_cd_b',
    isBuiltin: true,
  },
];

const DEFAULT_LYRICS: LyricLine[] = [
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

const STORAGE_KEY = 'suiji_custom_vinyl_designs_v2';
const PLAYLIST_KEY = 'suiji_vinyl_playlist_v1';
const LYRIC_STYLE_KEY = 'suiji_vinyl_lyric_style_v1';
const STAGE_BG_KEY = 'suiji_vinyl_stage_bg_v1';

interface VinylStageBgConfig {
  mode: 'default' | 'preset' | 'image';
  presetId?: 'ocean' | 'sunset' | 'aurora' | 'paper';
  imageUrl?: string;
  blurPx: number;
  dimOpacity: number;
}

const STAGE_BG_PRESETS: Array<{ id: 'ocean' | 'sunset' | 'aurora' | 'paper'; label: string; css: string; darkText: boolean }> = [
  { id: 'ocean', label: '暮色海风', css: 'linear-gradient(135deg, #1b3a4b 0%, #274c5e 45%, #4a7c82 100%)', darkText: false },
  { id: 'sunset', label: '落日橘海', css: 'linear-gradient(135deg, #2b1e34 0%, #6b3b52 48%, #c97b63 100%)', darkText: false },
  { id: 'aurora', label: '极光深空', css: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)', darkText: false },
  { id: 'paper', label: '暖纸留白', css: 'linear-gradient(135deg, #f7f4ec 0%, #ede8dc 100%)', darkText: true },
];

function loadSavedVinyls(): VinylDesignSpec[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is VinylDesignSpec => v && typeof v.id === 'string' && typeof v.title === 'string');
  } catch {
    return [];
  }
}

function saveCustomVinyls(list: VinylDesignSpec[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

function parseLrcText(raw: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/;
  for (const row of raw.split(/\r?\n/)) {
    const m = row.match(regex);
    if (m) {
      const min = Number(m[1]);
      const sec = Number(m[2]);
      const ms = m[3] ? Number(m[3].padEnd(3, '0')) / 1000 : 0;
      const text = m[4].trim();
      if (text) lines.push({ at: min * 60 + sec + ms, line: text });
    }
  }
  return lines.sort((a, b) => a.at - b.at);
}

function parseMusicLink(rawInput: string, customName?: string): CustomTrackItem | null {
  const text = rawInput.trim();
  if (!text) return null;
  const urlMatch = text.match(/https?:\/\/[^\s]+/i);
  const url = urlMatch ? urlMatch[0] : text;
  const neteaseSong = url.match(/music\.163\.com\/(?:#\/)?(?:m\/)?song\?(?:[^#]*&)?id=(\d+)/i);
  if (neteaseSong) {
    const id = neteaseSong[1];
    return {
      id: `ne_s_${id}_${Date.now()}`,
      kind: 'netease-song',
      title: customName?.trim() || `网易云单曲 #${id}`,
      src: url,
      neteaseId: id,
    };
  }
  const neteasePl = url.match(/music\.163\.com\/(?:#\/)?(?:m\/)?playlist\?(?:[^#]*&)?id=(\d+)/i);
  if (neteasePl) {
    const id = neteasePl[1];
    return {
      id: `ne_p_${id}_${Date.now()}`,
      kind: 'netease-playlist',
      title: customName?.trim() || `网易云歌单 #${id}`,
      src: url,
      neteaseId: id,
    };
  }
  if (/^https?:\/\//i.test(url)) {
    const fileName = decodeURIComponent(url.split('?')[0].split('/').pop() || '在线音频');
    return {
      id: `url_${Date.now()}`,
      kind: 'audio-url',
      title: customName?.trim() || fileName.replace(/\.[a-z0-9]+$/i, ''),
      src: url,
    };
  }
  return null;
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r)) return `rgba(${r},${g},${b},${alpha})`;
  }
  return `rgba(129,140,248,${alpha})`;
}

function drawCurvedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number
) {
  const chars = Array.from(text);
  if (chars.length === 0) return;
  const totalSpan = endAngle - startAngle;
  const step = chars.length > 1 ? totalSpan / (chars.length - 1) : 0;
  chars.forEach((ch, idx) => {
    const angle = chars.length === 1 ? (startAngle + endAngle) / 2 : startAngle + idx * step;
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0);
  ctx.quadraticCurveTo(r * 0.14, r * 0.14, 0, r);
  ctx.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0);
  ctx.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function buildLocalVinylFromPrompt(prompt: string): VinylDesignSpec {
  const clean = prompt.trim() || '浮光黑胶';
  const low = clean.toLowerCase();
  const shortName = clean.length > 8 ? clean.slice(0, 8) : clean;
  const title = clean.length > 16 ? clean.slice(0, 16) : clean;

  if (/(墨|鲤|禅|竹|青瓷|古风|江南|国风|山水|荷|ink|koi|zen)/i.test(low)) {
    return { ...BUILTIN_VINYLS[1], id: `custom-${Date.now()}`, name: shortName, title, track1: `1. ${title}`, track2: '2. 水墨惊涟', isBuiltin: false };
  }
  if (/(星|宇宙|月|银河|太空|黑洞|科幻|夜空|star|space|moon|cosmos|interstellar)/i.test(low)) {
    return { ...BUILTIN_VINYLS[2], id: `custom-${Date.now()}`, name: shortName, title, track1: `1. ${title}`, track2: '2. SILENT ORBIT', isBuiltin: false };
  }
  if (/(赛博|霓虹|夜|城|电音|迪斯科|citypop|cyber|neon|tokyo|synth|night)/i.test(low)) {
    return { ...BUILTIN_VINYLS[3], id: `custom-${Date.now()}`, name: shortName, title, track1: `1. ${title}`, track2: '2. MIDNIGHT DRIVE', isBuiltin: false };
  }
  if (/(樱|花|春|粉|恋|爱|玫瑰|温柔|sakura|rose|love|spring|flower)/i.test(low)) {
    return {
      ...BUILTIN_VINYLS[0],
      id: `custom-${Date.now()}`,
      name: shortName,
      title,
      subtitle: `${shortName} · 春日花影柔雾限定彩胶`,
      track1: `1. ${title}`,
      track2: '2. PETAL WHISPER',
      discOuterColor: '#d98fa7',
      discMidColor: '#efc0d0',
      discInnerColor: '#b56782',
      grooveSheenColor: '#fff1f5',
      auraColor: '#e8a2b9',
      particleColor: '#fff5f8',
      labelBgColor: '#fff9f5',
      labelRingColor: '#d692a6',
      labelTextColor: '#7a354d',
      canvasBgColor: '#fcf8f9',
      surfaceArt: 'sakura-drift',
      labelStyle: 'botanical',
      iridescence: 0.45,
      isBuiltin: false,
    };
  }
  if (/(雨|泪|怀旧|钢琴|独处|雾|秋雨|rain|piano|kyoto)/i.test(low)) {
    return {
      ...BUILTIN_VINYLS[0],
      id: `custom-${Date.now()}`,
      name: shortName,
      title,
      subtitle: `${shortName} · 静谧雨夜钢琴私藏压片`,
      track1: `1. ${title}`,
      track2: '2. WINDOW RAIN',
      discOuterColor: '#314652',
      discMidColor: '#4e6b7a',
      discInnerColor: '#1f2e36',
      grooveSheenColor: '#cbe4ed',
      auraColor: '#7da5b5',
      particleColor: '#e2f1f7',
      labelBgColor: '#eeeae2',
      labelRingColor: '#8d8373',
      labelTextColor: '#25343c',
      canvasBgColor: '#f2f3f2',
      surfaceArt: 'rain-ripple',
      labelStyle: 'editorial',
      iridescence: 0.3,
      speed: 0.82,
      isBuiltin: false,
    };
  }
  if (/(秋|金|咖啡|爵士|林|森|暖|夕阳|黄昏|jazz|autumn|forest|coffee|amber)/i.test(low)) {
    return { ...BUILTIN_VINYLS[4], id: `custom-${Date.now()}`, name: shortName, title, track1: `1. ${title}`, track2: '2. GOLDEN HOUR', isBuiltin: false };
  }
  return { ...BUILTIN_VINYLS[0], id: `custom-${Date.now()}`, name: shortName, title, track1: `1. ${title}`, track2: '2. AURORA ECHO', isBuiltin: false };
}

interface RippleWave {
  x: number;
  y: number;
  born: number;
  maxR: number;
}
interface BurstSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  size: number;
}

const InteractiveVinylCanvas: React.FC<{
  spec: VinylDesignSpec;
  playing: boolean;
  transparentBg?: boolean;
  onTogglePlay: () => void;
  canvasRef: React.RefObject<HTMLCanvasElement>;
}> = ({ spec, playing, transparentBg = false, onTogglePlay, canvasRef }) => {
  const angleRef = useRef(0);
  const spinVelRef = useRef(0);
  const armT = useRef(playing ? 1 : 0);
  const specRef = useRef(spec);
  const playingRef = useRef(playing);
  const transparentRef = useRef(transparentBg);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    lastAngle: number;
    startX: number;
    startY: number;
  } | null>(null);
  const ripplesRef = useRef<RippleWave[]>([]);
  const burstsRef = useRef<BurstSpark[]>([]);
  const geoRef = useRef({ cx: 220, cy: 220, discR: 175, pivotX: 400, pivotY: 330 });
  const [cursorStyle, setCursorStyle] = useState<'default' | 'grab' | 'grabbing' | 'pointer'>('default');

  specRef.current = spec;
  playingRef.current = playing;
  transparentRef.current = transparentBg;

  const seeds = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 44; i++) {
      const a = ((i * 137.508) % 360) * (Math.PI / 180);
      const rNorm = 0.42 + ((i * 29) % 52) / 100;
      arr.push({
        angle: a,
        rNorm,
        size: 0.65 + ((i * 17) % 10) / 10,
        phase: (i * 0.85) % (Math.PI * 2),
      });
    }
    return arr;
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(render);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = specRef.current;
      const isPlaying = playingRef.current;
      const isTransparent = transparentRef.current;
      const isScratching = Boolean(dragRef.current?.active);
      const timeSec = now * 0.001;

      const targetArm = isPlaying ? 1 : 0;
      armT.current += (targetArm - armT.current) * Math.min(1, dt * 6.5);

      if (!isScratching) {
        const targetVel = isPlaying && armT.current > 0.35 ? 0.58 * s.speed : 0;
        spinVelRef.current += (targetVel - spinVelRef.current) * Math.min(1, dt * 4.5);
        angleRef.current += spinVelRef.current * dt;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 440;
      const cssH = canvas.clientHeight || 420;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      const cx = cssW * 0.43;
      const cy = cssH * 0.5;
      const discR = Math.min(cssW * 0.385, cssH * 0.42);
      const labelR = discR * 0.345;
      const pivotX = cx + discR * 1.05;
      const pivotY = cy + discR * 0.62;
      geoRef.current = { cx, cy, discR, pivotX, pivotY };

      const energy = isPlaying ? 0.28 + 0.14 * Math.sin(timeSec * 3.0) : 0.04;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      if (!isTransparent) {
        ctx.fillStyle = s.canvasBgColor;
        ctx.fillRect(0, 0, cssW, cssH);
      }

      // Soft ambient aura
      const auraGrad = ctx.createRadialGradient(cx, cy, discR * 0.6, cx, cy, discR * (1.24 + energy * 0.1));
      auraGrad.addColorStop(0, hexToRgba(s.auraColor, isTransparent ? 0.26 : 0.22 + energy * 0.12));
      auraGrad.addColorStop(0.65, hexToRgba(s.auraColor, 0.06));
      auraGrad.addColorStop(1, hexToRgba(s.auraColor, 0));
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, discR * 1.36, 0, Math.PI * 2);
      ctx.fill();

      // Subtle circular acoustic spectrum ring
      const bars = 60;
      for (let i = 0; i < bars; i++) {
        const ba = (i / bars) * Math.PI * 2 - Math.PI / 2;
        const wave = isPlaying
          ? 0.35 + 0.65 * Math.abs(Math.sin(timeSec * 2.5 + i * 0.42) * Math.cos(timeSec * 1.3 - i * 0.2))
          : 0.12;
        const r0 = discR + 9;
        const r1 = r0 + 3.5 + wave * 11;
        ctx.strokeStyle = hexToRgba(s.auraColor, isPlaying ? 0.22 + wave * 0.32 : 0.1);
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ba) * r0, cy + Math.sin(ba) * r0);
        ctx.lineTo(cx + Math.cos(ba) * r1, cy + Math.sin(ba) * r1);
        ctx.stroke();
      }

      // Drop shadow under disc
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx + 4, cy + 10, discR + 2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.filter = 'blur(16px)';
      ctx.fill();
      ctx.restore();

      // === ROTATING VINYL DISC ===
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angleRef.current);

      // Outer bevel
      ctx.beginPath();
      ctx.arc(0, 0, discR + 2.2, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(s.grooveSheenColor, 0.3);
      ctx.fill();

      // 3-stop translucent radial gradient
      const discGrad = ctx.createRadialGradient(0, 0, labelR * 0.85, 0, 0, discR);
      discGrad.addColorStop(0, s.discInnerColor);
      discGrad.addColorStop(0.52, s.discMidColor);
      discGrad.addColorStop(0.92, s.discOuterColor);
      discGrad.addColorStop(1, s.discInnerColor);
      ctx.beginPath();
      ctx.arc(0, 0, discR, 0, Math.PI * 2);
      ctx.fillStyle = discGrad;
      ctx.fill();

      // Concentric vinyl micro-grooves
      for (let r = labelR + 9; r < discR - 5; r += 3.8) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.lineWidth = Math.floor(r) % 11 === 0 ? 1.0 : 0.68;
        ctx.strokeStyle =
          Math.floor(r) % 11 === 0 ? hexToRgba(s.grooveSheenColor, 0.16) : 'rgba(10,14,24,0.12)';
        ctx.stroke();
      }

      // Locked specular groove arcs rotating cleanly WITH disc
      ctx.lineWidth = 1.4;
      for (let k = 0; k < 12; k++) {
        const gr = labelR + 14 + ((discR - labelR - 22) * k) / 12;
        const a0 = (k * 0.55) % (Math.PI * 2);
        const aLen = 0.25 + (k % 3) * 0.18;
        ctx.beginPath();
        ctx.arc(0, 0, gr, a0, a0 + aLen);
        ctx.strokeStyle = hexToRgba(s.grooveSheenColor, 0.24);
        ctx.stroke();
      }

      // === PROCEDURAL SURFACE ART ===
      if (s.surfaceArt === 'aurora-prism') {
        for (let ring = 0; ring < 3; ring++) {
          const rr = labelR + (discR - labelR) * (0.28 + ring * 0.26);
          const aOff = ring * 2.1 + Math.sin(timeSec * 0.7 + ring) * 0.14;
          ctx.beginPath();
          ctx.arc(0, 0, rr, aOff, aOff + 1.5);
          ctx.strokeStyle = hexToRgba(ring === 1 ? s.auraColor : s.grooveSheenColor, 0.34);
          ctx.lineWidth = 3 - ring * 0.5;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
        seeds.forEach((pt, idx) => {
          const pr = discR * pt.rNorm;
          const x = Math.cos(pt.angle) * pr;
          const y = Math.sin(pt.angle) * pr;
          const pulse = 0.4 + 0.6 * Math.sin(timeSec * 2.2 + pt.phase);
          if (idx % 3 === 0) {
            drawFourPointStar(ctx, x, y, 3 + pt.size * 3.5 * pulse, hexToRgba(s.particleColor, 0.45 + 0.45 * pulse));
          } else {
            ctx.beginPath();
            ctx.arc(x, y, 1.3 + pt.size * 1.3, 0, Math.PI * 2);
            ctx.fillStyle = hexToRgba(s.grooveSheenColor, 0.22 + 0.28 * pulse);
            ctx.fill();
          }
        });
      } else if (s.surfaceArt === 'ink-koi') {
        const kois = [
          { r: discR * 0.57, baseA: 0.2, speed: 0.34, body: '#e06449', fin: '#f7c5b4', scale: 1.0 },
          { r: discR * 0.74, baseA: 2.35, speed: -0.25, body: '#f5efe6', fin: '#d96b52', scale: 0.9 },
          { r: discR * 0.66, baseA: 4.4, speed: 0.28, body: '#232f34', fin: '#e8a28b', scale: 0.82 },
        ];
        kois.forEach((koi, kIdx) => {
          const headA = koi.baseA + timeSec * koi.speed;
          const dir = koi.speed >= 0 ? 1 : -1;
          const segs = 11;
          for (let i = segs - 1; i >= 0; i--) {
            const t = i / (segs - 1);
            const lag = i * 0.042 * dir;
            const sway = Math.sin(timeSec * 5.0 - i * 0.55 + kIdx * 2) * (1.4 + t * 5.0);
            const sr = koi.r + sway;
            const sa = headA - lag;
            const sx = Math.cos(sa) * sr;
            const sy = Math.sin(sa) * sr;
            const segR = (i === 0 ? 5.5 : Math.max(1.3, (1 - t) * 6.2)) * koi.scale;
            if (i === 2) {
              ctx.save();
              ctx.translate(sx, sy);
              ctx.rotate(sa + (dir > 0 ? Math.PI / 2 : -Math.PI / 2));
              ctx.fillStyle = hexToRgba(koi.fin, 0.68);
              ctx.beginPath();
              ctx.ellipse(-6 * koi.scale, 1, 5.2 * koi.scale, 2.2 * koi.scale, -0.45, 0, Math.PI * 2);
              ctx.ellipse(6 * koi.scale, 1, 5.2 * koi.scale, 2.2 * koi.scale, 0.45, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
            ctx.beginPath();
            ctx.arc(sx, sy, segR, 0, Math.PI * 2);
            ctx.fillStyle = i > segs - 3 ? hexToRgba(koi.fin, 0.72) : koi.body;
            ctx.fill();
          }
        });
      } else if (s.surfaceArt === 'celestial-orrery') {
        [0.48, 0.65, 0.82].forEach((rn, oi) => {
          const r = discR * rn;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.strokeStyle = hexToRgba(s.grooveSheenColor, 0.34);
          ctx.lineWidth = oi === 1 ? 1.25 : 0.85;
          ctx.setLineDash(oi === 2 ? [4, 6] : []);
          ctx.stroke();
          ctx.setLineDash([]);
          const ma = timeSec * (0.34 - oi * 0.08) + oi * 2.1;
          ctx.beginPath();
          ctx.arc(0, 0, r, ma - 0.45, ma);
          ctx.strokeStyle = hexToRgba(s.grooveSheenColor, 0.55);
          ctx.lineWidth = 2.1;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(Math.cos(ma) * r, Math.sin(ma) * r, 4 - oi * 0.5, 0, Math.PI * 2);
          ctx.fillStyle = s.particleColor;
          ctx.fill();
        });
      } else if (s.surfaceArt === 'neon-wave') {
        for (let k = 0; k < 6; k++) {
          const r = labelR + (discR - labelR) * (0.18 + k * 0.14);
          const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3.4 + k * 0.9);
          const start = k * 1.1;
          ctx.beginPath();
          ctx.arc(0, 0, r, start, start + 1.2 + pulse * 0.65);
          ctx.strokeStyle = hexToRgba(k % 2 === 0 ? s.grooveSheenColor : s.auraColor, 0.45 + pulse * 0.38);
          ctx.lineWidth = 2.3;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      } else if (s.surfaceArt === 'amber-firefly') {
        seeds.slice(0, 28).forEach((pt) => {
          const pr = discR * pt.rNorm;
          const x = Math.cos(pt.angle) * pr;
          const y = Math.sin(pt.angle) * pr;
          const glow = 0.3 + 0.7 * Math.sin(timeSec * 2.3 + pt.phase);
          ctx.beginPath();
          ctx.arc(x, y, 6 * pt.size, 0, Math.PI * 2);
          ctx.fillStyle = hexToRgba(s.particleColor, 0.22 * glow);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(x, y, 2 * pt.size, 0, Math.PI * 2);
          ctx.fillStyle = hexToRgba(s.particleColor, 0.85 * glow);
          ctx.fill();
        });
      } else if (s.surfaceArt === 'sakura-drift') {
        seeds.slice(0, 26).forEach((pt, idx) => {
          const pr = discR * pt.rNorm;
          ctx.save();
          ctx.translate(Math.cos(pt.angle) * pr, Math.sin(pt.angle) * pr);
          ctx.rotate(pt.angle + Math.sin(timeSec * 1.5 + pt.phase) * 0.35);
          ctx.fillStyle = hexToRgba(idx % 2 === 0 ? s.particleColor : s.grooveSheenColor, 0.78);
          ctx.beginPath();
          ctx.ellipse(0, 0, 5.2 * pt.size, 2.5 * pt.size, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      } else if (s.surfaceArt === 'rain-ripple') {
        seeds.slice(0, 18).forEach((pt) => {
          const pr = discR * pt.rNorm;
          const wave = (timeSec * 0.46 + pt.phase) % 1;
          ctx.beginPath();
          ctx.arc(Math.cos(pt.angle) * pr, Math.sin(pt.angle) * pr, 2.5 + wave * 14, 0, Math.PI * 2);
          ctx.strokeStyle = hexToRgba(s.particleColor, (1 - wave) * 0.5);
          ctx.lineWidth = 1.2;
          ctx.stroke();
        });
      } else {
        seeds.slice(0, 30).forEach((pt) => {
          const pr = discR * pt.rNorm;
          const pulse = 0.35 + 0.65 * Math.sin(timeSec * 1.8 + pt.phase);
          drawFourPointStar(ctx, Math.cos(pt.angle) * pr, Math.sin(pt.angle) * pr, 2.4 + pt.size * 3.4 * pulse, hexToRgba(s.particleColor, 0.35 + 0.55 * pulse));
        });
      }

      // === CRISP CENTER LABEL (ZERO OVERLAP / CLIPPED SAFELY!) ===
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, labelR, 0, Math.PI * 2);
      ctx.fillStyle = s.labelBgColor;
      ctx.fill();
      ctx.clip();

      ctx.strokeStyle = s.labelRingColor;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, labelR - 3.5, 0, Math.PI * 2);
      ctx.stroke();

      if (s.labelStyle === 'astrolabe') {
        for (let t = 0; t < 24; t++) {
          const ta = (t / 24) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ta) * (labelR - 7.5), Math.sin(ta) * (labelR - 7.5));
          ctx.lineTo(Math.cos(ta) * (labelR - (t % 3 === 0 ? 3.5 : 5.5)), Math.sin(ta) * (labelR - (t % 3 === 0 ? 3.5 : 5.5)));
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }
      } else if (s.labelStyle === 'aurora-foil') {
        ctx.beginPath();
        ctx.arc(0, 0, labelR * 0.34, 0, Math.PI * 2);
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (s.labelStyle === 'botanical') {
        ctx.beginPath();
        ctx.arc(0, 0, labelR * 0.34, 0, Math.PI * 2);
        ctx.setLineDash([2.2, 2.8]);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.beginPath();
        ctx.moveTo(-labelR * 0.62, 0);
        ctx.lineTo(-labelR * 0.24, 0);
        ctx.moveTo(labelR * 0.24, 0);
        ctx.lineTo(labelR * 0.62, 0);
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      // Top curved title
      ctx.fillStyle = s.labelTextColor;
      const titleFontPx = Math.max(9.5, Math.min(13, Math.round(labelR * 0.19)));
      ctx.font = `700 ${titleFontPx}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const titleText = (s.title || 'SUIJI VINYL').slice(0, 16);
      const spanRad = Math.min(2.05, Math.max(0.75, titleText.length * 0.135));
      drawCurvedText(ctx, titleText, 0, 0, labelR * 0.72, -Math.PI / 2 - spanRad / 2, -Math.PI / 2 + spanRad / 2);

      // Cleanly spaced bottom tracklist (strictly clamped inside labelR * 1.12 so NEVER overlaps rings!)
      const trackFontPx = Math.max(7.5, Math.min(9.5, Math.round(labelR * 0.13)));
      ctx.font = `500 ${trackFontPx}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.globalAlpha = 0.82;
      const maxTextW = labelR * 1.15;
      if (s.track1) ctx.fillText(s.track1.slice(0, 18), 0, labelR * 0.54, maxTextW);
      if (s.track2) ctx.fillText(s.track2.slice(0, 18), 0, labelR * 0.72, maxTextW * 0.88);
      ctx.globalAlpha = 1;

      // Center spindle hole
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();

      ctx.restore(); // end label clip
      ctx.restore(); // end rotating disc

      // === CALM STATIC STUDIO SPECULAR SHEEN (NO POINTER-FOLLOW JITTER!) ===
      ctx.save();
      ctx.translate(cx, cy);
      ctx.beginPath();
      ctx.arc(0, 0, discR, 0, Math.PI * 2);
      ctx.arc(0, 0, labelR, 0, Math.PI * 2, true);
      ctx.clip();
      const staticSheenAngle = -Math.PI * 0.28;
      for (const side of [0, Math.PI]) {
        const aMid = staticSheenAngle + side;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, discR + 4, aMid - 0.3, aMid + 0.3);
        ctx.closePath();
        const sg = ctx.createRadialGradient(0, 0, labelR, 0, 0, discR);
        sg.addColorStop(0, `rgba(255,255,255,${0.02 + s.iridescence * 0.05})`);
        sg.addColorStop(0.55, hexToRgba(s.grooveSheenColor, 0.07 + s.iridescence * 0.13));
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg;
        ctx.fill();
      }
      ctx.restore();

      // === CLICK RIPPLES & BURSTS ===
      ripplesRef.current = ripplesRef.current.filter((rp) => now - rp.born < 950);
      ripplesRef.current.forEach((rp) => {
        const p = (now - rp.born) / 950;
        const ease = 1 - Math.pow(1 - p, 3);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, 6 + ease * rp.maxR, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(s.particleColor, (1 - p) * 0.72);
        ctx.lineWidth = 2 * (1 - p * 0.6);
        ctx.stroke();
      });

      burstsRef.current = burstsRef.current.filter((b) => now - b.born < 800);
      burstsRef.current.forEach((b) => {
        const p = (now - b.born) / 800;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= 0.95;
        b.vy *= 0.95;
        drawFourPointStar(ctx, b.x, b.y, b.size * (1 - p * 0.65), hexToRgba(s.particleColor, 1 - p));
      });

      // === INTERACTIVE TONEARM ===
      const armRot = 0.18 - armT.current * 0.43;
      ctx.save();
      ctx.translate(pivotX, pivotY);

      const restDist = discR * 0.56;
      ctx.beginPath();
      ctx.arc(Math.sin(0.18) * restDist, -Math.cos(0.18) * restDist, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(148,163,184,0.32)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148,163,184,0.65)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 2, 30, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15,23,42,0.16)';
      ctx.fill();

      const baseGrad = ctx.createLinearGradient(-28, -28, 28, 28);
      baseGrad.addColorStop(0, '#f8fafc');
      baseGrad.addColorStop(1, '#cbd5e1');
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fillStyle = baseGrad;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#94a3b8';
      ctx.stroke();

      ctx.rotate(armRot);
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.roundRect(-10, 22, 20, 15, 4);
      ctx.fill();

      const armLen = discR * 1.1;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 22);
      ctx.lineTo(0, -armLen);
      ctx.stroke();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-3.5, 21);
      ctx.lineTo(-3.5, -armLen);
      ctx.moveTo(3.5, 21);
      ctx.lineTo(3.5, -armLen);
      ctx.stroke();

      ctx.save();
      ctx.translate(0, -armLen);
      ctx.rotate(-0.34);
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.roundRect(-9, -22, 18, 24, 4);
      ctx.fill();
      ctx.stroke();
      if (armT.current > 0.78) {
        ctx.beginPath();
        ctx.arc(0, -19, 8 + energy * 4, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(s.auraColor, 0.25 + energy * 0.22);
        ctx.fill();
      }
      ctx.fillStyle = armT.current > 0.78 ? s.auraColor : '#94a3b8';
      ctx.fillRect(-4.5, -19, 9, 3.8);
      ctx.restore();

      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fillStyle = '#334155';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();

      ctx.restore();
      ctx.restore();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [seeds, canvasRef]);

  const getLocal = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const isHitTonearm = (x: number, y: number) => {
    const { pivotX, pivotY, discR } = geoRef.current;
    if (Math.hypot(x - pivotX, y - pivotY) < 38) return true;
    const armRot = 0.18 - armT.current * 0.43;
    const dx = x - pivotX;
    const dy = y - pivotY;
    const lx = dx * Math.cos(-armRot) - dy * Math.sin(-armRot);
    const ly = dx * Math.sin(-armRot) + dy * Math.cos(-armRot);
    return Math.abs(lx) < 22 && ly > -discR * 1.22 && ly < 38;
  };

  const isHitDisc = (x: number, y: number) => {
    const { cx, cy, discR } = geoRef.current;
    return Math.hypot(x - cx, y - cy) <= discR;
  };

  return (
    <canvas
      ref={canvasRef}
      style={{ cursor: cursorStyle }}
      className="w-full h-full block rounded-2xl touch-none select-none"
      onPointerDown={(e) => {
        const { x, y } = getLocal(e);
        if (isHitTonearm(x, y)) {
          onTogglePlay();
          return;
        }
        if (isHitDisc(x, y)) {
          e.currentTarget.setPointerCapture(e.pointerId);
          const { cx, cy } = geoRef.current;
          dragRef.current = {
            active: true,
            moved: false,
            lastAngle: Math.atan2(y - cy, x - cx),
            startX: x,
            startY: y,
          };
          setCursorStyle('grabbing');
        }
      }}
      onPointerMove={(e) => {
        const { x, y } = getLocal(e);
        if (dragRef.current?.active) {
          const { cx, cy } = geoRef.current;
          const curA = Math.atan2(y - cy, x - cx);
          let delta = curA - dragRef.current.lastAngle;
          if (delta > Math.PI) delta -= Math.PI * 2;
          if (delta < -Math.PI) delta += Math.PI * 2;
          angleRef.current += delta;
          spinVelRef.current = delta * 34;
          dragRef.current.lastAngle = curA;
          if (Math.hypot(x - dragRef.current.startX, y - dragRef.current.startY) > 5) {
            dragRef.current.moved = true;
          }
          return;
        }
        if (isHitTonearm(x, y)) setCursorStyle('pointer');
        else if (isHitDisc(x, y)) setCursorStyle('grab');
        else setCursorStyle('default');
      }}
      onPointerUp={(e) => {
        if (dragRef.current?.active) {
          const wasMoved = dragRef.current.moved;
          dragRef.current = null;
          setCursorStyle('grab');
          if (!wasMoved) {
            const { x, y } = getLocal(e);
            const now = performance.now();
            ripplesRef.current.push({ x, y, born: now, maxR: 54 });
            for (let i = 0; i < 12; i++) {
              const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
              const spd = 46 + Math.random() * 72;
              burstsRef.current.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, born: now, size: 3.2 + Math.random() * 3 });
            }
          }
        }
      }}
      onPointerLeave={() => {
        if (dragRef.current?.active) dragRef.current = null;
        setCursorStyle('default');
      }}
    />
  );
};

const CollectorSleeveArtwork: React.FC<{ folder: 'cd_a' | 'cd_b'; playing: boolean }> = ({ folder, playing }) => {
  const [slidOut, setSlidOut] = useState(false);
  useEffect(() => {
    setSlidOut(false);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setSlidOut(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [folder]);
  const base = `./cd/${folder}`;
  return (
    <div className="relative w-full max-w-[350px] aspect-square rounded-2xl overflow-hidden border border-slate-200/70 dark:border-slate-700/70 shadow-xl select-none">
      <img src={`${base}/01_backdrop.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
      <div
        style={{
          transform: slidOut ? 'translateX(0%)' : 'translateX(-22%)',
          transition: slidOut ? 'transform 760ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
        }}
        className="absolute inset-0"
      >
        <img src={`${base}/02_disc_shadow.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
        <img src={`${base}/03_vinyl_disc.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
        <img
          src={`${base}/04_vinyl_label_artwork.webp`}
          alt=""
          draggable={false}
          style={{ transformOrigin: '70.8125% 50.3958%', animationPlayState: playing ? 'running' : 'paused' }}
          className="suiji-vinyl-spin absolute inset-0 w-full h-full object-contain pointer-events-none"
        />
      </div>
      <img src={`${base}/05_sleeve_shadow.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
      <img src={`${base}/06_sleeve_cover_artwork.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
      <img src={`${base}/07_sleeve_gloss_and_edges.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
    </div>
  );
};

export const VinylStudioView: React.FC<{ desktopTransparent?: boolean }> = ({
  desktopTransparent = false,
}) => {
  const { settings, theme, unlockAchievement } = useWorkspaceStore();
  const isDark = theme === 'dark';

  // Make html/body/#root truly transparent in desktopTransparent Electron window!
  useEffect(() => {
    if (!desktopTransparent) return;
    const root = document.getElementById('root');
    const prevHtmlBg = document.documentElement.style.background;
    const prevBodyBg = document.body.style.background;
    const prevRootBg = root?.style.background || '';
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    if (root) root.style.background = 'transparent';
    return () => {
      document.documentElement.style.background = prevHtmlBg;
      document.body.style.background = prevBodyBg;
      if (root) root.style.background = prevRootBg;
    };
  }, [desktopTransparent]);

  const [savedVinyls, setSavedVinyls] = useState<VinylDesignSpec[]>(() => loadSavedVinyls());
  const [activeSpec, setActiveSpec] = useState<VinylDesignSpec>(BUILTIN_VINYLS[0]);
  const [lovePalette, setLovePalette] = useState<LoveVinylPalette>('rose');

  // Unified Audio & Playlist State (works across ALL creative + collector records!)
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.75);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(235);
  const [tracks, setTracks] = useState<CustomTrackItem[]>(() => {
    try {
      const raw = localStorage.getItem(PLAYLIST_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((t) => t && t.kind !== 'local') : [];
    } catch {
      return [];
    }
  });
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [linkInput, setLinkInput] = useState('');
  const [linkTitle, setLinkTitle] = useState('');

  // Lyrics & Style State
  const [lyrics, setLyrics] = useState<LyricLine[]>(DEFAULT_LYRICS);
  const [showLyrics, setShowLyrics] = useState(true);
  const [rightPanel, setRightPanel] = useState<'lyrics' | 'playlist'>('lyrics');
  const [lyricStyle, setLyricStyle] = useState<LyricStyleConfig>(() => {
    try {
      const raw = localStorage.getItem(LYRIC_STYLE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {
      color: desktopTransparent ? '#7dd3fc' : isDark ? '#e2e8f0' : '#1e293b',
      size: desktopTransparent ? 'xl' : 'lg',
      align: 'center',
      glow: true,
    };
  });

  // Design Workbench Drawer (tucked cleanly into Settings button!)
  const [designDrawerOpen, setDesignDrawerOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiDesigning, setAiDesigning] = useState(false);
  const [showPromptSpec, setShowPromptSpec] = useState(false);
  const [copiedSpec, setCopiedSpec] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pinnedOnTop, setPinnedOnTop] = useState(false);
  const [desktopShowDisc, setDesktopShowDisc] = useState(true);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [sleepMinutes, setSleepMinutes] = useState<number>(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number>(0);
  const [lyricOffsetSec, setLyricOffsetSec] = useState<number>(0);
  const [lyricGap, setLyricGap] = useState<'compact' | 'normal' | 'relaxed'>('normal');
  const [showShelf, setShowShelf] = useState<boolean>(true);
  const [stageBg, setStageBg] = useState<VinylStageBgConfig>(() => {
    try {
      const raw = localStorage.getItem(STAGE_BG_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return { mode: 'default', blurPx: 4, dimOpacity: 0.25 };
  });

  useEffect(() => {
    try {
      localStorage.setItem(STAGE_BG_KEY, JSON.stringify(stageBg));
    } catch {
      // ignore
    }
  }, [stageBg]);

  const activeBgPreset = STAGE_BG_PRESETS.find((p) => p.id === stageBg.presetId);
  const hasRichStageBg =
    !desktopTransparent &&
    ((stageBg.mode === 'image' && Boolean(stageBg.imageUrl)) ||
      (stageBg.mode === 'preset' && Boolean(activeBgPreset)));
  const stageIsLightOnCustomBg =
    stageBg.mode === 'preset' && activeBgPreset?.darkText === true;
  const stageUsesLightInk = hasRichStageBg && !stageIsLightOnCustomBg;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeLyricRef = useRef<HTMLButtonElement | null>(null);

  const providers = settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
  const activeProvider =
    providers.find((p) => p.id === settings.activeProviderId) ?? providers[0];
  const hasApiKey = Boolean(activeProvider?.apiKey?.trim());

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 3000);
  };

  useEffect(() => {
    try {
      localStorage.setItem(LYRIC_STYLE_KEY, JSON.stringify(lyricStyle));
    } catch {
      // ignore
    }
  }, [lyricStyle]);

  // Active audio source: ALWAYS defaults to real './cd/purest_love.mp3' so playback works immediately!
  const activeTrack = tracks.find((t) => t.id === activeTrackId) ?? null;
  const isNeteaseEmbed =
    activeTrack?.kind === 'netease-song' || activeTrack?.kind === 'netease-playlist';
  const audioSrc = activeTrack && !isNeteaseEmbed ? activeTrack.src : './cd/purest_love.mp3';

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || isNeteaseEmbed) return;
    audio.volume = volume;
    audio.muted = muted;
    audio.playbackRate = playbackRate;
    if (playing) {
      void audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [playing, volume, muted, playbackRate, audioSrc, isNeteaseEmbed]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepMinutes <= 0) {
      setSleepRemainingSec(0);
      return;
    }
    setSleepRemainingSec(sleepMinutes * 60);
    const id = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          setPlaying(false);
          setSleepMinutes(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sleepMinutes]);

  // Spacebar toggles play/pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || (e.target as HTMLElement)?.isContentEditable) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Compute active lyric index & smoothly scroll into view (respecting user lyricOffsetSec)
  let activeLyricIdx = 0;
  const shiftedTime = currentTime + lyricOffsetSec;
  for (let i = 0; i < lyrics.length; i++) {
    if (shiftedTime >= lyrics[i].at) activeLyricIdx = i;
  }
  useEffect(() => {
    activeLyricRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeLyricIdx]);

  const handleAIDesign = async () => {
    const query = aiPrompt.trim();
    if (!query || aiDesigning) return;
    setAiDesigning(true);
    try {
      if (hasApiKey && activeProvider) {
        const reply = await callAIChat(activeProvider, [
          { role: 'system', content: VINYL_DESIGN_PROMPT_MD },
          { role: 'user', content: `请严格遵循大师设计规范 JSON 格式，为以下主题或歌曲设计专属黑胶：${query}` },
        ]);
        const match = reply.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          const validArts: VinylSurfaceArt[] = [
            'aurora-prism',
            'ink-koi',
            'celestial-orrery',
            'neon-wave',
            'amber-firefly',
            'sakura-drift',
            'rain-ripple',
            'velvet-stars',
          ];
          const validLabels: VinylLabelStyle[] = ['aurora-foil', 'astrolabe', 'editorial', 'botanical'];
          const safeHex = (v: unknown, fb: string) =>
            typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim() : fb;

          const designed: VinylDesignSpec = {
            id: `custom-${Date.now()}`,
            name: String(parsed.name || query).slice(0, 12),
            title: String(parsed.title || query).slice(0, 18),
            subtitle: String(parsed.subtitle || `${query} · 专属定制黑胶`).slice(0, 28),
            sideLabel: String(parsed.sideLabel || 'SIDE A').slice(0, 10),
            track1: String(parsed.track1 || `1. ${query}`).slice(0, 20),
            track2: String(parsed.track2 || '2. B-SIDE').slice(0, 20),
            discOuterColor: safeHex(parsed.discOuterColor, '#3a5ba0'),
            discMidColor: safeHex(parsed.discMidColor, '#6f8fd6'),
            discInnerColor: safeHex(parsed.discInnerColor, '#25396e'),
            grooveSheenColor: safeHex(parsed.grooveSheenColor, '#e9d5ff'),
            auraColor: safeHex(parsed.auraColor, '#818cf8'),
            particleColor: safeHex(parsed.particleColor, '#f5f3ff'),
            labelBgColor: safeHex(parsed.labelBgColor, '#faf7f2'),
            labelRingColor: safeHex(parsed.labelRingColor, '#c5a46d'),
            labelTextColor: safeHex(parsed.labelTextColor, '#2a3457'),
            canvasBgColor: safeHex(parsed.canvasBgColor, '#f6f7fb'),
            surfaceArt: validArts.includes(parsed.surfaceArt) ? parsed.surfaceArt : 'aurora-prism',
            labelStyle: validLabels.includes(parsed.labelStyle) ? parsed.labelStyle : 'aurora-foil',
            iridescence: Math.min(1, Math.max(0.1, Number(parsed.iridescence) || 0.65)),
            speed: Math.min(1.8, Math.max(0.5, Number(parsed.speed) || 0.95)),
            designNote: typeof parsed.designNote === 'string' ? parsed.designNote.slice(0, 40) : undefined,
          };
          setActiveSpec(designed);
          setPlaying(true);
          flash(`AI 已按大师规范定制黑胶「${designed.name}」`);
          return;
        }
      }
      const localDesigned = buildLocalVinylFromPrompt(query);
      setActiveSpec(localDesigned);
      setPlaying(true);
      flash(`已根据主题「${localDesigned.name}」匹配生成专属黑胶`);
    } catch {
      const fb = buildLocalVinylFromPrompt(query);
      setActiveSpec(fb);
      setPlaying(true);
      flash(`已生成「${fb.name}」黑胶设计`);
    } finally {
      setAiDesigning(false);
    }
  };

  const handleSaveToShelf = () => {
    const newItem: VinylDesignSpec = {
      ...activeSpec,
      id: activeSpec.isBuiltin ? `custom-${Date.now()}` : activeSpec.id,
      name: activeSpec.name || activeSpec.title.slice(0, 10) || '自定义黑胶',
      collectorKind: undefined,
      isBuiltin: false,
    };
    const next = [newItem, ...savedVinyls.filter((v) => v.id !== newItem.id)].slice(0, 24);
    setSavedVinyls(next);
    setActiveSpec(newItem);
    saveCustomVinyls(next);
    flash(`已保存「${newItem.name}」到我的唱片架`);
  };

  const handleDeleteSaved = async (item: VinylDesignSpec) => {
    const ok = await confirmDialog({
      title: '删除自定义唱片',
      message: `确定从唱片架删除「${item.name}」吗？`,
      confirmText: '确认删除',
      tone: 'danger',
    });
    if (!ok) return;
    const next = savedVinyls.filter((v) => v.id !== item.id);
    setSavedVinyls(next);
    saveCustomVinyls(next);
    if (activeSpec.id === item.id) setActiveSpec(BUILTIN_VINYLS[0]);
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeSpec.title || 'suiji-vinyl'}.png`;
    a.click();
    flash('已导出高清黑胶唱片封面 PNG');
  };

  const updateField = <K extends keyof VinylDesignSpec>(key: K, value: VinylDesignSpec[K]) => {
    setActiveSpec((prev) => ({ ...prev, [key]: value }));
  };

  const allShelfRecords = useMemo(() => [...savedVinyls, ...BUILTIN_VINYLS], [savedVinyls]);

  const handleShuffleRecord = () => {
    const others = allShelfRecords.filter((r) => r.id !== activeSpec.id);
    if (others.length === 0) return;
    const pick = others[Math.floor(Math.random() * others.length)];
    setActiveSpec(pick);
    if (pick.achievementId) unlockAchievement(pick.achievementId);
  };

  const lyricSizeClass =
    lyricStyle.size === 'xl'
      ? desktopTransparent
        ? 'text-3xl sm:text-5xl font-black tracking-wide'
        : 'text-2xl sm:text-3xl font-extrabold'
      : lyricStyle.size === 'lg'
        ? desktopTransparent
          ? 'text-2xl sm:text-4xl font-extrabold'
          : 'text-xl sm:text-2xl font-bold'
        : lyricStyle.size === 'md'
          ? 'text-base sm:text-lg font-semibold'
          : 'text-sm font-medium';

  const nowPlayingTitle = activeTrack ? activeTrack.title : '《白色毛衣》 · 典藏原声';

  return (
    <div
      className={`relative flex-1 h-full flex flex-col overflow-hidden select-none ${
        desktopTransparent ? 'bg-transparent' : hasRichStageBg ? 'bg-slate-950' : 'bg-[var(--app-bg)]'
      }`}
    >
      {/* Custom Stage Wallpaper / Gradient Backdrop */}
      {hasRichStageBg && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          {stageBg.mode === 'image' && stageBg.imageUrl ? (
            <img
              src={stageBg.imageUrl}
              alt=""
              style={{
                filter: stageBg.blurPx > 0 ? `blur(${stageBg.blurPx}px)` : undefined,
                transform: stageBg.blurPx > 0 ? 'scale(1.06)' : undefined,
              }}
              className="w-full h-full object-cover transition-all duration-300"
            />
          ) : (
            <div
              style={{ background: activeBgPreset?.css }}
              className="w-full h-full transition-all duration-500"
            />
          )}
          <div
            style={{ backgroundColor: `rgba(10, 14, 24, ${stageBg.dimOpacity})` }}
            className="absolute inset-0"
          />
        </div>
      )}

      {/* Hidden Unified Audio Element */}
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

      {/* === TOP HEADER BAR (STABLE, NEVER JUMPS!) === */}
      <div
        style={desktopTransparent ? ({ WebkitAppRegion: 'drag' } as React.CSSProperties) : undefined}
        className={`shrink-0 px-5 sm:px-7 py-3 flex flex-wrap items-center justify-between gap-2 z-20 ${
          desktopTransparent
            ? 'bg-slate-900/25 hover:bg-slate-900/45 transition-colors rounded-t-2xl'
            : hasRichStageBg
              ? 'border-b border-white/15 bg-black/15 backdrop-blur-md'
              : 'border-b border-slate-200/70 dark:border-slate-800/80 bg-[var(--app-bg)]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`size-8 rounded-xl flex items-center justify-center shrink-0 ${
              desktopTransparent || stageUsesLightInk
                ? 'bg-white/15 text-white border border-white/25'
                : 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent)] border border-[var(--ui-accent-border)]'
            }`}
          >
            <Disc3 className={`size-4 ${playing ? 'animate-spin' : ''}`} style={{ animationDuration: '4.5s' }} />
          </div>
          <div className="min-w-0">
            <div
              className={`text-sm font-semibold truncate ${
                desktopTransparent || stageUsesLightInk
                  ? 'text-white drop-shadow'
                  : 'text-slate-900 dark:text-slate-50'
              }`}
            >
              黑胶唱片工坊 · {activeSpec.name}
            </div>
            {!desktopTransparent && (
              <div
                className={`text-[11px] truncate ${
                  stageUsesLightInk ? 'text-white/75' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {activeSpec.quote || activeSpec.subtitle}
              </div>
            )}
          </div>
        </div>

        {/* Right stable controls (non-drag in transparent mode) */}
        <div
          style={desktopTransparent ? ({ WebkitAppRegion: 'no-drag' } as React.CSSProperties) : undefined}
          className="flex flex-wrap items-center gap-1.5"
        >
          {desktopTransparent && (
            <button
              type="button"
              onClick={() => setDesktopShowDisc((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 px-2.5 py-1 text-xs font-medium transition"
              title="切换显示黑胶盘面"
            >
              {desktopShowDisc ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              {desktopShowDisc ? '纯歌词' : '显唱片'}
            </button>
          )}

          {window.electronAPI?.openNeteaseLoginWindow && (
            <button
              type="button"
              onClick={() => void window.electronAPI?.openNeteaseLoginWindow?.()}
              className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium border transition ${
                desktopTransparent
                  ? 'bg-white/15 hover:bg-white/25 text-white border-white/20'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[var(--ui-accent-border)] hover:text-[var(--ui-accent-text)]'
              }`}
              title="登录网易云音乐账号以同步个人歌单与 VIP 播放"
            >
              <LogIn className="size-3.5 text-rose-500" /> 网易云同步
            </button>
          )}

          {!desktopTransparent && (
            <button
              type="button"
              onClick={() => setDesignDrawerOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition ${
                designDrawerOpen
                  ? 'bg-[var(--ui-accent)] text-white border-transparent shadow-xs'
                  : 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] hover:brightness-95'
              }`}
            >
              <SlidersHorizontal className="size-3.5" /> 设计台与设置
            </button>
          )}

          {desktopTransparent && (
            <>
              <button
                type="button"
                onClick={async () => {
                  const res = await window.electronAPI?.setVinylDesktopProps?.({ alwaysOnTop: !pinnedOnTop });
                  if (res?.ok) setPinnedOnTop(Boolean(res.alwaysOnTop));
                }}
                title={pinnedOnTop ? '取消置顶' : '窗口置顶'}
                className={`p-1.5 rounded-xl border transition ${
                  pinnedOnTop
                    ? 'bg-[var(--ui-accent)] text-white border-transparent'
                    : 'bg-white/15 hover:bg-white/25 text-white border-white/20'
                }`}
              >
                <Pin className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void window.electronAPI?.setVinylDesktopProps?.({ minimize: true })}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 transition"
              >
                <Minus className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void window.electronAPI?.setVinylDesktopProps?.({ maximizeToggle: true })}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 transition"
              >
                <Square className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => void window.electronAPI?.setVinylDesktopProps?.({ close: true })}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-rose-500 text-white border border-white/20 transition"
              >
                <X className="size-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {notice && (
        <div className="mx-6 mt-2 rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] px-3.5 py-1.5 text-xs font-medium text-[var(--ui-accent-text)] z-20">
          {notice}
        </div>
      )}

      {/* === MAIN STAGE: LEFT VINYL + RIGHT IMMERSIVE LYRICS / PLAYLIST === */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto px-5 sm:px-7 py-4 pb-24">
        <div className="mx-auto max-w-6xl h-full flex flex-col justify-between gap-4">
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            {/* LEFT: Unified Vinyl Stage (Creative Generative OR Collector CD I/II/III) */}
            {(!desktopTransparent || desktopShowDisc) && (
              <div
                className={`${
                  showLyrics ? 'lg:col-span-6' : 'lg:col-span-12'
                } flex flex-col items-center justify-center gap-3`}
              >
                {activeSpec.collectorKind === 'cd_c' ? (
                  <div className="flex flex-col items-center gap-2.5 w-full">
                    <div className="w-full max-w-[330px] rounded-2xl overflow-hidden shadow-xl border border-slate-200/70 dark:border-slate-700/70">
                      <LoveVinylCanvas
                        playing={playing}
                        palette={lovePalette}
                        isDark={isDark}
                        className="w-full h-auto"
                      />
                    </div>
                    <div className="flex flex-wrap justify-center gap-1.5 max-w-[360px]">
                      {LOVE_PALETTES.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setLovePalette(p.id)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] whitespace-nowrap transition ${
                            lovePalette === p.id
                              ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                              : desktopTransparent
                                ? 'border-white/20 bg-black/30 text-white/85 hover:bg-black/45'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span className="size-2.5 rounded-full shrink-0 border border-black/15" style={{ backgroundColor: p.dot }} />
                          <span>{p.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : activeSpec.collectorKind === 'cd_a' || activeSpec.collectorKind === 'cd_b' ? (
                  <CollectorSleeveArtwork
                    key={activeSpec.collectorKind}
                    folder={activeSpec.collectorKind}
                    playing={playing}
                  />
                ) : (
                  <div
                    className={`relative w-full max-w-[460px] aspect-[4/3.6] rounded-2xl overflow-hidden ${
                      desktopTransparent
                        ? ''
                        : 'border border-slate-200/80 dark:border-slate-800 shadow-sm'
                    }`}
                  >
                    <InteractiveVinylCanvas
                      spec={activeSpec}
                      playing={playing}
                      transparentBg={desktopTransparent || hasRichStageBg}
                      onTogglePlay={() => setPlaying((p) => !p)}
                      canvasRef={canvasRef}
                    />
                  </div>
                )}

                {/* Unified Record Shelf Pills (Creative + Collector together!) */}
                {!desktopTransparent && showShelf && (
                  <div className="w-full max-w-[460px] flex flex-wrap items-center justify-center gap-1.5">
                    {allShelfRecords.map((v) => {
                      const active = activeSpec.id === v.id;
                      const isCollector = Boolean(v.collectorKind);
                      return (
                        <div
                          key={v.id}
                          onClick={() => {
                            setActiveSpec(v);
                            if (v.achievementId) unlockAchievement(v.achievementId);
                          }}
                          className={`group inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-medium cursor-pointer transition ${
                            active
                              ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] shadow-2xs'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-[var(--ui-accent-border)]'
                          }`}
                        >
                          <span
                            className="size-3.5 rounded-full border-2 shrink-0"
                            style={{ backgroundColor: v.discMidColor, borderColor: v.labelBgColor }}
                          />
                          <span className="max-w-[84px] truncate">{v.name}</span>
                          {isCollector && (
                            <span className="rounded bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 px-1 py-0.2 text-[10px] font-semibold leading-tight">
                              典藏
                            </span>
                          )}
                          {!v.isBuiltin && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDeleteSaved(v);
                              }}
                              className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-rose-500 transition"
                              title="删除"
                            >
                              <Trash2 className="size-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* RIGHT: Modern Immersive Lyrics & Playlist Stage */}
            {showLyrics && (
              <div
                className={`${
                  !desktopTransparent || desktopShowDisc ? 'lg:col-span-6' : 'lg:col-span-12'
                } h-full max-h-[470px] flex flex-col rounded-2xl ${
                  desktopTransparent
                    ? 'bg-transparent px-4 py-2'
                    : hasRichStageBg
                      ? stageUsesLightInk
                        ? 'border border-white/18 bg-slate-950/25 backdrop-blur-xl p-5 shadow-lg'
                        : 'border border-slate-200/70 bg-white/60 backdrop-blur-xl p-5 shadow-sm'
                      : 'border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs'
                }`}
              >
                {/* Right Panel Switcher + Quick Lyric Color Dots */}
                {!desktopTransparent && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-medium">
                      <button
                        type="button"
                        onClick={() => setRightPanel('lyrics')}
                        className={`rounded-lg px-3 py-1 transition ${
                          rightPanel === 'lyrics'
                            ? 'bg-white dark:bg-slate-700 text-[var(--ui-accent-text)] shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        沉浸歌词
                      </button>
                      <button
                        type="button"
                        onClick={() => setRightPanel('playlist')}
                        className={`rounded-lg px-3 py-1 transition ${
                          rightPanel === 'playlist'
                            ? 'bg-white dark:bg-slate-700 text-[var(--ui-accent-text)] shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        歌单与音频 ({tracks.length + 1})
                      </button>
                    </div>

                    {rightPanel === 'lyrics' && (
                      <div className="flex items-center gap-1.5">
                        {LYRIC_COLOR_PRESETS.slice(0, 5).map((c) => (
                          <button
                            key={c.color}
                            type="button"
                            title={`歌词颜色：${c.label}`}
                            onClick={() => setLyricStyle((s) => ({ ...s, color: c.color }))}
                            className={`size-4 rounded-full border transition ${
                              lyricStyle.color.toLowerCase() === c.color.toLowerCase()
                                ? 'ring-2 ring-[var(--ui-accent)] scale-110 border-white'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                            style={{ backgroundColor: c.color }}
                          />
                        ))}
                        <label
                          title="导入 .lrc 歌词文件"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] text-slate-600 dark:text-slate-300 hover:border-[var(--ui-accent-border)] cursor-pointer ml-1"
                        >
                          <FileText className="size-3" /> LRC
                          <input
                            type="file"
                            accept=".lrc,.txt"
                            className="sr-only"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (!f) return;
                              const reader = new FileReader();
                              reader.onload = () => {
                                const parsed = parseLrcText(String(reader.result || ''));
                                if (parsed.length > 0) {
                                  setLyrics(parsed);
                                  flash(`已载入 ${parsed.length} 行同步歌词`);
                                } else {
                                  flash('未识别到 [00:00] 时间轴格式的 LRC 歌词');
                                }
                              };
                              reader.readAsText(f);
                            }}
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )}

                {/* Lyrics View vs Playlist View */}
                {rightPanel === 'lyrics' || desktopTransparent ? (
                  isNeteaseEmbed && activeTrack?.neteaseId ? (
                    <div className="flex-1 flex flex-col items-center justify-center gap-3">
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        网易云音乐播放中 · {activeTrack.title}
                      </div>
                      <iframe
                        title={activeTrack.title}
                        src={`https://music.163.com/outchain/player?type=${
                          activeTrack.kind === 'netease-playlist' ? 0 : 2
                        }&id=${activeTrack.neteaseId}&auto=1&height=66`}
                        className="w-full h-[86px] rounded-xl border border-slate-200 dark:border-slate-700"
                      />
                    </div>
                  ) : (
                    <div
                      className={`flex-1 overflow-y-auto no-scrollbar py-10 ${
                        lyricGap === 'compact' ? 'space-y-2.5' : lyricGap === 'relaxed' ? 'space-y-7' : 'space-y-5'
                      } ${
                        lyricStyle.align === 'center' ? 'text-center' : 'text-left'
                      }`}
                    >
                      {lyrics.map((item, idx) => {
                        const isCur = idx === activeLyricIdx;
                        const dist = Math.abs(idx - activeLyricIdx);
                        return (
                          <button
                            key={`${item.at}-${idx}`}
                            ref={isCur ? activeLyricRef : undefined}
                            type="button"
                            onClick={() => {
                              setCurrentTime(item.at);
                              if (audioRef.current) audioRef.current.currentTime = item.at;
                              setPlaying(true);
                            }}
                            style={{
                              color: isCur ? lyricStyle.color : undefined,
                              textShadow:
                                isCur && lyricStyle.glow
                                  ? desktopTransparent
                                    ? `0 4px 22px ${hexToRgba(lyricStyle.color, 0.55)}, 0 2px 6px rgba(0,0,0,0.45)`
                                    : `0 2px 14px ${hexToRgba(lyricStyle.color, 0.32)}`
                                  : desktopTransparent
                                    ? '0 2px 8px rgba(0,0,0,0.45)'
                                    : undefined,
                            }}
                            className={`block w-full transition-all duration-300 cursor-pointer leading-snug ${
                              lyricStyle.align === 'center' ? 'text-center' : 'text-left'
                            } ${
                              isCur
                                ? `${lyricSizeClass} scale-[1.03] opacity-100`
                                : dist === 1
                                  ? desktopTransparent
                                    ? 'text-lg sm:text-xl font-semibold text-white/65 opacity-75 hover:opacity-95'
                                    : 'text-sm sm:text-base font-medium text-slate-500 dark:text-slate-400 opacity-75 hover:opacity-100'
                                  : desktopTransparent
                                    ? 'text-base font-medium text-white/40 opacity-45 hover:opacity-75'
                                    : 'text-xs sm:text-sm text-slate-400 dark:text-slate-500 opacity-50 hover:opacity-85'
                            }`}
                          >
                            {item.line}
                          </button>
                        );
                      })}
                    </div>
                  )
                ) : (
                  <div className="flex-1 flex flex-col min-h-0 space-y-3">
                    {/* Add Local Audio or NetEase Link */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        value={linkInput}
                        onChange={(e) => setLinkInput(e.target.value)}
                        placeholder="粘贴网易云单曲/歌单或在线音频链接..."
                        className="flex-1 min-w-[160px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs outline-none focus:border-[var(--ui-accent)]"
                      />
                      <input
                        type="text"
                        value={linkTitle}
                        onChange={(e) => setLinkTitle(e.target.value)}
                        placeholder="曲名(可选)"
                        className="w-24 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs outline-none focus:border-[var(--ui-accent)]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const item = parseMusicLink(linkInput, linkTitle);
                          if (!item) {
                            flash('请输入有效的网易云或音频 URL');
                            return;
                          }
                          const next = [item, ...tracks];
                          setTracks(next);
                          try {
                            localStorage.setItem(PLAYLIST_KEY, JSON.stringify(next.filter((t) => t.kind !== 'local')));
                          } catch {
                            // ignore
                          }
                          setActiveTrackId(item.id);
                          setPlaying(true);
                          setLinkInput('');
                          setLinkTitle('');
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-[var(--ui-accent)] text-white px-3 py-1.5 text-xs font-semibold hover:brightness-95 transition"
                      >
                        <Link2 className="size-3.5" /> 添加
                      </button>
                      <label className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[var(--ui-accent-border)] px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer transition">
                        <FolderPlus className="size-3.5 text-[var(--ui-accent)]" /> 本地音频
                        <input
                          type="file"
                          accept="audio/*"
                          multiple
                          className="sr-only"
                          onChange={(e) => {
                            const files = Array.from(e.target.files || []);
                            e.target.value = '';
                            if (!files.length) return;
                            const added: CustomTrackItem[] = files.map((f) => ({
                              id: `loc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                              kind: 'local',
                              title: f.name.replace(/\.[^.]+$/, ''),
                              src: URL.createObjectURL(f),
                            }));
                            setTracks((prev) => [...added, ...prev]);
                            setActiveTrackId(added[0].id);
                            setPlaying(true);
                          }}
                        />
                      </label>
                    </div>

                    {/* Track List */}
                    <div className="flex-1 overflow-y-auto space-y-1 pr-1">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTrackId(null);
                          setPlaying(true);
                        }}
                        className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                          !activeTrackId
                            ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold border border-[var(--ui-accent-border)]'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Music className="size-3.5 shrink-0" /> 《白色毛衣》 · 典藏内置原声
                        </span>
                        <span className="text-[10px] opacity-70">内置</span>
                      </button>
                      {tracks.map((t) => {
                        const active = activeTrackId === t.id;
                        return (
                          <div
                            key={t.id}
                            onClick={() => {
                              setActiveTrackId(t.id);
                              setPlaying(true);
                            }}
                            className={`group flex items-center justify-between rounded-xl px-3 py-2 text-xs cursor-pointer transition ${
                              active
                                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold border border-[var(--ui-accent-border)]'
                                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="flex items-center gap-2 truncate">
                              <Music className="size-3.5 shrink-0" />
                              <span className="truncate">{t.title}</span>
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              {t.kind.startsWith('netease') && (
                                <a
                                  href={t.src}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="p-1 text-slate-400 hover:text-[var(--ui-accent)]"
                                >
                                  <ExternalLink className="size-3" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const next = tracks.filter((x) => x.id !== t.id);
                                  setTracks(next);
                                  try {
                                    localStorage.setItem(PLAYLIST_KEY, JSON.stringify(next.filter((x) => x.kind !== 'local')));
                                  } catch {
                                    // ignore
                                  }
                                  if (activeTrackId === t.id) setActiveTrackId(null);
                                }}
                                className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-500"
                              >
                                <Trash2 className="size-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* === MODERN LIQUID-GLASS FROSTED BOTTOM PLAYBACK PILL === */}
      <div className="pointer-events-none absolute bottom-4 left-4 right-4 z-30 flex justify-center">
        <div
          style={{
            boxShadow: stageUsesLightInk || isDark
              ? '0 14px 40px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -1px 0 rgba(255,255,255,0.08)'
              : '0 14px 36px rgba(15,23,42,0.12), inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -1px 0 rgba(15,23,42,0.05)',
          }}
          className={`pointer-events-auto relative w-full max-w-2xl rounded-full px-4 py-2.5 flex items-center gap-3 backdrop-blur-2xl backdrop-saturate-150 border transition-colors ${
            desktopTransparent || stageUsesLightInk
              ? 'bg-slate-950/38 border-white/28 text-white'
              : isDark
                ? 'bg-slate-900/55 border-white/18 text-slate-100'
                : 'bg-white/62 border-white/80 text-slate-800'
          }`}
        >
          {/* Mini spinning disc + track title */}
          <div className="flex items-center gap-2.5 min-w-0 max-w-[175px]">
            <span
              className={`size-8 rounded-full border-2 shrink-0 flex items-center justify-center ${
                playing ? 'animate-spin' : ''
              }`}
              style={{
                backgroundColor: activeSpec.discMidColor,
                borderColor: activeSpec.labelBgColor,
                animationDuration: '4s',
              }}
            >
              <span className="size-2 rounded-full bg-slate-900" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">{nowPlayingTitle}</div>
              <div className={`text-[10px] truncate ${desktopTransparent ? 'text-white/65' : 'text-slate-400'}`}>
                {activeSpec.name}
              </div>
            </div>
          </div>

          {/* Transport buttons */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleShuffleRecord}
              title="随机切换黑胶"
              className={`p-1.5 rounded-full transition ${
                desktopTransparent ? 'hover:bg-white/15 text-white/80' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500'
              }`}
            >
              <Shuffle className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              title={playing ? '暂停 / 抬起唱臂 (Space)' : '播放 / 放下唱臂 (Space)'}
              className="size-8 rounded-full bg-[var(--ui-accent)] text-white flex items-center justify-center shadow-sm hover:brightness-95 transition"
            >
              {playing ? <Pause className="size-4" /> : <Play className="size-4 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => setLoop((l) => !l)}
              title="单曲循环"
              className={`p-1.5 rounded-full transition ${
                loop
                  ? 'text-[var(--ui-accent)] bg-[var(--ui-accent-soft)]'
                  : desktopTransparent
                    ? 'text-white/65 hover:bg-white/15'
                    : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Repeat className="size-3.5" />
            </button>
          </div>

          {/* Progress scrub bar */}
          <div className="flex-1 flex items-center gap-2 min-w-[90px]">
            <input
              type="range"
              min={0}
              max={Math.max(1, duration)}
              step={0.5}
              value={Math.min(currentTime, duration)}
              onChange={(e) => {
                const t = Number(e.target.value);
                setCurrentTime(t);
                if (audioRef.current) audioRef.current.currentTime = t;
              }}
              className="w-full accent-[var(--ui-accent)]"
            />
            <span className={`text-[10.5px] font-mono shrink-0 ${desktopTransparent ? 'text-white/75' : 'text-slate-400'}`}>
              {formatClock(currentTime)} / {formatClock(duration)}
            </span>
          </div>

          {/* Lyrics toggle & Volume */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowLyrics((v) => !v)}
              title={showLyrics ? '隐藏歌词栏' : '显示歌词栏'}
              className={`px-2 py-1 rounded-full text-xs font-bold transition ${
                showLyrics
                  ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                  : desktopTransparent
                    ? 'text-white/65 hover:bg-white/15'
                    : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              词
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className={`p-1.5 rounded-full transition ${
                desktopTransparent ? 'text-white/80 hover:bg-white/15' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => {
                setMuted(false);
                setVolume(Number(e.target.value));
              }}
              className="w-14 accent-[var(--ui-accent)] hidden sm:block"
            />
          </div>
        </div>
      </div>

      {/* === SLIDE-OVER DESIGN STUDIO & SETTINGS DRAWER (SMOOTH ENTER & EXIT ANIMATION) === */}
      <div
        className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-250 ${
          designDrawerOpen
            ? 'opacity-100 bg-slate-900/25 pointer-events-auto'
            : 'opacity-0 bg-slate-900/0 pointer-events-none'
        }`}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setDesignDrawerOpen(false);
        }}
      >
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className={`w-full max-w-[390px] h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            designDrawerOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
            <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
                <SlidersHorizontal className="size-4 text-[var(--ui-accent)]" />
                <span>黑胶设计台与播放器设置</span>
              </div>
              <button
                type="button"
                onClick={() => setDesignDrawerOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
              {/* AI Vinyl Designer */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/55 border border-slate-200/75 dark:border-slate-700/60 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <CloverAIIcon className="size-3.5 text-[var(--ui-accent)]" /> AI 智能设计黑胶
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPromptSpec((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--ui-accent-text)] hover:underline"
                  >
                    <BookOpen className="size-3" /> 设计规范 MD
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleAIDesign();
                    }}
                    placeholder="输入歌名或主题（如：周杰伦 晴天）..."
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 outline-none focus:border-[var(--ui-accent)]"
                  />
                  <button
                    type="button"
                    disabled={aiDesigning || !aiPrompt.trim()}
                    onClick={() => void handleAIDesign()}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent)] text-white px-3 py-1.5 font-semibold hover:brightness-95 disabled:opacity-45 shrink-0"
                  >
                    {aiDesigning ? <Loader2 className="size-3.5 animate-spin" /> : '生成'}
                  </button>
                </div>
                {showPromptSpec && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>内置大师规范（适配全模型）</span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(VINYL_DESIGN_PROMPT_MD);
                          setCopiedSpec(true);
                          window.setTimeout(() => setCopiedSpec(false), 1600);
                        }}
                        className="inline-flex items-center gap-1 text-[var(--ui-accent-text)]"
                      >
                        {copiedSpec ? <Check className="size-3" /> : <Copy className="size-3" />}
                        {copiedSpec ? '已复制' : '复制'}
                      </button>
                    </div>
                    <pre className="max-h-40 overflow-y-auto rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2 text-[10.5px] leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-wrap font-mono">
                      {VINYL_DESIGN_PROMPT_MD}
                    </pre>
                  </div>
                )}
              </div>

              {/* Lyric Appearance Settings */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/55 border border-slate-200/75 dark:border-slate-700/60 p-3 space-y-2.5">
                <div className="font-semibold text-slate-700 dark:text-slate-200">歌词外观与颜色</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {LYRIC_COLOR_PRESETS.map((c) => (
                    <button
                      key={c.color}
                      type="button"
                      title={c.label}
                      onClick={() => setLyricStyle((s) => ({ ...s, color: c.color }))}
                      className={`size-5 rounded-full border transition ${
                        lyricStyle.color.toLowerCase() === c.color.toLowerCase()
                          ? 'ring-2 ring-[var(--ui-accent)] scale-110 border-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                      style={{ backgroundColor: c.color }}
                    />
                  ))}
                  <label className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 px-2 py-0.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                    自定义
                    <input
                      type="color"
                      value={lyricStyle.color}
                      onChange={(e) => setLyricStyle((s) => ({ ...s, color: e.target.value }))}
                      className="sr-only"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'sm', label: '小字' },
                      { id: 'md', label: '标准' },
                      { id: 'lg', label: '大字' },
                      { id: 'xl', label: '巨幕' },
                    ] as const
                  ).map((sz) => (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => setLyricStyle((s) => ({ ...s, size: sz.id }))}
                      className={`rounded-lg border py-1 text-[11px] font-medium transition ${
                        lyricStyle.size === sz.id
                          ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-0.5">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={lyricStyle.glow}
                      onChange={(e) => setLyricStyle((s) => ({ ...s, glow: e.target.checked }))}
                      className="accent-[var(--ui-accent)]"
                    />
                    歌词柔光立体阴影
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setLyricStyle((s) => ({ ...s, align: s.align === 'center' ? 'left' : 'center' }))
                    }
                    className="text-[11px] text-[var(--ui-accent-text)] hover:underline"
                  >
                    对齐：{lyricStyle.align === 'center' ? '居中' : '左对齐'}
                  </button>
                </div>

                {/* Lyric Line Spacing & Time Offset Calibration */}
                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>歌词行距</span>
                    <div className="inline-flex items-center gap-1">
                      {(
                        [
                          { id: 'compact', label: '紧凑' },
                          { id: 'normal', label: '适中' },
                          { id: 'relaxed', label: '舒展' },
                        ] as const
                      ).map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setLyricGap(g.id)}
                          className={`rounded-md px-2 py-0.5 border text-[10.5px] transition ${
                            lyricGap === g.id
                              ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                      <span>歌词时间轴校准</span>
                      <span className="font-mono text-[var(--ui-accent-text)]">
                        {lyricOffsetSec >= 0 ? `+${lyricOffsetSec.toFixed(1)}s` : `${lyricOffsetSec.toFixed(1)}s`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-3}
                      max={3}
                      step={0.1}
                      value={lyricOffsetSec}
                      onChange={(e) => setLyricOffsetSec(Number(e.target.value))}
                      className="w-full accent-[var(--ui-accent)]"
                    />
                  </div>
                </div>
              </div>

              {/* Stage Background Wallpaper / Gradient Customizer */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/55 border border-slate-200/75 dark:border-slate-700/60 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">工坊页面自定义背景</span>
                  {stageBg.mode !== 'default' && (
                    <button
                      type="button"
                      onClick={() => setStageBg({ mode: 'default', blurPx: 4, dimOpacity: 0.25 })}
                      className="text-[11px] text-slate-500 hover:text-[var(--ui-accent-text)] underline"
                    >
                      恢复默认
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStageBg((b) => ({ ...b, mode: 'default' }))}
                    className={`rounded-lg border py-1.5 text-[10.5px] font-medium transition ${
                      stageBg.mode === 'default'
                        ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    默认
                  </button>
                  {STAGE_BG_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setStageBg((b) => ({ ...b, mode: 'preset', presetId: p.id }))}
                      className={`rounded-lg border py-1.5 text-[10.5px] font-medium transition ${
                        stageBg.mode === 'preset' && stageBg.presetId === p.id
                          ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <label className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:border-[var(--ui-accent-border)] hover:text-[var(--ui-accent-text)] py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer transition">
                  <FolderPlus className="size-3.5 text-[var(--ui-accent)]" />
                  {stageBg.mode === 'image' && stageBg.imageUrl ? '更换自定义背景图片' : '上传本地图片作为工坊背景'}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        setStageBg((b) => ({
                          ...b,
                          mode: 'image',
                          imageUrl: String(reader.result || ''),
                        }));
                        flash('已更换黑胶工坊自定义背景图');
                      };
                      reader.readAsDataURL(f);
                    }}
                  />
                </label>

                {hasRichStageBg && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                        <span>背景模糊</span>
                        <span>{stageBg.blurPx}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={24}
                        step={1}
                        value={stageBg.blurPx}
                        onChange={(e) => setStageBg((b) => ({ ...b, blurPx: Number(e.target.value) }))}
                        className="w-full accent-[var(--ui-accent)]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                        <span>压暗蒙版</span>
                        <span>{Math.round(stageBg.dimOpacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.7}
                        step={0.05}
                        value={stageBg.dimOpacity}
                        onChange={(e) => setStageBg((b) => ({ ...b, dimOpacity: Number(e.target.value) }))}
                        className="w-full accent-[var(--ui-accent)]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Playback Rate, Sleep Timer & Stage Display Settings */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/55 border border-slate-200/75 dark:border-slate-700/60 p-3 space-y-2.5">
                <div className="font-semibold text-slate-700 dark:text-slate-200">播放倍速与定时睡眠</div>
                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                    <span>音频播放倍速</span>
                    <span className="font-mono text-[var(--ui-accent-text)]">{playbackRate.toFixed(2)}x</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {[0.75, 0.9, 1.0, 1.15, 1.25].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setPlaybackRate(r)}
                        className={`rounded-lg border py-1 text-[11px] font-mono transition ${
                          playbackRate === r
                            ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {r}x
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                    <span>定时停止播放（助眠）</span>
                    {sleepRemainingSec > 0 && (
                      <span className="font-mono text-[var(--ui-accent-text)]">
                        剩余 {formatClock(sleepRemainingSec)}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { m: 0, label: '关闭' },
                      { m: 15, label: '15 分钟' },
                      { m: 30, label: '30 分钟' },
                      { m: 60, label: '60 分钟' },
                    ].map((opt) => (
                      <button
                        key={opt.m}
                        type="button"
                        onClick={() => setSleepMinutes(opt.m)}
                        className={`rounded-lg border py-1 text-[11px] transition ${
                          sleepMinutes === opt.m
                            ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-slate-200/70 dark:border-slate-700/60">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={showShelf}
                      onChange={(e) => setShowShelf(e.target.checked)}
                      className="accent-[var(--ui-accent)]"
                    />
                    显示底部唱片切换胶囊
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setLyrics(DEFAULT_LYRICS);
                      setLyricOffsetSec(0);
                      flash('已恢复内置《白色毛衣》原版同步歌词');
                    }}
                    className="text-[11px] text-[var(--ui-accent-text)] hover:underline"
                  >
                    恢复原版歌词
                  </button>
                </div>
              </div>

              {/* Collector CD III Palette Selector inside Drawer too */}
              {activeSpec.collectorKind === 'cd_c' && (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/55 border border-slate-200/75 dark:border-slate-700/60 p-3 space-y-2">
                  <div className="font-semibold text-slate-700 dark:text-slate-200">纯白毛衣 · 8 套典藏彩胶色盘</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {LOVE_PALETTES.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setLovePalette(p.id)}
                        className={`inline-flex items-center justify-center gap-1 rounded-lg border py-1.5 px-1 text-[11px] transition ${
                          lovePalette === p.id
                            ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <span className="size-2.5 rounded-full shrink-0 border border-black/10" style={{ backgroundColor: p.dot }} />
                        <span className="truncate">{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Creative Vinyl Customization (when not on collector sleeve) */}
              {!activeSpec.collectorKind && (
                <>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/55 border border-slate-200/75 dark:border-slate-700/60 p-3 space-y-2">
                    <div className="font-semibold text-slate-700 dark:text-slate-200">中心纸贴与铭牌</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <input
                        type="text"
                        value={activeSpec.title}
                        onChange={(e) => updateField('title', e.target.value)}
                        placeholder="弧形标题"
                        className="col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 outline-none focus:border-[var(--ui-accent)]"
                      />
                      <input
                        type="text"
                        value={activeSpec.sideLabel}
                        onChange={(e) => updateField('sideLabel', e.target.value)}
                        placeholder="SIDE A"
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 outline-none focus:border-[var(--ui-accent)]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={activeSpec.track1}
                        onChange={(e) => updateField('track1', e.target.value)}
                        placeholder="1. 曲目一"
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 outline-none focus:border-[var(--ui-accent)]"
                      />
                      <input
                        type="text"
                        value={activeSpec.track2}
                        onChange={(e) => updateField('track2', e.target.value)}
                        placeholder="2. 曲目二"
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 outline-none focus:border-[var(--ui-accent)]"
                      />
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {LABEL_STYLE_OPTIONS.map((ls) => (
                        <button
                          key={ls.id}
                          type="button"
                          onClick={() => updateField('labelStyle', ls.id)}
                          className={`rounded-lg border py-1 text-[11px] font-medium transition ${
                            activeSpec.labelStyle === ls.id
                              ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {ls.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/55 border border-slate-200/75 dark:border-slate-700/60 p-3 space-y-2">
                    <div className="font-semibold text-slate-700 dark:text-slate-200">盘面材质色彩</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { key: 'discOuterColor', label: '盘面外色' },
                          { key: 'discMidColor', label: '盘面中调' },
                          { key: 'discInnerColor', label: '盘面内色' },
                          { key: 'auraColor', label: '声波光晕' },
                          { key: 'labelBgColor', label: '贴纸底色' },
                          { key: 'labelTextColor', label: '贴纸文字' },
                          { key: 'particleColor', label: '互动粒子' },
                          { key: 'canvasBgColor', label: '展台底色' },
                        ] as Array<{ key: keyof VinylDesignSpec; label: string }>
                      ).map((c) => (
                        <label
                          key={c.key}
                          className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 cursor-pointer hover:border-[var(--ui-accent-border)]"
                        >
                          <span>{c.label}</span>
                          <span
                            className="size-4 rounded-full border border-black/15"
                            style={{ backgroundColor: String(activeSpec[c.key]) }}
                          />
                          <input
                            type="color"
                            value={String(activeSpec[c.key])}
                            onChange={(e) => updateField(c.key, e.target.value as never)}
                            className="sr-only"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/55 border border-slate-200/75 dark:border-slate-700/60 p-3 space-y-2.5">
                    <div className="font-semibold text-slate-700 dark:text-slate-200">动态盘面艺术与转速</div>
                    <div className="grid grid-cols-4 gap-1">
                      {SURFACE_ART_OPTIONS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => updateField('surfaceArt', m.id)}
                          className={`rounded-lg border py-1 text-[11px] font-medium transition ${
                            activeSpec.surfaceArt === m.id
                              ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                          <span>光泽强度</span>
                          <span>{Math.round(activeSpec.iridescence * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={1}
                          step={0.05}
                          value={activeSpec.iridescence}
                          onChange={(e) => updateField('iridescence', Number(e.target.value))}
                          className="w-full accent-[var(--ui-accent)]"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                          <span>旋转速度</span>
                          <span>{activeSpec.speed.toFixed(2)}x</span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={1.8}
                          step={0.05}
                          value={activeSpec.speed}
                          onChange={(e) => updateField('speed', Number(e.target.value))}
                          className="w-full accent-[var(--ui-accent)]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExportPng}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 py-2 font-medium hover:border-[var(--ui-accent-border)] transition"
                    >
                      <Download className="size-3.5" /> 导出 PNG
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveToShelf}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--ui-accent)] text-white py-2 font-semibold hover:brightness-95 transition"
                    >
                      <Save className="size-3.5" /> 保存到唱片架
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
      </div>
    </div>
  );
};
