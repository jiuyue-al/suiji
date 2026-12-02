import {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  shell,
  desktopCapturer,
  session,
  clipboard,
  nativeImage,
  Tray,
  Menu,
  globalShortcut,
  screen,
  nativeTheme,
} from 'electron';
import * as fs from 'node:fs/promises';
import * as fsSync from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import * as zlib from 'node:zlib';
import { execFile, spawn, ChildProcess } from 'node:child_process';
import { promisify } from 'node:util';
import { convertLrcText, decodeLrcBuffer, unlockEncryptedAudio } from './musicUnlock';
import { SnipNativeHelper, parsePhysRects, tidyOcrText, type PhysRect } from './snipNative';

const execFileAsync = promisify(execFile);

let mainWindow: BrowserWindow | null = null;
let quickNoteWindow: BrowserWindow | null = null;
const extraQuickNoteWindows = new Set<BrowserWindow>();
let spotlightWindow: BrowserWindow | null = null;
let layerNavWindow: BrowserWindow | null = null;
let snipOverlayWindow: BrowserWindow | null = null;
let refBoardWindow: BrowserWindow | null = null;
let pendingSnipCapture: {
  bitmap: Buffer;
  rgba?: boolean;
  pxWidth: number;
  pxHeight: number;
  width: number;
  height: number;
  scaleFactor: number;
  displayX: number;
  displayY: number;
  isDark: boolean;
  initialCursor?: { x: number; y: number };
  windows?: Array<{ x: number; y: number; w: number; h: number }>;
} | null = null;
const PIN_SHADOW_PAD = 36;
type PinEntry = {
  win: BrowserWindow;
  rotation?: number;
  image: Electron.NativeImage;
  baseWidth: number;
  baseHeight: number;
  scale: number;
  targetScale?: number;
  zoomTimer?: NodeJS.Timeout | null;
  zoomAnchor?: { x: number; y: number };
  centerX: number;
  centerY: number;
  alwaysOnTop: boolean;
  opacity: number;
};
const pinWindows = new Map<string, PinEntry>();
let spotlightDialogDepth = 0;
let spotlightHideTimer: NodeJS.Timeout | null = null;
let lastSpotlightBackdrop: string | null = null;
let quickNotePinned = true;
let tray: Tray | null = null;
let isQuitting = false;
let shownTrayHint = false;
let mainAlwaysOnTop = false;
let activeGlobalShortcuts: {
  spotlight: string;
  quickNote: string;
  toggleMainWindow: string;
  screenshot: string;
  pinClipboard: string;
} = {
  spotlight: 'CommandOrControl+Space',
  quickNote: 'CommandOrControl+`',
  toggleMainWindow: 'CommandOrControl+Shift+M',
  screenshot: 'F1',
  pinClipboard: 'F3',
};

app.setName('随记');

// Windows 11 22H2+ (build ≥ 22621)：使用系统 Acrylic 模糊背板，窗口拉大时尚未重绘的新区域
// 显示为与主题一致的模糊白/暗色（而不是黑边或残影拖尾）。旧系统回退到关闭 DirectComposition。
const WIN_BUILD = process.platform === 'win32' ? Number(os.release().split('.')[2] || 0) : 0;
const USE_ACRYLIC_BACKDROP = process.platform === 'win32' && WIN_BUILD >= 22621;
if (process.platform === 'win32' && !USE_ACRYLIC_BACKDROP) {
  app.commandLine.appendSwitch('disable-direct-composition');
}

// Linux：Ubuntu 23.10+ / 部分发行版限制了非特权 user namespace，未签名的 chrome-sandbox
// 会让 AppImage / deb 一启动就报 "SUID sandbox helper" 并退出。默认关闭 Chromium 沙箱保证能启动，
// 需要严格沙箱的可设 SUIJI_ENABLE_SANDBOX=1 手动开启（届时需自行修复 chrome-sandbox 权限）。
if (process.platform === 'linux' && process.env.SUIJI_ENABLE_SANDBOX !== '1') {
  app.commandLine.appendSwitch('no-sandbox');
}

// Ensure single instance: launching again restores the window cleanly from system tray!
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showAndFocusMainWindow();
  });
}

function showAndFocusMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  mainWindow.setSkipTaskbar(false);
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.moveTop();
  mainWindow.focus();
}

function isPortableRun(): boolean {
  return Boolean(process.env.PORTABLE_EXECUTABLE_DIR);
}

function getConfigPath(): string {
  return path.join(app.getPath('userData'), 'suiji-config.json');
}

function getDataDir(): string {
  // Single-file portable exe stores data right beside the exe in ./SuijiData (100% isolated clean workspace!)
  if (process.env.PORTABLE_EXECUTABLE_DIR) {
    return path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'SuijiData');
  }
  try {
    const raw = fsSync.readFileSync(getConfigPath(), 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.customDataDir === 'string' && parsed.customDataDir.trim()) {
      return parsed.customDataDir.trim();
    }
  } catch {
    // default userData
  }
  return app.getPath('userData');
}

function getDataFilePath(): string {
  return path.join(getDataDir(), 'suiji-workspace.json');
}

function getLegacyPaths(): string[] {
  // Portable run starts completely clean with user manuals only (never imports developer's personal AppData!)
  if (isPortableRun()) return [];
  const roaming = app.getPath('appData');
  return [
    path.join(app.getPath('userData'), 'mubu-next-workspace.json'),
    path.join(roaming, 'mubu-next', 'mubu-next-workspace.json'),
  ];
}

// Configure webRequest headers so NetEase Cloud Music, QQ Music & Bilibili embedded players work reliably
function configureMediaSession(): void {
  const ses = session.defaultSession;
  ses.webRequest.onBeforeSendHeaders(
    {
      urls: [
        '*://*.music.163.com/*',
        '*://music.163.com/*',
        '*://*.music.126.net/*',
        '*://*.126.net/*',
        '*://*.qq.com/*',
        '*://*.bilibili.com/*',
        '*://*.bilivideo.com/*',
        '*://*.hdslb.com/*',
      ],
    },
    (details, callback) => {
      const headers = { ...details.requestHeaders };
      if (details.url.includes('163.com') || details.url.includes('126.net')) {
        headers['Referer'] = 'https://music.163.com/';
        headers['Origin'] = 'https://music.163.com';
      } else if (details.url.includes('qq.com')) {
        headers['Referer'] = 'https://y.qq.com/';
      } else if (
        details.url.includes('bilibili.com') ||
        details.url.includes('bilivideo.com') ||
        details.url.includes('hdslb.com')
      ) {
        headers['Referer'] = 'https://www.bilibili.com/';
      }
      callback({ requestHeaders: headers });
    }
  );

  ses.webRequest.onHeadersReceived(
    {
      urls: [
        '*://*.music.163.com/*',
        '*://music.163.com/*',
        '*://*.music.126.net/*',
        '*://player.bilibili.com/*',
        '*://i.y.qq.com/*',
      ],
    },
    (details, callback) => {
      const headers = { ...(details.responseHeaders || {}) };
      for (const k of Object.keys(headers)) {
        const lk = k.toLowerCase();
        if (lk === 'x-frame-options' || lk === 'content-security-policy') {
          delete headers[k];
        }
      }
      callback({ responseHeaders: headers });
    }
  );
}

function readConfig(): {
  customDataDir?: string;
  lastTheme?: 'light' | 'dark';
  closeBehavior?: 'ask' | 'tray' | 'quit';
  quickNoteGlass?: {
    mode?: 'clear' | 'frosted' | 'solid';
    opacity?: number;
    tintColor?: string;
    windowOpacity?: number;
  };
  globalShortcuts?: {
    spotlight?: string;
    quickNote?: string;
    toggleMainWindow?: string;
    screenshot?: string;
    pinClipboard?: string;
  };
} {
  try {
    const raw = fsSync.readFileSync(getConfigPath(), 'utf-8');
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

function writeConfigPatch(patch: Record<string, unknown>): void {
  try {
    const cur = readConfig();
    fsSync.mkdirSync(path.dirname(getConfigPath()), { recursive: true });
    fsSync.writeFileSync(getConfigPath(), JSON.stringify({ ...cur, ...patch }, null, 2), 'utf-8');
  } catch {
    // ignore
  }
}

function getUnifiedResizableWindowChrome(initialDark: boolean) {
  return {
    backgroundColor: initialDark ? '#1d2028' : '#ffffff',
    ...(USE_ACRYLIC_BACKDROP ? { backgroundMaterial: 'acrylic' as const } : {}),
    transparent: false,
    ...(process.platform === 'win32' ? { thickFrame: true } : {}),
    autoHideMenuBar: true,
    hasShadow: true,
  };
}

function createWindow(): void {
  const initialDark = readConfig().lastTheme === 'dark';
  // 让系统模糊背板跟随应用主题（浅色=模糊白，深色=模糊暗）
  nativeTheme.themeSource = initialDark ? 'dark' : 'light';
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 720,
    minHeight: 500,
    title: '随记 — 大纲笔记、思维导图与美学画板',
    icon: path.join(__dirname, '../assets/icon.png'),
    ...getUnifiedResizableWindowChrome(initialDark),
    // Pure frameless + thickFrame on Windows; native traffic lights (hiddenInset) on macOS!
    ...(process.platform === 'darwin'
      ? { titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 14, y: 14 } }
      : { frame: false }),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webviewTag: false,
      webSecurity: false,
    },
  });

  let shownOnce = false;
  const ensureWindowVisible = () => {
    if (shownOnce || !mainWindow || mainWindow.isDestroyed()) return;
    shownOnce = true;
    mainWindow.show();
    mainWindow.moveTop();
    mainWindow.focus();
  };

  mainWindow.once('ready-to-show', ensureWindowVisible);
  mainWindow.webContents.once('did-finish-load', ensureWindowVisible);
  mainWindow.webContents.on('did-fail-load', ensureWindowVisible);
  setTimeout(ensureWindowVisible, 1200);

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', true);
    if (mainAlwaysOnTop) applyWindowAlwaysOnTop(mainWindow, true);
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', false);
    if (mainAlwaysOnTop) applyWindowAlwaysOnTop(mainWindow, true);
  });
  mainWindow.on('restore', () => {
    if (mainAlwaysOnTop) applyWindowAlwaysOnTop(mainWindow, true);
  });
  mainWindow.on('show', () => {
    if (mainAlwaysOnTop) applyWindowAlwaysOnTop(mainWindow, true);
  });
  mainWindow.on('blur', () => {
    if (mainAlwaysOnTop && mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
      mainWindow.setAlwaysOnTop(true, process.platform === 'win32' ? 'screen-saver' : 'floating');
    }
  });

  mainWindow.on('close', (e) => {
    if (isQuitting) return;
    const behavior = readConfig().closeBehavior ?? 'ask';
    if (behavior === 'quit') {
      isQuitting = true;
      return;
    }
    e.preventDefault();
    if (behavior === 'tray') {
      mainWindow?.hide();
      if (!shownTrayHint && tray && process.platform === 'win32') {
        shownTrayHint = true;
        tray.displayBalloon({
          title: '随记已在后台运行',
          content: '点击或右键右下角托盘图标可快速打开窗口、新建文档或彻底退出。',
        });
      }
      return;
    }
    // behavior === 'ask': bring window forward and ask user in clean modal
    if (mainWindow?.isMinimized()) mainWindow.restore();
    mainWindow?.show();
    mainWindow?.webContents.send('window:close-requested');
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function sendTrayAction(action: string): void {
  showAndFocusMainWindow();
  setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('tray:action', action);
    }
  }, 60);
}

function applyWindowAlwaysOnTop(win: BrowserWindow | null | undefined, on: boolean): boolean {
  if (!win || win.isDestroyed()) return false;
  const flag = Boolean(on);
  if (flag) {
    // On Windows 10/11, frameless + thickFrame/acrylic windows require 'screen-saver' + moveTop()
    // so DWM never silently demotes HWND_TOPMOST when clicking other desktop apps.
    win.setAlwaysOnTop(true, process.platform === 'win32' ? 'screen-saver' : 'floating');
    win.moveTop();
  } else {
    // Passing NO level argument cleanly restores HWND_NOTOPMOST on Windows.
    win.setAlwaysOnTop(false);
  }
  return flag;
}

function setMainWindowAlwaysOnTop(on: boolean): boolean {
  mainAlwaysOnTop = Boolean(on);
  if (mainWindow && !mainWindow.isDestroyed()) {
    applyWindowAlwaysOnTop(mainWindow, mainAlwaysOnTop);
    mainWindow.webContents.send('window:always-on-top-changed', mainAlwaysOnTop);
  }
  refreshTrayMenu();
  return mainAlwaysOnTop;
}

type QuickGlassMode = 'clear' | 'frosted' | 'solid';
let quickGlassHydrated = false;
let lastQuickGlassMode: QuickGlassMode = 'clear';
let lastQuickGlassAlpha = 0.12;
let lastQuickWindowOpacity = 1;
const quickNoteLayeredWins = new WeakSet<BrowserWindow>();

function ensureQuickGlassHydrated(): void {
  if (quickGlassHydrated) return;
  quickGlassHydrated = true;
  const saved = readConfig().quickNoteGlass;
  if (!saved) return;
  if (saved.mode === 'clear' || saved.mode === 'frosted' || saved.mode === 'solid') {
    lastQuickGlassMode = saved.mode;
  }
  if (typeof saved.opacity === 'number' && Number.isFinite(saved.opacity)) {
    lastQuickGlassAlpha = Math.max(0, Math.min(0.88, saved.opacity));
  }
  if (typeof saved.windowOpacity === 'number' && Number.isFinite(saved.windowOpacity)) {
    lastQuickWindowOpacity = Math.max(0.45, Math.min(1, saved.windowOpacity));
  }
}

async function applyQuickNoteAlwaysActiveGlass(
  win: BrowserWindow | null | undefined,
  mode: QuickGlassMode = lastQuickGlassMode,
  alpha01 = lastQuickGlassAlpha,
  winOpacity = lastQuickWindowOpacity
): Promise<boolean> {
  if (!win || win.isDestroyed()) return false;
  const isGlass = mode !== 'solid';
  const clampedWinOp = Math.max(0.45, Math.min(1, winOpacity));

  // CRITICAL on Windows: calling win.setOpacity(even with 1!) adds WS_EX_LAYERED | LWA_ALPHA,
  // which completely disables DWM Acrylic / Mica backdrop blur!
  // Therefore ONLY call setOpacity when in Solid Paper mode with opacity < 1,
  // and explicitly strip WS_EX_LAYERED whenever returning to Glass mode or 100% opacity!
  let hwnd = 0;
  if (process.platform === 'win32') {
    try {
      const handle = win.getNativeWindowHandle();
      hwnd = handle.length >= 8 ? Number(handle.readBigInt64LE(0)) : handle.readInt32LE(0);
    } catch {
      hwnd = 0;
    }
  }

  try {
    if (!isGlass && clampedWinOp < 0.995) {
      win.setOpacity(clampedWinOp);
      quickNoteLayeredWins.add(win);
    } else if (quickNoteLayeredWins.has(win)) {
      win.setOpacity(1);
      quickNoteLayeredWins.delete(win);
      if (hwnd) {
        await getSnipNative()?.clearLayered(hwnd);
      }
    }
  } catch {
    // ignore
  }

  // macOS: match native Apple NSVisualEffectView system frosted glass vibrancy
  if (process.platform === 'darwin') {
    try {
      win.setVibrancy(!isGlass ? null : mode === 'frosted' ? 'under-window' : 'popover');
      return true;
    } catch {
      return false;
    }
  }

  // Windows 11 (22H2+ / 24H2): PURE official native DWM System Backdrop ('acrylic')!
  // Never call SetWindowCompositionAttribute on Win11 (which breaks DWM and causes black frames).
  // When unfocused (blur), PostMessage(WM_NCACTIVATE, TRUE) keeps DWM Acrylic permanently active
  // without stealing focus from other apps (identical effect to WinUI 3 IsInputActive=true).
  if (USE_ACRYLIC_BACKDROP) {
    try {
      const isDark = nativeTheme.shouldUseDarkColors;
      const borderColorNone = 0xfffffffe; // DWMWA_COLOR_NONE: removes heavy dark Win11 1px border
      win.setBackgroundMaterial(!isGlass ? 'none' : 'acrylic');
      if (hwnd) {
        void getSnipNative()?.setWindowChrome(hwnd, borderColorNone, isDark);
        if (isGlass && !win.isFocused()) {
          void getSnipNative()?.keepNcActive(hwnd);
        }
      }
      return true;
    } catch {
      return false;
    }
  }

  // Windows 10 fallback: SetWindowCompositionAttribute with neutral low-luminance tint
  if (process.platform === 'win32' && hwnd) {
    try {
      const isDark = nativeTheme.shouldUseDarkColors;
      const a = Math.max(8, Math.min(180, Math.round(alpha01 * 180)));
      const bgr = isDark ? 0x0028201d : 0x00f3f3f3;
      const abgr = (((a & 0xff) << 24) | bgr) >>> 0;
      return Boolean(await getSnipNative()?.setAcrylic(hwnd, isGlass, abgr));
    } catch {
      return false;
    }
  }

  return false;
}

function createQuickNoteWindow(forceNew = false): BrowserWindow {
  ensureQuickGlassHydrated();
  if (!forceNew && quickNoteWindow && !quickNoteWindow.isDestroyed()) return quickNoteWindow;
  const cursorPt = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursorPt) || screen.getPrimaryDisplay();
  const wa = display.workArea;
  const w = 480;
  const h = 500;
  const pad = 12;
  const x = Math.max(wa.x + pad, Math.min(wa.x + wa.width - w - pad, Math.round(cursorPt.x - w / 2)));
  const y = Math.max(wa.y + pad, Math.min(wa.y + wa.height - h - pad, Math.round(cursorPt.y + 16)));

  const win = new BrowserWindow({
    width: w,
    height: h,
    minWidth: 340,
    minHeight: 280,
    x,
    y,
    frame: false,
    ...(USE_ACRYLIC_BACKDROP
      ? {
          // Initialize with native system backdrop. backgroundColor 必须显式给全透明：
          // 不传时 Electron 的默认不透明底色会盖住 DWM 亚克力，窗口直接变成一块黑板。
          transparent: false,
          thickFrame: true,
          backgroundColor: '#00000000',
          backgroundMaterial: 'acrylic' as const,
        }
      : {
          transparent: true,
          backgroundColor: '#00000000',
        }),
    resizable: true,
    alwaysOnTop: quickNotePinned,
    skipTaskbar: true,
    autoHideMenuBar: true,
    hasShadow: true,
    show: false,
    paintWhenInitiallyHidden: true,
    ...(process.platform === 'darwin'
      ? {
          roundedCorners: true,
          vibrancy:
            lastQuickGlassMode === 'solid'
              ? undefined
              : lastQuickGlassMode === 'frosted'
              ? ('under-window' as const)
              : ('popover' as const),
          visualEffectState: 'active' as const,
        }
      : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,
      backgroundThrottling: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    win.loadURL(`${devUrl}?mode=quicknote`);
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'), {
      query: { mode: 'quicknote' },
    });
  }

  const isPrimary = !forceNew && (!quickNoteWindow || quickNoteWindow.isDestroyed());
  if (process.platform === 'win32') {
    // Pre-warm native Win32 helper so blur/focus glass handoff takes <2ms
    void getSnipNative()?.start();
  }
  const syncGlass = () => {
    void applyQuickNoteAlwaysActiveGlass(win, lastQuickGlassMode, lastQuickGlassAlpha, lastQuickWindowOpacity);
  };
  syncGlass();
  win.on('show', syncGlass);
  win.on('focus', () => {
    if (USE_ACRYLIC_BACKDROP && lastQuickGlassMode !== 'solid') {
      syncGlass();
    }
  });
  win.on('blur', () => {
    if (USE_ACRYLIC_BACKDROP && lastQuickGlassMode !== 'solid' && !win.isDestroyed()) {
      try {
        const handle = win.getNativeWindowHandle();
        const hwnd = handle.length >= 8 ? Number(handle.readBigInt64LE(0)) : handle.readInt32LE(0);
        if (hwnd) {
          void getSnipNative()?.keepNcActive(hwnd);
          setTimeout(() => {
            if (!win.isDestroyed() && !win.isFocused() && lastQuickGlassMode !== 'solid') {
              void getSnipNative()?.keepNcActive(hwnd);
            }
          }, 25);
        }
      } catch {
        // ignore
      }
    }
  });
  win.webContents.on('did-finish-load', syncGlass);
  if (isPrimary) {
    quickNoteWindow = win;
  } else {
    extraQuickNoteWindows.add(win);
  }

  win.on('close', (e) => {
    if (isPrimary && !isQuitting) {
      e.preventDefault();
      win.hide();
    }
  });
  win.on('closed', () => {
    if (quickNoteWindow === win) quickNoteWindow = null;
    extraQuickNoteWindows.delete(win);
  });

  return win;
}

function getAllQuickNoteWindows(): BrowserWindow[] {
  const list: BrowserWindow[] = [];
  if (quickNoteWindow && !quickNoteWindow.isDestroyed()) list.push(quickNoteWindow);
  for (const w of extraQuickNoteWindows) {
    if (!w.isDestroyed()) list.push(w);
  }
  return list;
}

function toggleQuickNoteWindow(): void {
  // Reuse the pre-warmed primary window if it's currently hidden; otherwise spawn a NEW floating sticky note at cursor!
  const reusePrimary = Boolean(quickNoteWindow && !quickNoteWindow.isDestroyed() && !quickNoteWindow.isVisible());
  const win = reusePrimary ? quickNoteWindow! : createQuickNoteWindow(Boolean(quickNoteWindow && !quickNoteWindow.isDestroyed() && quickNoteWindow.isVisible()));
  const showIt = async () => {
    if (win.isDestroyed()) return;
    const cursorPt = screen.getCursorScreenPoint();
    const wa = (screen.getDisplayNearestPoint(cursorPt) || screen.getPrimaryDisplay()).workArea;
    const bounds = win.getBounds();
    const w = bounds.width || 440;
    const h = bounds.height || 380;
    const pad = 12;
    let nx = Math.max(wa.x + pad, Math.min(wa.x + wa.width - w - pad, Math.round(cursorPt.x - w / 2)));
    let ny = Math.max(wa.y + pad, Math.min(wa.y + wa.height - h - pad, Math.round(cursorPt.y + 16)));
    // Slight cascade offset if another visible sticky note is already at the exact same spot
    const others = getAllQuickNoteWindows().filter((o) => o !== win && o.isVisible());
    for (const o of others) {
      const ob = o.getBounds();
      if (Math.abs(ob.x - nx) < 18 && Math.abs(ob.y - ny) < 18) {
        nx = Math.min(wa.x + wa.width - w - pad, nx + 28);
        ny = Math.min(wa.y + wa.height - h - pad, ny + 28);
      }
    }
    win.setPosition(nx, ny, false);
    applyWindowAlwaysOnTop(win, quickNotePinned);
    await applyQuickNoteAlwaysActiveGlass(win, lastQuickGlassMode, lastQuickGlassAlpha, lastQuickWindowOpacity);
    if (win.isDestroyed()) return;
    win.show();
    win.focus();
  };
  if (win.webContents.isLoading()) {
    win.webContents.once('did-finish-load', () => {
      // Wait for React lazy QuickNotePopup to paint its first frame so the window NEVER flashes black on first open
      setTimeout(() => {
        void showIt();
      }, 65);
    });
  } else {
    void showIt();
  }
}

