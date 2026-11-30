import { AppSettings } from '../types';

export const DEFAULT_SYS_FONT =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", "Helvetica Neue", sans-serif';

/**
 * Generates a deterministic ASCII-safe FontFace family alias so imported fonts
 * whose filenames contain brackets/symbols (e.g. "【岚】芊柔体") NEVER fail CSS FontFace parsing!
 */
export function getSafeFontAlias(name: string): string {
  let hash = 5381;
  for (let i = 0; i < name.length; i++) {
    hash = ((hash << 5) + hash + name.charCodeAt(i)) >>> 0;
  }
  return `SuijiCustomFont_${hash.toString(16)}`;
}

const registeredAliases = new Set<string>();

export function registerCustomFonts(
  customFonts: Array<{ name: string; dataUrl: string }> | undefined
): void {
  if (!customFonts || customFonts.length === 0 || typeof document === 'undefined') return;
  customFonts.forEach((f) => {
    if (!f?.name || !f?.dataUrl) return;
    const alias = getSafeFontAlias(f.name);
    if (registeredAliases.has(alias)) return;
    registeredAliases.add(alias);
    try {
      const ffAlias = new FontFace(alias, `url("${f.dataUrl}")`);
      ffAlias
        .load()
        .then((loaded) => {
          document.fonts.add(loaded);
        })
        .catch(() => {
          registeredAliases.delete(alias);
        });
    } catch {
      registeredAliases.delete(alias);
    }
  });
}

export function resolveFontFamilyStack(fontFamily?: string): string {
  if (!fontFamily || fontFamily === 'sans') {
    return DEFAULT_SYS_FONT;
  }
  if (fontFamily === 'serif') {
    return 'Georgia, "Source Han Serif SC", "Noto Serif SC", "Songti SC", "STZhongsong", "STSong", "SimSun", "Microsoft YaHei UI", serif';
  }
  if (fontFamily === 'mono') {
    return '"Cascadia Code", "JetBrains Mono", Consolas, "NSimSun", "FangSong", "Microsoft YaHei UI", monospace';
  }
  if (fontFamily === 'modern-sans') {
    // Avoid Windows DengXian (poor screen hinting / fuzzy CJK strokes); prefer crisp HarmonyOS/MiSans/PingFang/YaHei UI
    return '"HarmonyOS Sans SC", "MiSans", "PingFang SC", "Segoe UI Variable", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif';
  }
  const alias = getSafeFontAlias(fontFamily);
  const escaped = fontFamily.replace(/"/g, '\\"');
  return `"${alias}", "${escaped}", "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif`;
}

export function applyGlobalFontSettings(settings: Partial<AppSettings> | undefined): void {
  if (typeof document === 'undefined') return;
  registerCustomFonts(settings?.customFonts);

  const root = document.documentElement;
  const rootDiv = document.getElementById('root');

  if (settings?.fontScope === 'global') {
    const resolved = resolveFontFamilyStack(settings.fontFamily);
    const weight =
      settings.fontWeight === 'bold' ? '600' : settings.fontWeight === 'medium' ? '500' : '400';

    root.setAttribute('data-font-scope', 'global');
    root.style.setProperty('--app-ui-font', resolved);
    root.style.fontFamily = resolved;
    document.body.style.fontFamily = resolved;
    document.body.style.fontWeight = weight;
    if (rootDiv) {
      rootDiv.style.fontFamily = resolved;
    }
  } else {
    root.removeAttribute('data-font-scope');
    root.style.setProperty('--app-ui-font', DEFAULT_SYS_FONT);
    root.style.fontFamily = DEFAULT_SYS_FONT;
    document.body.style.fontFamily = DEFAULT_SYS_FONT;
    document.body.style.fontWeight = '';
    if (rootDiv) {
      rootDiv.style.fontFamily = DEFAULT_SYS_FONT;
    }
  }
}
