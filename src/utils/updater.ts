/**
 * 软件更新检查：直接读 GitHub Releases（公开仓库，无需 token）
 * 桌面端 / 手机端 / 网页版共用同一套逻辑：不依赖 Electron，只在桌面端多一步「打开下载页」。
 */

export const UPDATE_REPO = 'jiuyue-al/suiji';

const DISMISSED_UPDATE_KEY = 'suiji_dismissed_update_v1';

export function getDismissedUpdateVersion(): string {
  try {
    return normalizeVersion(window.localStorage.getItem(DISMISSED_UPDATE_KEY) || '');
  } catch {
    return '';
  }
}

export function setDismissedUpdateVersion(version: string): void {
  try {
    const clean = normalizeVersion(version);
    if (clean) window.localStorage.setItem(DISMISSED_UPDATE_KEY, clean);
    else window.localStorage.removeItem(DISMISSED_UPDATE_KEY);
  } catch {
    // ignore storage quota / private mode
  }
}

export type ReleaseAsset = { name: string; size: number; url: string };

export type ReleaseInfo = {
  tag: string;
  version: string;
  notes: string;
  pageUrl: string;
  publishedAt: string;
  assets: ReleaseAsset[];
};

export type UpdateCheckResult =
  | { status: 'latest'; current: string; latest: string; pageUrl: string }
  | {
      status: 'available';
      current: string;
      latest: string;
      pageUrl: string;
      notes: string;
      asset: ReleaseAsset | null;
      platform: PlatformKind;
      platformLabel: string;
      publishedAt: string;
    };

/** 去掉前缀 v，便于比较 */
export function normalizeVersion(v: string): string {
  return String(v || '').trim().replace(/^v/i, '');
}

/** 语义化版本比较：返回 -1 / 0 / 1（够用即可，忽略 build metadata） */
export function compareVersions(a: string, b: string): number {
  const pa = normalizeVersion(a).split(/[.-]/).map((x) => Number.parseInt(x, 10) || 0);
  const pb = normalizeVersion(b).split(/[.-]/).map((x) => Number.parseInt(x, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}

export type PlatformKind = 'windows' | 'macos' | 'linux' | 'android' | 'ios' | 'web';

export function detectPlatform(): PlatformKind {
  if (typeof navigator === 'undefined') return 'web';
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  if (/Macintosh|Mac OS X/i.test(ua)) return 'macos';
  if (/Windows/i.test(ua)) return 'windows';
  if (/Linux/i.test(ua)) return 'linux';
  return 'web';
}

export function getPlatformLabel(platform: PlatformKind): string {
  switch (platform) {
    case 'windows':
      return 'Windows 安装版';
    case 'macos':
      return 'macOS 安装包';
    case 'linux':
      return 'Linux 安装包';
    case 'android':
      return 'Android APK';
    case 'ios':
      return 'iOS / iPadOS 安装包';
    default:
      return '本平台安装包';
  }
}

export function formatAssetSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** 从 release 资产里挑最合适当前平台的安装包（所有端均优先匹配支持覆盖升级的安装包） */
export function pickAssetForPlatform(assets: ReleaseAsset[], platform = detectPlatform()): ReleaseAsset | null {
  if (!assets?.length) return null;
  const find = (re: RegExp) => assets.find((a) => re.test(a.name)) ?? null;
  switch (platform) {
    case 'windows':
      return find(/windows-setup\.exe$/i) ?? find(/windows.*\.exe$/i) ?? find(/\.exe$/i);
    case 'macos': {
      const isIntel = typeof navigator !== 'undefined' && /Intel/i.test(navigator.userAgent) && !/arm64|aarch64/i.test(navigator.userAgent);
      // 现代 Apple Silicon Safari 也上报 Intel Mac，默认仍优先 arm64，仅在明确缺失 arm64 时回退 x64
      return !isIntel
        ? find(/macos-arm64\.dmg$/i) ?? find(/macos-x64\.dmg$/i) ?? find(/\.dmg$/i)
        : find(/macos-arm64\.dmg$/i) ?? find(/macos-x64\.dmg$/i) ?? find(/\.dmg$/i);
    }
    case 'linux':
      return find(/\.deb$/i) ?? find(/\.AppImage$/i);
    case 'android':
      return find(/release.*\.apk$/i) ?? find(/\.apk$/i);
    case 'ios':
      return find(/\.ipa$/i);
    default:
      return find(/windows-setup\.exe$/i) ?? assets[0];
  }
}

export async function fetchLatestRelease(): Promise<ReleaseInfo> {
  // 优先 GitHub API（含完整说明与资产）；被限流（403/429）时回退到仓库内的 latest.json
  try {
    const res = await fetch(`https://api.github.com/repos/${UPDATE_REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
    });
    if (res.ok) {
      const j = (await res.json()) as {
        tag_name?: string;
        body?: string;
        html_url?: string;
        published_at?: string;
        assets?: { name: string; size: number; browser_download_url: string }[];
      };
      const tag = j.tag_name || '';
      if (tag) {
        return {
          tag,
          version: normalizeVersion(tag),
          notes: (j.body || '').trim(),
          pageUrl: j.html_url || `https://github.com/${UPDATE_REPO}/releases`,
          publishedAt: j.published_at || '',
          assets: (j.assets || []).map((a) => ({ name: a.name, size: a.size, url: a.browser_download_url })),
        };
      }
    }
  } catch {
    // 网络错误 / CORS 失败 → 走下面的回退
  }

  // 回退链：raw.githubusercontent → jsDelivr（都是公开、免 token、限流宽松的镜像）
  const mirrors = [
    `https://raw.githubusercontent.com/${UPDATE_REPO}/main/latest.json`,
    `https://cdn.jsdelivr.net/gh/${UPDATE_REPO}@main/latest.json`,
  ];
  let fallback: Response | null = null;
  for (const url of mirrors) {
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (r.ok) {
        fallback = r;
        break;
      }
    } catch {
      // 继续尝试下一个镜像
    }
  }
  if (!fallback) throw new Error('无法获取版本信息（API 限流且镜像不可用）');
  const m = (await fallback.json()) as {
    version?: string;
    tag?: string;
    notes?: string;
    pageUrl?: string;
    releasesUrl?: string;
    publishedAt?: string;
    assets?: { name: string; url: string }[];
  };
  const version = normalizeVersion(m.version || m.tag || '');
  if (!version) throw new Error('版本清单格式不正确');
  return {
    tag: m.tag || `v${version}`,
    version,
    notes: (m.notes || '').trim(),
    pageUrl: m.pageUrl || `https://github.com/${UPDATE_REPO}/releases`,
    publishedAt: m.publishedAt || '',
    assets: (m.assets || []).map((a) => ({ name: a.name, size: 0, url: a.url })),
  };
}

/** 检查是否有新版本；currentVersion 默认取构建期注入的版本号 */
export async function checkForUpdate(currentVersion?: string): Promise<UpdateCheckResult> {
  const current = normalizeVersion(
    currentVersion ?? (typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0'),
  );
  const latest = await fetchLatestRelease();
  if (compareVersions(latest.version, current) > 0) {
    const platform = detectPlatform();
    return {
      status: 'available',
      current,
      latest: latest.version,
      pageUrl: latest.pageUrl,
      notes: latest.notes,
      publishedAt: latest.publishedAt,
      platform,
      platformLabel: getPlatformLabel(platform),
      asset: pickAssetForPlatform(latest.assets, platform),
    };
  }
  return { status: 'latest', current, latest: latest.version, pageUrl: latest.pageUrl };
}
