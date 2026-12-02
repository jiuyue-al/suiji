import { DocumentItem, WorkspaceData } from '../types';
import { createId, createNode } from '../utils/tree';
import {
  GUIDE_IMG_KANBAN_AND_AI,
  GUIDE_IMG_MINDMAP_SIX_MODES,
  GUIDE_IMG_OUTLINE_AND_NAV,
  GUIDE_IMG_SNIP_PIN_REFBOARD,
  GUIDE_IMG_TABLET_GUIDE,
  GUIDE_IMG_THEME_AND_BG,
  GUIDE_IMG_VOICE_AND_SPOTLIGHT,
} from './guideVisuals';
import mobileHomeCreateImg from '../assets/guide/mobile-home-create.jpg';
import mobileItemActionsImg from '../assets/guide/mobile-item-actions.jpg';
import mobileOutlineVoicePaletteImg from '../assets/guide/mobile-outline-voice-palette.jpg';
import mobileSpotlightImg from '../assets/guide/mobile-spotlight.jpg';
import mobileMindmapImg from '../assets/guide/mobile-mindmap.jpg';
import mobileSpaceActivityImg from '../assets/guide/mobile-space-activity.jpg';
import tabletSplitImg from '../assets/guide/tablet-split.jpg';

/**
 * Interactive, accurate hands-on starter guide tailored exclusively for 「随记」.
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
        note: '纯本地离线存储 · 零广告 · 支持桌面 / 平板 / 手机全端体验 · 大纲 / 实时分屏 / 6 套思维导图 / 自由画板 / 便利贴 / 项目时间轴 / 实时语音 / AI 工作台',
        children: [
          createNode('这篇指南本身就是一份<b>可自由编辑的随记文档</b>，你可以直接点击文字、勾选待办、拖入一张图片或按下快捷键边看边练。'),
          createNode('想手把手快速上手？点击「设置 → 数据与更新 → 启动实景操作指引」即可在真实界面上跟着高亮提示一步步演练核心操作；首次启动及「设置 → 外观与主题」均支持一键切换<b>简体中文 / 繁體中文 / English / 中英混合</b>四种语言风格。'),
          createNode('若你正在使用手机或平板，同目录下的<b>《手机端专属操作手册》</b>与<b>《iPad / 平板端专属操作手册》</b>提供了图文分步详解。'),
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
              createNode('点击行首小三角可随时折叠/展开子项，右侧文档纲要刻度尺随滚动平稳跟随，悬停可展开跳转或固定。'),
              createNode('按 <code>Tab</code>（或点击右上角「层级图」）可随鼠标位置呼出<b>节点层级连线导航</b>，支持前后层级跳转、自由拖动、调整大小与固定。'),
            ],
          }),
          createNode('<b>图片直接拖入与交互</b>：支持<b>直接从电脑拖入图片</b>到任意行或文档空白处，也支持 <code>Ctrl + V</code> 粘贴或输入 <code>/</code> 插入；点击图片放大后支持<b>滚轮/双指缩放 + 拖动平移</b>，节点内可拖动右下角调大小，右键支持复制/裁剪/旋转/另存。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>全区域框选与快捷排版</b>：在文档、文件夹或回收站空白处按住鼠标拖动即可<b>框选多选</b>，批量设置色块、完成待办、复制为高清 PNG 或删除；选中文字会浮出格式条，文档底部折叠的「快捷工具与 AI 润色卡片」可随时展开调用。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>互动表格、现代书签与独立内嵌导图</b>：任意行输入 <code>/</code> 即可插入<b>互动表格</b>（支持暗色标题/内容占位提示、一键加行加列、删除行列与复制 Markdown）、<b>现代网址书签卡片</b>（自动提取站点图标与标题），以及<b>独立内嵌思维导图</b>（自带独立节点树，支持中键平移、滚轮缩放、拖线新建与一键进入全屏专注制作）。', {
            isTodo: true,
            completed: false,
          }),
        ],
      }),
      createNode('二、6 套思维导图、拖线新建与多笔刷自由画板 #思维导图', {
        heading: 1,
        blockBg: 'blue',
        image: GUIDE_IMG_MINDMAP_SIX_MODES,
        children: [
          createNode('<b>6 套专业导图结构一键切换</b>：向右逻辑图、向左逻辑图、双向思维导图、向下组织图、向上树状图、鱼骨因果图，搭配贝塞尔曲线 / 直角折线 / 极简直线与 8 套低饱和莫兰迪主题。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>右侧端口拖线新建与自由连线</b>：悬停或选中节点，右侧居中的 <code>+</code> 端口支持<b>单击新建子节点</b>、<b>按住拖到空白处按落点精准生成节点</b>，或<b>直接拖到另一节点上连线挂载</b>，构思发散如同白板连线般直观。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>全端自然缩放与原地无毛刺编辑</b>：桌面端支持滚轮缩放与中键/空格平移；手机与平板支持<b>双指捏合缩放、单指任意位置平移与 2 指→1 指无缝衔接</b>；双击或点击编辑即可原地透明输入（手机端自动弹出 16px 底部编辑条）。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>多笔刷自由画板手绘坞</b>：切换顶部「自由画板」即可使用底部全中文手绘工具坞，内置<b>铅笔、钢笔、马克笔、荧光笔、蜡笔与橡皮擦</b>，支持 8 色快捷盘、自定义调色与三档笔触粗细，随时涂鸦草图或批注灵感。', {
            isTodo: true,
            completed: false,
          }),
        ],
      }),
      createNode('三、丝滑实时语音输入与全局 Ctrl+Space 智能工具栏 #效率', {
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
          }),
          createNode('<b>全局浮动便利贴</b>：按 <code>Ctrl + ·</code> 随时呼出便利贴速记，点击主窗口右上角图钉可置顶软件。'),
        ],
      }),
      createNode('四、随记星芒 AI 多模态工作台与项目看板时间轴 #AI与排期', {
        heading: 1,
        blockBg: 'green',
        image: GUIDE_IMG_KANBAN_AND_AI,
        children: [
          createNode('<b>全能随记星芒 AI 助手</b>：点击顶部或右下角星芒图标展开，支持上传<b>图片（多模态识图）、文档（Word/PDF/MD/TXT）、音频与视频（自动转文字分析）</b>；输入 <code>@</code> 可引用任意工作区笔记。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>项目看板与自由时间轴</b>：在左侧进入「项目看板与排期」，支持看板 / 自由时间轴 / 日历三视图切换；时间轴支持自定义行高列宽与右键日期格子添加彩色每日任务块。', {
            isTodo: true,
            completed: false,
          }),
        ],
      }),
      createNode('五、桌面端专属效率三件套：全域截图识字 × 屏幕贴图 × 自由参考板 #截图与参考板', {
        heading: 1,
        blockBg: 'blue',
        image: GUIDE_IMG_SNIP_PIN_REFBOARD,
        children: [
          createNode('<b>全域原生截图与本地离线 OCR 识字</b>：在电脑任意界面按 <code>F1</code>（或点击顶栏剪刀图标）秒开截图，支持<b>自动识别窗口边界（左键单击直选 / 拖动自由框选 / 右键取消或退出）</b>；框选后鼠标移入区域仍可随时用像素放大镜按 <code>C</code> 复制色值，按 <code>Ctrl + O</code> 或点击「识字」离线识别图中文字并自动复制。', {
            isTodo: true,
            completed: false,
            children: [
              createNode('若后台同时运行了 Snipaste 等截图软件占用 <code>F1</code>，可退出冲突软件或在「偏好设置 → 快捷键」中为随记更换自定义按键（如 <code>Alt + A</code> / <code>F2</code>）。'),
              createNode('截图内支持矩形、椭圆、箭头、画笔、马赛克、文字标注，方向键 <code>↑↓←→</code> 可 1px 精准微调选区位置。'),
            ],
          }),
          createNode('<b>屏幕置顶贴图（Pin）</b>：截图后点击「贴图」（或按 <code>Ctrl + T</code> / 剪贴板图片按 <code>F3</code>）原位 1:1 置顶悬浮到桌面；滚轮以左上角为锚点平滑缩放、<code>Ctrl + 滚轮</code> 调透明度、<code>R</code> 旋转、<code>H / V</code> 翻转、<code>G</code> 灰度预览、空格恢复 100%，右键支持 OCR 识字、放入参考板或插入当前笔记。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>PureRef 风格自由参考图看板（含磁吸对齐）</b>：按 <code>Ctrl + Shift + R</code> 或点击顶栏「参考板」打开，支持<b>独立置顶窗口、明暗主题与 PS 透明棋盘格底纹、浏览器直接拖入原图、拖拽自动磁吸对齐参考线（按住 Alt 临时自由摆放）、双击添加富文本分组卡片、无损自由裁剪与 Ctrl + Z 撤回</b>，非常适合画师、剪辑师与设计师收集视觉参考。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>页面关系知识图谱</b>：在左侧进入「页面关系图」，自动串联双链与标签网络；拖拽节点松手即固定不回弹，鼠标悬停 0.5 秒柔和聚焦关联节点，右上角「图谱设置」可按视觉与力学分组精细调节。', {
            isTodo: true,
            completed: false,
          }),
        ],
      }),
      createNode('六、美学配色、自定义版心宽度、色卡导入与黑胶工坊 #外观与个性化', {
        heading: 1,
        blockBg: 'yellow',
        image: GUIDE_IMG_THEME_AND_BG,
        children: [
          createNode('<b>12 套美学配色 × 自定义标注色板 × 色卡导入</b>：进入「设置 → 外观与主题」可切换 12 套主题色卡并通过 <b>50%–180% 饱和度滑块</b>微调观感；文件标注色支持<b>逐色自定义取色</b>与一键导入 <code>.json / .css / .gpl / .txt</code> 色卡，同时支持自定义<b>页面版心宽度（640–1800px / 全宽）</b>及全局 UI 字体与小字号。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>单篇 / 全局自定义背景图与无缝镜像拼贴</b>：点击文档右上角外观设置，可为「仅本篇」或「全局」导入自定义背景图，支持<b>智能填充 / 双层模糊补边 / 拉伸 / 材质拼贴（含镜像边缘无缝拼贴）</b>及透明度/柔化调节。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>30 步全局撤回与防误触确认</b>：所有删除与重置操作均带统一的应用内二次确认弹窗，偏好设置与配色修改同样纳入 <code>Ctrl + Z</code> 撤回栈，放心大胆调教你的专属界面。'),
          createNode('<b>桌面端彩蛋专属：黑胶唱片工坊</b>：解锁桌面端隐藏彩蛋后可在左侧开启「黑胶唱片工坊」，汇集原创与典藏黑胶、互动搓碟与声波光环、右侧沉浸式滚动歌词与歌单同步、自定义工坊背景与毛玻璃播放条，并在右上角「设计台与设置」中用 AI 按内置大师规范生成你的专属黑胶（手机端已精简移除成就与彩胶模块，专注轻量记录）。'),
        ],
      }),
      createNode('七、一键分享链接、拖拽导入、自动更新与本地工具箱 #视图与设置', {
        heading: 1,
        blockBg: 'gray',
        embedMindMap: true,
        children: [
          createNode('<b>毫秒级笔记分享链接与一键拖拽导入</b>：点击文档顶部「分享」可瞬间生成压缩分享链接、导出高清长图或打包 <code>.suiji</code> 分享文件；收到他人的笔记后，点击文档顶部「导入」或在软件任意位置<b>直接拖入 <code>.suiji / .md / .opml</code> 文件</b>即可导入——若当前已打开文档，将自动写入该文档中，否则自动创建新文档。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>三端各有专属交互手册</b>：桌面端（Windows / macOS / Linux）请阅读本篇；手机触控端与 iPad 平板端请分别查看同目录下的<b>《📱 手机端专属操作手册》</b>与<b>《📲 iPad / 平板端专属操作手册》</b>。'),
          createNode('<b>自动发现新版本与一键覆盖升级</b>：软件后台自动静默检测新版本，有更新时会在「设置」处显示 <code>NEW</code> / 小红点，自动匹配当前平台安装包；覆盖安装直接替换旧版本，<b>全部笔记、图片与偏好记录完整保留</b>。'),
          createNode('<b>文档格式互转与本地工具箱</b>：在「AI 智能创建 → 文档提取/转换」中可本地完成 Word / PDF / Markdown / TXT / HTML 互转、加密音乐解锁与 OCR 识图；所有数据纯本地保存，支持 <code>.suiji</code> 打包分享与一键整机迁移。'),
        ],
      }),
    ],
  };
}

/**
 * Dedicated illustrated mobile manual (phone portrait/landscape workflows).
 */
