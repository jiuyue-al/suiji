# 反馈通道配置（可选）

随记的「设置 → 反馈与支持」有三条提交路径，**默认就能用，不需要任何配置**：

| 路径 | 需要配置 | 用户体验 |
|---|---|---|
| **GitHub 预填页**（默认） | 不需要 | 点「提交到 GitHub」→ 浏览器打开已填好的 Issue 页 → 点一次 Submit |
| **复制反馈全文**（兜底） | 不需要 | 复制成 Markdown，粘到任意地方 |
| **静默一键提交**（推荐） | 需要一个轻量中转 Worker + 仓库 Secret | 点一下就提交完成，不跳浏览器、不用登录 GitHub |

本文说明第 3 条怎么配。**零服务器运维**（Cloudflare Worker 基础额度 10 万次/天，随记的反馈量远远用不到）。

---

## 为什么需要中转

前端代码里不能放 GitHub Token（打包后任何人都能看到），所以由一个小 Worker 代持 Token：

```
App  ──POST /──▶  Cloudflare Worker  ──Authorization: Bearer (secret)──▶  GitHub Issues API
```

Worker 代码就在仓库里：`scripts/feedback-worker.js`（约 100 行，只做「建 Issue」一件事）。

---

## 第一步：部署 Worker（约 2 分钟）

1. 打开 <https://dash.cloudflare.com> → 左侧 **Workers & Pages** → **Create** → **Worker**
2. 名字随意，例如 `suiji-feedback` → **Deploy**
3. 点 **Edit code**，把 `scripts/feedback-worker.js` 的**全部内容**粘贴进去，覆盖默认示例代码
4. **Deploy**
5. 记下地址，形如：

   ```
   https://suiji-feedback.<你的子域>.workers.dev
   ```

**自检**：浏览器直接访问这个地址会返回

```json
{"ok":false,"error":"Method Not Allowed"}
```

说明 Worker 已跑起来（它只接受 POST，返回 405 是**正常**的）。

---

## 第二步：创建 GitHub Token（约 1 分钟）

1. GitHub 右上角头像 → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**
2. 配置：

   | 项 | 值 |
   |---|---|
   | Token name | `suiji-feedback-worker` |
   | Expiration | 90 天（到期前换掉） |
   | Repository access | **Only select repositories** → `jiuyue-al/suiji` |
   | Permissions → **Issues** | **Read and write** |

3. 生成后**立刻复制**（`github_pat_` 开头，页面关掉就看不到了）

> 权限只给 Issues 就够，别勾 Contents / Actions 等，泄露风险更小。

---

## 第三步：把 Token 存进 Worker（约 1 分钟）

1. 回到 Cloudflare Worker 页面 → 你的 Worker → **Settings** → **Variables and Secrets**
2. **Add** →
   - Type: **Secret**
   - Variable name: `GITHUB_TOKEN`
   - Value: 刚才复制的 `github_pat_…`
3. **Save and deploy**

**自检**（PowerShell / 终端）：

```powershell
curl.exe -X POST "https://suiji-feedback.<你的子域>.workers.dev" `
  -H "Content-Type: application/json" `
  -d '{"title":"[Test] 中转连通性","body":"来自本地 curl 的测试","label":"question"}'
```

- 返回 `{"ok":true,"number":1,...}` → 成功，去仓库 Issues 里能看到这条测试 Issue
- 返回 `{"ok":false,"error":"服务端未配置 GITHUB_TOKEN"}` → 第三步没生效，重新检查 Secret
- 返回 `401` → Token 无效或没给 Issues 权限

测试完记得把那条测试 Issue 关掉。

---

## 第四步：告诉构建流程 Worker 地址（约 1 分钟）

1. 打开 <https://github.com/jiuyue-al/suiji/settings/secrets/actions>
2. **New repository secret**
   - Name：`VITE_FEEDBACK_ENDPOINT`
   - Secret：`https://suiji-feedback.<你的子域>.workers.dev`（**不要**带结尾斜杠）
3. 保存

构建流水线已经在用这个 secret（`.github/workflows/build-all-platforms.yml` 里注入到 `npm run build`），所以：

