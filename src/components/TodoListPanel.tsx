import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Plus,
  Calendar,
  Clock,
  MapPin,
  Repeat,
  Bell,
  BellOff,
  ListTodo,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Pencil,
  X,
  ArrowUpDown,
  RotateCcw,
} from 'lucide-react';
import { TodoKind, TodoPriority, TodoReminder, TodoRepeat, TodoTaskItem } from '../types';

export function formatYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseYmd(str: string): Date {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysYmd(str: string, delta: number): string {
  const d = parseYmd(str);
  d.setDate(d.getDate() + delta);
  return formatYmd(d);
}

export function diffDaysYmd(a: string, b: string): number {
  return Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / 86400_000);
}

export function formatShortMd(str: string): string {
  const parts = str.split('-');
  if (parts.length !== 3) return str;
  return `${Number(parts[1])}.${Number(parts[2])}`;
}

export function occursOnDate(item: TodoTaskItem, dateStr: string): boolean {
  if (!item.date) return false;
  if (item.repeat === 'none') return item.date === dateStr;
  if (dateStr < item.date) return false;
  if (item.repeat === 'daily') return true;
  if (item.repeat === 'weekdays') {
    const dow = parseYmd(dateStr).getDay();
    return dow >= 1 && dow <= 5;
  }
  if (item.repeat === 'weekly') {
    return diffDaysYmd(item.date, dateStr) % 7 === 0;
  }
  return false;
}

export function getNextPendingDate(item: TodoTaskItem): string | undefined {
  if (!item.date) return undefined;
  if (item.repeat === 'none') return item.date;
  const doneSet = new Set(item.completedDates ?? []);
  let cursor = item.date;
  for (let i = 0; i < 400; i++) {
    if (occursOnDate(item, cursor) && !doneSet.has(cursor)) {
      return cursor;
    }
    cursor = addDaysYmd(cursor, 1);
  }
  return cursor;
}

function getMondayOfWeek(baseYmd: string, weekOffset = 0): string {
  const d = parseYmd(baseYmd);
  const dow = d.getDay();
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + diffToMon + weekOffset * 7);
  return formatYmd(d);
}

const PRIORITY_META: Record<
  TodoPriority,
  { label: string; rank: number; dot: string; border: string }
> = {
  high: { label: '高', rank: 0, dot: '#e11d48', border: '#e11d48' },
  medium: { label: '中', rank: 1, dot: '#d97706', border: '#d97706' },
  low: { label: '低', rank: 2, dot: '#0284c7', border: '#0284c7' },
  none: { label: '无', rank: 3, dot: '#94a3b8', border: '#cbd5e1' },
};

const REPEAT_CYCLE: TodoRepeat[] = ['none', 'daily', 'weekdays', 'weekly'];
const REPEAT_LABELS: Record<TodoRepeat, string> = {
  none: '单次',
  daily: '每天',
  weekdays: '工作日',
  weekly: '每周',
};

const REMINDER_CYCLE: TodoReminder[] = ['none', 'at-time', '10m', '30m', '1h'];
const REMINDER_LABELS: Record<TodoReminder, string> = {
  none: '不提醒',
  'at-time': '准点提醒',
  '10m': '提前10分',
  '30m': '提前30分',
  '1h': '提前1小时',
};

const QUICK_TIMES = ['08:30', '09:00', '10:00', '14:00', '18:00', '20:00', '22:00'];
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const WEEKDAY_CN = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

/** Custom SuiJi Time Picker — Full 00:00–23:59 with native silky smooth scrolling + snap & direct input */
const SuiJiTimePicker: React.FC<{
  anchorRect: DOMRect;
  value: string;
  onChange: (val: string) => void;
  onClose: () => void;
}> = ({ anchorRect, value, onChange, onClose }) => {
  const [curH, curM] = (value || '09:00').split(':');
  const hourColRef = useRef<HTMLDivElement>(null);
  const minColRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const hIdx = HOURS.indexOf(curH);
    if (hIdx >= 0 && hourColRef.current) {
      hourColRef.current.scrollTo({ top: Math.max(0, hIdx * 30 - 60), behavior: 'auto' });
    }
    const mIdx = MINUTES.indexOf(curM);
    if (mIdx >= 0 && minColRef.current) {
      minColRef.current.scrollTo({ top: Math.max(0, mIdx * 30 - 60), behavior: 'auto' });
    }
  }, [curH, curM]);

  const popW = 256;
  const popH = 292;
  const left = Math.max(8, Math.min(window.innerWidth - popW - 8, anchorRect.left));
  const spaceBelow = window.innerHeight - anchorRect.bottom;
  const top =
    spaceBelow >= popH + 8
      ? anchorRect.bottom + 6
      : Math.max(8, anchorRect.top - popH - 6);

  return createPortal(
    <>
      <div className="fixed inset-0 z-[1055]" onClick={onClose} />
      <div
        style={{ left, top, width: popW }}
        onClick={(e) => e.stopPropagation()}
        className="fixed z-[1060] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-2xl space-y-2.5 animate-pop select-none"
      >
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            选择时间 {value ? `(${value})` : ''}
          </span>
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                onClose();
              }}
              className="text-slate-400 hover:text-rose-500 transition"
            >
              清除
            </button>
          )}
        </div>

        {/* Quick presets */}
        <div className="flex flex-wrap gap-1">
          {QUICK_TIMES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                onChange(t);
                onClose();
              }}
              className={`rounded-lg px-2 py-0.5 text-[11px] tabular-nums font-medium transition ${
                value === t
                  ? 'bg-[var(--ui-accent)] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Two silky native-momentum scroll columns (00–23 时, 00–59 分) */}
        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div>
            <div className="text-[10px] text-center text-slate-400 pb-1">时 (00–23)</div>
            <div
              ref={hourColRef}
              className="h-40 overflow-y-auto scroll-smooth snap-y snap-proximity space-y-0.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-1"
            >
              {HOURS.map((h) => {
                const active = h === curH && Boolean(value);
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => onChange(`${h}:${curM || '00'}`)}
                    className={`snap-center w-full h-[28px] rounded-lg text-xs tabular-nums font-medium transition ${
                      active
                        ? 'bg-[var(--ui-accent)] text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                    }`}
                  >
                    {h}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[10px] text-center text-slate-400 pb-1">分 (00–59)</div>
            <div
              ref={minColRef}
              className="h-40 overflow-y-auto scroll-smooth snap-y snap-proximity space-y-0.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-1"
            >
              {MINUTES.map((m) => {
                const active = m === curM && Boolean(value);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      onChange(`${curH || '09'}:${m}`);
                      onClose();
                    }}
                    className={`snap-center w-full h-[28px] rounded-lg text-xs tabular-nums font-medium transition ${
                      active
                        ? 'bg-[var(--ui-accent)] text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
};

/** Parse lightweight natural shorthand like "11.30 09:00 大礼堂开会" or "明天 14:00 交报告" */
function parseQuickShorthand(raw: string, todayStr: string): {
  title: string;
  date?: string;
  time?: string;
} {
  let text = raw.trim();
  let date: string | undefined;
  let time: string | undefined;

  if (/^今天\s+/.test(text)) {
    date = todayStr;
    text = text.replace(/^今天\s+/, '');
  } else if (/^明天\s+/.test(text)) {
    date = addDaysYmd(todayStr, 1);
    text = text.replace(/^明天\s+/, '');
  } else if (/^后天\s+/.test(text)) {
    date = addDaysYmd(todayStr, 2);
    text = text.replace(/^后天\s+/, '');
  } else {
    const mdMatch = text.match(/^(\d{1,2})[./-](\d{1,2})\s+/);
    if (mdMatch) {
      const m = Number(mdMatch[1]);
      const d = Number(mdMatch[2]);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        const yr = new Date().getFullYear();
        date = `${yr}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        text = text.slice(mdMatch[0].length);
      }
    }
  }

  const timeMatch = text.match(/(?:^|\s)(\d{1,2}):(\d{2})(?:\s|$)/);
  if (timeMatch) {
    const hh = Number(timeMatch[1]);
    const mm = Number(timeMatch[2]);
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      time = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      text = text.replace(timeMatch[0], ' ').trim();
    }
  }

  return { title: text || raw.trim(), date, time };
}