export function createMobileManualDocument(folderId: string | null = null): DocumentItem {
  const now = Date.now() - 500;
  return {
    id: createId(),
    title: '📱 手机端专属操作手册（图文详解）',
    folderId,
    category: '学习笔记',
    starred: false,
    createdAt: now,
    updatedAt: now,
    nodes: [
      createNode('📱 随记 · 手机端专属操作手册', {
        heading: 1,
        blockBg: 'blue',
        note: '全触控点击、长按与手势指南，无需任何电脑快捷键，单手拇指即可流畅完成全部操作',
        children: [
          createNode('手机端专为<b>纯触控单手操作</b>独立设计：所有层级缩进、折叠、新建、配色、语音转文字、智能调板与思维导图编辑，全部通过<b>点击、长按、滑动与双指手势</b>完成，不需要依赖物理键盘快捷键。'),
        ],
      }),
      createNode('一、底部导航与居中新建窗口块 #导航与新建', {
        heading: 1,
        blockBg: 'yellow',
        image: mobileHomeCreateImg,
        children: [
          createNode('<b>点击底部中间「+」弹出居中新建窗口块</b>：可直接点击创建<b>大纲笔记、思维导图、文件夹、自由画板、便利贴、粘贴文字、导入文件或 AI 创作</b>，并内置<b>「拍照扫描 · 提取文字」</b>直达入口。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>拍照扫描文档与双引擎提取文字</b>：点击新建窗口块或大纲底部「更多 ···」中的<b>「拍照扫描 · 提取文字」</b>，支持调用手机原生相机直拍、网格对齐取景或相册连选多页；拍摄后可一键切换<b>文档增强（去阴影提亮）/ 黑白扫描 / 柔和灰度</b>并自由拖拽裁边，再通过<b>「AI 高精度识字」或「免 Key 本地离线 OCR」</b>一键提取文字并新建大纲、插入当前文档或存为便利贴。'),
          createNode('<b>建完留在当前列表，所见即所得</b>：输入名称点击「确认创建」后，不会强行跳走，新文档或新文件夹直接出现在当前列表中，方便连续整理。'),
          createNode('<b>两种底栏风格随心切换</b>：进入「空间 → 快捷设置」可一键切换<b>悬浮胶囊（首页 / + / 空间）</b>或<b>贴底五键 Dock（文档 / 看板 / + / 星芒 AI / 空间）</b>。'),
          createNode('<b>子页面统一顶部返回</b>：从空间点进项目看板、日历、便利贴墙、知识关系图谱或模板库后，点击左上角「←」即可一键返回。'),
        ],
      }),
      createNode('二、文档与文件夹「块 + 条」高效管理 #文件管理', {
        heading: 1,
        blockBg: 'green',
        image: mobileItemActionsImg,
        children: [
          createNode('<b>点击文档或文件夹右侧「···」呼出管理面板</b>：上方 4 个大按钮块可一键完成<b>重命名、移动位置、收藏/新建文档、复制副本/新建子文件夹</b>。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>莫兰迪预设 + 彩虹自定义取色</b>：下方列表条支持点击修改分类标签，点击颜色圆点或最右侧<b>彩虹圆环</b>即可为文件夹或文档自定义任意配色。'),
          createNode('<b>安全删除保护</b>：删除文件夹会自动保留其中的全部文档并移回根目录，高危删除均带二次确认，防止误触丢稿。'),
        ],
      }),
      createNode('三、大纲触控编辑与「语音识别 + 智能调板」合体键 #大纲与语音', {
        heading: 1,
        blockBg: 'blue',
        image: mobileOutlineVoicePaletteImg,
        children: [
          createNode('<b>点击任意一行直接打字，用底部快捷栏控层级</b>：无需电脑 Tab 键，编辑大纲时直接点击底部悬浮工具条即可完成<b>「+ 新建节点」「向左反缩进」「向右缩进」「展开/折叠层级」「本页搜索」「排版快捷设置」「打开星芒 AI 助手」</b>。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>右下角「语音识别 + 智能调板」合体键</b>：将语音转文字与智能调板整合为一颗拇指热区圆形主按钮，省空间、更顺手：', {
            children: [
              createNode('<b>单击（点一下）</b>：向上弹出双选菜单，自由选择开启<b>「语音识别输入」</b>（说话实时转文字写入大纲）或打开<b>「智能调板输入」</b>；录音中再次单击即可停止。'),
              createNode('<b>长按（按住约 0.4 秒）</b>：轻微震动反馈，<b>直接唤出「智能调板」并自动聚焦输入框</b>，随时记录灵感或让 AI 改大纲。', {
                image: mobileSpotlightImg,
              }),
            ],
          }),
          createNode('<b>随记星芒 AI 助手专属手机顶栏</b>：点击星芒图标全屏打开 AI 助手，左上角为大热区「返回」，右上角集成「模型与 API 设置」「新建对话」「全局设置」，底部支持点选「@」引用任意笔记或点击麦克风语音提问。'),
        ],
      }),
      createNode('四、手机端思维导图手势与横向编辑条 #思维导图', {
        heading: 1,
        blockBg: 'purple',
        image: mobileMindmapImg,
        children: [
          createNode('<b>全画布流畅触控手势</b>：单指在画布任意位置滑动即可平移整张导图；<b>双指捏合</b>自由放大/缩小并跟随双指中心平移，松开一指自动无缝切回单指拖动。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>点击左下角模式名切换 6 套导图结构</b>：支持<b>向右逻辑、向左逻辑、双向发散、向下组织、向上树状、鱼骨图</b>，以及曲线/折线/直线连线与莫兰迪配色。'),
          createNode('<b>单击任意节点切换横向编辑条</b>：选中节点后，底部自动变为可左右滑动的专业编辑条，内置<b>+ 子节点、+ 同级、编辑文字（弹出舒适大字输入面板）、待办、插图、折叠、复制、撤销、重做、删除</b>。'),
          createNode('<b>防误触浏览锁（🔒）</b>：纯阅读长导图时点击右下角锁图标，锁定后仅响应平移与缩放，彻底杜绝误点改字。'),
        ],
      }),
      createNode('五、「我的空间」日期点阵、滑动查多月与上滑分享卡 #空间与足迹', {
        heading: 1,
        blockBg: 'gray',
        image: mobileSpaceActivityImg,
        children: [
          createNode('<b>点击日期右侧点阵整块，查看多月使用足迹</b>：顶部日期卡片右侧点阵会自动点亮<b>有记录的日子（同色系深浅区分频次）</b>与<b>今日第 N 天外环</b>；点击整个点阵块即可展开「月度记录与使用情况」弹窗。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>左右滑动看点点、点圆点查当日笔记</b>：在月度弹窗中，支持<b>直接左右滑动点阵切换月份</b>（或点击顶部 6 个月柱状图快速跳转），点击任意日期圆点即可查看当天记录的文档并一键打开。'),
          createNode('<b>上滑或点击生成高清创作分享卡</b>：在弹窗底部<b>手指上滑</b>（或点击分享按钮），即可自动渲染高清月度创作记录海报，支持保存到相册、系统分享或复制图片。'),
        ],
      }),
      createNode('六、个性化外观、饱和度与跨端同步 #外观与同步', {
        heading: 1,
        blockBg: 'yellow',
        image: GUIDE_IMG_THEME_AND_BG,
        children: [
          createNode('<b>12 套主题配色与色彩饱和度</b>：进入「空间 → 全局设置 → 外观与主题」可切换明暗模式、12 套美学配色、50%–180% 色彩饱和度、4 套文件夹标注色板与侧栏高亮色，且支持自定义笔记背景图与无缝拼贴。'),
          createNode('<b>离线可用与跨端迁移</b>：手机端数据同样 100% 本地保存，支持导出 <code>.suiji</code> 分享包或全量备份 JSON，与电脑桌面端、iPad 平板端无缝互通（注：全局 F1 截图与桌面独立贴图为桌面端专属能力）。'),
        ],
      }),
    ],
  };
}

