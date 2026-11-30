import { TagColor } from '../types';

export interface AestheticColorOption {
  id: TagColor;
  label: string;
  hex: string; // Low-saturation Morandi accent
  folderFill: string;
  lightBg: string;
  lightText: string;
  darkBg: string;
  darkText: string;
}

/**
 * Curated low-saturation Morandi / Japanese stationery palette
 * Calm, refined contrast in both light and dark modes.
 */
export const MORANDI_TAG_COLORS: AestheticColorOption[] = [
  {
    id: 'none',
    label: '默认雾灰',
    hex: '#949ca6',
    folderFill: '#8b95a2',
    lightBg: '',
    lightText: '',
    darkBg: '',
    darkText: '',
  },
  {
    id: 'red',
    label: '陶土玫瑰',
    hex: '#c48686',
    folderFill: '#c48686',
    lightBg: '#f6ebeb',
    lightText: '#7d4646',
    darkBg: 'rgba(196, 134, 134, 0.16)',
    darkText: '#ddb0b0',
  },
  {
    id: 'orange',
    label: '暖杏陶橘',
    hex: '#cc9d7a',
    folderFill: '#cc9d7a',
    lightBg: '#f7efe8',
    lightText: '#7f5436',
    darkBg: 'rgba(204, 157, 122, 0.16)',
    darkText: '#e1bfa5',
  },
  {
    id: 'yellow',
    label: '麦穗浅金',
    hex: '#cbb474',
    folderFill: '#cbb474',
    lightBg: '#f6f2e4',
    lightText: '#786532',
    darkBg: 'rgba(203, 180, 116, 0.16)',
    darkText: '#e0cfa0',
  },
  {
    id: 'green',
    label: '鼠尾草绿',
    hex: '#7fa68f',
    folderFill: '#7fa68f',
    lightBg: '#eaf2ed',
    lightText: '#3e644e',
    darkBg: 'rgba(127, 166, 143, 0.16)',
    darkText: '#a8cab6',
  },
  {
    id: 'blue',
    label: '雾霾浅蓝',
    hex: '#7b97b4',
    folderFill: '#7b97b4',
    lightBg: '#eaf0f6',
    lightText: '#3e5975',
    darkBg: 'rgba(123, 151, 180, 0.16)',
    darkText: '#aac1d8',
  },
  {
    id: 'purple',
    label: '烟熏香芋',
    hex: '#9a8ab3',
    folderFill: '#9a8ab3',
    lightBg: '#f0edf6',
    lightText: '#584972',
    darkBg: 'rgba(154, 138, 179, 0.16)',
    darkText: '#c3b6d8',
  },
  {
    id: 'gray',
    label: '暖岩燕麦',
    hex: '#a39d94',
    folderFill: '#a39d94',
    lightBg: '#f2f0ec',
    lightText: '#5f5950',
    darkBg: 'rgba(163, 157, 148, 0.18)',
    darkText: '#cbc5bc',
  },
];

export type TagColorSchemeId = 'morandi' | 'apple' | 'japanese' | 'editorial';

export interface TagColorScheme {
  id: TagColorSchemeId;
  label: string;
  desc: string;
  colors: AestheticColorOption[];
}

