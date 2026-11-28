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
  const opt = MORANDI_TAG_COLORS.find((c) => c.id === colorTag) ?? MORANDI_TAG_COLORS[0];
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
  accent: string;
  softLight: string;
  hoverLight: string;
  borderLight: string;
  textLight: string;
  softDark: string;
  hoverDark: string;
  borderDark: string;
  textDark: string;
  swatches: [string, string, string];
}

export const UI_THEME_PALETTES: UiThemePalette[] = [
  {
    id: 'morandi-slate',
    label: '雾岩灰蓝',
    tag: '低饱和默认',
    accent: '#637d96',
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
  customPalette: { accent: string; softBg?: string; surfaceBg?: string } | undefined,
  isDark: boolean,
  uiSurface?: string,
  customUiSurface?: { appBg: string; sidebarBg: string }
): void {
  const root = document.documentElement;

  // Helper: detect whether a hex color is bright (luminance > 0.45) so light custom colors never blind Dark Mode!
  const isBrightHex = (hex?: string): boolean => {
    const rgb = hex ? hexToRgb(hex) : null;
    if (!rgb) return false;
    return (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255 > 0.45;
  };

  // Apply overall UI surface / background shell colors
  if (uiSurface === 'custom' && customUiSurface?.appBg && !(isDark && isBrightHex(customUiSurface.appBg))) {
    root.style.setProperty('--app-bg', customUiSurface.appBg);
    root.style.setProperty('--ui-sidebar-bg', customUiSurface.sidebarBg || customUiSurface.appBg);
    root.style.setProperty('--ui-chrome-bg', customUiSurface.sidebarBg || customUiSurface.appBg);
  } else if (isDark) {
    root.style.setProperty('--app-bg', '#1d2028');
    root.style.setProperty('--ui-sidebar-bg', '#161920');
    root.style.setProperty('--ui-chrome-bg', '#191c24');
  } else if (uiSurface && uiSurface !== 'pure-white') {
    const s = UI_SURFACE_THEMES.find((x) => x.id === uiSurface) ?? UI_SURFACE_THEMES[0];
    root.style.setProperty('--app-bg', s.appBg);
    root.style.setProperty('--ui-sidebar-bg', s.sidebarBg);
    root.style.setProperty('--ui-chrome-bg', s.chromeBg);
  } else if (paletteId === 'custom' && customPalette?.surfaceBg) {
    root.style.setProperty('--app-bg', customPalette.surfaceBg);
    root.style.setProperty('--ui-sidebar-bg', customPalette.surfaceBg);
    root.style.setProperty('--ui-chrome-bg', customPalette.surfaceBg);
  } else {
    root.style.setProperty('--app-bg', '#ffffff');
    root.style.setProperty('--ui-sidebar-bg', '#f8f8f9');
    root.style.setProperty('--ui-chrome-bg', '#f8f8f9');
  }

  if (paletteId === 'custom' && customPalette?.accent) {
    const rgb = hexToRgb(customPalette.accent);
    if (rgb) {
      root.style.setProperty('--ui-accent', customPalette.accent);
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
          customPalette.softBg || `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.11)`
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

  const p = UI_THEME_PALETTES.find((x) => x.id === paletteId) ?? UI_THEME_PALETTES[0];
  root.style.setProperty('--ui-accent', p.accent);
  root.style.setProperty('--ui-accent-soft', isDark ? p.softDark : p.softLight);
  root.style.setProperty('--ui-accent-hover', isDark ? p.hoverDark : p.hoverLight);
  root.style.setProperty('--ui-accent-border', isDark ? p.borderDark : p.borderLight);
  root.style.setProperty('--ui-accent-text', isDark ? p.textDark : p.textLight);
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
