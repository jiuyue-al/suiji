import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Excalidraw, MainMenu, convertToExcalidrawElements } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import {
  Sparkles,
  Trash2,
  Film,
  Tv,
  Music,
  Video,
  Globe,
  X,
  GripHorizontal,
  GripVertical,
  Layout,
  Shuffle,
  Columns2,
  Replace,
  Wand2,
  Loader2,
  LayoutGrid,
  ZoomIn,
  ZoomOut,
  Eye,
  EyeOff,
  MousePointer2,
  Pencil,
  PenTool,
  Highlighter,
  Paintbrush,
  Eraser,
  Undo2,
} from 'lucide-react';
import { ArtisticStroke, MediaEmbed, MediaEmbedType, OutlineNode, WhiteboardMediaItem } from '../types';
import { DEFAULT_AI_PROVIDERS, useWorkspaceStore } from '../store/useWorkspaceStore';
import { createId, stripHtml } from '../utils/tree';
import { parseMediaEmbed } from '../utils/mediaEmbed';
import { callAIChat } from '../utils/aiClient';
import { MediaEmbedCard } from './MediaEmbedCard';
import { CloverAIIcon } from './CloverAIIcon';
import { confirmDialog } from './ConfirmDialog';
import { WhiteboardBrushCanvas, type EraserMode } from './WhiteboardBrushCanvas';
import { ThemedSelect } from './ThemedSelect';

type BrushId = 'selection' | 'pencil' | 'pen' | 'marker' | 'highlighter' | 'crayon' | 'eraser';

interface BrushPreset {
  id: BrushId;
  label: string;
  desc: string;
  defaultSize: number;
  defaultOpacity: number;
  defaultColor?: string;
}

const WHITEBOARD_BRUSHES: BrushPreset[] = [
  { id: 'selection', label: '选择', desc: '选择、移动与缩放画板元素', defaultSize: 6, defaultOpacity: 100 },
  { id: 'pencil', label: '铅笔', desc: '石墨颗粒素描铅笔（纸纹肌理）', defaultSize: 5, defaultOpacity: 85, defaultColor: '#475569' },
  { id: 'pen', label: '钢笔', desc: '压感速度笔锋钢笔（顿挫自然）', defaultSize: 4, defaultOpacity: 100, defaultColor: '#1e293b' },
  { id: 'marker', label: '马克笔', desc: '35° 斜切方头酒精马克笔（叠色透亮）', defaultSize: 16, defaultOpacity: 88, defaultColor: '#3b82f6' },
  { id: 'highlighter', label: '荧光笔', desc: '宽幅半透明正片叠底荧光笔（不遮字）', defaultSize: 18, defaultOpacity: 75, defaultColor: '#facc15' },
  { id: 'crayon', label: '蜡笔', desc: '干性油画棒/蜡笔（粗粝纸齿质感）', defaultSize: 16, defaultOpacity: 90, defaultColor: '#e07a5f' },
  { id: 'eraser', label: '橡皮擦', desc: '划过精准擦除手绘笔迹', defaultSize: 22, defaultOpacity: 100 },
];

const DRAW_QUICK_COLORS = [
  { label: '炭黑', hex: '#1e293b' },
  { label: '铅灰', hex: '#64748b' },
  { label: '朱砂红', hex: '#e05a5a' },
  { label: '暖杏橘', hex: '#e88b48' },
  { label: '明黄荧光', hex: '#facc15' },
  { label: '森系绿', hex: '#3da36e' },
  { label: '晴空蓝', hex: '#3b82f6' },
  { label: '丁香紫', hex: '#8b5cf6' },
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ExcalidrawAPI = any;

type JournalTheme = 'collage' | 'timeline' | 'magazine' | 'galaxy' | 'visualcard';

interface ThemeDef {
  id: JournalTheme;
  label: string;
  variants: string[]; // 5 distinct sub-styles per theme!
}

const JOURNAL_THEMES: ThemeDef[] = [
  {
    id: 'collage',
    label: '拼贴手账风',
    variants: ['和纸胶带拼贴', '莫兰迪便签墙', '复古剪报画册', '奶油方格手账', '拍立得灵感墙'],
  },
  {
    id: 'timeline',
    label: '时间轴故事板',
    variants: ['横向交替里程碑', '电影分镜胶片', '阶梯成长路径', '竖向故事长卷', '双轨平行轴'],
  },
  {
    id: 'magazine',
    label: '杂志分栏风',
    variants: ['瑞士网格编辑部', '极简留白画报', '建筑蓝图双栏', '美术馆策展展板', '日系轻杂志三栏'],
  },
  {
    id: 'galaxy',
    label: '星系灵感板',
    variants: ['星轨辐射图', '中心思维气泡', '双核对比星团', '同心轨道卫星', '菱形钻石星阵'],
  },
  {
    id: 'visualcard',
    label: '美学卡片墙',
    variants: ['四象限洞察矩阵', '横向泳道看板', '金字塔层次图', '胶囊云图排布', '节点流程链路'],
  },
];

// 5 Curated Aesthetic Color Palettes (Low-saturation Morandi, Stationery Cream, Editorial Mono, Sage Forest, Terracotta Sunset)
const COLOR_THEMES = [
  // 0: Morandi Mist
  [
    { bg: '#f6ebeb', border: '#c48686', tape: '#e8d0d0', title: '#6d3b3b' },
    { bg: '#eaf0f6', border: '#7b97b4', tape: '#cddbe8', title: '#354f69' },
    { bg: '#eaf2ed', border: '#7fa68f', tape: '#cce0d4', title: '#365844' },
    { bg: '#f6f2e4', border: '#cbb474', tape: '#e8ddb8', title: '#6e5c2b' },
    { bg: '#f0edf6', border: '#9a8ab3', tape: '#dcd4e8', title: '#4d3f66' },
    { bg: '#f7efe8', border: '#cc9d7a', tape: '#ebd8c8', title: '#734a2e' },
  ],
  // 1: Japanese Stationery Cream
  [
    { bg: '#faf6ea', border: '#b89f6d', tape: '#ece2c6', title: '#5e4e2d' },
    { bg: '#f2f5f0', border: '#7e9b7c', tape: '#d9e3d5', title: '#385236' },
    { bg: '#f7f1ec', border: '#b98b73', tape: '#e6d5ca', title: '#664331' },
    { bg: '#eef3f7', border: '#7a94ad', tape: '#d4e0eb', title: '#334c63' },
    { bg: '#f5f2f7', border: '#9684a8', tape: '#e1d8e8', title: '#4c3e5c' },
    { bg: '#f4f2ee', border: '#999287', tape: '#e0dcd5', title: '#4d4841' },
  ],
  // 2: Editorial Swiss Minimal
  [
    { bg: '#f8fafc', border: '#475569', tape: '#e2e8f0', title: '#0f172a' },
    { bg: '#f1f5f9', border: '#64748b', tape: '#cbd5e1', title: '#1e293b' },
    { bg: '#fafaf9', border: '#78716c', tape: '#e7e5e4', title: '#292524' },
    { bg: '#f5f5f4', border: '#57534e', tape: '#d6d3d1', title: '#1c1917' },
    { bg: '#eff6ff', border: '#64748b', tape: '#dbeafe', title: '#1e3a5f' },
    { bg: '#fefce8', border: '#a16207', tape: '#fef08a', title: '#713f12' },
  ],
  // 3: Botanical Sage & Clay
  [
    { bg: '#e9f0ec', border: '#5e8c74', tape: '#cde0d6', title: '#274736' },
    { bg: '#f5ece6', border: '#b87d63', tape: '#e6cfc2', title: '#633a28' },
    { bg: '#f4f1e6', border: '#a89660', tape: '#e3dbc0', title: '#544926' },
    { bg: '#e8eff2', border: '#618294', tape: '#cddce3', title: '#2b4452' },
    { bg: '#f2eae9', border: '#a8706e', tape: '#e3cdcc', title: '#593231' },
    { bg: '#eef0e8', border: '#7e8c64', tape: '#d7dec8', title: '#3c452b' },
  ],
  // 4: Soft Pastel Studio
  [
    { bg: '#fef9c3', border: '#d4a72c', tape: '#fde68a', title: '#713f12' },
    { bg: '#e0f2fe', border: '#5fa4d4', tape: '#bae6fd', title: '#1e4e6e' },
    { bg: '#dcfce7', border: '#56a879', tape: '#bbf7d0', title: '#1e5737' },
    { bg: '#ffe4e6', border: '#d97a87', tape: '#fecdd3', title: '#7a2934' },
    { bg: '#f3e8ff', border: '#9c78cc', tape: '#e9d5ff', title: '#4c2c78' },
    { bg: '#ffedd5', border: '#d99352', tape: '#fed7aa', title: '#7c4314' },
  ],
  // 5: Candy Pop (high saturation)
  [
    { bg: '#ffd6e8', border: '#ff2d87', tape: '#ff8fc1', title: '#9d0050' },
    { bg: '#d4f1ff', border: '#00a2ff', tape: '#7fd4ff', title: '#005a96' },
    { bg: '#fff2a8', border: '#ffb800', tape: '#ffd84d', title: '#7a5500' },
    { bg: '#d5ffd9', border: '#00c853', tape: '#7ff0a1', title: '#006b2b' },
    { bg: '#e6d4ff', border: '#9b4dff', tape: '#c9a3ff', title: '#4a1a96' },
    { bg: '#ffdcc2', border: '#ff6a00', tape: '#ffb27a', title: '#8a3300' },
  ],
  // 6: Bauhaus Primary (bold primary colors)
  [
    { bg: '#ffd9d6', border: '#e5231b', tape: '#ff7a72', title: '#8c0f0a' },
    { bg: '#d6e4ff', border: '#1d4ed8', tape: '#7aa2ff', title: '#0f2a7a' },
    { bg: '#fff0a0', border: '#f5b700', tape: '#ffd84d', title: '#6b4b00' },
    { bg: '#e9e9ee', border: '#111827', tape: '#9ca3af', title: '#111827' },
    { bg: '#d4f5e0', border: '#0f9d58', tape: '#6fe0a0', title: '#06552f' },
    { bg: '#ffe0c7', border: '#f97316', tape: '#fdba74', title: '#7c2d05' },
  ],
  // 7: Neon Arcade (electric)
  [
    { bg: '#fde0ff', border: '#d500f9', tape: '#ea80fc', title: '#6a0080' },
    { bg: '#d0fbff', border: '#00bcd4', tape: '#6eeaf5', title: '#006064' },
    { bg: '#efffc7', border: '#76c800', tape: '#c0f060', title: '#3d6600' },
    { bg: '#ffe3d1', border: '#ff5722', tape: '#ff9e80', title: '#8a2200' },
    { bg: '#e3e0ff', border: '#5b3df5', tape: '#a99bff', title: '#2a1a8a' },
    { bg: '#ffd9ec', border: '#ff1f8e', tape: '#ff80c0', title: '#8a0048' },
  ],
  // 8: Tropical Punch (juicy)
  [
    { bg: '#ffd8d0', border: '#ff4d4d', tape: '#ff9c94', title: '#8f1111' },
    { bg: '#c9f7f0', border: '#00b8a9', tape: '#6fe6da', title: '#00605a' },
    { bg: '#ffeab8', border: '#ff9500', tape: '#ffc766', title: '#7a4600' },
    { bg: '#d7f7c2', border: '#34c759', tape: '#8fe69f', title: '#14631f' },
    { bg: '#cdeaff', border: '#0a84ff', tape: '#7cc0ff', title: '#0a3f7a' },
    { bg: '#f0d9ff', border: '#bf5af2', tape: '#d9a1f7', title: '#5a1a85' },
  ],
];

// Prefer calm low-saturation high-brightness palettes (0-4) by default
const pickPalette = () =>
  Math.random() < 0.85 ? Math.floor(Math.random() * 5) : 5 + Math.floor(Math.random() * 4);

type Pt = [number, number];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Skel = any[];
type Pal = { bg: string; border: string; tape: string; title: string }[];

function sketchPoly(sk: Skel, pts: Pt[], stroke: string, fill: string, width = 2) {
  const [x0, y0] = pts[0];
  sk.push({
    type: 'line',
    x: x0,
    y: y0,
    points: pts.map(([px, py]) => [px - x0, py - y0]),
    strokeColor: stroke,
    backgroundColor: fill,
    fillStyle: 'solid',
    strokeWidth: width,
    roughness: 2,
  });
}

function addTape(sk: Skel, cx: number, cy: number, w: number, h: number, angle: number, color: string) {
  sk.push({
    type: 'rectangle',
    x: cx - w / 2,
    y: cy - h / 2,
    width: w,
    height: h,
    angle,
    backgroundColor: color,
    strokeColor: color,
    fillStyle: 'solid',
    roughness: 0,
    opacity: 78,
    strokeWidth: 1,
  });
}

/** Hand-drawn little stickers (stars, hearts, flowers, doodles) for the collage / scrapbook feel */
function addDoodle(sk: Skel, kind: string, cx: number, cy: number, size: number, pal: Pal, seed: number) {
  const c = pal[Math.abs(seed) % pal.length];
  const stroke = c.border;
  const r = size / 2;
  switch (kind) {
    case 'star': {
      const pts: Pt[] = [];
      for (let i = 0; i <= 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.42;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
      }
      sketchPoly(sk, pts, '#f59f00', '#ffe066');
      break;
    }
    case 'heart': {
      const pts: Pt[] = [];
      for (let i = 0; i <= 32; i++) {
        const tt = (i / 32) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(tt), 3);
        const hy = -(13 * Math.cos(tt) - 5 * Math.cos(2 * tt) - 2 * Math.cos(3 * tt) - Math.cos(4 * tt));
        pts.push([cx + (hx * size) / 34, cy + (hy * size) / 34]);
      }
      sketchPoly(sk, pts, '#e03160', '#ff8fab');
      break;
    }
    case 'sparkle': {
      const pts: Pt[] = [];
      for (let i = 0; i <= 8; i++) {
        const rad = i % 2 === 0 ? r : r * 0.2;
        const a = -Math.PI / 2 + (i * Math.PI) / 4;
        pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
      }
      sketchPoly(sk, pts, stroke, c.tape, 1.6);
      break;
    }
    case 'flower': {
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        const d = r * 0.55;
        const pr = r * 0.38;
        sk.push({
          type: 'ellipse',
          x: cx + Math.cos(a) * d - pr,
          y: cy + Math.sin(a) * d - pr,
          width: pr * 2,
          height: pr * 2,
          backgroundColor: c.tape,
          strokeColor: stroke,
          fillStyle: 'solid',
          strokeWidth: 1.6,
          roughness: 2,
        });
      }
      sk.push({
        type: 'ellipse',
        x: cx - r * 0.25,
        y: cy - r * 0.25,
        width: r * 0.5,
        height: r * 0.5,
        backgroundColor: '#ffe066',
        strokeColor: '#f59f00',
        fillStyle: 'solid',
        strokeWidth: 1.4,
        roughness: 2,
      });
      break;
    }
    case 'sun': {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        sk.push({
          type: 'line',
          x: cx + Math.cos(a) * r * 0.62,
          y: cy + Math.sin(a) * r * 0.62,
          points: [
            [0, 0],
            [Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38],
          ],
          strokeColor: '#f59f00',
          strokeWidth: 2.2,
          roughness: 2,
        });
      }
      sk.push({
        type: 'ellipse',
        x: cx - r * 0.45,
        y: cy - r * 0.45,
        width: r * 0.9,
        height: r * 0.9,
        backgroundColor: '#ffd43b',
        strokeColor: '#f59f00',
        fillStyle: 'solid',
        strokeWidth: 1.8,
        roughness: 2,
      });
      break;
    }
    case 'cloud': {
      const parts: [number, number, number, number][] = [
        [cx - r * 0.95, cy - r * 0.05, r * 1.0, r * 0.7],
        [cx - r * 0.45, cy - r * 0.55, r * 1.0, r * 0.95],
        [cx + r * 0.05, cy - r * 0.05, r * 0.95, r * 0.7],
      ];
      parts.forEach(([ex, ey, ew, eh]) =>
        sk.push({
          type: 'ellipse',
          x: ex,
          y: ey,
          width: ew,
          height: eh,
          backgroundColor: '#e7f5ff',
          strokeColor: '#4dabf7',
          fillStyle: 'solid',
          strokeWidth: 1.6,
          roughness: 2,
        })
      );
      break;
    }
    case 'lightning': {
      const pts: Pt[] = [
        [cx + r * 0.1, cy - r],
        [cx - r * 0.5, cy + r * 0.1],
        [cx - r * 0.05, cy + r * 0.1],
        [cx - r * 0.2, cy + r],
        [cx + r * 0.5, cy - r * 0.15],
        [cx + r * 0.05, cy - r * 0.15],
        [cx + r * 0.1, cy - r],
      ];
      sketchPoly(sk, pts, '#f59f00', '#ffe066');
      break;
    }
    case 'squiggle': {
      const n = Math.max(6, Math.round(size / 7));
      const amp = Math.max(3, size * 0.035);
      const pts: Pt[] = [];
      for (let i = 0; i <= n; i++) {
        pts.push([cx - r + (i * size) / n, cy + Math.sin(i * 1.3) * amp]);
      }
      sketchPoly(sk, pts, stroke, 'transparent', 2.5);
      break;
    }
    case 'curl': {
      sk.push({
        type: 'arrow',
        x: cx - r,
        y: cy + r * 0.2,
        points: [
          [0, 0],
          [r * 0.5, -r * 0.6],
          [r * 1.2, -r * 0.5],
          [r * 2, r * 0.1],
        ],
        strokeColor: stroke,
        strokeWidth: 2,
        roughness: 2,
      });
      break;
    }
    case 'dots': {
      for (let i = 0; i < 3; i++) {
        const d = size * 0.2;
        const cc = pal[(Math.abs(seed) + i * 2) % pal.length];
        sk.push({
          type: 'ellipse',
          x: cx - r + i * (size * 0.4),
          y: cy - d / 2,
          width: d,
          height: d,
          backgroundColor: cc.border,
          strokeColor: cc.border,
          fillStyle: 'solid',
          roughness: 2,
        });
      }
      break;
    }
    default:
      break;
  }
}

