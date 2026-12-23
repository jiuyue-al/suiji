<div align="center">

<img src="docs/screenshots/logo.png" width="76" height="76" alt="随记 SuiJi Logo" />

# 随记 · SuiJi

**本地优先的五端知识工作台**

大纲笔记 · 思维导图 · 自由参考板 · 项目看板 · 无限便利贴 · 随记星芒 AI

<br />

<p>
  <a href="https://suijiapp.cn/"><img src="https://img.shields.io/badge/Website-Suiji-5E6AD2?style=flat-square&logo=safari&logoColor=white" alt="官方网站" /></a>
  <a href="https://github.com/jiuyue-al/suiji/releases"><img src="https://img.shields.io/github/v/release/jiuyue-al/suiji?style=flat-square&color=4F46E5&label=Release" alt="Release" /></a>
  <a href="https://github.com/jiuyue-al/suiji/actions/workflows/core-ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/jiuyue-al/suiji/core-ci.yml?style=flat-square&label=%40suiji%2Fcore" alt="Core CI" /></a>
  <a href="https://github.com/jiuyue-al/suiji/stargazers"><img src="https://img.shields.io/github/stars/jiuyue-al/suiji?style=flat-square&color=64748B&label=Stars" alt="Stars" /></a>
</p>

<p>
  <a href="https://suijiapp.cn/">访问官网</a> ·
  <a href="#下载全端安装包">下载安装</a> ·
  <a href="#核心能力">核心能力</a> ·
  <a href="#开源核心层">开源核心层</a> ·
  <a href="CHANGELOG.md">更新日志</a> ·
  <a href="https://github.com/jiuyue-al/suiji/issues/new/choose">问题反馈</a>
</p>

<br />

<img src="docs/media/promo-preview.webp" width="96%" alt="随记产品宣传片预览" />

<p>
  <sub>20 秒自动预览 · <a href="docs/media/suiji-promo.mp4">观看 / 下载 60 秒完整版宣传片 (1080p 60fps · 含配乐)</a></sub>
</p>

</div>

<br />

> 数据全部存在本机，离线可写、无云端锁定；支持 Windows / macOS / Linux / Android / iOS 与离线 PWA 五端协同。
> 授权边界：官方客户端与安装包为专有软件，按 [EULA.md](EULA.md) 授权；核心层 `@suiji/core` 按 [LICENSE](LICENSE) 以 MIT 开源。

---

## 界面一览

<p align="center">
  <img src="docs/screenshots/hero-showcase.png" width="100%" alt="随记 v1.7.5 桌面端与移动端跨端实机界面" />
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/card-outline-mindmap.png" alt="随记 v1.7.5 大纲笔记与思维导图实时分屏" width="100%" />
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/card-refboard.png" alt="随记 v1.7.5 自由参考板" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/card-kanban-sticky.png" alt="随记 v1.7.5 项目看板与便利贴" width="100%" />
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/card-ai.png" alt="随记 v1.7.5 随记星芒 AI" width="100%" />
    </td>
  </tr>
</table>

---

## 核心能力

| 模块 | 核心特性 |
| :--- | :--- |
| **大纲 × 导图 × 画板** | 块级大纲与思维导图实时双向分屏；节点内嵌互动表格与独立导图；内置汉化 Excalidraw 真材质笔刷画板与 25 套手账版式 |
| **参考板 × 便利贴** | 无限画布自由参考板（图片、`.docx` 图文混排、PDF、网页卡片、框选分区与可拖拽连线）；多款手账纸感便利贴与全局速记浮窗 |
| **看板 × 排期 × 图谱** | 看板 / 自由时间轴 / 农历日历三合一视图，支持跨行拖拽改期与一键出图；页面关系图谱、待办暂缓与密码管理保险箱 |
| **随记星芒 AI × 语音** | 内置星芒 AI 与多渠道自定义 API（OpenAI / DeepSeek / 智谱 / MiMo / Ollama）；流式「边说边出字」多语言语音转写与 `Ctrl/⌘ + Space` 全局智能调板 |
| **本地优先 × 隐私同步** | 纯 JSON 落盘、局域网端到端加密 P2P 双端直连（一机一密钥可撤销）；全域截图贴图与离线 OCR；外观配色、墨色浓度与 4 档独立毛玻璃右键风格 |

