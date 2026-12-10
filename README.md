# 随记 · SuiJi

[![Latest release](https://img.shields.io/github/v/release/jiuyue-al/suiji?label=release&color=5e6ad2)](https://github.com/jiuyue-al/suiji/releases) [![Stars](https://img.shields.io/github/stars/jiuyue-al/suiji?style=social)](https://github.com/jiuyue-al/suiji/stargazers) [![Platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20iOS%20%7C%20Android-5e6ad2)](#下载)

> 本地优先的大纲笔记 × 思维导图 × 白板画板 × 项目看板 × 参考板 × AI 语音。
> 数据全在本机，不登录、零广告、零订阅，不联网也能写；同一 Wi-Fi 下手机和电脑直连同步。

![产品宣传片预览](docs/media/promo-preview.gif)

[▶ 完整版 16 秒（1080p · 含配乐）](https://github.com/jiuyue-al/suiji/raw/main/docs/media/suiji-promo-1.7.mp4)

![大纲与思维导图实时分屏](docs/screenshots/split-view.png)

## 下载

**当前版本 v1.7.0** · 全部版本与历史包见 [Releases](https://github.com/jiuyue-al/suiji/releases)

| 平台 | 安装包 | 说明 |
| :-- | :-- | :-- |
| Windows 10/11 x64 | `suiji-1.7.0-windows-setup.exe` | 安装版，可覆盖升级并保留数据 |
| Windows 10/11 x64 | `suiji-1.7.0-windows-portable.exe` | 便携版，双击即用 |
| macOS（Apple 芯片 M1–M4） | `suiji-1.7.0-macos-arm64.dmg` | 未签名，首次右键「打开」 |
| macOS（Intel） | `suiji-1.7.0-macos-x64.dmg` | 同上 |
| Linux x64 | `suiji-1.7.0-linux-x86_64.AppImage` | `chmod +x` 后运行 |
| Linux x64 | `suiji-1.7.0-linux-amd64.deb` | `sudo apt install ./xxx.deb` |
| Android 8.0+ | `suiji-1.7.0-android.apk` | 直接安装，可覆盖升级 |
| iOS 14+ | `suiji-1.7.0-ios-unsigned.ipa` | 未签名，需 Sideloadly / AltStore 侧载 |
| 浏览器 / 局域网部署 | `suiji-1.7.0-pwa-offline.zip` | 解压到静态服务器，可「添加到主屏幕」离线使用 |

> macOS 未签名：`xattr -dr com.apple.quarantine /Applications/随记.app`；Android 覆盖安装失败时先导出 `.suiji` 备份再卸载重装。

## v1.7.0 更新了什么

- **手机 ⇄ 电脑局域网同步**：同一 Wi-Fi 扫码配对即双向增量同步，AES-256-GCM 端到端加密，数据不经任何服务器。
- **应用内一键更新**：应用内下载并「重启并更新」，笔记与激活状态保留；小版本走 6–8 MB 增量热补丁。
- **语音「边说边出字」**：四类输入口实时逐字落字，简体 / 繁体 / 中英混合 / 英文各自正确输出。
- **参考板「无边记」**：视频、文档与网页卡片原地预览，`.docx` 图文混排，分区与连线绘图。
- **看板、图谱与撤销**：极简短彩条看板 + 自研白瓷日历、图谱 5 套配色、撤销按功能域隔离。

完整日志见 [CHANGELOG.md](CHANGELOG.md)。

## 界面

**我的文档** —— 文件夹 + 分类标签，网格 / 画廊 / 表格 / 列表四种视图

![我的文档](docs/screenshots/overview.png)

**项目看板** —— 极简短彩条列头，卡片带排期，可切时间轴与日历

![项目看板](docs/screenshots/kanban.png)

**自由参考板** —— 图片、文档、网页卡片随意摆放，框选分区、直线曲线连线

![自由参考板](docs/screenshots/refboard.png)

## 能做什么

- **大纲笔记**：无限层级、拖拽重排、多标签分类、内嵌表格、图片与公式
- **思维导图**：与大纲实时分屏，双向同步生长，多布局与多行节点
- **白板 / 手账**：真材质笔刷、三模橡皮擦、AI 转画板
- **项目看板**：看板 / 时间轴 / 日历三视图，卡片排期与拖拽改期
- **参考板**：图片、视频、文档、网页卡片与连线分区，像「无边记」一样拼灵感
- **AI 与语音**：全局星芒 AI 整理、拆解任务入看板；流式语音听写、录音转文字
- **截图 / OCR / 贴图**：全域截图标注、离线 OCR、贴图置顶
- **多端**：Windows / macOS / Linux 桌面端，iOS / Android 移动端与离线 PWA
- **本地优先**：纯 JSON 落盘，数据目录可迁移，一键打包「换电脑迁移包」

<details>
<summary>展开更多功能</summary>

- 全局聚光灯 `Ctrl/⌘ + Space` 唤起，用自然语言指挥 AI 操作笔记
- 密码保险箱、便利贴、页面关系图、模板中心、黑胶唱片工坊
- 文档提取：Word / PDF / Markdown / TXT / HTML → 大纲
- 内置表格与导图、无损图压、分享长图导出（PNG / HTML / PDF / Markdown / Word）
- 四语言界面（简体 / 繁體 / English / 中英混合），简繁转换离线完成
- 局域网 P2P 同步、一键导出标准 `.ics` 日程

</details>

## 关于本仓库

本仓库只放**可审计的核心层**，不含官方客户端源码。

| 这里有什么 | 这里没有什么 |
| :-- | :-- |
| `@suiji/core`：数据模型、大纲树操作、`.suiji` 分享包格式（MIT） | 完整前端交互与视觉体系 |
| 本地数据迁移工具（`tools/`） | 桌面 / 移动端客户端源码 |
| 分发清单 `latest.json` 与各版本更新日志 | 许可证签发、云端服务实现 |

```bash
# 直接用源码（无构建步骤，Node 20+）
npm install
npm test                      # 10 项单元测试

# 或在你的项目里引用
#   import { outlineToMarkdown, parseSharePackage } from '@suiji/core'
```

**数据格式承诺**：纯 JSON 落盘、无数据库；字段只增不删，旧版本读新文件时未知字段原样保留；文档图片内联 DataURL，迁移不依赖任何 CDN。

客户端为闭源官方发行版：`v1.6.8` 及更早的公开版本曾按 MIT 发布，该授权不可撤回。版本与定价见 [docs/版本与定价方案.md](docs/版本与定价方案.md)。

## 许可

- `packages/core` 及 `tools/`：**MIT**
- 官方客户端与 Releases 中的安装包：**专有软件**，按 [EULA.md](EULA.md) 授权 —— MIT 不适用于安装包与更新资产

---

> 反馈与需求：本仓 [Issues](https://github.com/jiuyue-al/suiji/issues)。安装包与更新清单均由此仓 Releases 分发，客户端「检查更新」读取的就是这里的 `latest.json`。
