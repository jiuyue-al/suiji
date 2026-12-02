import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  KeyRound,
  Plus,
  Search,
  Copy,
  Check,
  Eye,
  EyeOff,
  Star,
  Pencil,
  Trash2,
  ExternalLink,
  Lock,
  Unlock,
  ShieldCheck,
  RefreshCw,
  Wand2,
  Download,
  Upload,
  ArrowLeft,
  X,
  Globe,
  User,
  FileText,
  Tags,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  GripVertical,
  Hash,
  Palette,
  LayoutGrid,
  LayoutList,
} from 'lucide-react';
import { CloverAIIcon } from './CloverAIIcon';
import { PasswordCustomField, PasswordEntry } from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { useIsMobile } from '../utils/platform';
import { ThemedSelect } from './ThemedSelect';
import { confirmDialog } from './ConfirmDialog';

const DEFAULT_VAULT_CATEGORIES = [
  '软件应用',
  '网站账号',
  '开发与云服务',
  '社交娱乐',
  '金融支付',
  'Wi-Fi / 密钥',
  '其他',
];

const ENTRY_COLORS = [
  '#5c7fa3', // 雾霾蓝
  '#578c70', // 松针绿
  '#8271a6', // 烟紫
  '#c48158', // 暖陶橙
  '#b87178', // 玫瑰豆沙
  '#bfa054', // 琥珀金
  '#4f7f8c', // 湖青
  '#475569', // 石墨灰
];

async function sha256Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = new TextEncoder().encode(text);
    const hashBuf = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function evaluatePasswordStrength(pwd: string): {
  score: number;
  label: string;
  barClass: string;
  textClass: string;
} {
  if (!pwd) {
    return { score: 0, label: '未填写', barClass: 'bg-slate-200 dark:bg-slate-700', textClass: 'text-slate-400' };
  }
  let pts = 0;
  if (pwd.length >= 8) pts += 1;
  if (pwd.length >= 12) pts += 1;
  if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) pts += 1;
  if (/\d/.test(pwd)) pts += 1;
  if (/[^a-zA-Z0-9]/.test(pwd)) pts += 1;
  if (pwd.length >= 16 && pts >= 4) pts = 5;

  if (pts <= 1) {
    return { score: 1, label: '弱', barClass: 'bg-rose-500', textClass: 'text-rose-500' };
  }
  if (pts === 2) {
    return { score: 2, label: '一般', barClass: 'bg-amber-500', textClass: 'text-amber-600 dark:text-amber-400' };
  }
  if (pts === 3 || pts === 4) {
    return { score: 3, label: '较强', barClass: 'bg-emerald-500', textClass: 'text-emerald-600 dark:text-emerald-400' };
  }
  return { score: 4, label: '极强', barClass: 'bg-[var(--ui-accent)]', textClass: 'text-[var(--ui-accent-text)]' };
}