function createSpotlightWindow(): BrowserWindow {
  if (spotlightWindow && !spotlightWindow.isDestroyed()) return spotlightWindow;
  const w = 680;
  // 折叠态只保留输入条高度；结果列表出现时由渲染层通过 spotlight:set-height 上报真实高度。
  // 透明窗口 + 打开前截屏做玻璃底，卡片圆角才能按「卡片圆角」设置自由调（DWM Acrylic 只能 8px 直角）。
  const h = 132;
  spotlightWindow = new BrowserWindow({
    width: w,
    height: h,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    thickFrame: false,
    roundedCorners: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,
      backgroundThrottling: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    spotlightWindow.loadURL(`${devUrl}${devUrl.includes('?') ? '&' : '?'}mode=spotlight`);
  } else {
    spotlightWindow.loadFile(path.join(__dirname, '../dist/index.html'), {
      query: { mode: 'spotlight' },
    });
  }

  spotlightWindow.on('blur', () => {
    if (
      spotlightWindow &&
      !spotlightWindow.isDestroyed() &&
      !liveSpeechProc &&
      spotlightDialogDepth === 0
    ) {
      hideSpotlightSmooth();
    }
  });

  spotlightWindow.on('close', (e) => {
    if (isQuitting) return;
    e.preventDefault();
    hideSpotlightSmooth();
  });

  spotlightWindow.on('closed', () => {
    if (spotlightHideTimer) {
      clearTimeout(spotlightHideTimer);
      spotlightHideTimer = null;
    }
    spotlightWindow = null;
  });

  return spotlightWindow;
}

function hideSpotlightSmooth(): void {
  if (!spotlightWindow || spotlightWindow.isDestroyed() || !spotlightWindow.isVisible()) return;
  if (spotlightHideTimer) return;
  try {
    spotlightWindow.webContents.send('spotlight:closing');
  } catch {
    // ignore
  }
  spotlightHideTimer = setTimeout(() => {
    spotlightHideTimer = null;
    if (spotlightWindow && !spotlightWindow.isDestroyed()) {
      spotlightWindow.hide();
      // 收起后回到折叠态高度，避免下次打开时按上一次展开的高度算位置
      try {
        const b = spotlightWindow.getBounds();
        if (b.height !== 132) {
          spotlightWindow.setBounds({ x: b.x, y: b.y, width: b.width, height: 132 });
        }
      } catch {
        // ignore
      }
    }
  }, 235);
}

function toggleSpotlightWindow(): void {
  const win = createSpotlightWindow();
  if (spotlightHideTimer) {
    clearTimeout(spotlightHideTimer);
    spotlightHideTimer = null;
  }
  if (win.isVisible() && win.isFocused()) {
    hideSpotlightSmooth();
    return;
  }
  const cursorPt = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursorPt);
  const wa = display.workArea;
  const [w, h] = win.getSize();
  const x = Math.max(wa.x + 12, Math.min(wa.x + wa.width - w - 12, Math.round(cursorPt.x - w / 2)));
  const y = Math.max(wa.y + 12, Math.min(wa.y + wa.height - h - 12, Math.round(cursorPt.y - 36)));
  win.setPosition(x, y);
  // 卡片会随结果列表长高，按最大高度一次性截屏，避免展开后底部没有底图
  const capH = Math.min(470, wa.y + wa.height - y);

  const captureBackdrop = async (): Promise<string | null> => {
    const sf = display.scaleFactor || 1;
    // 1) Fast path: Win32 native BitBlt helper (~10ms)
    if (process.platform === 'win32') {
      const helper = getSnipNative();
      if (helper) {
        if (!helper.isReady) {
          await helper.start();
        }
        if (helper.isReady) {
          try {
            let phys: Electron.Rectangle;
            try {
              phys = screen.dipToScreenRect(win, { x, y, width: w, height: capH });
            } catch {
              phys = {
                x: Math.round(display.bounds.x * sf + (x - display.bounds.x) * sf),
                y: Math.round(display.bounds.y * sf + (y - display.bounds.y) * sf),
                width: Math.max(1, Math.round(w * sf)),
                height: Math.max(1, Math.round(capH * sf)),
              };
            }
            if (phys.width >= 4 && phys.height >= 4) {
              const tmp = path.join(os.tmpdir(), `suiji-sp-bg-${Date.now()}.rgba`);
              const res = await helper.call('capture', { x: phys.x, y: phys.y, w: phys.width, h: phys.height, path: tmp }, 900);
              if (res?.ok) {
                const rgba = await fs.readFile(tmp);
                void fs.unlink(tmp).catch(() => {});
                const expected = phys.width * phys.height * 4;
                if (rgba.length >= expected) {
                  for (let i = 0; i < expected; i += 4) {
                    const r = rgba[i];
                    rgba[i] = rgba[i + 2];
                    rgba[i + 2] = r;
                  }
                  const bgraBuf = Buffer.from(rgba.buffer, rgba.byteOffset, expected);
                  const img = nativeImage
                    .createFromBitmap(bgraBuf, { width: phys.width, height: phys.height, scaleFactor: 1 })
                    .resize({ width: Math.max(240, Math.round(w / 2)), quality: 'good' });
                  return `data:image/jpeg;base64,${img.toJPEG(85).toString('base64')}`;
                }
              }
            }
          } catch {
            // fall through to desktopCapturer fallback
          }
        }
      }
    }
    // 2) Guaranteed fallback: Electron desktopCapturer cropped to exact spotlight rect
    try {
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: Math.max(1, display.bounds.width), height: Math.max(1, display.bounds.height) },
      });
      const matched = sources.find((s) => String(s.display_id) === String(display.id)) ?? sources[0];
      if (!matched || matched.thumbnail.isEmpty()) return null;
      const thumbSize = matched.thumbnail.getSize();
      const rx = Math.max(0, Math.min(thumbSize.width - 4, Math.round(x - display.bounds.x)));
      const ry = Math.max(0, Math.min(thumbSize.height - 4, Math.round(y - display.bounds.y)));
      const rw = Math.max(4, Math.min(thumbSize.width - rx, Math.round(w)));
      const rh = Math.max(4, Math.min(thumbSize.height - ry, Math.round(capH)));
      const cropped = matched.thumbnail.crop({ x: rx, y: ry, width: rw, height: rh });
      return `data:image/jpeg;base64,${cropped.toJPEG(85).toString('base64')}`;
    } catch {
      return null;
    }
  };

  const showIt = async () => {
    if (win.isDestroyed()) return;
    // 快速连按 / 上次还没隐藏干净时，先隐藏再截屏，避免把旧的调板自己拍进底图（重影的根源）
    if (win.isVisible()) {
      win.hide();
      await new Promise((resolve) => setTimeout(resolve, 60));
      if (win.isDestroyed()) return;
    }
    const backdropUrl = await captureBackdrop();
    if (win.isDestroyed()) return;
    lastSpotlightBackdrop = backdropUrl;
    if (backdropUrl) {
      win.webContents.send('spotlight:backdrop', backdropUrl);
    }
    win.setAlwaysOnTop(true, 'floating');
    win.show();
    win.moveTop();
    win.focus();
    win.webContents.send('spotlight:opened');
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('spotlight:request-state');
    }
  };
  if (win.webContents.isLoading()) {
    win.webContents.once('did-finish-load', () => {
      void showIt();
    });
  } else {
    void showIt();
  }
}

function registerGlobalShortcutsFromMap(map: {
  spotlight?: string;
  quickNote?: string;
  toggleMainWindow?: string;
  screenshot?: string;
  pinClipboard?: string;
}): Record<string, boolean> {
  globalShortcut.unregisterAll();
  const registered: Record<string, boolean> = {};
  activeGlobalShortcuts = {
    spotlight: map.spotlight ?? activeGlobalShortcuts.spotlight,
    quickNote: map.quickNote ?? activeGlobalShortcuts.quickNote,
    toggleMainWindow: map.toggleMainWindow ?? activeGlobalShortcuts.toggleMainWindow,
    screenshot: map.screenshot ?? activeGlobalShortcuts.screenshot,
    pinClipboard: map.pinClipboard ?? activeGlobalShortcuts.pinClipboard,
  };

  if (activeGlobalShortcuts.spotlight) {
    try {
      registered.spotlight = globalShortcut.register(activeGlobalShortcuts.spotlight, () => {
        toggleSpotlightWindow();
      });
    } catch {
      registered.spotlight = false;
    }
  }

  if (activeGlobalShortcuts.screenshot) {
    try {
      registered.screenshot = globalShortcut.register(activeGlobalShortcuts.screenshot, () => {
        void startScreenshotCapture();
      });
    } catch {
      registered.screenshot = false;
    }
  }
  if (activeGlobalShortcuts.pinClipboard) {
    try {
      registered.pinClipboard = globalShortcut.register(activeGlobalShortcuts.pinClipboard, () => {
        pinImageFromClipboard();
      });
    } catch {
      registered.pinClipboard = false;
    }
  }
  if (activeGlobalShortcuts.quickNote) {
    try {
      registered.quickNote = globalShortcut.register(activeGlobalShortcuts.quickNote, () => {
        toggleQuickNoteWindow();
      });
    } catch {
      registered.quickNote = false;
    }
  }
  if (activeGlobalShortcuts.toggleMainWindow) {
    try {
      registered.toggleMainWindow = globalShortcut.register(activeGlobalShortcuts.toggleMainWindow, () => {
        if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized()) {
          mainWindow.hide();
        } else {
          showAndFocusMainWindow();
        }
      });
    } catch {
      registered.toggleMainWindow = false;
    }
  }
  return registered;
}

function refreshTrayMenu(): void {
  if (!tray) return;
  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示主窗口',
      click: () => showAndFocusMainWindow(),
    },
    {
      label: `全域截图 (${activeGlobalShortcuts.screenshot || 'F1'})`,
      click: () => void startScreenshotCapture(),
    },
    {
      label: `剪贴板贴图置顶 (${activeGlobalShortcuts.pinClipboard || 'F3'})`,
      click: () => pinImageFromClipboard(),
    },
    {
      label: '自由参考图看板（独立窗）',
      click: () => openRefBoardWindow(),
    },
    {
      label: '浮动速记便利贴',
      click: () => toggleQuickNoteWindow(),
    },
    {
      label: '窗口置顶',
      type: 'checkbox',
      checked: mainAlwaysOnTop,
      click: () => setMainWindowAlwaysOnTop(!mainAlwaysOnTop),
    },
    { type: 'separator' },
    {
      label: '新建文档',
      click: () => sendTrayAction('new-doc'),
    },
    {
      label: '新建文件夹',
      click: () => sendTrayAction('new-folder'),
    },
    {
      label: '今日速记（便利贴墙）',
      click: () => sendTrayAction('quick-note'),
    },
    {
      label: '项目看板与排期',
      click: () => sendTrayAction('open-kanban'),
    },
    {
      label: '立即保存工作区',
      click: () => sendTrayAction('save-now'),
    },
    { type: 'separator' },
    {
      label: '偏好设置',
      click: () => sendTrayAction('open-settings'),
    },
    {
      label: '打开本地数据目录',
      click: async () => {
        const dir = getDataDir();
        await fs.mkdir(dir, { recursive: true });
        await shell.openPath(dir);
      },
    },
    {
      label: '关于随记',
      click: () => sendTrayAction('open-about'),
    },
    { type: 'separator' },
    {
      label: '退出应用',
      click: () => {
        isQuitting = true;
        tray?.destroy();
        tray = null;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(contextMenu);
}

function createTray(): void {
  if (tray) return;
  const pngPath = path.join(__dirname, '../assets/icon.png');
  const icoPath = path.join(__dirname, '../assets/icon.ico');
  let iconImg = fsSync.existsSync(pngPath)
    ? nativeImage.createFromPath(pngPath)
    : nativeImage.createFromPath(icoPath);
  if (iconImg.isEmpty() && fsSync.existsSync(icoPath)) {
    iconImg = nativeImage.createFromPath(icoPath);
  }
  if (!iconImg.isEmpty()) {
    iconImg = iconImg.resize({ width: process.platform === 'win32' ? 32 : 18, height: process.platform === 'win32' ? 32 : 18 });
  }

  tray = new Tray(iconImg);
  tray.setToolTip('随记 — 大纲笔记、思维导图与美学画板');
  refreshTrayMenu();
  tray.on('click', () => {
    if (mainWindow && mainWindow.isVisible() && !mainWindow.isMinimized()) {
      mainWindow.focus();
    } else {
      showAndFocusMainWindow();
    }
  });
  tray.on('double-click', () => showAndFocusMainWindow());
}

if (gotLock) {
  app.whenReady().then(() => {
  setTimeout(() => {
    void getSnipNative()?.start();
  }, 300);
  setTimeout(() => prewarmSnipOverlay(), 800);
    configureMediaSession();
    createWindow();
    try {
      createTray();
    } catch (err) {
      console.error('[tray] failed to create tray:', err);
    }
    // QuickNote & PinImage windows are now lazy-created on demand (with tiny ~30KB code-split bundles) to save ~150MB idle RAM!
    const savedGlobals = readConfig().globalShortcuts;
    registerGlobalShortcutsFromMap({
      spotlight: savedGlobals?.spotlight !== undefined ? savedGlobals.spotlight : 'CommandOrControl+Space',
      quickNote: savedGlobals?.quickNote !== undefined ? savedGlobals.quickNote : 'CommandOrControl+`',
      toggleMainWindow:
        savedGlobals?.toggleMainWindow !== undefined ? savedGlobals.toggleMainWindow : 'CommandOrControl+Shift+M',
      screenshot: savedGlobals?.screenshot !== undefined ? savedGlobals.screenshot : 'F1',
      pinClipboard: savedGlobals?.pinClipboard !== undefined ? savedGlobals.pinClipboard : 'F3',
    });
    app.on('activate', () => {
      showAndFocusMainWindow();
    });
    if (process.env.SUIJI_TEST_SPOTLIGHT === '1') {
      setTimeout(() => toggleSpotlightWindow(), 1600);
    }
  });
}

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (isQuitting && process.platform !== 'darwin') {
    app.quit();
  }
});

// Window controls
ipcMain.handle('window:minimize', () => mainWindow?.minimize());
ipcMain.handle('window:toggle-maximize', () => {
  if (!mainWindow) return false;
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
    return false;
  } else {
    mainWindow.maximize();
    return true;
  }
});
ipcMain.handle('window:close', () => mainWindow?.close());
ipcMain.handle('window:is-maximized', () => mainWindow?.isMaximized() ?? false);

ipcMain.handle('window:set-close-behavior', (_event, behavior: 'ask' | 'tray' | 'quit') => {
  if (behavior === 'ask' || behavior === 'tray' || behavior === 'quit') {
    writeConfigPatch({ closeBehavior: behavior });
  }
});

ipcMain.handle('window:confirm-close', (_event, action: 'tray' | 'quit', remember?: boolean) => {
  if (remember) {
    writeConfigPatch({ closeBehavior: action });
  }
  if (action === 'tray') {
    mainWindow?.hide();
    if (!shownTrayHint && tray && process.platform === 'win32') {
      shownTrayHint = true;
      tray.displayBalloon({
        title: '随记已在后台运行',
        content: '点击或右键右下角托盘图标可快速打开窗口、新建文档或彻底退出。',
      });
    }
  } else {
    isQuitting = true;
    tray?.destroy();
    tray = null;
    app.quit();
  }
});

ipcMain.handle('window:set-theme', (_event, isDark: boolean) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  setImmediate(() => writeConfigPatch({ lastTheme: isDark ? 'dark' : 'light' }));
  if (nativeTheme.themeSource !== (isDark ? 'dark' : 'light')) {
    nativeTheme.themeSource = isDark ? 'dark' : 'light';
  }
  const bg = isDark ? '#1d2028' : '#ffffff';
  if (!USE_ACRYLIC_BACKDROP) {
    mainWindow.setBackgroundColor(bg);
    if (layerNavWindow && !layerNavWindow.isDestroyed()) {
      layerNavWindow.setBackgroundColor(bg);
    }
  }
  for (const w of getAllQuickNoteWindows()) {
    w.webContents.send('window:theme-changed', isDark);
  }
  if (layerNavWindow && !layerNavWindow.isDestroyed()) {
    layerNavWindow.webContents.send('window:theme-changed', isDark);
  }
});

ipcMain.handle('window:set-always-on-top', (_event, on: boolean) => {
  return setMainWindowAlwaysOnTop(on);
});

ipcMain.handle('window:get-always-on-top', () => {
  return mainAlwaysOnTop;
});

ipcMain.handle('quicknote:toggle', () => {
  toggleQuickNoteWindow();
});

ipcMain.handle('quicknote:hide', (event) => {
  const senderWin = BrowserWindow.fromWebContents(event.sender);
  if (senderWin && !senderWin.isDestroyed()) {
    if (extraQuickNoteWindows.has(senderWin)) {
      senderWin.close();
    } else {
      senderWin.hide();
    }
    return;
  }
  if (quickNoteWindow && !quickNoteWindow.isDestroyed()) {
    quickNoteWindow.hide();
  }
});

ipcMain.handle('quicknote:set-pinned', (event, on: boolean) => {
  const pinned = Boolean(on);
  quickNotePinned = pinned;
  const senderWin = BrowserWindow.fromWebContents(event.sender);
  if (senderWin && !senderWin.isDestroyed()) {
    applyWindowAlwaysOnTop(senderWin, pinned);
  } else if (quickNoteWindow && !quickNoteWindow.isDestroyed()) {
    applyWindowAlwaysOnTop(quickNoteWindow, pinned);
  }
  return pinned;
});

ipcMain.handle(
  'quicknote:commit',
  (
    event,
    payload: {
      action: string;
      cfg?: { mode?: string; opacity?: number; tintColor?: string; windowOpacity?: number };
    }
  ) => {
    if (payload.action === 'set-glass' && payload.cfg) {
      ensureQuickGlassHydrated();
      const rawMode = payload.cfg.mode;
      if (rawMode === 'clear' || rawMode === 'frosted' || rawMode === 'solid') {
        lastQuickGlassMode = rawMode;
      }
      if (typeof payload.cfg.opacity === 'number' && Number.isFinite(payload.cfg.opacity)) {
        lastQuickGlassAlpha = Math.max(0, Math.min(0.88, payload.cfg.opacity));
      }
      if (typeof payload.cfg.windowOpacity === 'number' && Number.isFinite(payload.cfg.windowOpacity)) {
        lastQuickWindowOpacity = Math.max(0.45, Math.min(1, payload.cfg.windowOpacity));
      }
      const normalizedCfg = {
        mode: lastQuickGlassMode,
        opacity: lastQuickGlassAlpha,
        tintColor: payload.cfg.tintColor ?? 'neutral',
        windowOpacity: lastQuickWindowOpacity,
      };
      setImmediate(() => writeConfigPatch({ quickNoteGlass: normalizedCfg }));
      for (const w of getAllQuickNoteWindows()) {
        void applyQuickNoteAlwaysActiveGlass(w, lastQuickGlassMode, lastQuickGlassAlpha, lastQuickWindowOpacity);
        if (w.webContents !== event.sender) {
          w.webContents.send('quicknote:glass-synced', normalizedCfg);
        }
      }
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents !== event.sender) {
        mainWindow.webContents.send('quicknote:glass-synced', normalizedCfg);
      }
      return { ok: true };
    }
    if (payload.action === 'open-main') {
      showAndFocusMainWindow();
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('quicknote:commit', payload);
    }
    return { ok: true };
  }
);

ipcMain.handle('quicknote:broadcast-notes', (_event, notes: unknown[]) => {
  for (const w of getAllQuickNoteWindows()) {
    w.webContents.send('quicknote:notes-synced', notes);
  }
});

ipcMain.handle(
  'shortcuts:sync-global',
  (
    _event,
    map: {
      spotlight?: string;
      quickNote?: string;
      toggleMainWindow?: string;
      screenshot?: string;
      pinClipboard?: string;
    }
  ) => {
    writeConfigPatch({ globalShortcuts: map });
    const registered = registerGlobalShortcutsFromMap(map);
    refreshTrayMenu();
    return { ok: true, registered };
  }
);

// Load workspace data (with automatic legacy migration from mubu-next)
ipcMain.handle('storage:load', async () => {
  const filePath = getDataFilePath();
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return { ok: true, data: JSON.parse(raw), path: filePath };
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      for (const legacy of getLegacyPaths()) {
        try {
          const raw = await fs.readFile(legacy, 'utf-8');
          const parsed = JSON.parse(raw);
          await fs.mkdir(path.dirname(filePath), { recursive: true });
          await fs.writeFile(filePath, raw, 'utf-8');
          return { ok: true, data: parsed, path: filePath };
        } catch {
          // try next legacy path
        }
      }
      return { ok: true, data: null, path: filePath };
    }
    return { ok: false, error: String(err), path: filePath };
  }
});

// Save workspace data atomically
ipcMain.handle('storage:save', async (_event, payload: unknown) => {
  const filePath = getDataFilePath();
  const tmpPath = `${filePath}.tmp`;
  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(tmpPath, JSON.stringify(payload, null, 2), 'utf-8');
    await fs.rename(tmpPath, filePath);
    return { ok: true, path: filePath };
  } catch (err) {
    return { ok: false, error: String(err), path: filePath };
  }
});

// Open current local data directory in Explorer
ipcMain.handle('storage:open-dir', async () => {
  const dir = getDataDir();
  await fs.mkdir(dir, { recursive: true });
  await shell.openPath(dir);
  return { ok: true, dir };
});