interface TodoListPanelProps {
  items: TodoTaskItem[];
  onChange: (next: TodoTaskItem[]) => void;
  compact?: boolean;
  glassMode?: boolean;
}

export const TodoListPanel: React.FC<TodoListPanelProps> = ({
  items,
  onChange,
  compact = false,
  glassMode = false,
}) => {
  const todayStr = formatYmd(new Date());
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [panelW, setPanelW] = useState<number>(compact ? 460 : 960);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const upd = () => setPanelW(el.clientWidth);
    upd();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => upd());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isNarrow = compact || panelW < 760;

  const [viewMode, setViewMode] = useState<'list' | 'week'>(() => {
    try {
      return localStorage.getItem(compact ? 'suiji-quick-todo-view' : 'suiji-todo-view') === 'week'
        ? 'week'
        : 'list';
    } catch {
      return 'list';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(compact ? 'suiji-quick-todo-view' : 'suiji-todo-view', viewMode);
    } catch {
      // ignore
    }
  }, [viewMode, compact]);

  const [sortBy, setSortBy] = useState<'priority' | 'date'>('priority');
  const [filterTab, setFilterTab] = useState<'all' | 'task' | 'event' | 'repeat' | 'done'>('all');
  const [doneSectionOpen, setDoneSectionOpen] = useState(true);
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState<string>(todayStr);
  const dayStripRef = useRef<HTMLDivElement>(null);
  const stripDragRef = useRef<{ active: boolean; startX: number; startScroll: number; moved: boolean }>({
    active: false,
    startX: 0,
    startScroll: 0,
    moved: false,
  });
  // 「轻微齿感」：拖动 1:1，松手缓出对齐到最近一齿
  const gearStepRef = useRef(52);
  const gearRafRef = useRef<number | null>(null);
  const wheelAccRef = useRef(0);

  // Continuous 49-day strip around the active week so users can hold & drag smoothly across dates
  const stripDays = useMemo(() => {
    const base = new Date(`${todayStr}T00:00:00`);
    base.setDate(base.getDate() + weekOffset * 7);
    const wdNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const out: Array<{ dateStr: string; weekday: string; dayNum: number; monthNum: number; isToday: boolean }> = [];
    for (let offset = -21; offset <= 27; offset++) {
      const d = new Date(base);
      d.setDate(base.getDate() + offset);
      const ds = formatYmd(d);
      out.push({
        dateStr: ds,
        weekday: wdNames[d.getDay()],
        dayNum: d.getDate(),
        monthNum: d.getMonth() + 1,
        isToday: ds === todayStr,
      });
    }
    return out;
  }, [todayStr, weekOffset]);

  // 一颗「齿」= 一个日期芯片 + 间距。
  // 手感：拖动全程 1:1 顺滑，只在松手时用 160ms 缓出对到最近一齿——就是「一点点顿感」，没有弹簧回弹。
  const getStripStep = (el: HTMLDivElement) => {
    const chip = el.querySelector<HTMLElement>('[data-day]');
    if (!chip) return 52;
    const cs = getComputedStyle(el);
    const gap = parseFloat(cs.columnGap || cs.gap || '6') || 6;
    return chip.getBoundingClientRect().width + gap;
  };
  const stopGear = () => {
    if (gearRafRef.current) {
      cancelAnimationFrame(gearRafRef.current);
      gearRafRef.current = null;
    }
  };
  const smoothToTooth = (el: HTMLDivElement, target: number, dur = 160) => {
    stopGear();
    const to = Math.max(0, target);
    const from = el.scrollLeft;
    const dist = to - from;
    if (Math.abs(dist) < 0.5) return;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.scrollLeft = from + dist * eased;
      if (t < 1) {
        gearRafRef.current = requestAnimationFrame(tick);
      } else {
        el.scrollLeft = to;
        gearRafRef.current = null;
      }
    };
    gearRafRef.current = requestAnimationFrame(tick);
  };

  const stripMountedRef = useRef(false);
  // Position the selected day instantly BEFORE paint when opening week view (zero slide-in flash),
  // and scroll smoothly only when stepping weeks via the < / > buttons!
  useLayoutEffect(() => {
    if (viewMode !== 'week') {
      stripMountedRef.current = false;
      return;
    }
    const el = dayStripRef.current;
    if (!el) return;
    const activeBtn = el.querySelector<HTMLElement>(`[data-day="${selectedDay}"]`);
    if (activeBtn) {
      const targetLeft = Math.max(0, activeBtn.offsetLeft - el.clientWidth / 2 + activeBtn.clientWidth / 2);
      if (!stripMountedRef.current) {
        el.scrollLeft = targetLeft;
        stripMountedRef.current = true;
      } else {
        el.scrollTo({ left: targetLeft, behavior: 'smooth' });
      }
    }
  }, [viewMode, weekOffset]);

  // Clean always-ready quick capture state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [location, setLocation] = useState('');
  const [showLocInput, setShowLocInput] = useState(false);
  const [repeat, setRepeat] = useState<TodoRepeat>('none');
  const [reminder, setReminder] = useState<TodoReminder>('none');
  const [priority, setPriority] = useState<TodoPriority>('none');

  // Popovers for Date & Custom Time Picker
  const [timePickerRect, setTimePickerRect] = useState<DOMRect | null>(null);
  const [datePopoverRect, setDatePopoverRect] = useState<DOMRect | null>(null);
  const [feedbackTip, setFeedbackTip] = useState<string | null>(null);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [inlineEditText, setInlineEditText] = useState('');
  const [ctxMenu, setCtxMenu] = useState<{
    itemId: string;
    occDate?: string;
    isDone: boolean;
    x: number;
    y: number;
  } | null>(null);

  const patchItem = (id: string, patch: Partial<TodoTaskItem>) => {
    onChange(
      items.map((it) => {
        if (it.id !== id) return it;
        const next = { ...it, ...patch };
        if (next.reminder && next.reminder !== 'none') {
          if (!next.date) next.date = todayStr;
          if (!next.time) next.time = '09:00';
        }
        if (next.repeat !== 'none' && !next.date) {
          next.date = todayStr;
        }
        return next;
      })
    );
  };

  const commitInlineEdit = (id: string) => {
    const trimmed = inlineEditText.trim();
    if (trimmed) {
      patchItem(id, { title: trimmed });
    }
    setInlineEditId(null);
    setInlineEditText('');
  };

  const flashTip = (msg: string) => {
    setFeedbackTip(msg);
    window.setTimeout(() => {
      setFeedbackTip((cur) => (cur === msg ? null : cur));
    }, 2200);
  };

  const resetCapture = () => {
    setEditingId(null);
    setTitle('');
    setDate('');
    setTime('');
    setLocation('');
    setShowLocInput(false);
    setRepeat('none');
    setReminder('none');
    setPriority('none');
  };

  const loadForEdit = (item: TodoTaskItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setDate(item.date ?? '');
    setTime(item.time ?? '');
    setLocation(item.location ?? '');
    setShowLocInput(Boolean(item.location));
    setRepeat(item.repeat);
    setReminder(item.reminder ?? 'none');
    setPriority(item.priority);
    setTimeout(() => inputRef.current?.focus(), 20);
  };

  const commitQuickAdd = () => {
    if (!title.trim()) return;
    const parsed = editingId ? { title: title.trim() } : parseQuickShorthand(title, todayStr);
    const finalTitle = parsed.title;
    const finalTime = time || parsed.time || undefined;
    const finalDate =
      date ||
      parsed.date ||
      (repeat !== 'none' || finalTime || reminder !== 'none' ? todayStr : undefined);
    const finalKind: TodoKind = finalTime || location.trim() ? 'event' : 'task';
    const finalReminder: TodoReminder =
      reminder !== 'none' ? reminder : finalTime && !editingId ? 'at-time' : 'none';
    const now = Date.now();

    if (editingId) {
      onChange(
        items.map((it) =>
          it.id === editingId
            ? {
                ...it,
                title: finalTitle,
                kind: finalKind,
                priority,
                repeat,
                date: finalDate,
                time: finalTime,
                location: location.trim() || undefined,
                reminder: finalReminder,
                updatedAt: now,
              }
            : it
        )
      );
      flashTip('已更新');
    } else {
      const created: TodoTaskItem = {
        id: `td-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        title: finalTitle,
        kind: finalKind,
        priority,
        repeat,
        date: finalDate,
        time: finalTime,
        location: location.trim() || undefined,
        reminder: finalReminder,
        completed: false,
        completedDates: repeat !== 'none' ? [] : undefined,
        createdAt: now,
        updatedAt: now,
      };
      onChange([created, ...items]);
      flashTip(
        finalReminder !== 'none' && finalTime
          ? `已添加，将于 ${formatShortMd(finalDate!)} ${finalTime} 提醒`
          : finalKind === 'event'
          ? '已添加日程'
          : '已添加待办'
      );
    }
    resetCapture();
  };

  const toggleComplete = (item: TodoTaskItem, targetDate?: string) => {
    const now = Date.now();
    if (item.repeat !== 'none') {
      const occDate = targetDate || getNextPendingDate(item) || todayStr;
      const doneSet = new Set(item.completedDates ?? []);
      const wasDone = doneSet.has(occDate);
      if (wasDone) doneSet.delete(occDate);
      else doneSet.add(occDate);
      const nextCompletedDates = Array.from(doneSet).sort();
      const updatedItem: TodoTaskItem = { ...item, completedDates: nextCompletedDates, updatedAt: now };
      onChange(items.map((it) => (it.id === item.id ? updatedItem : it)));
      if (!wasDone) {
        const nextDue = getNextPendingDate(updatedItem);
        flashTip(
          nextDue
            ? `已完成 ${formatShortMd(occDate)}，下一项：${formatShortMd(nextDue)}`
            : `已完成 ${formatShortMd(occDate)}`
        );
      }
    } else {
      const nextDone = !item.completed;
      onChange(
        items.map((it) => (it.id === item.id ? { ...it, completed: nextDone, updatedAt: now } : it))
      );
      if (nextDone) flashTip(`已完成「${item.title}」`);
    }
  };

  const deleteItem = (id: string) => {
    onChange(items.filter((it) => it.id !== id));
    if (editingId === id) resetCapture();
    flashTip('已删除');
  };

  const weekDays = useMemo(() => {
    const mon = getMondayOfWeek(todayStr, weekOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const ds = addDaysYmd(mon, i);
      const d = parseYmd(ds);
      return {
        dateStr: ds,
        dayNum: d.getDate(),
        monthNum: d.getMonth() + 1,
        weekday: WEEKDAY_CN[i],
        isToday: ds === todayStr,
      };
    });
  }, [todayStr, weekOffset]);

  useEffect(() => {
    if (!weekDays.some((w) => w.dateStr === selectedDay)) {
      setSelectedDay(weekDays.find((w) => w.isToday)?.dateStr ?? weekDays[0].dateStr);
    }
  }, [weekDays, selectedDay]);

  const sortComparator = (
    a: { item: TodoTaskItem; effDate?: string },
    b: { item: TodoTaskItem; effDate?: string }
  ) => {
    if (sortBy === 'priority') {
      const pr = PRIORITY_META[a.item.priority].rank - PRIORITY_META[b.item.priority].rank;
      if (pr !== 0) return pr;
      const da = a.effDate || '9999-99-99';
      const db = b.effDate || '9999-99-99';
      if (da !== db) return da.localeCompare(db);
      return (a.item.time || '99:99').localeCompare(b.item.time || '99:99');
    }
    const da = a.effDate || '9999-99-99';
    const db = b.effDate || '9999-99-99';
    if (da !== db) return da.localeCompare(db);
    const ta = a.item.time || '99:99';
    const tb = b.item.time || '99:99';
    if (ta !== tb) return ta.localeCompare(tb);
    return PRIORITY_META[a.item.priority].rank - PRIORITY_META[b.item.priority].rank;
  };

  const completedRows = useMemo(() => {
    const doneOnes: Array<{ key: string; item: TodoTaskItem; occDate?: string; isDone: boolean }> = [];
    for (const it of items) {
      if (filterTab === 'task' && (it.kind !== 'task' || it.repeat !== 'none')) continue;
      if (filterTab === 'event' && it.kind !== 'event') continue;
      if (filterTab === 'repeat' && it.repeat === 'none') continue;
      if (it.repeat === 'none' && it.completed) {
        doneOnes.push({ key: it.id, item: it, occDate: it.date, isDone: true });
      } else if (it.repeat !== 'none' && (it.completedDates?.length ?? 0) > 0) {
        const recent = [...(it.completedDates ?? [])].sort().reverse().slice(0, 5);
        for (const d of recent) {
          doneOnes.push({ key: `${it.id}:${d}`, item: it, occDate: d, isDone: true });
        }
      }
    }
    return doneOnes;
  }, [items, filterTab]);

  const listRows = useMemo(() => {
    if (filterTab === 'done') return completedRows;

    return items
      .filter((it) => {
        if (it.repeat === 'none' && it.completed) return false;
        if (filterTab === 'task') return it.kind === 'task' && it.repeat === 'none';
        if (filterTab === 'event') return it.kind === 'event';
        if (filterTab === 'repeat') return it.repeat !== 'none';
        return true;
      })
      .map((it) => {
        const effDate = it.repeat !== 'none' ? getNextPendingDate(it) : it.date;
        return { key: `${it.id}:${effDate || 'any'}`, item: it, occDate: effDate, effDate, isDone: false };
      })
      .sort(sortComparator);
  }, [items, filterTab, sortBy, completedRows]);

  const getDayOccurrences = (dateStr: string) =>
    items
      .filter((it) => occursOnDate(it, dateStr))
      .map((it) => {
        const isDone =
          it.repeat !== 'none' ? (it.completedDates ?? []).includes(dateStr) : Boolean(it.completed);
        return { item: it, effDate: dateStr, isDone };
      })
      .sort((a, b) => {
        if (a.isDone !== b.isDone) return a.isDone ? 1 : -1;
        return sortComparator(a, b);
      });

  const timelessTasks = useMemo(
    () =>
      items
        .filter((it) => !it.date && it.repeat === 'none' && !it.completed)
        .map((it) => ({ item: it, effDate: undefined }))
        .sort(sortComparator),
    [items, sortBy]
  );

  const pendingCount = useMemo(
    () => items.filter((it) => it.repeat !== 'none' || !it.completed).length,
    [items]
  );

  const renderTaskCard = (
    item: TodoTaskItem,
    occDate: string | undefined,
    isDone: boolean,
    dense = false
  ) => {
    const pMeta = PRIORITY_META[item.priority];
    const isOverdue = Boolean(!isDone && occDate && occDate < todayStr);
    const isTodayDue = Boolean(!isDone && occDate && occDate === todayStr);
    const hasReminder = Boolean(item.reminder && item.reminder !== 'none' && item.time);

    const isInlineEditing = inlineEditId === item.id;

    return (
      <div
        key={`${item.id}-${occDate || 'none'}-${isDone ? '1' : '0'}`}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setCtxMenu({
            itemId: item.id,
            occDate,
            isDone,
            x: e.clientX,
            y: e.clientY,
          });
        }}
        onDoubleClick={(e) => {
          const target = e.target as HTMLElement;
          if (target.closest('button') || target.closest('input')) return;
          e.stopPropagation();
          setInlineEditId(item.id);
          setInlineEditText(item.title);
        }}
        title="双击修改内容 · 右键调配日期/时间/提醒/循环"
        style={{ borderLeftColor: isDone ? '#cbd5e1' : pMeta.border }}
        className={`group relative rounded-xl border border-l-[3px] shadow-2xs hover:shadow-sm transition-all ${
          glassMode
            ? 'border-white/50 dark:border-white/15 bg-white/38 dark:bg-slate-900/45 hover:bg-white/55 dark:hover:bg-slate-900/60'
            : 'border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900/95 hover:border-slate-300/90 dark:hover:border-slate-600'
        } ${
          dense ? 'px-2.5 py-2' : 'px-3.5 py-2.5'
        } ${isDone ? 'opacity-60' : ''}`}
      >
        <div className="flex items-start gap-2.5">
          <button
            type="button"
            onClick={() => toggleComplete(item, occDate)}
            title={isDone ? '取消完成' : '标记完成'}
            className={`mt-0.5 shrink-0 size-[18px] rounded-[5px] border-[1.5px] flex items-center justify-center transition-all duration-150 active:scale-90 ${
              isDone
                ? 'bg-slate-800 dark:bg-slate-200 border-slate-800 dark:border-slate-200 text-white dark:text-slate-900'
                : 'border-slate-300 dark:border-slate-600 hover:border-[var(--ui-accent)] hover:bg-[var(--ui-accent-soft)]'
            }`}
          >
            {isDone && <Check className="size-3 stroke-[3]" />}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-1.5">
              {isInlineEditing ? (
                <input
                  autoFocus
                  value={inlineEditText}
                  onChange={(e) => setInlineEditText(e.target.value)}
                  onBlur={() => commitInlineEdit(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitInlineEdit(item.id);
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      setInlineEditId(null);
                      setInlineEditText('');
                    }
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className={`flex-1 min-w-0 rounded-md border border-[var(--ui-accent)] bg-white dark:bg-slate-800 px-1.5 py-0.5 ${
                    dense ? 'text-xs' : 'text-[13px]'
                  } font-semibold text-slate-900 dark:text-slate-50 outline-none select-text`}
                />
              ) : (
                <span
                  className={`${
                    dense ? 'text-xs' : 'text-[13px]'
                  } font-semibold leading-snug break-words ${
                    isDone
                      ? 'line-through text-slate-400 dark:text-slate-500'
                      : 'text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {item.title}
                </span>
              )}

              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                <button
                  type="button"
                  title="编辑"
                  onClick={() => loadForEdit(item)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Pencil className="size-3" />
                </button>
                <button
                  type="button"
                  title="删除"
                  onClick={() => deleteItem(item.id)}
                  className="p-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-1 text-[10.5px]">
              {occDate ? (
                <span
                  className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium tabular-nums ${
                    isOverdue
                      ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300'
                      : isTodayDue
                      ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {formatShortMd(occDate)}
                  {isOverdue ? ' · 待补' : isTodayDue ? ' · 今天' : ''}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-md bg-slate-100 dark:bg-slate-800 text-slate-400 px-1.5 py-0.5">
                  随时
                </span>
              )}

              {item.time && (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 tabular-nums font-medium">
                  <Clock className="size-2.5 opacity-70" /> {item.time}
                </span>
              )}

              {hasReminder && (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-300 px-1.5 py-0.5 font-medium">
                  <Bell className="size-2.5" /> {REMINDER_LABELS[item.reminder!]}
                </span>
              )}

              {item.location && (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 max-w-[130px] truncate">
                  <MapPin className="size-2.5 shrink-0" /> {item.location}
                </span>
              )}

              {item.repeat !== 'none' && (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] px-1.5 py-0.5 font-medium">
                  <Repeat className="size-2.5" /> {REPEAT_LABELS[item.repeat]}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div ref={rootRef} className="flex-1 h-full flex flex-col min-h-0 overflow-hidden select-none">
      {/* Ultra-Clean Quick-Capture Bar (Always ready, zero heavy modal!) */}
      <div className={`${compact ? 'px-2.5 pt-2.5 pb-2' : 'px-5 sm:px-8 pt-3.5 pb-2.5'} shrink-0`}>
        <div
          className={`rounded-2xl border shadow-xs transition-colors ${
            glassMode
              ? editingId
                ? 'border-[var(--ui-accent)] bg-white/55 dark:bg-slate-900/60 ring-2 ring-[var(--ui-accent)]/15'
                : 'border-white/55 dark:border-white/15 bg-white/40 dark:bg-slate-900/45 focus-within:border-[var(--ui-accent)] focus-within:bg-white/60'
              : editingId
              ? 'border-[var(--ui-accent)] bg-white dark:bg-slate-900 ring-2 ring-[var(--ui-accent)]/15'
              : 'border-slate-200/85 dark:border-slate-700/85 bg-white dark:bg-slate-900 focus-within:border-[var(--ui-accent)]'
          } p-3 space-y-2.5`}
        >
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitQuickAdd();
                if (e.key === 'Escape' && editingId) resetCapture();
              }}
              placeholder="速记任务或日程，回车添加（如：修耳机 / 11.30 09:00 大礼堂开会）"
              className="flex-1 min-w-0 bg-transparent px-1.5 py-1.5 text-[13.5px] text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none select-text"
            />
            {editingId && (
              <button
                type="button"
                onClick={resetCapture}
                className="rounded-lg px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                取消
              </button>
            )}
            <button
              type="button"
              onClick={commitQuickAdd}
              disabled={!title.trim()}
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--ui-accent)] text-white px-3 py-1.5 text-xs font-semibold hover:opacity-90 disabled:opacity-40 transition shrink-0"
            >
              <Plus className="size-3.5" /> {editingId ? '保存' : '添加'}
            </button>
          </div>

          {/* Single compact pill row for optional Date / Time / Reminder / Repeat / Location / Priority */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {/* Date pill */}
            <button
              type="button"
              onClick={(e) => setDatePopoverRect(e.currentTarget.getBoundingClientRect())}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                date
                  ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <Calendar className="size-3" />
              <span>{date ? (date === todayStr ? '今天' : formatShortMd(date)) : '随时'}</span>
            </button>

            {/* Custom Damped Time Picker pill */}
            <button
              type="button"
              onClick={(e) => setTimePickerRect(e.currentTarget.getBoundingClientRect())}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium tabular-nums transition ${
                time
                  ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <Clock className="size-3" />
              <span>{time || '时间'}</span>
            </button>

            {/* Reminder toggle pill */}
            <button
              type="button"
              onClick={() => {
                const next = REMINDER_CYCLE[(REMINDER_CYCLE.indexOf(reminder) + 1) % REMINDER_CYCLE.length];
                setReminder(next);
                if (next !== 'none' && !date) setDate(todayStr);
                if (next !== 'none' && !time) setTime('09:00');
              }}
              title="点击切换提醒时机"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                reminder !== 'none'
                  ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              {reminder !== 'none' ? <Bell className="size-3" /> : <BellOff className="size-3 opacity-70" />}
              <span>{REMINDER_LABELS[reminder]}</span>
            </button>

            {/* Repeat cycle pill */}
            <button
              type="button"
              onClick={() => {
                const next = REPEAT_CYCLE[(REPEAT_CYCLE.indexOf(repeat) + 1) % REPEAT_CYCLE.length];
                setRepeat(next);
                if (next !== 'none' && !date) setDate(todayStr);
              }}
              title="点击切换循环规则"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                repeat !== 'none'
                  ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <Repeat className="size-3" />
              <span>{REPEAT_LABELS[repeat]}</span>
            </button>

            {/* Optional Location toggle / inline input */}
            {showLocInput ? (
              <div className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-[11px]">
                <MapPin className="size-3 text-emerald-600 shrink-0" />
                <input
                  autoFocus
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitQuickAdd();
                  }}
                  placeholder="地点如大礼堂"
                  className="w-24 bg-transparent text-emerald-700 dark:text-emerald-300 placeholder:text-emerald-400/70 outline-none select-text"
                />
                <button
                  type="button"
                  onClick={() => {
                    setLocation('');
                    setShowLocInput(false);
                  }}
                  className="text-emerald-500 hover:text-emerald-700"
                >
                  <X className="size-3" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowLocInput(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition"
              >
                <MapPin className="size-3" /> 地点
              </button>
            )}

            {/* Priority dots */}
            <div className="ml-auto inline-flex items-center gap-1 rounded-lg bg-slate-100/80 dark:bg-slate-800/80 px-2 py-1">
              {(['high', 'medium', 'low', 'none'] as TodoPriority[]).map((p) => {
                const active = priority === p;
                return (
                  <button
                    key={p}
                    type="button"
                    title={`优先级：${PRIORITY_META[p].label}`}
                    onClick={() => setPriority(p)}
                    className={`size-4 rounded-full flex items-center justify-center transition ${
                      active ? 'ring-2 ring-slate-400/60 dark:ring-slate-300/60 bg-white dark:bg-slate-700' : 'opacity-55 hover:opacity-100'
                    }`}
                  >
                    <span className="size-2 rounded-full" style={{ backgroundColor: PRIORITY_META[p].dot }} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Compact View / Filter / Sort Bar */}
      <div
        className={`${
          compact ? 'px-3 pb-2' : 'px-5 sm:px-8 pb-2.5'
        } flex flex-wrap items-center justify-between gap-2 shrink-0`}
      >
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500'
              }`}
            >
              <ListTodo className="size-3" /> 列表
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition ${
                viewMode === 'week'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500'
              }`}
            >
              <CalendarRange className="size-3" /> 周视图
            </button>
          </div>

          {viewMode === 'list' &&
            (
              [
                ['all', `全部 ${pendingCount}`],
                ['task', '单次'],
                ['event', '日程'],
                ['repeat', '循环'],
                ['done', `已完成${completedRows.length > 0 ? ` ${completedRows.length}` : ''}`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilterTab(k)}
                className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  filterTab === k
                    ? 'bg-[var(--ui-accent)] text-white shadow-2xs'
                    : k === 'done' && completedRows.length > 0
                    ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent-border)] hover:brightness-95'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                }`}
              >
                {k === 'done' && <Check className="size-3" />}
                <span>{label}</span>
              </button>
            ))}
        </div>

        <button
          type="button"
          onClick={() => setSortBy((s) => (s === 'priority' ? 'date' : 'priority'))}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 shrink-0"
        >
          <ArrowUpDown className="size-3 text-[var(--ui-accent)]" />
          {sortBy === 'priority' ? '按优先级' : '按时间'}
        </button>
      </div>

      {/* VIEW 1: LIST VIEW (Completed items stay cleanly visible & struck-through in a collapsible section below!) */}
      {viewMode === 'list' && (
        <div
          className={`flex-1 overflow-y-auto ${
            compact ? 'px-3 pb-4 space-y-2' : 'px-5 sm:px-8 pb-24 space-y-2'
          }`}
        >
          {listRows.length === 0 && (filterTab === 'done' || completedRows.length === 0) ? (
            <div className="py-12 text-center text-xs text-slate-400">
              {filterTab === 'done' ? '暂无已完成记录' : '在上方输入内容回车，即可快速记下一条待办或日程'}
            </div>
          ) : (
            <>
              {listRows.map((row) => renderTaskCard(row.item, row.occDate, row.isDone, compact))}

              {filterTab !== 'done' && completedRows.length > 0 && (
                <div className="pt-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--ui-accent-soft)]/70 dark:bg-slate-800/70 border border-[var(--ui-accent-border)] px-3 py-1.5">
                    <button
                      type="button"
                      onClick={() => setDoneSectionOpen((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ui-accent-text)] transition"
                    >
                      <span className={`inline-block text-[10px] transition-transform ${doneSectionOpen ? 'rotate-90' : ''}`}>
                        ▸
                      </span>
                      <Check className="size-3.5" />
                      <span>已完成</span>
                      <span className="rounded-full bg-[var(--ui-accent)]/15 px-1.5 py-0 text-[10.5px] tabular-nums">
                        {completedRows.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(items.filter((it) => it.repeat !== 'none' || !it.completed));
                        flashTip('已清空已完成的单次任务');
                      }}
                      className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-rose-500 transition"
                    >
                      清空已完成
                    </button>
                  </div>
                  {doneSectionOpen &&
                    completedRows.map((row) => renderTaskCard(row.item, row.occDate, true, compact))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* VIEW 2: WEEK VIEW */}
      {viewMode === 'week' && (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div
            className={`${
              compact ? 'px-3 pb-2' : 'px-5 sm:px-8 pb-2.5'
            } flex items-center justify-between gap-2 shrink-0`}
          >
            <div className="flex items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums px-1">
                {formatShortMd(weekDays[0].dateStr)} — {formatShortMd(weekDays[6].dateStr)}
              </span>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 1)}
                className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight className="size-3.5" />
              </button>
              {weekOffset !== 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setWeekOffset(0);
                    setSelectedDay(todayStr);
                  }}
                  className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300"
                >
                  <RotateCcw className="size-3" /> 本周
                </button>
              )}
            </div>
          </div>

          {isNarrow ? (
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
              {/* Silky continuous horizontal drag-to-scroll date strip (hold & drag freely like a timeline!) */}
              <div
                ref={dayStripRef}
                onPointerDown={(e) => {
                  const el = dayStripRef.current;
                  if (!el) return;
                  gearStepRef.current = getStripStep(el);
                  stopGear();
                  stripDragRef.current = {
                    active: true,
                    startX: e.clientX,
                    startScroll: el.scrollLeft,
                    moved: false,
                  };
                  el.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  const st = stripDragRef.current;
                  const el = dayStripRef.current;
                  if (!st.active || !el) return;
                  const dx = e.clientX - st.startX;
                  if (Math.abs(dx) > 4) st.moved = true;
                  el.scrollLeft = st.startScroll - dx;
                }}
                onPointerUp={(e) => {
                  const el = dayStripRef.current;
                  if (el && el.hasPointerCapture(e.pointerId)) {
                    el.releasePointerCapture(e.pointerId);
                  }
                  const moved = stripDragRef.current.moved;
                  stripDragRef.current.active = false;
                  if (moved && el) {
                    smoothToTooth(el, Math.round(el.scrollLeft / gearStepRef.current) * gearStepRef.current);
                  } else {
                    stopGear();
                  }
                  setTimeout(() => {
                    stripDragRef.current.moved = false;
                  }, 0);
                }}
                onPointerCancel={() => {
                  stripDragRef.current.active = false;
                  stripDragRef.current.moved = false;
                }}
                onWheel={(e) => {
                  const el = dayStripRef.current;
                  if (!el) return;
                  const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
                  if (!d) return;
                  wheelAccRef.current += d;
                  // 滚轮/触控板：累积到一齿就整格拨一下
                  if (Math.abs(wheelAccRef.current) < 48) return;
                  const dir = Math.sign(wheelAccRef.current);
                  wheelAccRef.current = 0;
                  const step = getStripStep(el);
                  const base = Math.round(el.scrollLeft / step) * step;
                  smoothToTooth(el, base + dir * step);
                }}
                className="px-3 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 cursor-grab active:cursor-grabbing select-none"
              >
                {stripDays.map((wd) => {
                  const occs = getDayOccurrences(wd.dateStr);
                  const pendingInDay = occs.filter((o) => !o.isDone).length;
                  const active = selectedDay === wd.dateStr;
                  return (
                    <button
                      key={wd.dateStr}
                      data-day={wd.dateStr}
                      type="button"
                      onClick={() => {
                        if (stripDragRef.current.moved) return;
                        setSelectedDay(wd.dateStr);
                        setDate(wd.dateStr);
                      }}
                      className={`shrink-0 w-[46px] rounded-xl py-1.5 flex flex-col items-center gap-0.5 transition-colors ${
                        active
                          ? 'bg-[var(--ui-accent)] text-white shadow-xs'
                          : wd.isToday
                          ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent-border)]'
                          : glassMode
                          ? 'bg-white/40 hover:bg-white/65 text-slate-700'
                          : 'bg-white/85 dark:bg-slate-800/75 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span className="text-[10px] opacity-80">{wd.weekday.slice(1)}</span>
                      <span className="text-xs font-bold tabular-nums">
                        {wd.dayNum === 1 ? `${wd.monthNum}月` : wd.dayNum}
                      </span>
                      <span
                        className={`size-1.5 rounded-full ${
                          pendingInDay > 0 ? (active ? 'bg-white' : 'bg-[var(--ui-accent)]') : 'opacity-0'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-2">
                {(() => {
                  const dayList = getDayOccurrences(selectedDay);
                  return (
                    <>
                      {dayList.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 py-6 text-center text-[11px] text-slate-400">
                          {formatShortMd(selectedDay)} 暂无排期
                        </div>
                      ) : (
                        dayList.map((o) => renderTaskCard(o.item, selectedDay, o.isDone, true))
                      )}
                      {timelessTasks.length > 0 && (
                        <div className="pt-2 space-y-1.5">
                          <div className="text-[11px] font-semibold text-slate-400">
                            随时待办（{timelessTasks.length}）
                          </div>
                          {timelessTasks.map((t) => renderTaskCard(t.item, undefined, false, true))}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden px-5 sm:px-8 pb-20 gap-3">
              <div className="flex-1 min-h-0 grid grid-cols-7 gap-2.5 overflow-hidden">
                {weekDays.map((wd) => {
                  const occs = getDayOccurrences(wd.dateStr);
                  return (
                    <div
                      key={wd.dateStr}
                      className={`flex flex-col min-h-0 rounded-2xl border overflow-hidden ${
                        wd.isToday
                          ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)]/35 dark:bg-[var(--ui-accent-soft)]/15'
                          : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50'
                      }`}
                    >
                      <div className="px-2.5 py-2 border-b border-slate-200/60 dark:border-slate-800 flex items-center justify-between gap-1 shrink-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`text-xs font-bold tabular-nums ${
                              wd.isToday ? 'text-[var(--ui-accent-text)]' : 'text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {wd.monthNum}.{wd.dayNum}
                          </span>
                          <span className="text-[10.5px] text-slate-400 truncate">{wd.weekday}</span>
                        </div>
                        <button
                          type="button"
                          title={`选中 ${wd.monthNum}.${wd.dayNum} 快速添加`}
                          onClick={() => {
                            setDate(wd.dateStr);
                            inputRef.current?.focus();
                          }}
                          className="p-0.5 rounded-md text-slate-400 hover:text-[var(--ui-accent-text)] hover:bg-white dark:hover:bg-slate-800"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                      <div className="flex-1 overflow-y-auto p-2 space-y-2">
                        {occs.length === 0 ? (
                          <div className="py-6 text-center text-[10.5px] text-slate-300 dark:text-slate-600">
                            空闲
                          </div>
                        ) : (
                          occs.map((o) => renderTaskCard(o.item, wd.dateStr, o.isDone, true))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {timelessTasks.length > 0 && (
                <div className="shrink-0 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 p-3 space-y-2">
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    随时待办（{timelessTasks.length}）
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 max-h-32 overflow-y-auto">
                    {timelessTasks.map((t) => renderTaskCard(t.item, undefined, false, true))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Compact Date Quick Popover */}
      {datePopoverRect &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[1055]" onClick={() => setDatePopoverRect(null)} />
            <div
              style={{
                left: Math.max(8, Math.min(window.innerWidth - 228, datePopoverRect.left)),
                top: Math.min(window.innerHeight - 170, datePopoverRect.bottom + 6),
              }}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-[1060] w-56 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-2xl space-y-2.5 animate-pop text-xs"
            >
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { label: '随时（无日期）', val: '' },
                  { label: '今天', val: todayStr },
                  { label: '明天', val: addDaysYmd(todayStr, 1) },
                  { label: '后天', val: addDaysYmd(todayStr, 2) },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setDate(opt.val);
                      setDatePopoverRect(null);
                    }}
                    className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                      date === opt.val
                        ? 'bg-[var(--ui-accent)] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setDatePopoverRect(null);
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs outline-none"
              />
            </div>
          </>,
          document.body
        )}

      {/* Custom Damped Time Picker Popover */}
      {timePickerRect && (
        <SuiJiTimePicker
          anchorRect={timePickerRect}
          value={time}
          onChange={setTime}
          onClose={() => setTimePickerRect(null)}
        />
      )}

      {/* Right-Click Quick-Config Context Menu for Todo Cards (compact 1-screen layout, zero clipping!) */}
      {ctxMenu &&
        (() => {
          const targetItem = items.find((i) => i.id === ctxMenu.itemId);
          if (!targetItem) return null;
          const menuW = Math.min(316, Math.max(248, window.innerWidth - 16));
          const menuH = 290;
          const left = Math.max(8, Math.min(ctxMenu.x, window.innerWidth - menuW - 8));
          const top = Math.max(8, Math.min(ctxMenu.y, window.innerHeight - menuH - 8));
          return createPortal(
            <>
              <div
                className="fixed inset-0 z-[1055]"
                onClick={() => setCtxMenu(null)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setCtxMenu(null);
                }}
              />
              <div
                style={{ left, top, width: menuW, maxHeight: Math.max(220, window.innerHeight - 16) }}
                onClick={(e) => e.stopPropagation()}
                className="fixed z-[1065] overflow-y-auto rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl p-2.5 shadow-2xl space-y-2 text-[11px] animate-pop select-none"
              >
                {/* Date Quick Row */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-[10px] font-semibold text-slate-400">日期</span>
                    <input
                      type="date"
                      value={targetItem.date ?? ''}
                      onChange={(e) => patchItem(targetItem.id, { date: e.target.value || undefined })}
                      className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5 text-[10.5px] outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { label: '随时', val: undefined as string | undefined },
                      { label: '今天', val: todayStr },
                      { label: '明天', val: addDaysYmd(todayStr, 1) },
                      { label: '后天', val: addDaysYmd(todayStr, 2) },
                    ].map((opt) => {
                      const active = (targetItem.date || undefined) === opt.val;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => patchItem(targetItem.id, { date: opt.val })}
                          className={`rounded-lg py-1 font-medium transition ${
                            active
                              ? 'bg-[var(--ui-accent)] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Time Quick Row (all 6 in 1 clean row!) */}
                <div className="space-y-1">
                  <div className="px-0.5 text-[10px] font-semibold text-slate-400">时间</div>
                  <div className="grid grid-cols-6 gap-1">
                    {[
                      { label: '不设', val: undefined as string | undefined },
                      { label: '09:00', val: '09:00' },
                      { label: '12:00', val: '12:00' },
                      { label: '14:00', val: '14:00' },
                      { label: '18:00', val: '18:00' },
                      { label: '20:00', val: '20:00' },
                    ].map((opt) => {
                      const active = (targetItem.time || undefined) === opt.val;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() =>
                            patchItem(targetItem.id, {
                              time: opt.val,
                              date: opt.val && !targetItem.date ? todayStr : targetItem.date,
                            })
                          }
                          className={`rounded-lg py-1 text-[10.5px] font-medium tabular-nums transition ${
                            active
                              ? 'bg-[var(--ui-accent)] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Reminder Quick Row (all 4 in 1 clean row!) */}
                <div className="space-y-1">
                  <div className="px-0.5 text-[10px] font-semibold text-slate-400">提醒</div>
                  <div className="grid grid-cols-4 gap-1">
                    {REMINDER_CYCLE.map((r) => {
                      const active = (targetItem.reminder ?? 'none') === r;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => patchItem(targetItem.id, { reminder: r })}
                          className={`rounded-lg py-1 px-1 text-[10.5px] font-medium truncate transition ${
                            active
                              ? 'bg-[var(--ui-accent)] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {REMINDER_LABELS[r]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Repeat Quick Row */}
                <div className="space-y-1">
                  <div className="px-0.5 text-[10px] font-semibold text-slate-400">循环</div>
                  <div className="grid grid-cols-4 gap-1">
                    {REPEAT_CYCLE.map((rp) => {
                      const active = targetItem.repeat === rp;
                      return (
                        <button
                          key={rp}
                          type="button"
                          onClick={() => patchItem(targetItem.id, { repeat: rp })}
                          className={`rounded-lg py-1 font-medium transition ${
                            active
                              ? 'bg-[var(--ui-accent)] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {REPEAT_LABELS[rp]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Priority Row */}
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-[10px] font-semibold text-slate-400">优先级</span>
                  <div className="inline-flex items-center gap-1.5">
                    {(['high', 'medium', 'low', 'none'] as TodoPriority[]).map((p) => {
                      const active = targetItem.priority === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          title={PRIORITY_META[p].label}
                          onClick={() => patchItem(targetItem.id, { priority: p })}
                          className={`size-5 rounded-full flex items-center justify-center transition ${
                            active ? 'ring-2 ring-[var(--ui-accent)] bg-slate-100 dark:bg-slate-800' : 'opacity-65 hover:opacity-100'
                          }`}
                        >
                          <span className="size-2.5 rounded-full" style={{ backgroundColor: PRIORITY_META[p].dot }} />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="h-px bg-slate-100 dark:bg-slate-800" />

                {/* Quick Actions (all 4 in 1 clean row — always 100% visible!) */}
                <div className="grid grid-cols-4 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCtxMenu(null);
                      setInlineEditId(targetItem.id);
                      setInlineEditText(targetItem.title);
                    }}
                    className="flex items-center justify-center gap-0.5 rounded-lg py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium text-[10.5px]"
                  >
                    <Pencil className="size-2.5 shrink-0" /> 改名
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCtxMenu(null);
                      loadForEdit(targetItem);
                    }}
                    className="flex items-center justify-center rounded-lg py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium text-[10.5px]"
                  >
                    编辑
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toggleComplete(targetItem, ctxMenu.occDate);
                      setCtxMenu(null);
                    }}
                    className="flex items-center justify-center gap-0.5 rounded-lg py-1.5 bg-[var(--ui-accent-soft)] hover:brightness-95 text-[var(--ui-accent-text)] font-medium text-[10.5px] transition"
                  >
                    <Check className="size-2.5 shrink-0" /> {ctxMenu.isDone ? '取消' : '完成'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteItem(targetItem.id);
                      setCtxMenu(null);
                    }}
                    className="flex items-center justify-center gap-0.5 rounded-lg py-1.5 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-600 dark:text-rose-300 font-medium text-[10.5px]"
                  >
                    <Trash2 className="size-2.5 shrink-0" /> 删除
                  </button>
                </div>
              </div>
            </>,
            document.body
          );
        })()}

      {/* Subtle feedback toast */}
      {feedbackTip && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 z-[1100] rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-3.5 py-1.5 text-[11px] font-medium shadow-lg animate-pop whitespace-nowrap">
          {feedbackTip}
        </div>
      )}
    </div>
  );
};