export const TAG_COLOR_SCHEMES: TagColorScheme[] = [
  {
    id: 'morandi',
    label: '莫兰迪低饱和',
    desc: '柔和耐看',
    colors: MORANDI_TAG_COLORS,
  },
  {
    id: 'apple',
    label: '苹果原生鲜明',
    desc: '高辨识度',
    colors: [
      { id: 'none', label: '默认灰', hex: '#8e8e93', folderFill: '#8e8e93', lightBg: '', lightText: '', darkBg: '', darkText: '' },
      { id: 'red', label: '系统红', hex: '#ff3b30', folderFill: '#ff3b30', lightBg: '#ffebe9', lightText: '#b42318', darkBg: 'rgba(255,59,48,0.18)', darkText: '#ff8a80' },
      { id: 'orange', label: '活力橙', hex: '#ff9500', folderFill: '#ff9500', lightBg: '#fff3e0', lightText: '#b25e00', darkBg: 'rgba(255,149,0,0.18)', darkText: '#ffc166' },
      { id: 'yellow', label: '明快黄', hex: '#e6b400', folderFill: '#f5c211', lightBg: '#fef9e3', lightText: '#8c6900', darkBg: 'rgba(245,194,17,0.18)', darkText: '#ffe066' },
      { id: 'green', label: '原生绿', hex: '#34c759', folderFill: '#34c759', lightBg: '#e8f9ed', lightText: '#197a33', darkBg: 'rgba(52,199,89,0.18)', darkText: '#7ae896' },
      { id: 'blue', label: '原生蓝', hex: '#007aff', folderFill: '#007aff', lightBg: '#e8f2ff', lightText: '#0051b3', darkBg: 'rgba(0,122,255,0.2)', darkText: '#6bb3ff' },
      { id: 'purple', label: '原生紫', hex: '#af52de', folderFill: '#af52de', lightBg: '#f6ebfc', lightText: '#7529a1', darkBg: 'rgba(175,82,222,0.2)', darkText: '#d699f5' },
      { id: 'gray', label: '深空灰', hex: '#636366', folderFill: '#636366', lightBg: '#f0f0f2', lightText: '#3a3a3c', darkBg: 'rgba(142,142,147,0.2)', darkText: '#d1d1d6' },
    ],
  },
  {
    id: 'japanese',
    label: '日系手账马卡龙',
    desc: '清透柔和',
    colors: [
      { id: 'none', label: '云朵灰', hex: '#a0a6b0', folderFill: '#a0a6b0', lightBg: '', lightText: '', darkBg: '', darkText: '' },
      { id: 'red', label: '樱花粉', hex: '#eb96aa', folderFill: '#eb96aa', lightBg: '#fdf0f3', lightText: '#9c435a', darkBg: 'rgba(235,150,170,0.18)', darkText: '#f5bcc9' },
      { id: 'orange', label: '蜜桃杏', hex: '#f0a878', folderFill: '#f0a878', lightBg: '#fef3eb', lightText: '#9c5627', darkBg: 'rgba(240,168,120,0.18)', darkText: '#f7c8a6' },
      { id: 'yellow', label: '奶油黄', hex: '#e8cb74', folderFill: '#e8cb74', lightBg: '#fdf8e8', lightText: '#8c6f1d', darkBg: 'rgba(232,203,116,0.18)', darkText: '#f3dfa1' },
      { id: 'green', label: '薄荷青', hex: '#7cc4a7', folderFill: '#7cc4a7', lightBg: '#ebf8f2', lightText: '#2c7356', darkBg: 'rgba(124,196,167,0.18)', darkText: '#a8deca' },
      { id: 'blue', label: '晴空蓝', hex: '#7eb6e6', folderFill: '#7eb6e6', lightBg: '#edf5fc', lightText: '#2c6291', darkBg: 'rgba(126,182,230,0.18)', darkText: '#acd3f2' },
      { id: 'purple', label: '紫藤雾', hex: '#b39ddb', folderFill: '#b39ddb', lightBg: '#f4f0fb', lightText: '#5e478a', darkBg: 'rgba(179,157,219,0.18)', darkText: '#d1c2eb' },
      { id: 'gray', label: '奶茶米', hex: '#bfa999', folderFill: '#bfa999', lightBg: '#f6f2ef', lightText: '#6e5746', darkBg: 'rgba(191,169,153,0.18)', darkText: '#d9cac0' },
    ],
  },
  {
    id: 'editorial',
    label: '复古杂志墨色',
    desc: '沉稳浓郁',
    colors: [
      { id: 'none', label: '素纸灰', hex: '#7e8287', folderFill: '#7e8287', lightBg: '', lightText: '', darkBg: '', darkText: '' },
      { id: 'red', label: '朱砂印', hex: '#b83b32', folderFill: '#b83b32', lightBg: '#f9eae9', lightText: '#7a201a', darkBg: 'rgba(184,59,50,0.2)', darkText: '#e68c85' },
      { id: 'orange', label: '琥珀棕', hex: '#c26d2d', folderFill: '#c26d2d', lightBg: '#faf0e6', lightText: '#7d4114', darkBg: 'rgba(194,109,45,0.2)', darkText: '#e6a878' },
      { id: 'yellow', label: '姜黄铜', hex: '#b88c28', folderFill: '#b88c28', lightBg: '#f9f3e3', lightText: '#735512', darkBg: 'rgba(184,140,40,0.2)', darkText: '#e0c072' },
      { id: 'green', label: '松柏绿', hex: '#2e6f56', folderFill: '#2e6f56', lightBg: '#e9f3ef', lightText: '#1a4736', darkBg: 'rgba(46,111,86,0.22)', darkText: '#7ec4a8' },
      { id: 'blue', label: '藏青蓝', hex: '#2f537a', folderFill: '#2f537a', lightBg: '#eaf0f6', lightText: '#1c3652', darkBg: 'rgba(47,83,122,0.24)', darkText: '#8ab0d9' },
      { id: 'purple', label: '黛紫墨', hex: '#5f4b8b', folderFill: '#5f4b8b', lightBg: '#f0edf6', lightText: '#3b2d5c', darkBg: 'rgba(95,75,139,0.22)', darkText: '#b09ed6' },
      { id: 'gray', label: '玄墨灰', hex: '#4a4e54', folderFill: '#4a4e54', lightBg: '#ededee', lightText: '#2c2f33', darkBg: 'rgba(120,126,135,0.22)', darkText: '#c4c8cf' },
    ],
  },
];

let activeTagColorSchemeId: TagColorSchemeId = 'morandi';
let activeUiSaturation = 100;

export function setActiveUiSaturation(pct?: number): void {
  if (typeof pct === 'number' && Number.isFinite(pct)) {
    activeUiSaturation = Math.max(50, Math.min(180, Math.round(pct)));
  } else {
    activeUiSaturation = 100;
  }
}