// Change local data storage directory (migrating workspace JSON + media folder seamlessly)
ipcMain.handle('storage:change-dir', async () => {
  const win = mainWindow;
  const dialogOptions: Electron.OpenDialogOptions = {
    properties: ['openDirectory', 'createDirectory'],
    title: '选择「随记」新的本地数据存放目录',
  };
  const res = win
    ? await dialog.showOpenDialog(win, dialogOptions)
    : await dialog.showOpenDialog(dialogOptions);
  if (res.canceled || res.filePaths.length === 0) return { ok: false, canceled: true };
  const newDir = res.filePaths[0];
  const oldDir = getDataDir();
  if (path.resolve(newDir) === path.resolve(oldDir)) {
    return { ok: true, path: path.join(newDir, 'suiji-workspace.json') };
  }
  try {
    await fs.mkdir(newDir, { recursive: true });
    const oldWs = path.join(oldDir, 'suiji-workspace.json');
    const newWs = path.join(newDir, 'suiji-workspace.json');
    // Copy media directory if present
    const oldMedia = path.join(oldDir, 'media');
    const newMedia = path.join(newDir, 'media');
    if (fsSync.existsSync(oldMedia)) {
      await fs.cp(oldMedia, newMedia, { recursive: true, force: true });
    }
    // Rewrite media file:/// paths inside workspace JSON when copying
    if (fsSync.existsSync(oldWs)) {
      let raw = await fs.readFile(oldWs, 'utf-8');
      const oldPrefix = 'file:///' + oldMedia.replace(/\\/g, '/');
      const newPrefix = 'file:///' + newMedia.replace(/\\/g, '/');
      raw = raw.split(oldPrefix).join(newPrefix);
      await fs.writeFile(newWs, raw, 'utf-8');
    }
    if (!isPortableRun()) {
      await fs.mkdir(path.dirname(getConfigPath()), { recursive: true });
      await fs.writeFile(getConfigPath(), JSON.stringify({ customDataDir: newDir }, null, 2), 'utf-8');
    }
    return { ok: true, path: newWs, dir: newDir };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

// One-click PC Migration Archive Export (.zip containing suiji-workspace.json + entire media/ folder!)
ipcMain.handle('storage:export-migration', async () => {
  const win = mainWindow;
  const defaultName = `随记-换机迁移包-${new Date().toISOString().slice(0, 10)}.zip`;
  const dialogOptions = {
    defaultPath: defaultName,
    filters: [{ name: '随记一键换机迁移包 (.zip)', extensions: ['zip'] }],
  };
  const res = win
    ? await dialog.showSaveDialog(win, dialogOptions)
    : await dialog.showSaveDialog(dialogOptions);
  if (res.canceled || !res.filePath) return { ok: false, canceled: true };
  const dir = getDataDir();
  const stageDir = path.join(app.getPath('temp'), `suiji-mig-${Date.now()}`);
  try {
    await fs.mkdir(stageDir, { recursive: true });
    const wsFile = path.join(dir, 'suiji-workspace.json');
    if (fsSync.existsSync(wsFile)) {
      await fs.copyFile(wsFile, path.join(stageDir, 'suiji-workspace.json'));
    }
    const mediaDir = path.join(dir, 'media');
    if (fsSync.existsSync(mediaDir)) {
      await fs.cp(mediaDir, path.join(stageDir, 'media'), { recursive: true });
    }
    if (fsSync.existsSync(res.filePath)) await fs.unlink(res.filePath);
    await execFileAsync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        `Compress-Archive -Path "${stageDir}\\*" -DestinationPath "${res.filePath}" -Force`,
      ],
      { timeout: 180000 }
    );
    await fs.rm(stageDir, { recursive: true, force: true }).catch(() => {});
    return { ok: true, filePath: res.filePath };
  } catch (err) {
    await fs.rm(stageDir, { recursive: true, force: true }).catch(() => {});
    return { ok: false, error: String(err) };
  }
});

// One-click PC Migration Archive Import (.zip -> restores workspace + media + auto-fixes file:/// media paths!)
ipcMain.handle('storage:import-migration', async () => {
  const win = mainWindow;
  const dialogOptions: Electron.OpenDialogOptions = {
    properties: ['openFile'],
    filters: [{ name: '随记一键换机迁移包 (.zip)', extensions: ['zip'] }],
  };
  const res = win
    ? await dialog.showOpenDialog(win, dialogOptions)
    : await dialog.showOpenDialog(dialogOptions);
  if (res.canceled || res.filePaths.length === 0) return { ok: false, canceled: true };
  const zipPath = res.filePaths[0];
  const dir = getDataDir();
  const extractDir = path.join(app.getPath('temp'), `suiji-imp-${Date.now()}`);
  try {
    await fs.mkdir(extractDir, { recursive: true });
    await execFileAsync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        `Expand-Archive -Path "${zipPath}" -DestinationPath "${extractDir}" -Force`,
      ],
      { timeout: 180000 }
    );
    const extractedWs = path.join(extractDir, 'suiji-workspace.json');
    if (!fsSync.existsSync(extractedWs)) {
      throw new Error('压缩包中未找到 suiji-workspace.json，请确认是否为随记迁移包');
    }
    const targetMedia = path.join(dir, 'media');
    await fs.mkdir(targetMedia, { recursive: true });
    const extractedMedia = path.join(extractDir, 'media');
    if (fsSync.existsSync(extractedMedia)) {
      await fs.cp(extractedMedia, targetMedia, { recursive: true, force: true });
    }
    let raw = await fs.readFile(extractedWs, 'utf-8');
    // Rewrite any old computer's file:///.../media/ paths to this computer's targetMedia!
    const newPrefix = 'file:///' + targetMedia.replace(/\\/g, '/') + '/';
    raw = raw.replace(/file:\/\/\/[^"'\s]+?\/media\//gi, newPrefix);
    const parsed = JSON.parse(raw);
    const targetWs = path.join(dir, 'suiji-workspace.json');
    await fs.writeFile(targetWs, JSON.stringify(parsed, null, 2), 'utf-8');
    await fs.rm(extractDir, { recursive: true, force: true }).catch(() => {});
    return { ok: true, data: parsed, path: targetWs };
  } catch (err) {
    await fs.rm(extractDir, { recursive: true, force: true }).catch(() => {});
    return { ok: false, error: String(err) };
  }
});

// Helper to inline local file:/// images into base64 data URLs when sharing a folder/doc package to someone else
async function inlineLocalImagesInNodes(nodes: Record<string, unknown>[]): Promise<void> {
  const inlineUrl = async (u: unknown): Promise<unknown> => {
    if (typeof u !== 'string' || !u.startsWith('file:///')) return u;
    try {
      const localPath = decodeURIComponent(u.replace(/^file:\/\/\//, ''));
      const buf = await fs.readFile(localPath);
      const ext = path.extname(localPath).toLowerCase().slice(1);
      const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'jpg' ? 'image/jpeg' : `image/${ext || 'png'}`;
      return `data:${mime};base64,${buf.toString('base64')}`;
    } catch {
      return u;
    }
  };
  for (const n of nodes) {
    if (n.image) n.image = await inlineUrl(n.image);
    if (Array.isArray(n.images)) {
      n.images = await Promise.all(n.images.map(inlineUrl));
    }
    if (Array.isArray(n.children)) {
      await inlineLocalImagesInNodes(n.children as Record<string, unknown>[]);
    }
  }
}

// Export a folder (with subfolders & docs) or single document as a portable .suiji share package (with embedded images!)
ipcMain.handle(
  'share:export-package',
  async (_event, options: { defaultName: string; payload: { kind: string; exportedAt: number; folders: unknown[]; documents: Record<string, unknown>[] } }) => {
    const win = mainWindow;
    const dialogOptions = {
      defaultPath: options.defaultName.endsWith('.suiji') ? options.defaultName : `${options.defaultName}.suiji`,
      filters: [{ name: '随记分享包 (.suiji)', extensions: ['suiji'] }],
    };
    const res = win
      ? await dialog.showSaveDialog(win, dialogOptions)
      : await dialog.showSaveDialog(dialogOptions);
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    try {
      const cloned = JSON.parse(JSON.stringify(options.payload));
      if (Array.isArray(cloned.documents)) {
        for (const d of cloned.documents) {
          if (Array.isArray(d.nodes)) {
            await inlineLocalImagesInNodes(d.nodes);
          }
        }
      }
      await fs.writeFile(res.filePath, JSON.stringify(cloned, null, 2), 'utf-8');
      return { ok: true, filePath: res.filePath };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  }
);

// Export file (text or base64 binary)
ipcMain.handle(
  'file:export',
  async (
    _event,
    options: {
      defaultName: string;
      filters: { name: string; extensions: string[] }[];
      content: string;
      isBase64?: boolean;
    }
  ) => {
    const win = mainWindow;
    const dialogOptions = { defaultPath: options.defaultName, filters: options.filters };
    const res = win
      ? await dialog.showSaveDialog(win, dialogOptions)
      : await dialog.showSaveDialog(dialogOptions);
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    try {
      if (options.isBase64) {
        const base64Data = options.content.replace(/^data:[^;]+;base64,/, '');
        await fs.writeFile(res.filePath, Buffer.from(base64Data, 'base64'));
      } else {
        await fs.writeFile(res.filePath, options.content, 'utf-8');
      }
      return { ok: true, filePath: res.filePath };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  }
);

// Helper: render HTML in an offscreen BrowserWindow for high-DPI PDF or PNG export
async function renderHtmlOffscreen<T>(
  html: string,
  width: number,
  fn: (win: BrowserWindow) => Promise<T>
): Promise<T> {
  const hidden = new BrowserWindow({
    width,
    height: 900,
    show: false,
    backgroundColor: '#ffffff',
    webPreferences: {
      offscreen: false,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
    },
  });
  try {
    const tmpHtml = path.join(app.getPath('temp'), `suiji-render-${Date.now()}-${Math.random().toString(36).slice(2)}.html`);
    await fs.writeFile(tmpHtml, html, 'utf-8');
    await hidden.loadFile(tmpHtml);
    await new Promise((r) => setTimeout(r, 300));
    const result = await fn(hidden);
    fs.unlink(tmpHtml).catch(() => {});
    return result;
  } finally {
    if (!hidden.isDestroyed()) hidden.destroy();
  }
}

// Export HTML as native vector PDF
ipcMain.handle('export:pdf', async (_event, options: { defaultName: string; html: string }) => {
  const win = mainWindow;
  const dialogOptions = {
    defaultPath: options.defaultName.endsWith('.pdf') ? options.defaultName : `${options.defaultName}.pdf`,
    filters: [{ name: 'PDF 文档', extensions: ['pdf'] }],
  };
  const res = win
    ? await dialog.showSaveDialog(win, dialogOptions)
    : await dialog.showSaveDialog(dialogOptions);
  if (res.canceled || !res.filePath) return { ok: false, canceled: true };
  try {
    const pdfBuf = await renderHtmlOffscreen(options.html, 860, async (hw) => {
      return hw.webContents.printToPDF({
        printBackground: true,
        margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
        pageSize: 'A4',
      });
    });
    await fs.writeFile(res.filePath, pdfBuf);
    return { ok: true, filePath: res.filePath };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

// Export or copy HTML snippet/document as crisp high-DPI PNG
ipcMain.handle(
  'export:png',
  async (
    _event,
    options: { defaultName?: string; html: string; copyOnly?: boolean; width?: number }
  ) => {
    try {
      const targetW = options.width ?? 860;
      const img = await renderHtmlOffscreen(options.html, targetW, async (hw) => {
        const h: number = await hw.webContents.executeJavaScript(
          `Math.min(12000, Math.max(120, Math.ceil(document.documentElement.scrollHeight)))`
        );
        hw.setContentSize(targetW, h);
        await new Promise((r) => setTimeout(r, 180));
        return hw.webContents.capturePage({ x: 0, y: 0, width: targetW, height: h });
      });

      if (options.copyOnly) {
        clipboard.writeImage(img);
        return { ok: true, copied: true };
      }

      const win = mainWindow;
      const defaultName = options.defaultName || 'suiji-export.png';
      const dialogOptions = {
        defaultPath: defaultName.endsWith('.png') ? defaultName : `${defaultName}.png`,
        filters: [{ name: 'PNG 图片', extensions: ['png'] }],
      };
      const res = win
        ? await dialog.showSaveDialog(win, dialogOptions)
        : await dialog.showSaveDialog(dialogOptions);
      if (res.canceled || !res.filePath) return { ok: false, canceled: true };
      await fs.writeFile(res.filePath, img.toPNG());
      return { ok: true, filePath: res.filePath };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  }
);

ipcMain.handle('clipboard:write-png', (_event, dataUrl: string) => {
  try {
    const img = nativeImage.createFromDataURL(dataUrl);
    clipboard.writeImage(img);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

async function showOpenDialogSafe(
  event: Electron.IpcMainInvokeEvent,
  dialogOptions: Electron.OpenDialogOptions
): Promise<Electron.OpenDialogReturnValue> {
  const fromSpotlight = Boolean(
    spotlightWindow &&
      !spotlightWindow.isDestroyed() &&
      event.sender.id === spotlightWindow.webContents.id
  );
  const parentWin = fromSpotlight ? spotlightWindow : mainWindow;
  if (fromSpotlight) spotlightDialogDepth += 1;
  try {
    return parentWin && !parentWin.isDestroyed()
      ? await dialog.showOpenDialog(parentWin, dialogOptions)
      : await dialog.showOpenDialog(dialogOptions);
  } finally {
    if (fromSpotlight) {
      spotlightDialogDepth = Math.max(0, spotlightDialogDepth - 1);
      if (spotlightWindow && !spotlightWindow.isDestroyed()) {
        spotlightWindow.show();
        spotlightWindow.focus();
      }
    }
  }
}

// Import outline file
ipcMain.handle('file:import', async (event) => {
  const dialogOptions: Electron.OpenDialogOptions = {
    properties: ['openFile'],
    filters: [
      { name: '支持的大纲与分享包', extensions: ['suiji', 'opml', 'md', 'markdown', 'json', 'txt'] },
      { name: '随记分享包 (.suiji)', extensions: ['suiji'] },
      { name: 'OPML (兼容幕布/XMind/WorkFlowy)', extensions: ['opml'] },
      { name: 'Markdown', extensions: ['md', 'markdown'] },
      { name: 'JSON 备份', extensions: ['json'] },
    ],
  };
  const res = await showOpenDialogSafe(event, dialogOptions);
  if (res.canceled || res.filePaths.length === 0) return { ok: false, canceled: true };
  const filePath = res.filePaths[0];
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    return {
      ok: true,
      filePath,
      fileName: path.basename(filePath),
      ext: path.extname(filePath).toLowerCase(),
      content,
    };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

// Pick custom font file (.ttf / .otf / .woff2 / .woff)
ipcMain.handle('file:pick-font', async () => {
  const win = mainWindow;
  const dialogOptions: Electron.OpenDialogOptions = {
    properties: ['openFile'],
    filters: [{ name: '字体文件', extensions: ['ttf', 'otf', 'woff2', 'woff'] }],
  };
  const res = win
    ? await dialog.showOpenDialog(win, dialogOptions)
    : await dialog.showOpenDialog(dialogOptions);
  if (res.canceled || res.filePaths.length === 0) return { ok: false, canceled: true };
  const filePath = res.filePaths[0];
  try {
    const buf = await fs.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase().slice(1);
    const mime =
      ext === 'woff2'
        ? 'font/woff2'
        : ext === 'woff'
        ? 'font/woff'
        : ext === 'otf'
        ? 'font/otf'
        : 'font/ttf';
    const name = path.basename(filePath, path.extname(filePath));
    return {
      ok: true,
      name,
      dataUrl: `data:${mime};base64,${buf.toString('base64')}`,
    };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

// Pick local image
ipcMain.handle('file:pick-image', async (event) => {
  const dialogOptions: Electron.OpenDialogOptions = {
    properties: ['openFile'],
    filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'] }],
  };
  const res = await showOpenDialogSafe(event, dialogOptions);
  if (res.canceled || res.filePaths.length === 0) return { ok: false, canceled: true };
  const filePath = res.filePaths[0];
  try {
    const buf = await fs.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase().slice(1);
    const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'jpg' ? 'image/jpeg' : `image/${ext || 'png'}`;
    return { ok: true, dataUrl: `data:${mime};base64,${buf.toString('base64')}`, fileName: path.basename(filePath) };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

// Pick local video or audio file
ipcMain.handle('file:pick-media', async (event, kind: 'video' | 'audio') => {
  const filters =
    kind === 'video'
      ? [{ name: '视频文件', extensions: ['mp4', 'webm', 'mov', 'mkv', 'm4v'] }]
      : [
          {
            name: '音频 / 加密音乐 / 歌词',
            extensions: ['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac', 'webm', 'ncm', 'uc', 'qmc0', 'qmc3', 'qmcflac', 'qmcogg', 'kwm', 'lrc'],
          },
        ];
  const dialogOptions: Electron.OpenDialogOptions = { properties: ['openFile'], filters };
  const res = await showOpenDialogSafe(event, dialogOptions);
  if (res.canceled || res.filePaths.length === 0) return { ok: false, canceled: true };
  const filePath = res.filePaths[0];
  const fileUrl = `file:///${filePath.replace(/\\/g, '/')}`;
  return { ok: true, filePath, fileUrl, fileName: path.basename(filePath) };
});

// Minimal zero-dependency ZIP entry reader for extracting word/document.xml from .docx
function readZipEntry(buf: Buffer, targetName: string): Buffer | null {
  let offset = buf.length - 22;
  while (offset >= 0 && buf.readUInt32LE(offset) !== 0x06054b50) {
    offset--;
  }
  if (offset < 0) return null;
  const cdSize = buf.readUInt32LE(offset + 12);
  const cdOffset = buf.readUInt32LE(offset + 16);
  let pos = cdOffset;
  const end = cdOffset + cdSize;
  while (pos < end) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) break;
    const compMethod = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localHeaderOffset = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString('utf-8');
    if (name === targetName) {
      const lNameLen = buf.readUInt16LE(localHeaderOffset + 26);
      const lExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
      const compressed = buf.subarray(dataStart, dataStart + compSize);
      if (compMethod === 0) return compressed;
      if (compMethod === 8) return zlib.inflateRawSync(compressed);
      return null;
    }
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

async function extractReadableTextFromFile(filePath: string): Promise<{
  text: string;
  ext: string;
  fileName: string;
  size: number;
  warning?: string;
}> {
  const ext = path.extname(filePath).toLowerCase();
  const fileName = path.basename(filePath);
  const stat = await fs.stat(filePath);
  const buf = await fs.readFile(filePath);
  let text = '';
  let warning: string | undefined;

  if (ext === '.docx') {
    const xmlBuf = readZipEntry(buf, 'word/document.xml');
    if (xmlBuf) {
      const xml = xmlBuf.toString('utf-8');
      text = xml
        .replace(/<w:p[^>]*>/g, '\n')
        .replace(/<w:tab\/>/g, '\t')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    }
  } else if (ext === '.pdf') {
    const rawLatin = buf.toString('latin1');
    const chunks: string[] = [];
    const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let m: RegExpExecArray | null;
    while ((m = streamRegex.exec(rawLatin)) !== null) {
      let content = m[1];
      try {
        const inflated = zlib.inflateSync(Buffer.from(content, 'latin1'));
        content = inflated.toString('latin1');
      } catch {
        // uncompressed stream
      }
      const tjMatches = content.matchAll(/\(([^()]*)\)\s*Tj/g);
      for (const tm of tjMatches) {
        const s = tm[1].replace(/\\([()\\])/g, '$1').trim();
        if (s) chunks.push(s);
      }
    }
    if (chunks.join('').length < 30) {
      try {
        const pyCode = `
import sys
p = sys.argv[1]
txt = ''
for mod in ('fitz', 'pypdf', 'PyPDF2', 'pdfplumber'):
    try:
        if mod == 'fitz':
            import fitz
            txt = '\\n'.join(pg.get_text() for pg in fitz.open(p))
        elif mod == 'pypdf':
            import pypdf
            txt = '\\n'.join(pg.extract_text() or '' for pg in pypdf.PdfReader(p).pages)
        elif mod == 'PyPDF2':
            import PyPDF2
            txt = '\\n'.join(pg.extract_text() or '' for pg in PyPDF2.PdfReader(p).pages)
        elif mod == 'pdfplumber':
            import pdfplumber
            with pdfplumber.open(p) as pdf:
                txt = '\\n'.join(pg.extract_text() or '' for pg in pdf.pages)
        if txt.strip(): break
    except Exception:
        pass
sys.stdout.write(txt)
`;
        const { stdout } = await execFileAsync('python', ['-c', pyCode, filePath], { timeout: 15000 });
        if (stdout.trim()) text = stdout.trim();
      } catch {
        // ignore if python pdf lib unavailable
      }
    }
    if (!text) {
      text = chunks.join(' ').trim();
    }
    if (!text) {
      warning = '该 PDF 可能是扫描图片版或采用了特殊加密编码；你可以截图后使用「图片识别 OCR」提取文字。';
    }
  } else if (ext === '.html' || ext === '.htm' || ext === '.doc') {
    const raw = buf.toString('utf-8');
    text = raw
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<(p|div|li|h[1-6]|br|tr)[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } else {
    text = buf.toString('utf-8');
  }

  return { text, ext, fileName, size: stat.size, warning };
}

// Extract readable text from .docx, .pdf, .md, .txt, .html, .doc
ipcMain.handle('doc:pick-and-extract', async (event) => {
  const dialogOptions: Electron.OpenDialogOptions = {
    properties: ['openFile'],
    filters: [
      { name: '文档文件 (Word / PDF / Markdown / TXT / HTML)', extensions: ['docx', 'doc', 'pdf', 'md', 'txt', 'html', 'htm'] },
    ],
  };
  const res = await showOpenDialogSafe(event, dialogOptions);
  if (res.canceled || res.filePaths.length === 0) return { ok: false, canceled: true };
  const filePath = res.filePaths[0];
  try {
    const extracted = await extractReadableTextFromFile(filePath);
    return { ok: true, filePath, ...extracted };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

// ==================== AI Local File & Knowledge Vault Bridge (Read-Only) ====================

const AI_IGNORED_DIRS = new Set([
  '.git',
  'node_modules',
  '.trash',
  '.obsidian',
  '.stversions',
  '.vscode',
  '.idea',
  '__pycache__',
  '$recycle.bin',
  'system volume information',
]);

const AI_NOTE_EXTENSIONS = new Set([
  '.md',
  '.markdown',
  '.txt',
  '.opml',
  '.html',
  '.htm',
  '.docx',
]);

const AI_READABLE_EXTENSIONS = new Set([
  ...AI_NOTE_EXTENSIONS,
  '.pdf',
  '.doc',
  '.json',
  '.csv',
  '.tsv',
  '.yaml',
  '.yml',
  '.xml',
  '.ini',
  '.toml',
  '.log',
  '.js',
  '.ts',
  '.tsx',
  '.jsx',
  '.py',
  '.css',
  '.sql',
  '.sh',
  '.ps1',
  '.canvas',
]);

const AI_IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.svg']);

function isBlockedSensitivePath(targetPath: string): boolean {
  const norm = path.resolve(targetPath).replace(/\\/g, '/').toLowerCase();
  const blockedPatterns = [
    /\/\.ssh(\/|$)/,
    /\/\.gnupg(\/|$)/,
    /\/\.aws(\/|$)/,
    /\/appdata\/local\/google\/chrome\/user data(\/|$)/,
    /\/appdata\/local\/microsoft\/edge\/user data(\/|$)/,
    /^[a-z]:\/windows\/system32(\/|$)/,
    /^\/etc\/shadow$/,
    /^\/etc\/passwd$/,
  ];
  return blockedPatterns.some((re) => re.test(norm));
}

async function detectKnowledgeSourceType(dirPath: string): Promise<'obsidian' | 'logseq' | 'notion' | 'generic'> {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    const names = new Set(entries.map((e) => e.name.toLowerCase()));
    if (names.has('.obsidian')) return 'obsidian';
    if (names.has('logseq') && (names.has('pages') || names.has('journals'))) return 'logseq';
    // Notion exports typically have 32-hex UUID suffix on folders/md files
    const hasNotionUuid = entries.some((e) => /\s[0-9a-f]{32}(\.md|\.csv)?$/i.test(e.name));
    if (hasNotionUuid) return 'notion';
  } catch {
    // ignore
  }
  return 'generic';
}

function getImageMimeByExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.webp':
      return 'image/webp';
    case '.gif':
      return 'image/gif';
    case '.bmp':
      return 'image/bmp';
    case '.svg':
      return 'image/svg+xml';
    default:
      return 'image/png';
  }
}

ipcMain.handle('ai:pick-local-folder', async (event) => {
  const res = await showOpenDialogSafe(event, {
    title: '选择本地文件夹 / Obsidian 笔记库',
    properties: ['openDirectory'],
  });
  if (res.canceled || res.filePaths.length === 0) return { ok: false, canceled: true };
  const dir = res.filePaths[0];
  try {
    const sourceType = await detectKnowledgeSourceType(dir);
    let totalFiles = 0;
    let noteFiles = 0;
    const walkCount = async (cur: string, depth: number) => {
      if (depth > 5 || totalFiles > 5000) return;
      const items = await fs.readdir(cur, { withFileTypes: true }).catch(() => []);
      for (const item of items) {
        if (item.isDirectory()) {
          if (AI_IGNORED_DIRS.has(item.name.toLowerCase())) continue;
          await walkCount(path.join(cur, item.name), depth + 1);
        } else if (item.isFile()) {
          totalFiles++;
          const ext = path.extname(item.name).toLowerCase();
          if (AI_NOTE_EXTENSIONS.has(ext)) noteFiles++;
        }
      }
    };
    await walkCount(dir, 0);
    return {
      ok: true,
      dir,
      name: path.basename(dir),
      sourceType,
      totalFiles,
      noteFiles,
    };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

ipcMain.handle(
  'ai:list-local-dir',
  async (
    _event,
    options: { dirPath: string; maxDepth?: number; maxEntries?: number; includeHidden?: boolean }
  ) => {
    try {
      const rawPath = (options?.dirPath || '').trim().replace(/^["']|["']$/g, '');
      if (!rawPath) return { ok: false, error: '路径不能为空' };
      const resolved = path.resolve(rawPath);
      if (isBlockedSensitivePath(resolved)) {
        return { ok: false, error: '出于安全保护，禁止读取该系统或凭证目录' };
      }
      const stat = await fs.stat(resolved);
      if (!stat.isDirectory()) {
        return { ok: false, error: `该路径不是文件夹：${resolved}` };
      }

      const maxDepth = Math.min(Math.max(options.maxDepth ?? 3, 1), 6);
      const maxEntries = Math.min(Math.max(options.maxEntries ?? 250, 20), 800);
      const includeHidden = Boolean(options.includeHidden);
      const sourceType = await detectKnowledgeSourceType(resolved);

      const entries: Array<{
        relativePath: string;
        fullPath: string;
        type: 'dir' | 'file';
        ext?: string;
        size?: number;
      }> = [];
      const extCounts: Record<string, number> = {};
      let truncated = false;
      let totalNoteFiles = 0;

      const walk = async (cur: string, relBase: string, depth: number) => {
        if (depth > maxDepth || entries.length >= maxEntries) {
          if (entries.length >= maxEntries) truncated = true;
          return;
        }
        const items = await fs.readdir(cur, { withFileTypes: true }).catch(() => []);
        items.sort((a, b) => {
          if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
          return a.name.localeCompare(b.name, 'zh-CN');
        });
        for (const item of items) {
          if (entries.length >= maxEntries) {
            truncated = true;
            return;
          }
          const lower = item.name.toLowerCase();
          if (!includeHidden && item.name.startsWith('.')) continue;
          if (item.isDirectory() && AI_IGNORED_DIRS.has(lower)) continue;

          const fullPath = path.join(cur, item.name);
          const relativePath = relBase ? `${relBase}/${item.name}` : item.name;
          if (item.isDirectory()) {
            entries.push({ relativePath, fullPath, type: 'dir' });
            await walk(fullPath, relativePath, depth + 1);
          } else if (item.isFile()) {
            const ext = path.extname(item.name).toLowerCase();
            extCounts[ext || '(无后缀)'] = (extCounts[ext || '(无后缀)'] || 0) + 1;
            if (AI_NOTE_EXTENSIONS.has(ext)) totalNoteFiles++;
            let size = 0;
            try {
              size = (await fs.stat(fullPath)).size;
            } catch {
              // ignore
            }
            entries.push({ relativePath, fullPath, type: 'file', ext, size });
          }
        }
      };

      await walk(resolved, '', 0);
      return {
        ok: true,
        dirPath: resolved,
        name: path.basename(resolved),
        sourceType,
        entries,
        extCounts,
        totalNoteFiles,
        truncated,
      };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  }
);

ipcMain.handle(
  'ai:read-local-file',
  async (_event, options: { filePath: string; maxChars?: number }) => {
    try {
      const rawPath = (options?.filePath || '').trim().replace(/^["']|["']$/g, '');
      if (!rawPath) return { ok: false, error: '文件路径不能为空' };
      const resolved = path.resolve(rawPath);
      if (isBlockedSensitivePath(resolved)) {
        return { ok: false, error: '出于安全保护，禁止读取该系统或凭证文件' };
      }
      const stat = await fs.stat(resolved);
      if (!stat.isFile()) {
        return { ok: false, error: `该路径不是文件：${resolved}` };
      }
      if (stat.size > 20 * 1024 * 1024) {
        return { ok: false, error: '文件超过 20MB，暂不支持直接全文读取' };
      }
      const ext = path.extname(resolved).toLowerCase();
      if (ext && !AI_READABLE_EXTENSIONS.has(ext)) {
        return {
          ok: false,
          error: `暂不支持直接读取 ${ext} 二进制文件（支持 md / txt / opml / docx / pdf / html / json / csv 等文本与文档格式）`,
        };
      }
      const extracted = await extractReadableTextFromFile(resolved);
      const maxChars = Math.min(Math.max(options.maxChars ?? 12000, 500), 60000);
      const truncated = extracted.text.length > maxChars;
      return {
        ok: true,
        filePath: resolved,
        fileName: extracted.fileName,
        ext: extracted.ext,
        size: extracted.size,
        content: truncated ? extracted.text.slice(0, maxChars) : extracted.text,
        truncated,
        totalChars: extracted.text.length,
        warning: extracted.warning,
      };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  }
);

ipcMain.handle(
  'ai:search-local-files',
  async (
    _event,
    options: { dirPath: string; query: string; ext?: string; searchContent?: boolean; maxResults?: number }
  ) => {
    try {
      const rawPath = (options?.dirPath || '').trim().replace(/^["']|["']$/g, '');
      const query = (options?.query || '').trim().toLowerCase();
      if (!rawPath || !query) return { ok: false, error: '目录路径与关键词不能为空' };
      const resolved = path.resolve(rawPath);
      if (isBlockedSensitivePath(resolved)) {
        return { ok: false, error: '出于安全保护，禁止搜索该目录' };
      }
      const extFilter = options.ext ? options.ext.toLowerCase() : '';
      const searchContent = options.searchContent !== false;
      const maxResults = Math.min(Math.max(options.maxResults ?? 25, 1), 60);
      const matches: Array<{
        relativePath: string;
        fullPath: string;
        matchedIn: 'name' | 'content';
        snippet?: string;
      }> = [];
      let scanned = 0;

      const walk = async (cur: string, relBase: string, depth: number) => {
        if (depth > 6 || matches.length >= maxResults || scanned > 2000) return;
        const items = await fs.readdir(cur, { withFileTypes: true }).catch(() => []);
        for (const item of items) {
          if (matches.length >= maxResults || scanned > 2000) return;
          if (item.name.startsWith('.')) continue;
          if (item.isDirectory()) {
            if (AI_IGNORED_DIRS.has(item.name.toLowerCase())) continue;
            await walk(path.join(cur, item.name), relBase ? `${relBase}/${item.name}` : item.name, depth + 1);
          } else if (item.isFile()) {
            const ext = path.extname(item.name).toLowerCase();
            if (extFilter && ext !== extFilter) continue;
            scanned++;
            const fullPath = path.join(cur, item.name);
            const relativePath = relBase ? `${relBase}/${item.name}` : item.name;
            if (item.name.toLowerCase().includes(query) || relativePath.toLowerCase().includes(query)) {
              matches.push({ relativePath, fullPath, matchedIn: 'name' });
              continue;
            }
            if (searchContent && AI_NOTE_EXTENSIONS.has(ext) && ext !== '.docx') {
              try {
                const st = await fs.stat(fullPath);
                if (st.size <= 512 * 1024) {
                  const text = await fs.readFile(fullPath, 'utf-8');
                  const idx = text.toLowerCase().indexOf(query);
                  if (idx !== -1) {
                    const start = Math.max(0, idx - 60);
                    const end = Math.min(text.length, idx + query.length + 100);
                    matches.push({
                      relativePath,
                      fullPath,
                      matchedIn: 'content',
                      snippet: text.slice(start, end).replace(/\s+/g, ' ').trim(),
                    });
                  }
                }
              } catch {
                // ignore unreadable file
              }
            }
          }
        }
      };

      await walk(resolved, '', 0);
      return { ok: true, dirPath: resolved, query, matches, scanned };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  }
);

ipcMain.handle(
  'ai:scan-knowledge-folder',
  async (
    _event,
    options: {
      dirPath: string;
      includeExtensions?: string[];
      excludeFolders?: string[];
      includePaths?: string[];
      importImages?: boolean;
      maxFiles?: number;
    }
  ) => {
    try {
      const rawPath = (options?.dirPath || '').trim().replace(/^["']|["']$/g, '');
      if (!rawPath) return { ok: false, error: '路径不能为空' };
      const resolved = path.resolve(rawPath);
      if (isBlockedSensitivePath(resolved)) {
        return { ok: false, error: '出于安全保护，禁止读取该目录' };
      }
      const stat = await fs.stat(resolved);
      if (!stat.isDirectory()) {
        return { ok: false, error: `该路径不是文件夹：${resolved}` };
      }

      const sourceType = await detectKnowledgeSourceType(resolved);
      const allowedExts = new Set(
        options.includeExtensions && options.includeExtensions.length > 0
          ? options.includeExtensions.map((e) => (e.startsWith('.') ? e.toLowerCase() : `.${e.toLowerCase()}`))
          : Array.from(AI_NOTE_EXTENSIONS)
      );
      const excludedDirs = new Set([
        ...AI_IGNORED_DIRS,
        ...(options.excludeFolders || []).map((f) => f.trim().toLowerCase()),
      ]);
      const importImages = options.importImages !== false;
      const maxFiles = Math.min(Math.max(options.maxFiles ?? 200, 1), 500);

      // Build image filename -> fullPath index for Obsidian shortest-path ![[img.png]] embeds
      const imageByBasename = new Map<string, string>();
      const notePaths: Array<{ fullPath: string; relativePath: string; ext: string }> = [];

      const collect = async (cur: string, relBase: string, depth: number) => {
        if (depth > 8) return;
        const items = await fs.readdir(cur, { withFileTypes: true }).catch(() => []);
        items.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
        for (const item of items) {
          if (item.name.startsWith('.')) continue;
          const lower = item.name.toLowerCase();
          const fullPath = path.join(cur, item.name);
          const relativePath = relBase ? `${relBase}/${item.name}` : item.name;
          if (item.isDirectory()) {
            if (excludedDirs.has(lower) || excludedDirs.has(relativePath.toLowerCase())) continue;
            await collect(fullPath, relativePath, depth + 1);
          } else if (item.isFile()) {
            const ext = path.extname(item.name).toLowerCase();
            if (importImages && AI_IMAGE_EXTENSIONS.has(ext)) {
              if (!imageByBasename.has(lower)) imageByBasename.set(lower, fullPath);
            }
            if (allowedExts.has(ext)) {
              if (options.includePaths && options.includePaths.length > 0) {
                const normRel = relativePath.replace(/\\/g, '/').toLowerCase();
                const matched = options.includePaths.some((p) => {
                  const clean = p.replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase();
                  return normRel === clean || normRel.startsWith(`${clean}/`) || fullPath.toLowerCase() === p.toLowerCase();
                });
                if (!matched) continue;
              }
              notePaths.push({ fullPath, relativePath, ext });
            }
          }
        }
      };

      await collect(resolved, '', 0);
      const totalMatched = notePaths.length;
      const selectedNotes = notePaths.slice(0, maxFiles);
      const imageCache = new Map<string, string>();
      let importedImagesCount = 0;

      const resolveImageRef = async (rawRef: string, noteDir: string): Promise<string | null> => {
        if (!importImages) return null;
        let clean = rawRef.split('|')[0].split('#')[0].trim();
        try {
          clean = decodeURIComponent(clean);
        } catch {
          // keep original
        }
        if (!clean || /^https?:\/\//i.test(clean) || /^data:/i.test(clean)) return null;
        const ext = path.extname(clean).toLowerCase();
        if (!AI_IMAGE_EXTENSIONS.has(ext)) return null;

        const candidates = [
          path.resolve(noteDir, clean),
          path.resolve(resolved, clean),
          imageByBasename.get(path.basename(clean).toLowerCase()) || '',
        ].filter(Boolean);

        for (const cand of candidates) {
          if (imageCache.has(cand)) return imageCache.get(cand)!;
          try {
            const st = await fs.stat(cand);
            if (!st.isFile() || st.size > 2.5 * 1024 * 1024) continue;
            const buf = await fs.readFile(cand);
            const dataUrl = `data:${getImageMimeByExt(path.extname(cand))};base64,${buf.toString('base64')}`;
            imageCache.set(cand, dataUrl);
            importedImagesCount++;
            return dataUrl;
          } catch {
            // try next candidate
          }
        }
        return null;
      };

      const files: Array<{
        relativePath: string;
        folderPath: string;
        fileName: string;
        ext: string;
        content: string;
        images: Record<string, string>;
      }> = [];

      for (const item of selectedNotes) {
        try {
          const extracted = await extractReadableTextFromFile(item.fullPath);
          const relDir = path.dirname(item.relativePath).replace(/\\/g, '/');
          const folderPath = relDir === '.' ? '' : relDir;
          const images: Record<string, string> = {};

          if (importImages && (item.ext === '.md' || item.ext === '.markdown')) {
            const noteDir = path.dirname(item.fullPath);
            // Obsidian ![[image.png]] or ![[folder/image.png|400]]
            const wikiImgs = extracted.text.matchAll(/!\[\[([^\]]+)\]\]/g);
            for (const m of wikiImgs) {
              const ref = m[1].trim();
              if (!images[ref]) {
                const dataUrl = await resolveImageRef(ref, noteDir);
                if (dataUrl) images[ref] = dataUrl;
              }
            }
            // Standard Markdown ![alt](path/to/image.png)
            const mdImgs = extracted.text.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g);
            for (const m of mdImgs) {
              const ref = m[1].trim().replace(/^<|>$/g, '');
              if (!images[ref]) {
                const dataUrl = await resolveImageRef(ref, noteDir);
                if (dataUrl) images[ref] = dataUrl;
              }
            }
          }

          files.push({
            relativePath: item.relativePath.replace(/\\/g, '/'),
            folderPath,
            fileName: item.ext ? path.basename(item.fullPath) : extracted.fileName,
            ext: item.ext,
            content: extracted.text,
            images,
          });
        } catch {
          // skip unreadable individual file
        }
      }

      return {
        ok: true,
        dirPath: resolved,
        name: path.basename(resolved),
        sourceType,
        files,
        totalMatched,
        truncated: totalMatched > selectedNotes.length,
        importedImagesCount,
      };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  }
);

// Pick multiple local documents for batch format conversion
ipcMain.handle('doc:pick-batch', async () => {
  const win = mainWindow;
  const dialogOptions: Electron.OpenDialogOptions = {
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: '支持互转的文档 (Word / PDF / MD / TXT / HTML)',
        extensions: ['docx', 'doc', 'pdf', 'md', 'markdown', 'txt', 'html', 'htm'],
      },
    ],
  };
  const res = win
    ? await dialog.showOpenDialog(win, dialogOptions)
    : await dialog.showOpenDialog(dialogOptions);
  if (res.canceled || res.filePaths.length === 0) return { ok: false, canceled: true };
  const files = await Promise.all(
    res.filePaths.map(async (fp) => {
      const stat = await fs.stat(fp).catch(() => null);
      return {
        path: fp,
        name: path.basename(fp),
        ext: path.extname(fp).toLowerCase(),
        size: stat?.size ?? 0,
      };
    })
  );
  return { ok: true, files };
});

// Convert local document between Word (.doc) / PDF (.pdf) / Markdown (.md) / HTML (.html) / TXT (.txt)
ipcMain.handle(
  'doc:convert-file',
  async (
    _event,
    options: {
      inputPath: string;
      targetFormat: 'pdf' | 'doc' | 'md' | 'html' | 'txt';
      outputDir?: string;
      saveDialog?: boolean;
    }
  ) => {
    try {
      const inputPath = options.inputPath;
      const ext = path.extname(inputPath).toLowerCase();
      const baseName = path.basename(inputPath, ext);
      const buf = await fs.readFile(inputPath);

      // Extract plain text locally (same local engine as doc:pick-and-extract)
      let text = '';
      if (ext === '.docx') {
        const xmlBuf = readZipEntry(buf, 'word/document.xml');
        if (xmlBuf) {
          text = xmlBuf
            .toString('utf-8')
            .replace(/<w:p[^>]*>/g, '\n')
            .replace(/<w:tab\/>/g, '\t')
            .replace(/<[^>]+>/g, '')
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
        }
      } else if (ext === '.pdf') {
        const rawLatin = buf.toString('latin1');
        const chunks: string[] = [];
        const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
        let m: RegExpExecArray | null;
        while ((m = streamRegex.exec(rawLatin)) !== null) {
          let content = m[1];
          try {
            content = zlib.inflateSync(Buffer.from(content, 'latin1')).toString('latin1');
          } catch {
            // uncompressed
          }
          for (const tm of content.matchAll(/\(([^()]*)\)\s*Tj/g)) {
            const s = tm[1].replace(/\\([()\\])/g, '$1').trim();
            if (s) chunks.push(s);
          }
        }
        if (chunks.join('').length < 30) {
          try {
            const pyCode = `
import sys
p = sys.argv[1]
txt = ''
for mod in ('fitz', 'pypdf', 'PyPDF2', 'pdfplumber'):
    try:
        if mod == 'fitz':
            import fitz
            txt = '\\n'.join(pg.get_text() for pg in fitz.open(p))
        elif mod == 'pypdf':
            import pypdf
            txt = '\\n'.join(pg.extract_text() or '' for pg in pypdf.PdfReader(p).pages)
        elif mod == 'PyPDF2':
            import PyPDF2
            txt = '\\n'.join(pg.extract_text() or '' for pg in PyPDF2.PdfReader(p).pages)
        elif mod == 'pdfplumber':
            import pdfplumber
            with pdfplumber.open(p) as pdf:
                txt = '\\n'.join(pg.extract_text() or '' for pg in pdf.pages)
        if txt.strip(): break
    except Exception:
        pass
sys.stdout.write(txt)
`;
            const { stdout } = await execFileAsync('python', ['-c', pyCode, inputPath], { timeout: 15000 });
            if (stdout.trim()) text = stdout.trim();
          } catch {
            // ignore
          }
        }
        if (!text) text = chunks.join(' ').trim();
      } else if (ext === '.html' || ext === '.htm' || ext === '.doc') {
        text = buf
          .toString('utf-8')
          .replace(/<style[\s\S]*?<\/style>/gi, '')
          .replace(/<script[\s\S]*?<\/script>/gi, '')
          .replace(/<(p|div|li|h[1-6]|br|tr)[^>]*>/gi, '\n')
          .replace(/<[^>]+>/g, '')
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
      } else {
        text = buf.toString('utf-8').trim();
      }

      if (!text) {
        return { ok: false, error: '未能从该文档中提取到正文文字（若为扫描版 PDF 请先使用图片 OCR）' };
      }

      const escHtml = (s: string) =>
        s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const paragraphsHtml = text
        .split(/\r?\n/)
        .map((line) => {
          const trimmed = line.trim();
          if (!trimmed) return '<p style="height:8px;margin:0;"></p>';
          if (trimmed.startsWith('### ')) return `<h3 style="font-size:15px;margin:14px 0 6px;">${escHtml(trimmed.slice(4))}</h3>`;
          if (trimmed.startsWith('## ')) return `<h2 style="font-size:18px;margin:18px 0 8px;">${escHtml(trimmed.slice(3))}</h2>`;
          if (trimmed.startsWith('# ')) return `<h1 style="font-size:22px;margin:20px 0 10px;">${escHtml(trimmed.slice(2))}</h1>`;
          return `<p style="margin:6px 0;line-height:1.75;">${escHtml(trimmed)}</p>`;
        })
        .join('\n');

      const styledHtml = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8" /><title>${escHtml(baseName)}</title><style>body{font-family:"Microsoft YaHei","PingFang SC",-apple-system,sans-serif;color:#1f2329;font-size:14px;padding:32px 40px;max-width:820px;margin:0 auto;}h1,h2,h3{color:#111827;}</style></head><body><h1>${escHtml(baseName)}</h1>${paragraphsHtml}</body></html>`;

      // Determine output path
      const targetExt = options.targetFormat;
      let outPath = '';
      if (options.outputDir && !options.saveDialog) {
        await fs.mkdir(options.outputDir, { recursive: true });
        outPath = path.join(options.outputDir, `${baseName}.${targetExt}`);
      } else {
        const win = mainWindow;
        const saveOpts: Electron.SaveDialogOptions = {
          defaultPath: `${baseName}.${targetExt}`,
          filters: [{ name: `${targetExt.toUpperCase()} 文档`, extensions: [targetExt] }],
        };
        const res = win
          ? await dialog.showSaveDialog(win, saveOpts)
          : await dialog.showSaveDialog(saveOpts);
        if (res.canceled || !res.filePath) return { ok: false, canceled: true };
        outPath = res.filePath;
      }

      if (targetExt === 'pdf') {
        const printWin = new BrowserWindow({
          show: false,
          width: 900,
          height: 1200,
          webPreferences: { offscreen: true },
        });
        try {
          await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(styledHtml)}`);
          const pdfBuf = await printWin.webContents.printToPDF({
            printBackground: true,
            pageSize: 'A4',
            margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
          });
          await fs.writeFile(outPath, pdfBuf);
        } finally {
          printWin.close();
        }
      } else if (targetExt === 'doc') {
        const wordDoc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8" /><title>${escHtml(baseName)}</title></head><body style="font-family:'Microsoft YaHei',sans-serif;font-size:11pt;line-height:1.7;"><h1>${escHtml(baseName)}</h1>${paragraphsHtml}</body></html>`;
        await fs.writeFile(outPath, '\ufeff' + wordDoc, 'utf-8');
      } else if (targetExt === 'html') {
        await fs.writeFile(outPath, styledHtml, 'utf-8');
      } else if (targetExt === 'md') {
        await fs.writeFile(outPath, `# ${baseName}\n\n${text}\n`, 'utf-8');
      } else {
        await fs.writeFile(outPath, text, 'utf-8');
      }

      return { ok: true, filePath: outPath };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }
);

// Convert audio/video format using ffmpeg
ipcMain.handle(
  'audio:convert',
  async (
    _event,
    options: { inputPath: string; targetFormat: 'mp3' | 'wav' | 'm4a' | 'ogg' | 'flac' }
  ) => {
    const win = mainWindow;
    const baseName = path.basename(options.inputPath, path.extname(options.inputPath));
    const dialogOptions = {
      defaultPath: `${baseName}.${options.targetFormat}`,
      filters: [{ name: `${options.targetFormat.toUpperCase()} 音频`, extensions: [options.targetFormat] }],
    };
    const res = win
      ? await dialog.showSaveDialog(win, dialogOptions)
      : await dialog.showSaveDialog(dialogOptions);
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    try {
      await execFileAsync('ffmpeg', ['-y', '-i', options.inputPath, res.filePath], { timeout: 120000 });
      return { ok: true, filePath: res.filePath };
    } catch (err) {
      return {
        ok: false,
        error: `音频转换失败（请确认系统已安装 ffmpeg）：${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }
);

// Batch pick encrypted music / standard audio / LRC files
ipcMain.handle('audio:pick-batch', async () => {
  const win = mainWindow;
  const dialogOptions: Electron.OpenDialogOptions = {
    properties: ['openFile', 'multiSelections'],
    title: '选择要解锁或转换的音频 / 歌词文件（支持多选）',
    filters: [
      {
        name: '全部支持的音频与歌词',
        extensions: [
          'ncm', 'uc', 'qmc0', 'qmc3', 'qmcflac', 'qmcogg', 'kwm', 'lrc',
          'mp3', 'wav', 'flac', 'm4a', 'ogg', 'aac', 'wma', 'webm',
        ],
      },
      { name: '加密音乐 (NCM / QMC / UC / KWM)', extensions: ['ncm', 'uc', 'qmc0', 'qmc3', 'qmcflac', 'qmcogg', 'kwm'] },
      { name: '歌词文件 (LRC)', extensions: ['lrc'] },
      { name: '通用音频 (MP3 / WAV / FLAC / M4A / OGG)', extensions: ['mp3', 'wav', 'flac', 'm4a', 'ogg', 'aac', 'wma', 'webm'] },
    ],
  };
  const res = win ? await dialog.showOpenDialog(win, dialogOptions) : await dialog.showOpenDialog(dialogOptions);
  if (res.canceled || res.filePaths.length === 0) return { ok: false, canceled: true };
  try {
    const files = await Promise.all(
      res.filePaths.map(async (p) => {
        const st = await fs.stat(p);
        return {
          path: p,
          name: path.basename(p),
          ext: path.extname(p).toLowerCase(),
          size: st.size,
        };
      })
    );
    return { ok: true, files };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

// Pick output directory for batch music unlock & export
ipcMain.handle('audio:pick-output-dir', async (_event, title?: string) => {
  const win = mainWindow;
  const dialogOptions: Electron.OpenDialogOptions = {
    properties: ['openDirectory', 'createDirectory'],
    title: title || '选择音频导出文件夹',
  };
  const res = win ? await dialog.showOpenDialog(win, dialogOptions) : await dialog.showOpenDialog(dialogOptions);
  if (res.canceled || res.filePaths.length === 0) return { ok: false, canceled: true };
  return { ok: true, dir: res.filePaths[0] };
});

// Unlock encrypted music (NCM / UC / QMC / KWM) or convert LRC / standard audio to MP3 / WAV / FLAC / M4A / OGG / TXT / SRT
ipcMain.handle(
  'audio:unlock-convert',
  async (
    _event,
    options: {
      inputPath: string;
      targetFormat: 'auto' | 'mp3' | 'wav' | 'flac' | 'm4a' | 'ogg' | 'txt' | 'srt';
      outputDir?: string;
      saveDialog?: boolean;
      extractLyrics?: boolean;
      lrcFormat?: 'lrc' | 'txt' | 'srt';
    }
  ) => {
    const extLower = path.extname(options.inputPath).toLowerCase();
    const origBase = path.basename(options.inputPath, path.extname(options.inputPath));

    const tryExtractCompanionLyrics = async (
      outAudioPath: string,
      safeName: string
    ): Promise<{ lyricsPath?: string; lrcText?: string }> => {
      if (!options.extractLyrics) return {};
      const srcDir = path.dirname(options.inputPath);
      const lrcFormat = options.lrcFormat || 'txt';
      const candidateLrc = path.join(srcDir, `${origBase}.lrc`);
      try {
        let rawLrc = '';
        if (fsSync.existsSync(candidateLrc)) {
          const buf = await fs.readFile(candidateLrc);
          rawLrc = decodeLrcBuffer(buf);
        } else {
          // Try extracting embedded USLT/LYRICS metadata via ffprobe if available
          try {
            const { stdout } = await execFileAsync(
              'ffprobe',
              ['-v', 'quiet', '-print_format', 'json', '-show_format', outAudioPath],
              { timeout: 10000 }
            );
            const parsed = JSON.parse(stdout || '{}');
            const tags = parsed?.format?.tags || {};
            for (const [k, v] of Object.entries(tags)) {
              if (/lyric|uslt|unsynced/i.test(k) && typeof v === 'string' && v.trim()) {
                rawLrc = v.trim();
                break;
              }
            }
          } catch {
            // ffprobe not installed or no embedded lyrics
          }
        }
        if (!rawLrc.trim()) return {};
        const finalText = lrcFormat === 'lrc' ? rawLrc : convertLrcText(rawLrc, lrcFormat);
        const lrcOutDir = options.outputDir || path.dirname(outAudioPath);
        const lyricsPath = path.join(lrcOutDir, `${safeName}.${lrcFormat}`);
        await fs.writeFile(lyricsPath, finalText, 'utf-8');
        return { lyricsPath, lrcText: finalText };
      } catch {
        return {};
      }
    };

    try {
      const rawBuf = await fs.readFile(options.inputPath);

      // Handle .lrc lyrics files cleanly
      if (extLower === '.lrc') {
        const decoded = decodeLrcBuffer(rawBuf);
        const lrcTarget: 'lrc' | 'txt' | 'srt' =
          options.lrcFormat === 'lrc'
            ? 'lrc'
            : options.targetFormat === 'srt'
            ? 'srt'
            : 'txt';
        const converted = lrcTarget === 'lrc' ? decoded : convertLrcText(decoded, lrcTarget);
        let outPath: string | undefined;
        if (options.outputDir) {
          await fs.mkdir(options.outputDir, { recursive: true });
          outPath = path.join(options.outputDir, `${origBase}.${lrcTarget}`);
        } else if (options.saveDialog !== false) {
          const dlg = {
            defaultPath: `${origBase}.${lrcTarget}`,
            filters: [{ name: `${lrcTarget.toUpperCase()} 歌词文本`, extensions: [lrcTarget] }],
          };
          const res = mainWindow ? await dialog.showSaveDialog(mainWindow, dlg) : await dialog.showSaveDialog(dlg);
          if (res.canceled || !res.filePath) return { ok: false, canceled: true };
          outPath = res.filePath;
        }
        if (outPath) {
          await fs.writeFile(outPath, converted, 'utf-8');
        }
        return { ok: true, filePath: outPath, detectedExt: lrcTarget, lrcText: converted };
      }

      // Decrypt encrypted audio (or pass through standard audio)
      const unlocked = unlockEncryptedAudio(rawBuf, extLower);
      const safeName = (
        unlocked.meta?.title
          ? unlocked.meta.artist
            ? `${unlocked.meta.artist} - ${unlocked.meta.title}`
            : unlocked.meta.title
          : origBase
      ).replace(/[\\/:*?"<>|]/g, '_');

      const finalExt = options.targetFormat === 'auto' || options.targetFormat === 'txt' || options.targetFormat === 'srt'
        ? unlocked.ext
        : options.targetFormat;

      let outPath: string;
      if (options.outputDir) {
        await fs.mkdir(options.outputDir, { recursive: true });
        outPath = path.join(options.outputDir, `${safeName}.${finalExt}`);
      } else {
        const dlg = {
          defaultPath: `${safeName}.${finalExt}`,
          filters: [{ name: `${finalExt.toUpperCase()} 音频`, extensions: [finalExt] }],
        };
        const res = mainWindow ? await dialog.showSaveDialog(mainWindow, dlg) : await dialog.showSaveDialog(dlg);
        if (res.canceled || !res.filePath) return { ok: false, canceled: true };
        outPath = res.filePath;
      }

      // Zero-loss direct write when unlocked format already matches target!
      if (finalExt === unlocked.ext) {
        await fs.writeFile(outPath, unlocked.buffer);
        const lyr = await tryExtractCompanionLyrics(outPath, safeName);
        return {
          ok: true,
          filePath: outPath,
          detectedExt: unlocked.ext,
          meta: unlocked.meta,
          lyricsPath: lyr.lyricsPath,
          lrcText: lyr.lrcText,
        };
      }

      // Transcode using ffmpeg if installed
      const tmpIn = path.join(
        app.getPath('temp'),
        `suiji-unlock-${Date.now()}-${Math.random().toString(36).slice(2)}.${unlocked.ext}`
      );
      await fs.writeFile(tmpIn, unlocked.buffer);
      try {
        const ffArgs = ['-y', '-i', tmpIn];
        if (finalExt === 'mp3') ffArgs.push('-codec:a', 'libmp3lame', '-qscale:a', '2');
        else if (finalExt === 'wav') ffArgs.push('-acodec', 'pcm_s16le');
        ffArgs.push(outPath);
        await execFileAsync('ffmpeg', ffArgs, { timeout: 180000 });
        const lyr = await tryExtractCompanionLyrics(tmpIn, safeName);
        await fs.unlink(tmpIn).catch(() => {});
        return {
          ok: true,
          filePath: outPath,
          detectedExt: unlocked.ext,
          meta: unlocked.meta,
          lyricsPath: lyr.lyricsPath,
          lrcText: lyr.lrcText,
        };
      } catch (ffErr) {
        await fs.unlink(tmpIn).catch(() => {});
        // Built-in fallback for WAV conversion via renderer Web Audio API if ffmpeg is missing!
        if (finalExt === 'wav') {
          const lyr = await tryExtractCompanionLyrics(outPath, safeName);
          return {
            ok: true,
            filePath: outPath,
            needsClientWav: true,
            decodedBase64: unlocked.buffer.toString('base64'),
            detectedExt: unlocked.ext,
            meta: unlocked.meta,
            lyricsPath: lyr.lyricsPath,
            lrcText: lyr.lrcText,
          };
        }
        return {
          ok: false,
          error: `转码为 ${finalExt.toUpperCase()} 需要 ffmpeg（可选择「WAV」内置无依赖转换或「原格式直出」）：${
            ffErr instanceof Error ? ffErr.message : String(ffErr)
          }`,
        };
      }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }
);

ipcMain.handle(
  'file:save-to-dir',
  async (
    _event,
    options: { dir: string; fileName: string; content: string; isBase64?: boolean }
  ) => {
    try {
      await fs.mkdir(options.dir, { recursive: true });
      const safeName = options.fileName.replace(/[\\/:*?"<>|]/g, '_');
      const target = path.join(options.dir, safeName);
      if (options.isBase64) {
        const clean = options.content.replace(/^data:[^;]+;base64,/, '');
        await fs.writeFile(target, Buffer.from(clean, 'base64'));
      } else {
        await fs.writeFile(target, options.content, 'utf-8');
      }
      return { ok: true, filePath: target };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }
);

ipcMain.handle(
  'file:save-base64',
  async (_event, options: { filePath?: string; defaultName?: string; base64: string; ext: string }) => {
    try {
      let target = options.filePath;
      if (!target) {
        const dlg = {
          defaultPath: options.defaultName || `audio.${options.ext}`,
          filters: [{ name: `${options.ext.toUpperCase()} 文件`, extensions: [options.ext] }],
        };
        const res = mainWindow ? await dialog.showSaveDialog(mainWindow, dlg) : await dialog.showSaveDialog(dlg);
        if (res.canceled || !res.filePath) return { ok: false, canceled: true };
        target = res.filePath;
      }
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, Buffer.from(options.base64, 'base64'));
      return { ok: true, filePath: target };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  }
);

// Resolve NetEase Cloud Music direct playable stream & metadata cleanly from main process
ipcMain.handle('media:resolve-music', async (_event, options: { url: string; type?: string }) => {
  try {
    const idMatch = options.url.match(/[?&]id=(\d+)/);
    if (!idMatch) return { ok: false, error: '未识别到歌曲 ID' };
    const songId = idMatch[1];

    const headers = {
      Referer: 'https://music.163.com/',
      Origin: 'https://music.163.com',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    };

    let title: string | undefined;
    let artist: string | undefined;
    let cover: string | undefined;
    let duration: number | undefined;

    try {
      const detailResp = await fetch(
        `https://music.163.com/api/song/detail/?id=${songId}&ids=%5B${songId}%5D`,
        { headers }
      );
      if (detailResp.ok) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const detailJson: any = await detailResp.json();
        const song = detailJson?.songs?.[0];
        if (song) {
          title = song.name;
          artist = Array.isArray(song.artists)
            ? song.artists.map((a: { name?: string }) => a.name).filter(Boolean).join(' / ')
            : undefined;
          cover = song.album?.picUrl;
          duration = song.duration;
        }
      }
    } catch {
      // Metadata lookup is best-effort
    }

    // Probe outer MP3 redirect to verify playable audio stream
    const outerUrl = `https://music.163.com/song/media/outer/url?id=${songId}.mp3`;
    const probe = await fetch(outerUrl, {
      method: 'GET',
      headers: { ...headers, Range: 'bytes=0-1024' },
      redirect: 'follow',
    });
    const contentType = (probe.headers.get('content-type') || '').toLowerCase();
    const finalUrl = probe.url;
    const isPlayable =
      probe.ok &&
      !finalUrl.includes('/404') &&
      (contentType.includes('audio') || contentType.includes('octet-stream') || finalUrl.endsWith('.mp3'));

    if (isPlayable) {
      return { ok: true, audioUrl: finalUrl, title, artist, cover, duration };
    }
    return {
      ok: false,
      title,
      artist,
      cover,
      duration,
      error: '该单曲为网易云 VIP / 版权受限曲目，外链无法直连播放',
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
});

// Transcribe audio file.
// 两种接口形态：
//  1) openai-audio：OpenAI 风格 POST /audio/transcriptions（OpenAI / 智谱 GLM / 硅基流动…）
//  2) chat-audio  ：把音频塞进 /chat/completions 的 input_audio 内容块（小米 MiMo 的 mimo-v2.5-asr 就是这种）
ipcMain.handle(
  'ai:transcribe',
  async (
    _event,
    options: {
      baseUrl: string;
      apiKey: string;
      model?: string;
      filePath?: string;
      audioBase64?: string;
      fileName?: string;
      language?: string;
      protocol?: 'openai-audio' | 'chat-audio';
    }
  ) => {
    const createdTmp: string[] = [];
    try {
      const buf = options.filePath
        ? await fs.readFile(options.filePath)
        : Buffer.from((options.audioBase64 || '').replace(/^data:[^;]+;base64,/, ''), 'base64');
      const fileName = options.fileName || (options.filePath ? path.basename(options.filePath) : 'recording.webm');
      const base = options.baseUrl.replace(/\/+$/, '');
      const model = options.model || 'whisper-1';
      const language = options.language && options.language !== 'auto' ? options.language : '';

      // ── 形态 2：chat/completions + input_audio（小米 MiMo）──
      if (options.protocol === 'chat-audio') {
        const ext0 = path.extname(fileName).toLowerCase();
        let audioBuf = buf;
        let mime = ext0 === '.mp3' ? 'audio/mpeg' : 'audio/wav';
        // 小米只收 wav / mp3，且 Base64 后 ≤10MB。统一压成 16k 单声道 32kbps mp3，
        // 这样 40~50 分钟的会议录音也能塞进去；压不了就退回原始 wav/mp3。
        if (ext0 !== '.mp3') {
          let srcPath = options.filePath;
          if (!srcPath) {
            srcPath = path.join(os.tmpdir(), `suiji-asr-src-${Date.now()}${ext0 || '.webm'}`);
            await fs.writeFile(srcPath, buf);
            createdTmp.push(srcPath);
          }
          const mp3Path = path.join(os.tmpdir(), `suiji-asr-chat-${Date.now()}.mp3`);
          createdTmp.push(mp3Path);
          try {
            await execFileAsync(
              'ffmpeg',
              ['-y', '-i', srcPath, '-ac', '1', '-ar', '16000', '-b:a', '32k', '-f', 'mp3', mp3Path],
              { timeout: 300000, windowsHide: true }
            );
            audioBuf = await fs.readFile(mp3Path);
            mime = 'audio/mpeg';
          } catch (err) {
            if (ext0 !== '.wav') {
              return {
                ok: false,
                error: `小米语音识别只接受 wav / mp3，而把该音频转成 mp3 需要 ffmpeg：${
                  err instanceof Error ? err.message : String(err)
                }`,
              };
            }
          }
        }
        const b64 = audioBuf.toString('base64');
        if (b64.length > 13 * 1024 * 1024) {
          return {
            ok: false,
            error: '音频过大：小米语音识别要求 Base64 后不超过 10MB，请把会议录音切段后再转写。',
          };
        }
        const payload: Record<string, unknown> = {
          model,
          messages: [
            {
              role: 'user',
              content: [{ type: 'input_audio', input_audio: { data: `data:${mime};base64,${b64}` } }],
            },
          ],
        };
        if (language) payload.asr_options = { language };
        const resp = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${options.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });
        const text = await resp.text();
        if (!resp.ok) return { ok: false, error: `HTTP ${resp.status}: ${text.slice(0, 300)}` };
        try {
          const parsed = JSON.parse(text);
          const content = parsed?.choices?.[0]?.message?.content;
          const flat =
            typeof content === 'string'
              ? content
              : Array.isArray(content)
              ? content.map((c: any) => (typeof c === 'string' ? c : c?.text || '')).join('')
              : '';
          return { ok: true, text: (flat || parsed?.text || '').trim() };
        } catch {
          return { ok: true, text };
        }
      }

      // ── 形态 1：OpenAI 风格 /audio/transcriptions ──
      const form = new FormData();
      form.append('file', new Blob([buf]), fileName);
      form.append('model', model);
      if (language) form.append('language', language);

      const url = base.endsWith('/audio/transcriptions') ? base : `${base}/audio/transcriptions`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
        },
        body: form,
      });
      const text = await resp.text();
      if (!resp.ok) return { ok: false, error: `HTTP ${resp.status}: ${text.slice(0, 300)}` };
      try {
        const parsed = JSON.parse(text);
        return { ok: true, text: parsed.text || text };
      } catch {
        return { ok: true, text };
      }
    } catch (err) {
      return { ok: false, error: String(err) };
    } finally {
      for (const p of createdTmp) await fs.unlink(p).catch(() => {});
    }
  }
);

// Capture screen
ipcMain.handle('capture:screen', async () => {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1920, height: 1080 },
    });
    const primary = sources[0];
    if (!primary) return { ok: false, error: '未检测到可用屏幕' };
    return { ok: true, dataUrl: primary.thumbnail.toDataURL() };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

// Create Windows desktop shortcut with minimalist white 「随记」 icon
ipcMain.handle('app:create-shortcut', async () => {
  try {
    const desktopDir = app.getPath('desktop');
    const shortcutPath = path.join(desktopDir, '随记.lnk');
    const appDir = path.resolve(__dirname, '..');
    const isPackaged = app.isPackaged;
    const ok = shell.writeShortcutLink(shortcutPath, 'create', {
      target: process.execPath,
      args: isPackaged ? '' : `"${appDir}"`,
      cwd: isPackaged ? path.dirname(process.execPath) : appDir,
      icon: isPackaged ? process.execPath : path.join(appDir, 'assets', 'icon.ico'),
      iconIndex: 0,
      description: '随记 — 大纲笔记、思维导图与美学手账画板',
    });
    return { ok, shortcutPath };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

// Proxy AI HTTP requests via main process to avoid CORS restrictions on custom API providers
ipcMain.handle(
  'ai:request',
  async (
    _event,
    options: { url: string; method?: string; headers?: Record<string, string>; body?: string }
  ) => {
    try {
      const resp = await fetch(options.url, {
        method: options.method ?? 'GET',
        headers: options.headers,
        body: options.body,
      });
      const text = await resp.text();
      return { ok: resp.ok, status: resp.status, text };
    } catch (err) {
      return { ok: false, status: 0, text: '', error: String(err) };
    }
  }
);

// Built-in Offline Windows Native Speech Recognition (System.Speech — zero API key required!)
let liveSpeechProc: ChildProcess | null = null;

function stopLiveSpeechProcess() {
  if (liveSpeechProc) {
    try {
      liveSpeechProc.stdin?.write('STOP\n');
    } catch {
      // ignore
    }
    try {
      liveSpeechProc.kill();
    } catch {
      // ignore
    }
    liveSpeechProc = null;
  }
}

ipcMain.handle('speech:start-live', async (_event, options?: { lang?: string }) => {
  if (process.platform !== 'win32') {
    return { ok: false, error: '当前内置离线语音引擎仅支持 Windows 系统' };
  }
  stopLiveSpeechProcess();

  const reqLang = (options?.lang || 'zh-CN').replace(/[^a-zA-Z0-9-]/g, '');
  const psScript = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
try {
  Add-Type -AssemblyName System.Speech
  $recs = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()
  if ($recs.Count -eq 0) {
    Write-Output "ERR:系统未安装离线语音识别语言包"
    exit 1
  }
  $chosen = $recs | Where-Object { $_.Culture.Name -ieq "${reqLang}" } | Select-Object -First 1
  if (-not $chosen) {
    $chosen = $recs | Where-Object { $_.Culture.Name -like "zh*" } | Select-Object -First 1
  }
  if (-not $chosen) { $chosen = $recs[0] }
  $engine = New-Object System.Speech.Recognition.SpeechRecognitionEngine($chosen)
  $engine.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))
  $engine.SetInputToDefaultAudioDevice()
  Register-ObjectEvent -InputObject $engine -EventName SpeechHypothesized -Action {
    $t = $EventArgs.Result.Text
    if ($t) { [Console]::Out.WriteLine("HYP:" + $t); [Console]::Out.Flush() }
  } | Out-Null
  Register-ObjectEvent -InputObject $engine -EventName SpeechRecognized -Action {
    $t = $EventArgs.Result.Text
    if ($t) { [Console]::Out.WriteLine("FIN:" + $t); [Console]::Out.Flush() }
  } | Out-Null
  $engine.RecognizeAsync([System.Speech.Recognition.RecognizeMode]::Multiple)
  [Console]::Out.WriteLine("READY:" + $chosen.Culture.Name)
  [Console]::Out.Flush()
  while ($true) {
    $line = [Console]::In.ReadLine()
    if ($null -eq $line -or $line -eq "STOP") { break }
  }
  $engine.RecognizeAsyncCancel()
  $engine.Dispose()
} catch {
  [Console]::Out.WriteLine("ERR:" + $_.Exception.Message)
  [Console]::Out.Flush()
}
`;

  try {
    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
      { windowsHide: true }
    );
    liveSpeechProc = child;

    let buf = '';
    child.stdout?.on('data', (chunk: Buffer) => {
      buf += chunk.toString('utf8');
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() || '';
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;
        const broadcastSpeech = (ev: { type: string; text: string }) => {
          mainWindow?.webContents.send('speech:event', ev);
          if (spotlightWindow && !spotlightWindow.isDestroyed() && spotlightWindow.isVisible()) {
            spotlightWindow.webContents.send('speech:event', ev);
          }
        };
        if (line.startsWith('HYP:')) {
          broadcastSpeech({ type: 'interim', text: line.slice(4) });
        } else if (line.startsWith('FIN:')) {
          broadcastSpeech({ type: 'final', text: line.slice(4) });
        } else if (line.startsWith('READY:')) {
          broadcastSpeech({ type: 'ready', text: line.slice(6) });
        } else if (line.startsWith('ERR:')) {
          broadcastSpeech({ type: 'error', text: line.slice(4) });
        }
      }
    });

    child.on('exit', () => {
      if (liveSpeechProc === child) liveSpeechProc = null;
      mainWindow?.webContents.send('speech:event', { type: 'stopped', text: '' });
    });

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
});

ipcMain.handle('speech:stop-live', async () => {
  stopLiveSpeechProcess();
  return { ok: true };
});

ipcMain.handle(
  'speech:transcribe-wav',
  async (_event, options: { wavBase64: string; lang?: string }) => {
    if (process.platform !== 'win32') {
      return { ok: false, error: '内置离线转写仅支持 Windows 系统' };
    }
    const tmpWav = path.join(os.tmpdir(), `suiji-asr-${Date.now()}-${Math.random().toString(36).slice(2)}.wav`);
    try {
      const raw = (options.wavBase64 || '').replace(/^data:[^;]+;base64,/, '');
      await fs.writeFile(tmpWav, Buffer.from(raw, 'base64'));
      const reqLang = (options.lang || 'zh-CN').replace(/[^a-zA-Z0-9-]/g, '');
      const escapedPath = tmpWav.replace(/'/g, "''");
      const psScript = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Speech
$recs = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()
if ($recs.Count -eq 0) { throw "未安装 Windows 离线语音识别语言包" }
$chosen = $recs | Where-Object { $_.Culture.Name -ieq "${reqLang}" } | Select-Object -First 1
if (-not $chosen) { $chosen = $recs | Where-Object { $_.Culture.Name -like "zh*" } | Select-Object -First 1 }
if (-not $chosen) { $chosen = $recs[0] }
$engine = New-Object System.Speech.Recognition.SpeechRecognitionEngine($chosen)
$engine.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))
$engine.SetInputToWaveFile('${escapedPath}')
$parts = New-Object System.Collections.Generic.List[string]
while ($true) {
  $res = $engine.Recognize()
  if ($null -eq $res) { break }
  if ($res.Text) { $parts.Add($res.Text) }
}
$engine.Dispose()
[Console]::Out.Write(($parts -join "。"))
`;
      const { stdout } = await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
        { windowsHide: true, timeout: 60000, maxBuffer: 4 * 1024 * 1024 }
      );
      const text = (stdout || '').trim();
      return text
        ? { ok: true, text }
        : { ok: false, error: '未识别到清晰人声，请靠近麦克风重试或调大录音音量' };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    } finally {
      await fs.unlink(tmpWav).catch(() => {});
    }
  }
);

// ═════════════════════════════════════════════════════════════
// 本地语音转写：faster-whisper（CPU int8，离线运行）
// 能力：状态检测 / 一键安装依赖 / 一键下载模型 / 转写
// 说明：模型与脚本存放在用户数据目录 asr/ 下，可随时删除重建。
// ═════════════════════════════════════════════════════════════
const ASR_WHISPER_SIZES = ['tiny', 'base', 'small', 'medium', 'large-v3'] as const;
type AsrWhisperSize = (typeof ASR_WHISPER_SIZES)[number];

const ASR_WHISPER_BRIDGE = String.raw`
import json, os, sys, traceback

def emit(obj):
    sys.stdout.write("ASRJSON:" + json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()

def log(msg, percent=None):
    prefix = "PROGRESS:" + (str(percent) if percent is not None else "-") + ":"
    sys.stdout.write(prefix + msg + "\n")
    sys.stdout.flush()

def do_check(model_dir):
    try:
        import faster_whisper  # noqa: F401
    except Exception as exc:
        emit({"ok": False, "fasterWhisper": False, "modelReady": False,
              "error": "faster-whisper 未安装：%s" % exc})
        return
    ready = bool(model_dir) and os.path.exists(os.path.join(model_dir, "model.bin"))
    emit({"ok": True, "fasterWhisper": True, "modelReady": ready, "modelDir": model_dir})

def do_download(model_dir, size):
    try:
        from huggingface_hub import snapshot_download
    except Exception as exc:
        emit({"ok": False, "error": "huggingface_hub 缺失：%s" % exc})
        return
    os.makedirs(model_dir, exist_ok=True)
    repo = "Systran/faster-whisper-" + size
    log("正在连接 HuggingFace，准备下载 %s 模型" % size, 5)
    try:
        snapshot_download(repo_id=repo, local_dir=model_dir)
    except TypeError:
        snapshot_download(repo_id=repo, local_dir=model_dir, local_dir_use_symlinks=False)
    log("模型文件已就绪", 100)
    emit({"ok": True, "modelDir": model_dir})

def do_transcribe(model_dir, audio, lang, fast=False):
    from faster_whisper import WhisperModel
    log("正在加载模型", 10)
    model = WhisperModel(model_dir, device="cpu", compute_type="int8")
    log("正在识别音频", 30)
    segments, info = model.transcribe(
        audio, language=(lang or None), vad_filter=(not fast), beam_size=(1 if fast else 5),
        condition_on_previous_text=False, without_timestamps=fast,
        initial_prompt=("以下是普通话的句子。" if (lang or "").startswith("zh") else None),
    )
    out = {"text": "", "segments": [], "language": getattr(info, "language", ""),
           "duration": getattr(info, "duration", 0)}
    for seg in segments:
        t = (seg.text or "").strip()
        if not t:
            continue
        if not fast:
            out["segments"].append({"start": round(float(seg.start), 2),
                                    "end": round(float(seg.end), 2), "text": t})
        out["text"] = (out["text"] + (" " if fast else "\n") + t) if out["text"] else t
    emit({"ok": True, "result": out})

def do_serve(model_dir):
    from faster_whisper import WhisperModel
    model = WhisperModel(model_dir, device="cpu", compute_type="int8")
    emit({"ok": True, "ready": True})
    for raw in sys.stdin:
        line = raw.strip()
        if not line:
            continue
        req = None
        try:
            req = json.loads(line)
            if req.get("cmd") == "quit":
                break
            req_id = req.get("id")
            audio = req.get("audio", "")
            lang = req.get("lang") or None
            fast = bool(req.get("fast", False))
            ctx_prompt = (req.get("prompt") or "").strip()
            base_prompt = "以下是普通话的简体中文句子，请准确使用中文标点。" if (lang or "").startswith("zh") else ""
            full_prompt = (base_prompt + " " + ctx_prompt[-80:]).strip() if (base_prompt or ctx_prompt) else None
            segments, info = model.transcribe(
                audio,
                language=lang,
                vad_filter=(not fast),
                beam_size=(1 if fast else 5),
                best_of=(1 if fast else 5),
                temperature=0.0,
                condition_on_previous_text=False,
                without_timestamps=fast,
                initial_prompt=full_prompt,
            )
            out = {"text": "", "segments": [], "language": getattr(info, "language", ""),
                   "duration": getattr(info, "duration", 0)}
            for seg in segments:
                t = (seg.text or "").strip()
                if not t:
                    continue
                if not fast:
                    out["segments"].append({"start": round(float(seg.start), 2),
                                            "end": round(float(seg.end), 2), "text": t})
                out["text"] = (out["text"] + ("" if fast else "\n") + t) if out["text"] else t
            emit({"id": req_id, "ok": True, "result": out})
        except Exception:
            emit({"id": req.get("id") if isinstance(req, dict) else None, "ok": False,
                  "error": traceback.format_exc(limit=3)})

def main():
    action = sys.argv[1] if len(sys.argv) > 1 else ""
    if action == "check":
        do_check(sys.argv[2] if len(sys.argv) > 2 else "")
    elif action == "download":
        do_download(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else "small")
    elif action == "transcribe":
        do_transcribe(sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else "")
    elif action == "serve":
        do_serve(sys.argv[2])
    else:
        emit({"ok": False, "error": "未知动作：" + action})

if __name__ == "__main__":
    try:
        main()
    except Exception:
        emit({"ok": False, "error": traceback.format_exc(limit=4)})
`;

function asrRootDir(): string {
  return path.join(app.getPath('userData'), 'asr');
}

function asrModelDir(size: string): string {
  const safe = ASR_WHISPER_SIZES.includes(size as AsrWhisperSize) ? size : 'small';
  return path.join(asrRootDir(), `faster-whisper-${safe}`);
}

async function ensureAsrBridgeScript(): Promise<string> {
  const dir = asrRootDir();
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, 'whisper_bridge.py');
  await fs.writeFile(file, `# -*- coding: utf-8 -*-\n${ASR_WHISPER_BRIDGE}\n`, 'utf8');
  return file;
}

let asrPythonCache: string | null = null;

async function resolvePython(): Promise<string | null> {
  if (asrPythonCache) return asrPythonCache;
  const candidates: Array<{ cmd: string; args: string[] }> = [
    { cmd: 'python', args: [] },
    { cmd: 'py', args: ['-3'] },
    { cmd: 'python3', args: [] },
  ];
  for (const c of candidates) {
    try {
      const { stdout } = await execFileAsync(c.cmd, [...c.args, '-c', 'import sys;print(sys.version_info[0])'], {
        windowsHide: true,
        timeout: 10000,
      });
      if (String(stdout).trim().startsWith('3')) {
        asrPythonCache = c.cmd + (c.args.length ? ` ${c.args.join(' ')}` : '');
        return asrPythonCache;
      }
    } catch {
      // try next
    }
  }
  return null;
}

/** 运行 ASR 桥接脚本：逐行回调 stdout（用于进度推送），返回最终 ASRJSON 结果 */
function runAsrBridge(
  python: string,
  scriptArgs: string[],
  onLine?: (line: string) => void,
  timeoutMs = 20 * 60 * 1000
): Promise<{ ok: boolean; data?: any; error?: string }> {
  return new Promise((resolve) => {
    const [cmd, ...cmdPrefix] = python.split(' ');
    const child = spawn(cmd, [...cmdPrefix, ...scriptArgs], {
      windowsHide: true,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
    });
    let result: any = null;
    let stderrBuf = '';
    let stdoutBuf = '';
    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch {
        // ignore
      }
      resolve({ ok: false, error: '本地引擎超时（可在设置里改用系统引擎或 API）' });
    }, timeoutMs);

    const handleLine = (rawLine: string) => {
      const line = rawLine.replace(/\r$/, '');
      if (!line) return;
      if (line.startsWith('ASRJSON:')) {
        try {
          result = JSON.parse(line.slice(8));
        } catch {
          // ignore
        }
        return;
      }
      if (line.startsWith('PROGRESS:')) {
        onLine?.(line);
      }
    };

    child.stdout?.on('data', (chunk: Buffer) => {
      stdoutBuf += chunk.toString('utf8');
      const parts = stdoutBuf.split(/\r?\n/);
      stdoutBuf = parts.pop() || '';
      parts.forEach(handleLine);
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      stderrBuf += chunk.toString('utf8');
      if (stderrBuf.length > 6000) stderrBuf = stderrBuf.slice(-6000);
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ ok: false, error: `无法启动本地引擎：${err.message}` });
    });
    child.on('close', () => {
      clearTimeout(timer);
      if (stdoutBuf) handleLine(stdoutBuf);
      if (result) resolve({ ok: Boolean(result.ok), data: result, error: result.error });
      else {
        const tail = stderrBuf.trim().split(/\r?\n/).slice(-6).join(' | ');
        resolve({ ok: false, error: tail || '本地引擎没有返回结果' });
      }
    });
  });
}

ipcMain.handle('speech:asr-status', async (_event, options?: { size?: string }) => {
  const size = options?.size || 'small';
  const modelDir = asrModelDir(size);
  const python = await resolvePython();
  if (!python) {
    return {
      ok: false,
      pythonReady: false,
      fasterWhisper: false,
      modelReady: false,
      modelDir,
      size,
      error: '未检测到 Python 3。请先安装 Python 3.9+（勾选 Add to PATH），再回到这里点「一键安装」。',
    };
  }
  const script = await ensureAsrBridgeScript();
  const res = await runAsrBridge(python, [script, 'check', modelDir], undefined, 60000);
  const data = res.data || {};
  return {
    ok: Boolean(data.ok),
    pythonReady: true,
    python,
    fasterWhisper: Boolean(data.fasterWhisper),
    modelReady: Boolean(data.modelReady),
    modelDir,
    size,
    error: data.error || res.error,
  };
});

ipcMain.handle('speech:asr-setup', async (event, options?: { size?: string }) => {
  const size = options?.size || 'small';
  const modelDir = asrModelDir(size);
  const python = await resolvePython();
  const send = (stage: string, message: string, percent?: number) => {
    event.sender.send('speech:asr-progress', { stage, message, percent });
  };
  if (!python) {
    return {
      ok: false,
      error: '未检测到 Python 3。本机安装 Python 后重启应用即可一键配置（安装时请勾选 Add Python to PATH）。',
    };
  }
  const script = await ensureAsrBridgeScript();

  // 1) 依赖：faster-whisper（会连带安装 ctranslate2 / huggingface_hub）
  send('deps', '正在检查 faster-whisper 依赖…', 2);
  const check = await runAsrBridge(python, [script, 'check', modelDir], undefined, 60000);
  if (!check.data?.fasterWhisper) {
    send('deps', '正在安装 faster-whisper（首次约 100–300MB，需要联网）…', 5);
    const [cmd, ...cmdPrefix] = python.split(' ');
    const installOk = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      const child = spawn(cmd, [...cmdPrefix, '-m', 'pip', 'install', '--upgrade', 'faster-whisper'], {
        windowsHide: true,
        env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      });
      let err = '';
      child.stdout?.on('data', () => send('deps', '正在安装 faster-whisper 依赖…', 20));
      child.stderr?.on('data', (c: Buffer) => {
        err += c.toString('utf8');
        if (err.length > 4000) err = err.slice(-4000);
      });
      child.on('error', (e) => resolve({ ok: false, error: e.message }));
      child.on('close', (code) =>
        resolve(code === 0 ? { ok: true } : { ok: false, error: err.slice(-600) })
      );
    });
    if (!installOk.ok) {
      return {
        ok: false,
        installed: false,
        error: `faster-whisper 安装失败：${installOk.error || 'pip 返回非零退出码'}`,
      };
    }
  }

  // 2) 模型权重
  send('model', `正在准备 ${size} 模型文件…`, 40);
  const dl = await runAsrBridge(
    python,
    [script, 'download', modelDir, size],
    (line) => {
      const m = line.match(/^PROGRESS:([^:]*):(.*)$/);
      const percent = m && m[1] !== '-' ? Number(m[1]) : undefined;
      send('model', m ? m[2] : line, percent ?? 60);
    },
    45 * 60 * 1000
  );
  if (!dl.data?.ok) {
    return { ok: false, installed: true, error: dl.data?.error || dl.error || '模型下载失败' };
  }
  const finalCheck = await runAsrBridge(python, [script, 'check', modelDir], undefined, 60000);
  const ready = Boolean(finalCheck.data?.modelReady);
  send('done', ready ? '本地引擎已就绪' : '配置完成但未检测到模型文件', 100);
  return {
    ok: ready,
    installed: true,
    modelReady: ready,
    modelDir,
    error: ready ? undefined : '模型文件校验失败，请重试或手动下载 Systran/faster-whisper-' + size,
  };
});

// 常驻 faster-whisper 内存守护进程：模型只加载一次，实时流式语音识别延迟从 3s 降至 ~180ms
interface AsrDaemon {
  proc: ChildProcess;
  modelDir: string;
  ready: boolean;
  readyPromise: Promise<void>;
  nextId: number;
  pending: Map<number, { resolve: (v: { ok: boolean; data?: any; error?: string }) => void; timer: NodeJS.Timeout }>;
  idleTimer: NodeJS.Timeout | null;
}

let asrDaemon: AsrDaemon | null = null;

function stopAsrDaemon() {
  if (!asrDaemon) return;
  const d = asrDaemon;
  asrDaemon = null;
  if (d.idleTimer) clearTimeout(d.idleTimer);
  for (const [, p] of d.pending) {
    clearTimeout(p.timer);
    p.resolve({ ok: false, error: '本地语音引擎已重置' });
  }
  d.pending.clear();
  try {
    d.proc.stdin?.write(JSON.stringify({ cmd: 'quit' }) + '\n');
  } catch {
    // ignore
  }
  try {
    d.proc.kill();
  } catch {
    // ignore
  }
}

function bumpAsrDaemonIdle(d: AsrDaemon) {
  if (d.idleTimer) clearTimeout(d.idleTimer);
  d.idleTimer = setTimeout(() => {
    if (asrDaemon === d) stopAsrDaemon();
  }, 10 * 60 * 1000); // 10 分钟空闲自动休眠释放内存
}

async function ensureAsrDaemon(python: string, script: string, modelDir: string): Promise<AsrDaemon> {
  if (asrDaemon && asrDaemon.modelDir === modelDir && !asrDaemon.proc.killed) {
    bumpAsrDaemonIdle(asrDaemon);
    await asrDaemon.readyPromise;
    return asrDaemon;
  }
  stopAsrDaemon();
  const [cmd, ...cmdPrefix] = python.split(' ');
  const proc = spawn(cmd, [...cmdPrefix, script, 'serve', modelDir], {
    windowsHide: true,
    env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
  });

  let resolveReady!: () => void;
  let rejectReady!: (err: Error) => void;
  const readyPromise = new Promise<void>((res, rej) => {
    resolveReady = res;
    rejectReady = rej;
  });

  const daemon: AsrDaemon = {
    proc,
    modelDir,
    ready: false,
    readyPromise,
    nextId: 1,
    pending: new Map(),
    idleTimer: null,
  };
  asrDaemon = daemon;
  bumpAsrDaemonIdle(daemon);

  let stdoutBuf = '';
  let stderrBuf = '';

  const handleLine = (rawLine: string) => {
    const line = rawLine.replace(/\r$/, '');
    if (!line.startsWith('ASRJSON:')) return;
    try {
      const msg = JSON.parse(line.slice(8));
      if (msg.ready && !daemon.ready) {
        daemon.ready = true;
        resolveReady();
        return;
      }
      if (typeof msg.id === 'number') {
        const waiter = daemon.pending.get(msg.id);
        if (waiter) {
          daemon.pending.delete(msg.id);
          clearTimeout(waiter.timer);
          waiter.resolve({ ok: Boolean(msg.ok), data: msg, error: msg.error });
        }
      }
    } catch {
      // ignore
    }
  };

  proc.stdout?.on('data', (chunk: Buffer) => {
    stdoutBuf += chunk.toString('utf8');
    const parts = stdoutBuf.split(/\r?\n/);
    stdoutBuf = parts.pop() || '';
    parts.forEach(handleLine);
  });
  proc.stderr?.on('data', (chunk: Buffer) => {
    stderrBuf += chunk.toString('utf8');
    if (stderrBuf.length > 4000) stderrBuf = stderrBuf.slice(-4000);
  });
  proc.on('error', (err) => {
    if (!daemon.ready) rejectReady(err);
    if (asrDaemon === daemon) stopAsrDaemon();
  });
  proc.on('close', () => {
    if (!daemon.ready) {
      rejectReady(new Error(stderrBuf.trim().split(/\r?\n/).slice(-3).join(' | ') || '本地语音守护进程异常退出'));
    }
    if (asrDaemon === daemon) stopAsrDaemon();
  });

  await readyPromise;
  return daemon;
}

function queryAsrDaemon(
  daemon: AsrDaemon,
  payload: { audio: string; lang: string; fast: boolean; prompt?: string },
  timeoutMs = 120000
): Promise<{ ok: boolean; data?: any; error?: string }> {
  return new Promise((resolve) => {
    const id = daemon.nextId++;
    bumpAsrDaemonIdle(daemon);
    const timer = setTimeout(() => {
      daemon.pending.delete(id);
      resolve({ ok: false, error: '本地识别超时' });
    }, timeoutMs);
    daemon.pending.set(id, { resolve, timer });
    try {
      daemon.proc.stdin?.write(JSON.stringify({ id, ...payload }) + '\n');
    } catch (err) {
      daemon.pending.delete(id);
      clearTimeout(timer);
      resolve({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });
}

ipcMain.handle(
  'speech:asr-transcribe',
  async (
    _event,
    options: {
      filePath?: string;
      wavBase64?: string;
      lang?: string;
      size?: string;
      fast?: boolean;
      prompt?: string;
    }
  ) => {
    const python = await resolvePython();
    if (!python) {
      return { ok: false, error: '未检测到 Python 3，本地引擎不可用。请改用系统引擎或 API。' };
    }
    const size = options.size || 'small';
    const modelDir = asrModelDir(size);
    if (!fsSync.existsSync(path.join(modelDir, 'model.bin'))) {
      return {
        ok: false,
        needSetup: true,
        error: `本地 ${size} 模型尚未下载（${modelDir}）。点「下载本地模型」即可自动安装。`,
      };
    }
    const script = await ensureAsrBridgeScript();
    let audioPath = options.filePath || '';
    let tmpWav = '';
    if (!audioPath) {
      if (!options.wavBase64) return { ok: false, error: '没有可转写的音频' };
      tmpWav = path.join(os.tmpdir(), `suiji-asr-${Date.now()}-${Math.random().toString(36).slice(2)}.wav`);
      await fs.writeFile(
        tmpWav,
        Buffer.from(options.wavBase64.replace(/^data:[^;]+;base64,/, ''), 'base64')
      );
      audioPath = tmpWav;
    }
    try {
      const lang = options.lang && options.lang !== 'auto' ? options.lang : '';
      const fast = Boolean(options.fast);
      let res: { ok: boolean; data?: any; error?: string };
      try {
        const daemon = await ensureAsrDaemon(python, script, modelDir);
        res = await queryAsrDaemon(
          daemon,
          { audio: audioPath, lang, fast, prompt: options.prompt },
          fast ? 15000 : 20 * 60 * 1000
        );
      } catch {
        // Fallback to one-shot bridge if daemon fails to start
        res = await runAsrBridge(python, [script, 'transcribe', modelDir, audioPath, lang]);
      }
      if (!res.data?.ok) return { ok: false, error: res.data?.error || res.error || '本地引擎转写失败' };
      const r = res.data.result || {};
      return {
        ok: true,
        text: String(r.text || ''),
        segments: Array.isArray(r.segments) ? r.segments : [],
        language: r.language,
        duration: r.duration,
        engine: `faster-whisper-${size}`,
      };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    } finally {
      if (tmpWav) await fs.unlink(tmpWav).catch(() => {});
    }
  }
);

ipcMain.handle('spotlight:hide', () => {
  spotlightWindow?.hide();
});

// 渲染层把卡片真实高度报上来：窗口即卡片，Acrylic 才不会在下方留一块空玻璃。
ipcMain.on('spotlight:set-height', (_event, height: number) => {
  if (!spotlightWindow || spotlightWindow.isDestroyed()) return;
  const next = Math.max(96, Math.min(470, Math.round(Number(height) || 0)));
  const b = spotlightWindow.getBounds();
  if (Math.abs(b.height - next) < 1) return;
  try {
    spotlightWindow.setBounds({ x: b.x, y: b.y, width: b.width, height: next });
  } catch {
    // ignore
  }
});

ipcMain.handle('spotlight:get-backdrop', () => lastSpotlightBackdrop);

// 速记窗设置面板的「局部模糊」底图：打开面板前先截取窗口所在屏幕区域（含桌面与笔记内容），
// 渲染层只取面板覆盖的那一块做模糊，避免 backdrop-filter 在透明窗口里不生效。
ipcMain.handle('quicknote:capture-screen', async (event) => {
  try {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) return null;
    const b = win.getBounds();
    const display = screen.getDisplayMatching(b);
    const sf = display.scaleFactor || 1;
    const pw = Math.max(4, Math.round(b.width * sf));
    const ph = Math.max(4, Math.round(b.height * sf));
    const px = Math.round(b.x * sf);
    const py = Math.round(b.y * sf);
    const helper = getSnipNative();
    if (helper) {
      if (!helper.isReady) await helper.start();
      if (helper.isReady) {
        const tmp = path.join(os.tmpdir(), `suiji-qn-bg-${Date.now()}.rgba`);
        const res = await helper.call('capture', { x: px, y: py, w: pw, h: ph, path: tmp }, 900);
        if (res?.ok) {
          const rgba = await fs.readFile(tmp);
          void fs.unlink(tmp).catch(() => {});
          const expected = pw * ph * 4;
          if (rgba.length >= expected) {
            for (let i = 0; i < expected; i += 4) {
              const r = rgba[i];
              rgba[i] = rgba[i + 2];
              rgba[i + 2] = r;
            }
            const buf = Buffer.from(rgba.buffer, rgba.byteOffset, expected);
            const img = nativeImage
              .createFromBitmap(buf, { width: pw, height: ph, scaleFactor: 1 })
              .resize({ width: Math.max(240, Math.round(b.width / 2)), quality: 'good' });
            return `data:image/jpeg;base64,${img.toJPEG(82).toString('base64')}`;
          }
        }
      }
    }
    // Fallback: desktopCapturer crop
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: display.bounds.width, height: display.bounds.height },
    });
    const matched = sources.find((s) => String(s.display_id) === String(display.id)) ?? sources[0];
    if (!matched || matched.thumbnail.isEmpty()) return null;
    const cropped = matched.thumbnail.crop({
      x: Math.max(0, Math.round(b.x - display.bounds.x)),
      y: Math.max(0, Math.round(b.y - display.bounds.y)),
      width: Math.max(4, Math.min(Math.round(b.width), matched.thumbnail.getSize().width)),
      height: Math.max(4, Math.min(Math.round(b.height), matched.thumbnail.getSize().height)),
    });
    return `data:image/jpeg;base64,${cropped.toJPEG(82).toString('base64')}`;
  } catch {
    return null;
  }
});

ipcMain.handle('spotlight:focus-main', () => {
  spotlightWindow?.hide();
  showAndFocusMainWindow();
});

ipcMain.handle('spotlight:submit', (_event, payload: unknown) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('spotlight:command', payload);
    return { ok: true };
  }
  return { ok: false };
});

ipcMain.handle('spotlight:result', (_event, res: unknown) => {
  if (spotlightWindow && !spotlightWindow.isDestroyed()) {
    spotlightWindow.webContents.send('spotlight:result', res);
  }
});

ipcMain.handle('spotlight:sync-state', (_event, state: unknown) => {
  if (spotlightWindow && !spotlightWindow.isDestroyed()) {
    spotlightWindow.webContents.send('spotlight:state-synced', state);
  }
});

// Independent always-on-top desktop floating window for 「节点层级导航」 (can move anywhere outside main window!)
function createLayerNavWindow(): BrowserWindow {
  if (layerNavWindow && !layerNavWindow.isDestroyed()) return layerNavWindow;
  const initialDark = readConfig().lastTheme === 'dark';
  layerNavWindow = new BrowserWindow({
    width: 520,
    height: 270,
    minWidth: 320,
    minHeight: 180,
    frame: false,
    resizable: true,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    ...getUnifiedResizableWindowChrome(initialDark),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,
      backgroundThrottling: false,
    },
  });
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    layerNavWindow.loadURL(`${devUrl}${devUrl.includes('?') ? '&' : '?'}mode=layer-nav`);
  } else {
    layerNavWindow.loadFile(path.join(__dirname, '../dist/index.html'), {
      query: { mode: 'layer-nav' },
    });
  }
  layerNavWindow.on('closed', () => {
    layerNavWindow = null;
  });
  return layerNavWindow;
}

ipcMain.handle('layer-nav:open', (_event, initialState?: unknown) => {
  const win = createLayerNavWindow();
  const cursorPt = screen.getCursorScreenPoint();
  const [w, h] = win.getSize();
  win.setPosition(Math.round(cursorPt.x - w / 2), Math.max(20, Math.round(cursorPt.y - 24)));
  const showIt = () => {
    if (win.isDestroyed()) return;
    // Use 'floating' (NOT 'screen-saver') on transparent pin windows so Windows 11 DWM MPO
  // never blacks out hardware-accelerated video players (Edge/Chrome/PotPlayer) underneath!
  win.setAlwaysOnTop(true, 'floating');
    win.show();
    win.focus();
    if (initialState) win.webContents.send('layer-nav:synced', initialState);
  };
  if (win.webContents.isLoadingMainFrame()) {
    win.webContents.once('did-finish-load', showIt);
  } else {
    showIt();
  }
  return { ok: true };
});

ipcMain.handle('layer-nav:close', () => {
  if (layerNavWindow && !layerNavWindow.isDestroyed()) {
    layerNavWindow.close();
  }
});

ipcMain.handle('layer-nav:sync', (_event, state: unknown) => {
  if (layerNavWindow && !layerNavWindow.isDestroyed()) {
    layerNavWindow.webContents.send('layer-nav:synced', state);
  }
});

ipcMain.handle('layer-nav:request-sync', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('layer-nav:request-sync');
  }
});

ipcMain.handle('layer-nav:select', (_event, payload: unknown) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('layer-nav:select', payload);
  }
});

// ==================== Snipaste-style Global Screenshot, Pin Image & PureRef Reference Board ====================

async function detectVisibleWindowRects(display: Electron.Display): Promise<Array<{ x: number; y: number; w: number; h: number }>> {
  if (process.platform !== 'win32') return [];
  const psScript = `
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public class SnipWinEnum {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern IntPtr SetProcessDpiAwarenessContext(IntPtr value);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out int pvAttribute, int cbAttribute);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out RECT pvAttribute, int cbAttribute);
  public static List<int[]> ListRects() {
    try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch {}
    var list = new List<int[]>();
    EnumWindows((hWnd, lParam) => {
      if (!IsWindowVisible(hWnd) || IsIconic(hWnd)) return true;
      int cloaked = 0;
      DwmGetWindowAttribute(hWnd, 14, out cloaked, 4);
      if (cloaked != 0) return true;
      var cls = new StringBuilder(64);
      GetClassName(hWnd, cls, 64);
      string c = cls.ToString();
      if (c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd" || c == "Windows.UI.Core.CoreWindow") return true;
      RECT r;
      if (DwmGetWindowAttribute(hWnd, 9, out r, Marshal.SizeOf(typeof(RECT))) != 0) {
        GetWindowRect(hWnd, out r);
      }
      int w = r.Right - r.Left;
      int h = r.Bottom - r.Top;
      if (w >= 36 && h >= 36) {
        list.Add(new int[] { r.Left, r.Top, w, h });
      }
      return true;
    }, IntPtr.Zero);
    return list;
  }
}
"@ -ErrorAction SilentlyContinue
$rects = [SnipWinEnum]::ListRects()
$rects | ForEach-Object { "$($_[0]),$($_[1]),$($_[2]),$($_[3])" }
`;
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', psScript],
      { timeout: 1400, windowsHide: true, maxBuffer: 256 * 1024 }
    );
    const sf = display.scaleFactor || 1;
    const dispPhysX = Math.round(display.bounds.x * sf);
    const dispPhysY = Math.round(display.bounds.y * sf);
    const dispW = display.bounds.width;
    const dispH = display.bounds.height;
    const out: Array<{ x: number; y: number; w: number; h: number }> = [];
    for (const line of stdout.split(/\r?\n/)) {
      const parts = line.trim().split(',').map(Number);
      if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) continue;
      const [px, py, pw, ph] = parts;
      const lx = Math.round((px - dispPhysX) / sf);
      const ly = Math.round((py - dispPhysY) / sf);
      const lw = Math.round(pw / sf);
      const lh = Math.round(ph / sf);
      // Clip to active display bounds
      const cx1 = Math.max(0, lx);
      const cy1 = Math.max(0, ly);
      const cx2 = Math.min(dispW, lx + lw);
      const cy2 = Math.min(dispH, ly + lh);
      const cw = cx2 - cx1;
      const ch = cy2 - cy1;
      if (cw >= 32 && ch >= 32) {
        out.push({ x: cx1, y: cy1, w: cw, h: ch });
      }
    }
    return out;
  } catch {
    return [];
  }
}

function createSnipOverlayWindow(display: Electron.Display, isDark: boolean): BrowserWindow {
  const { x, y, width, height } = display.bounds;
  const win = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    transparent: false,
    backgroundColor: isDark ? '#14171f' : '#ffffff',
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    enableLargerThanScreen: true,
    opacity: 0,
    show: false,
    paintWhenInitiallyHidden: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,
      backgroundThrottling: false,
    },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    win.loadURL(`${devUrl}${devUrl.includes('?') ? '&' : '?'}mode=snip-overlay&dark=${isDark ? '1' : '0'}`);
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'), {
      query: { mode: 'snip-overlay', dark: isDark ? '1' : '0' },
    });
  }
  win.webContents.on('did-finish-load', () => {
    if (!win.isDestroyed()) win.webContents.setZoomFactor(1);
  });
  win.on('closed', () => {
    if (snipOverlayWindow === win) snipOverlayWindow = null;
  });
  return win;
}

/** Pre-load a hidden overlay window so the first F1 press is as instant as Snipaste. */
function prewarmSnipOverlay(): void {
  try {
    if (snipOverlayWindow && !snipOverlayWindow.isDestroyed()) return;
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()) || screen.getPrimaryDisplay();
    snipOverlayWindow = createSnipOverlayWindow(display, nativeTheme.shouldUseDarkColors);
  } catch {
    // ignore
  }
}

async function startScreenshotCapture(options?: { isDark?: boolean }): Promise<{ ok: boolean; error?: string }> {
  try {
    if (snipOverlayWindow && !snipOverlayWindow.isDestroyed() && snipOverlayWindow.isVisible()) {
      snipOverlayWindow.focus();
      return { ok: true };
    }
    const cursorPt = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(cursorPt) || screen.getPrimaryDisplay();
    const { x, y, width, height } = display.bounds;
    const scaleFactor = display.scaleFactor || 1;
    const isDark = typeof options?.isDark === 'boolean' ? options.isDark : nativeTheme.shouldUseDarkColors;
    const initialCursor = {
      x: Math.max(0, Math.min(width, cursorPt.x - x)),
      y: Math.max(0, Math.min(height, cursorPt.y - y)),
    };

    // 1) Fast path: persistent native GDI helper (~20-40ms, includes window rects in the same round trip)
    let frame = await captureDisplayNative(display);

    // 2) Fallback: Electron desktopCapturer (slow on big displays, but always available)
    if (!frame) {
      const windowDetectPromise = detectVisibleWindowRects(display);
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: {
          width: Math.max(1, Math.round(width * scaleFactor)),
          height: Math.max(1, Math.round(height * scaleFactor)),
        },
      });
      const matched = sources.find((s) => String(s.display_id) === String(display.id)) ?? sources[0];
      if (!matched || matched.thumbnail.isEmpty()) {
        return { ok: false, error: '无法捕获屏幕图像' };
      }
      const windows = await Promise.race([
        windowDetectPromise,
        new Promise<Array<{ x: number; y: number; w: number; h: number }>>((resolve) =>
          setTimeout(() => resolve([]), 160)
        ),
      ]);
      const size = matched.thumbnail.getSize();
      frame = { bitmap: matched.thumbnail.toBitmap(), pxW: size.width, pxH: size.height, rgba: false, windows };
    }

    pendingSnipCapture = {
      bitmap: frame.bitmap,
      rgba: frame.rgba,
      pxWidth: frame.pxW,
      pxHeight: frame.pxH,
      width,
      height,
      scaleFactor,
      displayX: x,
      displayY: y,
      isDark,
      initialCursor,
      windows: frame.windows,
    };

    let win = snipOverlayWindow;
    const reused = Boolean(win && !win.isDestroyed());
    if (!win || win.isDestroyed()) {
      win = createSnipOverlayWindow(display, isDark);
      snipOverlayWindow = win;
    }
    const target = win;

    let shown = false;
    const revealSnip = () => {
      if (shown || target.isDestroyed()) return;
      shown = true;
      // Shown fully transparent first, made opaque only after the renderer confirms the NEW frame
      // is composited => never flashes a stale previous screenshot or a blank background.
      target.setOpacity(0);
      target.setBounds({ x, y, width, height });
      const b = target.getBounds();
      if (b.width !== width || b.height !== height || b.x !== x || b.y !== y) {
        target.setBounds({ x, y, width, height });
      }
      // Show INACTIVE while opacity=0 so the previously focused window doesn't lose focus & repaint its titlebar!
      target.showInactive();
      target.moveTop();
      // Give cold GPU swapchain enough time on first-ever F1 press so it never flashes blank before snip:painted!
      const revealOpaque = () => {
        if (target.isDestroyed()) return;
        target.setOpacity(1);
        target.focus();
      };
      const fallback = setTimeout(revealOpaque, 650);
      ipcMain.removeHandler('snip:painted');
      ipcMain.handle('snip:painted', () => {
        clearTimeout(fallback);
        // Wait 1 vsync frame so DirectComposition finishes presenting the painted canvas to DWM
        setTimeout(revealOpaque, 16);
      });
      target.webContents.send('snip:shown');
      // Warm up spare pin shell lazily after F1 opens so clicking Pin is instant without costing idle RAM
      setTimeout(() => prewarmPinShell(), 120);
    };
    ipcMain.removeHandler('snip:ready');
    ipcMain.handle('snip:ready', () => revealSnip());
    setTimeout(revealSnip, reused ? 400 : 1200);

    if (reused) {
      target.webContents.send('snip:capture-updated', pendingSnipCapture);
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function hideSnipOverlay(): void {
  if (snipOverlayWindow && !snipOverlayWindow.isDestroyed()) {
    snipOverlayWindow.setOpacity(0);
    snipOverlayWindow.hide();
  }
  pendingSnipCapture = null;
}

// ---------- Native helper (GDI capture / window rects / Windows OCR) ----------

let snipNative: SnipNativeHelper | null = null;

function getSnipNative(): SnipNativeHelper | null {
  if (process.platform !== 'win32') return null;
  if (!snipNative) snipNative = new SnipNativeHelper(app.getPath('userData'));
  return snipNative;
}

function physRectsToDisplayDip(
  rects: PhysRect[],
  display: Electron.Display
): Array<{ x: number; y: number; w: number; h: number }> {
  const out: Array<{ x: number; y: number; w: number; h: number }> = [];
  const { x: dx, y: dy, width: dw, height: dh } = display.bounds;
  const sf = display.scaleFactor || 1;
  for (const r of rects) {
    let d: Electron.Rectangle;
    try {
      d = screen.screenToDipRect(null, { x: r.x, y: r.y, width: r.w, height: r.h });
    } catch {
      d = { x: r.x / sf, y: r.y / sf, width: r.w / sf, height: r.h / sf };
    }
    const x1 = Math.max(0, Math.round(d.x - dx));
    const y1 = Math.max(0, Math.round(d.y - dy));
    const x2 = Math.min(dw, Math.round(d.x - dx + d.width));
    const y2 = Math.min(dh, Math.round(d.y - dy + d.height));
    if (x2 - x1 >= 24 && y2 - y1 >= 24) out.push({ x: x1, y: y1, w: x2 - x1, h: y2 - y1 });
  }
  return out;
}

async function captureDisplayNative(display: Electron.Display): Promise<{
  bitmap: Buffer;
  pxW: number;
  pxH: number;
  rgba: boolean;
  windows: Array<{ x: number; y: number; w: number; h: number }>;
} | null> {
  const helper = getSnipNative();
  if (!helper) return null;
  if (!helper.isReady) {
    void helper.start();
    return null;
  }
  let phys: Electron.Rectangle;
  try {
    phys = screen.dipToScreenRect(null, display.bounds);
  } catch {
    const sf = display.scaleFactor || 1;
    phys = {
      x: Math.round(display.bounds.x * sf),
      y: Math.round(display.bounds.y * sf),
      width: Math.round(display.bounds.width * sf),
      height: Math.round(display.bounds.height * sf),
    };
  }
  const file = path.join(os.tmpdir(), 'suiji-snip-frame.raw');
  const res = await helper.call('capture', { x: phys.x, y: phys.y, w: phys.width, h: phys.height, path: file }, 2500);
  if (!res?.ok) return null;
  try {
    const bitmap = await fs.readFile(file);
    if (bitmap.length < phys.width * phys.height * 4) return null;
    return {
      bitmap,
      pxW: phys.width,
      pxH: phys.height,
      rgba: true,
      windows: physRectsToDisplayDip(parsePhysRects(res.windows), display),
    };
  } catch {
    return null;
  }
}

async function runOcrOnImage(img: Electron.NativeImage): Promise<{ ok: boolean; text?: string; error?: string }> {
  const helper = getSnipNative();
  if (!helper) return { ok: false, error: '当前系统暂不支持本地文字识别（需要 Windows 10 / 11）' };
  if (!helper.isReady) {
    const ok = await helper.start();
    if (!ok) return { ok: false, error: '文字识别引擎启动失败，请稍后重试' };
  }
  let work = img;
  const s = img.getSize();
  const longest = Math.max(s.width, s.height);
  const MAX = 2600;
  if (longest > MAX) {
    const k = MAX / longest;
    work = img.resize({ width: Math.round(s.width * k), height: Math.round(s.height * k), quality: 'best' });
  } else if (longest < 1300) {
    // Upscaling small crops markedly improves recognition of UI-sized text
    const k = Math.min(2, MAX / longest);
    work = img.resize({ width: Math.round(s.width * k), height: Math.round(s.height * k), quality: 'best' });
  }
  const file = path.join(os.tmpdir(), `suiji-ocr-${Date.now()}.png`);
  try {
    await fs.writeFile(file, work.toPNG());
    const r = await helper.call('ocr', { path: file, lang: '' }, 30000);
    if (!r?.ok) {
      if (String(r?.error || '').includes('NO_OCR_LANG')) {
        return {
          ok: false,
          error: '系统未安装 OCR 语言包：请到 Windows 设置 → 时间和语言 → 语言和区域，为「中文(简体)」安装「光学字符识别」',
        };
      }
      return { ok: false, error: `识别失败：${r?.error || '未知错误'}` };
    }
    return { ok: true, text: tidyOcrText(String(r.text || '')) };
  } finally {
    void fs.unlink(file).catch(() => {});
  }
}

let ocrWindow: BrowserWindow | null = null;

function loadLightPage(win: BrowserWindow, page: 'pin.html' | 'ocr.html', query: Record<string, string> = {}): void {
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    const u = new URL(page, devUrl.endsWith('/') ? devUrl : `${devUrl}/`);
    for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v);
    void win.loadURL(u.toString());
  } else {
    void win.loadFile(path.join(__dirname, `../dist/${page}`), { query });
  }
}

async function openOcrWindowFor(img: Electron.NativeImage, near?: Electron.Rectangle): Promise<void> {
  const isDark = nativeTheme.shouldUseDarkColors;
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor) || screen.getPrimaryDisplay();
  const W = 460;
  const H = 380;
  let x = Math.round((near ? near.x + near.width + 12 : cursor.x + 16));
  let y = Math.round(near ? near.y : cursor.y - 40);
  const wa = display.workArea;
  if (x + W > wa.x + wa.width) x = Math.max(wa.x + 8, (near ? near.x - W - 12 : cursor.x - W - 16));
  if (y + H > wa.y + wa.height) y = wa.y + wa.height - H - 8;
  if (y < wa.y) y = wa.y + 8;

  if (!ocrWindow || ocrWindow.isDestroyed()) {
    ocrWindow = new BrowserWindow({
      width: W,
      height: H,
      x,
      y,
      minWidth: 320,
      minHeight: 220,
      frame: false,
      transparent: false,
      backgroundColor: isDark ? '#1c2028' : '#ffffff',
      resizable: true,
      skipTaskbar: false,
      alwaysOnTop: true,
      hasShadow: true,
      roundedCorners: true,
      show: false,
      title: '随记 · 文字识别',
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });
    applyWindowAlwaysOnTop(ocrWindow, true);
    const w = ocrWindow;
    w.on('closed', () => {
      if (ocrWindow === w) ocrWindow = null;
    });
    loadLightPage(w, 'ocr.html', { dark: isDark ? '1' : '0' });
    await new Promise<void>((resolve) => w.webContents.once('did-finish-load', () => resolve()));
  } else {
    ocrWindow.setBounds({ x, y, width: W, height: H });
    ocrWindow.setBackgroundColor(isDark ? '#1c2028' : '#ffffff');
  }
  const win = ocrWindow;
  win.webContents.send('ocr:result', { status: 'loading', dark: isDark });
  win.show();
  win.focus();
  const res = await runOcrOnImage(img);
  if (win.isDestroyed()) return;
  if (res.ok && res.text) clipboard.writeText(res.text);
  win.webContents.send('ocr:result', {
    status: res.ok ? 'done' : 'error',
    text: res.text || '',
    error: res.error,
    copied: Boolean(res.ok && res.text),
    dark: isDark,
  });
}

async function saveImageWithDialog(img: Electron.NativeImage, parent?: BrowserWindow | null): Promise<boolean> {
  const ts = new Date().toISOString().replace(/[:.T]/g, '-').slice(0, 19);
  const opts: Electron.SaveDialogOptions = {
    title: '保存截图',
    defaultPath: path.join(app.getPath('pictures'), `随记截图-${ts}.png`),
    filters: [
      { name: 'PNG 图片', extensions: ['png'] },
      { name: 'JPEG 图片', extensions: ['jpg', 'jpeg'] },
    ],
  };
  const r = parent && !parent.isDestroyed() ? await dialog.showSaveDialog(parent, opts) : await dialog.showSaveDialog(opts);
  if (r.canceled || !r.filePath) return false;
  const isJpg = /\.jpe?g$/i.test(r.filePath);
  await fs.writeFile(r.filePath, isJpg ? img.toJPEG(95) : img.toPNG());
  return true;
}

function deliverImageToMain(payload: { target: 'refboard' | 'active-doc'; dataUrl: string; name?: string }): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('image:incoming', payload);
    if (payload.target === 'active-doc') showAndFocusMainWindow();
  }
  if (payload.target === 'refboard' && refBoardWindow && !refBoardWindow.isDestroyed()) {
    refBoardWindow.webContents.send('image:incoming', payload);
  }
}

