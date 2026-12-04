# 随记 · Suiji

[![Release](https://img.shields.io/github/v/release/jiuyue-al/suiji?label=release)](https://github.com/jiuyue-al/suiji/releases)
[![Build All Platforms](https://github.com/jiuyue-al/suiji/actions/workflows/build-all-platforms.yml/badge.svg)](https://github.com/jiuyue-al/suiji/actions/workflows/build-all-platforms.yml)
[![Stars](https://img.shields.io/github/stars/jiuyue-al/suiji?style=social)](https://github.com/jiuyue-al/suiji/stargazers)

> 一款好用、方便、多功能的**本地优先**笔记软件：大纲笔记 × 思维导图 × 白板画布 × 项目看板 × 便利贴 × AI 语音。
>
> 数据全部存在本机，打开即用，不联网也能写。

---

## 🎬 产品宣传片

![随记 · 产品宣传动画预览](docs/media/promo-preview.gif)

> 上面是 **20 秒动图预览**（约 4.3 MB，自动播放：语音听写 → 看板排期）。
> 完整版 60 秒：**[观看 / 下载完整宣传片](docs/media/suiji-promo.mp4)**（1280×720 / 60fps / 约 14 MB）

---

## 📸 界面

**我的文档** —— 文件夹 + 分类标签 + 网格/画廊/表格/列表四种视图

![我的文档](docs/screenshots/overview.png)

**大纲 ⇄ 思维导图实时分屏** —— 左边写，右边同步生长

![分屏视图](docs/screenshots/split-view.png)

**AI 助手** —— 提炼要点、整理层级、把想法拆成任务加进看板

![AI 助手](docs/screenshots/ai-assistant.png)

---

## ✨ 功能

### 笔记与视图
- **大纲笔记**：块级大纲，`Enter` 同级、`Tab` 缩进、`Ctrl/⌘ + .` 折叠，跨行拖拽框选、多选批量操作
- **思维导图**：与大纲实时双向同步，右键改布局（向右/双向/组织架构图）
- **分屏视图**：左大纲 + 右导图同屏
- **白板画布**：内置 Excalidraw，可嵌入视频/音乐
- **视觉化皮肤**：字体、行高、UI 缩放、莫兰迪配色、自定义强调色

### 组织与排期
- **多维项目视图**：看板 / 自由时间轴 / 日历三合一，任务卡片可跨行拖动改期
- **便利贴墙**：全局速记浮窗（快捷键呼出），支持贴回主窗口
- **页面关系图**：文档之间的引用关系可视化
- **模板中心** + 自定义分类 + 星标 + 回收站

### AI
- **多 API 渠道管理**：DeepSeek / OpenAI / 智谱 GLM / 小米 MiMo / 硅基流动 / Ollama / 自定义中转
  - 每个渠道标注能力（对话 / 语音转写 / 视觉），切换模型不影响其他渠道配置
- **语音转写三引擎**：
  - **本地模型**（faster-whisper，本地离线运行、可一键下载）
  - **系统识别**（Windows 自带语音引擎）
  - **渠道 API**（OpenAI Whisper / 智谱 `glm-asr-2512` / 小米 `mimo-v2.5-asr`）
  - **流式逐字听写**：边说边落字，停止后可让 AI 智能排布成层级大纲
- **AI 助手**：整理文档、生成大纲、一键拆解任务入看板、把想法转成结构化笔记
- **文档提取**：Word / PDF / Markdown / TXT / HTML → 大纲
- **全局聚光灯**：`Ctrl/⌘ + Space` 随时唤起，用自然语言指挥 AI 操作笔记

### 桌面端
- 系统托盘常驻、窗口置顶、关闭到托盘、全局快捷键、深浅色主题
- 数据目录可迁移，一键打包「换电脑迁移包」（.zip）

---

## 📦 下载

**当前版本 v1.6.8** · **[查看全部版本与历史包（Releases）](https://github.com/jiuyue-al/suiji/releases)**

| 平台 | 文件 | 说明 |
|---|---|---|
| Windows 10/11 x64 | `suiji-1.6.8-windows-setup.exe` | NSIS 安装版 |
| Windows 10/11 x64 | `suiji-1.6.8-windows-portable.exe` | 便携版，双击即用 |
| macOS（Apple 芯片 M1–M4） | `suiji-1.6.8-macos-arm64.dmg` | 未签名，见下方提示 |
| macOS（Intel） | `suiji-1.6.8-macos-x64.dmg` | 未签名，见下方提示 |
| Linux x64 | `suiji-1.6.8-linux-x86_64.AppImage` | 免安装：`chmod +x` 后运行（Ubuntu 24.04 需 `--no-sandbox`，程序已默认处理） |
| Linux x64 | `suiji-1.6.8-linux-amd64.deb` | Debian / Ubuntu：`sudo apt install ./xxx.deb` |
| Android 8.0+ | `app-debug.apk` | debug 签名，可直装（内置相机扫描与录音权限） |
| iOS 14+ | `Suiji-unsigned.ipa` | **未签名**，需 Sideloadly / AltStore 侧载 |

### 历史版本

| 版本 | 发布 | 主要内容 |
|---|---|---|
| **v1.6.8** | 2026-12-02 | AI 本地路径只读探查与 Obsidian/Notion 笔记库一键整理导入、全站四语言（简/繁/英/中英）与副窗同步、便利贴分享卡预览（复制/保存 PNG）、浮动速记窗自动保存防丢稿、密码管理与待办提醒 |
| **v1.6.7** | 2026-12-01 | 手机端拍照文档扫描仪与离线/AI 双引擎 OCR、模板中心可视化新建与从文档转模板、项目看板丝滑让位与容器自适应、便利贴终极防糊与自由调大小、自由画板贴边渐进折叠 |
| **v1.6.6** | 2026-12-01 | 时间轴拖拽 Portal 像素跟手、日历圆角拖影、便利贴建立日期与统一设置侧栏 |
| **v1.6.5** | 2026-12-01 | 便利贴锐利字体与 Apple/AI 样式台、双向导图左右双端口与拖线选级别、时间轴实体跨行移动 |
| **v1.6.1–1.6.4** | 2026-12-01 | 真材质自由画板笔刷与三模橡皮擦、黑胶唱片工坊、互动表格与独立内嵌导图、无损图片压缩、Win11 窗口置顶修复、全局 `ThemedSelect` |
| **v1.6.0** | 2026-11-30 | 全域截图标注与 OCR、贴图置顶、自由参考图看板、手机全局智能调板、近 6 个月创作点阵与分享卡 |
| **v1.5.6** | 2026-11-29 | 手机端一体化界面（文档列表 / 胶囊底栏 / 新建面板 / 我的空间）、三档设备布局、设置「手机与触控」页 |
| v1.5.14 | 2026-11-30 | 导览条滚到底部同步、悬停浮动预览（延迟开合不跳动） |
| v1.5.13 | 2026-11-30 | 桌面端更新红点、大纲导航条不再跳、关于页改用真实图标 |
| v1.5.12 | 2026-11-30 | 思维导图重做（多布局 / 多行节点 / 手机编辑面板）、IME 防误提交、Android 版本号自动同步 |
| v1.5.11 | 2026-11-30 | 反馈弱网可靠性：多端点回退 + 本地待发队列 + endpoint 缓存修正 |
| v1.5.10 | 2026-11-29 | 反馈页「一键发送」+「跳转仓库发送」双按钮 |
| v1.5.9 | 2026-11-29 | 黑胶唱机在线曲目与彩胶配色、侧边栏快捷入口与拖拽调宽、语音浮标磁性吸附 |
| v1.5.8 | 2026-11-29 | 反馈支持四种类型 + 模块标签 + 可选静默提交（Cloudflare Worker 中转） |
| v1.5.7 | 2026-11-29 | 设置内「检查更新」与「反馈与支持」（一键提 GitHub Issue） |
| v1.5.6 | 2026-11-29 | 手机端一体化界面（文档列表 / 胶囊底栏 / 新建面板 / 我的空间）、三档设备布局 |
| v1.5.5 | 2026-11-29 | 手机端密度收紧、设置单栏、时间轴可调行高列宽 |
| v1.5.4 | 2026-11-29 | 新增 Linux（AppImage / deb）、移动端顶部栏自适应、底部 Tab 选中态统一 + 点击动效 |
| v1.5.3 | 2026-11-29 | 成就系统（37 枚）、黑胶唱片机、便利贴无限画布、全局字体、多色高亮 |
| v1.3.0 | 2026-11-28 | 首个四端打包版本（语音转写三引擎 / 多 API 渠道 / 五视图） |

> 每个版本都是**独立 tag + 独立 Release**，旧版本的安装包不会被覆盖或删除。

> **macOS 首次打开**：右键 App →「打开」，或执行 `xattr -dr com.apple.quarantine /Applications/随记.app`
> **iOS 安装**：未签名 ipa 不能直装；用 Sideloadly 搭配个人 Apple ID（7 天有效），或自备开发者证书签名。

---

## 🧱 技术栈

| 层 | 选型 |
|---|---|
| 前端 | React 18 + TypeScript 5 + Vite 6 + Tailwind CSS 4 + Zustand |
| 桌面壳 | Electron 33（主进程 IPC：文件、录音转写、托盘、导出） |
| 移动壳 | Capacitor 6（复用同一份 `dist/`） |
| 打包 | electron-builder（Windows NSIS/portable、macOS dmg）+ GitHub Actions |
| 语音 | faster-whisper（本地 CPU int8）/ Windows SAPI / 云 ASR |

---

## 🛠 开发

```bash
npm install

npm run dev          # 浏览器调试（5173）
npm start            # 构建并启动 Electron
npm run build        # 构建前端 dist/ + 主进程 dist-electron/
```

### 本地打包

```bash
npm run pack:win         # Windows 安装包 + 便携版
npm run pack:mac         # macOS dmg（双架构）
npm run pack:mac:arm64   # 仅 Apple 芯片
npm run pack:mac:x64     # 仅 Intel
```

### 五端云端打包（不需要 Xcode / Android Studio）

推送到 GitHub → **Actions** → **Build All Platforms** → **Run workflow**，
约 8–10 分钟产出 Windows / macOS(双架构) / Linux(AppImage+deb) / Android / iOS 五端安装包（Artifacts 可下载，也可自动发 Release）。

细节与签名配置见 **[docs/CLOUD_BUILD.md](docs/CLOUD_BUILD.md)**。

### App 内一键反馈（可选增强）

想启用「点一下就提交到 GitHub Issues」的静默反馈通道（Cloudflare Worker 中转，零服务器运维），
按 **[docs/FEEDBACK_SETUP.md](docs/FEEDBACK_SETUP.md)** 配置即可；不配置也能用预填页 / 复制兜底。

---

## 📁 目录结构

```
electron/         Electron 主进程与 preload（IPC：文件、录音、导出、托盘…）
src/
  components/     界面组件（大纲、导图、白板、看板、便利贴、AI 面板…）
  store/           Zustand 工作区状态与自动保存
  utils/          AI 客户端、音频处理、导入导出、工具函数
  data/           默认模板与初始数据
docs/             打包说明、开发日志
.github/          GitHub Actions 四端打包流水线
capacitor.config.ts  移动端壳配置
```

---

## ⚠️ 已知限制

- **移动端功能不完整**：文件导入导出、字体导入、本地 faster-whisper 都依赖 Electron IPC，
  Capacitor 壳里暂不可用（数据走 localStorage）。需要补 Capacitor 插件桥。
- 安装包**未代码签名**：macOS 需手动放行，iOS 需侧载；上架商店需自备证书。
- 本地语音模型默认 smallest 档（`small`，约 460MB），中文有错字，可在设置里换 `medium` / `large-v3`。

---

## 🤝 发行说明与核心组件边界

随记采用**「核心组件与部分自定义模块开源 + 完整前端与官方正式客户端独立发行」**模式，将开源社区基础版与官方正式版清晰区分：

- **开源范围**：仅开源底层核心数据结构、本地迁移工具与部分基础自定义扩展模块，便于开发者审计本地数据安全、验证无锁定格式并参与基础生态扩展。
- **独立发行范围**：完整前端交互界面、全套美学主题与正式多端客户端独立发行，**不包含在开源仓库范围内**。

### 反馈与交流

| 方式 | 入口 |
|---|---|
| 报 Bug / 提需求 | [新建 Issue](https://github.com/jiuyue-al/suiji/issues/new/choose)，或用 App 内「设置 → 反馈与支持」一键提交 |
| 反馈渠道配置（自建中转） | [docs/FEEDBACK_SETUP.md](docs/FEEDBACK_SETUP.md) |
| 打包与签名 | [docs/CLOUD_BUILD.md](docs/CLOUD_BUILD.md) |

### 版本节奏

每个版本走同一条流水线：**改代码 → 写 `CHANGELOG.md` → 升 `package.json` 版本 → 推 main → Actions 五端构建 → 自动发 Release**。
Release 说明会自动从 `CHANGELOG.md` 对应小节生成，所以更新日志请写成 `## vX.Y.Z` 小节。

---

## 📝 更新记录

- **[CHANGELOG.md](CHANGELOG.md)** —— 每个版本的新增 / 改进 / 修复
- **[docs/开发日志.md](docs/开发日志.md)** —— 记录真实改动、踩坑与未完成项

---

## 许可与版权

**公开仓库当前遵循根目录 [LICENSE](LICENSE)（MIT）**——仓库内的核心层代码可按 MIT 条款使用、修改与分发。

- **开源范围**：底层核心数据结构、`.suiji` 包格式、本地迁移工具与基础自定义扩展（`packages/core`，即 `@suiji/core`）。
- **官方客户端**：完整前端交互、视觉体系、Pro 高阶模块与五端签名安装包由作者九月在**独立私有仓库**维护与发行，不随本仓库公开。
- **品牌与素材**（「随记」名称、图标、界面截图、宣传片与片中音乐）：版权归作者所有，MIT 不涵盖商标与品牌素材。
- **第三方依赖**：遵循各自许可证（Excalidraw、Tesseract.js、faster-whisper、yt-dlp、ffmpeg 等），再分发时保留对应声明。
- **授权沿革**：`v1.6.8` 及更早版本已按 MIT 发布，该授权不可撤回；自 `v1.7.0` 起官方客户端收敛至私有仓库。

### 三档速览

| 档位 | 定位 | 关键差异 |
| :--- | :--- | :--- |
| 免费版 ¥0 | 用得下去 | 无限记录 / 大纲导图 / 截屏 OCR / 手机扫描 / 全部导出 / 本地模型无限免费 / 检查更新永久免费 |
| Pro 买断 | 用得爽、跨设备 | P2P 局域网直连、桌面悬浮套件、看板·图谱·密码箱、进阶画板、自定义云端 API、AI 知识库、视频提取、全套材质；5 台设备、永久更新 |
| Cloud + AI | 不用自己配 | 星芒 AI 托管额度 600 次/月起、异地跨网同步、加密云备份、官方模板素材每月新增 |

详细口径以 `docs/版本与定价方案.md` 为准，官网矩阵与该文件同源。
