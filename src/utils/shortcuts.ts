export type ShortcutActionId =
  | 'spotlight'
  | 'screenshot'
  | 'pinClipboard'
  | 'quickNote'
  | 'toggleMainWindow'
  | 'toggleAlwaysOnTop'
  | 'commandPalette'
  | 'newDocument'
  | 'openSettings'
  | 'toggleSidebar'
  | 'openStickyNotes'
  | 'openRefBoard'
  | 'switchOutline'
  | 'switchSplit'
  | 'switchMindMap'
  | 'switchWhiteboard';

export type ShortcutMap = Partial<Record<ShortcutActionId, string>>;

export interface ShortcutMeta {
  id: ShortcutActionId;
  label: string;
  description: string;
  scope: 'global' | 'app';
  defaultCombo: string;
}

export const SHORTCUT_DEFINITIONS: ShortcutMeta[] = [
  {
    id: 'spotlight',
    label: '呼出全局智能调板',
    description: '全局生效，在任意桌面软件中一键呼出 AI 聚光灯调板速记与操控随记',
    scope: 'global',
    defaultCombo: 'Ctrl+Space',
  },
  {
    id: 'screenshot',
    label: '全域自由截图（Snipaste 模式）',
    description: '全局生效，按快捷键随时框选全电脑屏幕并标注、贴图置顶或存入参考板',
    scope: 'global',
    defaultCombo: 'F1',
  },
  {
    id: 'pinClipboard',
    label: '剪贴板图片贴图置顶',
    description: '全局生效，将当前剪贴板中的图片一键贴到桌面最前悬浮显示',
    scope: 'global',
    defaultCombo: 'F3',
  },
  {
    id: 'quickNote',
    label: '呼出浮动速记便利贴',
    description: '全局生效，软件最小化到托盘或在其它软件中均可一键呼出',
    scope: 'global',
    defaultCombo: 'Ctrl+`',
  },
  {
    id: 'toggleMainWindow',
    label: '显示 / 隐藏随记主窗口',
    description: '全局生效，快速在桌面唤出或隐藏主窗口',
    scope: 'global',
    defaultCombo: 'Ctrl+Shift+M',
  },
  {
    id: 'openRefBoard',
    label: '打开自由参考图看板（PureRef）',
    description: '切换到无限画布参考图看板，支持拖入网页/本地图片与脱离独立窗口置顶',
    scope: 'app',
    defaultCombo: 'Ctrl+Shift+R',
  },
  {
    id: 'toggleAlwaysOnTop',
    label: '主窗口置顶 / 取消置顶',
    description: '让随记窗口始终保持在最前，方便对照资料记录',
    scope: 'app',
    defaultCombo: 'Ctrl+Shift+T',
  },
  {
    id: 'commandPalette',
    label: '全局搜索文档与命令',
    description: '快速搜索并跳转到任意文档、文件夹或功能',
    scope: 'app',
    defaultCombo: 'Ctrl+K',
  },
  {
    id: 'newDocument',
    label: '新建大纲文档',
    description: '快速创建一篇新的大纲笔记并打开编辑',
    scope: 'app',
    defaultCombo: 'Ctrl+Alt+N',
  },
  {
    id: 'openStickyNotes',
    label: '打开便利贴速记墙',
    description: '切换到便利贴灵感墙视图',
    scope: 'app',
    defaultCombo: 'Ctrl+Shift+N',
  },
  {
    id: 'openSettings',
    label: '打开偏好设置',
    description: '打开软件设置面板',
    scope: 'app',
    defaultCombo: 'Ctrl+,',
  },
  {
    id: 'toggleSidebar',
    label: '展开 / 收起左侧边栏',
    description: '专注写作时一键收起目录栏',
    scope: 'app',
    defaultCombo: 'Ctrl+\\',
  },
  {
    id: 'switchOutline',
    label: '切换到大纲视图',
    description: '编辑文档时切换为大纲模式',
    scope: 'app',
    defaultCombo: 'Ctrl+1',
  },
  {
    id: 'switchSplit',
    label: '切换到实时分屏视图',
    description: '编辑文档时切换为左大纲+右思维导图分屏',
    scope: 'app',
    defaultCombo: 'Ctrl+2',
  },
  {
    id: 'switchMindMap',
    label: '切换到思维导图视图',
    description: '编辑文档时切换为思维导图模式',
    scope: 'app',
    defaultCombo: 'Ctrl+3',
  },
  {
    id: 'switchWhiteboard',
    label: '切换到自由画板视图',
    description: '编辑文档时切换为美学手账自由画板',
    scope: 'app',
    defaultCombo: 'Ctrl+4',
  },
];