/**
 * Dedicated illustrated iPad / Tablet manual.
 */
export function createTabletManualDocument(folderId: string | null = null): DocumentItem {
  const now = Date.now() - 800;
  return {
    id: createId(),
    title: '📲 iPad / 平板端专属操作手册（图文详解）',
    folderId,
    category: '学习笔记',
    starred: false,
    createdAt: now,
    updatedAt: now,
    nodes: [
      createNode('📲 随记 · iPad / 平板端专属操作手册', {
        heading: 1,
        blockBg: 'blue',
        image: tabletSplitImg,
        note: '智能识别 iPadOS Safari、触屏平板与外接妙控键盘，兼顾大屏分屏效率与全触控手感',
        children: [
          createNode('平板端自动启用 <code>tablet</code> 大屏触控布局：既有大屏专属的<b>左大纲 × 右导图实时分屏</b>，又保留了触控友好的<b>底部悬浮创作 Dock、导图防误触锁与双指缩放</b>。'),
        ],
      }),
      createNode('一、大屏实时分屏与手指拖拽调宽 #分屏效率', {
        heading: 1,
        blockBg: 'yellow',
        image: GUIDE_IMG_TABLET_GUIDE,
        children: [
          createNode('<b>大纲 × 导图实时分屏</b>：点击顶部「分屏」，左侧写大纲提纲、右侧思维导图毫秒级同步生长，横屏下体验最佳。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>手指直接拖动中间分隔条</b>：分屏分隔条全面支持触控拖拽，手指按住左右滑动即可自由分配比例；<b>双击分隔条</b>一键恢复 1:1 对称分屏。', {
            isTodo: true,
            completed: false,
          }),
          createNode('<b>外接键盘可选增强</b>：纯触控可完成全部操作；在 iPad 连接妙控键盘 / 蓝牙键盘后，也可同时使用 Enter、Tab、Cmd+Z 等效率快捷键。'),
        ],
      }),
      createNode('二、平板底部悬浮 Dock 与零遮挡导图控件 #平板布局', {
        heading: 1,
        blockBg: 'green',
        image: GUIDE_IMG_MINDMAP_SIX_MODES,
        children: [
          createNode('<b>底部悬浮创作 Dock</b>：居中常驻「返回 / 大纲 / 导图 / + 新建 / 星芒 AI / 设置」，双手持握平板时拇指即可高频切换视图与新建内容。'),
          createNode('<b>右下角导图专属胶囊（零重叠布局）</b>：平板端导图缩放胶囊自动避开底栏，内置<b>防误触锁定（🔒）、重置偏移、缩放加减、居中适应</b>；点选任意节点后自动浮出<b>「+ 子节点」</b>按钮，不接键盘也能顺手扩展分支。'),
          createNode('<b>悬浮语音与成就提醒互不遮挡</b>：实时语音麦克风自动错位停靠在缩放胶囊上方，解锁成就时横幅优雅停靠在屏幕右上角，绝不挡住任何按钮。'),
        ],
      }),
      createNode('三、全画布双指缩放：导图 × 便签墙 × 关系图谱 × 大图 #全画布手势', {
        heading: 1,
        blockBg: 'purple',
        children: [
          createNode('<b>思维导图</b>：支持双指捏合缩放、双指中心平移、2 指松开 1 指无缝单指平移，以及顶部圆角下拉菜单一键切换 6 套导图模式。'),
          createNode('<b>无限画布便利贴墙 & 关系图谱</b>：均支持原生双指捏合缩放与单指平移，60fps 丝滑跟手。'),
          createNode('<b>大图灯箱预览</b>：点击文档或导图中的任意图片进入大图灯箱，支持双指捏合放大查看细节与单指拖动浏览。'),
        ],
      }),
      createNode('四、外观主题、版本更新与多端数据迁移 #更新与数据', {
        heading: 1,
        blockBg: 'gray',
        image: GUIDE_IMG_THEME_AND_BG,
        children: [
          createNode('<b>大屏个性化外观与背景图</b>：支持 12 套美学配色、50%–180% 全局色彩饱和度、侧栏高亮自定义、单篇/全局笔记背景图（含无缝镜像拼贴）与 4 套文件标注色板，修改均支持撤销。'),
          createNode('<b>自动识别 iPadOS 安装包</b>：有新版本时底部 Dock 设置图标亮起小红点，点开「设置 → 数据与更新」可自动匹配对应平台安装包，覆盖升级完整保留全部笔记记录。'),
          createNode('<b>跨端无缝流转</b>：通过导出 <code>.suiji</code> 分享包或全量备份 JSON，可在 Windows、macOS、iPad 与手机之间自由迁移文档、图片与文件夹结构（注：系统级 F1 截图贴图与独立透明参考窗为桌面端专属能力）。'),
        ],
      }),
    ],
  };
}

