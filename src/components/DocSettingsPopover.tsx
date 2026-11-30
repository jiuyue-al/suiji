import React, { useState } from 'react';
import { confirmDialog } from './ConfirmDialog';
import { SlidersHorizontal, Printer, Presentation, Network, RotateCcw, Upload, X, Image as ImageIcon, Trash2 } from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { AppSettings, DocBackgroundConfig, DocBgFitMode } from '../types';
import { useMirroredTile } from '../utils/mirrorTile';

type PageBg = NonNullable<AppSettings['pageBackground']>;

// Subtle organic paper grain encoded as a lightweight SVG data URI
const PAPER_GRAIN_LIGHT = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='0.075'/%3E%3C/svg%3E")`;
const PAPER_GRAIN_DARK = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='0.08'/%3E%3C/svg%3E")`;

// Rich tactile kraft paper texture: organic pulp noise + scattered wood fibers + speckles
const KRAFT_FIBER_LIGHT = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='k'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.78' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix type='matrix' values='0.45 0 0 0 0.25  0.35 0 0 0 0.16  0.22 0 0 0 0.08  0 0 0 0.24 0'/%3E%3C/filter%3E%3Crect width='220' height='220' filter='url(%23k)'/%3E%3Cg fill='none' stroke-linecap='round'%3E%3Cpath d='M18 32q8-3 15 1M68 18q-5 7-2 14M135 28q10 2 18-3M185 56q-7 5-14 2M42 88q9 4 17 0M108 76q-6 8-1 15M168 108q11-4 19 2M24 148q12-2 20 3M92 138q-8 6-14 1M148 164q9 5 16-1M198 188q-10-3-16 4M56 196q8-5 15 1M122 204q7 4 14-2' stroke='%23785732' stroke-width='0.85' opacity='0.34'/%3E%3Cpath d='M32 54q6 3 11-1M152 46q-5 6-11 2M76 116q10-2 15 2M182 144q-6 4-12 0M36 178q7-3 13 2' stroke='%23fff8ec' stroke-width='0.8' opacity='0.38'/%3E%3C/g%3E%3Cg fill='%236b4c2a' opacity='0.24'%3E%3Ccircle cx='28' cy='68' r='0.9'/%3E%3Ccircle cx='88' cy='42' r='1.1'/%3E%3Ccircle cx='164' cy='24' r='0.8'/%3E%3Ccircle cx='124' cy='98' r='1'/%3E%3Ccircle cx='196' cy='92' r='0.9'/%3E%3Ccircle cx='62' cy='158' r='1.1'/%3E%3Ccircle cx='138' cy='186' r='0.9'/%3E%3Ccircle cx='14' cy='198' r='0.8'/%3E%3Ccircle cx='184' cy='174' r='1'/%3E%3C/g%3E%3C/svg%3E")`;
const KRAFT_FIBER_DARK = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='kd'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.78' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix type='matrix' values='0.38 0 0 0 0.14  0.30 0 0 0 0.10  0.20 0 0 0 0.06  0 0 0 0.22 0'/%3E%3C/filter%3E%3Crect width='220' height='220' filter='url(%23kd)'/%3E%3Cg fill='none' stroke-linecap='round'%3E%3Cpath d='M18 32q8-3 15 1M68 18q-5 7-2 14M135 28q10 2 18-3M185 56q-7 5-14 2M42 88q9 4 17 0M108 76q-6 8-1 15M168 108q11-4 19 2M24 148q12-2 20 3M92 138q-8 6-14 1M148 164q9 5 16-1M56 196q8-5 15 1' stroke='%23c4a47c' stroke-width='0.8' opacity='0.22'/%3E%3C/g%3E%3Cg fill='%23d4b48c' opacity='0.16'%3E%3Ccircle cx='28' cy='68' r='0.9'/%3E%3Ccircle cx='88' cy='42' r='1'/%3E%3Ccircle cx='124' cy='98' r='0.9'/%3E%3Ccircle cx='62' cy='158' r='1'/%3E%3Ccircle cx='184' cy='174' r='0.9'/%3E%3C/g%3E%3C/svg%3E")`;

