import { create } from 'zustand';
import { flushSync } from 'react-dom';
import {
  AIOutlinePreset,
  AIProviderProfile,
  AppSettings,
  DocumentItem,
  FolderItem,
  KanbanColumn,
  MainView,
  MindMapLayout,
  MindMapTheme,
  OpenTab,
  OutlineNode,
  PasswordEntry,
  SavedTemplate,
  StickyNote,
  TodoTaskItem,
  VaultLockConfig,
  ViewMemory,
  ViewMode,
  WhiteboardMediaItem,
  WorkspaceData,
} from '../types';
import { tidyOutlineNodes } from '../utils/tidyOutline';
import { applyUiThemePalette } from '../utils/colors';
import { PROVIDER_TEMPLATES } from '../utils/aiClient';
import {
  checkForUpdate,
  getDismissedUpdateVersion,
  setDismissedUpdateVersion,
  type UpdateCheckResult,
} from '../utils/updater';
import { ACHIEVEMENTS } from '../data/achievements';
import {
  createInitialWorkspace,
  createMobileManualDocument,
  createSuijiAdvantagesDocument,
  createSuijiGuideDocument,
  createTabletManualDocument,
} from '../data/defaultData';
import {
  cloneTree,
  createId,
  createNode,
  findNodeLocation,
  isDescendant,
  mutateTree,
  setAllCollapsed,
  stripHtml,
  updateNodeInTree,
} from '../utils/tree';

export const DEFAULT_CATEGORIES = ['视频制作', '内容创作', '学习笔记', 'AI 创作', '工作协作', '生活规划'];

export const DEFAULT_KANBAN_COLUMNS: KanbanColumn[] = [
  { id: 'idea', label: '选题灵感', color: '#cbb474' },
  { id: 'planning', label: '筹备策划', color: '#7b97b4' },
  { id: 'producing', label: '制作进行中', color: '#9a8ab3' },
  { id: 'done', label: '已完成发布', color: '#7fa68f' },
];

export const DEFAULT_AI_OUTLINE_PRESETS: AIOutlinePreset[] = [
  {
    id: 'outline',
    label: '结构化深度大纲',
    instruction: '逻辑严密、层次分明的多级大纲结构，包含核心论点、论据与总结',
    isBuiltin: true,
  },
  {
    id: 'video',
    label: '短视频分镜脚本',
    instruction: '包含黄金3秒钩子、分镜画面描述、口播台词、BGM与后期剪辑提示',
    isBuiltin: true,
  },
  {
    id: 'story',
    label: '故事设定与人物',
    instruction: '包含世界观核心规则、主角与配角小传、人物弧光与三幕剧情大纲',
    isBuiltin: true,
  },
  {
    id: 'plan',
    label: '项目执行计划',
    instruction: '包含目标拆解、里程碑时间线、关键任务清单与风险应对方案',
    isBuiltin: true,
  },
];

export const DEFAULT_AI_PROVIDERS: AIProviderProfile[] = [
  {
    id: 'provider-deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: '',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    activeModel: 'deepseek-chat',
  },
  {
    id: 'provider-openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    models: ['gpt-4o-mini', 'gpt-4o'],
    activeModel: 'gpt-4o-mini',
  },
];

export const DEFAULT_VIEW_MEMORY: ViewMemory = {
  kanbanSubView: 'kanban',
  calMonthOffset: 0,
  overviewDisplayMode: 'grid',
  overviewSortBy: 'updated',
  overviewCategory: '全部',
};

export const DEFAULT_SETTINGS: AppSettings = {
  fontSize: 15,
  lineHeight: 1.65,
  uiScale: 1,
  uiSaturation: 100,
  fontFamily: 'sans',
  editorWidth: 'medium',
  showGuideLines: true,
  showBottomStats: true,
  accentColor: 'slate',
  mindMapEdgeStyle: 'curve',
  mindMapNodeRadius: 10,
  mobileNavStyle: 'floating',
  mobilePlusAction: 'sheet',
  mobileListDensity: 'comfortable',
  mobileOverviewMode: 'list',
  mobileMindMapLocked: false,
  mobileCategoriesCollapsed: false,
  aiConfig: {
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: '',
    model: 'deepseek-chat',
  },
  aiProviders: DEFAULT_AI_PROVIDERS,
  activeProviderId: 'provider-deepseek',
  aiOutlinePresets: DEFAULT_AI_OUTLINE_PRESETS,
};

const LOCAL_STORAGE_KEY = 'mubu-next-workspace-v1';

type HistoryEntry =
  | { kind?: 'doc-nodes'; docId: string; nodes: OutlineNode[] }
  | {
      kind: 'workspace';
      folders: FolderItem[];
      documents: DocumentItem[];
      stickyNotes: StickyNote[];
      categories: string[];
      kanbanColumns: KanbanColumn[];
    }
  | {
      kind: 'settings';
      settings: AppSettings;
      theme: 'light' | 'dark';
    };

let lastSettingsUndoAt = 0;

function getTabTitleForMainView(
  view: MainView,
  sidebarFilter: string,
  folders: FolderItem[]
): string {
  if (view === 'kanban') return '项目看板与排期';
  if (view === 'notes') return '便利贴速记';
  if (view === 'graph') return '页面关系图';
  if (view === 'templates') return '模板中心';
  if (view === 'ai-create') return 'AI 智能创建';
  if (view === 'refboard') return '自由参考板';
  if (view === 'vinyl') return '黑胶唱片工坊';
  if (view === 'passwords') return '密码管理';
  if (sidebarFilter === 'recent') return '最近编辑';
  if (sidebarFilter === 'starred') return '星标收藏';
  if (sidebarFilter === 'trash') return '回收站';
  if (sidebarFilter === 'root') return '根目录文档';
  if (sidebarFilter !== 'all') {
    return folders.find((f) => f.id === sidebarFilter)?.name || '我的文档';
  }
  return '我的文档';
}

function buildTabId(kind: OpenTab['kind'], folderFilter?: string): string {
  if (kind === 'home') return `tab-home-${folderFilter || 'all'}`;
  return `tab-${kind}`;
}

function syncAiConfigFromProviders(
  providers: AIProviderProfile[],
  activeProviderId?: string
): { baseUrl: string; apiKey: string; model: string } {
  const active = providers.find((p) => p.id === activeProviderId) ?? providers[0];
  if (!active) return { ...DEFAULT_SETTINGS.aiConfig };
  return {
    baseUrl: active.baseUrl,
    apiKey: active.apiKey,
    model: active.activeModel || active.models[0] || 'gpt-4o-mini',
  };
}

interface WorkspaceState extends WorkspaceData {
  settings: AppSettings;
  stickyNotes: StickyNote[];
  categories: string[];
  kanbanColumns: KanbanColumn[];
  customTemplates: SavedTemplate[];
  passwordEntries: PasswordEntry[];
  vaultLock: VaultLockConfig | null;
  todoItems: TodoTaskItem[];
  viewMemory: ViewMemory;
  openTabs: OpenTab[];
  activeTabId: string | null;
  hydrated: boolean;
  saveStatus: 'saved' | 'saving' | 'error';
  lastSavedAt: number | null;
  dataFilePath: string | null;
  mainView: MainView;
  sidePreviewDocId: string | null;
  shareDocId: string | null;
  settingsOpen: boolean;
  aboutOpen: boolean;
  availableUpdate: Extract<UpdateCheckResult, { status: 'available' }> | null;
  updateCheckPhase: 'idle' | 'checking' | 'latest' | 'available' | 'error';
  updateCheckError: string | null;
  updateBadgeVisible: boolean;
  easterEggOpen: boolean;
  easterEggCount: number;
  unlockedAchievements: Record<string, number>;
  achievementQueue: string[];
  secretCodeUnlocked: boolean;
  cdModalOpen: boolean;
  cdFinaleMode: boolean;
  activeCdId: 'cd_a' | 'cd_b' | 'cd_c';
  aiModalOpen: boolean;
  aiModalMode: 'document' | 'template';
  aiAssistantOpen: boolean;
  zoomNodeId: string | null;
  focusedNodeId: string | null;
  selectedNodeIds: string[];
  searchQuery: string;
  activeTag: string | null;
  sidebarOpen: boolean;
  sidebarFilter: 'all' | 'recent' | 'starred' | 'trash' | string;
  commandPaletteOpen: boolean;
  presentationMode: boolean;

  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];

  // Lifecycle
  hydrate: () => Promise<void>;
  persist: () => Promise<void>;

  // UI controls
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setViewMode: (mode: ViewMode) => void;
  setMainView: (view: MainView) => void;
  updateViewMemory: (patch: Partial<ViewMemory>) => void;
  setSidePreviewDocId: (id: string | null) => void;
  setShareDocId: (id: string | null) => void;
  setSettingsOpen: (open: boolean) => void;
  setAboutOpen: (open: boolean) => void;
  checkAppUpdate: (opts?: { silent?: boolean }) => Promise<UpdateCheckResult | null>;
  dismissUpdateBadge: () => void;
  triggerEasterEgg: () => void;
  closeEasterEgg: () => void;
  unlockAchievement: (id: string) => boolean;
  shiftAchievementToast: () => void;
  redeemSecretCode: (code: string) => 'cd' | 'finale' | 'invalid';
  openCdPlayer: (cdId?: 'cd_a' | 'cd_b' | 'cd_c', finaleMode?: boolean) => void;
  closeCdPlayer: () => void;
  setActiveCdId: (cdId: 'cd_a' | 'cd_b' | 'cd_c') => void;
  setAiModalOpen: (open: boolean, mode?: 'document' | 'template') => void;
  setAiAssistantOpen: (open: boolean) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetSettings: () => void;
  setMindMapLayout: (layout: MindMapLayout) => void;
  setMindMapTheme: (theme: MindMapTheme) => void;
  setZoomNodeId: (id: string | null) => void;
  setFocusedNodeId: (id: string | null) => void;
  setSelectedNodeIds: (ids: string[]) => void;
  toggleSelectNodeId: (id: string) => void;
  clearSelectedNodes: () => void;
  setSearchQuery: (q: string) => void;
  setActiveTag: (tag: string | null) => void;
  setSidebarOpen: (open: boolean) => void;
  setSidebarFilter: (filter: WorkspaceState['sidebarFilter']) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setPresentationMode: (on: boolean) => void;

  // Browser-style Tabs
  switchTab: (tabId: string) => void;
  closeTab: (tabId: string) => void;
  reorderTabs: (fromId: string, toId: string) => void;
  navigateTabToFolder: (folderFilter: string) => void;

  // AI Providers & Presets & Custom Templates
  addAIProvider: (profile: Omit<AIProviderProfile, 'id'>) => string;
  updateAIProvider: (id: string, patch: Partial<AIProviderProfile>) => void;
  deleteAIProvider: (id: string) => void;
  setActiveAIProvider: (providerId: string, model?: string) => void;
  addAIOutlinePreset: (label: string, instruction: string) => void;
  deleteAIOutlinePreset: (id: string) => void;
  addCustomTemplate: (tpl: Omit<SavedTemplate, 'id' | 'createdAt'>) => string;
  updateCustomTemplate: (id: string, patch: Partial<Omit<SavedTemplate, 'id' | 'createdAt'>>) => void;
  deleteCustomTemplate: (id: string) => void;

  // Password Vault
  addPasswordEntry: (entry: Omit<PasswordEntry, 'id' | 'createdAt' | 'updatedAt'>) => string;
  updatePasswordEntry: (id: string, patch: Partial<Omit<PasswordEntry, 'id' | 'createdAt'>>) => void;
  deletePasswordEntry: (id: string) => void;
  reorderPasswordEntries: (orderedIds: string[]) => void;
  importPasswordEntries: (entries: PasswordEntry[]) => number;
  setVaultLock: (config: VaultLockConfig | null) => void;

  // Todo & Schedule List (Shared across StickyNotesView & QuickNotePopup)
  setTodoItems: (items: TodoTaskItem[]) => void;

  // Categories
  addCategory: (name: string) => void;
  deleteCategory: (name: string) => void;
  renameCategory: (oldName: string, newName: string) => void;
  clearCategoryItems: (name: string) => void;
  reorderCategories: (fromName: string, toName: string) => void;
  autoClassifyDocuments: () => number;

  // Kanban Columns
  addKanbanColumn: (label: string, color?: string) => void;
  updateKanbanColumn: (id: string, patch: Partial<KanbanColumn>) => void;
  deleteKanbanColumn: (id: string) => void;
  reorderKanbanColumns: (fromId: string, toId: string) => void;

  // Folders
  createFolder: (name: string, parentId?: string | null) => string;
  renameFolder: (id: string, name: string) => void;
  updateFolderPatch: (id: string, patch: Partial<FolderItem>) => void;
  moveFolderToParent: (id: string, parentId: string | null) => void;
  reorderFolder: (dragId: string, targetId: string, position: 'before' | 'after') => void;
  mergeFolders: (sourceId: string, targetId: string) => void;
  categorizeFolder: (id: string, category: string | undefined) => void;
  deleteFolder: (id: string) => void;

  // Documents
  selectDocument: (id: string) => void;
  reorderDocument: (dragId: string, targetId: string, position: 'before' | 'after') => void;
  mergeDocuments: (sourceId: string, targetId: string) => void;
  createDocument: (
    title?: string,
    folderId?: string | null,
    extra?: Partial<DocumentItem>,
    openEditor?: boolean
  ) => string;
  importDocument: (doc: DocumentItem) => void;
  importSharePackage: (folders: FolderItem[], docs: DocumentItem[], targetParentId: string | null) => number;
  renameDocument: (id: string, title: string) => void;
  updateDocumentPatch: (id: string, patch: Partial<DocumentItem>) => void;
  updateDocumentNodes: (docId: string, nodes: OutlineNode[], recordHistory?: boolean) => void;
  toggleStarDocument: (id: string) => void;
  moveDocumentToFolder: (id: string, folderId: string | null) => void;
  softDeleteDocument: (id: string) => void;
  restoreDocument: (id: string) => void;
  permanentlyDeleteDocument: (id: string) => void;
  batchRestoreDocuments: (ids: string[]) => void;
  batchPermanentlyDeleteDocuments: (ids: string[]) => void;
  emptyTrash: () => void;
  duplicateDocument: (id: string) => string | null;
  updateDocumentWhiteboard: (
    docId: string,
    elements: readonly Record<string, unknown>[],
    appState?: Record<string, unknown>
  ) => void;
  updateDocumentWhiteboardMedia: (docId: string, mediaItems: WhiteboardMediaItem[]) => void;
  updateDocumentWhiteboardStrokes: (docId: string, strokes: import('../types').ArtisticStroke[]) => void;

  // Sticky Notes
  addStickyNote: (
    content?: string,
    color?: StickyNote['color'],
    extra?: Partial<Omit<StickyNote, 'content' | 'color' | 'createdAt' | 'updatedAt'>>
  ) => string;
  updateStickyNote: (id: string, patch: Partial<StickyNote>) => void;
  deleteStickyNote: (id: string) => void;

  // Outline operations (on active document)
  updateNodes: (nodes: OutlineNode[], recordHistory?: boolean) => void;
  updateNodeContent: (nodeId: string, content: string) => void;
  updateNodePatch: (nodeId: string, patch: Partial<OutlineNode>) => void;
  insertSiblingAfter: (nodeId: string, initialContent?: string) => string | null;
  insertChildNode: (parentId: string, initialContent?: string) => string | null;
  deleteNode: (nodeId: string) => string | null;
  indentNode: (nodeId: string) => void;
  outdentNode: (nodeId: string) => void;
  moveNodeVertical: (nodeId: string, direction: 'up' | 'down') => void;
  moveNodeByDrag: (sourceId: string, targetId: string, position: 'before' | 'after' | 'inside') => void;
  updateNodeOffset: (nodeId: string, dx: number, dy: number) => void;
  resetMindMapOffsets: () => void;
  tidyActiveDocument: () => void;
  batchUpdateNodes: (ids: string[], patch: Partial<OutlineNode>) => void;
  batchDeleteNodes: (ids: string[]) => void;
  toggleCollapseAll: (collapsed: boolean) => void;
  undo: () => void;
  redo: () => void;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let persistInFlight = false;
