import { DocumentItem, WorkspaceData } from '../types';
import { createId, createNode } from '../utils/tree';
import {
  GUIDE_IMG_KANBAN_AND_AI,
  GUIDE_IMG_OUTLINE_AND_NAV,
  GUIDE_IMG_VOICE_AND_SPOTLIGHT,
} from './guideVisuals';

/**
 * Interactive, accurate hands-on starter guide tailored exclusively for 「随记」 v1.3.
 */
export function createSuijiGuideDocument(folderId: string | null = null): DocumentItem {
  const now = Date.now();
  return {
    id: createId(),
    title: '欢迎使用随记｜入门指南',
    folderId,
    category: '学习笔记',
    starred: true,
    createdAt: now,
    updatedAt: now,
    nodes: [
      createNode('👋 欢迎来到「随记」——像列提纲一样思考，一键生长为导图、画板与排期看板', {
        heading: 1,
        blockBg: 'blue',
        note: '纯本地离线存储 · 零广告 · 支持大纲 / 实时分屏 / 思维导图 / 自由画板 / 便利贴 / 项目时间轴 / 实时语音 / AI 工作台',
        children: [
          createNode('这篇指南本身就是一份<b>可自由编辑的随记文档</b>，你可以直接点击文字、勾选待办、拖入一张图片或按下快捷键边看边练。'),
        ],
      }),
      createNode('一、30 秒上手大纲写作、图片拖入与层级导航 #入门', {
        heading: 1,
        blockBg: 'yellow',
        image: GUIDE_IMG_OUTLINE_AND_NAV,
        children: [
          createNode('<b>创建与组织层级</b>：行尾按 <code>Enter</code> 新建同级；按 <code>Shift + Enter</code> 新建并进入子层级；按 <code>Tab</code> / <code>Shift + Tab</code> 升降级；按 <code>Alt + ↑ / ↓</code> 带着全部子项上下移动。', {
            isTodo: true,
            completed: false,
            children: [
              createNode('点击行首小三角可随时折叠/展开子项，长文档瞬间清爽。'),
              createNode('按 <code>Tab</code>（或点击右上角「层级图」）可随鼠标位置呼出<b>节点层级连线导航</b>，支持前后层级跳转、自由拖动、调整大小与固定。'),
            ],
          }),
          createNode('<b>图片直接拖入与交互</b>：支持<b>直接从电脑拖入图片</b>到任意行或文档空白处，也支持 <code>Ctrl + V</code> 粘贴或输入 <code>/</code> 插入；点击图片放大后支持<b>滚轮缩放 + 鼠标中键/空格拖动</b>，节点内可拖动右下角调大小，右键支持复制/裁剪/旋转/另存。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>全区域框选与快捷排版</b>：在文档、文件夹或回收站空白处按住鼠标拖动即可<b>框选多选</b>，批量设置色块、完成待办、复制为高清 PNG 或删除；选中文字会浮出格式条，文档底部折叠的「快捷工具与 AI 润色卡片」可随时展开调用。', {
            isTodo: true,
            completed: false,
          }),
        ],
      }),
      createNode('二、丝滑实时语音输入与全局 Ctrl+Space 智能工具栏 #效率', {
        heading: 1,
        blockBg: 'purple',
        image: GUIDE_IMG_VOICE_AND_SPOTLIGHT,
        children: [
          createNode('<b>常驻毫秒级实时语音输入</b>：点击悬浮麦克风（支持自由拖动位置）即可<b>边说边出字、边说边自动修正</b>；支持<b>点哪输哪</b>——鼠标点进文档、标题或 AI 输入框，说话内容自动写入当前光标处。', {
            isTodo: true,
            completed: false,
            children: [
              createNode('在文档悬浮球、AI 助手或智能工具栏的麦克风上<b>右键</b>，均可随时切换「本地 faster-whisper 模型 / Windows 系统离线 / 云端语音 API」及录音麦克风。'),
              createNode('首次使用本地模型可到左侧「AI 智能创建 → 语音/音频」一键下载，下载后离线可用且自带逐字稿错别字检查。'),
            ],
          }),
          createNode('<b>全局 Ctrl + Space 智能工具栏</b>：在电脑任意软件界面按 <code>Ctrl + Space</code> 随鼠标位置呼出，无需切换窗口即可记录灵感、让 AI 创建大纲、贴便利贴或加入看板。', {
            isTodo: true,
            completed: false,
            children: [
              createNode('点击左侧 <code>+</code> 可上传图片、本地文档（Word/PDF/MD/TXT）或关联工作区已有笔记，创建或关联后支持<b>多轮连续下达修改指令</b>（均支持 <code>Ctrl + Z</code> 撤销）。'),
              createNode('底部可一键切换「⚡ 本地离线引擎」或已配置的任意 AI 模型。'),
            ],
          }),
          createNode('<b>全局浮动便利贴</b>：按 <code>Ctrl + ·</code> 随时呼出便利贴速记，点击主窗口右上角图钉可置顶软件。'),
        ],
      }),
      createNode('三、AI 助手多模态工作台与项目看板时间轴 #AI与排期', {
        heading: 1,
        blockBg: 'green',
        image: GUIDE_IMG_KANBAN_AND_AI,
        children: [
          createNode('<b>全能 AI 助手（可调宽/调高 + 多类型上传）</b>：点击顶部或右下角「AI 助手」展开，拖动左边缘可调面板宽度、拖动输入框顶部手柄可调对话框高度。', {
            isTodo: true,
            completed: false,
            children: [
              createNode('点击输入框 <code>+</code> 号或直接拖入文件，支持上传<b>图片（多模态识图）、文档（Word/PDF/MD/TXT）、音频与视频（自动转文字分析）</b>；输入 <code>@</code> 可引用任意工作区笔记。'),
              createNode('支持直接让 AI 帮你改写大纲、新建文档、拆分看板任务或一键润色文稿。'),
            ],
          }),
          createNode('<b>项目看板与自由时间轴</b>：在左侧进入「项目看板与排期」，支持看板 / 自由时间轴 / 日历三视图切换；时间轴顶部支持年份月份切换，<b>右键任意日期格子</b>可为该项目添加多个自定义颜色的每日任务块，精细规划每一天的进度。', {
            isTodo: true,
            completed: false,
          }),
        ],
      }),
      createNode('四、四大核心视图、文档互转与个性化设置 #视图与设置', {
        heading: 1,
        blockBg: 'gray',
        embedMindMap: true,
        children: [
          createNode('<b>四大视图一键切换</b>：大纲视图、实时分屏（左大纲右导图自由调宽）、思维导图（8 套主题 + 滚轮缩放 + 中键/空格平移）、自由画板（25 种手账/时间轴/杂志版式）。'),
          createNode('<b>文档格式互转与本地工具箱</b>：在「AI 智能创建 → 文档提取/转换」中拖入文件即可本地完成 Word / PDF / Markdown / TXT / HTML 互转并自选输出目录；同界面还内置加密音乐解锁与 OCR 识图。'),
          createNode('<b>自由配色与一键换机</b>：在「设置 → 外观与主题」中可分别自定义<b>整体 UI 界面底色</b>与<b>文档纸面底色</b>；所有数据纯本地保存，支持 <code>.suiji</code> 打包分享与一键整机迁移。'),
        ],
      }),
    ],
  };
}