export const DEFAULT_SHORTCUTS: Record<ShortcutActionId, string> = SHORTCUT_DEFINITIONS.reduce(
  (acc, item) => {
    acc[item.id] = item.defaultCombo;
    return acc;
  },
  {} as Record<ShortcutActionId, string>
);

export function getEffectiveShortcut(
  overrides: ShortcutMap | undefined,
  id: ShortcutActionId
): string {
  if (overrides && overrides[id] !== undefined) {
    return overrides[id] ?? '';
  }
  return DEFAULT_SHORTCUTS[id];
}

/** Human-readable display label (e.g. "Ctrl+`" -> "Ctrl + ·") */
export function formatShortcutLabel(combo: string): string {
  if (!combo) return '未设置';
  return combo
    .split('+')
    .map((part) => {
      if (part === '`') return '· (`)';
      if (part === ' ') return 'Space';
      return part;
    })
    .join(' + ');
}

/** Normalize KeyboardEvent into canonical combo string like "Ctrl+Shift+T" or "Ctrl+`" */
export function eventToShortcut(e: KeyboardEvent): string | null {
  const modOnly = new Set(['Control', 'Shift', 'Alt', 'Meta', 'OS']);
  if (modOnly.has(e.key)) return null;

  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');

  let key = '';
  if (e.code === 'Backquote') {
    key = '`';
  } else if (e.code === 'Space') {
    key = 'Space';
  } else if (e.code === 'Comma') {
    key = ',';
  } else if (e.code === 'Period') {
    key = '.';
  } else if (e.code === 'Slash') {
    key = '/';
  } else if (e.code === 'Backslash') {
    key = '\\';
  } else if (e.code === 'Minus') {
    key = '-';
  } else if (e.code === 'Equal') {
    key = '=';
  } else if (e.code === 'BracketLeft') {
    key = '[';
  } else if (e.code === 'BracketRight') {
    key = ']';
  } else if (/^Key([A-Z])$/.test(e.code)) {
    key = e.code.slice(3);
  } else if (/^Digit([0-9])$/.test(e.code)) {
    key = e.code.slice(5);
  } else if (/^F([1-9]|1[0-2])$/.test(e.code)) {
    key = e.code;
  } else if (e.key.length === 1) {
    key = e.key.toUpperCase();
  } else {
    key = e.key;
  }

  // Require at least one modifier (except F1-F12) so single letters never hijack typing
  if (parts.length === 0 && !/^F([1-9]|1[0-2])$/.test(key)) {
    return null;
  }
  parts.push(key);
  return parts.join('+');
}

export function matchesShortcut(e: KeyboardEvent, combo: string): boolean {
  if (!combo) return false;
  const actual = eventToShortcut(e);
  if (!actual) return false;
  return actual.toLowerCase() === combo.trim().toLowerCase();
}

/** Convert canonical combo ("Ctrl+`") to Electron globalShortcut accelerator ("CommandOrControl+`") */
export function toElectronAccelerator(combo: string): string {
  if (!combo) return '';
  return combo
    .split('+')
    .map((p) => {
      if (p === 'Ctrl') return 'CommandOrControl';
      if (p === '`') return '`';
      return p;
    })
    .join('+');
}
