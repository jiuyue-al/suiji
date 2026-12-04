import type { DocumentItem, FolderItem } from './types.js';

/** `.suiji` 分享包格式标识。 */
export const SHARE_PACKAGE_KIND = 'suiji-share-v1' as const;

export interface SharePackage {
  kind: typeof SHARE_PACKAGE_KIND;
  exportedAt: number;
  folders: FolderItem[];
  documents: DocumentItem[];
}

/** 构建一个分享包（纯数据，不涉及文件系统）。 */
export function buildSharePackage(
  folders: FolderItem[],
  documents: DocumentItem[],
  now: number = Date.now(),
): SharePackage {
  return {
    kind: SHARE_PACKAGE_KIND,
    exportedAt: now,
    folders: folders.map((f) => ({ ...f })),
    documents: documents.map((d) => ({ ...d })),
  };
}

/** 判断任意值是否为分享包。 */
export function isSharePackage(value: unknown): value is SharePackage {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<SharePackage>;
  return v.kind === SHARE_PACKAGE_KIND && Array.isArray(v.folders) && Array.isArray(v.documents);
}

/**
 * 解析分享包：接受 JSON 字符串或已解析对象。
 * 结构不合法时抛出带说明的错误，调用方可直接提示用户。
 */
export function parseSharePackage(input: string | unknown): SharePackage {
  let value: unknown = input;
  if (typeof input === 'string') {
    try {
      value = JSON.parse(input);
    } catch {
      throw new Error('分享包不是合法的 JSON');
    }
  }
  if (!isSharePackage(value)) {
    throw new Error(`不是随记分享包（需要 kind="${SHARE_PACKAGE_KIND}"）`);
  }
  return value;
}

/** 分享包体积统计，用于导入前提示。 */
export function summarizeSharePackage(pkg: SharePackage): {
  folders: number;
  documents: number;
  bytes: number;
} {
  return {
    folders: pkg.folders.length,
    documents: pkg.documents.length,
    bytes: JSON.stringify(pkg).length,
  };
}
