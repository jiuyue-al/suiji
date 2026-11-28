import { OutlineNode, TagColor } from '../types';
import { createNode } from '../utils/tree';

import { BlockBgColor } from '../types';

type SecItem = string | { t: string; kids: string[] };

/** Compact builder: a coloured heading block with simple / nested bullet children */
const sec = (title: string, blockBg: BlockBgColor, items: SecItem[], extra: Partial<OutlineNode> = {}): OutlineNode =>
  createNode(title, {
    heading: 2,
    blockBg,
    ...extra,
    children: items.map((i) =>
      typeof i === 'string' ? createNode(i) : createNode(i.t, { children: i.kids.map((k) => createNode(k)) })
    ),
  });

export interface DocumentTemplate {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  accent: string;
  colorTag: TagColor;
  emoji?: string;
  buildNodes: () => OutlineNode[];
}

export const DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  {
    id: 'story-worldbuilding',
    title: '剧本与故事世界观（含内嵌导图）',
    subtitle: '彩色折叠块 + 人物小传 + 设定内嵌导图 + 剧情大纲',
    category: '内容创作',
    accent: 'from-amber-400 to-orange-500',
    colorTag: 'yellow',
    buildNodes: () => [
      createNode('参考与视觉情绪板', {
        heading: 2,
        blockBg: 'yellow',
        note: '在这里粘贴参考截图、B站拉片链接或氛围关键词',
        children: [
          createNode('镜头语言参考：强对比光影、手持跟拍'),
          createNode('色调与配乐氛围：冷调蓝灰 + 极简钢琴'),
        ],
      }),
      createNode('核心想法与主题', {
        heading: 2,
        blockBg: 'purple',
        children: [
          createNode('一句话 Logline：当某件事发生，主角被迫踏上不可回头的旅程'),
        ],
      }),
      createNode('人物小传', {
        heading: 2,
        blockBg: 'green',
        children: [
          createNode('主角 A：性格底色、核心执念与成长弧光'),
          createNode('关键配角 B：与主角的镜像关系'),
        ],
      }),
      createNode('世界观设定（已开启内嵌思维导图）', {
        heading: 2,
        blockBg: 'gray',
        embedMindMap: true,
        children: [
          createNode('核心规则与触发条件'),
          createNode('关键反转', {
            children: [
              createNode('表层目标：逃离困境'),
              createNode('深层真相：自我救赎'),
            ],
          }),
        ],
      }),
      createNode('分幕大纲', {
        heading: 2,
        blockBg: 'pink',
        children: [
          createNode('第一幕：开场钩子与日常打破'),
          createNode('第二幕：冲突升级与灵魂黑夜'),
          createNode('第三幕：高潮抉择与余韵收尾'),
        ],
      }),
    ],
  },
  {
    id: 'video-script',
    title: '短视频选题与分镜脚本',
    subtitle: '黄金 3 秒钩子 + 分镜表 + 剪辑/配乐提示',
    category: '视频制作',
    accent: 'from-blue-500 to-indigo-600',
    colorTag: 'blue',
    buildNodes: () => [
      createNode('选题定位与受众 #选题', {
        heading: 2,
        blockBg: 'blue',
        children: [
          createNode('核心痛点 / 情绪价值：'),
          createNode('预期标题备选（3 个）：'),
        ],
      }),
      createNode('脚本结构', {
        heading: 2,
        blockBg: 'yellow',
        children: [
          createNode('0-3s 黄金开头：直接抛出反常识结论或强视觉画面'),
          createNode('3-45s 核心展开：分 3 个节奏点推进'),
          createNode('结尾 CTA：留一个值得评论区讨论的问题'),
        ],
      }),
      createNode('拍摄与后期清单', {
        heading: 2,
        blockBg: 'green',
        children: [
          createNode('B-roll 画面素材准备'),
          createNode('AE 动效 / 调色风格预设'),
          createNode('BGM 节奏点卡点标记'),
        ],
      }),
    ],
  },
  {
    id: 'film-breakdown',
    title: '拉片与视觉拆解笔记',
    subtitle: '镜头拆解 + 剪辑节奏 + 构图与布光分析',
    category: '学习笔记',
    accent: 'from-emerald-500 to-teal-600',
    colorTag: 'green',
    buildNodes: () => [
      createNode('影片基本信息', {
        heading: 2,
        blockBg: 'gray',
        children: [
          createNode('片名 / 导演 / 年份：'),
          createNode('本次拉片重点学习目标：'),
        ],
      }),
      createNode('经典段落逐镜拆解', {
        heading: 2,
        blockBg: 'blue',
        children: [
          createNode('00:00 - 00:30：景别变化与情绪铺垫'),
          createNode('转场技巧与声音先行（J-Cut / L-Cut）'),
        ],
      }),
      createNode('可复用灵感提炼', {
        heading: 2,
        blockBg: 'yellow',
        children: [
          createNode('可直接套用到下个项目的 2 个镜头手法'),
        ],
      }),
    ],
  },
  {
    id: 'weekly-planner',
    title: '一周计划与今日 To-Do',
    subtitle: '三只青蛙核心任务 + 每日复盘清单',
    category: '生活规划',
    accent: 'from-violet-500 to-purple-600',
    colorTag: 'purple',
    buildNodes: () => [
      createNode('本周最重要的 3 件事 #重点', {
        heading: 2,
        blockBg: 'pink',
        children: [
          createNode('核心任务 1：'),
          createNode('核心任务 2：'),
          createNode('核心任务 3：'),
        ],
      }),
      createNode('每日执行清单', {
        heading: 2,
        blockBg: 'blue',
        children: [
          createNode('周一至周三：推进制作与初剪'),
          createNode('周四至周五：细节打磨与发布'),
        ],
      }),
      createNode('周末复盘', {
        heading: 2,
        blockBg: 'green',
        children: [
          createNode('本周做得最好的 1 件事'),
          createNode('下周需要优化的流程'),
        ],
      }),
    ],
  },
  {
    id: 'ai-prompt-vault',
    title: 'AI 提示词与风格配方库',
    subtitle: '整理 MJ / SD / 视频生成提示词与参数',
    category: 'AI 创作',
    accent: 'from-fuchsia-500 to-rose-500',
    colorTag: 'red',
    buildNodes: () => [
      createNode('画面风格配方 #MJ', {
        heading: 2,
        blockBg: 'purple',
        children: [
          createNode('正向提示词模板：'),
          createNode('参数设置：<code>--ar 16:9 --stylize 250</code>'),
        ],
      }),
      createNode('参考样图与微调记录', {
        heading: 2,
        blockBg: 'yellow',
        children: [
          createNode('直接 Ctrl+V 粘贴生成样图到这里对比效果'),
        ],
      }),
    ],
  },
  {
    id: 'meeting-notes',
    title: '高效会议纪要与行动项',
    subtitle: '议题结论 + 责任人 + 截止日期追踪',
    category: '工作协作',
    accent: 'from-slate-600 to-slate-800',
    colorTag: 'gray',
    buildNodes: () => [
      createNode('会议背景与参会人', {
        heading: 2,
        blockBg: 'gray',
        children: [createNode('日期 / 主题：')],
      }),
      createNode('核心讨论与决议', {
        heading: 2,
        blockBg: 'blue',
        children: [createNode('结论 1：'), createNode('结论 2：')],
      }),
      createNode('Action Items（按 Ctrl+Enter 勾选完成）', {
        heading: 2,
        blockBg: 'green',
        children: [createNode('待办 1 — 负责人 / 截止日期')],
      }),
    ],
  },
  {
    id: 'reading-notes',
    title: '读书笔记与金句卡片',
    subtitle: '一句话总结 + 核心观点 + 金句摘抄 + 行动清单',
    category: '学习笔记',
    accent: 'from-sky-500 to-cyan-400',
    colorTag: 'blue',
    emoji: '📚',
    buildNodes: () => [
      sec('书籍信息', 'blue', ['书名 / 作者：', '阅读日期 / 评分：⭐⭐⭐⭐⭐', '一句话总结：']),
      sec('核心观点', 'yellow', [
        { t: '观点 1', kids: ['书中论据：', '我的理解：'] },
        { t: '观点 2', kids: ['书中论据：', '我的理解：'] },
      ]),
      sec('金句摘抄 ✦', 'pink', ['“                      ”  — 第 页']),
      sec('读后行动清单', 'green', ['本周就能做的一件小事：', '长期想改变的习惯：']),
    ],
  },
  {
    id: 'travel-plan',
    title: '旅行行程与预算规划',
    subtitle: '每日路线 + 住宿交通 + 预算 + 打包清单',
    category: '生活规划',
    accent: 'from-orange-400 to-pink-500',
    colorTag: 'orange',
    emoji: '🧳',
    buildNodes: () => [
      sec('行程总览', 'yellow', ['目的地 / 日期：', '同行人：', '总预算：']),
      sec('每日路线', 'blue', [
        { t: 'Day 1', kids: ['上午：', '下午：', '晚上：'] },
        { t: 'Day 2', kids: ['上午：', '下午：', '晚上：'] },
        { t: 'Day 3', kids: ['上午：', '下午：', '晚上：'] },
      ]),
      sec('住宿与交通', 'purple', ['机票 / 高铁：', '酒店 / 民宿：', '当地交通：']),
      sec('打包清单（Ctrl+Enter 勾选）', 'green', ['证件与现金', '充电器 / 转换插头', '常用药品']),
    ],
  },
  {
    id: 'project-retro',
    title: '项目复盘与 OKR',
    subtitle: '目标 + 关键结果 + 做得好 / 待改进 + 下一步',
    category: '工作协作',
    accent: 'from-lime-500 to-emerald-600',
    colorTag: 'green',
    emoji: '🎯',
    buildNodes: () => [
      sec('本期目标 O', 'blue', ['O1：']),
      sec('关键结果 KR', 'green', ['KR1：完成度 %', 'KR2：完成度 %', 'KR3：完成度 %']),
      sec('做得好 ✔', 'yellow', ['亮点 1：', '亮点 2：']),
      sec('待改进 ✘', 'pink', ['问题 1 → 改进方案：', '问题 2 → 改进方案：']),
      sec('下一步行动', 'purple', ['行动 — 负责人 / 截止日期']),
    ],
  },
  {
    id: 'daily-journal',
    title: '每日日记与习惯打卡',
    subtitle: '心情天气 + 三件好事 + 习惯追踪 + 明日计划',
    category: '生活规划',
    accent: 'from-rose-400 to-red-500',
    colorTag: 'red',
    emoji: '🌤️',
    buildNodes: () => [
      sec('今日心情 / 天气', 'pink', ['心情指数 1-10：', '天气：']),
      sec('三件值得感恩的小事', 'yellow', ['1.', '2.', '3.']),
      sec('习惯打卡（Ctrl+Enter 勾选）', 'green', ['早起', '运动 30 分钟', '阅读 20 页', '早睡']),
      sec('日记正文', 'blue', ['今天发生了什么…']),
      sec('明日最重要的一件事', 'purple', ['']),
    ],
  },
  {
    id: 'prd-doc',
    title: '产品需求文档 PRD',
    subtitle: '背景目标 + 用户故事 + 功能清单 + 验收标准',
    category: '工作协作',
    accent: 'from-indigo-500 to-blue-700',
    colorTag: 'blue',
    emoji: '🧩',
    buildNodes: () => [
      sec('背景与目标', 'gray', ['要解决的问题：', '成功指标：']),
      sec('用户故事', 'blue', ['作为 [角色]，我希望 [功能]，以便 [价值]']),
      sec('功能清单（含优先级）', 'green', [
        { t: 'P0 必做', kids: ['功能点 A', '功能点 B'] },
        { t: 'P1 重要', kids: ['功能点 C'] },
        { t: 'P2 可选', kids: ['功能点 D'] },
      ]),
      sec('验收标准', 'yellow', ['场景 → 预期结果']),
      sec('上线节奏与风险', 'pink', ['里程碑：', '风险与预案：']),
    ],
  },
  {
    id: 'content-calendar',
    title: '内容日历（小红书 / 公众号）',
    subtitle: '选题池 + 发布排期 + 数据复盘',
    category: '内容创作',
    accent: 'from-pink-500 to-fuchsia-600',
    colorTag: 'purple',
    emoji: '📅',
    buildNodes: () => [
      sec('本月主题', 'purple', ['主线定位：', '目标数据：']),
      sec('选题池', 'yellow', ['选题 1 — 关键词 / 钩子', '选题 2 — 关键词 / 钩子', '选题 3 — 关键词 / 钩子']),
      sec('发布排期', 'blue', [
        { t: '第 1 周', kids: ['周一：', '周四：'] },
        { t: '第 2 周', kids: ['周一：', '周四：'] },
      ]),
      sec('数据复盘', 'green', ['阅读 / 点赞 / 收藏：', '爆款原因分析：']),
    ],
  },
  {
    id: 'swot-brainstorm',
    title: 'SWOT 分析与头脑风暴',
    subtitle: '优势劣势机会威胁 + 内嵌思维导图发散',
    category: '工作协作',
    accent: 'from-yellow-400 to-amber-500',
    colorTag: 'yellow',
    emoji: '💡',
    buildNodes: () => [
      sec('S 优势', 'green', ['内部资源 / 能力：']),
      sec('W 劣势', 'pink', ['内部短板：']),
      sec('O 机会', 'blue', ['外部趋势 / 窗口：']),
      sec('T 威胁', 'yellow', ['外部风险 / 竞争：']),
      sec('头脑风暴（内嵌导图）', 'purple', ['核心问题', { t: '发散方向 A', kids: ['想法 1', '想法 2'] }, '发散方向 B'], {
        embedMindMap: true,
      }),
    ],
  },
  {
    id: 'exam-review',
    title: '考试复习计划',
    subtitle: '知识框架 + 每日复习 + 错题本 + 倒计时',
    category: '学习笔记',
    accent: 'from-teal-400 to-sky-600',
    colorTag: 'green',
    emoji: '✏️',
    buildNodes: () => [
      sec('考试信息', 'gray', ['科目 / 日期：', '目标分数：']),
      sec('知识框架', 'blue', [{ t: '章节 1', kids: ['重点：', '易错点：'] }, { t: '章节 2', kids: ['重点：', '易错点：'] }], {
        embedMindMap: true,
      }),
      sec('每日复习（Ctrl+Enter 勾选）', 'green', ['周一：', '周二：', '周三：']),
      sec('错题本', 'pink', ['题目 → 错因 → 正解']),
    ],
  },
  {
    id: 'event-planner',
    title: '活动 / 派对策划',
    subtitle: '流程 + 物料 + 分工 + 预算',
    category: '生活规划',
    accent: 'from-purple-500 to-pink-500',
    colorTag: 'purple',
    emoji: '🎉',
    buildNodes: () => [
      sec('活动概览', 'purple', ['主题 / 时间 / 地点：', '预计人数：']),
      sec('流程安排', 'blue', ['18:00 签到', '18:30 开场', '19:00 主环节', '21:00 收尾合影']),
      sec('物料与分工', 'yellow', ['场地布置 — 负责人', '餐饮 — 负责人', '音乐灯光 — 负责人']),
      sec('预算明细', 'green', ['项目 — 金额']),
    ],
  },
  {
    id: 'watch-list',
    title: '观影 / 听歌清单与短评',
    subtitle: '想看想听 + 打分 + 一句话短评',
    category: '内容创作',
    accent: 'from-red-500 to-orange-500',
    colorTag: 'red',
    emoji: '🎬',
    buildNodes: () => [
      sec('想看 / 想听', 'yellow', ['作品名 — 推荐理由']),
      sec('已看 / 已听（附评分）', 'green', ['作品名 ⭐⭐⭐⭐ — 一句话短评']),
      sec('灵感收集', 'pink', ['喜欢的镜头 / 歌词 / 配色：']),
    ],
  },
  {
    id: 'budget-tracker',
    title: '个人财务预算与记账',
    subtitle: '收入支出 + 分类预算 + 储蓄目标',
    category: '生活规划',
    accent: 'from-green-500 to-lime-400',
    colorTag: 'green',
    emoji: '💰',
    buildNodes: () => [
      sec('本月收入', 'green', ['工资：', '其他：']),
      sec('固定支出', 'blue', ['房租 / 房贷：', '水电网：', '订阅服务：']),
      sec('弹性支出', 'yellow', ['餐饮：', '交通：', '娱乐：']),
      sec('储蓄目标', 'purple', ['目标金额 / 截止日期：', '本月已存：']),
    ],
  },
  {
    id: 'english-notes',
    title: '英语单词与语法笔记',
    subtitle: '生词 + 例句 + 易混辨析 + 复习打卡',
    category: '学习笔记',
    accent: 'from-blue-400 to-violet-500',
    colorTag: 'purple',
    emoji: '🔤',
    buildNodes: () => [
      sec('今日生词', 'yellow', [{ t: 'word  /音标/  释义', kids: ['例句：', '联想记忆：'] }]),
      sec('语法要点', 'blue', ['规则：', '例句：']),
      sec('易混辨析', 'pink', ['A vs B：区别…']),
      sec('复习打卡（Ctrl+Enter 勾选）', 'green', ['第 1 天', '第 3 天', '第 7 天', '第 15 天']),
    ],
  },
];