// ---------- Pinned images: lightweight page + pre-warmed window pool ----------

let sparePinShell: { win: BrowserWindow; loaded: Promise<void> } | null = null;
const pinReadyWaiters = new Map<string, () => void>();
const pinPaintedWaiters = new Map<string, () => void>();

function createPinShell(): { win: BrowserWindow; loaded: Promise<void> } {
  const win = new BrowserWindow({
    width: 120,
    height: 120,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    show: false,
    paintWhenInitiallyHidden: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
    },
  });
  // Use 'floating' (NOT 'screen-saver') on transparent pin windows so Windows 11 DWM MPO
  // never blacks out hardware-accelerated video players (Edge/Chrome/PotPlayer) underneath!
  win.setAlwaysOnTop(true, 'floating');
  const loaded = new Promise<void>((resolve) => {
    win.webContents.once('did-finish-load', () => {
      if (!win.isDestroyed()) win.webContents.setZoomFactor(1);
      resolve();
    });
  });
  loadLightPage(win, 'pin.html');
  return { win, loaded };
}

function prewarmPinShell(): void {
  if (!sparePinShell || sparePinShell.win.isDestroyed()) sparePinShell = createPinShell();
}

async function claimPinShell(): Promise<BrowserWindow> {
  let s = sparePinShell;
  sparePinShell = null;
  if (!s || s.win.isDestroyed()) s = createPinShell();
  await s.loaded;
  return s.win;
}

