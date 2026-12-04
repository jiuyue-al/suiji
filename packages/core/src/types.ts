export type HeadingLevel = 0 | 1 | 2 | 3;

export type BlockBgColor = 'none' | 'yellow' | 'blue' | 'green' | 'pink' | 'purple' | 'gray';
export type TagColor = 'none' | 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'gray';
export type ProjectStatus = string; // 'none' | 'idea' | 'planning' | 'producing' | 'done' | custom column id

export interface KanbanColumn {
  id: string;
  label: string;
  color: string; // hex accent color
}

export type MediaEmbedType =
  | 'bilibili'
  | 'youtube'
  | 'netease-music'
  | 'video-file'
  | 'audio-file'
  | 'iframe'
  | 'bookmark';

export interface MediaEmbed {
  id: string;
  type: MediaEmbedType;
  url: string;
  embedUrl?: string;
  title?: string;
}

export interface WhiteboardMediaItem extends MediaEmbed {
  x: number;
  y: number;
  width: number;
  height: number;
  canvasBound?: boolean;
}

export interface InlineMindMapNode {
  id: string;
  text: string;
  children: InlineMindMapNode[];
  dx?: number;
  dy?: number;
}

export interface OutlineNode {
  id: string;
  content: string; // HTML rich text
  note?: string;
  collapsed?: boolean;
  isTodo?: boolean;
  completed?: boolean;
  icon?: string;
  heading?: HeadingLevel;
  color?: string;
  blockBg?: BlockBgColor;
  customBlockBg?: string;
  embedMindMap?: boolean;
  inlineMindMapData?: InlineMindMapNode;
  tableData?: { headers: string[]; rows: string[][] };
  image?: string;
  images?: string[];
  imageWidths?: Record<number, number>;
  embeds?: MediaEmbed[]; // Embedded Bilibili / Netease Music / YouTube / Local video / Audio / Web bookmark
  mindMapOffset?: { dx: number; dy: number };
  mindMapSide?: 'left' | 'right';
  children: OutlineNode[];
  createdAt: number;
  updatedAt: number;
}

export type ArtisticBrushType =
  | 'pencil'
  | 'pen'
  | 'marker'
  | 'highlighter'
  | 'crayon'
  | 'eraser-hard'
  | 'eraser-soft';

export interface ArtisticStrokePoint {
  x: number;
  y: number;
  p: number; // 0.2 .. 1.0 velocity/pressure
}

export interface ArtisticStroke {
  id: string;
  brush: ArtisticBrushType;
  color: string;
  size: number;
  opacity: number; // 0.1 .. 1.0
  seed: number;
  points: ArtisticStrokePoint[];
}

export interface WhiteboardData {
  elements: readonly Record<string, unknown>[];
  appState?: Record<string, unknown>;
  mediaItems?: WhiteboardMediaItem[];
  strokes?: ArtisticStroke[];
}

export interface TimelineBlock {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  color?: string;
}

export type DocBgFitMode = 'cover' | 'blur-fill' | 'stretch' | 'tile';

export interface DocBackgroundConfig {
  image: string; // Data URL or local image path
  fitMode: DocBgFitMode; // 'cover' 智能填充 | 'blur-fill' 模糊衬底适配 | 'stretch' 拉伸铺满 | 'tile' 材质动态拼贴
  opacity?: number; // 0.08 .. 0.85
  blur?: number; // 0 .. 20 px
  tileScale?: number; // 60 .. 360 px for seamless texture tiling
  adaptiveTile?: boolean; // Dynamically scale tile size with viewport width
  mirrorTile?: boolean; // 2x2 mirrored-edge seamless tiling to remove hard seams
}

export interface DocumentItem {
  id: string;
  title: string;
  folderId: string | null;
  starred?: boolean;
  deleted?: boolean;
  deletedAt?: number;
  colorTag?: TagColor;
  customColor?: string; // Custom hex override for aesthetic tagging
  category?: string;
  projectStatus?: ProjectStatus;
  startDate?: string;
  endDate?: string;
  timelineColor?: string;
  timelineBlocks?: TimelineBlock[];
  summary?: string; // Quick summary/description editable right inside Kanban card
  customBackground?: DocBackgroundConfig;
  nodes: OutlineNode[];
  whiteboard?: WhiteboardData;
  sortOrder?: number;
  createdAt: number;
  updatedAt: number;
}

