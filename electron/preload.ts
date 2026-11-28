import { contextBridge, ipcRenderer, webFrame } from 'electron';

export interface ElectronAPI {
  minimizeWindow: () => Promise<void>;
  toggleMaximizeWindow: () => Promise<boolean>;
  closeWindow: () => Promise<void>;
  isMaximized: () => Promise<boolean>;
  onMaximizedChanged: (cb: (maximized: boolean) => void) => () => void;
  setTheme: (isDark: boolean) => Promise<void>;
  onThemeChanged: (cb: (isDark: boolean) => void) => () => void;
  setAlwaysOnTop: (on: boolean) => Promise<boolean>;
  getAlwaysOnTop: () => Promise<boolean>;
  onAlwaysOnTopChanged: (cb: (pinned: boolean) => void) => () => void;
  setCloseBehavior: (behavior: 'ask' | 'tray' | 'quit') => Promise<void>;
  confirmCloseAction: (action: 'tray' | 'quit', remember?: boolean) => Promise<void>;
  onCloseRequested: (cb: () => void) => () => void;
  onTrayAction: (cb: (action: string) => void) => () => void;
  toggleQuickNote: () => Promise<void>;
  hideQuickNote: () => Promise<void>;
  setQuickNotePinned: (on: boolean) => Promise<boolean>;
  quickNoteCommit: (payload: {
    action: 'create' | 'update' | 'delete' | 'open-main';
    id?: string;
    title?: string;
    content?: string;
    color?: string;
    style?: string;
  }) => Promise<{ ok: boolean }>;
  onQuickNoteCommit: (cb: (payload: unknown) => void) => () => void;
  broadcastStickyNotes: (notes: unknown[]) => Promise<void>;
  onStickyNotesSynced: (cb: (notes: unknown[]) => void) => () => void;
  syncGlobalShortcuts: (map: { quickNote?: string; toggleMainWindow?: string }) => Promise<{
    ok: boolean;
    registered?: Record<string, boolean>;
  }>;
  setZoomFactor: (factor: number) => void;
  loadWorkspace: () => Promise<{ ok: boolean; data?: unknown; path?: string; error?: string }>;
  saveWorkspace: (payload: unknown) => Promise<{ ok: boolean; path?: string; error?: string }>;
  openDataDir: () => Promise<{ ok: boolean; dir?: string; error?: string }>;
  changeDataDir: () => Promise<{ ok: boolean; canceled?: boolean; path?: string; dir?: string; error?: string }>;
  exportMigrationPack: () => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
  importMigrationPack: () => Promise<{ ok: boolean; canceled?: boolean; data?: unknown; path?: string; error?: string }>;
  exportSharePackage: (options: {
    defaultName: string;
    payload: { kind: string; exportedAt: number; folders: unknown[]; documents: unknown[] };
  }) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
  exportFile: (options: {
    defaultName: string;
    filters: { name: string; extensions: string[] }[];
    content: string;
    isBase64?: boolean;
  }) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
  exportPdf: (options: {
    defaultName: string;
    html: string;
  }) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
  exportPng: (options: {
    defaultName?: string;
    html: string;
    copyOnly?: boolean;
    width?: number;
  }) => Promise<{ ok: boolean; canceled?: boolean; copied?: boolean; filePath?: string; error?: string }>;
  writeClipboardPng: (dataUrl: string) => Promise<{ ok: boolean; error?: string }>;
  importFile: () => Promise<{
    ok: boolean;
    canceled?: boolean;
    filePath?: string;
    fileName?: string;
    ext?: string;
    content?: string;
    error?: string;
  }>;
  pickFont: () => Promise<{
    ok: boolean;
    canceled?: boolean;
    name?: string;
    dataUrl?: string;
    error?: string;
  }>;
  pickImage: () => Promise<{
    ok: boolean;
    canceled?: boolean;
    dataUrl?: string;
    fileName?: string;
    error?: string;
  }>;
  pickMedia: (kind: 'video' | 'audio') => Promise<{
    ok: boolean;
    canceled?: boolean;
    filePath?: string;
    fileUrl?: string;
    fileName?: string;
    error?: string;
  }>;
  pickAndExtractDoc: () => Promise<{
    ok: boolean;
    canceled?: boolean;
    filePath?: string;
    fileName?: string;
    ext?: string;
    text?: string;
    warning?: string;
    error?: string;
  }>;
  pickDocBatch: () => Promise<{
    ok: boolean;
    canceled?: boolean;
    files?: { path: string; name: string; ext: string; size: number }[];
    error?: string;
  }>;
  convertDocFile: (options: {
    inputPath: string;
    targetFormat: 'pdf' | 'doc' | 'md' | 'html' | 'txt';
    outputDir?: string;
    saveDialog?: boolean;
  }) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
  convertAudio: (options: {
    inputPath: string;
    targetFormat: 'mp3' | 'wav' | 'm4a' | 'ogg' | 'flac';
  }) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
  pickAudioBatch: () => Promise<{
    ok: boolean;
    canceled?: boolean;
    files?: { path: string; name: string; ext: string; size: number }[];
    error?: string;
  }>;
  pickOutputDir: (title?: string) => Promise<{
    ok: boolean;
    canceled?: boolean;
    dir?: string;
    error?: string;
  }>;
  unlockAndConvertAudio: (options: {
    inputPath: string;
    targetFormat: 'auto' | 'mp3' | 'wav' | 'flac' | 'm4a' | 'ogg' | 'txt' | 'srt';
    outputDir?: string;
    saveDialog?: boolean;
    extractLyrics?: boolean;
    lrcFormat?: 'lrc' | 'txt' | 'srt';
  }) => Promise<{
    ok: boolean;
    canceled?: boolean;
    filePath?: string;
    lyricsPath?: string;
    needsClientWav?: boolean;
    decodedBase64?: string;
    detectedExt?: string;
    meta?: { title?: string; artist?: string; album?: string };
    lrcText?: string;
    error?: string;
  }>;
  saveToLocalDir: (options: {
    dir: string;
    fileName: string;
    content: string;
    isBase64?: boolean;
  }) => Promise<{ ok: boolean; filePath?: string; error?: string }>;
  saveBase64File: (options: {
    filePath?: string;
    defaultName?: string;
    base64: string;
    ext: string;
  }) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
  resolveMusicUrl: (options: {
    url: string;
    type?: string;
  }) => Promise<{
    ok: boolean;
    audioUrl?: string;
    title?: string;
    artist?: string;
    cover?: string;
    duration?: number;
    error?: string;
  }>;
  transcribeAudio: (options: {
    baseUrl: string;
    apiKey: string;
    model?: string;
    filePath?: string;
    audioBase64?: string;
    fileName?: string;
    language?: string;
    protocol?: 'openai' | 'chat-audio';
  }) => Promise<{ ok: boolean; text?: string; error?: string }>;
  captureScreen: () => Promise<{
    ok: boolean;
    dataUrl?: string;
    error?: string;
  }>;
  createDesktopShortcut: () => Promise<{
    ok: boolean;
    shortcutPath?: string;
    error?: string;
  }>;
  aiRequest: (options: {
    url: string;
    method?: string;
    headers?: Record<string, string>;
    body?: string;
  }) => Promise<{ ok: boolean; status: number; text: string; error?: string }>;
  startLiveSpeech: (options?: { lang?: string }) => Promise<{ ok: boolean; error?: string }>;
  stopLiveSpeech: () => Promise<{ ok: boolean }>;
  onSpeechEvent: (
    cb: (ev: { type: 'interim' | 'final' | 'ready' | 'error' | 'stopped'; text: string }) => void
  ) => () => void;
  transcribeWavLocal: (options: {
    wavBase64: string;
    lang?: string;
  }) => Promise<{ ok: boolean; text?: string; error?: string }>;
  asrStatus: (options?: { size?: string }) => Promise<{
    ok: boolean;
    pythonReady?: boolean;
    python?: string;
    fasterWhisper?: boolean;
    modelReady?: boolean;
    modelDir?: string;
    size?: string;
    error?: string;
  }>;
  asrSetup: (options?: { size?: string }) => Promise<{
    ok: boolean;
    installed?: boolean;
    modelReady?: boolean;
    modelDir?: string;
    error?: string;
  }>;
  asrTranscribe: (options: {
    filePath?: string;
    wavBase64?: string;
    lang?: string;
    size?: string;
    fast?: boolean;
    prompt?: string;
  }) => Promise<{
    ok: boolean;
    text?: string;
    segments?: Array<{ start: number; end: number; text: string }>;
    language?: string;
    duration?: number;
    engine?: string;
    needSetup?: boolean;
    error?: string;
  }>;
  onAsrProgress: (
    cb: (ev: { stage: string; message: string; percent?: number }) => void
  ) => () => void;
  hideSpotlight: () => Promise<void>;
  focusMainFromSpotlight: () => Promise<void>;
  submitSpotlight: (payload: Record<string, unknown>) => Promise<{ ok: boolean }>;
  sendSpotlightResult: (res: { ok: boolean; summary: string; docId?: string; docTitle?: string }) => Promise<void>;
  syncSpotlightState: (state: unknown) => Promise<void>;
  onSpotlightOpened: (cb: () => void) => () => void;
  onSpotlightClosing: (cb: () => void) => () => void;
  onSpotlightRequestState: (cb: () => void) => () => void;
  onSpotlightStateSynced: (cb: (state: unknown) => void) => () => void;
  onSpotlightCommand: (cb: (payload: Record<string, unknown>) => void) => () => void;
  onSpotlightResult: (cb: (res: { ok: boolean; summary: string; docId?: string; docTitle?: string }) => void) => () => void;
  openLayerNavWindow: (initialState?: unknown) => Promise<{ ok: boolean }>;
  closeLayerNavWindow: () => Promise<void>;
  syncLayerNavState: (state: unknown) => Promise<void>;
  requestLayerNavSync: () => Promise<void>;
  selectLayerNavNode: (payload: { nodeId: string | null; focusOnly?: boolean }) => Promise<void>;
  onLayerNavSynced: (cb: (state: unknown) => void) => () => void;
  onLayerNavRequestSync: (cb: () => void) => () => void;
  onLayerNavSelect: (cb: (payload: { nodeId: string | null; focusOnly?: boolean }) => void) => () => void;
}