function layoutPin(entry: PinEntry): void {
  if (entry.win.isDestroyed()) return;
  const w = Math.max(16, Math.round(entry.baseWidth * entry.scale));
  const h = Math.max(16, Math.round(entry.baseHeight * entry.scale));
  const winW = w + PIN_SHADOW_PAD * 2;
  const winH = h + PIN_SHADOW_PAD * 2;
  entry.win.setBounds(
    { x: Math.round(entry.centerX - winW / 2), y: Math.round(entry.centerY - winH / 2), width: winW, height: winH },
    false
  );
}

/** Eased zoom toward targetScale, anchored on the image top-left corner (Snipaste-style), driven at ~120Hz in main. */
function animatePinScale(entry: PinEntry, targetScale: number, anchor?: { x: number; y: number }): void {
  entry.targetScale = Math.max(0.1, Math.min(8, targetScale));
  const topLeftAnchor = {
    x: entry.centerX - (entry.baseWidth * entry.scale) / 2,
    y: entry.centerY - (entry.baseHeight * entry.scale) / 2,
  };
  entry.zoomAnchor = anchor ?? topLeftAnchor;
  if (entry.zoomTimer) return;
  entry.zoomTimer = setInterval(() => {
    if (entry.win.isDestroyed()) {
      if (entry.zoomTimer) clearInterval(entry.zoomTimer);
      entry.zoomTimer = null;
      return;
    }
    const target = entry.targetScale ?? entry.scale;
    let next = entry.scale + (target - entry.scale) * 0.35;
    if (Math.abs(target - next) < 0.0015) next = target;
    const ratio = next / entry.scale;
    const a = entry.zoomAnchor ?? { x: entry.centerX, y: entry.centerY };
    entry.centerX = a.x + (entry.centerX - a.x) * ratio;
    entry.centerY = a.y + (entry.centerY - a.y) * ratio;
    entry.scale = next;
    layoutPin(entry);
    if (next === target) {
      if (entry.zoomTimer) clearInterval(entry.zoomTimer);
      entry.zoomTimer = null;
    }
  }, 8);
}

