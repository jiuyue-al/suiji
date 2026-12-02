# 四端云端打包（Windows / macOS / Android / iOS）

本仓库已配置好 **Capacitor 原生移动端工程** 与 **GitHub Actions 一键四端打包**。
你的电脑不需要 Xcode、不需要 Java/Android SDK —— 全部在 GitHub 的云端机器上编译。

---

## 1. 一次性准备

1. 把本项目推到一个 GitHub 仓库（**私有仓库也可以**）：
   ```bash
   cd mubu-next
   git init
   git add -A
   git commit -m "chore: 四端打包配置"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/<仓库名>.git
   git push -u origin main
   ```
2. 打开仓库 → **Actions** 标签 → 左侧 **Build All Platforms** → 右侧 **Run workflow** → 绿色按钮。
3. 等 5–8 分钟，进这次运行页面底部 **Artifacts** 下载：

| Artifact | 内容 | 说明 |
|---|---|---|
| `suiji-windows` | `随记-安装包-<版本>.exe`、`随记-轻量免安装版-<版本>.exe` | NSIS 安装包 + 便携版 |
| `suiji-macos-arm64` | `随记-<版本>-arm64.dmg` | Apple 芯片（M1/M2/M3/M4） |
| `suiji-macos-x64` | `随记-<版本>-x64.dmg` | Intel Mac |
| `suiji-android` | `app-debug.apk` | 可直接安装（debug 签名） |
| `suiji-ios-ipa` | `Suiji-unsigned.ipa` | **未签名**，需侧载工具安装，见下 |

> 也可以打 tag 触发：`git tag v1.3.1 && git push --tags`。

---

## 2. 安装这些产物的注意事项

### Windows
直接双击 `.exe`。首次运行 SmartScreen 可能提示"未知发布者" → 更多信息 → 仍要运行。

### macOS（未签名）
首次打开会被 Gatekeeper 拦。**右键点 App → 打开**，或终端执行：
```bash
xattr -dr com.apple.quarantine /Applications/随记.app
```

### Android
下载 `app-debug.apk` 传到手机安装（需允许"未知来源"）。debug 签名不能上架应用商店，仅供自用测试。

### iOS（未签名 ipa）
未签名 ipa 不能直接装，需要侧载工具，任选其一：

- **Sideloadly**（Windows/macOS 都能用，用你的个人 Apple ID 签名，7 天有效）
- **AltStore / SideStore**（需一台常开的电脑做 AltServer）
- 有 Apple Developer 账号（$99/年）时，可用 Xcode 或 `ios-deploy` 安装

**如果你有开发者证书**，可以在仓库 Settings → Secrets 里配置好，我可以再把 iOS 任务改成签名打包（见第 4 节）。

---

## 3. 本地（可选）验证移动端壳

不需要 Xcode/SDK 也能先跑通"同步"这一步：

```bash
npm install          # 安装 Capacitor
npm run build:web    # 产出 dist/
npx cap add android  # 首次生成 android/ 工程目录
npx cap sync         # 把 dist/ 拷进原生工程
```

- 装了 Android Studio 才能 `npx cap open android` 跑真机
- 想在浏览器里预览移动端表现：`npm run dev`，用手机浏览器访问电脑局域网 IP

---

## 4. 可选：签名的正式包

### Android（正式签名 apk / aab）
1. 生成 keystore：
   ```bash
   keytool -genkey -v -keystore release.keystore -alias suiji \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
2. 转 base64 并加到仓库 Secrets：
   ```
   ANDROID_KEYSTORE_BASE64   = base64(release.keystore)
   ANDROID_KEYSTORE_PASSWORD = 你的 store 密码
   ANDROID_KEY_ALIAS         = suiji
   ANDROID_KEY_PASSWORD      = 你的 key 密码
   ```
3. 再次 Run workflow，会自动额外产出 `app-release.apk`。

### iOS（签名 ipa）
需要 Apple Developer 账号与证书（`.p12` + 描述文件 `.mobileprovision`）。把这两样转 base64 存成 Secrets 后，我可以把 `ios` 任务改成 `xcodebuild -exportArchive` 的签名流程。

### macOS 签名 + 公证
同理需要 `Developer ID Application` 证书与 App Store Connect API Key，配置后可消掉 Gatekeeper 提示。

---

## 5. ⚠️ 移动端能力缺口（重要，别当没看见）

桌面端很多功能是经 **Electron 主进程 IPC** 实现的（文件读写、音频转写、系统通知、窗口控制、批量格式转换、本地模型等）。
移动端没有这层 `window.electronAPI`，因此首批构建出来的 App：

| 能力 | 移动端现状 |
|---|---|
| 大纲编辑 / 思维导图 / 画板 / 便利贴 / 看板 | ✅ 正常（纯前端 + localStorage） |
| 数据持久化 | ⚠️ 走浏览器 localStorage（空间有限、清缓存会丢） |
| 语音转写 | ⚠️ 只能用「API 引擎」（小米/智谱等），本地 faster-whisper 不可用 |
| 导入/导出 docx、pdf、字体 | ❌ 依赖 Electron 文件系统，暂不可用 |
| 桌面窗口相关（置顶/托盘/聚光灯） | ❌ 移动端无意义，已自然失效 |

要让移动端功能完整，下一步需要补 **Capacitor 插件桥**：
`@capacitor/filesystem`（文件）、`@capacitor/share`（导出分享）、
`@capacitor-community/sqlite` 或 IndexedDB 封装（数据）、
录音用 `@capacitor-community/voice` 或 `@capacitor/microphone`。

这些我可以按优先级逐个接（建议：数据持久化 → 文件导入导出 → 语音），
但那是新的一轮工程，不是改个配置能完成的。

---

## 6. 常见失败排查

| 现象 | 原因 / 处理 |
|---|---|
| Android 任务在 `cap add android` 报错 | 仓库里已有 `android/` 但缺 `cap sync`；脚本已用 `if [ ! -d android ]` 兜底，本地则先删掉 `android/` 再跑 |
| iOS 归档失败 `No signing certificate` | 正常，未签名分支已加 `CODE_SIGNING_ALLOWED=NO`；若仍失败，检查是否用了付费开发者专属 capability |
| macOS 任务 30 分钟超时 | Electron 二进制下载慢；重跑一次即可（runner 有缓存） |
| Windows 产物缺失 | 检查 `release/` 目录名是否被 `electron-builder` 的 `directories.output` 改过 |
| Actions 无法触发 | 仓库 Actions 被禁用：Settings → Actions → General → Allow all actions |

---

## 7. 相关文件

- `capacitor.config.ts` —— 移动端壳配置（appId `com.suiji.app`，webDir `dist`）
- `.github/workflows/build-all-platforms.yml` —— 四端并行打包流水线
- `package.json` —— 新增 `cap:*` 脚本、Capacitor 依赖、mac dmg 双架构配置