/**
 * Product strengths & comparison document included alongside the starter guide.
 */
export function createSuijiAdvantagesDocument(folderId: string | null = null): DocumentItem {
  const now = Date.now() - 1000;
  return {
    id: createId(),
    title: '为什么「随记」比大多数笔记软件好用',
    folderId,
    category: '学习笔记',
    starred: false,
    createdAt: now,
    updatedAt: now,
    nodes: [
      createNode('✨ 为什么「随记」比大多数笔记软件好用？', {
        heading: 1,
        blockBg: 'blue',
        note: '专为高效思考、内容创作与项目落地打造的纯本地桌面工作台',
        children: [
          createNode('很多笔记软件要么只擅长纯文字（做导图/排期要来回切软件），要么强绑云端会员与广告。「随记」把<b>思考、整理、创作、排期与 AI 协作</b>打通在同一个本地桌面软件里。'),
        ],
      }),
      createNode('1. 纯本地离线存储 · 零广告 · 零会员订阅', {
        heading: 2,
        blockBg: 'green',
        children: [
          createNode('<b>数据 100% 掌握在自己电脑</b>：不强制登录、不上传隐私文稿、不限节点数与图片数量，断网也能完整使用全部核心功能。'),
          createNode('<b>自由换机与分享</b>：右键任意文件夹可导出 <code>.suiji</code> 压缩包发给同事朋友，也可在设置里一键打包全部笔记迁移到新电脑。'),
        ],
      }),
      createNode('2. 一份内容，四种视角：大纲 × 导图 × 自由画板 × 项目看板', {
        heading: 2,
        blockBg: 'yellow',
        children: [
          createNode('<b>写完提纲直接变导图</b>：无需重新排版，一键切换实时分屏或思维导图，理清逻辑效率翻倍。'),
          createNode('<b>一键变身手账/视觉画板</b>：内置 Excalidraw 自由画板与 25 套版式，支持图片、视频、音乐与导图混排。'),
          createNode('<b>笔记直接变成项目排期</b>：任意文档一键加入项目看板，时间轴支持右键日期格子添加彩色每日任务块，把“想到的点子”真正落到每一天。'),
        ],
      }),
      createNode('3. 真正顺手的 AI 与语音体验（不绑单一厂商）', {
        heading: 2,
        blockBg: 'purple',
        children: [
          createNode('<b>自由接入任意 AI 模型</b>：支持 DeepSeek、OpenAI、Gemini、智谱 GLM、小米 MiMo、硅基流动及 Ollama 本地模型，按需一键切换，不吃中间差价。'),
          createNode('<b>Ctrl + Space 全域呼出</b>：不用切回软件，桌面任意位置随时呼出智能工具栏，支持传图/传文档/关联旧笔记连续修改。'),
          createNode('<b>常驻本地流式语音</b>：内置 <code>faster-whisper</code> 本地引擎，离线也能实现“边说边出字、点哪输哪”的丝滑体验，兼顾速度与隐私。'),
        ],
      }),
      createNode('4. 为真实高频操作打磨的细节体验', {
        heading: 2,
        blockBg: 'gray',
        children: [
          createNode('<b>媒体交互丝滑</b>：图片直接拖入文档、放大后滚轮缩放与空格平移、节点内直接裁剪旋转、一键复制框选内容为高清 PNG。'),
          createNode('<b>内置实用本地工具箱</b>：Word / PDF / Markdown / TXT 本地格式互转、音视频转逐字稿与错别字检查、自定义整体 UI 配色与护眼底色。'),
        ],
      }),
    ],
  };
}

export function createInitialWorkspace(): WorkspaceData {
  const now = Date.now();
  const folderManualId = createId();
  const guideDoc = createSuijiGuideDocument(folderManualId);
  const advantagesDoc = createSuijiAdvantagesDocument(folderManualId);

  return {
    version: 1,
    folders: [
      { id: folderManualId, name: '入门指南', parentId: null, colorTag: 'blue', createdAt: now },
    ],
    documents: [guideDoc, advantagesDoc],
    activeDocumentId: guideDoc.id,
    theme: 'light',
    viewMode: 'outline',
    mindMapLayout: 'logic-right',
    mindMapTheme: 'morandi',
  };
}