function sendPinHud(entry: PinEntry, text: string): void {
  if (!entry.win.isDestroyed()) entry.win.webContents.send('pin:menu-action', { action: 'hud', text });
}

async function createPinFromImage(
  img: Electron.NativeImage,
  opts: { x?: number; y?: number; width?: number; height?: number; handoffFromSnip?: boolean } = {}
): Promise<{ ok: boolean; id?: string }> {
  const px = img.getSize();
  if (!px.width || !px.height) return { ok: false };
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor) || screen.getPrimaryDisplay();
  const sf = display.scaleFactor || 1;
  let w = opts.width ?? px.width / sf;
  let h = opts.height ?? px.height / sf;
  const hasPos = typeof opts.x === 'number' && typeof opts.y === 'number';
  if (!hasPos) {
    const maxW = display.workArea.width * 0.85;
    const maxH = display.workArea.height * 0.85;
    if (w > maxW || h > maxH) {
      const k = Math.min(maxW / w, maxH / h);
      w *= k;
      h *= k;
    }
  }
  const left = hasPos ? (opts.x as number) : display.workArea.x + (display.workArea.width - w) / 2;
  const top = hasPos ? (opts.y as number) : display.workArea.y + (display.workArea.height - h) / 2;

  const win = await claimPinShell();
  const id = `pin-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const entry: PinEntry = {
    win,
    image: img,
    baseWidth: w,
    baseHeight: h,
    scale: 1,
    centerX: left + w / 2,
    centerY: top + h / 2,
    alwaysOnTop: true,
    opacity: 1,
  };
  pinWindows.set(id, entry);
  win.on('closed', () => {
    if (entry.zoomTimer) clearInterval(entry.zoomTimer);
    pinWindows.delete(id);
  });
  layoutPin(entry);

  // Hand the raw pixels to the already-loaded page (no PNG encode / decode, no React boot)
  await new Promise<void>((resolve) => {
    const t = setTimeout(resolve, 500);
    pinReadyWaiters.set(id, () => {
      clearTimeout(t);
      resolve();
    });
    win.webContents.send('pin:init', {
      id,
      bitmap: img.toBitmap(),
      pxWidth: px.width,
      pxHeight: px.height,
    });
  });
  pinReadyWaiters.delete(id);
  if (win.isDestroyed()) return { ok: false };

  // showInactive avoids stealing focus from playing video windows (prevents Win11 MPO video blackout)
  win.showInactive();
  win.moveTop();

  if (opts.handoffFromSnip) {
    // Keep the frozen overlay on top until the pin has actually composited => zero flicker hand-off
    await new Promise<void>((resolve) => {
      const t = setTimeout(resolve, 160);
      pinPaintedWaiters.set(id, () => {
        clearTimeout(t);
        resolve();
      });
      win.webContents.send('pin:shown');
    });
    pinPaintedWaiters.delete(id);
    hideSnipOverlay();
  }
  setTimeout(prewarmPinShell, 250);
  return { ok: true, id };
}

function pinImageFromClipboard(): { ok: boolean; error?: string } {
  const img = clipboard.readImage();
  if (!img || img.isEmpty()) {
    return { ok: false, error: '剪贴板中没有图片' };
  }
  void createPinFromImage(img);
  return { ok: true };
}

function getRefBoardsFilePath(): string {
  return path.join(getDataDir(), 'suiji-refboards.json');
}

function openRefBoardWindow(): { ok: boolean } {
  if (refBoardWindow && !refBoardWindow.isDestroyed()) {
    if (refBoardWindow.isMinimized()) refBoardWindow.restore();
    refBoardWindow.show();
    refBoardWindow.moveTop();
    refBoardWindow.focus();
    return { ok: true };
  }
  const initialDark = readConfig().lastTheme === 'dark';
  refBoardWindow = new BrowserWindow({
    width: 980,
    height: 660,
    minWidth: 360,
    minHeight: 260,
    title: '随记 · 自由参考图看板',
    icon: path.join(__dirname, '../assets/icon.png'),
    ...getUnifiedResizableWindowChrome(initialDark),
    frame: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,
      backgroundThrottling: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    refBoardWindow.loadURL(`${devUrl}${devUrl.includes('?') ? '&' : '?'}mode=ref-board`);
  } else {
    refBoardWindow.loadFile(path.join(__dirname, '../dist/index.html'), {
      query: { mode: 'ref-board' },
    });
  }

  const win = refBoardWindow;
  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) {
      win.show();
      win.moveTop();
      win.focus();
    }
  });
  win.on('closed', () => {
    if (refBoardWindow === win) refBoardWindow = null;
  });
  return { ok: true };
}

let vinylDesktopWindow: BrowserWindow | null = null;
let neteaseLoginWindow: BrowserWindow | null = null;

function openVinylDesktopWindow(): { ok: boolean } {
  if (vinylDesktopWindow && !vinylDesktopWindow.isDestroyed()) {
    if (vinylDesktopWindow.isMinimized()) vinylDesktopWindow.restore();
    vinylDesktopWindow.show();
    vinylDesktopWindow.moveTop();
    vinylDesktopWindow.focus();
    return { ok: true };
  }
  vinylDesktopWindow = new BrowserWindow({
    width: 1020,
    height: 640,
    minWidth: 520,
    minHeight: 360,
    title: '随记 · 透明桌面黑胶歌词',
    icon: path.join(__dirname, '../assets/icon.png'),
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    hasShadow: false,
    resizable: true,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,
      backgroundThrottling: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    vinylDesktopWindow.loadURL(`${devUrl}${devUrl.includes('?') ? '&' : '?'}mode=vinyl-desktop`);
  } else {
    vinylDesktopWindow.loadFile(path.join(__dirname, '../dist/index.html'), {
      query: { mode: 'vinyl-desktop' },
    });
  }

  const win = vinylDesktopWindow;
  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) {
      win.show();
      win.moveTop();
      win.focus();
    }
  });
  win.on('closed', () => {
    if (vinylDesktopWindow === win) vinylDesktopWindow = null;
  });
  return { ok: true };
}

function openNeteaseLoginWindow(): { ok: boolean } {
  if (neteaseLoginWindow && !neteaseLoginWindow.isDestroyed()) {
    neteaseLoginWindow.show();
    neteaseLoginWindow.focus();
    return { ok: true };
  }
  neteaseLoginWindow = new BrowserWindow({
    width: 980,
    height: 700,
    title: '登录网易云音乐 · 同步歌单与 VIP 播放',
    icon: path.join(__dirname, '../assets/icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  void neteaseLoginWindow.loadURL('https://music.163.com/');
  const win = neteaseLoginWindow;
  win.on('closed', () => {
    if (neteaseLoginWindow === win) neteaseLoginWindow = null;
  });
  return { ok: true };
}

ipcMain.handle('snip:start', async (_event, options?: { isDark?: boolean }) => startScreenshotCapture(options));
ipcMain.handle('snip:get-capture', () => {
  if (!pendingSnipCapture) return { ok: false };
  return { ok: true, ...pendingSnipCapture };
});
ipcMain.handle('snip:close', () => {
  // Keep the window pre-warmed & hidden so the next screenshot opens instantly
  hideSnipOverlay();
});

/**
 * Snip overlay finished: receives the composited crop as raw BGRA pixels (no PNG encode in the renderer).
 */
ipcMain.handle(
  'snip:finish',
  async (
    _event,
    p: {
      action: 'copy' | 'pin' | 'save' | 'refboard' | 'doc' | 'ocr';
      bgra: Uint8Array;
      pxWidth: number;
      pxHeight: number;
      x: number;
      y: number;
      width: number;
      height: number;
    }
  ) => {
    try {
      const meta = pendingSnipCapture;
      const img = nativeImage.createFromBitmap(Buffer.from(p.bgra), {
        width: p.pxWidth,
        height: p.pxHeight,
        scaleFactor: 1,
      });
      const screenRect = {
        x: (meta?.displayX ?? 0) + p.x,
        y: (meta?.displayY ?? 0) + p.y,
        width: p.width,
        height: p.height,
      };
      if (p.action === 'pin') {
        await createPinFromImage(img, { ...screenRect, handoffFromSnip: true });
        return { ok: true };
      }
      hideSnipOverlay();
      if (p.action === 'copy') {
        clipboard.writeImage(img);
      } else if (p.action === 'save') {
        await saveImageWithDialog(img);
      } else if (p.action === 'refboard' || p.action === 'doc') {
        deliverImageToMain({
          target: p.action === 'doc' ? 'active-doc' : 'refboard',
          dataUrl: img.toDataURL(),
          name: `截图-${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`,
        });
      } else if (p.action === 'ocr') {
        void openOcrWindowFor(img, screenRect);
      }
      return { ok: true };
    } catch (err) {
      hideSnipOverlay();
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }
);

ipcMain.handle(
  'pin:create',
  async (_event, payload: { dataUrl: string; x?: number; y?: number; width: number; height: number }) => {
    const img = nativeImage.createFromDataURL(payload.dataUrl);
    if (img.isEmpty()) return { ok: false };
    return createPinFromImage(img, {
      x: payload.x,
      y: payload.y,
      width: payload.width || undefined,
      height: payload.height || undefined,
    });
  }
);
ipcMain.handle('pin:from-clipboard', () => pinImageFromClipboard());
ipcMain.handle('pin:get-data', (_event, id: string) => {
  const entry = pinWindows.get(id);
  if (!entry) return { ok: false };
  return {
    ok: true,
    dataUrl: entry.image.toDataURL(),
    width: entry.baseWidth,
    height: entry.baseHeight,
    alwaysOnTop: entry.alwaysOnTop,
    opacity: entry.opacity,
  };
});
ipcMain.handle('pin:ready', (_event, id: string) => {
  pinReadyWaiters.get(id)?.();
});
ipcMain.handle('pin:painted', (_event, id: string) => {
  pinPaintedWaiters.get(id)?.();
});
ipcMain.handle('pin:move-by', (_event, payload: { id: string; dx: number; dy: number }) => {
  const entry = pinWindows.get(payload.id);
  if (!entry || entry.win.isDestroyed()) return;
  entry.centerX += payload.dx;
  entry.centerY += payload.dy;
  if (entry.zoomAnchor) {
    entry.zoomAnchor = { x: entry.zoomAnchor.x + payload.dx, y: entry.zoomAnchor.y + payload.dy };
  }
  const w = Math.max(16, Math.round(entry.baseWidth * entry.scale));
  const h = Math.max(16, Math.round(entry.baseHeight * entry.scale));
  entry.win.setPosition(
    Math.round(entry.centerX - (w + PIN_SHADOW_PAD * 2) / 2),
    Math.round(entry.centerY - (h + PIN_SHADOW_PAD * 2) / 2),
    false
  );
});

async function runPinAction(id: string, action: string, value?: number): Promise<void> {
  const entry = pinWindows.get(id);
  if (!entry || entry.win.isDestroyed()) return;
  if (action === 'copy') {
    clipboard.writeImage(entry.image);
    sendPinHud(entry, '已复制到剪贴板');
  } else if (action === 'save') {
    if (await saveImageWithDialog(entry.image, entry.win)) sendPinHud(entry, '已保存');
  } else if (action === 'ocr') {
    void openOcrWindowFor(entry.image, entry.win.getBounds());
  } else if (action === 'to-refboard' || action === 'to-doc') {
    deliverImageToMain({
      target: action === 'to-doc' ? 'active-doc' : 'refboard',
      dataUrl: entry.image.toDataURL(),
      name: `贴图-${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`,
    });
    sendPinHud(entry, action === 'to-doc' ? '已插入当前笔记' : '已放入参考板');
  } else if (action === 'scale' && typeof value === 'number') {
    animatePinScale(entry, value);
    sendPinHud(entry, `${Math.round(value * 100)}%`);
  } else if (action === 'opacity' && typeof value === 'number') {
    entry.opacity = Math.max(0.15, Math.min(1, value));
    entry.win.setOpacity(entry.opacity);
    sendPinHud(entry, `透明度 ${Math.round(entry.opacity * 100)}%`);
  } else if (action === 'toggle-top') {
    entry.alwaysOnTop = !entry.alwaysOnTop;
    if (entry.alwaysOnTop) {
      entry.win.setAlwaysOnTop(true, 'floating');
      entry.win.moveTop();
    } else {
      entry.win.setAlwaysOnTop(false);
    }
    sendPinHud(entry, entry.alwaysOnTop ? '已保持置顶' : '已取消置顶');
  } else if (action === 'close') {
    entry.win.close();
  } else {
    // Pure visual transforms (rotate / flip / grayscale / reset) are applied by the page itself
    if (action === 'rotate') {
      const bw = entry.baseWidth;
      entry.baseWidth = entry.baseHeight;
      entry.baseHeight = bw;
      entry.rotation = ((entry.rotation ?? 0) + 90) % 360;
      layoutPin(entry);
    } else if (action === 'reset' && (entry.rotation ?? 0) % 180 !== 0) {
      const bw = entry.baseWidth;
      entry.baseWidth = entry.baseHeight;
      entry.baseHeight = bw;
    }
    if (action === 'reset') entry.rotation = 0;
    entry.win.webContents.send('pin:menu-action', { action, value });
    if (action === 'reset') {
      animatePinScale(entry, 1);
      entry.opacity = 1;
      entry.win.setOpacity(1);
    }
  }
}

ipcMain.handle('pin:action', (_event, payload: { id: string; action: string; value?: number }) =>
  runPinAction(payload.id, payload.action, payload.value)
);

ipcMain.handle(
  'pin:update',
  (
    _event,
    payload: {
      id: string;
      width?: number;
      height?: number;
      zoomBy?: number;
      opacity?: number;
      alwaysOnTop?: boolean;
      close?: boolean;
    }
  ) => {
    const entry = pinWindows.get(payload.id);
    if (!entry || entry.win.isDestroyed()) return { ok: false };
    if (payload.close) {
      entry.win.close();
      return { ok: true };
    }
    if (typeof payload.zoomBy === 'number' && payload.zoomBy > 0) {
      // Anchor zoom to the image's top-left corner (same as Snipaste)
      animatePinScale(entry, (entry.targetScale ?? entry.scale) * payload.zoomBy);
    } else if (typeof payload.width === 'number') {
      animatePinScale(entry, payload.width / Math.max(1, entry.baseWidth));
    }
    if (typeof payload.opacity === 'number') {
      entry.opacity = Math.max(0.15, Math.min(1, payload.opacity));
      entry.win.setOpacity(entry.opacity);
    }
    if (typeof payload.alwaysOnTop === 'boolean') {
      entry.alwaysOnTop = payload.alwaysOnTop;
      if (entry.alwaysOnTop) {
        entry.win.setAlwaysOnTop(true, 'floating');
        entry.win.moveTop();
      } else {
        entry.win.setAlwaysOnTop(false);
      }
    }
    const s = entry.targetScale ?? entry.scale;
    return {
      ok: true,
      width: Math.round(entry.baseWidth * s),
      height: Math.round(entry.baseHeight * s),
      scalePct: Math.round(s * 100),
      opacity: entry.opacity,
      alwaysOnTop: entry.alwaysOnTop,
    };
  }
);

ipcMain.handle(
  'pin:context-menu',
  (event, payload: { id: string; grayscale?: boolean }) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const entry = pinWindows.get(payload.id);
    if (!win || !entry) return;
    const act = (action: string, value?: number) => () => void runPinAction(payload.id, action, value);
    const pct = Math.round((entry.targetScale ?? entry.scale) * 100);
    const menu = Menu.buildFromTemplate([
      { label: '复制图片\tCtrl+C', click: act('copy') },
      { label: '识别图中文字 (OCR)\tCtrl+O', click: act('ocr') },
      { label: '另存为…\tCtrl+S', click: act('save') },
      { type: 'separator' },
      { label: '放入自由参考板', click: act('to-refboard') },
      { label: '插入当前随记笔记', click: act('to-doc') },
      { type: 'separator' },
      {
        label: `缩放 (${pct}%)`,
        submenu: [
          { label: '25%', click: act('scale', 0.25) },
          { label: '50%', click: act('scale', 0.5) },
          { label: '100%（原始大小）\t空格', click: act('scale', 1) },
          { label: '150%', click: act('scale', 1.5) },
          { label: '200%', click: act('scale', 2) },
          { label: '300%', click: act('scale', 3) },
        ],
      },
      {
        label: `透明度 (${Math.round(entry.opacity * 100)}%)`,
        submenu: [1, 0.85, 0.65, 0.45, 0.25].map((v) => ({
          label: `${Math.round(v * 100)}%${v === 1 ? '（不透明）' : ''}`,
          type: 'radio' as const,
          checked: Math.abs(entry.opacity - v) < 0.02,
          click: act('opacity', v),
        })),
      },
      {
        label: '图像变换',
        submenu: [
          { label: '顺时针旋转 90°\tR', click: act('rotate') },
          { label: '水平翻转\tH', click: act('flip-h') },
          { label: '垂直翻转\tV', click: act('flip-v') },
          { label: '灰度明度预览\tG', type: 'checkbox', checked: Boolean(payload.grayscale), click: act('grayscale') },
          { type: 'separator' },
          { label: '重置全部变换', click: act('reset') },
        ],
      },
      { label: '保持置顶', type: 'checkbox', checked: entry.alwaysOnTop, click: act('toggle-top') },
      { type: 'separator' },
      { label: '关闭贴图\tEsc / 双击', click: act('close') },
    ]);
    menu.popup({ window: win });
  }
);

ipcMain.handle('image:send-to-main', (_event, payload: { target: 'refboard' | 'active-doc'; dataUrl: string; name?: string }) => {
  deliverImageToMain(payload);
  return { ok: true };
});

ipcMain.handle('ocr:copy', (_event, text: string) => {
  clipboard.writeText(String(text ?? ''));
  return { ok: true };
});
ipcMain.handle('ocr:close', () => {
  if (ocrWindow && !ocrWindow.isDestroyed()) ocrWindow.hide();
});

ipcMain.handle('refboard:open', () => openRefBoardWindow());
ipcMain.handle('vinyl-desktop:open', () => openVinylDesktopWindow());
ipcMain.handle(
  'vinyl-desktop:set-props',
  (
    _event,
    payload: { alwaysOnTop?: boolean; minimize?: boolean; maximizeToggle?: boolean; close?: boolean }
  ) => {
    if (!vinylDesktopWindow || vinylDesktopWindow.isDestroyed()) return { ok: false };
    if (payload.close) {
      vinylDesktopWindow.close();
      return { ok: true };
    }
    if (payload.minimize) vinylDesktopWindow.minimize();
    if (payload.maximizeToggle) {
      if (vinylDesktopWindow.isMaximized()) vinylDesktopWindow.unmaximize();
      else vinylDesktopWindow.maximize();
    }
    if (typeof payload.alwaysOnTop === 'boolean') {
      applyWindowAlwaysOnTop(vinylDesktopWindow, payload.alwaysOnTop);
    }
    return { ok: true, alwaysOnTop: vinylDesktopWindow.isAlwaysOnTop() };
  }
);
ipcMain.handle('vinyl:open-netease-login', () => openNeteaseLoginWindow());
ipcMain.handle('refboard:close', () => {
  if (refBoardWindow && !refBoardWindow.isDestroyed()) refBoardWindow.close();
});
ipcMain.handle(
  'refboard:set-props',
  (
    _event,
    payload: { alwaysOnTop?: boolean; opacity?: number; minimize?: boolean; maximizeToggle?: boolean }
  ) => {
    if (!refBoardWindow || refBoardWindow.isDestroyed()) return { ok: false };
    if (payload.minimize) refBoardWindow.minimize();
    if (payload.maximizeToggle) {
      if (refBoardWindow.isMaximized()) refBoardWindow.unmaximize();
      else refBoardWindow.maximize();
    }
    if (typeof payload.alwaysOnTop === 'boolean') {
      applyWindowAlwaysOnTop(refBoardWindow, payload.alwaysOnTop);
    }
    if (typeof payload.opacity === 'number') {
      refBoardWindow.setOpacity(Math.max(0.25, Math.min(1, payload.opacity)));
    }
    return { ok: true, alwaysOnTop: refBoardWindow.isAlwaysOnTop() };
  }
);
ipcMain.handle('refboard:load', async () => {
  try {
    const raw = await fs.readFile(getRefBoardsFilePath(), 'utf-8');
    return { ok: true, data: JSON.parse(raw) };
  } catch {
    return { ok: true, data: null };
  }
});
ipcMain.handle('refboard:save', async (event, data: unknown) => {
  try {
    const filePath = getRefBoardsFilePath();
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const tmp = `${filePath}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(data), 'utf-8');
    await fs.rename(tmp, filePath);
    if (mainWindow && !mainWindow.isDestroyed() && event.sender !== mainWindow.webContents) {
      mainWindow.webContents.send('refboard:synced', data);
    }
    if (refBoardWindow && !refBoardWindow.isDestroyed() && event.sender !== refBoardWindow.webContents) {
      refBoardWindow.webContents.send('refboard:synced', data);
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
});
ipcMain.handle('refboard:fetch-image', async (_event, url: string) => {
  try {
    if (!/^https?:\/\//i.test(url)) return { ok: false, error: '无效的图片链接' };
    const u = new URL(url);
    const resp = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Referer: `${u.protocol}//${u.host}/`,
      },
    });
    if (!resp.ok) return { ok: false, error: `HTTP ${resp.status}` };
    const ct = resp.headers.get('content-type') || 'image/png';
    if (!ct.startsWith('image/') && !ct.includes('octet-stream')) {
      return { ok: false, error: '链接不是图片格式' };
    }
    const buf = Buffer.from(await resp.arrayBuffer());
    const mime = ct.startsWith('image/') ? ct.split(';')[0] : 'image/png';
    return { ok: true, dataUrl: `data:${mime};base64,${buf.toString('base64')}` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
});

app.on('before-quit', () => {
  snipNative?.stop();
  stopLiveSpeechProcess();
  stopAsrDaemon();
});