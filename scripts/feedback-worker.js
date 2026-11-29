/**
 * 随记 (SuiJi) — 免跳转一键反馈中转接口 (Cloudflare Worker / 免费额度 10 万次/天)
 *
 * 部署步骤（约 1 分钟）：
 * 1. 登录 https://dash.cloudflare.com -> Workers & Pages -> Create Worker
 * 2. 将本文件代码粘贴进去并点击 Deploy，得到地址如 https://suiji-feedback.xxx.workers.dev
 * 3. 在 Worker 的 Settings -> Variables and Secrets 中添加 Secret：
 *      GITHUB_TOKEN = 你的 GitHub Fine-grained PAT（仅需给 jiuyue-al/suiji 开启 Issues: Read & write 权限）
 * 4. 在本地或 GitHub Actions 构建环境变量中设置：
 *      VITE_FEEDBACK_ENDPOINT=https://suiji-feedback.xxx.workers.dev
 *    之后 Windows / macOS / iOS / Android / 网页版 点击「一键发送反馈」即可直接提交到 GitHub Issues，无需跳转！
 */

const REPO = 'jiuyue-al/suiji';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ ok: false, error: 'Method Not Allowed' }), {
        status: 405,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    try {
      const data = await request.json();
      const title = String(data?.title || '').trim().slice(0, 120);
      const body = String(data?.body || '').trim().slice(0, 6000);
      const label = ['bug', 'enhancement', 'question'].includes(data?.label)
        ? data.label
        : 'bug';

      if (!title && !body) {
        return new Response(JSON.stringify({ ok: false, error: '反馈内容不能为空' }), {
          status: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }

      if (!env.GITHUB_TOKEN) {
        return new Response(JSON.stringify({ ok: false, error: '服务端未配置 GITHUB_TOKEN' }), {
          status: 500,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }

      const ghRes = await fetch(`https://api.github.com/repos/${REPO}/issues`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.GITHUB_TOKEN}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'User-Agent': 'Suiji-Feedback-Worker/1.0',
        },
        body: JSON.stringify({
          title: title || '[反馈] 用户提交了一条新反馈',
          body,
          labels: [label],
        }),
      });

      const ghJson = await ghRes.json();
      if (!ghRes.ok) {
        return new Response(
          JSON.stringify({ ok: false, error: ghJson?.message || 'GitHub API 提交失败' }),
          {
            status: 502,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          }
        );
      }

      return new Response(
        JSON.stringify({
          ok: true,
          issueNumber: ghJson.number,
          issueUrl: ghJson.html_url,
        }),
        {
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    } catch (err) {
      return new Response(
        JSON.stringify({ ok: false, error: err?.message || '请求解析失败' }),
        {
          status: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }
  },
};