interface LayoutImage {
  fileId: string;
  dataUrl: string;
  title: string;
}

interface SectionBlock {
  title: string;
  bullets: string[];
  images?: LayoutImage[];
  embeds?: MediaEmbed[];
}

interface MediaSlot {
  embed: MediaEmbed;
  x: number;
  y: number;
  width: number;
  height: number;
}

const AI_BOARD_MOODS = [
  { id: 'scrapbook', label: '日系手账拼贴', prompt: '日系拼贴手账感，多用和纸胶带、手绘星星/小花/波浪线点缀，错落有致' },
  { id: 'pop', label: '高饱和糖果波普', prompt: '高饱和度糖果撞色，活力波普手绘贴纸（闪电、爱心、太阳），视觉抓人' },
  { id: 'editorial', label: '杂志画报网格', prompt: '精致瑞士杂志分栏网格，留白克制，标题层级分明，配精致几何与星光点缀' },
  { id: 'cinema', label: '胶片分镜时间轴', prompt: '电影分镜故事板风格，按时间或叙事推进排列，带场景编号与手绘箭头' },
  { id: 'galaxy', label: '星系灵感发散', prompt: '中心放射状星系灵感图，核心居中、主题环绕，配星光与手绘连线' },
  { id: 'bauhaus', label: '包豪斯现代撞色', prompt: '包豪斯原色撞色（红/蓝/黄/黑），大胆几何构图与手绘标点装饰' },
];

const AI_BOARD_SYSTEM_PROMPT = `你是一位顶级平面设计师、手账拼贴艺术家与视觉信息图架构师。
你的任务是将用户的笔记内容提炼为极具设计美学、层次清晰、留白舒适的视觉画板方案。

必须严格遵循以下设计美学原则：
1. 视觉层级：提炼 3-9 个核心模块，每个模块标题精炼有力（4-14字），要点简明扼要（每条 8-28 字），绝不堆砌大段文字。
2. 色彩策略：不要局限于低饱和度色系！根据内容气质大胆选用合适色板：
   - 0=莫兰迪雾感, 1=日系奶油文具, 2=瑞士极简画报, 3=植物鼠尾草陶土, 4=柔和粉彩
   - 5=高饱和糖果波普, 6=包豪斯原色撞色, 7=霓虹电玩撞色, 8=热带果汁撞色
3. 必须包含手绘点缀：为整体版面指定 3-5 种手绘小元素（从 star, heart, flower, sparkle, sun, cloud, lightning, squiggle, dots 中选），营造灵动的手账拼贴感。
4. 严格只输出合法 JSON（不要 markdown 代码块或额外解释）：
{"theme":"collage|timeline|magazine|galaxy|visualcard","variant":0-4,"palette":0-8,"doodles":["star","flower","squiggle"],"sections":[{"title":"精炼卡片标题","bullets":["精炼要点1","精炼要点2"]}]}`;

