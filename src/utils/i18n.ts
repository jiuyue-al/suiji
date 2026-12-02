import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { AppLanguage } from '../types';

export interface LanguageOption {
  id: AppLanguage;
  label: string;
  sublabel: string;
  sample: string;
}

export const APP_LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    id: 'zh-CN',
    label: '简体中文',
    sublabel: 'Simplified Chinese',
    sample: '大纲 · 导图',
  },
  {
    id: 'zh-TW',
    label: '繁體中文',
    sublabel: 'Traditional Chinese',
    sample: '大綱 · 心智圖',
  },
  {
    id: 'en',
    label: 'English',
    sublabel: 'Full English UI',
    sample: 'Outline · Map',
  },
  {
    id: 'zh-EN',
    label: '中英混合',
    sublabel: 'CN / EN Mixed',
    sample: 'Outline 大纲',
  },
];

const DICT = {
  // Common
  'common.skip': { 'zh-CN': '跳过引导', 'zh-TW': '略過引導', en: 'Skip', 'zh-EN': 'Skip 跳过' },
  'common.prev': { 'zh-CN': '上一步', 'zh-TW': '上一步', en: 'Back', 'zh-EN': 'Back 上一步' },
  'common.next': { 'zh-CN': '下一步', 'zh-TW': '下一步', en: 'Next', 'zh-EN': 'Next 下一步' },
  'common.done': { 'zh-CN': '完成指引', 'zh-TW': '完成指引', en: 'Finish', 'zh-EN': 'Done 完成' },
  'common.startDirect': { 'zh-CN': '直接开始', 'zh-TW': '直接開始', en: 'Start Now', 'zh-EN': 'Start 直接开始' },
  'common.startTour': {
    'zh-CN': '启动实景操作指引',
    'zh-TW': '啟動實景操作指引',
    en: 'Start Interactive Tour',
    'zh-EN': 'Start 实景指引',
  },

  // Language section
  'lang.title': { 'zh-CN': '界面语言', 'zh-TW': '介面語言', en: 'Interface Language', 'zh-EN': 'Language 界面语言' },
  'lang.desc': {
    'zh-CN': '支持简体中文、繁体中文、英文及中英混合风格，切换后立即生效',
    'zh-TW': '支援簡體中文、繁體中文、英文及中英混合風格，切換後立即生效',
    en: 'Switch between Simplified Chinese, Traditional Chinese, English, or CN/EN Mixed instantly',
    'zh-EN': '支持简体 / 繁體 / English / 中英混合，Switch 即刻生效',
  },

  // TopBar view modes & actions
  'view.outline': { 'zh-CN': '大纲', 'zh-TW': '大綱', en: 'Outline', 'zh-EN': 'Outline 大纲' },
  'view.split': { 'zh-CN': '实时分屏', 'zh-TW': '即時分屏', en: 'Split View', 'zh-EN': 'Split 分屏' },
  'view.splitShort': { 'zh-CN': '分屏', 'zh-TW': '分屏', en: 'Split', 'zh-EN': 'Split' },
  'view.mindmap': { 'zh-CN': '思维导图', 'zh-TW': '心智圖', en: 'Mind Map', 'zh-EN': 'MindMap 导图' },
  'view.mindmapShort': { 'zh-CN': '导图', 'zh-TW': '心智圖', en: 'Map', 'zh-EN': 'Map' },
  'view.whiteboard': { 'zh-CN': '自由画板', 'zh-TW': '自由畫板', en: 'Canvas', 'zh-EN': 'Canvas 画板' },
  'view.whiteboardShort': { 'zh-CN': '画板', 'zh-TW': '畫板', en: 'Canvas', 'zh-EN': 'Canvas' },
  'topbar.ai': { 'zh-CN': 'AI 助手', 'zh-TW': 'AI 助手', en: 'AI Copilot', 'zh-EN': 'AI 助手' },
  'topbar.settings': { 'zh-CN': '偏好设置 (Ctrl+,)', 'zh-TW': '偏好設定 (Ctrl+,)', en: 'Preferences (Ctrl+,)', 'zh-EN': 'Settings 设置 (Ctrl+,)' },
  'topbar.theme': { 'zh-CN': '切换明暗主题', 'zh-TW': '切換明暗主題', en: 'Toggle Theme', 'zh-EN': 'Theme 切换明暗' },

  // Settings tabs
  'settings.tab.mobile': { 'zh-CN': '手机与触控', 'zh-TW': '手機與觸控', en: 'Mobile & Touch', 'zh-EN': 'Mobile 触控' },
  'settings.tab.tablet': { 'zh-CN': '平板与触控', 'zh-TW': '平板與觸控', en: 'Tablet & Touch', 'zh-EN': 'Tablet 触控' },
  'settings.tab.editor': { 'zh-CN': '编辑器与排版', 'zh-TW': '編輯器與排版', en: 'Editor & Layout', 'zh-EN': 'Editor 排版' },
  'settings.tab.mindmap': { 'zh-CN': '思维导图', 'zh-TW': '心智圖', en: 'Mind Map', 'zh-EN': 'MindMap 导图' },
  'settings.tab.appearance': { 'zh-CN': '外观与主题', 'zh-TW': '外觀與主題', en: 'Appearance', 'zh-EN': 'Theme 外观' },
  'settings.tab.shortcuts': { 'zh-CN': '快捷键设置', 'zh-TW': '快捷鍵設定', en: 'Shortcuts', 'zh-EN': 'Shortcuts 快捷键' },
  'settings.tab.ai': { 'zh-CN': 'AI 模型与 API', 'zh-TW': 'AI 模型與 API', en: 'AI & API', 'zh-EN': 'AI & API' },
  'settings.tab.achievements': { 'zh-CN': '成就与典藏', 'zh-TW': '成就與典藏', en: 'Achievements', 'zh-EN': 'Badges 成就' },
  'settings.tab.data': { 'zh-CN': '数据与更新', 'zh-TW': '資料與更新', en: 'Data & Updates', 'zh-EN': 'Data 数据与更新' },
  'settings.tab.feedback': { 'zh-CN': '反馈与支持', 'zh-TW': '回饋與支援', en: 'Feedback', 'zh-EN': 'Feedback 反馈' },
  'settings.tab.about': { 'zh-CN': '关于随记', 'zh-TW': '關於隨記', en: 'About Suiji', 'zh-EN': 'About 关于随记' },

  // Onboarding steps
  'onboarding.s0.title': {
    'zh-CN': '选择语言并跟着做 3 步，30 秒上手「随记」',
    'zh-TW': '選擇語言並跟著做 3 步，30 秒上手「隨記」',
    en: 'Pick a Language & Try 3 Quick Actions',
    'zh-EN': '选择 Language 并演练 3 步，30 秒上手',
  },
  'onboarding.s0.sub': {
    'zh-CN': '先选你顺手的语言，再直接动手试一试核心操作',
    'zh-TW': '先選你順手的語言，再直接動手試一試核心操作',
    en: 'Choose your UI language, then practice core workflows right here',
    'zh-EN': '先选顺手的 Language，再直接试一试核心操作',
  },
  'onboarding.s1.title': {
    'zh-CN': '外观与美学配色偏好',
    'zh-TW': '外觀與美學配色偏好',
    en: 'Theme & Aesthetic Palette',
    'zh-EN': 'Theme 外观与美学配色',
  },
  'onboarding.s1.sub': {
    'zh-CN': '挑选最顺眼的明暗模式与全局视觉配色，实时生效',
    'zh-TW': '挑選最順眼的明暗模式與全域視覺配色，即時生效',
    en: 'Pick light/dark mode and global palette with live preview',
    'zh-EN': '挑选明暗 Mode 与全局色卡，实时生效',
  },
  'onboarding.s2.title': {
    'zh-CN': '写作纸张与默认视图',
    'zh-TW': '寫作紙張與預設檢視',
    en: 'Paper Texture & Default View',
    'zh-EN': 'Paper 纸张与默认 View',
  },
  'onboarding.s2.sub': {
    'zh-CN': '设定纸张质感、字体与你最习惯的思考视图',
    'zh-TW': '設定紙張質感、字體與你最習慣的思考檢視',
    en: 'Configure writing paper, typography, and preferred workspace view',
    'zh-EN': '设定纸张质感、Font 字体与默认视图',
  },
  'onboarding.s3.title': {
    'zh-CN': '备份、更新与实景操作指引',
    'zh-TW': '備份、更新與實景操作指引',
    en: 'Backup, Updates & Live Tour',
    'zh-EN': 'Backup 备份与实景指引',
  },
  'onboarding.s3.sub': {
    'zh-CN': '了解本地数据备份与更新方式，开启真实界面高亮引导',
    'zh-TW': '了解本機資料備份與更新方式，開啟真實介面高亮引導',
    en: 'Learn local backup & updates, then launch the interactive spotlight tour',
    'zh-EN': '了解本地 Backup 与更新，开启真实界面高亮 Tour',
  },
  'onboarding.practiceBanner': {
    'zh-CN': '互动演练：完成以下 3 个小动作，马上掌握随记核心操作',
    'zh-TW': '互動演練：完成以下 3 個小動作，馬上掌握隨記核心操作',
    en: 'Hands-on Practice: Try these 3 quick actions to get started',
    'zh-EN': 'Practice 互动演练：完成 3 个小动作，快速上手',
  },
  'onboarding.practice1': {
    'zh-CN': '试一试大纲层级（点按钮或按 Tab / Enter）',
    'zh-TW': '試一試大綱層級（點按鈕或按 Tab / Enter）',
    en: 'Try Outline Hierarchy (click buttons or press Tab / Enter)',
    'zh-EN': '试一试 Outline 层级（点按钮或按 Tab / Enter）',
  },
  'onboarding.practice2': {
    'zh-CN': '试一试一份内容秒切多种视角',
    'zh-TW': '試一試一份內容秒切多種視角',
    en: 'Switch Views Instantly on the Same Note',
    'zh-EN': '试一试一键 Switch 多种视图',
  },
  'onboarding.practice3': {
    'zh-CN': '记住 4 个高频效率快捷键',
    'zh-TW': '記住 4 個高頻效率快捷鍵',
    en: '4 Essential Productivity Shortcuts',
    'zh-EN': '记住 4 个高频 Shortcuts 快捷键',
  },
  'onboarding.outdent': { 'zh-CN': '升级', 'zh-TW': '升級', en: 'Outdent', 'zh-EN': 'Outdent 升级' },
  'onboarding.indent': { 'zh-CN': '缩进', 'zh-TW': '縮排', en: 'Indent', 'zh-EN': 'Indent 缩进' },
  'onboarding.newItem': { 'zh-CN': '新建', 'zh-TW': '新增', en: 'Add', 'zh-EN': '+ 新建' },
  'onboarding.gotIt': { 'zh-CN': '我记住了', 'zh-TW': '我記住了', en: 'Got it', 'zh-EN': 'Got it 记住了' },
  'onboarding.remembered': { 'zh-CN': '已记住', 'zh-TW': '已記住', en: 'Done', 'zh-EN': 'Done 已记住' },

  // Tour overlay
  'tour.badge': {
    'zh-CN': '互动实景指引',
    'zh-TW': '互動實景指引',
    en: 'Interactive Tour',
    'zh-EN': 'Live Tour 实景指引',
  },
} as const;

export type I18nKey = keyof typeof DICT;

export function translate(lang: AppLanguage | undefined, key: I18nKey): string {
  const safeLang: AppLanguage = lang ?? 'zh-CN';
  const entry = DICT[key];
  return entry[safeLang] ?? entry['zh-CN'];
}

export function useI18n() {
  const lang = useWorkspaceStore((s) => s.settings.language ?? 'zh-CN');
  const updateSettings = useWorkspaceStore((s) => s.updateSettings);

  return {
    lang,
    setLang: (next: AppLanguage) => updateSettings({ language: next }),
    t: (key: I18nKey) => translate(lang, key),
  };
}