> ⚠️ **必须重新构建一次安装包**，这个地址是在**构建时**打进前端的。改完 secret 后重新跑一次 `Build All Platforms` 即可。

---

## 第五步：验证 App 内的效果

装上新构建的包 → 设置 → **反馈与支持** → 填一句话 → 点「一键发送」：

- 成功后提示「已提交」，几秒内 GitHub Issues 会出现该条
- 若 Worker 不可用，会自动降级（分享 / 复制 / 打开预填页），不会卡住

---

## 国内网络与稳定性（重要）

默认中转地址是 `https://suiji-feedback.suiji-app.workers.dev`。`*.workers.dev` 在国内**偶尔不稳定**（被墙/抖动/超时），所以 App 侧做了三层兜底：

1. **多端点依次尝试**：`src/utils/feedback.ts` 里的 `DEFAULT_FEEDBACK_ENDPOINTS` 是有序候选列表，单址超时 6 秒，失败自动换下一个
2. **本地待发队列**：全部地址都失败时，内容存进 localStorage（`suiji_feedback_pending_queue_v1`，最多 20 条）；下次打开「反馈与支持」页会**自动补发**，也可以点提示条上的「立即重试」
3. **跳转仓库发送**：直接开 GitHub 预填页，不依赖中转（只要 github.com 能开就行）

### 想更稳：给 Worker 绑自定义域名

`workers.dev` 之外的**自有域名**在国内通常更稳（Cloudflare 的 CNAME 接入一般能通）：

1. Cloudflare Dashboard → 你的域名 → **DNS** → 添加记录：
   - 类型 `CNAME`，名称如 `fb`，目标 `suiji-feedback.suiji-app.workers.dev`（开橙色小云朵）
2. 同一域名 → **Workers Routes**（或 Worker → Settings → Domains & Routes）→ **Add custom domain** → 填 `fb.你的域名.com`
3. 等证书签发（1～2 分钟），访问 `https://fb.你的域名.com` 应返回 `405`
4. 把这个地址加到 `DEFAULT_FEEDBACK_ENDPOINTS` **数组最前面**（代码里预留了位置），然后重新构建发版

```ts
export const DEFAULT_FEEDBACK_ENDPOINTS: string[] = [
  'https://fb.你的域名.com',                 // 国内更稳，优先
  'https://suiji-feedback.suiji-app.workers.dev',
];
```

> 不想改代码也行：把域名写进 `latest.json` 的 `feedbackEndpoint` 字段，App 会在运行时读取并优先使用（6 小时内缓存一次成功结果；失败不缓存）。

---

## 可选加固（建议日后加）

Worker 目前允许任意来源调用。担心被滥用可以加：

1. **来源白名单**：只接受来自 `github.com` 或你自己的域名 Referer
2. **简单限流**：按 IP 每分钟 N 次（用 Cache API 或 Durable Object）
3. **内容长度**：Worker 已截断标题 120 字、正文 6000 字
4. **落库留痕**：把每次提交同时写进 Cloudflare KV，便于排查

需要的话我可以补一个带白名单 + 限流的版本。

---

## 常见问题

| 现象 | 原因 / 处理 |
|---|---|
| App 里点「一键发送」仍跳浏览器 | 构建时没注入 `VITE_FEEDBACK_ENDPOINT`（secret 是后加的？）→ 重新构建 |
| Worker 返回 `服务端未配置 GITHUB_TOKEN` | Secret 名字必须**正好**是 `GITHUB_TOKEN`，且要 Save and deploy |
| 返回 401 / 403 | Token 过期、或没开 Issues 写权限、或没选对仓库 |
| 预填页打开后提示标签不存在 | 仓库需要 `bug` / `enhancement` / `question` 三个标签（已建好） |
| 想换 Token | 生成新的 → 更新 Worker Secret → 旧的立即失效 |

---

## 相关文件

- `scripts/feedback-worker.js` —— Worker 源码
- `src/utils/feedback.ts` —— 前端提交逻辑（含降级链）
- `.github/workflows/build-all-platforms.yml` —— 构建时注入 `VITE_FEEDBACK_ENDPOINT`