const api: ElectronAPI = {
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximizeWindow: () => ipcRenderer.invoke('window:toggle-maximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  onMaximizedChanged: (cb) => {
    const listener = (_e: unknown, maximized: boolean) => cb(maximized);
    ipcRenderer.on('window:maximized-changed', listener);
    return () => ipcRenderer.removeListener('window:maximized-changed', listener);
  },
  setTheme: (isDark) => ipcRenderer.invoke('window:set-theme', isDark),
  onThemeChanged: (cb) => {
    const listener = (_e: unknown, isDark: boolean) => cb(isDark);
    ipcRenderer.on('window:theme-changed', listener);
    return () => ipcRenderer.removeListener('window:theme-changed', listener);
  },
  setAlwaysOnTop: (on) => ipcRenderer.invoke('window:set-always-on-top', on),
  getAlwaysOnTop: () => ipcRenderer.invoke('window:get-always-on-top'),
  onAlwaysOnTopChanged: (cb) => {
    const listener = (_e: unknown, pinned: boolean) => cb(pinned);
    ipcRenderer.on('window:always-on-top-changed', listener);
    return () => ipcRenderer.removeListener('window:always-on-top-changed', listener);
  },
  setCloseBehavior: (behavior) => ipcRenderer.invoke('window:set-close-behavior', behavior),
  confirmCloseAction: (action, remember) => ipcRenderer.invoke('window:confirm-close', action, remember),
  onCloseRequested: (cb) => {
    const listener = () => cb();
    ipcRenderer.on('window:close-requested', listener);
    return () => ipcRenderer.removeListener('window:close-requested', listener);
  },
  onTrayAction: (cb) => {
    const listener = (_e: unknown, action: string) => cb(action);
    ipcRenderer.on('tray:action', listener);
    return () => ipcRenderer.removeListener('tray:action', listener);
  },
  toggleQuickNote: () => ipcRenderer.invoke('quicknote:toggle'),
  hideQuickNote: () => ipcRenderer.invoke('quicknote:hide'),
  setQuickNotePinned: (on) => ipcRenderer.invoke('quicknote:set-pinned', on),
  quickNoteCommit: (payload) => ipcRenderer.invoke('quicknote:commit', payload),
  onQuickNoteCommit: (cb) => {
    const listener = (_e: unknown, payload: unknown) => cb(payload);
    ipcRenderer.on('quicknote:commit', listener);
    return () => ipcRenderer.removeListener('quicknote:commit', listener);
  },
  broadcastStickyNotes: (notes) => ipcRenderer.invoke('quicknote:broadcast-notes', notes),
  onStickyNotesSynced: (cb) => {
    const listener = (_e: unknown, notes: unknown[]) => cb(notes);
    ipcRenderer.on('quicknote:notes-synced', listener);
    return () => ipcRenderer.removeListener('quicknote:notes-synced', listener);
  },
  syncGlobalShortcuts: (map) => ipcRenderer.invoke('shortcuts:sync-global', map),
  setZoomFactor: (factor) => webFrame.setZoomFactor(Math.min(1.3, Math.max(0.8, factor || 1))),
  loadWorkspace: () => ipcRenderer.invoke('storage:load'),
  saveWorkspace: (payload) => ipcRenderer.invoke('storage:save', payload),
  openDataDir: () => ipcRenderer.invoke('storage:open-dir'),
  changeDataDir: () => ipcRenderer.invoke('storage:change-dir'),
  exportMigrationPack: () => ipcRenderer.invoke('storage:export-migration'),
  importMigrationPack: () => ipcRenderer.invoke('storage:import-migration'),
  exportSharePackage: (options) => ipcRenderer.invoke('share:export-package', options),
  exportFile: (options) => ipcRenderer.invoke('file:export', options),
  exportPdf: (options) => ipcRenderer.invoke('export:pdf', options),
  exportPng: (options) => ipcRenderer.invoke('export:png', options),
  writeClipboardPng: (dataUrl) => ipcRenderer.invoke('clipboard:write-png', dataUrl),
  importFile: () => ipcRenderer.invoke('file:import'),
  pickFont: () => ipcRenderer.invoke('file:pick-font'),
  pickImage: () => ipcRenderer.invoke('file:pick-image'),
  pickMedia: (kind) => ipcRenderer.invoke('file:pick-media', kind),
  pickAndExtractDoc: () => ipcRenderer.invoke('doc:pick-and-extract'),
  pickDocBatch: () => ipcRenderer.invoke('doc:pick-batch'),
  convertDocFile: (options) => ipcRenderer.invoke('doc:convert-file', options),
  convertAudio: (options) => ipcRenderer.invoke('audio:convert', options),
  pickAudioBatch: () => ipcRenderer.invoke('audio:pick-batch'),
  pickOutputDir: (title) => ipcRenderer.invoke('audio:pick-output-dir', title),
  unlockAndConvertAudio: (options) => ipcRenderer.invoke('audio:unlock-convert', options),
  saveToLocalDir: (options) => ipcRenderer.invoke('file:save-to-dir', options),
  saveBase64File: (options) => ipcRenderer.invoke('file:save-base64', options),
  resolveMusicUrl: (options) => ipcRenderer.invoke('media:resolve-music', options),
  transcribeAudio: (options) => ipcRenderer.invoke('ai:transcribe', options),
  captureScreen: () => ipcRenderer.invoke('capture:screen'),
  createDesktopShortcut: () => ipcRenderer.invoke('app:create-shortcut'),
  aiRequest: (options) => ipcRenderer.invoke('ai:request', options),
  startLiveSpeech: (options) => ipcRenderer.invoke('speech:start-live', options),
  stopLiveSpeech: () => ipcRenderer.invoke('speech:stop-live'),
  onSpeechEvent: (cb) => {
    const listener = (
      _e: unknown,
      ev: { type: 'interim' | 'final' | 'ready' | 'error' | 'stopped'; text: string }
    ) => cb(ev);
    ipcRenderer.on('speech:event', listener);
    return () => ipcRenderer.removeListener('speech:event', listener);
  },
  transcribeWavLocal: (options) => ipcRenderer.invoke('speech:transcribe-wav', options),
  asrStatus: (options) => ipcRenderer.invoke('speech:asr-status', options),
  asrSetup: (options) => ipcRenderer.invoke('speech:asr-setup', options),
  asrTranscribe: (options) => ipcRenderer.invoke('speech:asr-transcribe', options),
  onAsrProgress: (cb) => {
    const listener = (_e: unknown, ev: { stage: string; message: string; percent?: number }) => cb(ev);
    ipcRenderer.on('speech:asr-progress', listener);
    return () => ipcRenderer.removeListener('speech:asr-progress', listener);
  },
  hideSpotlight: () => ipcRenderer.invoke('spotlight:hide'),
  focusMainFromSpotlight: () => ipcRenderer.invoke('spotlight:focus-main'),
  submitSpotlight: (payload) => ipcRenderer.invoke('spotlight:submit', payload),
  sendSpotlightResult: (res) => ipcRenderer.invoke('spotlight:result', res),
  syncSpotlightState: (state) => ipcRenderer.invoke('spotlight:sync-state', state),
  onSpotlightOpened: (cb) => {
    const listener = () => cb();
    ipcRenderer.on('spotlight:opened', listener);
    return () => ipcRenderer.removeListener('spotlight:opened', listener);
  },
  onSpotlightClosing: (cb) => {
    const listener = () => cb();
    ipcRenderer.on('spotlight:closing', listener);
    return () => ipcRenderer.removeListener('spotlight:closing', listener);
  },
  onSpotlightRequestState: (cb) => {
    const listener = () => cb();
    ipcRenderer.on('spotlight:request-state', listener);
    return () => ipcRenderer.removeListener('spotlight:request-state', listener);
  },
  onSpotlightStateSynced: (cb) => {
    const listener = (_e: unknown, state: unknown) => cb(state);
    ipcRenderer.on('spotlight:state-synced', listener);
    return () => ipcRenderer.removeListener('spotlight:state-synced', listener);
  },
  onSpotlightCommand: (cb) => {
    const listener = (_e: unknown, payload: Record<string, unknown>) => cb(payload);
    ipcRenderer.on('spotlight:command', listener);
    return () => ipcRenderer.removeListener('spotlight:command', listener);
  },
  onSpotlightResult: (cb) => {
    const listener = (_e: unknown, res: { ok: boolean; summary: string; docId?: string; docTitle?: string }) => cb(res);
    ipcRenderer.on('spotlight:result', listener);
    return () => ipcRenderer.removeListener('spotlight:result', listener);
  },
  openLayerNavWindow: (initialState) => ipcRenderer.invoke('layer-nav:open', initialState),
  closeLayerNavWindow: () => ipcRenderer.invoke('layer-nav:close'),
  syncLayerNavState: (state) => ipcRenderer.invoke('layer-nav:sync', state),
  requestLayerNavSync: () => ipcRenderer.invoke('layer-nav:request-sync'),
  selectLayerNavNode: (payload) => ipcRenderer.invoke('layer-nav:select', payload),
  onLayerNavSynced: (cb) => {
    const listener = (_e: unknown, state: unknown) => cb(state);
    ipcRenderer.on('layer-nav:synced', listener);
    return () => ipcRenderer.removeListener('layer-nav:synced', listener);
  },
  onLayerNavRequestSync: (cb) => {
    const listener = () => cb();
    ipcRenderer.on('layer-nav:request-sync', listener);
    return () => ipcRenderer.removeListener('layer-nav:request-sync', listener);
  },
  onLayerNavSelect: (cb) => {
    const listener = (_e: unknown, payload: { nodeId: string | null; focusOnly?: boolean }) => cb(payload);
    ipcRenderer.on('layer-nav:select', listener);
    return () => ipcRenderer.removeListener('layer-nav:select', listener);
  },
};

contextBridge.exposeInMainWorld('electronAPI', api);