let persistQueued = false;
let latestPersistFn: (() => Promise<void>) | null = null;
let pendingSaveSince = 0;

function scheduleSave(persistFn: () => Promise<void>) {
  latestPersistFn = persistFn;
  if (!pendingSaveSince) pendingSaveSince = Date.now();
  if (saveTimer) clearTimeout(saveTimer);

  const runNow = () => {
    saveTimer = null;
    pendingSaveSince = 0;
    if (persistInFlight) {
      persistQueued = true;
      return;
    }
    persistInFlight = true;
    void persistFn().finally(() => {
      persistInFlight = false;
      if (persistQueued && latestPersistFn) {
        persistQueued = false;
        scheduleSave(latestPersistFn);
      }
    });
  };

  // 连续输入（比如实时听写逐字落字）会不断重置 debounce，
  // 所以再加一个「最长 3 秒必须落盘」的兜底，保证永远不会一直停在未保存状态。
  const waited = Date.now() - pendingSaveSince;
  if (waited >= 3000) {
    runNow();
    return;
  }
  saveTimer = setTimeout(runNow, Math.min(1200, 3000 - waited));
}

// Ensure pending debounced edits flush immediately before window close
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    if (saveTimer && latestPersistFn) {
      clearTimeout(saveTimer);
      saveTimer = null;
      void latestPersistFn();
    }
  });
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => {
  const initial = createInitialWorkspace();

  const applyThemeDom = (theme: 'light' | 'dark') => {
    const isDark = theme === 'dark';
    const st = get().settings;
    document.documentElement.classList.toggle('dark', isDark);
    applyUiThemePalette(
      st.uiPalette,
      st.customUiPalette,
      isDark,
      st.uiSurface,
      st.customUiSurface
    );
  };

  const getActiveDoc = (): DocumentItem | undefined => {
    const { documents, activeDocumentId } = get();
    return documents.find((d) => d.id === activeDocumentId);
  };

  const upsertTab = (tabs: OpenTab[], nextTab: OpenTab): OpenTab[] => {
    const exists = tabs.some((t) => t.id === nextTab.id);
    if (exists) {
      return tabs.map((t) => (t.id === nextTab.id ? { ...nextTab } : t));
    }
    // Keep up to 14 open tabs smoothly
    const trimmed = tabs.length >= 14 ? tabs.slice(tabs.length - 13) : tabs;
    return [...trimmed, nextTab];
  };

  const snapshotWorkspace = (s: WorkspaceState): HistoryEntry => ({
    kind: 'workspace',
    folders: JSON.parse(JSON.stringify(s.folders)),
    documents: JSON.parse(JSON.stringify(s.documents)),
    stickyNotes: JSON.parse(JSON.stringify(s.stickyNotes)),
    categories: [...s.categories],
    kanbanColumns: JSON.parse(JSON.stringify(s.kanbanColumns)),
  });

  const pushWorkspaceUndo = (s: WorkspaceState) => ({
    undoStack: [...s.undoStack.slice(-39), snapshotWorkspace(s)],
    redoStack: [] as HistoryEntry[],
  });

  const commitDocNodesFor = (docId: string, nextNodes: OutlineNode[], recordHistory = true) => {
    const state = get();
    const doc = state.documents.find((d) => d.id === docId);
    if (!doc) return;

    const undoStack = recordHistory
      ? [...state.undoStack.slice(-49), { docId: doc.id, nodes: cloneTree(doc.nodes) }]
      : state.undoStack;

    const now = Date.now();
    const documents = state.documents.map((d) =>
      d.id === doc.id ? { ...d, nodes: nextNodes, updatedAt: now } : d
    );

    set({
      documents,
      undoStack,
      redoStack: recordHistory ? [] : state.redoStack,
      saveStatus: 'saving',
    });
    scheduleSave(get().persist);

    // Check outline depth >= 3 & word count >= 500 achievements cleanly
    const hasDepth3 = (nodes: OutlineNode[], depth = 1): boolean =>
      nodes.some((n) => depth >= 3 || (n.children.length > 0 && hasDepth3(n.children, depth + 1)));
    const countChars = (nodes: OutlineNode[]): number =>
      nodes.reduce((acc, n) => acc + stripHtml(n.content).trim().length + countChars(n.children), 0);
    if (hasDepth3(nextNodes)) get().unlockAchievement('ach_deep_tree');
    if (countChars(nextNodes) >= 500) get().unlockAchievement('ach_words_500');
  };

  const commitDocNodes = (nextNodes: OutlineNode[], recordHistory = true) => {
    const doc = getActiveDoc();
    if (!doc) return;
    commitDocNodesFor(doc.id, nextNodes, recordHistory);
  };

  return {
    ...initial,
    settings: { ...DEFAULT_SETTINGS },
    stickyNotes: [
      {
        id: 'note-welcome',
        title: '灵感速记',
        content: '随时在这里记录闪现的选题灵感\n右键空白处可快速贴上不同风格的便利贴\n点击下方按钮可一键转为大纲文档或推送到项目看板排期',
        color: 'yellow',
        style: 'checklist',
        x: 48,
        y: 36,
        width: 248,
        rotation: -1.2,
        zIndex: 1,
        pinned: true,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ],
    categories: [...DEFAULT_CATEGORIES],
    kanbanColumns: [...DEFAULT_KANBAN_COLUMNS],
    customTemplates: [],
    passwordEntries: [],
    vaultLock: null,
    todoItems: [],
    viewMemory: { ...DEFAULT_VIEW_MEMORY },
    openTabs: [{ id: 'tab-home-all', kind: 'home', folderFilter: 'all', title: '我的文档' }],
    activeTabId: 'tab-home-all',
    hydrated: false,
    saveStatus: 'saved',
    lastSavedAt: null,
    dataFilePath: null,
    mainView: 'home',
    sidePreviewDocId: null,
    shareDocId: null,
    settingsOpen: false,
    aboutOpen: false,
    availableUpdate: null,
    updateCheckPhase: 'idle',
    updateCheckError: null,
    updateBadgeVisible: false,
    easterEggOpen: false,
    easterEggCount: (() => {
      try {
        return Number(localStorage.getItem('suiji-egg-v2-count') || 0);
      } catch {
        return 0;
      }
    })(),
    unlockedAchievements: (() => {
      try {
        const raw = localStorage.getItem('suiji-achievements-v1');
        return raw ? (JSON.parse(raw) as Record<string, number>) : {};
      } catch {
        return {};
      }
    })(),
    achievementQueue: [],
    secretCodeUnlocked: (() => {
      try {
        return localStorage.getItem('suiji-cd-unlocked-v1') === '1';
      } catch {
        return false;
      }
    })(),
    cdModalOpen: false,
    cdFinaleMode: false,
    activeCdId: 'cd_c',
    aiModalOpen: false,
    aiModalMode: 'document',
    aiAssistantOpen: false,
    zoomNodeId: null,
    focusedNodeId: null,
    selectedNodeIds: [],
    searchQuery: '',
    activeTag: null,
    sidebarOpen: true,
    sidebarFilter: 'all',
    commandPaletteOpen: false,
    presentationMode: false,
    undoStack: [],
    redoStack: [],

    hydrate: async () => {
      let loaded: WorkspaceData | null = null;
      let loadedPath: string | null = null;
      if (window.electronAPI) {
        const res = await window.electronAPI.loadWorkspace();
        if (res.path) loadedPath = res.path;
        if (res.ok && res.data) {
          loaded = res.data;
        }
      } else {
        try {
          const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
          if (raw) loaded = JSON.parse(raw);
        } catch {
          // ignore
        }
      }

      if (loaded && Array.isArray(loaded.documents) && loaded.documents.length > 0) {
        const activeStillExists = loaded.documents.some(
          (d) => d.id === loaded!.activeDocumentId && !d.deleted
        );
        const fallbackDoc = loaded.documents.find((d) => !d.deleted) ?? loaded.documents[0];

        // Migrate legacy single aiConfig into multi-provider array if needed
        const legacyAi = loaded.settings?.aiConfig;
        let providers = loaded.settings?.aiProviders;
        let activeProviderId = loaded.settings?.activeProviderId;

        if (!providers || providers.length === 0) {
          providers = DEFAULT_AI_PROVIDERS.map((p) => ({ ...p, models: [...p.models] }));
          if (legacyAi && (legacyAi.apiKey || legacyAi.baseUrl)) {
            const isDeepSeek = /deepseek/i.test(legacyAi.baseUrl || '');
            const targetIdx = isDeepSeek ? 0 : 1;
            const target = providers[targetIdx];
            const modelSet = Array.from(new Set([legacyAi.model, ...target.models].filter(Boolean)));
            providers[targetIdx] = {
              ...target,
              baseUrl: legacyAi.baseUrl || target.baseUrl,
              apiKey: legacyAi.apiKey || '',
              models: modelSet,
              activeModel: legacyAi.model || target.activeModel,
            };
            activeProviderId = providers[targetIdx].id;
          } else {
            activeProviderId = providers[0].id;
          }
        }

        // 新增渠道预设（智谱 GLM / 小米 MiMo）：老用户工作区里没有时自动补齐，避免升级后看不到
        let presetProvidersAdded = false;
        if (providers && providers.length > 0) {
          const knownNames = new Set(providers.map((p) => (p.name || '').trim()));
          const missingPresets = PROVIDER_TEMPLATES.filter(
            (t) => (t.name === '智谱 GLM' || t.name === '小米 MiMo') && !knownNames.has(t.name)
          );
          if (missingPresets.length > 0) {
            providers = [
              ...providers,
              ...missingPresets.map((t) => ({
                id: `provider-${createId()}`,
                name: t.name,
                baseUrl: t.baseUrl,
                apiKey: '',
                models: [...t.defaultModels],
                activeModel: t.defaultModels[0],
                supportsSpeechToText: t.supportsSpeechToText,
                speechModel: t.speechModel,
              })),
            ];
            presetProvidersAdded = true;
          }
        }

        const syncedAiConfig = syncAiConfigFromProviders(providers, activeProviderId);

        // One-time migration: remove legacy Mubu starter guide doc and replace with fresh Suiji Starter Guide
        let migratedDocs = loaded.documents ?? [];
        let needsPersistAfterMigrate = presetProvidersAdded;
        if (!loaded.settings?.guideMigratedV2) {
          const isLegacyMubuGuide = (title: string) =>
            /欢迎使用幕布|幕布\s*[|｜\-—]\s*入门指南/i.test((title || '').trim());
          const hadMubuGuide = migratedDocs.some((d) => isLegacyMubuGuide(d.title));
          migratedDocs = migratedDocs.filter((d) => !isLegacyMubuGuide(d.title));
          const hasNewSuijiGuide = migratedDocs.some(
            (d) => !d.deleted && d.title === '欢迎使用随记｜入门指南'
          );
          if (hadMubuGuide || !hasNewSuijiGuide) {
            const guideFolder =
              (loaded.folders ?? []).find((f) => /入门指南|用户手册/.test(f.name)) ?? null;
            const freshGuide = createSuijiGuideDocument(guideFolder ? guideFolder.id : null);
            migratedDocs = [freshGuide, ...migratedDocs];
          }
          needsPersistAfterMigrate = true;
        }

        // One-time v1.3 guide refresh: update starter guide with illustrated cards & add advantages doc
        if (!loaded.settings?.guideMigratedV3) {
          const guideFolder =
            (loaded.folders ?? []).find((f) => /入门指南|用户手册/.test(f.name)) ?? null;
          const targetFolderId = guideFolder ? guideFolder.id : null;
          const freshGuide = createSuijiGuideDocument(targetFolderId);
          const existingGuideIdx = migratedDocs.findIndex(
            (d) => !d.deleted && d.title === '欢迎使用随记｜入门指南'
          );
          if (existingGuideIdx >= 0) {
            migratedDocs = migratedDocs.map((d, idx) =>
              idx === existingGuideIdx
                ? { ...d, nodes: freshGuide.nodes, updatedAt: Date.now() }
                : d
            );
          } else {
            migratedDocs = [freshGuide, ...migratedDocs];
          }
          const hasAdvantagesDoc = migratedDocs.some(
            (d) => !d.deleted && /为什么.*比大多数笔记软件好用/.test(d.title || '')
          );
          if (!hasAdvantagesDoc) {
            const advDoc = createSuijiAdvantagesDocument(targetFolderId);
            migratedDocs = [...migratedDocs, advDoc];
          }
          needsPersistAfterMigrate = true;
        }

        // One-time v1.6 multi-platform illustrated manual refresh (Desktop / Mobile / Tablet)
        if (!loaded.settings?.guideMigratedV6) {
          const guideFolder =
            (loaded.folders ?? []).find((f) => /入门指南|用户手册/.test(f.name)) ?? null;
          const targetFolderId = guideFolder ? guideFolder.id : null;
          const upsertBuiltInGuide = (freshDoc: DocumentItem, titleMatcher: RegExp) => {
            const idx = migratedDocs.findIndex((d) => !d.deleted && titleMatcher.test(d.title || ''));
            if (idx >= 0) {
              migratedDocs = migratedDocs.map((d, i) =>
                i === idx ? { ...d, title: freshDoc.title, nodes: freshDoc.nodes, updatedAt: Date.now() } : d
              );
            } else {
              migratedDocs = [...migratedDocs, freshDoc];
            }
          };
          upsertBuiltInGuide(createSuijiGuideDocument(targetFolderId), /^欢迎使用随记\s*[｜|]\s*入门指南$/);
          upsertBuiltInGuide(createMobileManualDocument(targetFolderId), /手机端专属操作手册/);
          upsertBuiltInGuide(createTabletManualDocument(targetFolderId), /平板端专属操作手册/);
          needsPersistAfterMigrate = true;
        }

        // One-time copy polish: replace legacy "比原版好用" wording in any existing workspace guide doc
        const rewriteGuideCopyNodes = (nodes: OutlineNode[]): { nodes: OutlineNode[]; changed: boolean } => {
          let changed = false;
          const next = nodes.map((n) => {
            let content = n.content;
            if (/为什么它?比原版更?好用|比原版更?好用/.test(content)) {
              content = content
                .replace(/为什么它?比原版更?好用/g, '为什么比大多数笔记软件好用')
                .replace(/比原版更?好用/g, '比大多数笔记软件好用');
              changed = true;
            }
            const sub = rewriteGuideCopyNodes(n.children);
            if (sub.changed) changed = true;
            return content !== n.content || sub.changed ? { ...n, content, children: sub.nodes } : n;
          });
          return { nodes: next, changed };
        };
        migratedDocs = migratedDocs.map((d) => {
          const res = rewriteGuideCopyNodes(d.nodes);
          if (res.changed) {
            needsPersistAfterMigrate = true;
            return { ...d, nodes: res.nodes };
          }
          return d;
        });

        // Auto-repair any orphaned docs whose folderId was accidentally set to a reserved filter key (e.g. 'root')
        const reservedFilterKeys = new Set(['all', 'root', 'recent', 'starred', 'trash']);
        let repairedOrphans = false;
        migratedDocs = migratedDocs.map((d) => {
          if (d.folderId && reservedFilterKeys.has(d.folderId)) {
            repairedOrphans = true;
            return { ...d, folderId: null };
          }
          return d;
        });
        if (repairedOrphans) {
          needsPersistAfterMigrate = true;
        }

        // Auto-purge expired Trash documents according to trashRetentionDays (default 7 days; 0 = keep forever)
        const retentionDays = loaded.settings?.trashRetentionDays ?? 7;
        if (retentionDays > 0) {
          const cutoff = Date.now() - retentionDays * 86_400_000;
          const beforeLen = migratedDocs.length;
          migratedDocs = migratedDocs.filter(
            (d) => !d.deleted || (d.deletedAt ?? d.updatedAt) >= cutoff
          );
          if (migratedDocs.length !== beforeLen) {
            needsPersistAfterMigrate = true;
          }
        }

        const migratedActiveExists = migratedDocs.some(
          (d) => d.id === loaded.activeDocumentId && !d.deleted
        );
        const migratedFallback = migratedDocs.find((d) => !d.deleted);

        set({
          ...loaded,
          documents: migratedDocs,
          settings: {
            ...DEFAULT_SETTINGS,
            ...(loaded.settings ?? {}),
            guideMigratedV2: true,
            guideMigratedV3: true,
            guideMigratedV4: true,
            guideMigratedV5: true,
            guideMigratedV6: true,
            onboardingCompleted:
              loaded.settings?.onboardingCompleted !== undefined
                ? loaded.settings.onboardingCompleted
                : (migratedDocs.length ?? 0) > 4,
            aiConfig: syncedAiConfig,
            aiProviders: providers,
            activeProviderId: activeProviderId ?? providers[0]?.id,
            aiOutlinePresets:
              loaded.settings?.aiOutlinePresets && loaded.settings.aiOutlinePresets.length > 0
                ? loaded.settings.aiOutlinePresets
                : DEFAULT_AI_OUTLINE_PRESETS,
          },
          stickyNotes: loaded.stickyNotes ?? get().stickyNotes,
          categories: loaded.categories ?? [...DEFAULT_CATEGORIES],
          kanbanColumns:
            loaded.kanbanColumns && loaded.kanbanColumns.length > 0
              ? loaded.kanbanColumns
              : [...DEFAULT_KANBAN_COLUMNS],
          customTemplates: loaded.customTemplates ?? [],
          passwordEntries: loaded.passwordEntries ?? [],
          vaultLock: loaded.vaultLock ?? null,
          todoItems: loaded.todoItems ?? [],
          viewMemory: { ...DEFAULT_VIEW_MEMORY, ...(loaded.viewMemory ?? {}) },
          dataFilePath: loadedPath,
          activeDocumentId: migratedActiveExists ? loaded.activeDocumentId : migratedFallback?.id ?? null,
          hydrated: true,
          saveStatus: 'saved',
          lastSavedAt: Date.now(),
        });
        applyThemeDom(loaded.theme ?? 'light');
        window.electronAPI?.setTheme((loaded.theme ?? 'light') === 'dark');
        if (loaded.settings?.closeBehavior) {
          window.electronAPI?.setCloseBehavior?.(loaded.settings.closeBehavior);
        }
        if (needsPersistAfterMigrate) {
          scheduleSave(get().persist);
        }
      } else {
        set({ hydrated: true, dataFilePath: loadedPath, saveStatus: 'saved', lastSavedAt: Date.now() });
        applyThemeDom(get().theme);
        window.electronAPI?.setTheme(get().theme === 'dark');
        void get().persist();
      }
    },

    persist: async () => {
      const s = get();
      const payload: WorkspaceData = {
        version: s.version,
        folders: s.folders,
        documents: s.documents,
        stickyNotes: s.stickyNotes,
        categories: s.categories,
        kanbanColumns: s.kanbanColumns,
        customTemplates: s.customTemplates,
        passwordEntries: s.passwordEntries,
        vaultLock: s.vaultLock,
        todoItems: s.todoItems,
        viewMemory: s.viewMemory,
        activeDocumentId: s.activeDocumentId,
        theme: s.theme,
        viewMode: s.viewMode,
        mindMapLayout: s.mindMapLayout,
        mindMapTheme: s.mindMapTheme,
        settings: s.settings,
      };
      try {
        if (window.electronAPI) {
          const res = await window.electronAPI.saveWorkspace(payload);
          set({ saveStatus: res.ok ? 'saved' : 'error', lastSavedAt: Date.now() });
        } else {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
          set({ saveStatus: 'saved', lastSavedAt: Date.now() });
        }
      } catch {
        set({ saveStatus: 'error' });
      }
    },

    setTheme: (theme) => {
      if (get().theme === theme) return;
      const isDark = theme === 'dark';
      get().unlockAchievement(isDark ? 'ach_dark_mode' : 'ach_light_mode');
      const root = document.documentElement;
      root.classList.add('theme-switching');

      const commitChange = () => {
        applyThemeDom(theme);
        set({ theme });
      };

      const docWithVT = document as Document & {
        startViewTransition?: (cb: () => void) => { finished: Promise<void> };
      };

      if (typeof docWithVT.startViewTransition === 'function') {
        try {
          const vt = docWithVT.startViewTransition(() => {
            flushSync(() => {
              commitChange();
            });
          });
          void vt.finished.finally(() => {
            root.classList.remove('theme-switching');
            void window.electronAPI?.setTheme(isDark);
            scheduleSave(get().persist);
          });
          return;
        } catch {
          // Fallback to instant switch below
        }
      }

      commitChange();
      requestAnimationFrame(() => {
        root.classList.remove('theme-switching');
        void window.electronAPI?.setTheme(isDark);
        scheduleSave(get().persist);
      });
    },
    toggleTheme: () => get().setTheme(get().theme === 'dark' ? 'light' : 'dark'),
    setViewMode: (viewMode) => {
      set({ viewMode, mainView: 'editor', saveStatus: 'saving' });
      if (viewMode === 'mindmap') get().unlockAchievement('ach_view_mindmap');
      else if (viewMode === 'split') get().unlockAchievement('ach_view_split');
      else if (viewMode === 'whiteboard') get().unlockAchievement('ach_view_whiteboard');
      scheduleSave(get().persist);
    },
    setMainView: (mainView) => {
      if (mainView === 'kanban') get().unlockAchievement('ach_view_kanban');
      else if (mainView === 'notes') get().unlockAchievement('ach_view_notes');
      else if (mainView === 'graph') get().unlockAchievement('ach_view_graph');
      else if (mainView === 'templates') get().unlockAchievement('ach_view_templates');
      else if (mainView === 'ai-create') get().unlockAchievement('ach_ai_open');
      set((s) => {
        if (mainView === 'editor') {
          return { mainView };
        }
        const tabId = buildTabId(mainView, mainView === 'home' ? s.sidebarFilter : undefined);
        const title = getTabTitleForMainView(mainView, s.sidebarFilter, s.folders);
        const openTabs = upsertTab(s.openTabs, {
          id: tabId,
          kind: mainView,
          folderFilter: mainView === 'home' ? s.sidebarFilter : undefined,
          title,
        });
        return { mainView, openTabs, activeTabId: tabId };
      });
    },
    updateViewMemory: (patch) => {
      set((s) => ({
        viewMemory: { ...s.viewMemory, ...patch },
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },
    setSidePreviewDocId: (sidePreviewDocId) => {
      if (sidePreviewDocId) get().unlockAchievement('ach_side_preview');
      set((s) => ({
        sidePreviewDocId,
        aiAssistantOpen: sidePreviewDocId ? false : s.aiAssistantOpen,
      }));
    },
    setShareDocId: (shareDocId) => {
      if (shareDocId) get().unlockAchievement('ach_share_or_export');
      set({ shareDocId });
    },
    setSettingsOpen: (settingsOpen) => {
      if (settingsOpen) get().unlockAchievement('ach_settings_open');
      set({ settingsOpen });
    },
    setAboutOpen: (aboutOpen) => {
      if (aboutOpen) get().unlockAchievement('ach_about_jiuyue');
      set({ aboutOpen });
    },
    checkAppUpdate: async (opts) => {
      const silent = Boolean(opts?.silent);
      if (!silent) {
        set({ updateCheckPhase: 'checking', updateCheckError: null });
      }
      try {
        const result = await checkForUpdate();
        if (result.status === 'available') {
          const dismissed = getDismissedUpdateVersion();
          const showBadge = !silent || dismissed !== result.latest;
          set({
            availableUpdate: result,
            updateCheckPhase: 'available',
            updateCheckError: null,
            updateBadgeVisible: showBadge,
          });
        } else {
          set({
            availableUpdate: null,
            updateCheckPhase: 'latest',
            updateCheckError: null,
            updateBadgeVisible: false,
          });
        }
        return result;
      } catch (err) {
        if (!silent) {
          set({
            updateCheckPhase: 'error',
            updateCheckError: err instanceof Error ? err.message : '检查失败',
          });
        }
        return null;
      }
    },
    dismissUpdateBadge: () => {
      const latest = get().availableUpdate?.latest;
      if (latest) setDismissedUpdateVersion(latest);
      set({ updateBadgeVisible: false });
    },
    triggerEasterEgg: () => {
      const next = get().easterEggCount + 1;
      try {
        localStorage.setItem('suiji-egg-v2-count', String(next));
      } catch {
        // ignore
      }
      set({ easterEggCount: next, easterEggOpen: true });
      const stage = ((next - 1) % 3) + 1;
      if (stage === 1) get().unlockAchievement('ach_egg_1');
      else if (stage === 2) get().unlockAchievement('ach_egg_2_soba');
      else get().unlockAchievement('ach_egg_3_zhuyin');
    },
    closeEasterEgg: () => set({ easterEggOpen: false }),
    unlockAchievement: (id) => {
      const cur = get().unlockedAchievements;
      if (cur[id]) return false;
      const valid = ACHIEVEMENTS.some((a) => a.id === id);
      if (!valid) return false;

      const now = Date.now();
      const nextMap: Record<string, number> = { ...cur, [id]: now };
      const toQueue = [id];

      // Auto-check if all 36 pre-platinum achievements are now unlocked -> auto-unlock #37 Platinum Finale!
      const prePlatinum = ACHIEVEMENTS.filter((a) => a.id !== 'ach_platinum_37');
      const all36Done = prePlatinum.every((a) => Boolean(nextMap[a.id]));
      let triggerPlatinumFinale = false;
      if (all36Done && !nextMap['ach_platinum_37']) {
        nextMap['ach_platinum_37'] = now + 1;
        toQueue.push('ach_platinum_37');
        triggerPlatinumFinale = true;
      }

      try {
        localStorage.setItem('suiji-achievements-v1', JSON.stringify(nextMap));
        if (triggerPlatinumFinale) {
          localStorage.setItem('suiji-cd-unlocked-v1', '1');
        }
      } catch {
        // ignore
      }

      const cds: Array<'cd_a' | 'cd_b' | 'cd_c'> = ['cd_a', 'cd_b', 'cd_c'];
      const randomCd = cds[Math.floor(Math.random() * cds.length)];

      set((s) => ({
        unlockedAchievements: nextMap,
        achievementQueue: [...s.achievementQueue, ...toQueue],
        ...(triggerPlatinumFinale
          ? {
              secretCodeUnlocked: true,
              cdModalOpen: true,
              cdFinaleMode: true,
              activeCdId: randomCd,
            }
          : {}),
      }));
      return true;
    },
    shiftAchievementToast: () =>
      set((s) => ({
        achievementQueue: s.achievementQueue.slice(1),
      })),
    redeemSecretCode: (code) => {
      const cleaned = code.replace(/\s+/g, '').trim();
      const targetZhuyin = 'ㄌㄧㄠˋㄩˋㄊㄧㄥˊㄨㄛˇㄞˋㄋㄧˇ';
      if (cleaned === targetZhuyin) {
        try {
          localStorage.setItem('suiji-cd-unlocked-v1', '1');
        } catch {
          // ignore
        }
        const cds: Array<'cd_a' | 'cd_b' | 'cd_c'> = ['cd_a', 'cd_b', 'cd_c'];
        const randomCd = cds[Math.floor(Math.random() * cds.length)];
        set({
          secretCodeUnlocked: true,
          settingsOpen: false,
          cdModalOpen: true,
          cdFinaleMode: false,
          activeCdId: randomCd,
        });
        get().unlockAchievement('ach_secret_code');
        return 'cd';
      }
      if (cleaned.toUpperCase() === '37℃' || cleaned.toUpperCase() === 'ALL37') {
        const now = Date.now();
        const fullMap: Record<string, number> = { ...get().unlockedAchievements };
        ACHIEVEMENTS.forEach((a, idx) => {
          if (!fullMap[a.id]) fullMap[a.id] = now + idx;
        });
        try {
          localStorage.setItem('suiji-achievements-v1', JSON.stringify(fullMap));
          localStorage.setItem('suiji-cd-unlocked-v1', '1');
        } catch {
          // ignore
        }
        const cds: Array<'cd_a' | 'cd_b' | 'cd_c'> = ['cd_a', 'cd_b', 'cd_c'];
        const randomCd = cds[Math.floor(Math.random() * cds.length)];
        set((s) => ({
          unlockedAchievements: fullMap,
          secretCodeUnlocked: true,
          settingsOpen: false,
          cdModalOpen: true,
          cdFinaleMode: true,
          activeCdId: randomCd,
          achievementQueue: [...s.achievementQueue, 'ach_platinum_37'],
        }));
        return 'finale';
      }
      return 'invalid';
    },
    openCdPlayer: (cdId, finaleMode = false) => {
      const cds: Array<'cd_a' | 'cd_b' | 'cd_c'> = ['cd_a', 'cd_b', 'cd_c'];
      const chosen = cdId ?? cds[Math.floor(Math.random() * cds.length)];
      set({
        cdModalOpen: true,
        cdFinaleMode: finaleMode,
        activeCdId: chosen,
      });
    },
    closeCdPlayer: () => set({ cdModalOpen: false, cdFinaleMode: false }),
    setActiveCdId: (activeCdId) => set({ activeCdId }),
    setAiModalOpen: (aiModalOpen, mode) =>
      set({
        aiModalOpen,
        ...(mode ? { aiModalMode: mode } : aiModalOpen ? { aiModalMode: 'document' } : {}),
      }),
    setAiAssistantOpen: (aiAssistantOpen) => {
      if (aiAssistantOpen) get().unlockAchievement('ach_ai_open');
      set((s) => ({
        aiAssistantOpen,
        sidePreviewDocId: aiAssistantOpen ? null : s.sidePreviewDocId,
      }));
    },
    updateSettings: (patch) => {
      if (patch.closeBehavior) {
        window.electronAPI?.setCloseBehavior?.(patch.closeBehavior);
      }
      if (patch.uiPalette || patch.uiSurface || patch.customUiPalette || patch.customUiSurface) {
        get().unlockAchievement('ach_theme_custom');
      }
      const now = Date.now();
      const shouldRecordUndo = now - lastSettingsUndoAt > 450;
      if (shouldRecordUndo) lastSettingsUndoAt = now;
      set((s) => ({
        settings: { ...s.settings, ...patch },
        undoStack: shouldRecordUndo
          ? [
              ...s.undoStack.slice(-29),
              {
                kind: 'settings',
                settings: JSON.parse(JSON.stringify(s.settings)),
                theme: s.theme,
              },
            ]
          : s.undoStack,
        redoStack: shouldRecordUndo ? [] : s.redoStack,
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },
    resetSettings: () => {
      // Only reset UI & visual layout preferences — NEVER wipe API keys, custom fonts, template tags, or onboarding state!
      set((s) => ({
        undoStack: [
          ...s.undoStack.slice(-29),
          {
            kind: 'settings',
            settings: JSON.parse(JSON.stringify(s.settings)),
            theme: s.theme,
          },
        ],
        redoStack: [],
        settings: {
          ...DEFAULT_SETTINGS,
          onboardingCompleted: s.settings.onboardingCompleted ?? true,
          guideMigratedV2: s.settings.guideMigratedV2,
          guideMigratedV3: s.settings.guideMigratedV3,
          guideMigratedV4: s.settings.guideMigratedV4,
          guideMigratedV5: s.settings.guideMigratedV5,
          guideMigratedV6: s.settings.guideMigratedV6,
          aiConfig: s.settings.aiConfig,
          aiProviders: s.settings.aiProviders,
          activeProviderId: s.settings.activeProviderId,
          aiOutlinePresets: s.settings.aiOutlinePresets,
          customFonts: s.settings.customFonts,
          templateTags: s.settings.templateTags,
          templateTagOverrides: s.settings.templateTagOverrides,
          shortcuts: s.settings.shortcuts,
          closeBehavior: s.settings.closeBehavior,
          trashRetentionDays: s.settings.trashRetentionDays,
        },
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },
    setMindMapLayout: (mindMapLayout) => {
      set({ mindMapLayout, saveStatus: 'saving' });
      scheduleSave(get().persist);
    },
    setMindMapTheme: (mindMapTheme) => {
      set({ mindMapTheme, saveStatus: 'saving' });
      scheduleSave(get().persist);
    },
    setZoomNodeId: (zoomNodeId) => set({ zoomNodeId, selectedNodeIds: [] }),
    setFocusedNodeId: (focusedNodeId) => set({ focusedNodeId }),
    setSelectedNodeIds: (selectedNodeIds) => set({ selectedNodeIds }),
    toggleSelectNodeId: (id) =>
      set((s) => ({
        selectedNodeIds: s.selectedNodeIds.includes(id)
          ? s.selectedNodeIds.filter((x) => x !== id)
          : [...s.selectedNodeIds, id],
      })),
    clearSelectedNodes: () => set({ selectedNodeIds: [] }),
    setSearchQuery: (searchQuery) => set({ searchQuery }),
    setActiveTag: (activeTag) => set({ activeTag }),
    setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
    setSidebarFilter: (sidebarFilter) =>
      set((s) => {
        const title = getTabTitleForMainView('home', sidebarFilter, s.folders);
        // If a tab already exists for this exact folder (either as home or as an editor doc inside that folder),
        // transform that tab in-place back to the folder view instead of spawning a duplicate tab!
        const isFolderOrRoot =
          sidebarFilter === 'root' || s.folders.some((f) => f.id === sidebarFilter);
        if (isFolderOrRoot) {
          const existingSameFolder =
            s.openTabs.find((t) => t.id === s.activeTabId && t.folderFilter === sidebarFilter) ??
            s.openTabs.find((t) => t.folderFilter === sidebarFilter);
          if (existingSameFolder) {
            const openTabs = s.openTabs.map((t) =>
              t.id === existingSameFolder.id
                ? { ...t, kind: 'home' as const, folderFilter: sidebarFilter, docId: undefined, title }
                : t
            );
            return { sidebarFilter, mainView: 'home' as MainView, openTabs, activeTabId: existingSameFolder.id };
          }
        }
        const tabId = buildTabId('home', sidebarFilter);
        const openTabs = upsertTab(s.openTabs, {
          id: tabId,
          kind: 'home',
          folderFilter: sidebarFilter,
          title,
        });
        return { sidebarFilter, mainView: 'home' as MainView, openTabs, activeTabId: tabId };
      }),
    setCommandPaletteOpen: (commandPaletteOpen) => {
      if (commandPaletteOpen) get().unlockAchievement('ach_command_k');
      set({ commandPaletteOpen });
    },
    setPresentationMode: (presentationMode) => {
      if (presentationMode) get().unlockAchievement('ach_presentation');
      set({ presentationMode });
    },

    switchTab: (tabId) =>
      set((s) => {
        const tab = s.openTabs.find((t) => t.id === tabId);
        if (!tab) return s;
        if (tab.kind === 'editor' && tab.docId) {
          return {
            activeTabId: tab.id,
            mainView: 'editor' as MainView,
            activeDocumentId: tab.docId,
            zoomNodeId: null,
            activeTag: null,
          };
        }
        if (tab.kind === 'home') {
          return {
            activeTabId: tab.id,
            mainView: 'home' as MainView,
            sidebarFilter: tab.folderFilter ?? 'all',
          };
        }
        return { activeTabId: tab.id, mainView: tab.kind as MainView };
      }),

    navigateTabToFolder: (folderFilter) =>
      set((s) => {
        const title = getTabTitleForMainView('home', folderFilter, s.folders);
        // If another tab already shows this exact folder, close current editor tab or switch cleanly;
        // otherwise transform the current active tab in-place back to the folder (Mubu breadcrumb behavior!)
        const currentTab = s.openTabs.find((t) => t.id === s.activeTabId);
        if (currentTab && currentTab.kind === 'editor') {
          const openTabs = s.openTabs.map((t) =>
            t.id === currentTab.id
              ? { ...t, kind: 'home' as const, folderFilter, docId: undefined, title }
              : t
          );
          return { sidebarFilter: folderFilter, mainView: 'home' as MainView, openTabs, activeTabId: currentTab.id };
        }
        const tabId = buildTabId('home', folderFilter);
        const openTabs = upsertTab(s.openTabs, { id: tabId, kind: 'home', folderFilter, title });
        return { sidebarFilter: folderFilter, mainView: 'home' as MainView, openTabs, activeTabId: tabId };
      }),

    closeTab: (tabId) =>
      set((s) => {
        const idx = s.openTabs.findIndex((t) => t.id === tabId);
        if (idx === -1) return s;
        const remaining = s.openTabs.filter((t) => t.id !== tabId);
        if (remaining.length === 0) {
          const homeTab: OpenTab = { id: 'tab-home-all', kind: 'home', folderFilter: 'all', title: '我的文档' };
          return {
            openTabs: [homeTab],
            activeTabId: homeTab.id,
            mainView: 'home' as MainView,
            sidebarFilter: 'all',
          };
        }
        if (s.activeTabId !== tabId) {
          return { openTabs: remaining };
        }
        const nextTab = remaining[Math.min(idx, remaining.length - 1)];
        if (nextTab.kind === 'editor' && nextTab.docId) {
          const exists = s.documents.some((d) => d.id === nextTab.docId && !d.deleted);
          if (!exists) {
            const fallbackFolder = nextTab.folderFilter || 'all';
            const fixedTabs = remaining.map((t) =>
              t.id === nextTab.id
                ? { ...t, kind: 'home' as const, docId: undefined, folderFilter: fallbackFolder, title: getTabTitleForMainView('home', fallbackFolder, s.folders) }
                : t
            );
            return {
              openTabs: fixedTabs,
              activeTabId: nextTab.id,
              mainView: 'home' as MainView,
              sidebarFilter: fallbackFolder,
            };
          }
          return {
            openTabs: remaining,
            activeTabId: nextTab.id,
            mainView: 'editor' as MainView,
            activeDocumentId: nextTab.docId,
            zoomNodeId: null,
          };
        }
        if (nextTab.kind === 'home') {
          return {
            openTabs: remaining,
            activeTabId: nextTab.id,
            mainView: 'home' as MainView,
            sidebarFilter: nextTab.folderFilter ?? 'all',
          };
        }
        return { openTabs: remaining, activeTabId: nextTab.id, mainView: nextTab.kind as MainView };
      }),

    reorderTabs: (fromId, toId) =>
      set((s) => {
        if (fromId === toId) return s;
        const list = [...s.openTabs];
        const fromIdx = list.findIndex((t) => t.id === fromId);
        const toIdx = list.findIndex((t) => t.id === toId);
        if (fromIdx === -1 || toIdx === -1) return s;
        const [item] = list.splice(fromIdx, 1);
        list.splice(toIdx, 0, item);
        return { openTabs: list };
      }),

    addAIProvider: (profile) => {
      const id = `provider-${createId()}`;
      const newProfile: AIProviderProfile = { ...profile, id };
      set((s) => {
        const providers = [...(s.settings.aiProviders ?? DEFAULT_AI_PROVIDERS), newProfile];
        return {
          settings: {
            ...s.settings,
            aiProviders: providers,
            activeProviderId: id,
            aiConfig: syncAiConfigFromProviders(providers, id),
          },
          saveStatus: 'saving',
        };
      });
      scheduleSave(get().persist);
      return id;
    },

    updateAIProvider: (id, patch) => {
      set((s) => {
        const providers = (s.settings.aiProviders ?? DEFAULT_AI_PROVIDERS).map((p) =>
          p.id === id ? { ...p, ...patch } : p
        );
        const activeId = s.settings.activeProviderId ?? providers[0]?.id;
        return {
          settings: {
            ...s.settings,
            aiProviders: providers,
            aiConfig: syncAiConfigFromProviders(providers, activeId),
          },
          saveStatus: 'saving',
        };
      });
      scheduleSave(get().persist);
    },

    deleteAIProvider: (id) => {
      set((s) => {
        const prev = s.settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
        if (prev.length <= 1) return s;
        const providers = prev.filter((p) => p.id !== id);
        const activeId = s.settings.activeProviderId === id ? providers[0]?.id : s.settings.activeProviderId;
        return {
          settings: {
            ...s.settings,
            aiProviders: providers,
            activeProviderId: activeId,
            aiConfig: syncAiConfigFromProviders(providers, activeId),
          },
          saveStatus: 'saving',
        };
      });
      scheduleSave(get().persist);
    },

    setActiveAIProvider: (providerId, model) => {
      set((s) => {
        const providers = (s.settings.aiProviders ?? DEFAULT_AI_PROVIDERS).map((p) => {
          if (p.id !== providerId) return p;
          if (!model) return p;
          const models = p.models.includes(model) ? p.models : [model, ...p.models];
          return { ...p, models, activeModel: model };
        });
        return {
          settings: {
            ...s.settings,
            aiProviders: providers,
            activeProviderId: providerId,
            aiConfig: syncAiConfigFromProviders(providers, providerId),
          },
          saveStatus: 'saving',
        };
      });
      scheduleSave(get().persist);
    },

    addAIOutlinePreset: (label, instruction) => {
      const cleanLabel = label.trim();
      if (!cleanLabel) return;
      const preset: AIOutlinePreset = {
        id: `preset-${createId()}`,
        label: cleanLabel,
        instruction: instruction.trim() || cleanLabel,
      };
      set((s) => ({
        settings: {
          ...s.settings,
          aiOutlinePresets: [...(s.settings.aiOutlinePresets ?? DEFAULT_AI_OUTLINE_PRESETS), preset],
        },
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    deleteAIOutlinePreset: (id) => {
      set((s) => ({
        settings: {
          ...s.settings,
          aiOutlinePresets: (s.settings.aiOutlinePresets ?? DEFAULT_AI_OUTLINE_PRESETS).filter(
            (p) => p.id !== id
          ),
        },
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    addCustomTemplate: (tpl) => {
      const id = `tpl-${createId()}`;
      const saved: SavedTemplate = { ...tpl, id, createdAt: Date.now() };
      set((s) => ({
        customTemplates: [saved, ...s.customTemplates],
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
      return id;
    },

    updateCustomTemplate: (id, patch) => {
      set((s) => ({
        customTemplates: s.customTemplates.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    deleteCustomTemplate: (id) => {
      set((s) => ({
        customTemplates: s.customTemplates.filter((t) => t.id !== id),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    addPasswordEntry: (entry) => {
      const id = `pwd-${createId()}`;
      const now = Date.now();
      const item: PasswordEntry = { ...entry, id, createdAt: now, updatedAt: now };
      set((s) => ({
        passwordEntries: [item, ...s.passwordEntries],
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
      return id;
    },

    updatePasswordEntry: (id, patch) => {
      set((s) => ({
        passwordEntries: s.passwordEntries.map((e) =>
          e.id === id ? { ...e, ...patch, updatedAt: Date.now() } : e
        ),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    deletePasswordEntry: (id) => {
      set((s) => ({
        passwordEntries: s.passwordEntries.filter((e) => e.id !== id),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    reorderPasswordEntries: (orderedIds) => {
      set((s) => {
        const rank = new Map(orderedIds.map((id, idx) => [id, idx]));
        const next = [...s.passwordEntries].sort((a, b) => {
          const ra = rank.has(a.id) ? rank.get(a.id)! : 999999;
          const rb = rank.has(b.id) ? rank.get(b.id)! : 999999;
          return ra - rb;
        });
        return { passwordEntries: next, saveStatus: 'saving' };
      });
      scheduleSave(get().persist);
    },

    importPasswordEntries: (incoming) => {
      const now = Date.now();
      const existing = get().passwordEntries;
      const existingKeys = new Set(existing.map((e) => `${e.title.trim().toLowerCase()}|${e.username.trim().toLowerCase()}`));
      const toAdd: PasswordEntry[] = [];
      for (const raw of incoming) {
        if (!raw || typeof raw.title !== 'string') continue;
        const key = `${raw.title.trim().toLowerCase()}|${(raw.username || '').trim().toLowerCase()}`;
        if (existingKeys.has(key)) continue;
        existingKeys.add(key);
        toAdd.push({
          ...raw,
          id: `pwd-${createId()}`,
          createdAt: raw.createdAt || now,
          updatedAt: now,
        });
      }
      if (toAdd.length > 0) {
        set((s) => ({
          passwordEntries: [...toAdd, ...s.passwordEntries],
          saveStatus: 'saving',
        }));
        scheduleSave(get().persist);
      }
      return toAdd.length;
    },

    setVaultLock: (vaultLock) => {
      set({ vaultLock, saveStatus: 'saving' });
      scheduleSave(get().persist);
    },

    setTodoItems: (todoItems) => {
      set({ todoItems, saveStatus: 'saving' });
      try {
        localStorage.setItem('suiji-todos-v1', JSON.stringify(todoItems));
        if (typeof BroadcastChannel !== 'undefined') {
          const ch = new BroadcastChannel('suiji-todos-sync');
          ch.postMessage({ type: 'todos', items: todoItems });
          ch.close();
        }
      } catch {
        // ignore
      }
      scheduleSave(get().persist);
    },

    addCategory: (name) => {
      const clean = name.trim();
      if (!clean) return;
      set((s) => ({
        categories: s.categories.includes(clean) ? s.categories : [...s.categories, clean],
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    deleteCategory: (name) => {
      set((s) => ({
        ...pushWorkspaceUndo(s),
        categories: s.categories.filter((c) => c !== name),
        documents: s.documents.map((d) => (d.category === name ? { ...d, category: undefined } : d)),
        folders: s.folders.map((f) => (f.category === name ? { ...f, category: undefined } : f)),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    renameCategory: (oldName, newName) => {
      const clean = newName.trim();
      if (!clean || clean === oldName) return;
      set((s) => {
        const nextCats = s.categories.map((c) => (c === oldName ? clean : c));
        const deduped = Array.from(new Set(nextCats));
        return {
          ...pushWorkspaceUndo(s),
          categories: deduped,
          documents: s.documents.map((d) => (d.category === oldName ? { ...d, category: clean } : d)),
          folders: s.folders.map((f) => (f.category === oldName ? { ...f, category: clean } : f)),
          saveStatus: 'saving',
        };
      });
      scheduleSave(get().persist);
    },

    clearCategoryItems: (name) => {
      set((s) => ({
        ...pushWorkspaceUndo(s),
        documents: s.documents.map((d) => (d.category === name ? { ...d, category: undefined } : d)),
        folders: s.folders.map((f) => (f.category === name ? { ...f, category: undefined } : f)),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    reorderCategories: (fromName, toName) => {
      if (fromName === toName) return;
      set((s) => {
        const list = [...s.categories];
        const fromIdx = list.indexOf(fromName);
        const toIdx = list.indexOf(toName);
        if (fromIdx === -1 || toIdx === -1) return s;
        const [item] = list.splice(fromIdx, 1);
        list.splice(toIdx, 0, item);
        return { categories: list, saveStatus: 'saving' };
      });
      scheduleSave(get().persist);
    },

    autoClassifyDocuments: () => {
      const s = get();
      const folderMap = new Map(s.folders.map((f) => [f.id, f.name]));
      const rules: { category: string; keywords: RegExp }[] = [
        { category: 'AI 创作', keywords: /\b(ai|mj|midjourney|sd|claude|gpt|prompt|sora|deepseek|comfy)\b|大模型|提示词|人工智能/i },
        { category: '视频制作', keywords: /\b(ae|pr|bcc|dv|vfx|glow|lut|frame)\b|剪辑|摄影|运镜|转场|调色|特效|光晕|像素|分镜|视频|拉片|混合模式|蓝宝石/i },
        { category: '内容创作', keywords: /剧本|故事|人物|设定|选题|解说|广告|导演|短片|小说|灵感|账号|文案|台词|逃避号/i },
        { category: '学习笔记', keywords: /学习|教程|参考|笔记|方法|原理|读书|知识|总结|网站|工具/i },
        { category: '工作协作', keywords: /会议|项目|排期|客户|报价|合同|创业|团队|管理|交付|产品/i },
        { category: '生活规划', keywords: /厨房|做饭|排骨|计划|日记|生活|健身|中药|语录|随笔|日常/i },
      ];

      let updatedCount = 0;
      const nextDocs = s.documents.map((doc) => {
        if (doc.deleted || doc.category) return doc;
        const folderName = doc.folderId ? folderMap.get(doc.folderId) ?? '' : '';
        const directCat = s.categories.find(
          (c) =>
            folderName.toLowerCase().includes(c.toLowerCase()) ||
            doc.title.toLowerCase().includes(c.toLowerCase())
        );
        if (directCat) {
          updatedCount += 1;
          return { ...doc, category: directCat };
        }
        const sampleText = `${doc.title} ${folderName} ${doc.nodes
          .slice(0, 4)
          .map((n) => stripHtml(n.content))
          .join(' ')}`;
        for (const r of rules) {
          if (s.categories.includes(r.category) && r.keywords.test(sampleText)) {
            updatedCount += 1;
            return { ...doc, category: r.category };
          }
        }
        return doc;
      });

      if (updatedCount > 0) {
        set({ documents: nextDocs, saveStatus: 'saving' });
        scheduleSave(get().persist);
      }
      return updatedCount;
    },

    addKanbanColumn: (label, color = '#7b97b4') => {
      const clean = label.trim();
      if (!clean) return;
      const col: KanbanColumn = { id: `col-${createId()}`, label: clean, color };
      set((s) => ({ kanbanColumns: [...s.kanbanColumns, col], saveStatus: 'saving' }));
      scheduleSave(get().persist);
    },

    updateKanbanColumn: (id, patch) => {
      set((s) => ({
        kanbanColumns: s.kanbanColumns.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    deleteKanbanColumn: (id) => {
      set((s) => ({
        kanbanColumns: s.kanbanColumns.filter((c) => c.id !== id),
        documents: s.documents.map((d) => (d.projectStatus === id ? { ...d, projectStatus: 'none' } : d)),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    reorderKanbanColumns: (fromId, toId) => {
      if (fromId === toId) return;
      set((s) => {
        const list = [...s.kanbanColumns];
        const fromIdx = list.findIndex((c) => c.id === fromId);
        const toIdx = list.findIndex((c) => c.id === toId);
        if (fromIdx === -1 || toIdx === -1) return s;
        const [item] = list.splice(fromIdx, 1);
        list.splice(toIdx, 0, item);
        return { kanbanColumns: list, saveStatus: 'saving' };
      });
      scheduleSave(get().persist);
    },

    createFolder: (name, parentId = null) => {
      const id = createId();
      const folder: FolderItem = { id, name: name.trim() || '新建文件夹', parentId, createdAt: Date.now() };
      set((s) => ({ folders: [...s.folders, folder], saveStatus: 'saving' }));
      get().unlockAchievement('ach_folder_create');
      scheduleSave(get().persist);
      return id;
    },

    renameFolder: (id, name) => {
      const clean = name.trim();
      set((s) => ({
        folders: s.folders.map((f) => (f.id === id ? { ...f, name: clean || f.name } : f)),
        openTabs: s.openTabs.map((t) =>
          t.kind === 'home' && t.folderFilter === id ? { ...t, title: clean || t.title } : t
        ),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    updateFolderPatch: (id, patch) => {
      set((s) => ({
        folders: s.folders.map((f) => (f.id === id ? { ...f, ...patch } : f)),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    moveFolderToParent: (id, parentId) => {
      if (id === parentId) return;
      set((s) => {
        // Prevent cycles
        let cursor = parentId;
        while (cursor) {
          if (cursor === id) return s;
          cursor = s.folders.find((f) => f.id === cursor)?.parentId ?? null;
        }
        return {
          folders: s.folders.map((f) => (f.id === id ? { ...f, parentId } : f)),
          saveStatus: 'saving',
        };
      });
      scheduleSave(get().persist);
    },

    categorizeFolder: (id, category) => {
      set((s) => ({
        folders: s.folders.map((f) => (f.id === id ? { ...f, category } : f)),
        documents: s.documents.map((d) =>
          d.folderId === id && !d.deleted ? { ...d, category } : d
        ),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    deleteFolder: (id) => {
      set((s) => ({
        ...pushWorkspaceUndo(s),
        folders: s.folders
          .filter((f) => f.id !== id)
          .map((f) => (f.parentId === id ? { ...f, parentId: null } : f)),
        documents: s.documents.map((d) => (d.folderId === id ? { ...d, folderId: null } : d)),
        sidebarFilter: s.sidebarFilter === id ? 'all' : s.sidebarFilter,
        openTabs: s.openTabs.filter((t) => !(t.kind === 'home' && t.folderFilter === id)),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    selectDocument: (id) => {
      set((s) => {
        const doc = s.documents.find((d) => d.id === id);
        const title = doc?.title || '无标题文档';
        const docFolderKey = doc?.folderId ?? 'root';

        // 1. If a tab for this exact doc already exists, focus it (always default to outline!)
        const existingDocTab = s.openTabs.find((t) => t.kind === 'editor' && t.docId === id);
        if (existingDocTab) {
          return {
            activeDocumentId: id,
            mainView: 'editor' as MainView,
            viewMode: 'outline' as ViewMode,
            activeTabId: existingDocTab.id,
            zoomNodeId: null,
            activeTag: null,
            saveStatus: 'saving' as const,
          };
        }

        // 2. Smart Same-Folder Tab Reuse:
        // If the currently active tab (or any open tab for this same folder) represents this folder
        // — whether it's currently showing the folder overview OR another doc in the same folder —
        // update that tab in-place to follow the newly selected document instead of spawning duplicate tabs!
        const curTab = s.openTabs.find((t) => t.id === s.activeTabId);
        const curMatchesFolder =
          curTab &&
          (curTab.kind === 'home' || curTab.kind === 'editor') &&
          curTab.folderFilter === docFolderKey;
        const reusableTab =
          (curMatchesFolder ? curTab : null) ??
          (doc?.folderId
            ? s.openTabs.find(
                (t) =>
                  (t.kind === 'home' || t.kind === 'editor') && t.folderFilter === doc.folderId
              )
            : null);

        if (reusableTab) {
          const openTabs = s.openTabs.map((t) =>
            t.id === reusableTab.id
              ? { ...t, kind: 'editor' as const, docId: id, folderFilter: docFolderKey, title }
              : t
          );
          return {
            activeDocumentId: id,
            mainView: 'editor' as MainView,
            viewMode: 'outline' as ViewMode,
            openTabs,
            activeTabId: reusableTab.id,
            zoomNodeId: null,
            activeTag: null,
            saveStatus: 'saving' as const,
          };
        }

        // 3. Otherwise (first time opening a doc from a different folder / root), open a tab tagged with its folder
        const tabId = doc?.folderId ? `tab-folder-slot-${doc.folderId}` : `tab-doc-${id}`;
        const openTabs = upsertTab(s.openTabs, {
          id: tabId,
          kind: 'editor',
          docId: id,
          folderFilter: docFolderKey,
          title,
        });
        return {
          activeDocumentId: id,
          mainView: 'editor' as MainView,
          viewMode: 'outline' as ViewMode,
          openTabs,
          activeTabId: tabId,
          zoomNodeId: null,
          activeTag: null,
          saveStatus: 'saving' as const,
        };
      });
      const stateAfter = get();
      const activeCount = stateAfter.documents.filter((d) => !d.deleted).length;
      if (activeCount >= 10) stateAfter.unlockAchievement('ach_docs_10');
      if (activeCount >= 50) stateAfter.unlockAchievement('ach_docs_50');
      if (activeCount >= 100) stateAfter.unlockAchievement('ach_docs_100');
      const opened = stateAfter.documents.find((d) => d.id === id);
      if (opened) {
        const hasDepth3 = (nodes: OutlineNode[], depth = 1): boolean =>
          nodes.some((n) => depth >= 3 || (n.children.length > 0 && hasDepth3(n.children, depth + 1)));
        const countChars = (nodes: OutlineNode[]): number =>
          nodes.reduce((acc, n) => acc + stripHtml(n.content).trim().length + countChars(n.children), 0);
        if (hasDepth3(opened.nodes)) stateAfter.unlockAchievement('ach_deep_tree');
        if (countChars(opened.nodes) >= 500) stateAfter.unlockAchievement('ach_words_500');
      }
      scheduleSave(get().persist);
    },

    reorderFolder: (dragId, targetId, position) => {
      if (dragId === targetId) return;
      set((s) => {
        const target = s.folders.find((f) => f.id === targetId);
        const dragged = s.folders.find((f) => f.id === dragId);
        if (!target || !dragged) return s;
        const targetParent = target.parentId ?? null;
        // Prevent cycle when moving into descendant
        let cursor: string | null = targetParent;
        while (cursor) {
          if (cursor === dragId) return s;
          cursor = s.folders.find((f) => f.id === cursor)?.parentId ?? null;
        }
        const siblings = s.folders
          .filter((f) => (f.parentId ?? null) === targetParent && f.id !== dragId)
          .sort((a, b) => (a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER) || b.createdAt - a.createdAt);
        const targetIdx = siblings.findIndex((f) => f.id === targetId);
        const insertIdx = position === 'before' ? Math.max(0, targetIdx) : targetIdx + 1;
        siblings.splice(insertIdx, 0, { ...dragged, parentId: targetParent });
        const orderMap = new Map<string, number>();
        siblings.forEach((f, idx) => orderMap.set(f.id, idx));
        return {
          folders: s.folders.map((f) =>
            f.id === dragId
              ? { ...f, parentId: targetParent, sortOrder: orderMap.get(f.id) }
              : orderMap.has(f.id)
              ? { ...f, sortOrder: orderMap.get(f.id) }
              : f
          ),
          settings: { ...s.settings, sidebarSortMode: 'manual' },
          saveStatus: 'saving' as const,
        };
      });
      scheduleSave(get().persist);
    },

    mergeFolders: (sourceId, targetId) => {
      if (sourceId === targetId) return;
      set((s) => {
        // Prevent cycle
        let cursor: string | null = targetId;
        while (cursor) {
          if (cursor === sourceId) return s;
          cursor = s.folders.find((f) => f.id === cursor)?.parentId ?? null;
        }
        return {
          folders: s.folders
            .filter((f) => f.id !== sourceId)
            .map((f) => (f.parentId === sourceId ? { ...f, parentId: targetId } : f)),
          documents: s.documents.map((d) => (d.folderId === sourceId ? { ...d, folderId: targetId } : d)),
          sidebarFilter: s.sidebarFilter === sourceId ? targetId : s.sidebarFilter,
          saveStatus: 'saving' as const,
        };
      });
      scheduleSave(get().persist);
    },

    reorderDocument: (dragId, targetId, position) => {
      if (dragId === targetId) return;
      set((s) => {
        const target = s.documents.find((d) => d.id === targetId);
        const dragged = s.documents.find((d) => d.id === dragId);
        if (!target || !dragged) return s;
        const targetFolder = target.folderId ?? null;
        const siblings = s.documents
          .filter((d) => !d.deleted && (d.folderId ?? null) === targetFolder && d.id !== dragId)
          .sort((a, b) => (a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER) || b.updatedAt - a.updatedAt);
        const targetIdx = siblings.findIndex((d) => d.id === targetId);
        const insertIdx = position === 'before' ? Math.max(0, targetIdx) : targetIdx + 1;
        siblings.splice(insertIdx, 0, { ...dragged, folderId: targetFolder });
        const orderMap = new Map<string, number>();
        siblings.forEach((d, idx) => orderMap.set(d.id, idx));
        return {
          documents: s.documents.map((d) =>
            d.id === dragId
              ? { ...d, folderId: targetFolder, sortOrder: orderMap.get(d.id) }
              : orderMap.has(d.id)
              ? { ...d, sortOrder: orderMap.get(d.id) }
              : d
          ),
          settings: { ...s.settings, sidebarSortMode: 'manual' },
          saveStatus: 'saving' as const,
        };
      });
      scheduleSave(get().persist);
    },

    mergeDocuments: (sourceId, targetId) => {
      if (sourceId === targetId) return;
      set((s) => {
        const src = s.documents.find((d) => d.id === sourceId && !d.deleted);
        const dst = s.documents.find((d) => d.id === targetId && !d.deleted);
        if (!src || !dst) return s;
        const mergedSection = createNode(src.title || '合并文档', {
          heading: 2,
          children: src.nodes.length > 0 ? src.nodes : [createNode('')],
        });
        const now = Date.now();
        return {
          documents: s.documents.map((d) => {
            if (d.id === targetId) {
              return { ...d, nodes: [...d.nodes, mergedSection], updatedAt: now };
            }
            if (d.id === sourceId) {
              return { ...d, deleted: true, deletedAt: now };
            }
            return d;
          }),
          openTabs: s.openTabs.filter((t) => !(t.kind === 'editor' && t.docId === sourceId)),
          activeDocumentId: s.activeDocumentId === sourceId ? targetId : s.activeDocumentId,
          saveStatus: 'saving' as const,
        };
      });
      scheduleSave(get().persist);
    },

    createDocument: (title = '', folderId = null, extra, openEditor = true) => {
      const id = createId();
      const now = Date.now();
      const firstNode = createNode('');
      // Guard against reserved sidebar filter keys ('root', 'all', etc.) being passed as folderId
      const reservedKeys = new Set(['all', 'root', 'recent', 'starred', 'trash']);
      const normalizedFolderId = folderId && !reservedKeys.has(folderId) ? folderId : null;
      const docFolderKey = normalizedFolderId ?? 'root';
      const displayTitle = title || '无标题文档';

      set((s) => {
        // Put newly created document at the very top even in manual sort mode
        const siblingOrders = s.documents
          .filter(
            (d) => !d.deleted && (d.folderId ?? null) === normalizedFolderId && typeof d.sortOrder === 'number'
          )
          .map((d) => d.sortOrder as number);
        const nextSortOrder = siblingOrders.length > 0 ? Math.min(...siblingOrders) - 1 : undefined;

        const doc: DocumentItem = {
          id,
          title,
          folderId: normalizedFolderId,
          starred: false,
          nodes: extra?.nodes ?? [firstNode],
          createdAt: now,
          updatedAt: now,
          ...(nextSortOrder !== undefined ? { sortOrder: nextSortOrder } : {}),
          ...extra,
        };

        let openTabs = s.openTabs;
        let activeTabId = s.activeTabId;
        if (openEditor) {
          const curTab = s.openTabs.find((t) => t.id === s.activeTabId);
          const reusableTab =
            (curTab &&
            (curTab.kind === 'home' || curTab.kind === 'editor') &&
            curTab.folderFilter === docFolderKey
              ? curTab
              : null) ??
            (normalizedFolderId
              ? s.openTabs.find(
                  (t) =>
                    (t.kind === 'home' || t.kind === 'editor') && t.folderFilter === normalizedFolderId
                )
              : null);

          if (reusableTab) {
            openTabs = s.openTabs.map((t) =>
              t.id === reusableTab.id
                ? { ...t, kind: 'editor' as const, docId: id, folderFilter: docFolderKey, title: displayTitle }
                : t
            );
            activeTabId = reusableTab.id;
          } else {
            const tabId = normalizedFolderId ? `tab-folder-slot-${normalizedFolderId}` : `tab-doc-${id}`;
            openTabs = upsertTab(s.openTabs, {
              id: tabId,
              kind: 'editor',
              docId: id,
              folderFilter: docFolderKey,
              title: displayTitle,
            });
            activeTabId = tabId;
          }
        }
        return {
          documents: [doc, ...s.documents],
          activeDocumentId: openEditor ? id : s.activeDocumentId,
          mainView: openEditor ? ('editor' as MainView) : s.mainView,
          viewMode: openEditor ? ('outline' as ViewMode) : s.viewMode,
          openTabs,
          activeTabId,
          zoomNodeId: openEditor ? null : s.zoomNodeId,
          focusedNodeId: openEditor ? doc.nodes[0]?.id ?? firstNode.id : s.focusedNodeId,
          saveStatus: 'saving' as const,
        };
      });
      get().unlockAchievement('ach_first_doc');
      const totalActive = get().documents.filter((d) => !d.deleted).length;
      if (totalActive >= 10) get().unlockAchievement('ach_docs_10');
      if (totalActive >= 50) get().unlockAchievement('ach_docs_50');
      if (totalActive >= 100) get().unlockAchievement('ach_docs_100');
      scheduleSave(get().persist);
      return id;
    },

    importSharePackage: (inFolders, inDocs, targetParentId) => {
      const folderIdMap = new Map<string, string>();
      const now = Date.now();
      const clonedFolders: FolderItem[] = inFolders.map((f) => {
        const nid = createId();
        folderIdMap.set(f.id, nid);
        return { ...f, id: nid, createdAt: f.createdAt || now };
      });
      const finalFolders = clonedFolders.map((f) => ({
        ...f,
        parentId: f.parentId && folderIdMap.has(f.parentId) ? folderIdMap.get(f.parentId)! : targetParentId,
      }));
      const finalDocs: DocumentItem[] = inDocs.map((d) => ({
        ...d,
        id: createId(),
        folderId: d.folderId && folderIdMap.has(d.folderId) ? folderIdMap.get(d.folderId)! : targetParentId,
        deleted: false,
        updatedAt: now,
      }));
      set((s) => ({
        ...pushWorkspaceUndo(s),
        folders: [...finalFolders, ...s.folders],
        documents: [...finalDocs, ...s.documents],
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
      return finalDocs.length;
    },

    importDocument: (doc) => {
      set((s) => ({
        ...pushWorkspaceUndo(s),
        documents: [doc, ...s.documents],
        activeDocumentId: doc.id,
        mainView: 'editor',
        zoomNodeId: null,
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    renameDocument: (id, title) => {
      set((s) => ({
        documents: s.documents.map((d) => (d.id === id ? { ...d, title, updatedAt: Date.now() } : d)),
        openTabs: s.openTabs.map((t) =>
          t.kind === 'editor' && t.docId === id ? { ...t, title: title || '无标题文档' } : t
        ),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    updateDocumentPatch: (id, patch) => {
      set((s) => ({
        documents: s.documents.map((d) => (d.id === id ? { ...d, ...patch, updatedAt: Date.now() } : d)),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    updateDocumentNodes: (docId, nodes, recordHistory = true) => {
      commitDocNodesFor(docId, nodes, recordHistory);
    },

    toggleStarDocument: (id) => {
      const target = get().documents.find((d) => d.id === id);
      if (target && !target.starred) get().unlockAchievement('ach_star_doc');
      set((s) => ({
        documents: s.documents.map((d) => (d.id === id ? { ...d, starred: !d.starred } : d)),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    moveDocumentToFolder: (id, folderId) => {
      set((s) => ({
        documents: s.documents.map((d) => (d.id === id ? { ...d, folderId } : d)),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    softDeleteDocument: (id) => {
      set((s) => {
        const documents = s.documents.map((d) =>
          d.id === id ? { ...d, deleted: true, deletedAt: Date.now() } : d
        );
        const activeDocumentId =
          s.activeDocumentId === id ? documents.find((d) => !d.deleted)?.id ?? null : s.activeDocumentId;
        return {
          ...pushWorkspaceUndo(s),
          documents,
          activeDocumentId,
          mainView: s.activeDocumentId === id && s.mainView === 'editor' ? 'home' : s.mainView,
          zoomNodeId: null,
          saveStatus: 'saving',
        };
      });
      scheduleSave(get().persist);
    },

    restoreDocument: (id) => {
      set((s) => ({
        documents: s.documents.map((d) =>
          d.id === id ? { ...d, deleted: false, deletedAt: undefined } : d
        ),
        activeDocumentId: id,
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    permanentlyDeleteDocument: (id) => {
      set((s) => ({
        documents: s.documents.filter((d) => d.id !== id),
        activeDocumentId: s.activeDocumentId === id ? null : s.activeDocumentId,
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    batchRestoreDocuments: (ids) => {
      const idSet = new Set(ids);
      if (idSet.size === 0) return;
      set((s) => ({
        documents: s.documents.map((d) =>
          idSet.has(d.id) ? { ...d, deleted: false, deletedAt: undefined } : d
        ),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    batchPermanentlyDeleteDocuments: (ids) => {
      const idSet = new Set(ids);
      if (idSet.size === 0) return;
      set((s) => ({
        documents: s.documents.filter((d) => !idSet.has(d.id)),
        activeDocumentId: s.activeDocumentId && idSet.has(s.activeDocumentId) ? null : s.activeDocumentId,
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    emptyTrash: () => {
      set((s) => ({
        documents: s.documents.filter((d) => !d.deleted),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    duplicateDocument: (id) => {
      const orig = get().documents.find((d) => d.id === id);
      if (!orig) return null;
      const newId = createId();
      const now = Date.now();
      const copy: DocumentItem = {
        ...JSON.parse(JSON.stringify(orig)),
        id: newId,
        title: `${orig.title || '无标题文档'}（副本）`,
        createdAt: now,
        updatedAt: now,
      };
      set((s) => ({
        documents: [copy, ...s.documents],
        activeDocumentId: newId,
        mainView: 'editor',
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
      return newId;
    },

    updateDocumentWhiteboard: (docId, elements, appState) => {
      set((s) => ({
        documents: s.documents.map((d) =>
          d.id === docId
            ? {
                ...d,
                whiteboard: {
                  ...(d.whiteboard ?? { elements: [] }),
                  elements,
                  appState,
                },
                updatedAt: Date.now(),
              }
            : d
        ),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    updateDocumentWhiteboardMedia: (docId, mediaItems) => {
      set((s) => ({
        documents: s.documents.map((d) =>
          d.id === docId
            ? {
                ...d,
                whiteboard: {
                  ...(d.whiteboard ?? { elements: [] }),
                  mediaItems,
                },
                updatedAt: Date.now(),
              }
            : d
        ),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    updateDocumentWhiteboardStrokes: (docId, strokes) => {
      set((s) => ({
        documents: s.documents.map((d) =>
          d.id === docId
            ? {
                ...d,
                whiteboard: {
                  ...(d.whiteboard ?? { elements: [] }),
                  strokes,
                },
                updatedAt: Date.now(),
              }
            : d
        ),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    addStickyNote: (content = '', color = 'yellow', extra) => {
      const existing = get().stickyNotes;
      if (extra?.id && existing.some((n) => n.id === extra.id)) {
        get().updateStickyNote(extra.id, {
          content,
          color,
          title: extra.title,
        });
        return extra.id;
      }
      get().unlockAchievement('ach_sticky_create');
      const id = extra?.id || createId();
      const now = Date.now();
      const maxZ = existing.reduce((m, n) => Math.max(m, n.zIndex ?? 1), 1);
      const note: StickyNote = {
        id,
        content,
        color,
        pinned: false,
        zIndex: maxZ + 1,
        createdAt: now,
        updatedAt: now,
        ...extra,
      };
      set((s) => ({ ...pushWorkspaceUndo(s), stickyNotes: [note, ...s.stickyNotes], saveStatus: 'saving' }));
      scheduleSave(get().persist);
      return id;
    },

    updateStickyNote: (id, patch) => {
      set((s) => ({
        stickyNotes: s.stickyNotes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    deleteStickyNote: (id) => {
      set((s) => ({
        ...pushWorkspaceUndo(s),
        stickyNotes: s.stickyNotes.filter((n) => n.id !== id),
        saveStatus: 'saving',
      }));
      scheduleSave(get().persist);
    },

    updateNodes: (nodes, recordHistory = true) => commitDocNodes(nodes, recordHistory),

    updateNodeContent: (nodeId, content) => {
      const doc = getActiveDoc();
      if (!doc) return;
      const next = updateNodeInTree(doc.nodes, nodeId, (n) => ({ ...n, content }));
      commitDocNodes(next, false);
    },

    updateNodePatch: (nodeId, patch) => {
      const doc = getActiveDoc();
      if (!doc) return;
      const next = updateNodeInTree(doc.nodes, nodeId, (n) => ({ ...n, ...patch }));
      commitDocNodes(next, true);
    },

    insertSiblingAfter: (nodeId, initialContent = '') => {
      const doc = getActiveDoc();
      if (!doc) return null;
      const newNode = createNode(initialContent);
      const next = mutateTree(doc.nodes, (draft) => {
        const loc = findNodeLocation(draft, nodeId);
        if (!loc) return;
        if (!loc.node.collapsed && loc.node.children.length > 0 && initialContent === '') {
          loc.node.children.unshift(newNode);
        } else {
          loc.list.splice(loc.index + 1, 0, newNode);
        }
      });
      commitDocNodes(next, true);
      set({ focusedNodeId: newNode.id });
      return newNode.id;
    },

    insertChildNode: (parentId, initialContent = '') => {
      const doc = getActiveDoc();
      if (!doc) return null;
      const newNode = createNode(initialContent);
      const next = mutateTree(doc.nodes, (draft) => {
        const loc = findNodeLocation(draft, parentId);
        if (!loc) return;
        loc.node.collapsed = false;
        loc.node.children.push(newNode);
      });
      commitDocNodes(next, true);
      set({ focusedNodeId: newNode.id });
      return newNode.id;
    },

    deleteNode: (nodeId) => {
      const doc = getActiveDoc();
      if (!doc) return null;
      let focusTarget: string | null = null;

      const next = mutateTree(doc.nodes, (draft) => {
        const loc = findNodeLocation(draft, nodeId);
        if (!loc) return;
        if (draft.length === 1 && loc.parent === null && loc.node.children.length === 0) {
          loc.node.content = '';
          loc.node.note = undefined;
          focusTarget = loc.node.id;
          return;
        }
        if (loc.index > 0) {
          let prev = loc.list[loc.index - 1];
          while (!prev.collapsed && prev.children.length > 0) {
            prev = prev.children[prev.children.length - 1];
          }
          focusTarget = prev.id;
        } else if (loc.parent) {
          focusTarget = loc.parent.id;
        } else if (loc.list.length > 1) {
          focusTarget = loc.list[1].id;
        }
        loc.list.splice(loc.index, 1);
      });

      commitDocNodes(next, true);
      if (focusTarget) set({ focusedNodeId: focusTarget });
      return focusTarget;
    },

    indentNode: (nodeId) => {
      const doc = getActiveDoc();
      if (!doc) return;
      const next = mutateTree(doc.nodes, (draft) => {
        const loc = findNodeLocation(draft, nodeId);
        if (!loc || loc.index === 0) return;
        const prevSibling = loc.list[loc.index - 1];
        const [removed] = loc.list.splice(loc.index, 1);
        prevSibling.collapsed = false;
        prevSibling.children.push(removed);
      });
      commitDocNodes(next, true);
    },

    outdentNode: (nodeId) => {
      const doc = getActiveDoc();
      if (!doc) return;
      const { zoomNodeId } = get();
      const next = mutateTree(doc.nodes, (draft) => {
        const loc = findNodeLocation(draft, nodeId);
        if (!loc || !loc.parent) return;
        if (zoomNodeId && loc.parent.id === zoomNodeId) return;
        const parentLoc = findNodeLocation(draft, loc.parent.id);
        if (!parentLoc) return;
        const [removed] = loc.list.splice(loc.index, 1);
        parentLoc.list.splice(parentLoc.index + 1, 0, removed);
      });
      commitDocNodes(next, true);
    },

    moveNodeVertical: (nodeId, direction) => {
      const doc = getActiveDoc();
      if (!doc) return;
      const next = mutateTree(doc.nodes, (draft) => {
        const loc = findNodeLocation(draft, nodeId);
        if (!loc) return;
        const targetIndex = direction === 'up' ? loc.index - 1 : loc.index + 1;
        if (targetIndex < 0 || targetIndex >= loc.list.length) return;
        const [removed] = loc.list.splice(loc.index, 1);
        loc.list.splice(targetIndex, 0, removed);
      });
      commitDocNodes(next, true);
    },

    moveNodeByDrag: (sourceId, targetId, position) => {
      if (sourceId === targetId) return;
      const doc = getActiveDoc();
      if (!doc) return;
      const next = mutateTree(doc.nodes, (draft) => {
        const srcLoc = findNodeLocation(draft, sourceId);
        if (!srcLoc) return;
        if (isDescendant(srcLoc.node, targetId)) return;

        const [moved] = srcLoc.list.splice(srcLoc.index, 1);
        const dstLoc = findNodeLocation(draft, targetId);
        if (!dstLoc) return;

        if (position === 'inside') {
          dstLoc.node.collapsed = false;
          dstLoc.node.children.unshift(moved);
        } else if (position === 'before') {
          dstLoc.list.splice(dstLoc.index, 0, moved);
        } else {
          dstLoc.list.splice(dstLoc.index + 1, 0, moved);
        }
      });
      commitDocNodes(next, true);
    },

    updateNodeOffset: (nodeId, dx, dy) => {
      const doc = getActiveDoc();
      if (!doc) return;
      const next = updateNodeInTree(doc.nodes, nodeId, (n) => ({
        ...n,
        mindMapOffset: { dx, dy },
      }));
      commitDocNodes(next, false);
    },

    resetMindMapOffsets: () => {
      const doc = getActiveDoc();
      if (!doc) return;
      const clearAll = (list: OutlineNode[]): OutlineNode[] =>
        list.map((n) => ({
          ...n,
          mindMapOffset: undefined,
          children: clearAll(n.children),
        }));
      commitDocNodes(clearAll(doc.nodes), true);
    },

    tidyActiveDocument: () => {
      const doc = getActiveDoc();
      if (!doc) return;
      commitDocNodes(tidyOutlineNodes(doc.nodes), true);
    },

    batchUpdateNodes: (ids, patch) => {
      const doc = getActiveDoc();
      if (!doc || ids.length === 0) return;
      const idSet = new Set(ids);
      const walk = (list: OutlineNode[]): OutlineNode[] =>
        list.map((n) => ({
          ...(idSet.has(n.id) ? { ...n, ...patch, updatedAt: Date.now() } : n),
          children: walk(n.children),
        }));
      commitDocNodes(walk(doc.nodes), true);
    },

    batchDeleteNodes: (ids) => {
      const doc = getActiveDoc();
      if (!doc || ids.length === 0) return;
      const idSet = new Set(ids);
      const filterTree = (list: OutlineNode[]): OutlineNode[] =>
        list
          .filter((n) => !idSet.has(n.id))
          .map((n) => ({ ...n, children: filterTree(n.children) }));
      const next = filterTree(doc.nodes);
      commitDocNodes(next.length > 0 ? next : [createNode('')], true);
      set({ selectedNodeIds: [] });
    },

    toggleCollapseAll: (collapsed) => {
      const doc = getActiveDoc();
      if (!doc) return;
      commitDocNodes(setAllCollapsed(doc.nodes, collapsed), true);
    },

    undo: () => {
      const state = get();
      if (state.undoStack.length === 0) return;
      get().unlockAchievement('ach_undo_master');
      const last = state.undoStack[state.undoStack.length - 1];
      if (last.kind === 'settings') {
        set({
          settings: last.settings,
          theme: last.theme,
          undoStack: state.undoStack.slice(0, -1),
          redoStack: [
            ...state.redoStack,
            {
              kind: 'settings',
              settings: JSON.parse(JSON.stringify(state.settings)),
              theme: state.theme,
            },
          ],
          saveStatus: 'saving',
        });
        applyThemeDom(last.theme);
        scheduleSave(get().persist);
        return;
      }
      if (last.kind === 'workspace') {
        set({
          folders: last.folders,
          documents: last.documents,
          stickyNotes: last.stickyNotes,
          categories: last.categories,
          kanbanColumns: last.kanbanColumns,
          undoStack: state.undoStack.slice(0, -1),
          redoStack: [...state.redoStack, snapshotWorkspace(state)],
          saveStatus: 'saving',
        });
        scheduleSave(get().persist);
        return;
      }
      const targetDoc = state.documents.find((d) => d.id === last.docId);
      if (!targetDoc) {
        set({ undoStack: state.undoStack.slice(0, -1) });
        return;
      }
      const documents = state.documents.map((d) =>
        d.id === targetDoc.id ? { ...d, nodes: last.nodes, updatedAt: Date.now() } : d
      );
      set({
        documents,
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, { kind: 'doc-nodes', docId: targetDoc.id, nodes: cloneTree(targetDoc.nodes) }],
        saveStatus: 'saving',
      });
      scheduleSave(get().persist);
    },

    redo: () => {
      const state = get();
      if (state.redoStack.length === 0) return;
      const nextEntry = state.redoStack[state.redoStack.length - 1];
      if (nextEntry.kind === 'settings') {
        set({
          settings: nextEntry.settings,
          theme: nextEntry.theme,
          redoStack: state.redoStack.slice(0, -1),
          undoStack: [
            ...state.undoStack,
            {
              kind: 'settings',
              settings: JSON.parse(JSON.stringify(state.settings)),
              theme: state.theme,
            },
          ],
          saveStatus: 'saving',
        });
        applyThemeDom(nextEntry.theme);
        scheduleSave(get().persist);
        return;
      }
      if (nextEntry.kind === 'workspace') {
        set({
          folders: nextEntry.folders,
          documents: nextEntry.documents,
          stickyNotes: nextEntry.stickyNotes,
          categories: nextEntry.categories,
          kanbanColumns: nextEntry.kanbanColumns,
          redoStack: state.redoStack.slice(0, -1),
          undoStack: [...state.undoStack, snapshotWorkspace(state)],
          saveStatus: 'saving',
        });
        scheduleSave(get().persist);
        return;
      }
      const targetDoc = state.documents.find((d) => d.id === nextEntry.docId);
      if (!targetDoc) {
        set({ redoStack: state.redoStack.slice(0, -1) });
        return;
      }
      const documents = state.documents.map((d) =>
        d.id === targetDoc.id ? { ...d, nodes: nextEntry.nodes, updatedAt: Date.now() } : d
      );
      set({
        documents,
        redoStack: state.redoStack.slice(0, -1),
        undoStack: [...state.undoStack, { kind: 'doc-nodes', docId: targetDoc.id, nodes: cloneTree(targetDoc.nodes) }],
        saveStatus: 'saving',
      });
      scheduleSave(get().persist);
    },
  };
});