const BG_SWATCHES = [
  { label: '默认', color: '' },
  { label: '纯白', color: '#ffffff' },
  { label: '暖米', color: '#fbf7ee' },
  { label: '复古灰米', color: '#ebe6dc' },
  { label: '薄荷纸', color: '#f2f7f4' },
  { label: '雾蓝纸', color: '#f2f6fa' },
  { label: '樱花粉', color: '#fbf3f4' },
  { label: '牛皮暖棕', color: '#ede3d2' },
];

/** Background style of the writing page (textured paper / vintage graph / cream grid / dots / lines + custom color) */
export function pageBgStyle(
  bg: PageBg | undefined,
  isDark: boolean,
  customColor?: string
): React.CSSProperties {
  const grain = isDark ? PAPER_GRAIN_DARK : PAPER_GRAIN_LIGHT;
  const line = isDark ? 'rgba(148,163,184,0.10)' : 'rgba(100,116,139,0.12)';
  // Never let a light custom paper color override Dark Mode canvas to blinding white
  const isBrightColor = (hex?: string): boolean => {
    if (!hex || !/^#?[0-9a-f]{6}$/i.test(hex.trim())) return false;
    const h = hex.trim().replace('#', '');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.45;
  };
  const baseOverride = customColor && !(isDark && isBrightColor(customColor)) ? { backgroundColor: customColor } : {};

  switch (bg) {
    case 'paper':
      return {
        backgroundColor: isDark ? '#1e1c18' : '#faf6ec',
        backgroundImage: grain,
        backgroundRepeat: 'repeat',
        ...baseOverride,
      };
    case 'vintage': {
      const fine = isDark ? 'rgba(180,175,165,0.08)' : 'rgba(115,105,92,0.11)';
      const major = isDark ? 'rgba(180,175,165,0.15)' : 'rgba(115,105,92,0.20)';
      return {
        backgroundColor: isDark ? '#201e1a' : '#ebe6dc',
        backgroundImage: `${grain}, linear-gradient(${major} 1px, transparent 1px), linear-gradient(90deg, ${major} 1px, transparent 1px), linear-gradient(${fine} 1px, transparent 1px), linear-gradient(90deg, ${fine} 1px, transparent 1px)`,
        backgroundSize: '180px 180px, 100px 100px, 100px 100px, 20px 20px, 20px 20px',
        ...baseOverride,
      };
    }
    case 'cream-grid': {
      const g = isDark ? 'rgba(148,163,184,0.11)' : 'rgba(115,134,152,0.16)';
      return {
        backgroundColor: isDark ? '#1e1f1c' : '#fcf9ef',
        backgroundImage: `${grain}, linear-gradient(${g} 1px, transparent 1px), linear-gradient(90deg, ${g} 1px, transparent 1px)`,
        backgroundSize: '180px 180px, 24px 24px, 24px 24px',
        ...baseOverride,
      };
    }
    case 'kraft':
      return {
        backgroundColor: isDark ? '#27211a' : '#e6d7be',
        backgroundImage: isDark
          ? `${KRAFT_FIBER_DARK}, repeating-linear-gradient(112deg, rgba(212,180,140,0.03) 0px, rgba(212,180,140,0.03) 1px, transparent 1px, transparent 7px), radial-gradient(circle at 20% 20%, rgba(212,180,140,0.06), transparent 60%)`
          : `${KRAFT_FIBER_LIGHT}, repeating-linear-gradient(112deg, rgba(120,87,50,0.04) 0px, rgba(120,87,50,0.04) 1px, transparent 1px, transparent 7px), radial-gradient(circle at 20% 20%, rgba(255,248,236,0.35), transparent 60%)`,
        backgroundSize: '220px 220px, 100% 100%, 100% 100%',
        backgroundRepeat: 'repeat',
        ...baseOverride,
      };
    case 'grid':
      return {
        backgroundImage: `linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`,
        backgroundSize: '26px 26px',
        ...baseOverride,
      };
    case 'dots':
      return {
        backgroundImage: `radial-gradient(${isDark ? 'rgba(148,163,184,0.22)' : 'rgba(100,116,139,0.28)'} 1.2px, transparent 1.2px)`,
        backgroundSize: '22px 22px',
        ...baseOverride,
      };
    case 'lines':
      return {
        backgroundImage: `repeating-linear-gradient(transparent, transparent 31px, ${line} 32px)`,
        ...baseOverride,
      };
    default:
      return { ...baseOverride };
  }
}

const Seg: React.FC<{
  value: string;
  options: { id: string; label: string }[];
  onChange: (id: string) => void;
}> = ({ value, options, onChange }) => (
  <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-medium">
    {options.map((o) => (
      <button
        key={o.id}
        type="button"
        onClick={() => onChange(o.id)}
        className={`flex-1 rounded-md px-2 py-1.5 transition ${
          value === o.id
            ? 'bg-white dark:bg-slate-600 text-slate-900 dark:text-white shadow-xs font-semibold'
            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium'
        }`}
      >
        {o.label}
      </button>
    ))}
  </div>
);

const Toggle: React.FC<{ label: string; checked: boolean; onChange: (v: boolean) => void }> = ({
  label,
  checked,
  onChange,
}) => (
  <label className="flex items-center justify-between cursor-pointer py-1">
    <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{label}</span>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-8 h-[18px] rounded-full transition-colors ${
        checked ? 'bg-[var(--ui-accent)]' : 'bg-slate-300 dark:bg-slate-600'
      }`}
    >
      <span
        className={`absolute top-[2px] left-[2px] size-[14px] rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-[14px]' : ''
        }`}
      />
    </button>
  </label>
);

const Title: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase mb-1.5">{children}</div>
);

/** Per-page writing preferences: font, width, spacing, textured paper backgrounds, custom color & visibility switches */
export const DocSettingsPopover: React.FC = () => {
  const {
    settings,
    updateSettings,
    setPresentationMode,
    setMainView,
    activeDocumentId,
    documents,
    updateDocumentPatch,
  } = useWorkspaceStore();
  const [open, setOpen] = useState(false);
  const [bgScope, setBgScope] = useState<'doc' | 'global'>('doc');

  const activeDoc = activeDocumentId ? documents.find((d) => d.id === activeDocumentId) : undefined;
  const effectiveScope: 'doc' | 'global' = activeDoc ? bgScope : 'global';
  const docBg = effectiveScope === 'doc' ? activeDoc?.customBackground : settings.globalNoteBackground;
  const previewTileUrl = useMirroredTile(
    docBg?.image,
    docBg?.fitMode === 'tile' && Boolean(docBg?.mirrorTile)
  );

  const updateDocBg = (patch: Partial<DocBackgroundConfig>) => {
    if (!docBg) return;
    if (effectiveScope === 'doc' && activeDoc) {
      updateDocumentPatch(activeDoc.id, {
        customBackground: { ...docBg, ...patch },
      });
    } else {
      updateSettings({
        globalNoteBackground: { ...docBg, ...patch },
      });
    }
  };

  const clearDocBg = () => {
    if (effectiveScope === 'doc' && activeDoc) {
      updateDocumentPatch(activeDoc.id, { customBackground: undefined });
    } else {
      updateSettings({ globalNoteBackground: undefined });
    }
  };

  const handlePickDocBgImage = async () => {
    const applyDataUrl = (dataUrl: string) => {
      const nextCfg: DocBackgroundConfig = {
        image: dataUrl,
        fitMode: docBg?.fitMode ?? 'blur-fill',
        opacity: docBg?.opacity ?? 0.34,
        blur: docBg?.blur ?? 0,
        tileScale: docBg?.tileScale ?? 180,
        adaptiveTile: docBg?.adaptiveTile ?? true,
      };
      if (effectiveScope === 'doc' && activeDoc) {
        updateDocumentPatch(activeDoc.id, { customBackground: nextCfg });
      } else {
        updateSettings({ globalNoteBackground: nextCfg });
      }
    };
    if (window.electronAPI?.pickImage) {
      const res = await window.electronAPI.pickImage();
      if (res.ok && res.dataUrl) applyDataUrl(res.dataUrl);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') applyDataUrl(reader.result);
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const backgrounds: { id: PageBg; label: string; style: React.CSSProperties }[] = [
    { id: 'default', label: '纯净', style: { background: '#ffffff' } },
    { id: 'paper', label: '米白纸', style: pageBgStyle('paper', false) },
    { id: 'cream-grid', label: '奶油格', style: pageBgStyle('cream-grid', false) },
    { id: 'vintage', label: '复古格', style: pageBgStyle('vintage', false) },
    { id: 'kraft', label: '牛皮纸', style: pageBgStyle('kraft', false) },
    { id: 'grid', label: '方格', style: pageBgStyle('grid', false) },
    { id: 'dots', label: '点阵', style: pageBgStyle('dots', false) },
    { id: 'lines', label: '横线', style: pageBgStyle('lines', false) },
  ];

  return (
    <div className="relative" onMouseDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-label="页面设置"
        onClick={() => setOpen((v) => !v)}
        title="页面设置"
        className={`p-1.5 rounded-lg transition ${
          open
            ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500'
        }`}
      >
        <SlidersHorizontal className="size-3.5" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-9 z-40 w-76 max-h-[76dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-xl animate-pop space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">页面设置</span>
              <button
                type="button"
                title="恢复默认"
                onClick={async () => {
                  const ok = await confirmDialog({
                    title: '恢复默认排版',
                    message: '确定要将页面排版设置恢复为默认值吗？（支持 Ctrl+Z 撤回）',
                    confirmText: '恢复默认',
                    tone: 'accent',
                  });
                  if (!ok) return;
                  updateSettings({
                    fontSize: 15,
                    lineHeight: 1.65,
                    fontFamily: 'sans',
                    editorWidth: 'medium',
                    editorMaxWidth: undefined,
                    showGuideLines: true,
                    showBottomStats: true,
                    paragraphSpacing: 'normal',
                    pageBackground: 'default',
                    customBgColor: undefined,
                    titleSize: 'md',
                    showBreadcrumb: true,
                    showMetaBar: true,
                  });
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <RotateCcw className="size-3.5" /> 恢复默认
              </button>
            </div>

            <div>
              <Title>文字</Title>
              <div className="space-y-2.5">
                <div>
                  <div className="flex justify-between text-[11px] mb-1 text-slate-500">
                    <span>字号</span>
                    <span className="tabular-nums">{settings.fontSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={22}
                    step={1}
                    value={settings.fontSize}
                    onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}
                    className="w-full accent-slate-700 dark:accent-slate-300"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] mb-1 text-slate-500">
                    <span>行距</span>
                    <span className="tabular-nums">{settings.lineHeight.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={1.3}
                    max={2.2}
                    step={0.05}
                    value={settings.lineHeight}
                    onChange={(e) => updateSettings({ lineHeight: Number(e.target.value) })}
                    className="w-full accent-slate-700 dark:accent-slate-300"
                  />
                </div>
                <Seg
                  value={settings.fontFamily}
                  onChange={(id) => updateSettings({ fontFamily: id as AppSettings['fontFamily'] })}
                  options={[
                    { id: 'sans', label: '系统' },
                    { id: 'modern-sans', label: '无衬线' },
                    { id: 'serif', label: '宋体' },
                    { id: 'mono', label: '等宽' },
                  ]}
                />
                {/* Custom Imported Fonts */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>自定义字体</span>
                    <button
                      type="button"
                      onClick={async () => {
                        if (window.electronAPI?.pickFont) {
                          const res = await window.electronAPI.pickFont();
                          if (res.ok && res.name && res.dataUrl) {
                            const prev = settings.customFonts ?? [];
                            const next = [...prev.filter((f) => f.name !== res.name), { name: res.name, dataUrl: res.dataUrl }];
                            updateSettings({ customFonts: next, fontFamily: res.name });
                          }
                        } else {
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = '.ttf,.otf,.woff2,.woff';
                          input.onchange = () => {
                            const file = input.files?.[0];
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = () => {
                              const name = file.name.replace(/\.[^.]+$/, '');
                              const dataUrl = String(reader.result || '');
                              const prev = settings.customFonts ?? [];
                              const next = [...prev.filter((f) => f.name !== name), { name, dataUrl }];
                              updateSettings({ customFonts: next, fontFamily: name });
                            };
                            reader.readAsDataURL(file);
                          };
                          input.click();
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-600 px-2 py-0.5 text-[10px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      <Upload className="size-3" /> 导入字体
                    </button>
                  </div>
                  {(settings.customFonts?.length ?? 0) > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {(settings.customFonts ?? []).map((cf) => {
                        const active = settings.fontFamily === cf.name;
                        return (
                          <span
                            key={cf.name}
                            onClick={() => updateSettings({ fontFamily: cf.name })}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] cursor-pointer border transition ${
                              active
                                ? 'border-slate-800 dark:border-slate-200 bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 font-medium'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                          >
                            <span className="truncate max-w-[110px]">{cf.name}</span>
                            <button
                              type="button"
                              aria-label={`移除字体 ${cf.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                const next = (settings.customFonts ?? []).filter((f) => f.name !== cf.name);
                                updateSettings({
                                  customFonts: next,
                                  fontFamily: active ? 'sans' : settings.fontFamily,
                                });
                              }}
                              className="opacity-60 hover:opacity-100"
                            >
                              <X className="size-2.5" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
                <Seg
                  value={settings.titleSize ?? 'md'}
                  onChange={(id) => updateSettings({ titleSize: id as AppSettings['titleSize'] })}
                  options={[
                    { id: 'sm', label: '小标题' },
                    { id: 'md', label: '中标题' },
                    { id: 'lg', label: '大标题' },
                  ]}
                />
              </div>
            </div>

            <div>
              <Title>版面与纸张纹理</Title>
              <div className="space-y-2.5">
                <Seg
                  value={settings.editorWidth}
                  onChange={(id) =>
                    updateSettings({
                      editorWidth: id as AppSettings['editorWidth'],
                      editorMaxWidth: undefined,
                    })
                  }
                  options={[
                    { id: 'narrow', label: '窄' },
                    { id: 'medium', label: '中' },
                    { id: 'wide', label: '宽' },
                    { id: 'full', label: '全宽' },
                  ]}
                />
                {settings.editorWidth !== 'full' && (
                  <div className="rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 px-2.5 py-2">
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="text-slate-500 dark:text-slate-400">自定义版心宽度</span>
                      <span className="font-mono font-medium text-[var(--ui-accent-text)]">
                        {settings.editorMaxWidth ??
                          (settings.editorWidth === 'narrow'
                            ? 720
                            : settings.editorWidth === 'wide'
                            ? 1280
                            : 960)}{' '}
                        px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={640}
                      max={1800}
                      step={20}
                      value={
                        settings.editorMaxWidth ??
                        (settings.editorWidth === 'narrow'
                          ? 720
                          : settings.editorWidth === 'wide'
                          ? 1280
                          : 960)
                      }
                      onChange={(e) => updateSettings({ editorMaxWidth: Number(e.target.value) })}
                      className="w-full accent-[var(--ui-accent)]"
                    />
                  </div>
                )}
                <Seg
                  value={settings.paragraphSpacing ?? 'normal'}
                  onChange={(id) => updateSettings({ paragraphSpacing: id as AppSettings['paragraphSpacing'] })}
                  options={[
                    { id: 'compact', label: '紧凑' },
                    { id: 'normal', label: '标准' },
                    { id: 'loose', label: '宽松' },
                  ]}
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {backgrounds.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => updateSettings({ pageBackground: b.id })}
                      className="flex flex-col items-center gap-1"
                    >
                      <span
                        style={b.style}
                        className={`block w-full h-8 rounded-lg border-2 transition ${
                          (settings.pageBackground ?? 'default') === b.id
                            ? 'border-slate-800 dark:border-slate-200'
                            : 'border-slate-200 dark:border-slate-600'
                        }`}
                      />
                      <span className="text-[10px] text-slate-500">{b.label}</span>
                    </button>
                  ))}
                </div>

                {/* Custom Background Color Picker */}
                <div className="pt-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5">
                    <span>自定义背景颜色</span>
                    {settings.customBgColor && (
                      <button
                        type="button"
                        onClick={() => updateSettings({ customBgColor: undefined })}
                        className="text-[10px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        清除
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {BG_SWATCHES.map((sw) => {
                      const active = (settings.customBgColor || '') === sw.color;
                      return (
                        <button
                          key={sw.label}
                          type="button"
                          title={sw.label}
                          aria-label={`背景色：${sw.label}`}
                          onClick={() => updateSettings({ customBgColor: sw.color || undefined })}
                          style={{ backgroundColor: sw.color || '#ffffff' }}
                          className={`size-5 rounded-full border transition ${
                            active
                              ? 'ring-2 ring-slate-800 dark:ring-slate-200 ring-offset-1 dark:ring-offset-slate-800 border-slate-400'
                              : 'border-slate-300 dark:border-slate-600 hover:scale-110'
                          }`}
                        />
                      );
                    })}
                    <label
                      title="自由取色"
                      className="inline-flex items-center justify-center h-5 px-1.5 rounded-full border border-dashed border-slate-300 dark:border-slate-600 text-[10px] text-slate-500 cursor-pointer hover:border-slate-500"
                    >
                      <span>调色</span>
                      <input
                        type="color"
                        value={settings.customBgColor || '#ffffff'}
                        onChange={(e) => updateSettings({ customBgColor: e.target.value })}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                {/* Note Background Image (Per-Note or Global + Cover / Blur-Fill / Stretch / Dynamic Texture Tile) */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-700/80 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <ImageIcon className="size-3.5" /> 笔记背景图
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handlePickDocBgImage()}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-600 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                      >
                        <Upload className="size-3" /> {docBg?.image ? '更换' : '导入图片'}
                      </button>
                      {docBg?.image && (
                        <button
                          type="button"
                          title="移除背景图"
                          onClick={clearDocBg}
                          className="inline-flex items-center rounded-md p-1 text-slate-400 hover:text-[var(--ui-danger)] hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {activeDoc && (
                    <Seg
                      value={effectiveScope}
                      onChange={(id) => setBgScope(id as 'doc' | 'global')}
                      options={[
                        { id: 'doc', label: '本篇笔记' },
                        { id: 'global', label: '全局笔记' },
                      ]}
                    />
                  )}

                  {docBg?.image && (
                    <div className="space-y-2.5 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 p-2.5">
                      <div className="relative h-16 w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                        {docBg.fitMode === 'blur-fill' && (
                          <img
                            src={docBg.image}
                            alt=""
                            className="absolute inset-0 h-full w-full object-cover scale-110 blur-md opacity-80"
                          />
                        )}
                        {docBg.fitMode === 'tile' ? (
                          <div
                            className="h-full w-full"
                            style={{
                              backgroundImage: `url(${previewTileUrl || docBg.image})`,
                              backgroundRepeat: 'repeat',
                              backgroundSize: `${Math.max(24, Math.round((docBg.tileScale ?? 180) * (docBg.mirrorTile ? 0.5 : 0.25)))}px`,
                            }}
                          />
                        ) : (
                          <img
                            src={docBg.image}
                            alt="背景预览"
                            className={`relative h-full w-full ${
                              docBg.fitMode === 'stretch'
                                ? 'object-fill'
                                : docBg.fitMode === 'blur-fill'
                                  ? 'object-contain'
                                  : 'object-cover'
                            }`}
                          />
                        )}
                      </div>

                      <Seg
                        value={docBg.fitMode}
                        onChange={(id) => updateDocBg({ fitMode: id as DocBgFitMode })}
                        options={[
                          { id: 'cover', label: '智能填充' },
                          { id: 'blur-fill', label: '模糊衬底' },
                          { id: 'stretch', label: '拉伸' },
                          { id: 'tile', label: '材质拼贴' },
                        ]}
                      />

                      <div>
                        <div className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-0.5">
                          <span>背景透明度</span>
                          <span className="tabular-nums">{Math.round((docBg.opacity ?? 0.34) * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.08}
                          max={0.85}
                          step={0.02}
                          value={docBg.opacity ?? 0.34}
                          onChange={(e) => updateDocBg({ opacity: Number(e.target.value) })}
                          className="w-full accent-[var(--ui-accent)]"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-0.5">
                          <span>背景柔化模糊</span>
                          <span className="tabular-nums">{docBg.blur ?? 0}px</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={20}
                          step={1}
                          value={docBg.blur ?? 0}
                          onChange={(e) => updateDocBg({ blur: Number(e.target.value) })}
                          className="w-full accent-[var(--ui-accent)]"
                        />
                      </div>

                      {docBg.fitMode === 'tile' && (
                        <>
                          <div>
                            <div className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-0.5">
                              <span>材质拼贴尺度</span>
                              <span className="tabular-nums">{docBg.tileScale ?? 180}px</span>
                            </div>
                            <input
                              type="range"
                              min={60}
                              max={360}
                              step={10}
                              value={docBg.tileScale ?? 180}
                              onChange={(e) => updateDocBg({ tileScale: Number(e.target.value) })}
                              className="w-full accent-[var(--ui-accent)]"
                            />
                          </div>
                          <Toggle
                            label="镜像边缘无缝拼贴"
                            checked={Boolean(docBg.mirrorTile)}
                            onChange={(v) => updateDocBg({ mirrorTile: v })}
                          />
                          <Toggle
                            label="随窗口缩放动态适配密度"
                            checked={docBg.adaptiveTile !== false}
                            onChange={(v) => updateDocBg({ adaptiveTile: v })}
                          />
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div>
              <Title>显示</Title>
              <Toggle
                label="层级引导线"
                checked={settings.showGuideLines}
                onChange={(v) => updateSettings({ showGuideLines: v })}
              />
              <Toggle
                label="底部字数统计"
                checked={settings.showBottomStats}
                onChange={(v) => updateSettings({ showBottomStats: v })}
              />
              <Toggle
                label="顶部路径导航"
                checked={settings.showBreadcrumb !== false}
                onChange={(v) => updateSettings({ showBreadcrumb: v })}
              />
              <Toggle
                label="分类 / 看板 / AI 工具栏"
                checked={settings.showMetaBar !== false}
                onChange={(v) => updateSettings({ showMetaBar: v })}
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-700">
              {[
                { label: '打印', icon: Printer, run: () => window.print() },
                {
                  label: '演示',
                  icon: Presentation,
                  run: () => {
                    setOpen(false);
                    setPresentationMode(true);
                  },
                },
                {
                  label: '关系图',
                  icon: Network,
                  run: () => {
                    setOpen(false);
                    setMainView('graph');
                  },
                },
              ].map((a) => (
                <button
                  key={a.label}
                  type="button"
                  onClick={a.run}
                  className="flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  <a.icon className="size-4" />
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