---

## 下载随记 · 移动版 v1.8.5 和桌面版 v1.8.4

普通版和 Pro 共用安装包，激活后即可用 Pro 功能。安卓用户请保留原应用，直接覆盖安装。

官网直达：**[https://suijiapp.cn/download](https://suijiapp.cn/download)** ｜ 全部版本：**[GitHub Releases](https://github.com/jiuyue-al/suiji/releases)**

| 平台 | 文件 | 说明 |
| :--- | :--- | :--- |
| **Windows 10 / 11 (x64)** | [suiji-1.8.4-windows-setup.exe](https://github.com/jiuyue-al/suiji/releases/download/v1.8.4/suiji-1.8.4-windows-setup.exe) | 标准安装版，支持覆盖升级与软件内一键更新 |
| **Windows 10 / 11 (x64)** | [suiji-1.8.4-windows-portable.exe](https://github.com/jiuyue-al/suiji/releases/download/v1.8.4/suiji-1.8.4-windows-portable.exe) | 免安装便携版，双击即用 |
| **macOS (Apple Silicon M1–M4)** | [suiji-1.8.4-macos-arm64.dmg](https://github.com/jiuyue-al/suiji/releases/download/v1.8.4/suiji-1.8.4-macos-arm64.dmg) | 苹果 M 芯片原生包 |
| **macOS (Intel x64)** | [suiji-1.8.4-macos-x64.dmg](https://github.com/jiuyue-al/suiji/releases/download/v1.8.4/suiji-1.8.4-macos-x64.dmg) | Intel 芯片机型 |
| **Linux (x86_64)** | [suiji-1.8.4-linux-x86_64.AppImage](https://github.com/jiuyue-al/suiji/releases/download/v1.8.4/suiji-1.8.4-linux-x86_64.AppImage) / [suiji-1.8.4-linux-amd64.deb](https://github.com/jiuyue-al/suiji/releases/download/v1.8.4/suiji-1.8.4-linux-amd64.deb) | 通用免安装与 Ubuntu / Debian 安装包 |
| **Android 8.0+** | [suiji-1.8.5-android.apk](https://github.com/jiuyue-al/suiji/releases/download/v1.8.5-mobile/suiji-1.8.5-android.apk) | 手机与平板原生安装包（内置拍照文档扫描） |
| **iOS / iPadOS 14+** | [suiji-1.8.5-ios-unsigned.ipa](https://github.com/jiuyue-al/suiji/releases/download/v1.8.5-mobile/suiji-1.8.5-ios-unsigned.ipa) | 未签名包，支持侧载安装 |
| **浏览器 / 离线 PWA** | [suiji-1.8.5-pwa-offline.zip](https://github.com/jiuyue-al/suiji/releases/download/v1.8.5-mobile/suiji-1.8.5-pwa-offline.zip) | 静态托管，支持添加到主屏幕离线使用 |

<details>
<summary>平台首次安装提示（macOS / Linux / iOS）</summary>

- **macOS**：当前安装包未公证签名，首次打开请右键 App →「打开」，或执行：
  ```bash
  xattr -dr com.apple.quarantine /Applications/随记.app
  ```
- **Linux**：AppImage 需先赋予执行权限 `chmod +x suiji-*.AppImage`；Debian / Ubuntu 可执行 `sudo apt install ./suiji-*.deb`。
- **iOS**：未签名 `.ipa` 需通过 Sideloadly / AltStore / TrollStore 自签侧载。

</details>

<details>
<summary>查看历史版本演进（v1.3.0 ～ v1.8.4）</summary>

| 版本 | 日期 | 主要更新 |
| :--- | :--- | :--- |
| **v1.8.4** | 2026-12-23 | 账号权益恢复与手机写作、分享和选餐优化 |
| **v1.8.3** | 2026-12-23 | 昵称与头像保存优化、反馈页模块裁切修复 |
| **v1.8.2** | 2026-12-23 | 登录前后均可查看和复制本机设备码 |
| **v1.8.1** | 2026-12-23 | 手机与电脑分组登录、密码库防护、Android 相册与文档导出、官网下载入口 |
| **v1.8.0** | 2026-12-23 | 随记账号、设计工作室、AI 海报、换机迁移与手机交互优化 |
| **v1.7.6** | 2026-12-19 | 官方直连、多线路回退和分段续传 |
| **v1.7.5** | 2026-12-18 | 手机首页、手势、设置与编辑快捷栏重构，新增相册识字并优化导图和选餐；电脑视频兼容下载与更新提速，补齐手机本地备份、安卓 WebDAV 与 Pro 授权恢复 |
| **v1.7.2** | 2026-12-12 | 本地知识库扫描、安卓离线 OCR 与应用内更新 |
| **v1.7.0** | 2026-12-10 | 局域网加密 P2P 双端同步、应用内双轨一键更新、流式语音与多语言跟随、参考板底部创作坞与 `.docx` 图文混排、独立 4 档亮白毛玻璃右键风格、看板极简短彩条与自研日历 |
| **v1.6.8** | 2026-12-02 | AI 本地路径只读探查与外部笔记库整理导入、全站四语言（简/繁/英/中英）与副窗同步、便利贴分享卡预览、浮动速记窗自动落盘、密码管理与待办提醒 |
| **v1.6.7** | 2026-12-01 | 手机端拍照文档扫描仪（双引擎 OCR）、模板中心可视化新建、项目看板自适应布局、便利贴防糊渲染、自由画板渐进折叠 |
| **v1.6.0–1.6.6** | 2026-11-30 | 全域截图标注/贴图/OCR、自由参考图看板、真材质笔刷画板、黑胶唱片工坊、互动表格与独立内嵌导图 |
| **v1.5.0–1.5.14** | 2026-11-29 | 手机端一体化界面、三阶响应式适配、Linux 双格式支持、成就系统与思维导图重构 |
| **v1.3.0** | 2026-11-28 | 首个多端打包版本，支持大纲/导图/画板/看板与三引擎语音转写 |

完整记录请见 [CHANGELOG.md](CHANGELOG.md)。

</details>

---

## 开源核心层

本仓库公开**可审计的核心数据结构与本地工具**，确保你的笔记格式透明、无供应商锁定：

| 仓库包含 | 独立发行范围 |
| :--- | :--- |
| `packages/core`（`@suiji/core`）：数据模型、大纲树操作、`.suiji` 包格式与单测（MIT） | 完整前端交互界面与全套美学视觉体系 |
| `tools/`：本地数据迁移与格式转换脚本 | 桌面端 / 移动端正式客户端源码 |
| `latest.json` 与 `CHANGELOG.md`：版本分发清单与更新记录 | 许可证签发与云端托管服务 |

```bash
npm install && npm test   # 运行 @suiji/core 单元测试
```

**数据格式承诺**：纯 JSON 落盘、无封闭数据库；字段只增不删，旧版读取新版文件时未知字段原样保留；图片内联 DataURL，换机迁移不依赖任何外部 CDN。

---

## 版本与授权

| 档位 | 定位 | 核心覆盖 |
| :--- | :--- | :--- |
| **普通版** | 开箱即写 | 大纲、导图、基础画板、待办、单篇导出、手机本地备份、桌面截图与 OCR、本地模型。星芒 AI 和高阶画板排版各可体验 3 次 |
| **Pro 买断** | 跨端与深度创作 | 局域网 P2P 加密同步、桌面悬浮套件、项目看板/关系图谱/密码箱、进阶画板与参考板、自定义云端 API、全套视觉材质与双机激活 |

WebDAV 可试用 7 天，电脑和平板的全量 JSON 备份共用本机试用期。测试连接不计时。试用结束后需激活 Pro 才能继续使用这些备份功能。局域网直连仅限 Pro。

详细规则以 [docs/版本与定价方案.md](docs/版本与定价方案.md) 及 [官方网站](https://suijiapp.cn/) 为准。

- **开源协议**：`packages/core` 按根目录 [LICENSE](LICENSE) 以 MIT 开源；官方客户端安装包与更新资产按 [EULA.md](EULA.md) 授权。
- **反馈入口**：在应用内打开「设置 → 反馈与支持」一键提交，或在 [GitHub Issues](https://github.com/jiuyue-al/suiji/issues/new/choose) 留言。