function generateStrongPassword(opts: {
  length: number;
  upper: boolean;
  lower: boolean;
  digits: boolean;
  symbols: boolean;
  noAmbiguous: boolean;
}): string {
  let upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let lower = 'abcdefghijkmnopqrstuvwxyz';
  let digits = '23456789';
  const symbols = '!@#$%^&*-_=+?';
  if (!opts.noAmbiguous) {
    upper += 'IO';
    lower += 'l';
    digits += '01';
  }
  const pools: string[] = [];
  if (opts.upper) pools.push(upper);
  if (opts.lower) pools.push(lower);
  if (opts.digits) pools.push(digits);
  if (opts.symbols) pools.push(symbols);
  if (pools.length === 0) pools.push(lower, digits);

  const all = pools.join('');
  const randInt = (max: number) => {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      return arr[0] % max;
    }
    return Math.floor(Math.random() * max);
  };

  const chars: string[] = [];
  for (const p of pools) {
    chars.push(p[randInt(p.length)]);
  }
  while (chars.length < opts.length) {
    chars.push(all[randInt(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('').slice(0, opts.length);
}

function formatDateTime(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}/${m}/${day} ${hh}:${mm}`;
}

type DraftState = {
  editingId: string | null;
  title: string;
  category: string;
  username: string;
  password: string;
  url: string;
  notes: string;
  color: string;
  starred: boolean;
  tags: string[];
  customFields: PasswordCustomField[];
};

type RowDragState = {
  entryId: string;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  moved: boolean;
  insertIndex: number;
  hoverCategory: string | null;
};

export const PasswordVaultView: React.FC = () => {
  const {
    passwordEntries,
    vaultLock,
    settings,
    updateSettings,
    addPasswordEntry,
    updatePasswordEntry,
    deletePasswordEntry,
    reorderPasswordEntries,
    importPasswordEntries,
    setVaultLock,
  } = useWorkspaceStore();

  const isMobile = useIsMobile();
  const rootRef = useRef<HTMLDivElement>(null);
  const [containerW, setContainerW] = useState<number>(0);
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const update = () => setContainerW(el.clientWidth);
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => update());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const isCompact = isMobile || (containerW > 0 ? containerW < 820 : false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Custom manageable categories (persisted in settings.passwordCategories)
  const managedCategories = useMemo(() => {
    const base =
      settings.passwordCategories && settings.passwordCategories.length > 0
        ? settings.passwordCategories
        : DEFAULT_VAULT_CATEGORIES;
    const extras = passwordEntries
      .map((e) => e.category)
      .filter((c) => Boolean(c) && !base.includes(c));
    return Array.from(new Set([...base, ...extras]));
  }, [settings.passwordCategories, passwordEntries]);

  const [managingCats, setManagingCats] = useState(false);
  const [newCatInput, setNewCatInput] = useState('');
  const [renamingCat, setRenamingCat] = useState<{ oldName: string; value: string } | null>(null);
  const [inlineNewCatOpen, setInlineNewCatOpen] = useState(false);
  const [inlineNewCatVal, setInlineNewCatVal] = useState('');
  const [catCtxMenu, setCatCtxMenu] = useState<{ x: number; y: number; cat: string } | null>(null);
  const [detailColorOpen, setDetailColorOpen] = useState(false);
  const [vaultViewMode, setVaultViewMode] = useState<'split' | 'grid'>(() => {
    try {
      return localStorage.getItem('suiji-vault-view-mode') === 'grid' ? 'grid' : 'split';
    } catch {
      return 'split';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('suiji-vault-view-mode', vaultViewMode);
    } catch {
      // ignore
    }
  }, [vaultViewMode]);
  const [gridRevealedIds, setGridRevealedIds] = useState<Record<string, boolean>>({});
  const catColors = settings.passwordCategoryColors ?? {};
  const setCategoryColor = (cat: string, hex: string) => {
    updateSettings({ passwordCategoryColors: { ...catColors, [cat]: hex } });
  };

  // Smart one-click auto-categorize (matches user's custom categories + rich built-in keyword rules)
  const handleAutoCategorize = () => {
    const rules: Array<{ cat: string; keys: string[] }> = [
      {
        cat: '开发与云服务',
        keys: [
          'github', 'gitlab', 'gitee', 'vercel', 'netlify', 'cloudflare', 'aws', 'azure', 'gcp',
          'aliyun', '阿里云', '腾讯云', '华为云', 'docker', 'npm', 'openai', 'deepseek', 'claude',
          'gemini', 'cursor', 'api', '服务器', 'server', 'ssh', '数据库', 'mysql', 'redis', 'supabase', 'firebase',
        ],
      },
      {
        cat: '金融支付',
        keys: [
          '银行', '招商', '工商', '建行', '农行', '中行', '交行', '支付宝', 'alipay', 'paypal',
          'stripe', '银行卡', '信用卡', '支付', '证券', '基金', '股票', '微信支付', '钱包', '财务',
        ],
      },
      {
        cat: 'Wi-Fi / 密钥',
        keys: [
          'wifi', 'wi-fi', '宽带', '路由器', 'router', '光猫', 'vpn', '代理', '密钥', 'license',
          '激活码', '序列号', 'pin', '锁屏', '开机密码', 'nas', '群晖',
        ],
      },
      {
        cat: '社交娱乐',
        keys: [
          '微信', 'wechat', 'qq', '微博', '小红书', '抖音', 'tiktok', 'bilibili', 'b站', '哔哩哔哩',
          'youtube', 'twitter', 'x.com', 'instagram', 'discord', 'telegram', 'steam', 'epic', '米哈游',
          '网易云', 'spotify', '爱奇艺', '腾讯视频', '优酷', 'netflix', '游戏', 'psn', 'switch', 'xbox',
        ],
      },
      {
        cat: '软件应用',
        keys: [
          'adobe', 'photoshop', 'ae', 'pr', 'blender', 'c4d', 'figma', 'notion', 'obsidian', 'office',
          'microsoft', 'apple', 'icloud', 'wps', '百度网盘', '夸克', '阿里云盘', '迅雷', '剪映', '随记',
          '邮箱', 'mail', 'gmail', 'outlook', 'foxmail', '163', 'qq邮箱',
        ],
      },
      {
        cat: '网站账号',
        keys: ['http://', 'https://', 'www.', '.com', '.cn', '.net', '.org', '.io', '网站', '论坛', '官网'],
      },
    ];

    let changed = 0;
    for (const entry of passwordEntries) {
      const hay = `${entry.title} ${entry.username} ${entry.url ?? ''} ${entry.notes ?? ''} ${(entry.tags ?? []).join(' ')}`.toLowerCase();
      let matched: string | null = null;

      // 1. Direct match against user's custom category names first
      for (const customCat of managedCategories) {
        if (customCat === '其他') continue;
        if (customCat.length >= 2 && hay.includes(customCat.toLowerCase())) {
          matched = customCat;
          break;
        }
      }

      // 2. Fallback to built-in keyword rules (only if target category exists in managedCategories)
      if (!matched) {
        for (const r of rules) {
          if (!managedCategories.includes(r.cat)) continue;
          if (r.keys.some((k) => hay.includes(k))) {
            matched = r.cat;
            break;
          }
        }
      }

      if (matched && entry.category !== matched) {
        updatePasswordEntry(entry.id, { category: matched });
        changed += 1;
      }
    }

    showToast(changed > 0 ? `已一键自动归类 ${changed} 条密码记录` : '所有记录均已归类完毕');
  };

  // Vault lock session state
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => !vaultLock?.enabled);
  const [unlockInput, setUnlockInput] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [lockForm, setLockForm] = useState({
    currentPwd: '',
    newPwd: '',
    confirmPwd: '',
    hint: vaultLock?.hint ?? '',
    autoLockOnLeave: vaultLock?.autoLockOnLeave ?? true,
  });
  const [lockFormError, setLockFormError] = useState('');

  useEffect(() => {
    if (!vaultLock?.enabled) setIsUnlocked(true);
  }, [vaultLock?.enabled]);

  // Filtering & selection (on mobile, start on the list view)
  const [selectedCat, setSelectedCat] = useState<string>('全部');
  const [searchQ, setSearchQ] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? null : passwordEntries[0]?.id ?? null
  );
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [newTagText, setNewTagText] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [revealedCustomIds, setRevealedCustomIds] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Context menu on list rows
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; entry: PasswordEntry } | null>(null);

  // Pointer-based live-card drag on left list (reorder smoothly + drop onto category pills!)
  const [rowDrag, setRowDrag] = useState<RowDragState | null>(null);
  const rowDragRef = useRef<RowDragState | null>(null);
  rowDragRef.current = rowDrag;
  const justDraggedRef = useRef(false);

  // Password generator modal
  const [genOpen, setGenOpen] = useState(false);
  const [genOpts, setGenOpts] = useState({
    length: 16,
    upper: true,
    lower: true,
    digits: true,
    symbols: true,
    noAmbiguous: true,
  });
  const [generatedPwd, setGeneratedPwd] = useState(() =>
    generateStrongPassword({
      length: 16,
      upper: true,
      lower: true,
      digits: true,
      symbols: true,
      noAmbiguous: true,
    })
  );

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2200);
  };

  const copyText = async (text: string, key: string, label = '已复制') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast(label);
      window.setTimeout(() => {
        setCopiedKey((cur) => (cur === key ? null : cur));
      }, 1500);
    } catch {
      showToast('复制失败，请手动选中复制');
    }
  };

  // Preserve manual order so drag-and-drop reordering works naturally!
  const filteredEntries = useMemo(() => {
    const kw = searchQ.trim().toLowerCase();
    return passwordEntries
      .filter((e) => {
        if (selectedCat === '星标常用') return Boolean(e.starred);
        if (selectedCat !== '全部') return e.category === selectedCat;
        return true;
      })
      .filter((e) => {
        if (!kw) return true;
        const fieldsText = (e.customFields ?? []).map((f) => `${f.label} ${f.value}`).join(' ');
        const tagsText = (e.tags ?? []).join(' ');
        return `${e.title} ${e.username} ${e.url ?? ''} ${e.notes ?? ''} ${e.category} ${tagsText} ${fieldsText}`
          .toLowerCase()
          .includes(kw);
      });
  }, [passwordEntries, selectedCat, searchQ]);

  const filteredEntriesRef = useRef(filteredEntries);
  filteredEntriesRef.current = filteredEntries;

  const activeEntry = useMemo(
    () => passwordEntries.find((e) => e.id === selectedId) ?? null,
    [passwordEntries, selectedId]
  );

  useEffect(() => {
    setShowPassword(false);
    setRevealedCustomIds({});
  }, [selectedId]);

  // Window-level pointer drag listeners for left list reorder + drag-to-category!
  useEffect(() => {
    if (!rowDrag) return;

    const onMove = (e: PointerEvent) => {
      const cur = rowDragRef.current;
      if (!cur) return;
      const moved = cur.moved || Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY) > 5;
      if (!moved) return;

      // 1. Check if cursor is hovering over any top category pill
      let hoverCategory: string | null = null;
      const catEls = Array.from(document.querySelectorAll<HTMLElement>('[data-vault-cat]'));
      for (const el of catEls) {
        const r = el.getBoundingClientRect();
        if (e.clientX >= r.left - 4 && e.clientX <= r.right + 4 && e.clientY >= r.top - 4 && e.clientY <= r.bottom + 4) {
          const c = el.getAttribute('data-vault-cat');
          if (c && c !== '全部') {
            hoverCategory = c;
          }
          break;
        }
      }

      // 2. Compute insertion index inside left list when not hovering a category pill
      let insertIndex = cur.insertIndex;
      if (!hoverCategory) {
        const rowEls = Array.from(document.querySelectorAll<HTMLElement>('[data-vault-row]')).filter(
          (el) => el.getAttribute('data-vault-row') !== cur.entryId
        );
        let idx = rowEls.length;
        for (let i = 0; i < rowEls.length; i++) {
          const cr = rowEls[i].getBoundingClientRect();
          if (e.clientY < cr.top + cr.height / 2) {
            idx = i;
            break;
          }
        }
        insertIndex = idx;
      }

      setRowDrag((prev) =>
        prev
          ? {
              ...prev,
              curX: e.clientX,
              curY: e.clientY,
              moved: true,
              insertIndex,
              hoverCategory,
            }
          : null
      );
    };

    const onUp = () => {
      const cur = rowDragRef.current;
      if (cur && cur.moved) {
        justDraggedRef.current = true;
        window.setTimeout(() => {
          justDraggedRef.current = false;
        }, 120);

        if (cur.hoverCategory) {
          // Dropped directly onto a category pill!
          const entry = useWorkspaceStore.getState().passwordEntries.find((x) => x.id === cur.entryId);
          if (entry) {
            if (cur.hoverCategory === '星标常用') {
              updatePasswordEntry(entry.id, { starred: true });
              showToast(`已将「${entry.title}」加入星标常用`);
            } else if (entry.category !== cur.hoverCategory) {
              updatePasswordEntry(entry.id, { category: cur.hoverCategory });
              showToast(`已移入分类「${cur.hoverCategory}」`);
            }
          }
        } else {
          // Reorder inside the list!
          const visible = filteredEntriesRef.current.filter((x) => x.id !== cur.entryId);
          const clampedIdx = Math.max(0, Math.min(cur.insertIndex, visible.length));
          const allIds = useWorkspaceStore.getState().passwordEntries.map((x) => x.id);
          const withoutDragged = allIds.filter((id) => id !== cur.entryId);
          const targetAnchorId = visible[clampedIdx]?.id;
          let nextOrder: string[];
          if (targetAnchorId) {
            const anchorPos = withoutDragged.indexOf(targetAnchorId);
            nextOrder = [...withoutDragged];
            nextOrder.splice(anchorPos >= 0 ? anchorPos : nextOrder.length, 0, cur.entryId);
          } else {
            const lastVisibleId = visible[visible.length - 1]?.id;
            const lastPos = lastVisibleId ? withoutDragged.indexOf(lastVisibleId) : -1;
            nextOrder = [...withoutDragged];
            nextOrder.splice(lastPos >= 0 ? lastPos + 1 : nextOrder.length, 0, cur.entryId);
          }
          reorderPasswordEntries(nextOrder);
        }
      }
      setRowDrag(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [Boolean(rowDrag), reorderPasswordEntries, updatePasswordEntry]);

  // Ctrl+S to save while editing
  useEffect(() => {
    if (!draft) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveDraft();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  // Category CRUD helpers
  const saveCategories = (next: string[]) => {
    updateSettings({ passwordCategories: next });
  };

  const handleAddCategory = (rawName?: string) => {
    const trimmed = (rawName ?? newCatInput).trim();
    if (!trimmed || trimmed === '全部' || trimmed === '星标常用' || managedCategories.includes(trimmed)) {
      setNewCatInput('');
      return null;
    }
    saveCategories([...managedCategories, trimmed]);
    setNewCatInput('');
    showToast(`已添加分类「${trimmed}」`);
    return trimmed;
  };

  const handleRenameCategory = (oldName: string, nextRaw: string) => {
    const nextName = nextRaw.trim();
    setRenamingCat(null);
    if (!nextName || nextName === oldName || nextName === '全部' || nextName === '星标常用' || managedCategories.includes(nextName)) {
      return;
    }
    const nextCats = managedCategories.map((c) => (c === oldName ? nextName : c));
    saveCategories(nextCats);
    // Update all entries using the old category name
    passwordEntries.forEach((e) => {
      if (e.category === oldName) {
        updatePasswordEntry(e.id, { category: nextName });
      }
    });
    if (selectedCat === oldName) setSelectedCat(nextName);
    if (draft?.category === oldName) setDraft({ ...draft, category: nextName });
    showToast(`已重命名为「${nextName}」`);
  };

  const handleDeleteCategory = async (catName: string) => {
    const count = passwordEntries.filter((e) => e.category === catName).length;
    if (count > 0) {
      const ok = await confirmDialog({
        title: `删除分类「${catName}」`,
        message: `该分类下有 ${count} 条密码记录，删除分类后这些记录将归入「其他」，不会丢失密码。`,
        confirmText: '确认删除',
        tone: 'danger',
      });
      if (!ok) return;
      passwordEntries.forEach((e) => {
        if (e.category === catName) {
          updatePasswordEntry(e.id, { category: '其他' });
        }
      });
    }
    const next = managedCategories.filter((c) => c !== catName);
    saveCategories(next.length > 0 ? next : ['其他']);
    if (selectedCat === catName) setSelectedCat('全部');
    showToast(`已移除分类「${catName}」`);
  };

  const handleMoveCategory = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= managedCategories.length) return;
    const next = [...managedCategories];
    [next[idx], next[target]] = [next[target], next[idx]];
    saveCategories(next);
  };

  const countForCat = (cat: string) => {
    if (cat === '全部') return passwordEntries.length;
    if (cat === '星标常用') return passwordEntries.filter((e) => e.starred).length;
    return passwordEntries.filter((e) => e.category === cat).length;
  };

  const createEmptyDraft = (defaultCategory?: string): DraftState => ({
    editingId: null,
    title: '',
    category:
      defaultCategory && defaultCategory !== '全部' && defaultCategory !== '星标常用'
        ? defaultCategory
        : managedCategories[0] || '软件应用',
    username: '',
    password: '',
    url: '',
    notes: '',
    color: ENTRY_COLORS[0],
    starred: false,
    tags: [],
    customFields: [],
  });

  const startCreate = () => {
    setDraft(createEmptyDraft(selectedCat));
    setNewTagText('');
    setInlineNewCatOpen(false);
    setShowPassword(true);
  };

  const startEdit = (entry: PasswordEntry) => {
    setDraft({
      editingId: entry.id,
      title: entry.title,
      category: entry.category || managedCategories[0] || '软件应用',
      username: entry.username,
      password: entry.password,
      url: entry.url ?? '',
      notes: entry.notes ?? '',
      color: entry.color || ENTRY_COLORS[0],
      starred: Boolean(entry.starred),
      tags: [...(entry.tags ?? [])],
      customFields: (entry.customFields ?? []).map((f) => ({ ...f })),
    });
    setNewTagText('');
    setInlineNewCatOpen(false);
    setShowPassword(false);
  };

  const saveDraft = () => {
    if (!draft) return;
    const title = draft.title.trim() || '未命名账号';
    const payload = {
      title,
      category: draft.category || managedCategories[0] || '软件应用',
      username: draft.username.trim(),
      password: draft.password,
      url: draft.url.trim() || undefined,
      notes: draft.notes.trim() || undefined,
      color: draft.color || ENTRY_COLORS[0],
      starred: draft.starred,
      tags: draft.tags.length > 0 ? draft.tags : undefined,
      customFields: draft.customFields
        .filter((f) => f.label.trim() || f.value.trim())
        .map((f) => ({ ...f, label: f.label.trim() || '字段', value: f.value.trim() })),
    };

    if (draft.editingId) {
      updatePasswordEntry(draft.editingId, payload);
      setSelectedId(draft.editingId);
      showToast('已保存修改');
    } else {
      const newId = addPasswordEntry(payload);
      setSelectedId(newId);
      showToast('已新增账号密码');
    }
    setDraft(null);
    setShowPassword(false);
  };

  const handleDeleteEntry = async (entry: PasswordEntry) => {
    const ok = await confirmDialog({
      title: '删除密码条目',
      message: `确定要永久删除「${entry.title}」的账号与密码记录吗？`,
      confirmText: '确认删除',
      tone: 'danger',
    });
    if (!ok) return;
    deletePasswordEntry(entry.id);
    if (selectedId === entry.id) {
      const remaining = passwordEntries.filter((e) => e.id !== entry.id);
      setSelectedId(remaining[0]?.id ?? null);
    }
    if (draft?.editingId === entry.id) setDraft(null);
    showToast('已删除');
  };

  const handleExportBackup = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            app: 'SuiJi-PasswordVault',
            exportedAt: new Date().toISOString(),
            categories: managedCategories,
            entries: passwordEntries,
          },
          null,
          2
        ),
      ],
      { type: 'application/json;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `随记密码本备份_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出 JSON 备份，请妥善保管');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list: PasswordEntry[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.entries)
        ? parsed.entries
        : [];
      if (list.length === 0) {
        showToast('未检测到有效密码记录');
        return;
      }
      const added = importPasswordEntries(list);
      showToast(added > 0 ? `成功导入 ${added} 条记录` : '所有记录均已存在，未重复导入');
    } catch {
      showToast('备份文件格式无效');
    }
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultLock?.enabled) {
      setIsUnlocked(true);
      return;
    }
    const candidateHash = await sha256Hex(`${vaultLock.salt}:${unlockInput}`);
    if (candidateHash === vaultLock.hash) {
      setIsUnlocked(true);
      setUnlockInput('');
      setUnlockError('');
    } else {
      setUnlockError('主密码不正确，请重试');
    }
  };

  const handleSaveLockSettings = async () => {
    setLockFormError('');
    if (vaultLock?.enabled) {
      const verify = await sha256Hex(`${vaultLock.salt}:${lockForm.currentPwd}`);
      if (verify !== vaultLock.hash) {
        setLockFormError('当前主密码不正确');
        return;
      }
    }
    if (!lockForm.newPwd.trim()) {
      setLockFormError('请输入新的主密码');
      return;
    }
    if (lockForm.newPwd.length < 4) {
      setLockFormError('主密码至少需要 4 位字符');
      return;
    }
    if (lockForm.newPwd !== lockForm.confirmPwd) {
      setLockFormError('两次输入的新密码不一致');
      return;
    }
    const salt = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const hash = await sha256Hex(`${salt}:${lockForm.newPwd}`);
    setVaultLock({
      enabled: true,
      salt,
      hash,
      hint: lockForm.hint.trim() || undefined,
      autoLockOnLeave: lockForm.autoLockOnLeave,
    });
    setLockModalOpen(false);
    setLockForm({
      currentPwd: '',
      newPwd: '',
      confirmPwd: '',
      hint: lockForm.hint.trim(),
      autoLockOnLeave: lockForm.autoLockOnLeave,
    });
    showToast('主密码锁已启用');
  };

  const handleRemoveLock = async () => {
    if (!vaultLock?.enabled) return;
    setLockFormError('');
    const verify = await sha256Hex(`${vaultLock.salt}:${lockForm.currentPwd}`);
    if (verify !== vaultLock.hash) {
      setLockFormError('请先输入正确的当前主密码以关闭锁');
      return;
    }
    setVaultLock(null);
    setIsUnlocked(true);
    setLockModalOpen(false);
    showToast('已关闭主密码锁');
  };

  const openExternalUrl = (rawUrl: string) => {
    const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Locked Gate View
  if (vaultLock?.enabled && !isUnlocked) {
    return (
      <div
        ref={rootRef}
        className="flex-1 h-full flex items-center justify-center bg-[var(--app-bg)] p-6 animate-fade-slide"
      >
        <form
          onSubmit={handleUnlockSubmit}
          className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 shadow-xl space-y-5 text-center"
        >
          <div className="mx-auto size-12 rounded-2xl bg-[var(--ui-accent-soft)] text-[var(--ui-accent)] flex items-center justify-center">
            <Lock className="size-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">密码管理已锁定</h2>
            {vaultLock.hint && (
              <p className="text-xs text-slate-400 mt-1">密码提示：{vaultLock.hint}</p>
            )}
          </div>
          <div className="space-y-2 text-left">
            <input
              autoFocus
              type="password"
              value={unlockInput}
              onChange={(e) => {
                setUnlockInput(e.target.value);
                setUnlockError('');
              }}
              placeholder="输入主密码解锁..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
            />
            {unlockError && <p className="text-xs text-rose-500 px-1">{unlockError}</p>}
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-[var(--ui-accent)] text-white py-2.5 text-xs font-semibold hover:opacity-90 transition shadow-xs"
          >
            解锁密码管理
          </button>
        </form>
      </div>
    );
  }

  const showDetailOnCompact = isCompact && Boolean(draft || activeEntry);

  return (
    <div
      ref={rootRef}
      className="flex-1 h-full flex flex-col bg-[var(--app-bg)] overflow-hidden animate-fade-slide"
    >
      {/* Top Header */}
      <div
        className={`${
          isMobile ? 'px-4 py-3' : 'px-4 sm:px-7 py-4'
        } border-b border-slate-200/70 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 flex flex-wrap items-center justify-between gap-2.5 shrink-0`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-8 rounded-xl bg-[var(--ui-accent-soft)] text-[var(--ui-accent)] flex items-center justify-center shrink-0">
            <KeyRound className="size-4" />
          </div>
          <div className="min-w-0 flex items-center gap-2">
            <h1 className={`${isMobile ? 'text-base' : 'text-lg'} font-bold text-slate-900 dark:text-slate-50 truncate`}>
              密码管理
            </h1>
            <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-500 tabular-nums">
              {passwordEntries.length}
            </span>
          </div>
        </div>

        {isMobile ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setGeneratedPwd(generateStrongPassword(genOpts));
                setGenOpen(true);
              }}
              title="强密码生成"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[var(--ui-accent)] active:scale-95 transition"
            >
              <Wand2 className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (vaultLock?.enabled) {
                  setIsUnlocked(false);
                } else {
                  setLockFormError('');
                  setLockModalOpen(true);
                }
              }}
              title={vaultLock?.enabled ? '一键上锁' : '设置主密码锁'}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 active:scale-95 transition"
            >
              {vaultLock?.enabled ? <Lock className="size-4" /> : <ShieldCheck className="size-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 active:scale-95 transition"
            >
              更多
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle: Split List vs Card Grid */}
            <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setVaultViewMode('split')}
                title="分栏列表视图"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition ${
                  vaultViewMode === 'split'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                <LayoutList className="size-3.5" /> 列表
              </button>
              <button
                type="button"
                onClick={() => setVaultViewMode('grid')}
                title="卡片块视图"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition ${
                  vaultViewMode === 'grid'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="size-3.5" /> 卡片
              </button>
            </div>

            <button
              type="button"
              onClick={handleAutoCategorize}
              title="根据软件名、网址和标签智能归入对应分类"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              <CloverAIIcon className="size-3.5 text-[var(--ui-accent)]" /> 一键归类
            </button>

            <button
              type="button"
              onClick={() => setManagingCats((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                managingCats
                  ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <Tags className="size-3.5" /> {managingCats ? '完成标签' : '自定义标签'}
            </button>

            <button
              type="button"
              onClick={() => {
                setGeneratedPwd(generateStrongPassword(genOpts));
                setGenOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              <Wand2 className="size-3.5 text-[var(--ui-accent)]" /> 强密码生成
            </button>

            <button
              type="button"
              onClick={() => {
                setLockFormError('');
                setLockForm({
                  currentPwd: '',
                  newPwd: '',
                  confirmPwd: '',
                  hint: vaultLock?.hint ?? '',
                  autoLockOnLeave: vaultLock?.autoLockOnLeave ?? true,
                });
                setLockModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              {vaultLock?.enabled ? '主密码锁' : '设置主密码锁'}
            </button>

            {vaultLock?.enabled && (
              <button
                type="button"
                onClick={() => setIsUnlocked(false)}
                title="立即锁定密码本"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
              >
                <Lock className="size-3.5" /> 上锁
              </button>
            )}

            <button
              type="button"
              onClick={handleExportBackup}
              title="导出本地 JSON 备份"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              <Download className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="从 JSON 备份导入"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              <Upload className="size-3.5" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />

            <button
              type="button"
              onClick={startCreate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ui-accent)] text-white px-3.5 py-1.5 text-xs font-semibold hover:opacity-90 shadow-xs transition"
            >
              <Plus className="size-3.5" /> 新增密码
            </button>
          </div>
        )}
      </div>

      {/* Category Filter Strip + Search (Also drop targets for dragging entries!) */}
      {(!isMobile || !showDetailOnCompact) && (
        <div
          className={`${
            isMobile ? 'px-3.5 py-2.5 flex-col items-stretch gap-2' : 'px-4 sm:px-7 py-2.5 flex-wrap items-center gap-2'
          } border-b border-slate-200/60 dark:border-slate-800/80 flex shrink-0 bg-slate-50/60 dark:bg-slate-900/40`}
        >
          <div
            className={`${
              isMobile ? 'order-2 flex-nowrap overflow-x-auto no-scrollbar pb-0.5' : 'flex-wrap flex-1 min-w-0'
            } flex items-center gap-1.5`}
          >
            {['全部', '星标常用', ...managedCategories].map((cat) => {
              const count = countForCat(cat);
              const active = selectedCat === cat;
              const isDropHighlight = Boolean(rowDrag?.moved && rowDrag.hoverCategory === cat);
              const isCustomCat = cat !== '全部' && cat !== '星标常用';
              return (
                <button
                  key={cat}
                  type="button"
                  data-vault-cat={cat}
                  onClick={() => setSelectedCat(cat)}
                  onContextMenu={(e) => {
                    if (!isCustomCat) return;
                    e.preventDefault();
                    setCatCtxMenu({
                      x: Math.min(e.clientX, window.innerWidth - 180),
                      y: Math.min(e.clientY, window.innerHeight - 130),
                      cat,
                    });
                  }}
                  className={`shrink-0 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition ${
                    isDropHighlight
                      ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] ring-2 ring-[var(--ui-accent)] shadow-sm'
                      : active
                      ? 'bg-[var(--ui-accent)] text-white shadow-xs'
                      : 'bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat === '星标常用' && <Star className="size-3 fill-current" />}
                  {isCustomCat && catColors[cat] && (
                    <span
                      className="size-2 rounded-full shrink-0"
                      style={{ backgroundColor: active && !isDropHighlight ? '#ffffff' : catColors[cat] }}
                    />
                  )}
                  <span>{cat}</span>
                  <span
                    className={`text-[10px] tabular-nums ${
                      active && !isDropHighlight ? 'opacity-80' : 'text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setManagingCats((v) => !v)}
              title="新增或整理自定义分类标签"
              className="shrink-0 inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 dark:border-slate-600 px-2.5 py-1 text-[11px] font-medium text-slate-500 hover:border-[var(--ui-accent)] hover:text-[var(--ui-accent-text)] transition"
            >
              <Plus className="size-3" /> 标签
            </button>
          </div>
          <div className={`relative flex items-center ${isMobile ? 'order-1 w-full' : 'w-full sm:w-56'}`}>
            <Search className="size-3.5 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="搜索软件、网址、账号或 #标签..."
              className={`w-full rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-8 pr-7 ${
                isMobile ? 'py-2 text-sm' : 'py-1.5 text-xs'
              } text-slate-700 dark:text-slate-200 outline-none focus:border-[var(--ui-accent)]`}
            />
            {searchQ && (
              <button
                type="button"
                onClick={() => setSearchQ('')}
                className="absolute right-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Inline Custom Category Manager Drawer */}
      {managingCats && (!isMobile || !showDetailOnCompact) && (
        <div className="px-4 sm:px-7 py-3 border-b border-slate-200/70 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 space-y-2.5 shrink-0 animate-pop">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              自定义分类标签（支持新建、改名、排序、删除；也可将左侧密码卡片直接拖到上方标签归类）
            </span>
            <button
              type="button"
              onClick={async () => {
                const ok = await confirmDialog({
                  title: '恢复默认密码分类',
                  message: '确定要恢复默认分类标签列表吗？已有密码记录不会被删除。',
                  confirmText: '恢复默认',
                  tone: 'accent',
                });
                if (!ok) return;
                updateSettings({ passwordCategories: undefined });
                setSelectedCat('全部');
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              <RotateCcw className="size-3" /> 恢复默认
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {managedCategories.map((cat, idx) => {
              const isRenaming = renamingCat?.oldName === cat;
              return (
                <div
                  key={cat}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200 shadow-2xs"
                >
                  <label
                    title="自定义此分类颜色"
                    className="size-3.5 rounded-full border border-black/15 cursor-pointer shrink-0 hover:scale-110 transition"
                    style={{ backgroundColor: catColors[cat] || ENTRY_COLORS[idx % ENTRY_COLORS.length] }}
                  >
                    <input
                      type="color"
                      value={catColors[cat] || ENTRY_COLORS[idx % ENTRY_COLORS.length]}
                      onChange={(e) => setCategoryColor(cat, e.target.value)}
                      className="sr-only"
                    />
                  </label>
                  {isRenaming ? (
                    <input
                      autoFocus
                      value={renamingCat.value}
                      onChange={(e) => setRenamingCat({ oldName: cat, value: e.target.value })}
                      onBlur={() => handleRenameCategory(cat, renamingCat.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRenameCategory(cat, renamingCat.value);
                        if (e.key === 'Escape') setRenamingCat(null);
                      }}
                      className="w-24 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 px-1.5 py-0.5 text-xs outline-none"
                    />
                  ) : (
                    <span className="font-medium">{cat}</span>
                  )}
                  <button
                    type="button"
                    title="左移"
                    disabled={idx === 0}
                    onClick={() => handleMoveCategory(idx, -1)}
                    className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-25"
                  >
                    <ChevronLeft className="size-3" />
                  </button>
                  <button
                    type="button"
                    title="右移"
                    disabled={idx === managedCategories.length - 1}
                    onClick={() => handleMoveCategory(idx, 1)}
                    className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-25"
                  >
                    <ChevronRight className="size-3" />
                  </button>
                  <button
                    type="button"
                    title="重命名"
                    onClick={() => setRenamingCat({ oldName: cat, value: cat })}
                    className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <Pencil className="size-3" />
                  </button>
                  {managedCategories.length > 1 && (
                    <button
                      type="button"
                      title="删除分类"
                      onClick={() => void handleDeleteCategory(cat)}
                      className="p-0.5 text-slate-400 hover:text-rose-500"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>
              );
            })}
            <div className="inline-flex items-center gap-1 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-white/80 dark:bg-slate-800/80 px-2 py-0.5">
              <input
                value={newCatInput}
                onChange={(e) => setNewCatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddCategory();
                }}
                placeholder="输入新分类名..."
                className="w-28 bg-transparent px-1 py-1 text-xs text-slate-700 dark:text-slate-200 outline-none placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => handleAddCategory()}
                className="inline-flex items-center gap-0.5 rounded-lg bg-[var(--ui-accent)] text-white px-2 py-1 text-[11px] font-medium hover:opacity-90"
              >
                <Plus className="size-3" /> 添加
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Area: Card Grid Mode OR Split List+Detail Mode */}
      {vaultViewMode === 'grid' && !draft ? (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-7 pb-32">
          {filteredEntries.length === 0 ? (
            <div className="py-20 text-center space-y-3">
              <div className="mx-auto size-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
                <KeyRound className="size-6" />
              </div>
              <p className="text-xs text-slate-400">
                {searchQ ? '没有找到匹配的密码记录' : '还没有保存任何账号密码'}
              </p>
              {!searchQ && (
                <button
                  type="button"
                  onClick={startCreate}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ui-accent)] text-white px-4 py-2 text-xs font-semibold hover:opacity-90"
                >
                  <Plus className="size-3.5" /> 添加第一条密码
                </button>
              )}
            </div>
          ) : (
            <div className="mx-auto max-w-[2000px] grid grid-cols-[repeat(auto-fill,minmax(265px,1fr))] gap-4">
              {filteredEntries.map((entry) => {
                const badgeColor = entry.color || ENTRY_COLORS[0];
                const initial = (entry.title || '?').trim().slice(0, 1).toUpperCase();
                const revealed = Boolean(gridRevealedIds[entry.id]);
                const st = evaluatePasswordStrength(entry.password);
                return (
                  <div
                    key={entry.id}
                    onClick={() => {
                      setSelectedId(entry.id);
                      setVaultViewMode('split');
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      const x = Math.min(e.clientX, window.innerWidth - 200);
                      const y = Math.min(e.clientY, window.innerHeight - 210);
                      setCtxMenu({ x: Math.max(8, x), y: Math.max(8, y), entry });
                    }}
                    className="group rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer transition-[box-shadow,border-color] duration-150 flex flex-col"
                  >
                    <div className="h-1 w-full" style={{ backgroundColor: badgeColor }} />
                    <div className="p-4 flex-1 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            style={{ backgroundColor: badgeColor }}
                            className="size-10 rounded-xl text-white text-sm font-bold flex items-center justify-center shrink-0 shadow-2xs"
                          >
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                                {entry.title}
                              </h3>
                              {entry.starred && (
                                <Star className="size-3 text-amber-400 fill-amber-400 shrink-0" />
                              )}
                            </div>
                            <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 mt-0.5">
                              {catColors[entry.category] && (
                                <span
                                  className="size-1.5 rounded-full"
                                  style={{ backgroundColor: catColors[entry.category] }}
                                />
                              )}
                              {entry.category}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          title="编辑条目"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(entry.id);
                            startEdit(entry);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                      </div>

                      <div className="rounded-xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800 px-3 py-2 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-600 dark:text-slate-300 truncate font-medium">
                            {entry.username || '未填写账号'}
                          </span>
                          {entry.username && (
                            <button
                              type="button"
                              title="复制账号"
                              onClick={(e) => {
                                e.stopPropagation();
                                void copyText(entry.username, `g-u-${entry.id}`, `已复制「${entry.title}」账号`);
                              }}
                              className="text-slate-400 hover:text-[var(--ui-accent-text)] shrink-0"
                            >
                              {copiedKey === `g-u-${entry.id}` ? (
                                <Check className="size-3.5 text-emerald-500" />
                              ) : (
                                <User className="size-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/50 dark:border-slate-700/50">
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {entry.password ? (revealed ? entry.password : '••••••••••') : '未填写密码'}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {entry.password && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setGridRevealedIds((p) => ({ ...p, [entry.id]: !p[entry.id] }));
                                }}
                                className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                              >
                                {revealed ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5 mt-auto">
                        <span className={`text-[10px] font-medium ${st.textClass}`}>
                          {entry.password ? `强度：${st.label}` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void copyText(entry.password, `g-p-${entry.id}`, `已复制「${entry.title}」密码`);
                          }}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                            copiedKey === `g-p-${entry.id}`
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                              : 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] hover:brightness-95'
                          }`}
                        >
                          {copiedKey === `g-p-${entry.id}` ? (
                            <>
                              <Check className="size-3" /> 已复制
                            </>
                          ) : (
                            <>
                              <Copy className="size-3" /> 复制密码
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left List Pane (Silky Pointer Drag Reorder + Drag onto Category Pills!) */}
        {(!isCompact || !showDetailOnCompact) && (
          <div
            className={`${
              isCompact ? 'flex-1' : 'w-[310px] xl:w-[340px] border-r border-slate-200/70 dark:border-slate-800'
            } flex flex-col min-h-0 bg-white/50 dark:bg-slate-900/30`}
          >
            <div className={`flex-1 overflow-y-auto ${isMobile ? 'p-3.5 pb-32' : 'p-3 pb-24'}`}>
              {filteredEntries.length === 0 ? (
                <div className="py-16 px-4 text-center space-y-3">
                  <div className="mx-auto size-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
                    <KeyRound className="size-5" />
                  </div>
                  <p className="text-xs text-slate-400">
                    {searchQ ? '没有找到匹配的密码记录' : '还没有保存任何账号密码'}
                  </p>
                  {!searchQ && (
                    <button
                      type="button"
                      onClick={startCreate}
                      className="inline-flex items-center gap-1 rounded-xl bg-[var(--ui-accent)] text-white px-4 py-2 text-xs font-medium hover:opacity-90"
                    >
                      <Plus className="size-3.5" /> 添加第一条密码
                    </button>
                  )}
                </div>
              ) : (
                (() => {
                  const visibleList = rowDrag?.moved
                    ? filteredEntries.filter((x) => x.id !== rowDrag.entryId)
                    : filteredEntries;
                  const showListSlot = Boolean(rowDrag?.moved && !rowDrag.hoverCategory);
                  const slotIdx = showListSlot
                    ? Math.max(0, Math.min(rowDrag!.insertIndex, visibleList.length))
                    : -1;
                  const slotH = rowDrag ? Math.max(52, Math.min(84, rowDrag.height)) : 58;

                  const renderSlot = (idx: number) => {
                    const active = showListSlot && slotIdx === idx;
                    const isEnd = idx === visibleList.length;
                    return (
                      <div
                        key={`vault-slot-${idx}`}
                        style={{
                          height: active ? slotH : 0,
                          marginTop: active && isEnd && visibleList.length > 0 ? 6 : 0,
                          marginBottom: active && !isEnd ? 6 : 0,
                          opacity: active ? 1 : 0,
                          transition:
                            'height 240ms cubic-bezier(0.22, 1, 0.36, 1), margin-top 240ms cubic-bezier(0.22, 1, 0.36, 1), margin-bottom 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease',
                        }}
                        className="overflow-hidden pointer-events-none"
                      >
                        <div className="h-full w-full rounded-xl border-2 border-dashed border-[var(--ui-accent)]/60 bg-[var(--ui-accent-soft)]/50 flex items-center justify-center text-[11px] font-medium text-[var(--ui-accent-text)]">
                          松手放置于此
                        </div>
                      </div>
                    );
                  };

                  const nodes: React.ReactNode[] = [];
                  visibleList.forEach((entry, idx) => {
                    nodes.push(renderSlot(idx));
                    const isActive = !draft && selectedId === entry.id;
                    const badgeColor = entry.color || ENTRY_COLORS[0];
                    const initial = (entry.title || '?').trim().slice(0, 1).toUpperCase();
                    nodes.push(
                      <div
                        key={entry.id}
                        data-vault-row={entry.id}
                        onPointerDown={(e) => {
                          if (isMobile || e.button !== 0) return;
                          const target = e.target as HTMLElement | null;
                          if (target?.closest('button, input, a')) return;
                          const r = e.currentTarget.getBoundingClientRect();
                          setRowDrag({
                            entryId: entry.id,
                            startX: e.clientX,
                            startY: e.clientY,
                            curX: e.clientX,
                            curY: e.clientY,
                            offsetX: e.clientX - r.left,
                            offsetY: e.clientY - r.top,
                            width: r.width,
                            height: r.height,
                            moved: false,
                            insertIndex: idx,
                            hoverCategory: null,
                          });
                        }}
                        onClick={() => {
                          if (justDraggedRef.current) return;
                          setDraft(null);
                          setSelectedId(entry.id);
                        }}
                        onDoubleClick={() => {
                          if (!isMobile) startEdit(entry);
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          const x = Math.min(e.clientX, window.innerWidth - 200);
                          const y = Math.min(e.clientY, window.innerHeight - 210);
                          setCtxMenu({ x: Math.max(8, x), y: Math.max(8, y), entry });
                        }}
                        className={`group flex items-center gap-2.5 select-none transition-colors ${
                          idx < visibleList.length - 1 ? (isMobile ? 'mb-2.5' : 'mb-1.5') : ''
                        } ${
                          isMobile
                            ? 'rounded-2xl px-3.5 py-3 bg-white dark:bg-slate-900 border border-slate-200/75 dark:border-slate-800 shadow-2xs active:bg-slate-50 dark:active:bg-slate-800/70 cursor-pointer'
                            : isActive
                            ? 'rounded-xl px-2.5 py-2.5 bg-[var(--ui-accent-soft)] ring-1 ring-inset ring-[var(--ui-accent-border)] cursor-grab active:cursor-grabbing'
                            : 'rounded-xl px-2.5 py-2.5 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 cursor-grab active:cursor-grabbing'
                        }`}
                      >
                        {!isMobile && (
                          <GripVertical className="size-3.5 text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100 shrink-0 -ml-1 transition-opacity" />
                        )}
                        <div
                          style={{ backgroundColor: badgeColor }}
                          className={`${
                            isMobile ? 'size-10 text-base' : 'size-9 text-sm'
                          } rounded-xl text-white font-bold flex items-center justify-center shrink-0 shadow-2xs`}
                        >
                          {initial}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`${
                                isMobile ? 'text-sm' : 'text-[13px]'
                              } font-semibold text-slate-800 dark:text-slate-100 truncate`}
                            >
                              {entry.title}
                            </span>
                            {entry.starred && (
                              <Star className="size-3 text-amber-400 fill-amber-400 shrink-0" />
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                            <span className={`${isMobile ? 'text-xs' : 'text-[11px]'} text-slate-400 truncate`}>
                              {entry.username || entry.category}
                            </span>
                            {(entry.tags ?? []).slice(0, 1).map((t) => (
                              <span
                                key={t}
                                className="shrink-0 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0 text-[10px] text-slate-500"
                              >
                                #{t}
                              </span>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          title="一键复制密码"
                          onClick={(e) => {
                            e.stopPropagation();
                            void copyText(entry.password, `row-pwd-${entry.id}`, `已复制「${entry.title}」密码`);
                          }}
                          className={`shrink-0 transition ${
                            isMobile
                              ? copiedKey === `row-pwd-${entry.id}`
                                ? 'inline-flex items-center gap-1 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 px-2.5 py-1.5 text-xs font-medium'
                                : 'inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2.5 py-1.5 text-xs font-medium active:scale-95'
                              : copiedKey === `row-pwd-${entry.id}`
                              ? 'p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 opacity-100'
                              : 'p-1.5 rounded-lg opacity-0 group-hover:opacity-100 text-slate-400 hover:text-[var(--ui-accent-text)] hover:bg-white dark:hover:bg-slate-800'
                          }`}
                        >
                          {copiedKey === `row-pwd-${entry.id}` ? (
                            <>
                              <Check className="size-3.5" />
                              {isMobile && <span>已复制</span>}
                            </>
                          ) : (
                            <>
                              <Copy className="size-3.5" />
                              {isMobile && <span>复制</span>}
                            </>
                          )}
                        </button>
                      </div>
                    );
                  });
                  nodes.push(renderSlot(visibleList.length));
                  return nodes;
                })()
              )}
            </div>
          </div>
        )}

        {/* Right Detail / Editor Pane */}
        {(!isCompact || showDetailOnCompact) && (
          <div className={`flex-1 min-w-0 overflow-y-auto ${isMobile ? 'p-3.5 pb-32' : 'p-4 sm:p-7 pb-32'}`}>
            {isCompact && (
              <button
                type="button"
                onClick={() => {
                  setDraft(null);
                  setSelectedId(null);
                }}
                className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <ArrowLeft className="size-3.5" /> 返回列表
              </button>
            )}

            {draft ? (
              /* Create / Edit Form */
              <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs space-y-5 animate-pop">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                    {draft.editingId ? '编辑账号密码' : '新增账号密码'}
                  </h2>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={saveDraft}
                      className="rounded-xl bg-[var(--ui-accent)] text-white px-3.5 py-1.5 text-xs font-semibold hover:opacity-90 shadow-xs"
                    >
                      保存
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft(null)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">软件 / 平台名称 *</label>
                    <input
                      autoFocus
                      value={draft.title}
                      onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                      placeholder="例如：Steam、GitHub、Adobe、公司邮箱"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-medium text-slate-500">所属分类</label>
                      <button
                        type="button"
                        onClick={() => {
                          setInlineNewCatOpen((v) => !v);
                          setInlineNewCatVal('');
                        }}
                        className="text-[11px] font-medium text-[var(--ui-accent-text)] hover:underline"
                      >
                        + 新建分类
                      </button>
                    </div>
                    <ThemedSelect
                      size="sm"
                      value={draft.category}
                      onChange={(val) => setDraft({ ...draft, category: val })}
                      options={managedCategories.map((c) => ({ value: c, label: c }))}
                    />
                    {inlineNewCatOpen && (
                      <div className="mt-1.5 flex items-center gap-1.5 animate-pop">
                        <input
                          autoFocus
                          value={inlineNewCatVal}
                          onChange={(e) => setInlineNewCatVal(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const created = handleAddCategory(inlineNewCatVal);
                              if (created) {
                                setDraft({ ...draft, category: created });
                                setInlineNewCatOpen(false);
                                setInlineNewCatVal('');
                              }
                            }
                            if (e.key === 'Escape') setInlineNewCatOpen(false);
                          }}
                          placeholder="输入新分类名（回车创建）"
                          className="flex-1 min-w-0 rounded-lg border border-[var(--ui-accent-border)] bg-white dark:bg-slate-800 px-2.5 py-1 text-xs outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const created = handleAddCategory(inlineNewCatVal);
                            if (created) {
                              setDraft({ ...draft, category: created });
                              setInlineNewCatOpen(false);
                              setInlineNewCatVal('');
                            }
                          }}
                          className="rounded-lg bg-[var(--ui-accent)] text-white px-2.5 py-1 text-[11px] font-medium shrink-0"
                        >
                          确定
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2">
                  <span className="text-[11px] font-medium text-slate-500">图标色调</span>
                  <div className="flex items-center gap-2">
                    {ENTRY_COLORS.map((hex) => {
                      const active = draft.color === hex;
                      return (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setDraft({ ...draft, color: hex })}
                          className="size-5 rounded-full transition-transform"
                          style={{
                            backgroundColor: hex,
                            boxShadow: active
                              ? `0 0 0 2px #ffffff, 0 0 0 3.5px ${hex}`
                              : 'inset 0 0 0 1px rgba(15,23,42,0.12)',
                          }}
                        />
                      );
                    })}
                    <label
                      title="自定义任意颜色"
                      className="inline-flex items-center gap-1 rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer hover:border-[var(--ui-accent)] transition"
                    >
                      <span
                        className="size-3 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: draft.color }}
                      />
                      <span>自选</span>
                      <input
                        type="color"
                        value={draft.color}
                        onChange={(e) => setDraft({ ...draft, color: e.target.value })}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">账号 / 邮箱 / 手机号</label>
                    <input
                      value={draft.username}
                      onChange={(e) => setDraft({ ...draft, username: e.target.value })}
                      placeholder="输入登录账号或绑定邮箱..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-medium text-slate-500">登录密码</label>
                      <button
                        type="button"
                        onClick={() => {
                          const pwd = generateStrongPassword(genOpts);
                          setDraft({ ...draft, password: pwd });
                          setShowPassword(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ui-accent-text)] hover:underline"
                      >
                        <Wand2 className="size-3" /> 一键生成强密码
                      </button>
                    </div>
                    <div className="relative flex items-center">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={draft.password}
                        onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                        placeholder="输入或生成登录密码..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-3 pr-10 py-2 text-xs font-mono text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                      </button>
                    </div>
                    {draft.password &&
                      (() => {
                        const st = evaluatePasswordStrength(draft.password);
                        return (
                          <div className="mt-1.5 flex items-center gap-2">
                            <div className="flex-1 grid grid-cols-4 gap-1 h-1">
                              {[1, 2, 3, 4].map((lv) => (
                                <div
                                  key={lv}
                                  className={`rounded-full ${
                                    lv <= st.score ? st.barClass : 'bg-slate-200 dark:bg-slate-700'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className={`text-[10px] font-medium ${st.textClass}`}>强度：{st.label}</span>
                          </div>
                        );
                      })()}
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">网址 / 登录地址（可选）</label>
                    <input
                      value={draft.url}
                      onChange={(e) => setDraft({ ...draft, url: e.target.value })}
                      placeholder="例如：https://github.com"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
                    />
                  </div>

                  {/* Custom #Tags */}
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1.5">自定义小标签（回车添加）</label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {draft.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded-full bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] px-2.5 py-0.5 text-[11px] font-medium"
                        >
                          #{tag}
                          <button
                            type="button"
                            onClick={() => setDraft({ ...draft, tags: draft.tags.filter((t) => t !== tag) })}
                            className="hover:opacity-70"
                          >
                            <X className="size-3" />
                          </button>
                        </span>
                      ))}
                      <input
                        value={newTagText}
                        onChange={(e) => setNewTagText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const t = newTagText.trim().replace(/^#/, '');
                            if (t && !draft.tags.includes(t)) {
                              setDraft({ ...draft, tags: [...draft.tags, t] });
                            }
                            setNewTagText('');
                          }
                        }}
                        placeholder="+ 添加 #标签..."
                        className="w-28 rounded-full border border-dashed border-slate-300 dark:border-slate-600 bg-transparent px-2.5 py-0.5 text-[11px] outline-none focus:border-[var(--ui-accent)]"
                      />
                    </div>
                  </div>

                  {/* Custom Fields */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-medium text-slate-500">
                        自定义扩展字段（绑定手机、API Key、PIN 等）
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            customFields: [
                              ...draft.customFields,
                              {
                                id: `cf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                                label: '',
                                value: '',
                                secret: false,
                              },
                            ],
                          })
                        }
                        className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--ui-accent-text)] hover:underline"
                      >
                        <Plus className="size-3" /> 添加字段
                      </button>
                    </div>
                    {draft.customFields.map((field, idx) => (
                      <div key={field.id} className="flex items-center gap-2">
                        <input
                          value={field.label}
                          onChange={(e) => {
                            const next = [...draft.customFields];
                            next[idx] = { ...field, label: e.target.value };
                            setDraft({ ...draft, customFields: next });
                          }}
                          placeholder="字段名"
                          className="w-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs outline-none focus:border-[var(--ui-accent)]"
                        />
                        <input
                          value={field.value}
                          onChange={(e) => {
                            const next = [...draft.customFields];
                            next[idx] = { ...field, value: e.target.value };
                            setDraft({ ...draft, customFields: next });
                          }}
                          placeholder="内容"
                          className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs outline-none focus:border-[var(--ui-accent)]"
                        />
                        <label className="inline-flex items-center gap-1 text-[11px] text-slate-500 shrink-0 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(field.secret)}
                            onChange={(e) => {
                              const next = [...draft.customFields];
                              next[idx] = { ...field, secret: e.target.checked };
                              setDraft({ ...draft, customFields: next });
                            }}
                          />
                          隐藏
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              customFields: draft.customFields.filter((f) => f.id !== field.id),
                            })
                          }
                          className="p-1 text-slate-400 hover:text-rose-500"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">备注 / 密保 / 恢复码</label>
                    <textarea
                      rows={3}
                      value={draft.notes}
                      onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                      placeholder="记录绑定的手机号、密保问题或备用验证码..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)] resize-y"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.starred}
                      onChange={(e) => setDraft({ ...draft, starred: e.target.checked })}
                    />
                    标记为星标常用
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDraft(null)}
                      className="rounded-xl px-3.5 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={saveDraft}
                      className="rounded-xl bg-[var(--ui-accent)] text-white px-4 py-2 text-xs font-semibold hover:opacity-90 shadow-xs"
                    >
                      保存记录
                    </button>
                  </div>
                </div>
              </div>
            ) : activeEntry ? (
              /* Detail View */
              <div key={activeEntry.id} className="mx-auto max-w-2xl space-y-4 animate-fade-slide">
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
                  <div className="h-1 w-full" style={{ backgroundColor: activeEntry.color || ENTRY_COLORS[0] }} />
                  <div className="p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0 relative">
                      <button
                        type="button"
                        title="点击自定义图标颜色"
                        onClick={() => setDetailColorOpen((v) => !v)}
                        style={{ backgroundColor: activeEntry.color || ENTRY_COLORS[0] }}
                        className="size-12 rounded-2xl text-white text-lg font-bold flex items-center justify-center shrink-0 shadow-xs hover:brightness-105 transition"
                      >
                        {(activeEntry.title || '?').trim().slice(0, 1).toUpperCase()}
                      </button>
                      {detailColorOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute left-0 top-14 z-30 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 shadow-xl flex flex-wrap items-center gap-2 w-56 animate-pop"
                        >
                          {ENTRY_COLORS.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => {
                                updatePasswordEntry(activeEntry.id, { color: hex });
                                setDetailColorOpen(false);
                              }}
                              className="size-5 rounded-full border border-black/10 hover:scale-110 transition"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                          <label className="inline-flex items-center gap-1 rounded-full border border-slate-300 dark:border-slate-600 px-2 py-0.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                            <Palette className="size-3" /> 自选
                            <input
                              type="color"
                              value={activeEntry.color || ENTRY_COLORS[0]}
                              onChange={(e) => updatePasswordEntry(activeEntry.id, { color: e.target.value })}
                              className="sr-only"
                            />
                          </label>
                        </div>
                      )}
                      <div className="min-w-0">
                        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50 truncate">
                          {activeEntry.title}
                        </h2>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {catColors[activeEntry.category] && (
                              <span
                                className="size-1.5 rounded-full"
                                style={{ backgroundColor: catColors[activeEntry.category] }}
                              />
                            )}
                            {activeEntry.category}
                          </span>
                          {(activeEntry.tags ?? []).map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setSearchQ(t)}
                              className="inline-flex items-center gap-0.5 rounded-full bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] px-2 py-0.5 text-[11px] font-medium hover:opacity-85"
                            >
                              <Hash className="size-2.5" />
                              {t}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {(activeEntry.username || activeEntry.password) && (
                        <button
                          type="button"
                          title="一键复制账号与密码"
                          onClick={() =>
                            void copyText(
                              `${activeEntry.title}\n账号：${activeEntry.username || '—'}\n密码：${activeEntry.password || '—'}`,
                              'detail-all',
                              '已复制整套账号与密码'
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                        >
                          {copiedKey === 'detail-all' ? (
                            <Check className="size-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="size-3.5" />
                          )}
                          <span>复制全部</span>
                        </button>
                      )}
                      <button
                        type="button"
                        title={activeEntry.starred ? '取消星标' : '设为星标常用'}
                        onClick={() => updatePasswordEntry(activeEntry.id, { starred: !activeEntry.starred })}
                        className={`p-2 rounded-xl border transition ${
                          activeEntry.starred
                            ? 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-500'
                            : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-amber-500'
                        }`}
                      >
                        <Star className={`size-4 ${activeEntry.starred ? 'fill-amber-400' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(activeEntry)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                      >
                        <Pencil className="size-3.5" /> 编辑
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(activeEntry)}
                        title="删除记录"
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-500 hover:border-rose-200 dark:hover:border-rose-900 transition"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>

                  {/* Account & Password Card */}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 overflow-hidden">
                    <div className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                          <User className="size-3" /> 账号 / 用户名
                        </div>
                        <div className="text-sm font-medium text-slate-800 dark:text-slate-100 mt-0.5 break-all select-text">
                          {activeEntry.username || '—'}
                        </div>
                      </div>
                      {activeEntry.username && (
                        <button
                          type="button"
                          onClick={() => void copyText(activeEntry.username, 'detail-user', '已复制账号')}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 shrink-0"
                        >
                          {copiedKey === 'detail-user' ? (
                            <>
                              <Check className="size-3.5 text-emerald-500" /> 已复制
                            </>
                          ) : (
                            <>
                              <Copy className="size-3.5" /> 复制
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-[11px] text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <KeyRound className="size-3" /> 登录密码
                          </span>
                          {activeEntry.password &&
                            (() => {
                              const st = evaluatePasswordStrength(activeEntry.password);
                              return (
                                <span className={`text-[10px] font-semibold ${st.textClass}`}>
                                  · 强度：{st.label}
                                </span>
                              );
                            })()}
                        </div>
                        <div className="text-sm font-mono font-medium text-slate-800 dark:text-slate-100 mt-0.5 break-all select-text">
                          {activeEntry.password
                            ? showPassword
                              ? activeEntry.password
                              : '••••••••••••'
                            : '—'}
                        </div>
                      </div>
                      {activeEntry.password && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            title={showPassword ? '隐藏密码' : '显示明文'}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100"
                          >
                            {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => void copyText(activeEntry.password, 'detail-pwd', '已复制密码')}
                            className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent)] text-white px-3 py-1.5 text-xs font-medium hover:opacity-90"
                          >
                            {copiedKey === 'detail-pwd' ? (
                              <>
                                <Check className="size-3.5" /> 已复制
                              </>
                            ) : (
                              <>
                                <Copy className="size-3.5" /> 复制密码
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    {activeEntry.url && (
                      <div className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                            <Globe className="size-3" /> 网址 / 登录地址
                          </div>
                          <button
                            type="button"
                            onClick={() => openExternalUrl(activeEntry.url!)}
                            className="text-xs font-medium text-[var(--ui-accent-text)] hover:underline mt-0.5 break-all text-left"
                          >
                            {activeEntry.url}
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openExternalUrl(activeEntry.url!)}
                            title="在浏览器打开"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100"
                          >
                            <ExternalLink className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void copyText(activeEntry.url!, 'detail-url', '已复制网址')}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100"
                          >
                            {copiedKey === 'detail-url' ? (
                              <Check className="size-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="size-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {(activeEntry.customFields ?? []).map((cf) => {
                      const revealed = !cf.secret || Boolean(revealedCustomIds[cf.id]);
                      return (
                        <div key={cf.id} className="flex items-center justify-between gap-3 px-4 py-3">
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] text-slate-400">{cf.label}</div>
                            <div className="text-xs font-medium font-mono text-slate-800 dark:text-slate-100 mt-0.5 break-all select-text">
                              {revealed ? cf.value : '••••••••'}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {cf.secret && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedCustomIds((prev) => ({ ...prev, [cf.id]: !prev[cf.id] }))
                                }
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500"
                              >
                                {revealed ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void copyText(cf.value, `cf-${cf.id}`, `已复制「${cf.label}」`)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100"
                            >
                              {copiedKey === `cf-${cf.id}` ? (
                                <Check className="size-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="size-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {activeEntry.notes && (
                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/20 p-4 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                        <FileText className="size-3" /> 备注 / 恢复信息
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-wrap select-text">
                        {activeEntry.notes}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1">
                    <span>创建于 {formatDateTime(activeEntry.createdAt)}</span>
                    <span>更新于 {formatDateTime(activeEntry.updatedAt)}</span>
                  </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center py-20 space-y-3">
                <div className="size-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
                  <ShieldCheck className="size-6" />
                </div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  选择左侧条目查看详情，或新增一条账号密码
                </p>
                <button
                  type="button"
                  onClick={startCreate}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ui-accent)] text-white px-4 py-2 text-xs font-semibold hover:opacity-90"
                >
                  <Plus className="size-3.5" /> 新增密码
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* Floating Live Drag Card Preview via Portal */}
      {rowDrag?.moved &&
        (() => {
          const entry = passwordEntries.find((x) => x.id === rowDrag.entryId);
          if (!entry) return null;
          const badgeColor = entry.color || ENTRY_COLORS[0];
          const initial = (entry.title || '?').trim().slice(0, 1).toUpperCase();
          return createPortal(
            <div
              style={{
                left: Math.round(rowDrag.curX - rowDrag.offsetX),
                top: Math.round(rowDrag.curY - rowDrag.offsetY),
                width: Math.round(rowDrag.width),
              }}
              className="fixed z-[120] pointer-events-none flex items-center gap-2.5 rounded-xl px-3 py-2.5 bg-white dark:bg-slate-900 border border-[var(--ui-accent-border)] shadow-2xl ring-2 ring-[var(--ui-accent)]/55 rotate-[0.8deg] scale-[1.02]"
            >
              <div
                style={{ backgroundColor: badgeColor }}
                className="size-9 rounded-xl text-white text-sm font-bold flex items-center justify-center shrink-0"
              >
                {initial}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {entry.title}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {rowDrag.hoverCategory
                    ? `松手移入「${rowDrag.hoverCategory}」`
                    : entry.username || entry.category}
                </div>
              </div>
            </div>,
            document.body
          );
        })()}

      {/* Category Pill Right-Click Menu */}
      {catCtxMenu &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[990]"
              onClick={() => setCatCtxMenu(null)}
              onContextMenu={(e) => {
                e.preventDefault();
                setCatCtxMenu(null);
              }}
            />
            <div
              style={{ left: catCtxMenu.x, top: catCtxMenu.y }}
              className="fixed z-[1000] w-44 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-2xl text-xs animate-pop"
            >
              <div className="px-2.5 py-1 text-[10px] font-semibold text-slate-400 truncate">
                分类：{catCtxMenu.cat}
              </div>
              <button
                type="button"
                onClick={() => {
                  setManagingCats(true);
                  setRenamingCat({ oldName: catCtxMenu.cat, value: catCtxMenu.cat });
                  setCatCtxMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <Pencil className="size-3.5" /> 重命名分类
              </button>
              {managedCategories.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const target = catCtxMenu.cat;
                    setCatCtxMenu(null);
                    void handleDeleteCategory(target);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600"
                >
                  <Trash2 className="size-3.5" /> 删除分类
                </button>
              )}
            </div>
          </>,
          document.body
        )}

      {/* Right-click Context Menu Portal for Entries */}
      {ctxMenu &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[990]"
              onClick={() => setCtxMenu(null)}
              onContextMenu={(e) => {
                e.preventDefault();
                setCtxMenu(null);
              }}
            />
            <div
              style={{ left: ctxMenu.x, top: ctxMenu.y }}
              className="fixed z-[1000] w-48 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-2xl text-xs animate-pop"
            >
              <div className="px-2.5 py-1 text-[10px] font-semibold text-slate-400 truncate">
                {ctxMenu.entry.title}
              </div>
              {ctxMenu.entry.username && (
                <button
                  type="button"
                  onClick={() => {
                    void copyText(ctxMenu.entry.username, `ctx-u-${ctxMenu.entry.id}`, '已复制账号');
                    setCtxMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <User className="size-3.5" /> 复制账号
                </button>
              )}
              {ctxMenu.entry.password && (
                <button
                  type="button"
                  onClick={() => {
                    void copyText(ctxMenu.entry.password, `ctx-p-${ctxMenu.entry.id}`, '已复制密码');
                    setCtxMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--ui-accent-soft)] hover:text-[var(--ui-accent-text)] font-medium text-slate-800 dark:text-slate-100"
                >
                  <Copy className="size-3.5" /> 复制密码
                </button>
              )}
              {ctxMenu.entry.url && (
                <button
                  type="button"
                  onClick={() => {
                    openExternalUrl(ctxMenu.entry.url!);
                    setCtxMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <ExternalLink className="size-3.5" /> 打开网址
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  updatePasswordEntry(ctxMenu.entry.id, { starred: !ctxMenu.entry.starred });
                  setCtxMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <Star className="size-3.5" /> {ctxMenu.entry.starred ? '取消星标' : '标为星标常用'}
              </button>
              <button
                type="button"
                onClick={() => {
                  startEdit(ctxMenu.entry);
                  setCtxMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <Pencil className="size-3.5" /> 编辑条目
              </button>
              <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
              <button
                type="button"
                onClick={() => {
                  const target = ctxMenu.entry;
                  setCtxMenu(null);
                  void handleDeleteEntry(target);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600"
              >
                <Trash2 className="size-3.5" /> 删除
              </button>
            </div>
          </>,
          document.body
        )}

      {/* Strong Password Generator Modal (Bottom Sheet on mobile) */}
      {genOpen &&
        createPortal(
          <div
            onClick={() => setGenOpen(false)}
            className={`fixed inset-0 z-[1050] flex justify-center bg-slate-900/40 ${
              isMobile ? 'items-end' : 'items-center p-4'
            }`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={isMobile ? { paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)' } : undefined}
              className={`w-full ${
                isMobile ? 'max-w-lg rounded-t-3xl border-t' : 'max-w-md rounded-2xl border'
              } border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4 animate-pop`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">强密码生成器</h3>
                <button
                  type="button"
                  onClick={() => setGenOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-3 flex items-center justify-between gap-2">
                <code className="text-sm font-mono font-semibold text-slate-800 dark:text-slate-100 break-all select-all">
                  {generatedPwd}
                </code>
                <button
                  type="button"
                  title="换一个"
                  onClick={() => setGeneratedPwd(generateStrongPassword(genOpts))}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-white dark:hover:bg-slate-700 shrink-0"
                >
                  <RefreshCw className="size-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">密码长度</span>
                  <input
                    type="range"
                    min={8}
                    max={32}
                    value={genOpts.length}
                    onChange={(e) => {
                      const next = { ...genOpts, length: Number(e.target.value) };
                      setGenOpts(next);
                      setGeneratedPwd(generateStrongPassword(next));
                    }}
                    className="flex-1 accent-[var(--ui-accent)]"
                  />
                  <span className="w-7 text-right font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                    {genOpts.length}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['upper', '大写字母 A-Z'],
                      ['lower', '小写字母 a-z'],
                      ['digits', '数字 0-9'],
                      ['symbols', '特殊符号 !@#$'],
                      ['noAmbiguous', '排除易混淆字符 (0/O/1/l)'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className={`inline-flex items-center gap-2 rounded-lg border border-slate-200/80 dark:border-slate-700/80 px-2.5 py-1.5 cursor-pointer text-slate-700 dark:text-slate-200 ${
                        key === 'noAmbiguous' ? 'col-span-2' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={genOpts[key]}
                        onChange={(e) => {
                          const next = { ...genOpts, [key]: e.target.checked };
                          setGenOpts(next);
                          setGeneratedPwd(generateStrongPassword(next));
                        }}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                {draft && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraft({ ...draft, password: generatedPwd });
                      setShowPassword(true);
                      setGenOpen(false);
                    }}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    填入当前表单
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    void copyText(generatedPwd, 'gen-pwd', '已复制生成的强密码');
                    setGenOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ui-accent)] text-white px-4 py-2 text-xs font-semibold hover:opacity-90"
                >
                  <Copy className="size-3.5" /> 复制密码
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Master Lock Settings Modal (Bottom Sheet on mobile) */}
      {lockModalOpen &&
        createPortal(
          <div
            onClick={() => setLockModalOpen(false)}
            className={`fixed inset-0 z-[1050] flex justify-center bg-slate-900/40 ${
              isMobile ? 'items-end' : 'items-center p-4'
            }`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={isMobile ? { paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)' } : undefined}
              className={`w-full ${
                isMobile ? 'max-w-lg rounded-t-3xl border-t' : 'max-w-sm rounded-2xl border'
              } border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4 animate-pop`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {vaultLock?.enabled ? '管理主密码锁' : '设置主密码锁'}
                </h3>
                <button
                  type="button"
                  onClick={() => setLockModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                {vaultLock?.enabled && (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">当前主密码</label>
                    <input
                      type="password"
                      value={lockForm.currentPwd}
                      onChange={(e) => setLockForm({ ...lockForm, currentPwd: e.target.value })}
                      placeholder="验证当前主密码..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none focus:border-[var(--ui-accent)]"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    {vaultLock?.enabled ? '新的主密码' : '设置主密码'}
                  </label>
                  <input
                    type="password"
                    value={lockForm.newPwd}
                    onChange={(e) => setLockForm({ ...lockForm, newPwd: e.target.value })}
                    placeholder="至少 4 位字符..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none focus:border-[var(--ui-accent)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">确认主密码</label>
                  <input
                    type="password"
                    value={lockForm.confirmPwd}
                    onChange={(e) => setLockForm({ ...lockForm, confirmPwd: e.target.value })}
                    placeholder="再次输入主密码..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none focus:border-[var(--ui-accent)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">密码提示（可选）</label>
                  <input
                    value={lockForm.hint}
                    onChange={(e) => setLockForm({ ...lockForm, hint: e.target.value })}
                    placeholder="帮助记忆的简短提示..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 outline-none focus:border-[var(--ui-accent)]"
                  />
                </div>
                {lockFormError && <p className="text-xs text-rose-500">{lockFormError}</p>}
              </div>

              <div className="flex items-center justify-between pt-1">
                {vaultLock?.enabled ? (
                  <button
                    type="button"
                    onClick={handleRemoveLock}
                    className="inline-flex items-center gap-1 text-xs font-medium text-rose-500 hover:underline"
                  >
                    <Unlock className="size-3.5" /> 关闭主密码锁
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLockModalOpen(false)}
                    className="rounded-xl px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveLockSettings}
                    className="rounded-xl bg-[var(--ui-accent)] text-white px-4 py-1.5 text-xs font-semibold hover:opacity-90"
                  >
                    保存设置
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Mobile Floating Add FAB */}
      {isMobile && !showDetailOnCompact && (
        <button
          type="button"
          onClick={startCreate}
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 84px)' }}
          className="fixed right-4 z-30 inline-flex items-center gap-1.5 rounded-full bg-[var(--ui-accent)] text-white px-4 py-3 text-xs font-semibold shadow-lg active:scale-95 transition"
        >
          <Plus className="size-4" /> 新增密码
        </button>
      )}

      {/* Mobile Bottom Sheet Menu */}
      {mobileMenuOpen &&
        createPortal(
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-[1050] flex items-end justify-center bg-slate-900/40"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}
              className="w-full max-w-lg rounded-t-3xl border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-2 shadow-2xl animate-pop"
            >
              <div className="mx-auto w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mb-2" />
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setVaultViewMode((m) => (m === 'split' ? 'grid' : 'split'));
                }}
                className="w-full flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-100 active:bg-slate-100 dark:active:bg-slate-800"
              >
                {vaultViewMode === 'split' ? (
                  <>
                    <LayoutGrid className="size-4 text-[var(--ui-accent)]" /> 切换为卡片块视图
                  </>
                ) : (
                  <>
                    <LayoutList className="size-4 text-[var(--ui-accent)]" /> 切换为列表视图
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleAutoCategorize();
                }}
                className="w-full flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-100 active:bg-slate-100 dark:active:bg-slate-800"
              >
                <CloverAIIcon className="size-4 text-[var(--ui-accent)]" /> 一键自动归类
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setManagingCats((v) => !v);
                }}
                className="w-full flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-100 active:bg-slate-100 dark:active:bg-slate-800"
              >
                <Tags className="size-4 text-[var(--ui-accent)]" /> 自定义分类标签
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setLockFormError('');
                  setLockForm({
                    currentPwd: '',
                    newPwd: '',
                    confirmPwd: '',
                    hint: vaultLock?.hint ?? '',
                    autoLockOnLeave: vaultLock?.autoLockOnLeave ?? true,
                  });
                  setLockModalOpen(true);
                }}
                className="w-full flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-100 active:bg-slate-100 dark:active:bg-slate-800"
              >
                <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                {vaultLock?.enabled ? '管理 / 修改主密码锁' : '设置主密码锁'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleExportBackup();
                }}
                className="w-full flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-100 active:bg-slate-100 dark:active:bg-slate-800"
              >
                <Download className="size-4 text-slate-500" /> 导出 JSON 备份
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  fileInputRef.current?.click();
                }}
                className="w-full flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-100 active:bg-slate-100 dark:active:bg-slate-800"
              >
                <Upload className="size-4 text-slate-500" /> 从 JSON 备份导入
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full rounded-2xl bg-slate-100 dark:bg-slate-800 py-3 text-sm font-medium text-slate-600 dark:text-slate-300 mt-1"
              >
                取消
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* Subtle Bottom Toast */}
      {toastMsg &&
        createPortal(
          <div
            style={isMobile ? { bottom: 'calc(env(safe-area-inset-bottom, 0px) + 92px)' } : undefined}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[1100] rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 text-xs font-medium shadow-xl pointer-events-none animate-pop whitespace-nowrap"
          >
            {toastMsg}
          </div>,
          document.body
        )}
    </div>
  );
};