function wrapChineseLines(raw: string, maxChars: number): string[] {
  const clean = raw.replace(/\uFFFC/g, '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const lines: string[] = [];
  let cur = '';
  let units = 0;
  for (const ch of clean) {
    const w = /[\u4e00-\u9fa5\uff00-\uffff]/.test(ch) ? 1 : 0.56;
    if (units + w > maxChars && cur) {
      lines.push(cur);
      cur = ch;
      units = w;
    } else {
      cur += ch;
      units += w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function collectOutlineMedia(nodes: OutlineNode[]): {
  embeds: MediaEmbed[];
  images: { title: string; dataUrl: string }[];
} {
  const embeds: MediaEmbed[] = [];
  const images: { title: string; dataUrl: string }[] = [];
  const walk = (list: OutlineNode[]) => {
    for (const n of list) {
      const imgs = n.images && n.images.length > 0 ? n.images : n.image ? [n.image] : [];
      imgs.forEach((url) => {
        images.push({ title: stripHtml(n.content).slice(0, 20) || '笔记图片', dataUrl: url });
      });
      if (n.embeds) embeds.push(...n.embeds);
      walk(n.children);
    }
  };
  walk(nodes);
  return { embeds, images };
}

function nodesToSections(nodes: OutlineNode[]): SectionBlock[] {
  const valid = nodes.filter(
    (n) =>
      stripHtml(n.content).replace(/\uFFFC/g, '').trim() ||
      n.children.length > 0 ||
      n.image ||
      (n.images && n.images.length > 0) ||
      (n.embeds && n.embeds.length > 0)
  );
  return valid.slice(0, 16).map((node, idx) => {
    const bullets: string[] = [];
    const images: LayoutImage[] = [];
    const embeds: MediaEmbed[] = [];
    const seenImgUrls = new Set<string>();
    const seenEmbedUrls = new Set<string>();
    const collectOwn = (n: OutlineNode) => {
      const imgs = n.images && n.images.length > 0 ? n.images : n.image ? [n.image] : [];
      imgs.forEach((url) => {
        if (url && !seenImgUrls.has(url)) {
          seenImgUrls.add(url);
          images.push({
            fileId: `img-${createId()}`,
            dataUrl: url,
            title: stripHtml(n.content).replace(/\uFFFC/g, '').trim().slice(0, 18) || `图片 ${images.length + 1}`,
          });
        }
      });
      if (n.embeds) {
        n.embeds.forEach((em) => {
          if (em.url && !seenEmbedUrls.has(em.url)) {
            seenEmbedUrls.add(em.url);
            embeds.push(em);
          }
        });
      }
    };
    collectOwn(node);
    const walk = (list: OutlineNode[], prefix: string) => {
      for (const c of list.slice(0, 12)) {
        const txt = stripHtml(c.content).replace(/\uFFFC/g, '').trim();
        if (txt) bullets.push(`${prefix}${txt}`);
        collectOwn(c);
        if (c.children.length > 0 && prefix.length < 4) walk(c.children.slice(0, 8), `${prefix}  `);
      }
    };
    walk(node.children, '');
    return {
      title: stripHtml(node.content).replace(/\uFFFC/g, '').trim() || `主题 ${idx + 1}`,
      bullets,
      images,
      embeds,
    };
  });
}

/**
 * 25-Style Curated Aesthetic Layout Engine (5 Themes x 5 Sub-Variants + 5 Harmonious Palettes)
 * Supports offsetX so side-by-side comparison NEVER overlaps existing drawings!
 */
function buildAestheticLayout(
  docTitle: string,
  sections: SectionBlock[],
  themeId: JournalTheme,
  variantIdx: number,
  paletteIdx: number,
  offsetX = 0,
  customDoodles?: string[],
  includeDoodles = true
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const skeletons: any[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const imageEls: any[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const files: any[] = [];
  const mediaSlots: MediaSlot[] = [];
  const doodlePool = customDoodles && customDoodles.length > 0
    ? customDoodles
    : ['star', 'heart', 'flower', 'sparkle', 'cloud', 'sun', 'lightning'];

  const maybeDoodle = (kind: string, cx: number, cy: number, size: number, pal: Pal, seed: number) => {
    if (!includeDoodles) return;
    addDoodle(skeletons, kind, cx, cy, size, pal, seed);
  };
  const maybeTape = (cx: number, cy: number, w: number, h: number, angle: number, color: string) => {
    if (!includeDoodles) return;
    addTape(skeletons, cx, cy, w, h, angle, color);
  };

  // Helper to place all images and embeds from timeline / galaxy layouts in a clean gallery strip beside the board
  const appendSideMediaSlots = (startMediaX: number, startMediaY: number) => {
    let mx = startMediaX;
    let my = startMediaY;
    const colW = 300;
    sections.forEach((sec) => {
      (sec.images ?? []).forEach((im) => {
        mediaSlots.push({
          embed: {
            id: createId(),
            type: 'bookmark',
            url: im.dataUrl,
            title: im.title,
          },
          x: mx,
          y: my,
          width: colW,
          height: 220,
        });
        my += 238;
        if (my > 960) {
          my = startMediaY;
          mx += colW + 24;
        }
      });
      (sec.embeds ?? []).forEach((em) => {
        const h = em.type === 'netease-music' || em.type === 'audio-file' ? 148 : 240;
        mediaSlots.push({ embed: em, x: mx, y: my, width: colW + 40, height: h });
        my += h + 20;
        if (my > 960) {
          my = startMediaY;
          mx += colW + 64;
        }
      });
    });
  };
  const palette = COLOR_THEMES[paletteIdx % COLOR_THEMES.length];
  const v = variantIdx % 5;
  const fillStyle = v === 2 ? 'hachure' : v === 3 ? 'cross-hatch' : 'solid';
  const roughness = themeId === 'magazine' ? 0 : v === 1 ? 1 : 2;
  const roundness = v === 0 || v === 3 ? { type: 3 } : null;

  const formatBody = (bullets: string[], maxChars: number, maxLines = 8) => {
    const out: string[] = [];
    for (const b of bullets) {
      wrapChineseLines(b, maxChars).forEach((ln, i) => {
        out.push(i === 0 ? `• ${ln}` : `  ${ln}`);
      });
      if (out.length >= maxLines) break;
    }
    return out.slice(0, maxLines);
  };

  // === THEME 1: TIMELINE STORYBOARD (5 Variants) ===
  if (themeId === 'timeline') {
    const startX = offsetX + 80;
    const isVertical = v === 3;
    const isStaircase = v === 2;
    const isFilmstrip = v === 1;

    skeletons.push({
      type: 'rectangle',
      x: startX,
      y: 36,
      width: 380,
      height: 62,
      backgroundColor: palette[0].bg,
      strokeColor: palette[0].border,
      fillStyle: 'solid',
      roughness,
      roundness: { type: 3 },
      label: { text: `✦ ${docTitle || '故事时间轴'} · ${JOURNAL_THEMES[1].variants[v]}`, fontSize: 18, strokeColor: palette[0].title },
    });

    maybeDoodle('sparkle', startX + 410, 46, 24, palette, 1);
    maybeDoodle('star', startX + 444, 74, 18, palette, 2);

    if (isVertical) {
      const axisX = startX + 320;
      let curY = 140;
      sections.slice(0, 10).forEach((sec, idx) => {
        const p = palette[idx % palette.length];
        const leftSide = idx % 2 === 0;
        const head = wrapChineseLines(sec.title, 15);
        const body = formatBody(sec.bullets, 16, 6);
        const cardW = 270;
        const cardH = Math.max(88, 34 + head.length * 22 + body.length * 19);
        const cx = leftSide ? axisX - cardW - 48 : axisX + 48;

        skeletons.push({
          type: 'ellipse',
          x: axisX - 14,
          y: curY + cardH / 2 - 14,
          width: 28,
          height: 28,
          backgroundColor: p.tape,
          strokeColor: p.border,
          fillStyle: 'solid',
          label: { text: String(idx + 1), fontSize: 12, strokeColor: p.title },
        });
        skeletons.push({
          type: 'rectangle',
          x: cx,
          y: curY,
          width: cardW,
          height: cardH,
          backgroundColor: p.bg,
          strokeColor: p.border,
          fillStyle,
          roughness,
          roundness,
        });
        skeletons.push({ type: 'text', x: cx + 16, y: curY + 14, text: head.join('\n'), fontSize: 15, strokeColor: p.title });
        if (body.length) {
          skeletons.push({ type: 'text', x: cx + 16, y: curY + 20 + head.length * 22, text: body.join('\n'), fontSize: 12.5, strokeColor: '#334155' });
        }
        curY += cardH + 34;
      });
      skeletons.push({ type: 'arrow', x: axisX, y: 124, width: 0, height: Math.max(260, curY - 124), strokeColor: '#64748b', strokeWidth: 2.5 });
      appendSideMediaSlots(axisX + 356, 140);
      return { elements: [...convertToExcalidrawElements(skeletons), ...imageEls], files, mediaSlots };
    }

    const midY = 380;
    const stepX = 320;
    const lineW = Math.max(760, sections.length * stepX + 120);
    if (!isStaircase) {
      skeletons.push({
        type: 'arrow',
        x: startX,
        y: midY,
        width: lineW,
        height: 0,
        strokeColor: '#475569',
        strokeWidth: isFilmstrip ? 4 : 2.5,
      });
    }

    sections.slice(0, 12).forEach((sec, idx) => {
      const p = palette[idx % palette.length];
      const cx = startX + 150 + idx * stepX;
      const isTop = v === 4 ? true : idx % 2 === 0;
      const head = wrapChineseLines(sec.title, 15);
      const body = formatBody(sec.bullets, 16, 6);
      const cardW = 280;
      const cardH = Math.max(96, 36 + head.length * 22 + body.length * 19);
      const cy = isStaircase
        ? 140 + idx * 54
        : isFilmstrip
        ? midY - cardH / 2
        : isTop
        ? midY - 56 - cardH
        : midY + 56;

      if (!isStaircase && !isFilmstrip) {
        skeletons.push({
          type: 'ellipse',
          x: cx - 14,
          y: midY - 14,
          width: 28,
          height: 28,
          backgroundColor: p.tape,
          strokeColor: p.border,
          fillStyle: 'solid',
          label: { text: String(idx + 1), fontSize: 12, strokeColor: p.title },
        });
        skeletons.push({
          type: 'line',
          x: cx,
          y: isTop ? cy + cardH : midY + 14,
          width: 0,
          height: 42,
          strokeColor: p.border,
          strokeStyle: 'dashed',
        });
      }

      skeletons.push({
        type: 'rectangle',
        x: cx - cardW / 2,
        y: cy,
        width: cardW,
        height: cardH,
        backgroundColor: p.bg,
        strokeColor: p.border,
        fillStyle,
        roughness,
        roundness,
      });
      if (isFilmstrip) {
        skeletons.push({
          type: 'rectangle',
          x: cx - cardW / 2,
          y: cy - 16,
          width: cardW,
          height: 16,
          backgroundColor: '#334155',
          strokeColor: '#1e293b',
          fillStyle: 'solid',
          label: { text: `SCENE 0${idx + 1}`, fontSize: 10, strokeColor: '#f8fafc' },
        });
      }
      skeletons.push({ type: 'text', x: cx - cardW / 2 + 16, y: cy + 14, text: head.join('\n'), fontSize: 15, strokeColor: p.title });
      if (body.length) {
        skeletons.push({ type: 'text', x: cx - cardW / 2 + 16, y: cy + 20 + head.length * 22, text: body.join('\n'), fontSize: 12.5, strokeColor: '#334155' });
      }
    });
    appendSideMediaSlots(startX + lineW + 60, 120);
    return { elements: [...convertToExcalidrawElements(skeletons), ...imageEls], files, mediaSlots };
  }

  // === THEME 2: GALAXY INSPIRATION BOARD (5 Variants) ===
  if (themeId === 'galaxy') {
    const cx = offsetX + 620;
    const cy = 440;
    const centerShape = v === 4 ? 'diamond' : v === 2 ? 'rectangle' : 'ellipse';
    skeletons.push({
      type: centerShape,
      x: cx - 135,
      y: cy - 58,
      width: 270,
      height: 116,
      backgroundColor: palette[0].title,
      strokeColor: palette[0].border,
      strokeWidth: 3,
      fillStyle: 'solid',
      roundness: { type: 3 },
      label: { text: `★ ${docTitle || '灵感星系'} ★`, fontSize: 19, strokeColor: '#f8fafc' },
    });
    maybeDoodle('sparkle', cx - 175, cy - 72, 26, palette, 1);
    maybeDoodle('star', cx + 178, cy + 64, 22, palette, 2);

    const items = sections.slice(0, 10);
    items.forEach((sec, idx) => {
      const p = palette[idx % palette.length];
      const angle = (idx / Math.max(1, items.length)) * Math.PI * 2 - Math.PI / 2;
      const ringBoost = v === 3 && idx % 2 === 1 ? 1.28 : 1;
      const rx = 410 * ringBoost;
      const ry = 320 * ringBoost;
      const head = wrapChineseLines(sec.title, 14);
      const body = formatBody(sec.bullets, 15, 4);
      const cardW = 264;
      const cardH = Math.max(84, 34 + head.length * 22 + body.length * 18);
      const x = cx + Math.cos(angle) * rx - cardW / 2;
      const y = cy + Math.sin(angle) * ry - cardH / 2;

      skeletons.push({
        type: 'line',
        x: cx + Math.cos(angle) * 135,
        y: cy + Math.sin(angle) * 58,
        width: Math.cos(angle) * (rx - 200),
        height: Math.sin(angle) * (ry - 95),
        strokeColor: p.border,
        strokeStyle: v % 2 === 0 ? 'dotted' : 'dashed',
        strokeWidth: 2,
      });

      skeletons.push({
        type: 'rectangle',
        x,
        y,
        width: cardW,
        height: cardH,
        backgroundColor: p.bg,
        strokeColor: p.border,
        fillStyle,
        roughness,
        roundness: { type: 3 },
      });
      skeletons.push({ type: 'text', x: x + 16, y: y + 14, text: head.join('\n'), fontSize: 15, strokeColor: p.title });
      if (body.length) {
        skeletons.push({ type: 'text', x: x + 16, y: y + 18 + head.length * 22, text: body.join('\n'), fontSize: 12.5, strokeColor: '#334155' });
      }
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      maybeDoodle(i % 2 ? 'sparkle' : 'star', cx + Math.cos(a) * 640, cy + Math.sin(a) * 470, 16 + (i % 3) * 6, palette, i);
    }
    appendSideMediaSlots(cx + 680, 120);
    return { elements: [...convertToExcalidrawElements(skeletons), ...imageEls], files, mediaSlots };
  }

  // === THEME 3, 4, 5: COLLAGE JOURNAL / MAGAZINE EDITORIAL / VISUAL CARD WALL (5 Variants each!) ===
  const cols =
    themeId === 'visualcard' && v === 0
      ? 2
      : themeId === 'magazine' && v === 2
      ? 2
      : sections.length >= 6
      ? 3
      : 2;
  const cardW = cols === 2 ? 410 : 346;
  const gapX = themeId === 'magazine' ? 32 : 42;
  const gapY = themeId === 'magazine' ? 30 : 40;
  const totalW = cols * cardW + (cols - 1) * gapX;
  const startX = offsetX + 80;
  const startY = 128;
  const headerP = palette[0];

  // Art-directed Header Banner
  skeletons.push({
    type: 'rectangle',
    x: startX,
    y: startY,
    width: totalW,
    height: 92,
    backgroundColor: themeId === 'magazine' ? '#ffffff' : headerP.bg,
    strokeColor: headerP.border,
    strokeWidth: themeId === 'magazine' ? 2.5 : 1.8,
    fillStyle: 'solid',
    roughness,
    roundness,
  });
  skeletons.push({
    type: v % 2 === 0 ? 'diamond' : 'ellipse',
    x: startX + totalW - 58,
    y: startY + 24,
    width: 34,
    height: 34,
    backgroundColor: headerP.tape,
    strokeColor: headerP.border,
    fillStyle: 'solid',
  });
  skeletons.push({
    type: 'text',
    x: startX + 28,
    y: startY + 20,
    text: `${themeId === 'collage' ? '✎ ' : themeId === 'magazine' ? '▍ ' : '◈ '}${docTitle || '美学视觉笔记'}`,
    fontSize: 23,
    strokeColor: headerP.title,
  });
  const themeLabel = JOURNAL_THEMES.find((t) => t.id === themeId);
  skeletons.push({
    type: 'text',
    x: startX + 28,
    y: startY + 56,
    text: `${new Date().toLocaleDateString('zh-CN')}  ·  ${themeLabel?.label} / ${themeLabel?.variants[v]}  ·  ${sections.length} 个模块`,
    fontSize: 12.5,
    strokeColor: '#64748b',
  });

  if (themeId === 'collage') {
    maybeDoodle('squiggle', startX + 138, startY + 82, 220, palette, 1);
    maybeDoodle('sun', startX + totalW - 108, startY + 46, 44, palette, 0);
    maybeDoodle('flower', startX + totalW - 168, startY + 52, 34, palette, 2);
    maybeDoodle('sparkle', startX + totalW - 220, startY + 30, 22, palette, 3);
    maybeDoodle('heart', startX + 6, startY + 4, 26, palette, 4);
  } else if (themeId === 'visualcard') {
    maybeDoodle('dots', startX + totalW - 110, startY + 72, 60, palette, 1);
  }

  const colY = Array.from({ length: cols }, (_, c) =>
    startY + 130 + (themeId === 'collage' && c === 1 ? 26 : 0)
  );

  sections.forEach((sec, idx) => {
    let colIdx = 0;
    for (let c = 1; c < cols; c++) {
      if (colY[c] < colY[colIdx]) colIdx = c;
    }

    const p = palette[idx % palette.length];
    const x = startX + colIdx * (cardW + gapX);
    const y = colY[colIdx];
    const headerLines = wrapChineseLines(sec.title, cols === 2 ? 20 : 17);
    const bodyLines = formatBody(sec.bullets, cols === 2 ? 22 : 19, 9);
    const secImgs = sec.images ?? [];
    const secEmbeds = sec.embeds ?? [];
    const headerH = Math.max(30, headerLines.length * 24 + 8);
    const bodyH = bodyLines.length > 0 ? bodyLines.length * 21 + 14 : 0;
    const imgRows = secImgs.length > 0 ? Math.ceil(secImgs.length / 2) : 0;
    const imgBlockH = imgRows * 196;
    const embedBlockH = secEmbeds.reduce(
      (sum, em) => sum + (em.type === 'netease-music' || em.type === 'audio-file' ? 156 : 232),
      0
    );
    const cardH = Math.max(92, 28 + headerH + bodyH + imgBlockH + embedBlockH + 18);

    // Card container
    skeletons.push({
      type: 'rectangle',
      x,
      y,
      width: cardW,
      height: cardH,
      backgroundColor: p.bg,
      strokeColor: p.border,
      strokeWidth: 1.8,
      fillStyle,
      roughness,
      roundness,
    });

    // Style-specific decorative accent (Washi tape / Editorial top bar / Polaroid footer / Index tab)
    if (themeId === 'collage' && (v === 0 || v === 1) && includeDoodles) {
      skeletons.push({
        type: 'rectangle',
        x: x + cardW / 2 - 44,
        y: y - 10,
        width: 88,
        height: 18,
        backgroundColor: p.tape,
        strokeColor: p.border,
        strokeWidth: 1,
        fillStyle: 'hachure',
        opacity: 85,
        angle: (idx % 2 === 0 ? -1 : 1) * 0.05,
      });
    } else if (themeId === 'magazine' || themeId === 'visualcard') {
      skeletons.push({
        type: 'rectangle',
        x,
        y,
        width: cardW,
        height: 8,
        backgroundColor: p.border,
        strokeColor: p.border,
        fillStyle: 'solid',
      });
    }

    // Number badge
    skeletons.push({
      type: v % 2 === 0 ? 'ellipse' : 'rectangle',
      x: x + 16,
      y: y + 18,
      width: 28,
      height: 28,
      backgroundColor: p.tape,
      strokeColor: p.border,
      fillStyle: 'solid',
      roundness: { type: 3 },
      label: { text: String(idx + 1), fontSize: 12, strokeColor: p.title },
    });

    if (themeId === 'collage') {
      const kind = doodlePool[(idx * 3 + v) % doodlePool.length];
      if (v === 4) {
        // polaroid wall: two taped corners + sticker at bottom-right
        maybeTape(x + 26, y + 6, 64, 17, -0.6, p.tape);
        maybeTape(x + cardW - 26, y + 6, 64, 17, 0.6, p.tape);
        maybeDoodle(kind, x + cardW - 14, y + cardH - 6, 32, palette, idx + v);
      } else {
        if (v >= 2) maybeTape(x + 34, y + 4, 70, 18, -0.32, p.tape);
        maybeDoodle(kind, x + cardW - 8, y + 4, 34, palette, idx + v);
      }
      if (idx % 2 === 1) maybeDoodle('squiggle', x + cardW / 2, y + cardH + 18, 130, palette, idx);
      else maybeDoodle('dots', x + 40, y + cardH + 18, 56, palette, idx);
    } else if (themeId === 'visualcard') {
      maybeDoodle('sparkle', x + cardW - 20, y + cardH - 18, 16, palette, idx);
    }

    skeletons.push({
      type: 'text',
      x: x + 54,
      y: y + 19,
      text: headerLines.join('\n'),
      fontSize: 15.5,
      strokeColor: p.title,
    });

    if (bodyLines.length > 0) {
      const divY = y + 24 + headerH;
      skeletons.push({
        type: 'line',
        x: x + 18,
        y: divY,
        width: cardW - 36,
        height: 0,
        strokeColor: p.border,
        strokeStyle: themeId === 'magazine' ? 'solid' : 'dashed',
      });
      skeletons.push({
        type: 'text',
        x: x + 20,
        y: divY + 12,
        text: bodyLines.join('\n'),
        fontSize: 13.5,
        strokeColor: '#334155',
      });
    }

    let mediaCurY = y + 24 + headerH + bodyH + 6;
    if (secImgs.length > 0) {
      const colsImg = secImgs.length === 1 ? 1 : 2;
      const imgW = colsImg === 1 ? cardW - 36 : (cardW - 46) / 2;
      const imgH = 182;
      secImgs.forEach((im, imIdx) => {
        const cIdx = imIdx % colsImg;
        const rIdx = Math.floor(imIdx / colsImg);
        const ix = x + 18 + cIdx * (imgW + 10);
        const iy = mediaCurY + rIdx * 196;
        // Place every outline image as a freely draggable, resizable, persistent media card!
        mediaSlots.push({
          embed: {
            id: createId(),
            type: 'bookmark',
            url: im.dataUrl,
            title: im.title,
          },
          x: ix,
          y: iy,
          width: imgW,
          height: imgH,
        });
      });
      mediaCurY += imgBlockH;
    }
    if (secEmbeds.length > 0) {
      secEmbeds.forEach((em) => {
        const slotW = cardW - 32;
        const slotH = em.type === 'netease-music' || em.type === 'audio-file' ? 144 : 220;
        mediaSlots.push({ embed: em, x: x + 16, y: mediaCurY, width: slotW, height: slotH });
        mediaCurY += slotH + 12;
      });
    }

    colY[colIdx] += cardH + gapY;
  });

  if (themeId === 'collage' && includeDoodles) {
    const footY = Math.max(...colY) - gapY + 36;
    const midX = startX + totalW / 2;
    maybeDoodle('squiggle', midX, footY + 34, 320, palette, 2);
    (['heart', 'star', 'flower', 'sparkle', 'cloud'] as const).forEach((k, i) =>
      maybeDoodle(k, midX - 140 + i * 70, footY, 34, palette, i + 1)
    );
  }

  return { elements: [...convertToExcalidrawElements(skeletons), ...imageEls], files, mediaSlots };
}

export const WhiteboardView: React.FC = () => {
  const {
    documents,
    activeDocumentId,
    theme,
    settings,
    updateDocumentWhiteboard,
    updateDocumentWhiteboardMedia,
    updateDocumentWhiteboardStrokes,
  } = useWorkspaceStore();

  const apiRef = useRef<ExcalidrawAPI>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  const [journalTheme, setJournalTheme] = useState<JournalTheme>('collage');
  const [variantIdx, setVariantIdx] = useState(0);
  const [paletteIdx, setPaletteIdx] = useState(0);
  const [showDoodles, setShowDoodles] = useState(false);
  // 'replace' prevents overlap; 'compare' places new board neatly beside old one!
  const [applyMode, setApplyMode] = useState<'replace' | 'compare'>('replace');
  const [aiDesigning, setAiDesigning] = useState(false);
  const [aiPopoverOpen, setAiPopoverOpen] = useState(false);
  const [aiMoodId, setAiMoodId] = useState<string>('');
  const [aiCustomPrompt, setAiCustomPrompt] = useState('');
  const [viewport, setViewport] = useState<{ scrollX: number; scrollY: number; zoom: number }>({
    scrollX: 0,
    scrollY: 0,
    zoom: 1,
  });

  const [embedPickerOpen, setEmbedPickerOpen] = useState(false);
  const [embedUrl, setEmbedUrl] = useState('');
  const [embedType, setEmbedType] = useState<MediaEmbedType>('bilibili');

  const [barPos, setBarPos] = useState<{ left: number | null; top: number }>({ left: null, top: 104 });
  const [dockSide, setDockSide] = useState<'left' | 'right' | null>(null);
  const [dockPreview, setDockPreview] = useState<'left' | 'right' | null>(null);
  const dockPreviewRef = useRef<'left' | 'right' | null>(null);
  const lastDragClientRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [activeTopLayer, setActiveTopLayer] = useState<'excalidraw' | 'studio'>('excalidraw');
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [draggingBar, setDraggingBar] = useState<{
    startX: number;
    startY: number;
    origLeft: number;
    origTop: number;
    barW: number;
    barH: number;
  } | null>(null);

  const [dragItem, setDragItem] = useState<{
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const doc = documents.find((d) => d.id === activeDocumentId);
  const mediaItems: WhiteboardMediaItem[] = doc?.whiteboard?.mediaItems ?? [];

  const [excalidrawTool, setExcalidrawTool] = useState<string>('selection');
  const handleChange = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (
      elements: readonly any[],
      appState: {
        viewBackgroundColor?: string;
        scrollX?: number;
        scrollY?: number;
        zoom?: { value: number };
        activeTool?: { type?: string };
      }
    ) => {
      const toolType = appState.activeTool?.type;
      if (toolType) {
        setExcalidrawTool((prev) => (prev === toolType ? prev : toolType));
      }
      if (
        typeof appState.scrollX === 'number' &&
        typeof appState.scrollY === 'number' &&
        typeof appState.zoom?.value === 'number'
      ) {
        const sx = appState.scrollX;
        const sy = appState.scrollY;
        const z = appState.zoom.value;
        setViewport((prev) =>
          Math.abs(prev.scrollX - sx) > 0.5 || Math.abs(prev.scrollY - sy) > 0.5 || Math.abs(prev.zoom - z) > 0.002
            ? { scrollX: sx, scrollY: sy, zoom: z }
            : prev
        );
      }
      if (!activeDocumentId) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        const cleanElements = elements.filter((el) => !el.isDeleted);
        updateDocumentWhiteboard(activeDocumentId, cleanElements, {
          viewBackgroundColor: appState.viewBackgroundColor,
        });
      }, 350);
    },
    [activeDocumentId, updateDocumentWhiteboard]
  );

  if (!doc) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
        请先选择或新建一篇文档
      </div>
    );
  }

  const computeCompareOffsetX = () => {
    const existing = apiRef.current?.getSceneElements?.() ?? [];
    if (existing.length === 0) return 0;
    let maxRight = 0;
    for (const el of existing) {
      if (el.isDeleted) continue;
      const right = (el.x ?? 0) + (el.width ?? 0);
      if (right > maxRight) maxRight = right;
    }
    return maxRight + 160;
  };

  /**
   * Fit the drawing to the left of the viewport and stack every video / image / music card
   * in a tidy right-hand gutter so media never covers the board.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fitAndTidy = (fitElements: readonly any[], allMedia: WhiteboardMediaItem[]) => {
    const api = apiRef.current;
    const box = boardRef.current;
    if (!api || !box) return;
    const live = fitElements.filter((e) => !e.isDeleted);
    if (live.length === 0) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    live.forEach((e) => {
      minX = Math.min(minX, e.x);
      minY = Math.min(minY, e.y);
      maxX = Math.max(maxX, e.x + (e.width || 0));
      maxY = Math.max(maxY, e.y + (e.height || 0));
    });
    const bw = Math.max(1, maxX - minX);
    const bh = Math.max(1, maxY - minY);
    const viewW = box.clientWidth || 1200;
    const viewH = box.clientHeight || 700;
    const n = allMedia.length;
    const gutterW = n > 0 ? Math.min(340, Math.max(240, viewW * 0.25)) : 0;
    const padL = 40;
    const padT = 136;
    const padB = 28;
    const gap = n > 0 ? 36 : 0;
    const z = Math.max(0.2, Math.min(1.2, (viewW - padL - gutterW - gap - 24) / bw, (viewH - padT - padB) / bh));
    api.updateScene({
      appState: { zoom: { value: z }, scrollX: padL / z - minX, scrollY: padT / z - minY },
    });
    if (n === 0) return;
    const isShort = (m: WhiteboardMediaItem) => m.type === 'netease-music' || m.type === 'audio-file';
    const colW = 320;
    const startMediaX = Math.round(maxX + 48);
    let cy = Math.round(minY);
    const placed = allMedia.map((m) => {
      const h = isShort(m) ? 148 : 228;
      const out: WhiteboardMediaItem = {
        ...m,
        x: startMediaX,
        y: cy,
        width: colW,
        height: h,
        canvasBound: true,
      };
      cy += h + 20;
      return out;
    });
    updateDocumentWhiteboardMedia(doc.id, placed);
    const totalW = Math.max(1, startMediaX + colW - minX);
    const totalH = Math.max(bh, cy - minY);
    const z2 = Math.max(0.2, Math.min(1.15, (viewW - padL * 2) / totalW, (viewH - padT - padB) / totalH));
    api.updateScene({
      appState: { zoom: { value: z2 }, scrollX: padL / z2 - minX, scrollY: padT / z2 - minY },
    });
  };

  const applyBoardLayout = (
    sections: SectionBlock[],
    targetTheme: JournalTheme,
    targetVariant: number,
    targetPalette: number,
    customDoodles?: string[],
    overrideDoodles?: boolean
  ) => {
    const useDoodles = overrideDoodles ?? showDoodles;
    const offsetX = applyMode === 'compare' ? computeCompareOffsetX() : 0;
    const { elements: generated, files, mediaSlots } = buildAestheticLayout(
      doc.title,
      sections,
      targetTheme,
      targetVariant,
      targetPalette,
      offsetX,
      customDoodles,
      useDoodles
    );

    if (files.length > 0) {
      apiRef.current?.addFiles?.(files);
    }

    const existing = apiRef.current?.getSceneElements?.() ?? [];
    // Always preserve user's own hand-drawn freedraw strokes even in replace mode!
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const userHandDrawn = existing.filter((el: any) => !el.isDeleted && el.type === 'freedraw');
    const nextElements =
      applyMode === 'compare' ? [...existing, ...generated] : [...generated, ...userHandDrawn];

    apiRef.current?.updateScene?.({ elements: nextElements });
    updateDocumentWhiteboard(doc.id, nextElements);

    // Place ALL outline images & video/music embeds directly into draggable, resizable canvas-bound cards!
    const slottedMedia: WhiteboardMediaItem[] = mediaSlots.map((slot) => ({
      ...slot.embed,
      id: createId(),
      x: slot.x,
      y: slot.y,
      width: slot.width,
      height: slot.height,
      canvasBound: true,
    }));

    // Keep manually embedded cards that aren't duplicates of slotted media
    const slotUrls = new Set(mediaSlots.map((s) => s.embed.url));
    const keptManual = mediaItems.filter(
      (m) => !slotUrls.has(m.url) && !m.canvasBound
    );
    const merged = [...slottedMedia, ...keptManual];
    updateDocumentWhiteboardMedia(doc.id, merged);

    // Fit canvas cleanly (never wipe slottedMedia!)
    const fitTargets = [
      ...(applyMode === 'compare' ? generated : nextElements),
      ...slottedMedia.map((m) => ({ x: m.x, y: m.y, width: m.width, height: m.height, isDeleted: false })),
    ];
    fitAndTidy(fitTargets, []);
  };

  const handleGenerateFromOutline = (randomize = false) => {
    let nextTheme = journalTheme;
    let nextVariant = variantIdx;
    let nextPalette = paletteIdx;

    if (randomize) {
      nextVariant = (variantIdx + 1 + Math.floor(Math.random() * 4)) % 5;
      nextPalette = pickPalette();
      setVariantIdx(nextVariant);
      setPaletteIdx(nextPalette);
    }

    const sections = nodesToSections(doc.nodes);
    applyBoardLayout(sections, nextTheme, nextVariant, nextPalette);
  };

  const handleAIDesignBoard = async (customFeeling?: string) => {
    setAiPopoverOpen(false);
    const providers = settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
    const activeProvider =
      providers.find((p) => p.id === settings.activeProviderId) ?? providers[0];
    const sections = nodesToSections(doc.nodes);
    const allImages = sections.flatMap((s) => s.images ?? []);
    const allEmbeds = sections.flatMap((s) => s.embeds ?? []);

    const selectedMood = AI_BOARD_MOODS.find((m) => m.id === aiMoodId);
    const feelingText = [selectedMood?.prompt, customFeeling ?? aiCustomPrompt].filter(Boolean).join('；');

    if (!activeProvider?.apiKey?.trim()) {
      // Offline graceful aesthetic design matching the selected mood if any
      const moodThemeMap: Record<string, { t: JournalTheme; p: number }> = {
        scrapbook: { t: 'collage', p: 1 },
        pop: { t: 'collage', p: 5 },
        editorial: { t: 'magazine', p: 2 },
        cinema: { t: 'timeline', p: 6 },
        galaxy: { t: 'galaxy', p: 7 },
        bauhaus: { t: 'visualcard', p: 6 },
      };
      const preset = moodThemeMap[aiMoodId];
      const chosenTheme = preset?.t ?? JOURNAL_THEMES[Math.floor(Math.random() * JOURNAL_THEMES.length)].id;
      const chosenVar = Math.floor(Math.random() * 5);
      const chosenPal = preset?.p ?? pickPalette();
      setJournalTheme(chosenTheme);
      setVariantIdx(chosenVar);
      setPaletteIdx(chosenPal);
      applyBoardLayout(sections, chosenTheme, chosenVar, chosenPal);
      return;
    }

    setAiDesigning(true);
    try {
      const outlineText = sections
        .map((s) => `## ${s.title}\n${s.bullets.map((b) => `- ${b}`).join('\n')}`)
        .join('\n\n')
        .slice(0, 4000);

      const raw = await callAIChat(
        activeProvider,
        [
          { role: 'system', content: AI_BOARD_SYSTEM_PROMPT },
          {
            role: 'user',
            content: `文档标题：${doc.title}${
              feelingText ? `\n\n用户期望的视觉感觉与排版要求：${feelingText}` : '\n\n请自主发挥最佳设计美学，加入手绘小元素点缀。'
            }\n\n笔记内容：\n${outlineText}`,
          },
        ],
        { temperature: 0.75 }
      );

      const jsonStr = raw.replace(/^```json?\s*/i, '').replace(/```\s*$/, '').trim();
      const parsed = JSON.parse(jsonStr);
      const validThemes: JournalTheme[] = ['collage', 'timeline', 'magazine', 'galaxy', 'visualcard'];
      const chosenTheme: JournalTheme = validThemes.includes(parsed.theme) ? parsed.theme : journalTheme;
      const chosenVar = typeof parsed.variant === 'number' ? Math.abs(Math.floor(parsed.variant)) % 5 : Math.floor(Math.random() * 5);
      const chosenPal = typeof parsed.palette === 'number' ? Math.abs(Math.floor(parsed.palette)) % COLOR_THEMES.length : pickPalette();
      const aiDoodles: string[] | undefined = Array.isArray(parsed.doodles) ? parsed.doodles.map(String) : undefined;
      const aiSections: SectionBlock[] =
        Array.isArray(parsed.sections) && parsed.sections.length > 0
          ? parsed.sections.map((s: { title?: string; bullets?: string[] }, idx: number) => ({
              title: String(s.title || '主题'),
              bullets: Array.isArray(s.bullets) ? s.bullets.map(String) : [],
              images: allImages[idx] ? [allImages[idx]] : [],
              embeds: allEmbeds[idx] ? [allEmbeds[idx]] : [],
            }))
          : sections;

      setJournalTheme(chosenTheme);
      setVariantIdx(chosenVar);
      setPaletteIdx(chosenPal);
      applyBoardLayout(aiSections, chosenTheme, chosenVar, chosenPal, aiDoodles);
    } catch {
      handleGenerateFromOutline(true);
    } finally {
      setAiDesigning(false);
    }
  };

  const [activeBrush, setActiveBrush] = useState<BrushId>('selection');
  const [eraserMode, setEraserMode] = useState<EraserMode>('hard');
  const [brushColor, setBrushColor] = useState<string>('#1e293b');
  const [brushSize, setBrushSize] = useState<number>(6);
  const [brushOpacity, setBrushOpacity] = useState<number>(92);
  const [excalidrawHost, setExcalidrawHost] = useState<HTMLElement | null>(null);
  const artisticStrokes: ArtisticStroke[] = doc.whiteboard?.strokes ?? [];

  const selectBrush = useCallback(
    (brushId: BrushId, overrideColor?: string, overrideSize?: number, overrideOpacity?: number) => {
      setActiveBrush(brushId);
      const preset = WHITEBOARD_BRUSHES.find((b) => b.id === brushId);
      if (!preset) return;
      // Always reset Excalidraw to clean selection & deselect elements so its left property panel never overlaps ours
      apiRef.current?.setActiveTool?.({ type: 'selection' });
      if (brushId !== 'selection') {
        apiRef.current?.updateScene?.({ appState: { selectedElementIds: {} } });
      }
      if (brushId === 'selection') return;
      if (overrideColor) {
        setBrushColor(overrideColor);
      } else if (brushId === 'highlighter') {
        setBrushColor('#facc15');
      }
      setBrushSize(overrideSize ?? preset.defaultSize);
      setBrushOpacity(overrideOpacity ?? preset.defaultOpacity);
    },
    []
  );

  // Locate Excalidraw's inner .excalidraw root so our brush canvas mounts at z-index 3
  // (strictly ABOVE Excalidraw's canvas, strictly BELOW Excalidraw's top toolbar / sidebar / search UI),
  // AND translate any untranslated English placeholders (e.g. "Find text on canvas...") in real time,
  // AND auto-exit bottom brush mode whenever the user clicks any Excalidraw top toolbar tool!
  useEffect(() => {
    const root = boardRef.current;
    if (!root) return;

    const syncHostAndLocale = () => {
      const host = root.querySelector('.excalidraw') as HTMLElement | null;
      if (host) {
        setExcalidrawHost((prev) => (prev === host ? prev : host));
      }
      root.querySelectorAll<HTMLInputElement>('input[placeholder]').forEach((inp) => {
        if (inp.placeholder === 'Find text on canvas...') {
          inp.placeholder = '搜索画布中的文字...';
        } else if (inp.placeholder === 'Search...') {
          inp.placeholder = '搜索...';
        }
      });
      root.querySelectorAll<HTMLElement>('.sidebar-trigger__label').forEach((el) => {
        if (el.textContent?.trim() === 'Library') {
          el.textContent = '素材库';
        }
      });
      root.querySelectorAll<HTMLElement>('.HintViewer span').forEach((el) => {
        if (el.textContent?.includes('To move canvas, hold mouse wheel')) {
          el.textContent = '要移动画布，请按住鼠标滚轮或空格键同时拖拽鼠标，或使用抓手工具。';
        }
      });

      // Enhance Excalidraw's right-side color swatch popover with unified Custom Color Picker + Common Presets
      root.querySelectorAll<HTMLElement>('.color-picker-popover').forEach((pop) => {
        if (pop.querySelector('.suiji-custom-color-block')) return;
        const hexInput = pop.querySelector<HTMLInputElement>('input.color-input');
        if (!hexInput) return;

        const applyHexToExcalidraw = (hex: string) => {
          const clean = hex.replace(/^#/, '').trim();
          const nativeSetter = Object.getOwnPropertyDescriptor(
            window.HTMLInputElement.prototype,
            'value'
          )?.set;
          if (nativeSetter) {
            nativeSetter.call(hexInput, clean);
          } else {
            hexInput.value = clean;
          }
          hexInput.dispatchEvent(new Event('input', { bubbles: true }));
          hexInput.dispatchEvent(new Event('change', { bubbles: true }));
        };

        const wrapper = document.createElement('div');
        wrapper.className = 'suiji-custom-color-block';
        wrapper.style.cssText =
          'margin-bottom:10px;padding-bottom:10px;border-bottom:1px solid rgba(148,163,184,0.22);display:flex;flex-direction:column;gap:8px;';

        const topRow = document.createElement('div');
        topRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';

        const title = document.createElement('span');
        title.textContent = '自定义颜色';
        title.style.cssText = 'font-size:11px;font-weight:600;color:#64748b;';

        const pickerLabel = document.createElement('label');
        pickerLabel.style.cssText =
          'display:inline-flex;align-items:center;gap:6px;cursor:pointer;padding:3px 8px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);font-size:11px;font-weight:500;color:#334155;background:rgba(248,250,252,0.9);';
        const curHex = /^[0-9a-f]{6}$/i.test(hexInput.value) ? `#${hexInput.value}` : '#4f46e5';
        const colorInp = document.createElement('input');
        colorInp.type = 'color';
        colorInp.value = curHex;
        colorInp.style.cssText =
          'width:18px;height:18px;border:none;padding:0;background:transparent;cursor:pointer;';
        colorInp.addEventListener('input', () => applyHexToExcalidraw(colorInp.value));
        const pickerText = document.createElement('span');
        pickerText.textContent = '调色板';
        pickerLabel.appendChild(colorInp);
        pickerLabel.appendChild(pickerText);

        topRow.appendChild(title);
        topRow.appendChild(pickerLabel);
        wrapper.appendChild(topRow);

        const commonTitle = document.createElement('div');
        commonTitle.textContent = '常用配色';
        commonTitle.style.cssText = 'font-size:10.5px;color:#94a3b8;';
        wrapper.appendChild(commonTitle);

        const grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(6,1fr);gap:6px;';
        const presets = [
          { hex: '#1e293b', name: '墨黑' },
          { hex: '#64748b', name: '石板灰' },
          { hex: '#4f46e5', name: '星芒蓝紫' },
          { hex: '#2563eb', name: '天空蓝' },
          { hex: '#16a34a', name: '森林绿' },
          { hex: '#eab308', name: '暖阳黄' },
          { hex: '#f97316', name: '活力橙' },
          { hex: '#e11d48', name: '玫瑰红' },
          { hex: '#9333ea', name: '紫罗兰' },
          { hex: '#f5efe6', name: '手账米白' },
          { hex: '#ffffff', name: '纯白' },
          { hex: 'transparent', name: '透明无色' },
        ];
        presets.forEach((p) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.title = p.name;
          btn.style.cssText =
            p.hex === 'transparent'
              ? 'width:24px;height:24px;border-radius:7px;border:1px solid rgba(148,163,184,0.45);background:repeating-conic-gradient(#e2e8f0 0% 25%,#ffffff 0% 50%) 50%/8px 8px;cursor:pointer;'
              : `width:24px;height:24px;border-radius:7px;border:1px solid rgba(15,23,42,0.12);background:${p.hex};cursor:pointer;`;
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            applyHexToExcalidraw(p.hex);
            if (p.hex !== 'transparent') colorInp.value = p.hex;
          });
          grid.appendChild(btn);
        });
        wrapper.appendChild(grid);

        pop.insertBefore(wrapper, pop.firstChild);
      });
    };

    const onTopUiPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (
        target.closest('.App-toolbar-container') ||
        target.closest('.App-toolbar') ||
        target.closest('.ToolIcon') ||
        target.closest('.excalidraw-button') ||
        target.closest('.sidebar')
      ) {
        // Keep brush dock open when clicking Excalidraw's Freedraw (7) or Eraser (0) button
        const btn = target.closest('label, button') as HTMLElement | null;
        const hint = `${btn?.getAttribute('title') || ''} ${btn?.getAttribute('aria-label') || ''} ${btn?.textContent || ''}`;
        const isDrawOrErase = /画笔|自由绘制|橡皮|freedraw|draw|eraser|\b7\b|\b0\b/i.test(hint);
        if (!isDrawOrErase) {
          setActiveBrush('selection');
        }
      }
    };

    syncHostAndLocale();
    const timer = window.setTimeout(syncHostAndLocale, 180);
    const mo = new MutationObserver(syncHostAndLocale);
    mo.observe(root, { childList: true, subtree: true });
    root.addEventListener('pointerdown', onTopUiPointerDown, true);
    return () => {
      window.clearTimeout(timer);
      mo.disconnect();
      root.removeEventListener('pointerdown', onTopUiPointerDown, true);
    };
  }, [doc.id]);

  // Ctrl+Z undoes last artistic brush stroke when a brush tool is active
  useEffect(() => {
    if (activeBrush === 'selection') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        if (artisticStrokes.length === 0) return;
        e.preventDefault();
        e.stopPropagation();
        updateDocumentWhiteboardStrokes(doc.id, artisticStrokes.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [activeBrush, artisticStrokes, doc.id, updateDocumentWhiteboardStrokes]);

  const handleClearCanvas = async () => {
    const ok = await confirmDialog({
      title: '清空当前画板',
      message: '确定清空当前画板上的全部手绘与排版内容吗？',
      confirmText: '确认清空',
      tone: 'danger',
    });
    if (!ok) return;
    apiRef.current?.updateScene?.({ elements: [] });
    updateDocumentWhiteboard(doc.id, []);
    updateDocumentWhiteboardMedia(doc.id, []);
    updateDocumentWhiteboardStrokes(doc.id, []);
  };

  const addMediaCard = (rawUrl: string, kind: MediaEmbedType, title?: string) => {
    const base = parseMediaEmbed(rawUrl, kind, title);
    const defaultH = base.type === 'netease-music' ? 140 : base.type === 'audio-file' ? 115 : 310;
    const box = boardRef.current;
    const viewW = box?.clientWidth || 1000;
    const viewH = box?.clientHeight || 680;
    const z = viewport.zoom || 1;
    // Place directly inside the Excalidraw canvas coordinate space at current view center
    const canvasX = (viewW / 2 - 220) / z - viewport.scrollX + (mediaItems.length % 4) * 28;
    const canvasY = (viewH / 2 - defaultH / 2 + 24) / z - viewport.scrollY + (mediaItems.length % 4) * 28;
    const item: WhiteboardMediaItem = {
      ...base,
      x: Math.round(canvasX),
      y: Math.round(canvasY),
      width: 440,
      height: defaultH,
      canvasBound: true,
    };
    updateDocumentWhiteboardMedia(doc.id, [...mediaItems, item]);
    setEmbedUrl('');
    setEmbedPickerOpen(false);
  };

  const handlePickLocalMedia = async (kind: 'video' | 'audio') => {
    if (!window.electronAPI?.pickMedia) return;
    const res = await window.electronAPI.pickMedia(kind);
    if (res.ok && res.fileUrl) {
      addMediaCard(res.fileUrl, kind === 'video' ? 'video-file' : 'audio-file', res.fileName);
    }
  };

  // Global window drag/resize listeners so iframes NEVER swallow mousemove/mouseup (fixes sticky resize bug!)
  useEffect(() => {
    if (!dragItem && !draggingBar) return;
    const onUp = () => {
      if (draggingBar) {
        const preview = dockPreviewRef.current;
        const boardRect = boardRef.current?.getBoundingClientRect();
        const boardW = boardRect ? boardRect.width : 1200;
        const boardH = boardRect ? boardRect.height : 700;
        const DOCK_W = 168;
        const dy = lastDragClientRef.current.y - draggingBar.startY;
        const targetTop = Math.round(
          Math.max(56, Math.min(boardH - 290, draggingBar.origTop + dy))
        );
        if (preview === 'left') {
          setDockSide('left');
          setBarPos({ left: 12, top: targetTop });
        } else if (preview === 'right') {
          setDockSide('right');
          setBarPos({ left: Math.max(12, Math.round(boardW - DOCK_W - 12)), top: targetTop });
        } else if (dockSide !== null) {
          // Released in middle area after being docked -> smoothly unfold back to horizontal bar
          const relX = boardRect ? lastDragClientRef.current.x - boardRect.left : boardW / 2;
          const approxBarW = Math.min(boardW - 24, 740);
          const nextLeft = Math.round(
            Math.max(12, Math.min(boardW - approxBarW - 12, relX - approxBarW / 2))
          );
          setDockSide(null);
          setBarPos({
            left: nextLeft,
            top: Math.round(Math.max(56, Math.min(boardH - 64, draggingBar.origTop + dy))),
          });
        }
        dockPreviewRef.current = null;
        setDockPreview(null);
      }
      setDragItem(null);
      setDraggingBar(null);
    };
    const onMove = (e: PointerEvent) => {
      // Failsafe: if mouse button was already released outside window, immediately stop dragging!
      if (e.buttons === 0) {
        onUp();
        return;
      }
      if (draggingBar) {
        lastDragClientRef.current = { x: e.clientX, y: e.clientY };
        const dx = e.clientX - draggingBar.startX;
        const dy = e.clientY - draggingBar.startY;
        const boardRect = boardRef.current?.getBoundingClientRect();
        const boardW = boardRect ? boardRect.width : 1200;
        const boardH = boardRect ? boardRect.height : 700;
        const relX = boardRect ? e.clientX - boardRect.left : draggingBar.origLeft + dx;

        const maxLeft = Math.max(8, boardW - draggingBar.barW - 8);
        const maxTop = Math.max(8, boardH - draggingBar.barH - 8);
        const rawLeft = draggingBar.origLeft + dx;

        // Detect magnetic edge using EITHER cursor position OR the bar's left/right edge
        // (so dragging a wide bar by its left grip handle to the right edge triggers reliably!)
        const hitLeft = relX <= 72 || rawLeft <= 20;
        const hitRight =
          relX >= boardW - 72 || rawLeft + draggingBar.barW >= boardW - 20;
        const nextPreview: 'left' | 'right' | null = hitLeft
          ? 'left'
          : hitRight
          ? 'right'
          : null;
        if (nextPreview !== dockPreviewRef.current) {
          dockPreviewRef.current = nextPreview;
          setDockPreview(nextPreview);
        }

        setBarPos({
          left: Math.round(Math.max(8, Math.min(maxLeft, rawLeft))),
          top: Math.round(Math.max(56, Math.min(maxTop, draggingBar.origTop + dy))),
        });
        return;
      }
      if (!dragItem || !doc) return;
      const target = mediaItems.find((m) => m.id === dragItem.id);
      const scaleDiv = target?.canvasBound ? (viewport.zoom || 1) : 1;
      const dx = (e.clientX - dragItem.startX) / scaleDiv;
      const dy = (e.clientY - dragItem.startY) / scaleDiv;
      const next = mediaItems.map((m) => {
        if (m.id !== dragItem.id) return m;
        if (dragItem.mode === 'move') {
          return {
            ...m,
            x: m.canvasBound ? dragItem.origX + dx : Math.max(8, dragItem.origX + dx),
            y: m.canvasBound ? dragItem.origY + dy : Math.max(52, dragItem.origY + dy),
          };
        }
        return {
          ...m,
          width: Math.max(120, dragItem.origW + dx),
          height: Math.max(80, dragItem.origH + dy),
        };
      });
      updateDocumentWhiteboardMedia(doc.id, next);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('blur', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('blur', onUp);
    };
  }, [dragItem, draggingBar, dockSide, doc, mediaItems, viewport.zoom, updateDocumentWhiteboardMedia]);

  const curThemeDef = JOURNAL_THEMES.find((t) => t.id === journalTheme) ?? JOURNAL_THEMES[0];

  return (
    <div
      ref={boardRef}
      onPointerDownCapture={(e) => {
        const t = e.target as Node | null;
        if (toolbarRef.current && t && toolbarRef.current.contains(t)) {
          setActiveTopLayer('studio');
        } else {
          setActiveTopLayer('excalidraw');
        }
      }}
      className={`relative flex-1 h-full w-full overflow-hidden ${
        activeBrush !== 'selection' ? 'whiteboard-brush-active' : ''
      }`}
    >
      {/* Pointer-capturing shield during drag/resize so embedded iframes never capture mouse events */}
      {(dragItem || draggingBar) && (
        <div
          onPointerUp={() => {
            setDragItem(null);
            setDraggingBar(null);
          }}
          className={`fixed inset-0 z-50 ${
            dragItem?.mode === 'resize' ? 'cursor-nwse-resize' : 'cursor-grabbing'
          }`}
        />
      )}
      {/* Magnetic edge dock preview ghost while dragging near left/right edge */}
      {draggingBar && dockPreview && (
        <div
          style={{
            top: Math.max(56, Math.min((boardRef.current?.clientHeight ?? 700) - 290, barPos.top)),
            ...(dockPreview === 'left' ? { left: 12 } : { right: 12 }),
          }}
          className="pointer-events-none absolute z-[42] w-[168px] h-[276px] rounded-2xl border-2 border-dashed border-[var(--ui-accent)]/60 bg-[var(--ui-accent-soft)]/55 backdrop-blur-xs flex items-center justify-center text-[11px] font-medium text-[var(--ui-accent-text)] transition-all duration-150"
        >
          松手贴边折叠
        </div>
      )}
      {/* Freely Draggable Floating Aesthetic Studio Toolbar (smoothly morphs maxWidth from horizontal bar <-> compact square panel!) */}
      <div
        ref={toolbarRef}
        onPointerDown={() => setActiveTopLayer('studio')}
        style={{
          ...(barPos.left === null
            ? { left: '50%', transform: 'translateX(-50%)', top: barPos.top }
            : { left: barPos.left, top: barPos.top }),
          maxWidth: dockSide ? '176px' : 'min(940px, calc(100% - 24px))',
        }}
        className={`absolute ${
          activeTopLayer === 'studio' || draggingBar ? 'z-[45]' : 'z-[18]'
        } flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 backdrop-blur shadow-md text-xs select-none overflow-visible ${
          dockSide ? 'p-2' : 'px-2.5 py-1.5 w-max'
        } ${
          draggingBar
            ? 'shadow-xl ring-2 ring-[var(--ui-accent)]/25'
            : 'transition-[left,top,max-width,padding,border-radius,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
        }`}
      >
        <div
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            e.stopPropagation();
            setActiveTopLayer('studio');
            lastDragClientRef.current = { x: e.clientX, y: e.clientY };
            const rect = toolbarRef.current?.getBoundingClientRect();
            const parentRect = boardRef.current?.getBoundingClientRect();
            const currentLeft =
              barPos.left !== null
                ? barPos.left
                : rect && parentRect
                ? Math.max(8, rect.left - parentRect.left)
                : 120;
            setDraggingBar({
              startX: e.clientX,
              startY: e.clientY,
              origLeft: currentLeft,
              origTop: barPos.top,
              barW: rect?.width ?? 420,
              barH: rect?.height ?? 42,
            });
          }}
          title="按住拖动到任意位置；贴靠左右边缘自动折叠为方形面板"
          className={`cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 touch-none ${
            dockSide
              ? 'flex items-center justify-between w-full px-1 pb-1 border-b border-slate-200/70 dark:border-slate-700/70'
              : 'p-0.5'
          }`}
        >
          <span className="inline-flex items-center gap-1">
            <GripVertical className="w-3.5 h-3.5" />
            {dockSide && <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-300">画板工具</span>}
          </span>
          {dockSide && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                setDockSide(null);
                setBarPos({ left: null, top: 104 });
              }}
              title="还原居中横排"
              className="rounded-md px-1.5 py-0.5 text-[10px] font-medium text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-200"
            >
              展开
            </button>
          )}
        </div>

        {/* 5 Aesthetic Themes */}
        <ThemedSelect
          size="xs"
          value={journalTheme}
          prefix={<Layout className="w-3 h-3 text-slate-400 shrink-0" />}
          onChange={(val) => {
            const nextT = val as JournalTheme;
            setJournalTheme(nextT);
            const randV = Math.floor(Math.random() * 5);
            const randP = pickPalette();
            setVariantIdx(randV);
            setPaletteIdx(randP);
            applyBoardLayout(nodesToSections(doc.nodes), nextT, randV, randP);
          }}
          options={JOURNAL_THEMES.map((s) => ({ value: s.id, label: s.label }))}
        />

        {/* 5 Sub-styles per Theme */}
        <ThemedSelect
          size="xs"
          value={String(variantIdx)}
          title="当前主题下的 5 种细分样式"
          onChange={(val) => {
            const v = Number(val);
            setVariantIdx(v);
            applyBoardLayout(nodesToSections(doc.nodes), journalTheme, v, paletteIdx);
          }}
          options={curThemeDef.variants.map((label, i) => ({ value: String(i), label }))}
        />

        {/* Keep / Remove Auto-Generated Layout Doodle Decorations Toggle (NEVER erases user drawings!) */}
        <button
          type="button"
          onClick={() => {
            const next = !showDoodles;
            setShowDoodles(next);
            applyBoardLayout(nodesToSections(doc.nodes), journalTheme, variantIdx, paletteIdx, undefined, next);
          }}
          title={
            showDoodles
              ? '当前：自动排版附带装饰小图案（不影响你自己的手绘笔迹）'
              : '当前：自动排版不含装饰小图案（不影响你自己的手绘笔迹）'
          }
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition whitespace-nowrap ${
            showDoodles
              ? 'bg-[#f4f0e8] dark:bg-slate-700/80 text-[#735c3d] dark:text-slate-200'
              : 'bg-slate-100 dark:bg-slate-700/50 text-slate-500 dark:text-slate-400'
          }`}
        >
          {showDoodles ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
          {showDoodles ? '排版装饰' : '无装饰'}
        </button>

        {/* Replace vs Side-by-Side Compare Toggle (ZERO Overlap!) */}
        <button
          type="button"
          onClick={() => setApplyMode((m) => (m === 'replace' ? 'compare' : 'replace'))}
          title={
            applyMode === 'replace'
              ? '当前：替换模式（切换风格自动清空旧版，绝不重叠）'
              : '当前：并排对比模式（在右侧生成新版方便对比）'
          }
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
            applyMode === 'compare'
              ? 'bg-[#f1eef6] dark:bg-[#2a2636] text-[#63567a] dark:text-[#bfb5d4]'
              : 'bg-slate-100 dark:bg-slate-700/70 text-slate-600 dark:text-slate-300'
          }`}
        >
          {applyMode === 'compare' ? <Columns2 className="w-3 h-3" /> : <Replace className="w-3 h-3" />}
          {applyMode === 'compare' ? '并排对比' : '替换版式'}
        </button>

        {/* Randomize Style & Palette */}
        <button
          type="button"
          onClick={() => handleGenerateFromOutline(true)}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-200/90 dark:bg-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-300/80 dark:hover:bg-slate-600 px-2 py-1 font-medium"
          title="随机切换一种手账样式与配色方案"
        >
          <Shuffle className="w-3 h-3" /> 随机换版
        </button>

        {/* AI Aesthetic Layout Conversion (opens mood & prompt popover, or one-click generate) */}
        <button
          type="button"
          disabled={aiDesigning}
          onClick={() => setAiPopoverOpen((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-700 dark:hover:bg-slate-200 px-2.5 py-1 font-medium disabled:opacity-50"
          title="选择视觉风格或输入想要的感觉，由 AI 设计排版并加入手绘点缀"
        >
          {aiDesigning ? <Loader2 className="size-3.5 animate-spin" /> : <Wand2 className="size-3.5" />}
          AI 转画板
        </button>

        <button
          type="button"
          onClick={() => fitAndTidy(apiRef.current?.getSceneElements?.() ?? [], mediaItems)}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-700/70 text-slate-600 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 px-2 py-1 text-[11px] font-medium"
          title="自动缩放画板，并把图片/视频/音乐整齐排到右侧，互不遮挡"
        >
          <LayoutGrid className="w-3 h-3" /> 整理媒体
        </button>

        <button
          type="button"
          onClick={() => setEmbedPickerOpen((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-700/70 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 px-2 py-1 font-medium"
        >
          <Film className="w-3.5 h-3.5" /> 嵌入媒体
        </button>

        <button
          type="button"
          onClick={handleClearCanvas}
          className="p-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/50 text-slate-400 hover:text-red-600"
          title="清空画板"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* AI Aesthetic Design Popover */}
      {aiPopoverOpen && (
        <div
          style={
            barPos.left === null
              ? { left: '50%', transform: 'translateX(-50%)', top: barPos.top + 46 }
              : { left: barPos.left, top: barPos.top + 46 }
          }
          className="absolute z-40 w-88 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-xl text-xs space-y-3 animate-pop"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800 dark:text-slate-100">AI 美学设计排版</span>
            <button
              type="button"
              aria-label="关闭 AI 排版弹窗"
              onClick={() => setAiPopoverOpen(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="size-4" />
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            内置平面与手账美学提示词，自动搭配手绘小元素点缀。可直接点击生成，或选择/输入你想要的感觉：
          </p>
          <div className="flex flex-wrap gap-1.5">
            {AI_BOARD_MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setAiMoodId((cur) => (cur === m.id ? '' : m.id))}
                className={`rounded-lg px-2.5 py-1 text-[11px] border transition ${
                  aiMoodId === m.id
                    ? 'border-slate-800 dark:border-slate-200 bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 font-medium'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            value={aiCustomPrompt}
            onChange={(e) => setAiCustomPrompt(e.target.value)}
            placeholder="可选：描述想要的感觉，例如「清爽夏日海风感、多画点星星和小花、重点卡片突出」..."
            className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-slate-400"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => void handleAIDesignBoard('')}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              直接自由设计
            </button>
            <button
              type="button"
              onClick={() => void handleAIDesignBoard()}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent)] text-white px-3.5 py-1.5 font-semibold hover:brightness-95 transition"
            >
              <CloverAIIcon className="size-3.5" /> 生成美学画板
            </button>
          </div>
        </div>
      )}

      {/* Embed Media Popover */}
      {embedPickerOpen && (
        <div
          style={
            barPos.left === null
              ? { left: '50%', transform: 'translateX(-50%)', top: barPos.top + 46 }
              : { left: barPos.left, top: barPos.top + 46 }
          }
          className="absolute z-40 w-80 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 shadow-2xl text-xs space-y-3 animate-pop"
        >
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-800 dark:text-slate-100">在自由画板嵌入多媒体</span>
            <button type="button" onClick={() => setEmbedPickerOpen(false)} className="text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'bilibili', label: '哔哩哔哩视频', icon: Tv, cls: 'text-pink-500' },
                { id: 'netease-music', label: '网易云音乐', icon: Music, cls: 'text-red-500' },
                { id: 'youtube', label: 'YouTube 视频', icon: Video, cls: 'text-red-600' },
                { id: 'iframe', label: '网页嵌入', icon: Globe, cls: 'text-indigo-500' },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEmbedType(opt.id)}
                  className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-medium ${
                    embedType === opt.id
                      ? 'border-slate-400 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${opt.cls}`} /> {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <input
              autoFocus
              value={embedUrl}
              onChange={(e) => setEmbedUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && embedUrl.trim()) addMediaCard(embedUrl.trim(), embedType);
              }}
              placeholder="粘贴 B站/网易云/YouTube/网页链接..."
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 outline-none"
            />
            <button
              type="button"
              onClick={() => embedUrl.trim() && addMediaCard(embedUrl.trim(), embedType)}
              className="rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white px-3 py-1.5 font-semibold"
            >
              添加
            </button>
          </div>

          {window.electronAPI?.pickMedia && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <button
                type="button"
                onClick={() => handlePickLocalMedia('video')}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Video className="w-3.5 h-3.5 text-blue-500" /> 本地视频
              </button>
              <button
                type="button"
                onClick={() => handlePickLocalMedia('audio')}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Music className="w-3.5 h-3.5 text-emerald-500" /> 本地音乐
              </button>
            </div>
          )}
        </div>
      )}

      {/* Draggable & Resizable Embedded Media Cards (images & videos freely move & scale!) */}
      {mediaItems.map((item) => {
        const isImage =
          item.url.startsWith('data:image/') ||
          /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?|$)/i.test(item.url);
        const isBound = Boolean(item.canvasBound);
        const screenLeft = isBound ? (item.x + viewport.scrollX) * viewport.zoom : item.x;
        const screenTop = isBound ? (item.y + viewport.scrollY) * viewport.zoom : item.y;
        const screenW = Math.max(80, isBound ? item.width * viewport.zoom : item.width);
        const screenH = Math.max(60, isBound ? item.height * viewport.zoom : item.height);
        const isDraggingThis = dragItem?.id === item.id;
        const scaleMediaBy = (factor: number) => {
          const next = mediaItems.map((m) =>
            m.id === item.id
              ? {
                  ...m,
                  width: Math.max(120, Math.round(m.width * factor)),
                  height: Math.max(80, Math.round(m.height * factor)),
                }
              : m
          );
          updateDocumentWhiteboardMedia(doc.id, next);
        };
        const startMove = (e: React.MouseEvent) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.stopPropagation();
          setDragItem({
            id: item.id,
            mode: 'move',
            startX: e.clientX,
            startY: e.clientY,
            origX: item.x,
            origY: item.y,
            origW: item.width,
            origH: item.height,
          });
        };
        const startResize = (e: React.MouseEvent) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.stopPropagation();
          setDragItem({
            id: item.id,
            mode: 'resize',
            startX: e.clientX,
            startY: e.clientY,
            origX: item.x,
            origY: item.y,
            origW: item.width,
            origH: item.height,
          });
        };
        return (
          <div
            key={item.id}
            style={{ left: screenLeft, top: screenTop, width: screenW, height: screenH }}
            className={`group/mcard absolute ${
              isDraggingThis ? 'z-[22] ring-2 ring-slate-500/60' : 'z-[15]'
            } flex flex-col rounded-2xl border-2 border-white dark:border-slate-600 bg-white dark:bg-slate-900 shadow-[0_8px_24px_rgba(15,23,42,0.14)] ring-1 ring-slate-200 dark:ring-slate-700 overflow-hidden`}
          >
            <div
              onMouseDown={startMove}
              className="h-7 shrink-0 px-2 flex items-center justify-between bg-slate-100/95 dark:bg-slate-800 cursor-grab active:cursor-grabbing select-none"
            >
              <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <GripHorizontal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{item.title || (isImage ? '图片' : '嵌入式媒体')}</span>
              </div>
              <div className="flex items-center gap-0.5 shrink-0" onMouseDown={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => scaleMediaBy(0.85)}
                  title="缩小"
                  className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700"
                >
                  <ZoomOut className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => scaleMediaBy(1.18)}
                  title="放大"
                  className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700"
                >
                  <ZoomIn className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateDocumentWhiteboardMedia(
                      doc.id,
                      mediaItems.filter((x) => x.id !== item.id)
                    )
                  }
                  title="移除"
                  className="p-0.5 rounded hover:bg-red-100 text-slate-400 hover:text-red-500"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {isImage ? (
              <div
                onMouseDown={startMove}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  window.dispatchEvent(new CustomEvent('suiji:preview-image', { detail: item.url }));
                }}
                title="拖动移动 · 双击放大预览 · 拖拽右下角缩放"
                className="flex-1 min-h-0 p-1.5 bg-slate-50/70 dark:bg-slate-950 flex items-center justify-center cursor-grab active:cursor-grabbing select-none"
              >
                <img
                  src={item.url}
                  alt={item.title}
                  draggable={false}
                  className="w-full h-full object-contain rounded-lg pointer-events-none"
                />
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-hidden [&>div]:my-0 [&>div]:border-0 [&>div]:rounded-none [&>div]:h-full [&_iframe]:!h-full">
                <MediaEmbedCard embed={item} compact />
              </div>
            )}

            <div
              onMouseDown={startResize}
              title="拖拽自由放大缩小"
              className="absolute right-0 bottom-0 w-5 h-5 cursor-nwse-resize flex items-end justify-end p-0.5 opacity-70 hover:opacity-100"
            >
              <svg viewBox="0 0 12 12" className="w-3 h-3 text-slate-400">
                <path d="M11 3L3 11M11 7L7 11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        );
      })}

      {/* Excalidraw Canvas (Chinese Locale + Custom Chinese MainMenu!) */}
      <div className="h-full w-full">
        <Excalidraw
          key={doc.id}
          excalidrawAPI={(api) => {
            apiRef.current = api;
          }}
          langCode="zh-CN"
          theme={theme}
          initialData={{
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            elements: (doc.whiteboard?.elements as any) ?? [],
            appState: {
              ...(doc.whiteboard?.appState ?? {}),
              collaborators: new Map(),
            },
          }}
          onChange={handleChange}
          UIOptions={{
            canvasActions: {
              loadScene: true,
              saveToActiveFile: false,
              export: { saveFileToDisk: true },
            },
          }}
        >
          <MainMenu>
            <MainMenu.Item onSelect={() => handleGenerateFromOutline(true)} icon={<CloverAIIcon className="w-4 h-4 text-[var(--ui-accent)]" />}>
              随机生成美学手账版式
            </MainMenu.Item>
            <MainMenu.Item onSelect={() => void handleAIDesignBoard()} icon={<Wand2 className="w-4 h-4 text-[var(--ui-accent)]" />}>
              AI 美学排版转换
            </MainMenu.Item>
            <MainMenu.Separator />
            <MainMenu.DefaultItems.LoadScene />
            <MainMenu.DefaultItems.Export />
            <MainMenu.DefaultItems.SaveAsImage />
            <MainMenu.Item onSelect={() => void handleClearCanvas()} icon={<Trash2 className="w-4 h-4" />}>
              清空当前画板
            </MainMenu.Item>
            <MainMenu.Separator />
            <MainMenu.DefaultItems.ChangeCanvasBackground />
          </MainMenu>
        </Excalidraw>
      </div>

      {/* Real-Media Textured Canvas Brush Overlay — Portaled INSIDE .excalidraw at z-index 3 so ALL UI sits strictly above drawings */}
      {excalidrawHost
        ? createPortal(
            <WhiteboardBrushCanvas
              strokes={artisticStrokes}
              onChangeStrokes={(next) => updateDocumentWhiteboardStrokes(doc.id, next)}
              activeBrush={activeBrush}
              eraserMode={eraserMode}
              color={brushColor}
              size={brushSize}
              opacity={brushOpacity / 100}
              viewport={viewport}
              theme={theme}
            />,
            excalidrawHost
          )
        : null}

      {/* Left-Side Floating Brush Size, Opacity, Color & 3-Mode Eraser Studio Panel */}
      {activeBrush !== 'selection' && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 z-30 w-48 rounded-2xl border border-slate-200/95 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-3.5 shadow-xl text-xs space-y-3 select-none"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-700 dark:text-slate-100 whitespace-nowrap">
              {WHITEBOARD_BRUSHES.find((b) => b.id === activeBrush)?.label ?? '画笔'}设置
            </span>
            <div className="size-7 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
              <span
                className="rounded-full transition-all"
                style={{
                  width: Math.max(4, Math.min(22, brushSize * 0.45)),
                  height: Math.max(4, Math.min(22, brushSize * 0.45)),
                  backgroundColor: activeBrush === 'eraser' ? '#ef4444' : brushColor,
                  opacity:
                    activeBrush === 'eraser'
                      ? eraserMode === 'soft'
                        ? 0.45
                        : 0.75
                      : brushOpacity / 100,
                  filter: activeBrush === 'eraser' && eraserMode === 'soft' ? 'blur(1.5px)' : undefined,
                }}
              />
            </div>
          </div>

          {activeBrush === 'eraser' && (
            <div className="space-y-1">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">橡皮模式</div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'soft', label: '柔橡皮' },
                    { id: 'hard', label: '硬橡皮' },
                    { id: 'stroke', label: '整笔擦' },
                  ] as const
                ).map((em) => (
                  <button
                    key={em.id}
                    type="button"
                    onClick={() => setEraserMode(em.id)}
                    className={`rounded-lg py-1 text-[11px] font-medium border transition whitespace-nowrap ${
                      eraserMode === em.id
                        ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {em.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>{activeBrush === 'eraser' ? '橡皮大小' : '笔刷大小'}</span>
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{brushSize}px</span>
            </div>
            <input
              type="range"
              min={activeBrush === 'eraser' ? 4 : 1}
              max={activeBrush === 'eraser' ? 80 : 60}
              step={1}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-full accent-[var(--ui-accent)] cursor-pointer"
            />
          </div>

          {(activeBrush !== 'eraser' || eraserMode === 'soft') && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>{activeBrush === 'eraser' ? '柔化力度' : '透明度'}</span>
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{brushOpacity}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                step={1}
                value={brushOpacity}
                onChange={(e) => setBrushOpacity(Number(e.target.value))}
                className="w-full accent-[var(--ui-accent)] cursor-pointer"
              />
            </div>
          )}

          {activeBrush !== 'eraser' && (
            <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1.5 cursor-pointer hover:border-[var(--ui-accent)] transition">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">自定义颜色</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="font-mono text-[10px] text-slate-400 uppercase">{brushColor}</span>
                <span
                  className="size-4 rounded-full border border-black/15 shadow-2xs"
                  style={{ backgroundColor: brushColor }}
                />
              </span>
              <input
                type="color"
                value={brushColor}
                onChange={(e) => setBrushColor(e.target.value)}
                className="sr-only"
              />
            </label>
          )}

          {artisticStrokes.length > 0 && (
            <button
              type="button"
              onClick={() => updateDocumentWhiteboardStrokes(doc.id, artisticStrokes.slice(0, -1))}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            >
              <Undo2 className="size-3.5" /> 撤回上一笔
            </button>
          )}
        </div>
      )}

      {/* Bottom Floating Chinese Drawing Brush & Eraser Dock (only shown when Freedraw/Eraser tool or artistic brush is active!) */}
      {(excalidrawTool === 'freedraw' ||
        excalidrawTool === 'eraser' ||
        activeBrush !== 'selection') && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-slate-200/95 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-3 py-1.5 shadow-xl max-w-[95%] animate-pop"
        >
        <div className="flex items-center gap-0.5 flex-nowrap">
          {WHITEBOARD_BRUSHES.map((b) => {
            const isActive = activeBrush === b.id;
            const Icon =
              b.id === 'selection'
                ? MousePointer2
                : b.id === 'pencil'
                  ? Pencil
                  : b.id === 'pen'
                    ? PenTool
                    : b.id === 'highlighter'
                      ? Highlighter
                      : b.id === 'eraser'
                        ? Eraser
                        : Paintbrush;
            return (
              <button
                key={b.id}
                type="button"
                title={b.desc}
                onClick={() => selectBrush(b.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent-border)] shadow-2xs'
                    : 'border border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{b.label}</span>
              </button>
            );
          })}
        </div>

        {activeBrush !== 'selection' && activeBrush !== 'eraser' && (
          <>
            <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />
            <div className="flex items-center gap-1 shrink-0">
              {DRAW_QUICK_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  title={c.label}
                  onClick={() => setBrushColor(c.hex)}
                  className={`size-4 rounded-full border transition shrink-0 ${
                    brushColor.toLowerCase() === c.hex.toLowerCase()
                      ? 'ring-2 ring-[var(--ui-accent)] ring-offset-1 scale-110 border-white'
                      : 'border-black/15 hover:scale-110'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
              <label
                title="自定义画笔颜色"
                className="inline-flex items-center justify-center size-5 rounded-full border border-dashed border-slate-300 dark:border-slate-600 text-[10px] text-slate-500 hover:border-[var(--ui-accent)] cursor-pointer ml-0.5 shrink-0"
              >
                +
                <input
                  type="color"
                  value={brushColor}
                  onChange={(e) => setBrushColor(e.target.value)}
                  className="sr-only"
                />
              </label>
            </div>
            <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />
            <div className="flex items-center gap-0.5 shrink-0">
              {(
                [
                  { label: '细', w: 5 },
                  { label: '中', w: 14 },
                  { label: '粗', w: 28 },
                ] as const
              ).map((sz) => (
                <button
                  key={sz.w}
                  type="button"
                  onClick={() => setBrushSize(sz.w)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-medium transition whitespace-nowrap ${
                    Math.abs(brushSize - sz.w) <= 2
                      ? 'bg-[var(--ui-accent)] text-white'
                      : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      )}
    </div>
  );
};