/**
 * Product strengths & comparison document included alongside the starter guide.
 */
export function createSuijiAdvantagesDocument(folderId: string | null = null): DocumentItem {
  const now = Date.now() - 1200;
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
        note: '专为高效思考、内容创作与项目落地打造的纯本地五端知识工作台（Win / Mac / Linux / Android / iOS / iPadOS / PWA）',
        children: [
          createNode('很多笔记软件要么只擅长纯文字（做导图/排期要来回切软件），要么强绑云端会员与广告。「随记」把<b>思考、整理、创作、排期与 AI 协作</b>打通在同一个本地优先的多端软件里。'),
        ],
      }),
      createNode('1. 纯本地离线存储 · 零广告 · 数据完全自主掌控', {
        heading: 2,
        blockBg: 'green',
        children: [
          createNode('<b>数据 100% 掌握在自己手里</b>：不强制登录、不上传隐私文稿、不限节点数与图片数量，断网也能完整使用全部核心功能。'),
          createNode('<b>自由换机与无痛覆盖升级</b>：右键或点击更多即可导出 <code>.suiji</code> 分享包；新版本自动红点提醒，覆盖安装自动替换旧版并完整保留全部历史记录。'),
        ],
      }),
      createNode('2. 一份内容，四种视角：大纲 × 6 套导图 × 自由画板 × 项目看板', {
        heading: 2,
        blockBg: 'yellow',
        children: [
          createNode('<b>写完提纲直接变 6 套专业导图</b>：无需重新排版，一键切换逻辑图、双向导图、组织图或鱼骨因果图，全端支持双指缩放与单指平移。'),
          createNode('<b>一键变身手账/视觉画板</b>：内置 Excalidraw 自由画板与 25 套版式，支持图片、视频、音乐与导图混排。'),
          createNode('<b>笔记直接变成项目排期</b>：任意文档一键加入项目看板，时间轴支持添加彩色每日任务块，把“想到的点子”真正落到每一天。'),
        ],
      }),
      createNode('3. 真正顺手的随记星芒 AI 与语音体验（不绑单一厂商）', {
        heading: 2,
        blockBg: 'purple',
        children: [
          createNode('<b>自由接入任意 AI 模型</b>：支持 DeepSeek、OpenAI、Gemini、智谱 GLM、小米 MiMo、硅基流动及 Ollama 本地模型，按需一键切换，不吃中间差价。'),
          createNode('<b>Ctrl + Space 全域呼出 & 手机端专属大热区 AI 助手</b>：桌面随时全域呼出，手机端具备返回、渠道设置与大热区语音输入，随时随地协作。'),
          createNode('<b>常驻本地流式语音</b>：内置 <code>faster-whisper</code> 本地引擎，离线也能实现“边说边出字、点哪输哪”的丝滑体验，兼顾速度与隐私。'),
        ],
      }),
      createNode('4. 为桌面、iPad 与手机三阶深度打磨的细节体验', {
        heading: 2,
        blockBg: 'gray',
        children: [
          createNode('<b>三阶原生感布局</b>：手机端居中窗口块新建、「块+条」管理与横向导图编辑条；平板端触控分屏与底部创作 Dock；桌面端多标签与全域快捷键。'),
          createNode('<b>创作仪式感与本地工具箱</b>：内置创作日期点阵统计与上滑分享卡、桌面端成就系统、Word / PDF / Markdown 本地互转与莫兰迪自定义配色。'),
        ],
      }),
    ],
  };
}

export function createInitialWorkspace(): WorkspaceData {
  const now = Date.now();
  const folderManualId = createId();
  const guideDoc = createSuijiGuideDocument(folderManualId);
  const mobileManualDoc = createMobileManualDocument(folderManualId);
  const tabletManualDoc = createTabletManualDocument(folderManualId);
  const advantagesDoc = createSuijiAdvantagesDocument(folderManualId);

  return {
    version: 1,
    folders: [
      { id: folderManualId, name: '入门指南', parentId: null, colorTag: 'blue', createdAt: now },
    ],
    documents: [guideDoc, mobileManualDoc, tabletManualDoc, advantagesDoc],
    activeDocumentId: guideDoc.id,
    theme: 'light',
    viewMode: 'outline',
    mindMapLayout: 'logic-right',
    mindMapTheme: 'morandi',
  };
}