export function getActiveUiSaturation(): number {
  return activeUiSaturation;
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h, s, l };
}

function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, h) * 255),
    b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Adjusts saturation of any #hex / rgb() / rgba() color string in HSL space.
 * Pure neutrals (s < 0.03, e.g. pure black/white/gray) remain strictly neutral.
 */
export function adjustColorSaturation(colorStr: string, saturationPct = activeUiSaturation): string {
  if (!colorStr || saturationPct === 100) return colorStr;
  const clamped = Math.max(50, Math.min(180, saturationPct));
  const factor = clamped / 100;

  const transformRgb = (r: number, g: number, b: number) => {
    const { h, s, l } = rgbToHsl(r, g, b);
    if (s < 0.03) return { r, g, b };
    // When boosting (>100%), add a gentle vibrancy lift so muted Morandi hues bloom clearly
    const nextS =
      factor > 1
        ? Math.min(0.96, s * factor + (factor - 1) * 0.2 * Math.min(1, s / 0.15))
        : Math.max(0, s * factor);
    return hslToRgb(h, nextS, l);
  };

  const trimmed = colorStr.trim();
  if (trimmed.startsWith('#')) {
    const rgb = hexToRgb(trimmed);
    if (!rgb) return colorStr;
    const out = transformRgb(rgb.r, rgb.g, rgb.b);
    return rgbToHex(out.r, out.g, out.b);
  }

  const rgbaMatch = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([0-9.]+)\s*)?\)$/i);
  if (rgbaMatch) {
    const out = transformRgb(Number(rgbaMatch[1]), Number(rgbaMatch[2]), Number(rgbaMatch[3]));
    if (rgbaMatch[4] !== undefined) {
      return `rgba(${out.r}, ${out.g}, ${out.b}, ${rgbaMatch[4]})`;
    }
    return `rgb(${out.r}, ${out.g}, ${out.b})`;
  }

  return colorStr;
}

let activeCustomTagColors: Partial<Record<Exclude<TagColor, 'none'>, string>> | undefined = undefined;

export function setActiveCustomTagColors(
  custom?: Partial<Record<Exclude<TagColor, 'none'>, string>>
): void {
  activeCustomTagColors = custom;
}

export function setActiveTagColorScheme(scheme?: string): void {
  if (scheme === 'apple' || scheme === 'japanese' || scheme === 'editorial' || scheme === 'morandi') {
    activeTagColorSchemeId = scheme;
  } else {
    activeTagColorSchemeId = 'morandi';
  }
}

export function getTagColorsForScheme(scheme?: string, saturationPct = activeUiSaturation): AestheticColorOption[] {
  const id = (scheme as TagColorSchemeId) || activeTagColorSchemeId;
  const base = TAG_COLOR_SCHEMES.find((s) => s.id === id)?.colors ?? MORANDI_TAG_COLORS;
  return base.map((c) => {
    if (c.id === 'none') return c;
    const customHex = activeCustomTagColors?.[c.id];
    let item = c;
    if (customHex && /^#[0-9a-f]{6}$/i.test(customHex)) {
      const rgb = hexToRgb(customHex);
      if (rgb) {
        item = {
          ...c,
          hex: customHex,
          folderFill: customHex,
          lightBg: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.14)`,
          lightText: `rgb(${Math.max(25, Math.round(rgb.r * 0.55))}, ${Math.max(25, Math.round(rgb.g * 0.55))}, ${Math.max(25, Math.round(rgb.b * 0.55))})`,
          darkBg: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.22)`,
          darkText: `rgb(${Math.min(255, Math.round(rgb.r * 0.55 + 120))}, ${Math.min(255, Math.round(rgb.g * 0.55 + 120))}, ${Math.min(255, Math.round(rgb.b * 0.55 + 120))})`,
        };
      }
    }
    if (saturationPct === 100) return item;
    return {
      ...item,
      hex: adjustColorSaturation(item.hex, saturationPct),
      folderFill: adjustColorSaturation(item.folderFill, saturationPct),
      lightBg: adjustColorSaturation(item.lightBg, saturationPct),
      lightText: adjustColorSaturation(item.lightText, saturationPct),
      darkBg: adjustColorSaturation(item.darkBg, saturationPct),
      darkText: adjustColorSaturation(item.darkText, saturationPct),
    };
  });
}

export function getTagSchemeLabel(scheme?: string): string {
  const id = (scheme as TagColorSchemeId) || activeTagColorSchemeId;
  return TAG_COLOR_SCHEMES.find((s) => s.id === id)?.label ?? '莫兰迪低饱和';
}