export interface FolderItem {
  id: string;
  name: string;
  parentId: string | null;
  colorTag?: TagColor;
  customColor?: string;
  category?: string;
  sortOrder?: number;
  createdAt: number;
}

export type StickyNoteStyle =
  | 'apple-notes'
  | 'apple-glass'
  | 'minimal-card'
  | 'polaroid'
  | 'memo'
  | 'checklist'
  | 'todo'
  | 'lined'
  | 'titlebox'
  | 'weekly'
  | 'wavy'
  | 'player';

export interface StickyNoteCustomTheme {
  bg: string;
  ink: string;
  accent: string;
  headerBg?: string;
  border?: string;
  radius?: number;
  label?: string;
}

export interface StickyNote {
  id: string;
  title?: string;
  content: string;
  color: 'yellow' | 'blue' | 'green' | 'pink' | 'purple';
  customBg?: string;
  customTheme?: StickyNoteCustomTheme;
  style?: StickyNoteStyle;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rotation?: number;
  zIndex?: number;
  pinned?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AIConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface AIProviderProfile {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  models: string[];
  activeModel: string;
  /** 该渠道是否提供语音转写（undefined = 未知，按域名推断） */
  supportsSpeechToText?: boolean;
  /** 语音转写所用模型 ID，默认 whisper-1 */
  speechModel?: string;
  /**
   * 语音转写接口形态：
   * - openai-audio：OpenAI 的 POST /audio/transcriptions（multipart 上传）
   * - chat-audio：把音频放进 /chat/completions 的 input_audio 内容块（小米 MiMo 就是这种）
   */
  asrProtocol?: 'openai-audio' | 'chat-audio';
}

export interface AIOutlinePreset {
  id: string;
  label: string;
  instruction: string;
  isBuiltin?: boolean;
}

export interface SavedTemplate {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  accent: string;
  colorTag: TagColor;
  nodes: OutlineNode[];
  createdAt: number;
}

export type TodoPriority = 'high' | 'medium' | 'low' | 'none';
export type TodoKind = 'task' | 'event';
export type TodoRepeat = 'none' | 'daily' | 'weekdays' | 'weekly';
export type TodoReminder = 'none' | 'at-time' | '10m' | '30m' | '1h';
export type TodoStatus = 'todo' | 'snoozed' | 'completed' | 'cancelled';

export interface TodoSubtaskItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface TodoTaskItem {
  id: string;
  title: string;
  kind: TodoKind;
  priority: TodoPriority;
  repeat: TodoRepeat;
  /** GlassToDo 4-state lifecycle ('todo' | 'snoozed' | 'completed' | 'cancelled') */
  status?: TodoStatus;
  /** Category group name, e.g. '生活' | '工作' | '学习' */
  group?: string;
  /** Optional nested checklist steps */
  subtasks?: TodoSubtaskItem[];
  subtasksCollapsed?: boolean;
  /** Start / due date YYYY-MM-DD; omitted for timeless one-off tasks like "修耳机" */
  date?: string;
  /** Optional time HH:mm for schedules like "09:00" */
  time?: string;
  /** Optional location like "大礼堂" */
  location?: string;
  /** Optional reminder offset */
  reminder?: TodoReminder;
  note?: string;
  /** For non-repeating tasks/events */
  completed?: boolean;
  /** For repeating tasks: exact YYYY-MM-DD dates completed (e.g. ['2026-11-15']) */
  completedDates?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface PasswordCustomField {
  id: string;
  label: string;
  value: string;
  secret?: boolean;
}

export interface PasswordEntry {
  id: string;
  title: string;
  category: string;
  username: string;
  password: string;
  url?: string;
  notes?: string;
  tags?: string[];
  color?: string;
  starred?: boolean;
  customFields?: PasswordCustomField[];
  createdAt: number;
  updatedAt: number;
}

export interface VaultLockConfig {
  enabled: boolean;
  salt: string;
  hash: string;
  hint?: string;
  autoLockOnLeave?: boolean;
}

export interface OpenTab {
  id: string;
  kind: 'home' | 'editor' | 'kanban' | 'notes' | 'graph' | 'templates' | 'ai-create' | 'profile' | 'refboard' | 'vinyl' | 'passwords';
  folderFilter?: string;
  docId?: string;
  title: string;
}

export interface ViewMemory {
  kanbanSubView: 'kanban' | 'timeline' | 'calendar';
  calMonthOffset: number;
  overviewDisplayMode: 'grid' | 'gallery' | 'table' | 'list';
  overviewSortBy: 'manual' | 'updated' | 'created' | 'title' | 'title-desc';
  overviewCategory: string;
}

export type ViewMode = 'outline' | 'mindmap' | 'split' | 'whiteboard';
export type MainView = 'home' | 'editor' | 'kanban' | 'notes' | 'graph' | 'templates' | 'ai-create' | 'profile' | 'refboard' | 'vinyl' | 'passwords';
export type MindMapLayout =
  | 'logic-right'
  | 'logic-left'
  | 'mindmap-both'
  | 'org-down'
  | 'org-up'
  | 'fishbone';
export type MindMapTheme = 'ocean' | 'slate' | 'morandi' | 'emerald' | 'amber' | 'lavender' | 'rose' | 'oat';
export type MindMapEdgeStyle = 'curve' | 'polyline' | 'straight';

export interface MindMapCustomTheme {
  enabled?: boolean;
  bg?: string;
  rootFill?: string;
  rootText?: string;
  nodeFill?: string;
  nodeText?: string;
  nodeStroke?: string;
  branchColor?: string;
}
export type AccentColor = 'blue' | 'emerald' | 'violet' | 'amber' | 'slate';
export type EditorFontFamily = 'sans' | 'modern-sans' | 'serif' | 'mono' | string;
export type EditorWidthMode = 'narrow' | 'medium' | 'wide' | 'full';

export interface CustomFontItem {
  name: string;
  dataUrl: string;
}

export interface SpotlightStyleSettings {
  opacity?: number; // 65..100
  borderRadius?: number; // 12..30
  borderWidth?: number; // 0..2.5
  borderColor?: string;
  topGlow?: boolean;
  glowColor?: string;
  glassSheen?: boolean;
  shadowLevel?: 'none' | 'soft' | 'medium' | 'deep';
  minRows?: number; // 2..5
  bgColor?: string;
  presetLabel?: string;
}

export type AppLanguage = 'zh-CN' | 'zh-TW' | 'en' | 'zh-EN';

export interface AppSettings {
  language?: AppLanguage;
  fontSize: number;
  lineHeight: number;
  uiScale: number; // 0.85 .. 1.25 global UI scale
  uiFontSize?: number; // 13 .. 20 px global software UI base font size (default 16)
  uiSmallTextSize?: number; // 11 .. 15 px global small/caption label size (default 12)
  uiSmallTextWeight?: 'normal' | 'medium' | 'semibold'; // global small/caption label weight
  fontFamily: EditorFontFamily;
  fontScope?: 'document' | 'global';
  fontWeight?: 'normal' | 'medium' | 'bold';
  customFonts?: CustomFontItem[];
  editorWidth: EditorWidthMode;
  editorMaxWidth?: number; // Custom document container max-width in px (640-1800) when editorWidth !== 'full'
  showGuideLines: boolean;
  showBottomStats: boolean;
  accentColor: AccentColor;
  mindMapEdgeStyle: MindMapEdgeStyle;
  mindMapNodeRadius: number;
  mindMapCustomTheme?: MindMapCustomTheme;
  splitRatio?: number;
  // Document page settings (all optional so old saved workspaces keep working)
  paragraphSpacing?: 'compact' | 'normal' | 'loose';
  pageBackground?: 'default' | 'paper' | 'vintage' | 'cream-grid' | 'grid' | 'dots' | 'lines' | 'kraft';
  customBgColor?: string;
  globalNoteBackground?: DocBackgroundConfig;
  titleSize?: 'sm' | 'md' | 'lg';
  showBreadcrumb?: boolean;
  showMetaBar?: boolean;
  // Sticky notes board customization
  stickyWallBg?: 'dots' | 'plain' | 'cream-grid' | 'vintage' | 'cork' | 'lines';
  stickyWallColor?: string;
  stickyFontSize?: number;
  stickyTilt?: boolean;
  // First-launch onboarding completed flag
  onboardingCompleted?: boolean;
  guideMigratedV2?: boolean;
  guideMigratedV3?: boolean;
  guideMigratedV4?: boolean;
  guideMigratedV5?: boolean;
  guideMigratedV6?: boolean;
  closeBehavior?: 'ask' | 'tray' | 'quit';
  trashRetentionDays?: number; // 0 = never auto-delete, default = 7 days
  imageCompressLevel?: 'off' | 'lossless' | 'balanced' | 'compact';
  sidebarSortMode?: 'manual' | 'name-asc' | 'name-desc' | 'updated' | 'created';
  uiPalette?: string;
  uiSaturation?: number; // 50 .. 180 (%) global UI & tag color saturation (default 100)
  tagColorScheme?: 'morandi' | 'apple' | 'japanese' | 'editorial';
  customTagColors?: Partial<Record<Exclude<TagColor, 'none'>, string>>;
  uiSurface?: string; // 'pure-white' | 'warm-paper' | 'eye-sage' | 'mist-blue' | 'oat-cream' | 'cool-stone' | 'custom'
  customUiSurface?: {
    appBg: string;
    sidebarBg: string;
  };
  spotlightStyle?: SpotlightStyleSettings;
  customUiPalette?: {
    accent: string;
    secondary?: string;
    danger?: string;
    softBg?: string;
    surfaceBg?: string;
    sidebarHighlight?: string;
  };
  templateTags?: string[];
  templateTagOverrides?: Record<string, string>;
  passwordCategories?: string[];
  passwordCategoryColors?: Record<string, string>;
  shortcuts?: Record<string, string>;
  // Mobile layout & touch adaptation preferences
  mobileNavStyle?: 'floating' | 'docked';
  mobilePlusAction?: 'sheet' | 'quick-doc';
  mobileListDensity?: 'comfortable' | 'compact';
  mobileOverviewMode?: 'list' | 'grid';
  mobileMindMapLocked?: boolean;
  mobileCategoriesCollapsed?: boolean;
  aiConfig: AIConfig;
  aiProviders?: AIProviderProfile[];
  activeProviderId?: string;
  aiOutlinePresets?: AIOutlinePreset[];
}

export interface WorkspaceData {
  version: number;
  folders: FolderItem[];
  documents: DocumentItem[];
  stickyNotes?: StickyNote[];
  categories?: string[];
  kanbanColumns?: KanbanColumn[];
  customTemplates?: SavedTemplate[];
  passwordEntries?: PasswordEntry[];
  vaultLock?: VaultLockConfig | null;
  todoItems?: TodoTaskItem[];
  viewMemory?: Partial<ViewMemory>;
  activeDocumentId: string | null;
  theme: 'light' | 'dark';
  viewMode: ViewMode;
  mindMapLayout: MindMapLayout;
  mindMapTheme: MindMapTheme;
  settings?: AppSettings;
}

declare global {
  interface Window {
    electronAPI?: {
      minimizeWindow: () => Promise<void>;
      toggleMaximizeWindow: () => Promise<boolean>;
      closeWindow: () => Promise<void>;
      isMaximized: () => Promise<boolean>;
      onMaximizedChanged: (cb: (maximized: boolean) => void) => () => void;
      setTheme: (isDark: boolean) => Promise<void>;
      onThemeChanged?: (cb: (isDark: boolean) => void) => () => void;
      setAlwaysOnTop?: (on: boolean) => Promise<boolean>;
      getAlwaysOnTop?: () => Promise<boolean>;
      onAlwaysOnTopChanged?: (cb: (pinned: boolean) => void) => () => void;
      setCloseBehavior?: (behavior: 'ask' | 'tray' | 'quit') => Promise<void>;
      confirmCloseAction?: (action: 'tray' | 'quit', remember?: boolean) => Promise<void>;
      onCloseRequested?: (cb: () => void) => () => void;
      onTrayAction?: (cb: (action: string) => void) => () => void;
      toggleQuickNote?: () => Promise<void>;
      hideQuickNote?: () => Promise<void>;
      setQuickNotePinned?: (on: boolean) => Promise<boolean>;
      quickNoteCommit?: (payload: {
        action: 'create' | 'update' | 'delete' | 'open-main' | 'sync-todos' | 'set-glass';
        id?: string;
        title?: string;
        content?: string;
        color?: StickyNote['color'];
        style?: StickyNoteStyle;
        todos?: TodoTaskItem[];
        cfg?: { mode?: 'clear' | 'frosted' | 'solid'; opacity?: number; tintColor?: string; windowOpacity?: number };
      }) => Promise<{ ok: boolean }>;
      onQuickNoteCommit?: (
        cb: (payload: {
          action: 'create' | 'update' | 'delete' | 'open-main' | 'sync-todos' | 'set-glass';
          id?: string;
          title?: string;
          content?: string;
          color?: StickyNote['color'];
          style?: StickyNoteStyle;
          todos?: TodoTaskItem[];
          cfg?: { mode?: 'clear' | 'frosted' | 'solid'; opacity?: number; tintColor?: string; windowOpacity?: number };
        }) => void
      ) => () => void;
      onQuickNoteGlassSynced?: (
        cb: (cfg: { mode?: 'clear' | 'frosted' | 'solid'; opacity?: number; tintColor?: string; windowOpacity?: number }) => void
      ) => () => void;
      broadcastStickyNotes?: (notes: StickyNote[]) => Promise<void>;
      onStickyNotesSynced?: (cb: (notes: StickyNote[]) => void) => () => void;
      syncGlobalShortcuts?: (map: {
        spotlight?: string;
        quickNote?: string;
        toggleMainWindow?: string;
        screenshot?: string;
        pinClipboard?: string;
      }) => Promise<{
        ok: boolean;
        registered?: Record<string, boolean>;
      }>;
      startScreenshot?: (options?: { isDark?: boolean }) => Promise<{ ok: boolean; error?: string }>;
      getSnipCapture?: () => Promise<{
        ok: boolean;
        dataUrl?: string;
        width?: number;
        height?: number;
        scaleFactor?: number;
        displayX?: number;
        displayY?: number;
        isDark?: boolean;
        bitmap?: Uint8Array | ArrayBuffer;
        pxWidth?: number;
        pxHeight?: number;
        rgba?: boolean;
        initialCursor?: { x: number; y: number };
        windows?: Array<{ x: number; y: number; w: number; h: number }>;
      }>;
      onSnipCaptureUpdated?: (
        cb: (payload: {
          dataUrl: string;
          width: number;
          height: number;
          scaleFactor: number;
          displayX: number;
          displayY: number;
          isDark: boolean;
          bitmap?: Uint8Array | ArrayBuffer;
          pxWidth?: number;
          pxHeight?: number;
          rgba?: boolean;
          initialCursor?: { x: number; y: number };
          windows?: Array<{ x: number; y: number; w: number; h: number }>;
        }) => void
      ) => () => void;
      onSnipWindows?: (
        cb: (windows: Array<{ x: number; y: number; w: number; h: number }>) => void
      ) => () => void;
      closeSnipOverlay?: () => Promise<void>;
      notifySnipOverlayReady?: () => Promise<void>;
      notifySnipPainted?: () => Promise<void>;
      onSnipShown?: (cb: () => void) => () => void;
      finishSnip?: (payload: {
        action: 'copy' | 'pin' | 'save' | 'refboard' | 'doc' | 'ocr';
        bgra: Uint8Array;
        pxWidth: number;
        pxHeight: number;
        x: number;
        y: number;
        width: number;
        height: number;
      }) => Promise<{ ok: boolean; error?: string }>;
      pinImageWindow?: (payload: {
        dataUrl: string;
        x?: number;
        y?: number;
        width: number;
        height: number;
      }) => Promise<{ ok: boolean; id?: string }>;
      pinClipboardImage?: () => Promise<{ ok: boolean; error?: string }>;
      getPinData?: (id: string) => Promise<{
        ok: boolean;
        dataUrl?: string;
        width?: number;
        height?: number;
        alwaysOnTop?: boolean;
        opacity?: number;
      }>;
      updatePinWindow?: (payload: {
        id: string;
        width?: number;
        height?: number;
        x?: number;
        y?: number;
        zoomBy?: number;
        opacity?: number;
        alwaysOnTop?: boolean;
        close?: boolean;
      }) => Promise<{ ok: boolean; width?: number; height?: number; opacity?: number; alwaysOnTop?: boolean }>;
      movePinWindowBy?: (payload: { id: string; dx: number; dy: number }) => Promise<void>;
      showPinContextMenu?: (payload: {
        id: string;
        alwaysOnTop: boolean;
        opacity: number;
        grayscale: boolean;
        scalePct: number;
      }) => Promise<void>;
      onPinMenuAction?: (cb: (payload: { action: string; value?: number }) => void) => () => void;
      sendImageToMain?: (payload: {
        target: 'refboard' | 'active-doc';
        dataUrl: string;
        name?: string;
      }) => Promise<{ ok: boolean }>;
      onIncomingImage?: (
        cb: (payload: { target: 'refboard' | 'active-doc'; dataUrl: string; name?: string }) => void
      ) => () => void;
      openRefBoardWindow?: () => Promise<{ ok: boolean }>;
      closeRefBoardWindow?: () => Promise<void>;
      setRefBoardWindowProps?: (payload: {
        alwaysOnTop?: boolean;
        opacity?: number;
        minimize?: boolean;
        maximizeToggle?: boolean;
      }) => Promise<{ ok: boolean; alwaysOnTop?: boolean }>;
      fetchImageAsDataUrl?: (url: string) => Promise<{ ok: boolean; dataUrl?: string; error?: string }>;
      loadRefBoards?: () => Promise<{ ok: boolean; data?: unknown }>;
      saveRefBoards?: (data: unknown) => Promise<{ ok: boolean }>;
      onRefBoardsSynced?: (cb: (data: unknown) => void) => () => void;
      setZoomFactor?: (factor: number) => void;
      loadWorkspace: () => Promise<{ ok: boolean; data?: WorkspaceData | null; path?: string; error?: string }>;
      saveWorkspace: (payload: WorkspaceData) => Promise<{ ok: boolean; path?: string; error?: string }>;
      openDataDir?: () => Promise<{ ok: boolean; dir?: string; error?: string }>;
      changeDataDir?: () => Promise<{ ok: boolean; canceled?: boolean; path?: string; dir?: string; error?: string }>;
      exportMigrationPack?: () => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
      importMigrationPack?: () => Promise<{ ok: boolean; canceled?: boolean; data?: WorkspaceData; path?: string; error?: string }>;
      exportSharePackage?: (options: {
        defaultName: string;
        payload: { kind: string; exportedAt: number; folders: unknown[]; documents: unknown[] };
      }) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
      exportFile: (options: {
        defaultName: string;
        filters: { name: string; extensions: string[] }[];
        content: string;
        isBase64?: boolean;
      }) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
      exportPdf?: (options: {
        defaultName: string;
        html: string;
      }) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
      exportPng?: (options: {
        defaultName?: string;
        html: string;
        copyOnly?: boolean;
        width?: number;
      }) => Promise<{ ok: boolean; canceled?: boolean; copied?: boolean; filePath?: string; error?: string }>;
      writeClipboardPng?: (dataUrl: string) => Promise<{ ok: boolean; error?: string }>;
      importFile: () => Promise<{
        ok: boolean;
        canceled?: boolean;
        filePath?: string;
        fileName?: string;
        ext?: string;
        content?: string;
        error?: string;
      }>;
      pickFont?: () => Promise<{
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
      pickAndExtractDoc?: () => Promise<{
        ok: boolean;
        canceled?: boolean;
        filePath?: string;
        fileName?: string;
        ext?: string;
        text?: string;
        warning?: string;
        error?: string;
      }>;
      aiPickLocalFolder?: () => Promise<{
        ok: boolean;
        canceled?: boolean;
        dir?: string;
        name?: string;
        sourceType?: 'obsidian' | 'logseq' | 'notion' | 'generic';
        totalFiles?: number;
        noteFiles?: number;
        error?: string;
      }>;
      aiListLocalDir?: (options: {
        dirPath: string;
        maxDepth?: number;
        maxEntries?: number;
        includeHidden?: boolean;
      }) => Promise<{
        ok: boolean;
        dirPath?: string;
        name?: string;
        sourceType?: 'obsidian' | 'logseq' | 'notion' | 'generic';
        entries?: Array<{
          relativePath: string;
          fullPath: string;
          type: 'dir' | 'file';
          ext?: string;
          size?: number;
        }>;
        extCounts?: Record<string, number>;
        totalNoteFiles?: number;
        truncated?: boolean;
        error?: string;
      }>;
      aiReadLocalFile?: (options: {
        filePath: string;
        maxChars?: number;
      }) => Promise<{
        ok: boolean;
        filePath?: string;
        fileName?: string;
        ext?: string;
        size?: number;
        content?: string;
        truncated?: boolean;
        totalChars?: number;
        warning?: string;
        error?: string;
      }>;
      aiSearchLocalFiles?: (options: {
        dirPath: string;
        query: string;
        ext?: string;
        searchContent?: boolean;
        maxResults?: number;
      }) => Promise<{
        ok: boolean;
        dirPath?: string;
        query?: string;
        matches?: Array<{
          relativePath: string;
          fullPath: string;
          matchedIn: 'name' | 'content';
          snippet?: string;
        }>;
        scanned?: number;
        error?: string;
      }>;
      aiScanKnowledgeFolder?: (options: {
        dirPath: string;
        includeExtensions?: string[];
        excludeFolders?: string[];
        includePaths?: string[];
        importImages?: boolean;
        maxFiles?: number;
      }) => Promise<{
        ok: boolean;
        dirPath?: string;
        name?: string;
        sourceType?: 'obsidian' | 'logseq' | 'notion' | 'generic';
        files?: Array<{
          relativePath: string;
          folderPath: string;
          fileName: string;
          ext: string;
          content: string;
          images: Record<string, string>;
        }>;
        totalMatched?: number;
        truncated?: boolean;
        importedImagesCount?: number;
        error?: string;
      }>;
      pickDocBatch?: () => Promise<{
        ok: boolean;
        canceled?: boolean;
        files?: { path: string; name: string; ext: string; size: number }[];
        error?: string;
      }>;
      convertDocFile?: (options: {
        inputPath: string;
        targetFormat: 'pdf' | 'doc' | 'md' | 'html' | 'txt';
        outputDir?: string;
        saveDialog?: boolean;
      }) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
      convertAudio?: (options: {
        inputPath: string;
        targetFormat: 'mp3' | 'wav' | 'm4a' | 'ogg' | 'flac';
      }) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
      pickAudioBatch?: () => Promise<{
        ok: boolean;
        canceled?: boolean;
        files?: { path: string; name: string; ext: string; size: number }[];
        error?: string;
      }>;
      pickOutputDir?: (title?: string) => Promise<{
        ok: boolean;
        canceled?: boolean;
        dir?: string;
        error?: string;
      }>;
      unlockAndConvertAudio?: (options: {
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
      saveToLocalDir?: (options: {
        dir: string;
        fileName: string;
        content: string;
        isBase64?: boolean;
      }) => Promise<{ ok: boolean; filePath?: string; error?: string }>;
      saveBase64File?: (options: {
        filePath?: string;
        defaultName?: string;
        base64: string;
        ext: string;
      }) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>;
      resolveMusicUrl?: (options: {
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
      transcribeAudio?: (options: {
        baseUrl: string;
        apiKey: string;
        model?: string;
        filePath?: string;
        audioBase64?: string;
        fileName?: string;
        language?: string;
        protocol?: 'openai-audio' | 'chat-audio';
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
      aiRequest?: (options: {
        url: string;
        method?: string;
        headers?: Record<string, string>;
        body?: string;
      }) => Promise<{ ok: boolean; status: number; text: string; error?: string }>;
      startLiveSpeech?: (options?: { lang?: string }) => Promise<{ ok: boolean; error?: string }>;
      stopLiveSpeech?: () => Promise<{ ok: boolean }>;
      onSpeechEvent?: (
        cb: (ev: { type: 'interim' | 'final' | 'ready' | 'error' | 'stopped'; text: string }) => void
      ) => () => void;
      transcribeWavLocal?: (options: {
        wavBase64: string;
        lang?: string;
      }) => Promise<{ ok: boolean; text?: string; error?: string }>;
      asrStatus?: (options?: { size?: string }) => Promise<{
        ok: boolean;
        pythonReady?: boolean;
        python?: string;
        fasterWhisper?: boolean;
        modelReady?: boolean;
        modelDir?: string;
        size?: string;
        error?: string;
      }>;
      asrSetup?: (options?: { size?: string }) => Promise<{
        ok: boolean;
        installed?: boolean;
        modelReady?: boolean;
        modelDir?: string;
        error?: string;
      }>;
      asrTranscribe?: (options: {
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
      onAsrProgress?: (
        cb: (ev: { stage: string; message: string; percent?: number }) => void
      ) => () => void;
      hideSpotlight?: () => Promise<void>;
      getSpotlightBackdrop?: () => Promise<string | null>;
      captureQuickNoteScreen?: () => Promise<string | null>;
      setSpotlightHeight?: (height: number) => void;
      focusMainFromSpotlight?: () => Promise<void>;
      submitSpotlight?: (payload: Record<string, unknown>) => Promise<{ ok: boolean }>;
      sendSpotlightResult?: (res: { ok: boolean; summary: string; docId?: string; docTitle?: string }) => Promise<void>;
      syncSpotlightState?: (state: unknown) => Promise<void>;
      onSpotlightOpened?: (cb: () => void) => () => void;
      onSpotlightClosing?: (cb: () => void) => () => void;
      onSpotlightBackdrop?: (cb: (dataUrl: string) => void) => () => void;
      onSpotlightRequestState?: (cb: () => void) => () => void;
      onSpotlightStateSynced?: (cb: (state: unknown) => void) => () => void;
      onSpotlightCommand?: (cb: (payload: Record<string, unknown>) => void) => () => void;
      onSpotlightResult?: (cb: (res: { ok: boolean; summary: string; docId?: string; docTitle?: string }) => void) => () => void;
      openLayerNavWindow?: (initialState?: unknown) => Promise<{ ok: boolean }>;
      closeLayerNavWindow?: () => Promise<void>;
      syncLayerNavState?: (state: unknown) => Promise<void>;
      requestLayerNavSync?: () => Promise<void>;
      selectLayerNavNode?: (payload: { nodeId: string | null; focusOnly?: boolean }) => Promise<void>;
      onLayerNavSynced?: (cb: (state: unknown) => void) => () => void;
      onLayerNavRequestSync?: (cb: () => void) => () => void;
      onLayerNavSelect?: (cb: (payload: { nodeId: string | null; focusOnly?: boolean }) => void) => () => void;
      openVinylDesktopWindow?: () => Promise<{ ok: boolean }>;
      setVinylDesktopProps?: (payload: {
        alwaysOnTop?: boolean;
        minimize?: boolean;
        maximizeToggle?: boolean;
        close?: boolean;
      }) => Promise<{ ok: boolean; alwaysOnTop?: boolean }>;
      openNeteaseLoginWindow?: () => Promise<{ ok: boolean }>;
    };
  }
}
