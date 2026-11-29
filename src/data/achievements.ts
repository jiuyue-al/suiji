export type AchievementRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type AchievementCategory = 'writing' | 'views' | 'craft' | 'secret' | 'platinum';

export type AchievementIconKey =
  | 'sparkles'
  | 'file-plus'
  | 'files'
  | 'trees'
  | 'library'
  | 'git-branch'
  | 'feather'
  | 'star'
  | 'folder-plus'
  | 'undo'
  | 'network'
  | 'columns'
  | 'pen-tool'
  | 'kanban'
  | 'sticky-note'
  | 'pin'
  | 'orbit'
  | 'layout-template'
  | 'presentation'
  | 'moon'
  | 'sun'
  | 'palette'
  | 'search'
  | 'clover'
  | 'share'
  | 'settings'
  | 'user'
  | 'panel-right'
  | 'compass'
  | 'soup'
  | 'heart'
  | 'key'
  | 'mountain'
  | 'ferris'
  | 'disc'
  | 'headphones'
  | 'crown';

export interface AchievementDef {
  id: string;
  index: number;
  title: string;
  description: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  iconKey: AchievementIconKey;
  secret?: boolean;
  copyText?: string;
}

export const TOTAL_ACHIEVEMENTS = 37;
export const SECRET_ZHUYIN_CODE = 'ㄌㄧㄠˋ ㄩˋ ㄊㄧㄥˊ ㄨㄛˇ ㄞˋ ㄋㄧˇ';