export const MORANDI_KANBAN_SWATCHES = [
  '#8c99a8', // 雾岩蓝灰
  '#7b97b4', // 雾霾蓝
  '#7fa68f', // 鼠尾草绿
  '#cbb474', // 麦穗浅金
  '#cc9d7a', // 暖杏陶橘
  '#c48686', // 陶土玫瑰
  '#9a8ab3', // 烟熏香芋
  '#a39d94', // 燕麦暖灰
  '#6d9ea3', // 青瓷蓝绿
  '#b5889c', // 干枯玫瑰粉
];

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) ? null : { r, g, b };
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) ? null : { r, g, b };
  }
  return null;
}

export function resolveTagVisual(
  colorTag?: TagColor,
  customColor?: string,
  isDark = false
): {
  hasColor: boolean;
  hex: string;
  folderFill: string;
  bg?: string;
  text?: string;
} {
  if (customColor && customColor.startsWith('#')) {
    const rgb = hexToRgb(customColor);
    if (rgb) {
      return {
        hasColor: true,
        hex: customColor,
        folderFill: customColor,
        bg: isDark
          ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.18)`
          : `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.13)`,
        text: isDark
          ? `rgb(${Math.min(255, Math.round(rgb.r * 0.55 + 120))}, ${Math.min(255, Math.round(rgb.g * 0.55 + 120))}, ${Math.min(255, Math.round(rgb.b * 0.55 + 120))})`
          : `rgb(${Math.max(25, Math.round(rgb.r * 0.55))}, ${Math.max(25, Math.round(rgb.g * 0.55))}, ${Math.max(25, Math.round(rgb.b * 0.55))})`,
      };
    }
  }
  const activeColors = getTagColorsForScheme();
  const opt = activeColors.find((c) => c.id === colorTag) ?? activeColors[0];
  if (opt.id === 'none') {
    return { hasColor: false, hex: opt.hex, folderFill: opt.folderFill };
  }
  return {
    hasColor: true,
    hex: opt.hex,
    folderFill: opt.folderFill,
    bg: isDark ? opt.darkBg : opt.lightBg,
    text: isDark ? opt.darkText : opt.lightText,
  };
}

export interface UiThemePalette {
  id: string;
  label: string;
  tag: string;
  accent: string; // Primary
  secondary: string;
  tertiary: string;
  neutral: string;
  danger: string;
  softLight: string;
  hoverLight: string;
  borderLight: string;
  textLight: string;
  softDark: string;
  hoverDark: string;
  borderDark: string;
  textDark: string;
  swatches: [string, string, string];
  recommendedSurface?: string;
}

export const UI_THEME_PALETTES: UiThemePalette[] = [
  {
    id: 'apple-editorial',
    label: '极简黑白',
    tag: '杂志高对比',
    accent: '#111111',
    secondary: '#666666',
    tertiary: '#121110',
    neutral: '#797676',
    danger: '#d92d20',
    softLight: '#f3f3f4',
    hoverLight: '#e8e8ea',
    borderLight: '#d4d4d8',
    textLight: '#111111',
    softDark: 'rgba(245, 245, 247, 0.14)',
    hoverDark: 'rgba(245, 245, 247, 0.22)',
    borderDark: 'rgba(245, 245, 247, 0.28)',
    textDark: '#f5f5f7',
    swatches: ['#111111', '#666666', '#e8e8ea'],
    recommendedSurface: 'pure-white',
  },
  {
    id: 'apple-macos',
    label: '苹果蔚蓝',
    tag: '原生清爽',
    accent: '#0071e3',
    secondary: '#515154',
    tertiary: '#1d1d1f',
    neutral: '#86868b',
    danger: '#ff3b30',
    softLight: '#edf5ff',
    hoverLight: '#dbeafe',
    borderLight: '#bdd9fd',
    textLight: '#005bb5',
    softDark: 'rgba(41, 151, 255, 0.2)',
    hoverDark: 'rgba(41, 151, 255, 0.3)',
    borderDark: 'rgba(41, 151, 255, 0.36)',
    textDark: '#64b5ff',
    swatches: ['#0071e3', '#515154', '#edf5ff'],
    recommendedSurface: 'pure-white',
  },
  {
    id: 'warm-editorial',
    label: '暖纸书房',
    tag: '温润书卷',
    accent: '#c96442',
    secondary: '#6e665c',
    tertiary: '#262420',
    neutral: '#8c857b',
    danger: '#c83e37',
    softLight: '#fbf0eb',
    hoverLight: '#f6e1d7',
    borderLight: '#eccab9',
    textLight: '#964428',
    softDark: 'rgba(201, 100, 66, 0.2)',
    hoverDark: 'rgba(201, 100, 66, 0.3)',
    borderDark: 'rgba(222, 130, 98, 0.36)',
    textDark: '#eba489',
    swatches: ['#c96442', '#6e665c', '#faf7f2'],
    recommendedSurface: 'warm-paper',
  },
  {
    id: 'linear-indigo',
    label: '极客靛蓝',
    tag: '现代工作室',
    accent: '#5e6ad2',
    secondary: '#5c6370',
    tertiary: '#1b1f2a',
    neutral: '#8a92a6',
    danger: '#e5484d',
    softLight: '#f0f1fc',
    hoverLight: '#e2e5fa',
    borderLight: '#cbd0f5',
    textLight: '#434eb0',
    softDark: 'rgba(94, 106, 210, 0.22)',
    hoverDark: 'rgba(94, 106, 210, 0.32)',
    borderDark: 'rgba(130, 141, 232, 0.38)',
    textDark: '#a9b1f2',
    swatches: ['#5e6ad2', '#1b1f2a', '#f0f1fc'],
    recommendedSurface: 'mist-blue',
  },
  {
    id: 'matcha-forest',
    label: '京都抹茶',
    tag: '自然护眼',
    accent: '#2e6f56',
    secondary: '#5c6f66',
    tertiary: '#1b2e26',
    neutral: '#7d8c85',
    danger: '#c94a4a',
    softLight: '#ebf4f0',
    hoverLight: '#daeae3',
    borderLight: '#bfdacf',
    textLight: '#1f523f',
    softDark: 'rgba(46, 111, 86, 0.24)',
    hoverDark: 'rgba(46, 111, 86, 0.34)',
    borderDark: 'rgba(92, 163, 135, 0.38)',
    textDark: '#8fd0b6',
    swatches: ['#2e6f56', '#5c6f66', '#ebf4f0'],
    recommendedSurface: 'eye-sage',
  },
  {
    id: 'morandi-slate',
    label: '雾岩灰蓝',
    tag: '低饱和默认',
    accent: '#637d96',
    secondary: '#646a73',
    tertiary: '#272b33',
    neutral: '#8f959e',
    danger: '#ba5a55',
    softLight: '#eef3f7',
    hoverLight: '#e2ebf3',
    borderLight: '#d4e0eb',
    textLight: '#3f5870',
    softDark: 'rgba(99, 125, 150, 0.2)',
    hoverDark: 'rgba(99, 125, 150, 0.3)',
    borderDark: 'rgba(130, 158, 184, 0.32)',
    textDark: '#b4c9dd',
    swatches: ['#637d96', '#d4e0eb', '#eef3f7'],
  },
  {
    id: 'sage-mist',
    label: '鼠尾草青',
    tag: '低饱和高明',
    accent: '#658c76',
    secondary: '#64706a',
    tertiary: '#25302b',
    neutral: '#8d9993',
    danger: '#ba5a55',
    softLight: '#edf4f0',
    hoverLight: '#dfece5',
    borderLight: '#cfe0d6',
    textLight: '#3c5f4c',
    softDark: 'rgba(101, 140, 118, 0.2)',
    hoverDark: 'rgba(101, 140, 118, 0.3)',
    borderDark: 'rgba(136, 176, 153, 0.32)',
    textDark: '#b1d0be',
    swatches: ['#658c76', '#cfe0d6', '#edf4f0'],
  },
  {
    id: 'oat-terracotta',
    label: '暖陶燕麦',
    tag: '低饱和暖调',
    accent: '#ad8266',
    secondary: '#736a63',
    tertiary: '#2e2925',
    neutral: '#9a918a',
    danger: '#ba5a55',
    softLight: '#f7f1ec',
    hoverLight: '#efe5dc',
    borderLight: '#e4d4c7',
    textLight: '#734f38',
    softDark: 'rgba(173, 130, 102, 0.2)',
    hoverDark: 'rgba(173, 130, 102, 0.3)',
    borderDark: 'rgba(204, 162, 134, 0.32)',
    textDark: '#dfc0ab',
    swatches: ['#ad8266', '#e4d4c7', '#f7f1ec'],
  },
  {
    id: 'mist-lilac',
    label: '暮雾丁香',
    tag: '低饱和柔和',
    accent: '#8577a3',
    secondary: '#6a6675',
    tertiary: '#282530',
    neutral: '#94909e',
    danger: '#ba5a55',
    softLight: '#f2f0f7',
    hoverLight: '#e7e2f2',
    borderLight: '#dcd5ec',
    textLight: '#564972',
    softDark: 'rgba(133, 119, 163, 0.2)',
    hoverDark: 'rgba(133, 119, 163, 0.3)',
    borderDark: 'rgba(167, 153, 196, 0.32)',
    textDark: '#cbc1e0',
    swatches: ['#8577a3', '#dcd5ec', '#f2f0f7'],
  },
  {
    id: 'warm-graphite',
    label: '极简石墨',
    tag: '中性极简',
    accent: '#525a66',
    secondary: '#6b7280',
    tertiary: '#1f2937',
    neutral: '#9ca3af',
    danger: '#dc2626',
    softLight: '#f1f3f5',
    hoverLight: '#e6e9ed',
    borderLight: '#d5dae0',
    textLight: '#2f353d',
    softDark: 'rgba(148, 163, 184, 0.16)',
    hoverDark: 'rgba(148, 163, 184, 0.25)',
    borderDark: 'rgba(148, 163, 184, 0.28)',
    textDark: '#d5dbe3',
    swatches: ['#525a66', '#d5dae0', '#f1f3f5'],
  },
  {
    id: 'clear-azure',
    label: '晴空明蓝',
    tag: '清晰明快',
    accent: '#3b82f6',
    secondary: '#64748b',
    tertiary: '#1e293b',
    neutral: '#94a3b8',
    danger: '#ef4444',
    softLight: '#eff6ff',
    hoverLight: '#dbeafe',
    borderLight: '#bfdbfe',
    textLight: '#1d4ed8',
    softDark: 'rgba(59, 130, 246, 0.2)',
    hoverDark: 'rgba(59, 130, 246, 0.3)',
    borderDark: 'rgba(96, 165, 250, 0.34)',
    textDark: '#93c5fd',
    swatches: ['#3b82f6', '#bfdbfe', '#eff6ff'],
  },
  {
    id: 'coral-sunset',
    label: '珊瑚晚霞',
    tag: '明快暖色',
    accent: '#d96b5c',
    secondary: '#786864',
    tertiary: '#2b2220',
    neutral: '#9c8f8b',
    danger: '#d93829',
    softLight: '#fdf2f0',
    hoverLight: '#fae4e0',
    borderLight: '#f3cfc9',
    textLight: '#a64133',
    softDark: 'rgba(217, 107, 92, 0.2)',
    hoverDark: 'rgba(217, 107, 92, 0.3)',
    borderDark: 'rgba(232, 138, 125, 0.34)',
    textDark: '#f2b1a7',
    swatches: ['#d96b5c', '#f3cfc9', '#fdf2f0'],
  },
];

/** Build a 10-step dark-to-light tonal ramp from any hex color (for Design System Spec Cards). */
export function buildTonalRamp(hex: string, steps = 10): string[] {
  const rgb = hexToRgb(hex) ?? { r: 99, g: 125, b: 150 };
  const out: string[] = [];
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    let r: number;
    let g: number;
    let b: number;
    if (t < 0.45) {
      // Darken toward deep ink
      const k = t / 0.45;
      r = Math.round(rgb.r * (0.22 + 0.78 * k));
      g = Math.round(rgb.g * (0.22 + 0.78 * k));
      b = Math.round(rgb.b * (0.22 + 0.78 * k));
    } else {
      // Lighten toward pure white
      const k = (t - 0.45) / 0.55;
      r = Math.round(rgb.r + (250 - rgb.r) * k);
      g = Math.round(rgb.g + (250 - rgb.g) * k);
      b = Math.round(rgb.b + (250 - rgb.b) * k);
    }
    out.push(`rgb(${r}, ${g}, ${b})`);
  }
  return out;
}

export function resolveActivePaletteSpec(
  paletteId: string | undefined,
  customPalette?: { accent: string; secondary?: string; danger?: string; softBg?: string; surfaceBg?: string },
  saturationPct = activeUiSaturation
): {
  label: string;
  tag: string;
  primary: string;
  secondary: string;
  tertiary: string;
  neutral: string;
  danger: string;
} {
  const adj = (hex: string) => adjustColorSaturation(hex, saturationPct);
  if (paletteId === 'custom' && customPalette?.accent) {
    return {
      label: '自定义方案',
      tag: '自由定制',
      primary: adj(customPalette.accent),
      secondary: adj(customPalette.secondary || '#666666'),
      tertiary: adj('#1f2329'),
      neutral: '#8f959e',
      danger: adj(customPalette.danger || '#d92d20'),
    };
  }
  const p = UI_THEME_PALETTES.find((x) => x.id === paletteId) ?? UI_THEME_PALETTES.find((x) => x.id === 'morandi-slate')!;
  return {
    label: p.label,
    tag: p.tag,
    primary: adj(p.accent),
    secondary: adj(p.secondary),
    tertiary: adj(p.tertiary),
    neutral: p.neutral,
    danger: adj(p.danger),
  };
}

export interface UiSurfaceTheme {
  id: string;
  label: string;
  tag: string;
  appBg: string;
  sidebarBg: string;
  chromeBg: string;
}

export const UI_SURFACE_THEMES: UiSurfaceTheme[] = [
  { id: 'pure-white', label: '极简纯白', tag: '默认通透', appBg: '#ffffff', sidebarBg: '#f8f8f9', chromeBg: '#ffffff' },
  { id: 'warm-paper', label: '暖纸米白', tag: '温润书卷', appBg: '#faf7f2', sidebarBg: '#f2ede4', chromeBg: '#f6f2ea' },
  { id: 'eye-sage', label: '护眼青雾', tag: '柔和护眼', appBg: '#f2f6f3', sidebarBg: '#e7efe9', chromeBg: '#edf3ee' },
  { id: 'mist-blue', label: '晨雾微蓝', tag: '清澈专注', appBg: '#f3f6fa', sidebarBg: '#e8eef5', chromeBg: '#eef3f8' },
  { id: 'oat-cream', label: '奶油燕麦', tag: '低饱和暖灰', appBg: '#f7f4ee', sidebarBg: '#eee9df', chromeBg: '#f3efe6' },
  { id: 'cool-stone', label: '静谧浅灰', tag: '沉稳质感', appBg: '#f3f4f6', sidebarBg: '#e9ebef', chromeBg: '#eef0f3' },
];

export function applyUiThemePalette(
  paletteId: string | undefined,
  customPalette:
    | {
        accent: string;
        secondary?: string;
        danger?: string;
        softBg?: string;
        surfaceBg?: string;
        sidebarHighlight?: string;
      }
    | undefined,
  isDark: boolean,
  uiSurface?: string,
  customUiSurface?: { appBg: string; sidebarBg: string },
  uiSaturation?: number
): void {
  const root = document.documentElement;
  const sat = typeof uiSaturation === 'number' && Number.isFinite(uiSaturation)
    ? Math.max(50, Math.min(180, Math.round(uiSaturation)))
    : 100;
  setActiveUiSaturation(sat);
  const adj = (c: string) => adjustColorSaturation(c, sat);
  // Surface tints get a gentler saturation curve so page backgrounds stay comfortable to read
  const surfaceSat = Math.round(100 + (sat - 100) * 0.45);
  const adjSurface = (c: string) => adjustColorSaturation(c, surfaceSat);

  const applySidebarHighlightVars = (rawHex: string) => {
    const hex = adj(rawHex);
    const rgb = hexToRgb(hex);
    if (!rgb) return;
    if (isDark) {
      root.style.setProperty('--ui-sidebar-active-bg', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.25)`);
      root.style.setProperty('--ui-sidebar-active-border', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.42)`);
      root.style.setProperty(
        '--ui-sidebar-active-text',
        `rgb(${Math.min(255, Math.round(rgb.r * 0.45 + 150))}, ${Math.min(255, Math.round(rgb.g * 0.45 + 150))}, ${Math.min(255, Math.round(rgb.b * 0.45 + 150))})`
      );
    } else {
      root.style.setProperty('--ui-sidebar-active-bg', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.16)`);
      root.style.setProperty('--ui-sidebar-active-border', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.28)`);
      root.style.setProperty(
        '--ui-sidebar-active-text',
        `rgb(${Math.max(20, Math.round(rgb.r * 0.62))}, ${Math.max(20, Math.round(rgb.g * 0.62))}, ${Math.max(20, Math.round(rgb.b * 0.62))})`
      );
    }
  };

  const isBrightHex = (hex?: string): boolean => {
    const rgb = hex ? hexToRgb(hex) : null;
    if (!rgb) return false;
    return (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255 > 0.45;
  };

  const applyDangerVars = (rawDangerHex: string) => {
    const dangerHex = adj(rawDangerHex);
    const d = hexToRgb(dangerHex);
    if (!d) return;
    if (isDark) {
      const lighter = `rgb(${Math.min(255, Math.round(d.r * 0.72 + 70))}, ${Math.min(255, Math.round(d.g * 0.72 + 70))}, ${Math.min(255, Math.round(d.b * 0.72 + 70))})`;
      const hover = `rgb(${Math.min(255, Math.round(d.r * 0.78 + 82))}, ${Math.min(255, Math.round(d.g * 0.78 + 82))}, ${Math.min(255, Math.round(d.b * 0.78 + 82))})`;
      root.style.setProperty('--ui-danger', lighter);
      root.style.setProperty('--ui-danger-hover', hover);
      root.style.setProperty('--ui-danger-soft', `rgba(${d.r}, ${d.g}, ${d.b}, 0.18)`);
      root.style.setProperty('--ui-danger-border', `rgba(${d.r}, ${d.g}, ${d.b}, 0.36)`);
    } else {
      const hover = `rgb(${Math.max(16, Math.round(d.r * 0.86))}, ${Math.max(16, Math.round(d.g * 0.86))}, ${Math.max(16, Math.round(d.b * 0.86))})`;
      root.style.setProperty('--ui-danger', dangerHex);
      root.style.setProperty('--ui-danger-hover', hover);
      root.style.setProperty('--ui-danger-soft', `rgba(${d.r}, ${d.g}, ${d.b}, 0.08)`);
      root.style.setProperty('--ui-danger-border', `rgba(${d.r}, ${d.g}, ${d.b}, 0.25)`);
    }
  };

  // Apply overall UI surface / background shell colors
  if (uiSurface === 'custom' && customUiSurface?.appBg && !(isDark && isBrightHex(customUiSurface.appBg))) {
    root.style.setProperty('--app-bg', adjSurface(customUiSurface.appBg));
    root.style.setProperty('--ui-sidebar-bg', adjSurface(customUiSurface.sidebarBg || customUiSurface.appBg));
    root.style.setProperty('--ui-chrome-bg', adjSurface(customUiSurface.sidebarBg || customUiSurface.appBg));
  } else if (isDark) {
    root.style.setProperty('--app-bg', '#1d2028');
    root.style.setProperty('--ui-sidebar-bg', '#161920');
    root.style.setProperty('--ui-chrome-bg', '#191c24');
  } else if (uiSurface && uiSurface !== 'pure-white') {
    const s = UI_SURFACE_THEMES.find((x) => x.id === uiSurface) ?? UI_SURFACE_THEMES[0];
    root.style.setProperty('--app-bg', adjSurface(s.appBg));
    root.style.setProperty('--ui-sidebar-bg', adjSurface(s.sidebarBg));
    root.style.setProperty('--ui-chrome-bg', adjSurface(s.chromeBg));
  } else if (paletteId === 'custom' && customPalette?.surfaceBg) {
    root.style.setProperty('--app-bg', adjSurface(customPalette.surfaceBg));
    root.style.setProperty('--ui-sidebar-bg', adjSurface(customPalette.surfaceBg));
    root.style.setProperty('--ui-chrome-bg', adjSurface(customPalette.surfaceBg));
  } else {
    root.style.setProperty('--app-bg', '#ffffff');
    root.style.setProperty('--ui-sidebar-bg', '#f8f8f9');
    root.style.setProperty('--ui-chrome-bg', '#f8f8f9');
  }

  if (paletteId === 'custom' && customPalette?.accent) {
    const adjAccent = adj(customPalette.accent);
    const rgb = hexToRgb(adjAccent);
    if (rgb) {
      root.style.setProperty('--ui-accent', adjAccent);
      root.style.setProperty('--ui-secondary', adj(customPalette.secondary || '#666666'));
      applyDangerVars(customPalette.danger || '#d92d20');
      applySidebarHighlightVars(customPalette.sidebarHighlight || customPalette.accent);
      if (isDark) {
        root.style.setProperty('--ui-accent-soft', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.2)`);
        root.style.setProperty('--ui-accent-hover', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.3)`);
        root.style.setProperty('--ui-accent-border', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.38)`);
        root.style.setProperty(
          '--ui-accent-text',
          `rgb(${Math.min(255, Math.round(rgb.r * 0.45 + 145))}, ${Math.min(255, Math.round(rgb.g * 0.45 + 145))}, ${Math.min(255, Math.round(rgb.b * 0.45 + 145))})`
        );
      } else {
        root.style.setProperty(
          '--ui-accent-soft',
          customPalette.softBg ? adj(customPalette.softBg) : `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.11)`
        );
        root.style.setProperty('--ui-accent-hover', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.19)`);
        root.style.setProperty('--ui-accent-border', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.28)`);
        root.style.setProperty(
          '--ui-accent-text',
          `rgb(${Math.max(24, Math.round(rgb.r * 0.65))}, ${Math.max(24, Math.round(rgb.g * 0.65))}, ${Math.max(24, Math.round(rgb.b * 0.65))})`
        );
      }
      return;
    }
  }

  const p =
    UI_THEME_PALETTES.find((x) => x.id === paletteId) ??
    UI_THEME_PALETTES.find((x) => x.id === 'morandi-slate') ??
    UI_THEME_PALETTES[0];
  // In dark mode, pure black primary (#111111) becomes crisp Apple silver-white (#e5e5ea) for visibility
  const effectiveAccent = isDark && p.id === 'apple-editorial' ? '#e5e5ea' : adj(p.accent);
  root.style.setProperty('--ui-accent', effectiveAccent);
  root.style.setProperty('--ui-secondary', adj(p.secondary));
  root.style.setProperty('--ui-accent-soft', adj(isDark ? p.softDark : p.softLight));
  root.style.setProperty('--ui-accent-hover', adj(isDark ? p.hoverDark : p.hoverLight));
  root.style.setProperty('--ui-accent-border', adj(isDark ? p.borderDark : p.borderLight));
  root.style.setProperty('--ui-accent-text', adj(isDark ? p.textDark : p.textLight));
  applyDangerVars(p.danger);
  applySidebarHighlightVars(effectiveAccent);
}

/**
 * Computes exact fixed viewport coordinates for a Portal-rendered context menu.
 * Places the menu right next to the mouse click (4px offset), and cleanly flips
 * to the left or top if it would collide with the right drawer or viewport edge.
 */
export function computePopupPosition(
  clientX: number,
  clientY: number,
  menuWidth: number,
  menuHeight: number,
  _uiScale = 1,
  rightReservedPx = 0
): { left: number; top: number } {
  const viewW = window.innerWidth;
  const viewH = window.innerHeight;
  const maxRight = Math.max(menuWidth + 16, viewW - rightReservedPx - 12);

  let left = clientX + 4;
  if (left + menuWidth > maxRight) {
    left = clientX - menuWidth - 4;
  }
  if (left < 10) left = 10;
  if (left + menuWidth > maxRight) {
    left = Math.max(10, maxRight - menuWidth);
  }

  let top = clientY + 4;
  if (top + menuHeight > viewH - 10) {
    top = clientY - menuHeight - 4;
  }
  if (top < 10) top = 10;
  if (top + menuHeight > viewH - 10) {
    top = Math.max(10, viewH - menuHeight - 10);
  }

  return { left: Math.round(left), top: Math.round(top) };
}