export const ACHIEVEMENTS: AchievementDef[] = [
  // 篇章一：笔耕与灵感 (1 - 10)
  {
    id: 'ach_first_open',
    index: 1,
    title: '初见随记',
    description: '首次踏入属于你的本地知识空间',
    category: 'writing',
    rarity: 'common',
    iconKey: 'sparkles',
  },
  {
    id: 'ach_first_doc',
    index: 2,
    title: '第一页篇章',
    description: '新建一篇大纲笔记文档',
    category: 'writing',
    rarity: 'common',
    iconKey: 'file-plus',
  },
  {
    id: 'ach_docs_10',
    index: 3,
    title: '十篇成册',
    description: '工作区累计拥有 10 篇笔记文档',
    category: 'writing',
    rarity: 'common',
    iconKey: 'files',
  },
  {
    id: 'ach_docs_50',
    index: 4,
    title: '知识森林',
    description: '工作区累计拥有 50 篇笔记文档',
    category: 'writing',
    rarity: 'rare',
    iconKey: 'trees',
  },
  {
    id: 'ach_docs_100',
    index: 5,
    title: '百卷藏书阁',
    description: '工作区累计拥有 100 篇以上笔记文档',
    category: 'writing',
    rarity: 'epic',
    iconKey: 'library',
  },
  {
    id: 'ach_deep_tree',
    index: 6,
    title: '逻辑建筑师',
    description: '在文档中构建达到 3 层以上的嵌套大纲',
    category: 'writing',
    rarity: 'common',
    iconKey: 'git-branch',
  },
  {
    id: 'ach_words_500',
    index: 7,
    title: '思如泉涌',
    description: '打开或撰写一篇超过 500 字的深度文档',
    category: 'writing',
    rarity: 'rare',
    iconKey: 'feather',
  },
  {
    id: 'ach_star_doc',
    index: 8,
    title: '心头挚爱',
    description: '为任意一篇重要文档点亮星标收藏',
    category: 'writing',
    rarity: 'common',
    iconKey: 'star',
  },
  {
    id: 'ach_folder_create',
    index: 9,
    title: '井井有条',
    description: '新建一个文件夹归纳知识脉络',
    category: 'writing',
    rarity: 'common',
    iconKey: 'folder-plus',
  },
  {
    id: 'ach_undo_master',
    index: 10,
    title: '时光倒流',
    description: '使用撤销功能回溯一次编辑历史',
    category: 'writing',
    rarity: 'common',
    iconKey: 'undo',
  },

  // 篇章二：多维视界 (11 - 19)
  {
    id: 'ach_view_mindmap',
    index: 11,
    title: '思维脉络',
    description: '将大纲一键切换为思维导图视图',
    category: 'views',
    rarity: 'common',
    iconKey: 'network',
  },
  {
    id: 'ach_view_split',
    index: 12,
    title: '双屏协奏',
    description: '开启左大纲、右导图的实时分屏视图',
    category: 'views',
    rarity: 'rare',
    iconKey: 'columns',
  },
  {
    id: 'ach_view_whiteboard',
    index: 13,
    title: '手账画师',
    description: '进入美学手账自由画板创作',
    category: 'views',
    rarity: 'rare',
    iconKey: 'pen-tool',
  },
  {
    id: 'ach_view_kanban',
    index: 14,
    title: '排期指挥官',
    description: '打开项目看板、时间轴与排期日历',
    category: 'views',
    rarity: 'common',
    iconKey: 'kanban',
  },
  {
    id: 'ach_view_notes',
    index: 15,
    title: '灵感墙面',
    description: '进入手账便利贴速记墙',
    category: 'views',
    rarity: 'common',
    iconKey: 'sticky-note',
  },
  {
    id: 'ach_sticky_create',
    index: 16,
    title: '随手一贴',
    description: '贴上一张新的灵感速记便利贴',
    category: 'views',
    rarity: 'common',
    iconKey: 'pin',
  },
  {
    id: 'ach_view_graph',
    index: 17,
    title: '星系观测员',
    description: '打开页面知识关系图谱俯瞰连接',
    category: 'views',
    rarity: 'rare',
    iconKey: 'orbit',
  },
  {
    id: 'ach_view_templates',
    index: 18,
    title: '灵感模版师',
    description: '探索模板中心获取创作结构',
    category: 'views',
    rarity: 'common',
    iconKey: 'layout-template',
  },
  {
    id: 'ach_presentation',
    index: 19,
    title: '沉浸演说家',
    description: '开启全屏沉浸演示模式',
    category: 'views',
    rarity: 'rare',
    iconKey: 'presentation',
  },

  // 篇章三：极客与美学 (20 - 28)
  {
    id: 'ach_dark_mode',
    index: 20,
    title: '暗夜行者',
    description: '切换至静谧护眼的暗色模式',
    category: 'craft',
    rarity: 'common',
    iconKey: 'moon',
  },
  {
    id: 'ach_light_mode',
    index: 21,
    title: '晨光白纸',
    description: '切换至清爽通透的浅色模式',
    category: 'craft',
    rarity: 'common',
    iconKey: 'sun',
  },
  {
    id: 'ach_theme_custom',
    index: 22,
    title: '莫兰迪调色师',
    description: '自定义主题色卡或界面纸张底色',
    category: 'craft',
    rarity: 'rare',
    iconKey: 'palette',
  },
  {
    id: 'ach_command_k',
    index: 23,
    title: '光速检索',
    description: '呼出全局快速搜索面板 (Ctrl+K)',
    category: 'craft',
    rarity: 'common',
    iconKey: 'search',
  },
  {
    id: 'ach_ai_open',
    index: 24,
    title: '智脑同行',
    description: '开启 AI 智能助手或 AI 创作工作台',
    category: 'craft',
    rarity: 'rare',
    iconKey: 'clover',
  },
  {
    id: 'ach_share_or_export',
    index: 25,
    title: '知识传递',
    description: '使用分享或导出功能输出作品',
    category: 'craft',
    rarity: 'common',
    iconKey: 'share',
  },
  {
    id: 'ach_settings_open',
    index: 26,
    title: '器物打磨',
    description: '打开偏好设置定制顺手工作流',
    category: 'craft',
    rarity: 'common',
    iconKey: 'settings',
  },
  {
    id: 'ach_about_jiuyue',
    index: 27,
    title: '遇见九月',
    description: '打开「关于随记」，认识开发者九月',
    category: 'craft',
    rarity: 'rare',
    iconKey: 'user',
  },
  {
    id: 'ach_side_preview',
    index: 28,
    title: '一瞥惊鸿',
    description: '使用右侧分栏预览抽屉查阅文档',
    category: 'craft',
    rarity: 'common',
    iconKey: 'panel-right',
  },

  // 篇章四：隐藏彩蛋与黑胶秘宝 (29 - 36)
  {
    id: 'ach_egg_1',
    index: 29,
    title: '星图捕手',
    description: '连点随记图标，发现第一重星图彩蛋',
    category: 'secret',
    rarity: 'rare',
    iconKey: 'compass',
    secret: true,
  },
  {
    id: 'ach_egg_2_soba',
    index: 30,
    title: '永远吃不完的荞麦面',
    description: '许下愿望：「我希望我的荞麦面永远吃不完。」',
    category: 'secret',
    rarity: 'epic',
    iconKey: 'soup',
    secret: true,
  },
  {
    id: 'ach_egg_3_zhuyin',
    index: 31,
    title: '藏在注音里的心事',
    description: 'ㄌㄧㄠˋ ㄩˋ ㄊㄧㄥˊ ㄨㄛˇ ㄞˋ ㄋㄧˇ（点击或长按复制）',
    category: 'secret',
    rarity: 'epic',
    iconKey: 'heart',
    secret: true,
    copyText: SECRET_ZHUYIN_CODE,
  },
  {
    id: 'ach_secret_code',
    index: 32,
    title: '密语破译者',
    description: '输入神秘注音代码，解锁典藏黑胶唱片机',
    category: 'secret',
    rarity: 'legendary',
    iconKey: 'key',
    secret: true,
  },
  {
    id: 'ach_play_cd_a',
    index: 33,
    title: '山海落日情书',
    description: '播放黑胶《送给阿落的情书 · 山海版》',
    category: 'secret',
    rarity: 'epic',
    iconKey: 'mountain',
    secret: true,
  },
  {
    id: 'ach_play_cd_b',
    index: 34,
    title: '摩天轮的约定',
    description: '播放黑胶《送给阿落的情书 · 摩天轮版》',
    category: 'secret',
    rarity: 'epic',
    iconKey: 'ferris',
    secret: true,
  },
  {
    id: 'ach_play_cd_c',
    index: 35,
    title: '纯白毛衣与最单纯的爱',
    description: '播放专属生成艺术彩胶《白色毛衣》',
    category: 'secret',
    rarity: 'legendary',
    iconKey: 'disc',
    secret: true,
  },
  {
    id: 'ach_listen_full',
    index: 36,
    title: '静静的夜晚',
    description: '沉浸聆听典藏 CD 旋律超过 15 秒',
    category: 'secret',
    rarity: 'epic',
    iconKey: 'headphones',
    secret: true,
  },

  // 篇章五：白金全成就终章 (37)
  {
    id: 'ach_platinum_37',
    index: 37,
    title: '37℃ 恒温的热爱',
    description: '全部 37 项成就圆满达成 · 愿《白色毛衣》的旋律永远奏响',
    category: 'platinum',
    rarity: 'legendary',
    iconKey: 'crown',
    secret: false,
  },
];

export function isMatchingSecretCode(input: string): boolean {
  const clean = (s: string) => s.replace(/\s+/g, '').trim();
  return clean(input) === clean(SECRET_ZHUYIN_CODE);
}

let audioCtx: AudioContext | null = null;

export function playAchievementChime(rarity: AchievementRarity = 'common'): void {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    const now = audioCtx.currentTime;
    const notes =
      rarity === 'legendary'
        ? [587.33, 739.99, 880.0, 1174.66]
        : rarity === 'epic'
        ? [523.25, 659.25, 783.99, 1046.5]
        : [587.33, 880.0];

    notes.forEach((freq, idx) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = rarity === 'legendary' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.075, now + idx * 0.085 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.5);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.54);
    });
  } catch {
    // ignore audio block
  }
}
