import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  BellRing,
  Check,
  ChevronDown,
  ChevronRight,
  CornerDownRight,
  FilePlus2,
  PauseCircle,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  TodoReminder,
  TodoRepeat,
  TodoStatus,
  TodoSubtaskItem,
  TodoTaskItem,
} from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { createNode } from '../utils/tree';
import { addDaysYmd, formatShortMd, formatYmd } from './TodoListPanel';

const GROUPS_STORAGE_KEY = 'suiji-mobile-todo-groups-v1';
const SEEDED_STORAGE_KEY = 'suiji-mobile-todo-seeded-v1';
const DEFAULT_GROUPS = ['生活', '工作'];

const STATUS_TABS: Array<{ id: TodoStatus; label: string }> = [
  { id: 'todo', label: '待办' },
  { id: 'snoozed', label: '暂缓' },
  { id: 'completed', label: '已完成' },
  { id: 'cancelled', label: '已取消' },
];

const REPEAT_OPTIONS: Array<{ id: TodoRepeat; label: string }> = [
  { id: 'none', label: '不重复' },
  { id: 'daily', label: '每天' },
  { id: 'weekdays', label: '工作日' },
  { id: 'weekly', label: '每周' },
];

const CONFETTI_PARTICLES = [
  { dx: -15, dy: -13, color: '#f43f5e' },
  { dx: 14, dy: -14, color: '#f59e0b' },
  { dx: -17, dy: 4, color: '#10b981' },
  { dx: 16, dy: 5, color: '#3b82f6' },
  { dx: -5, dy: -18, color: '#a855f7' },
  { dx: 6, dy: 15, color: '#ec4899' },
];

export function resolveTodoStatus(item: TodoTaskItem): TodoStatus {
  if (item.status) return item.status;
  return item.completed ? 'completed' : 'todo';
}

function loadSavedGroups(): string[] {
  try {
    const raw = localStorage.getItem(GROUPS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter((g) => typeof g === 'string' && g.trim());
      }
    }
  } catch {
    // ignore
  }
  return [...DEFAULT_GROUPS];
}

function formatReminderBadge(item: TodoTaskItem, todayYmd: string): string | null {
  if (!item.date && !item.time) return null;
  const parts: string[] = [];
  if (item.date) {
    const tomorrow = addDaysYmd(todayYmd, 1);
    if (item.date === todayYmd) parts.push('今天');
    else if (item.date === tomorrow) parts.push('明天');
    else parts.push(formatShortMd(item.date));
  }
  if (item.time) parts.push(item.time);
  if (item.repeat && item.repeat !== 'none') {
    const repMap: Record<TodoRepeat, string> = {
      none: '',
      daily: '每天',
      weekdays: '工作日',
      weekly: '每周',
    };
    parts.push(repMap[item.repeat]);
  }
  return parts.join(' ');
}

function getNextSaturdayYmd(baseYmd: string): string {
  const [y, m, d] = baseYmd.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const dow = dt.getDay();
  const delta = dow === 6 ? 7 : (6 - dow + 7) % 7;
  dt.setDate(dt.getDate() + (delta === 0 ? 7 : delta));
  return formatYmd(dt);
}

function requestBrowserNotificationIfNeeded() {
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      void Notification.requestPermission();
    }
  } catch {
    // ignore
  }
}

export const MobileTodoChecklistView: React.FC = () => {
  const { todoItems, setTodoItems, createDocument, setMainView } = useWorkspaceStore();

  const [activeTab, setActiveTab] = useState<TodoStatus>('todo');
  const [groups, setGroups] = useState<string[]>(loadSavedGroups);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [addingGroup, setAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');

  // Inline focus tracking so tapping or pressing Enter focuses the exact input smoothly
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);
  const [pendingFocusKey, setPendingFocusKey] = useState<string | null>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Brief celebration state before completed task transitions out of 'todo' tab
  const [celebratingIds, setCelebratingIds] = useState<Record<string, boolean>>({});

  // Lightweight Reminder Sheet target item id
  const [reminderItemId, setReminderItemId] = useState<string | null>(null);

  const todayYmd = useMemo(() => formatYmd(new Date()), []);

  // Seed clean GlassToDo starter items on very first visit if empty
  useEffect(() => {
    try {
      if (localStorage.getItem(SEEDED_STORAGE_KEY)) return;
      localStorage.setItem(SEEDED_STORAGE_KEY, '1');
      if (todoItems.length === 0) {
        const now = Date.now();
        const satYmd = getNextSaturdayYmd(todayYmd);
        const starter: TodoTaskItem[] = [
          {
            id: `todo_${now}_1`,
            title: '周六去湖边野餐',
            kind: 'task',
            priority: 'none',
            repeat: 'none',
            status: 'todo',
            group: '生活',
            date: satYmd,
            time: '10:00',
            reminder: 'at-time',
            subtasks: [
              { id: `sub_${now}_1`, title: '三明治和水果', completed: true },
              { id: `sub_${now}_2`, title: '带上野餐垫', completed: false },
              { id: `sub_${now}_3`, title: '记得防晒', completed: false },
            ],
            completed: false,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `todo_${now}_2`,
            title: '傍晚赶上末班车',
            kind: 'task',
            priority: 'none',
            repeat: 'none',
            status: 'todo',
            group: '生活',
            completed: false,
            createdAt: now - 1000,
            updatedAt: now - 1000,
          },
          {
            id: `todo_${now}_3`,
            title: '周五把周报发掉',
            kind: 'task',
            priority: 'none',
            repeat: 'weekly',
            status: 'todo',
            group: '工作',
            date: todayYmd,
            time: '18:00',
            reminder: 'at-time',
            completed: false,
            createdAt: now - 2000,
            updatedAt: now - 2000,
          },
        ];
        setTodoItems(starter);
      }
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-focus newly created inline task or subtask input
  useEffect(() => {
    if (!pendingFocusKey) return;
    const timer = window.setTimeout(() => {
      const el = inputRefs.current[pendingFocusKey];
      if (el) {
        el.focus();
        const len = el.value.length;
        try {
          el.setSelectionRange(len, len);
        } catch {
          // ignore
        }
      }
      setPendingFocusKey(null);
    }, 30);
    return () => window.clearTimeout(timer);
  }, [pendingFocusKey, todoItems]);

  const saveGroups = (next: string[]) => {
    setGroups(next);
    try {
      localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const allGroups = useMemo(() => {
    const set = new Set<string>(groups);
    for (const item of todoItems) {
      if (item.group?.trim()) set.add(item.group.trim());
    }
    if (set.size === 0) set.add('生活');
    return Array.from(set);
  }, [groups, todoItems]);

  // Insert an inline blank task inside a group and focus it immediately
  const insertInlineTask = (groupName: string, afterItemId?: string) => {
    const now = Date.now();
    const newId = `todo_${now}_${Math.random().toString(36).slice(2, 6)}`;
    const newItem: TodoTaskItem = {
      id: newId,
      title: '',
      kind: 'task',
      priority: 'none',
      repeat: 'none',
      status: activeTab === 'snoozed' ? 'snoozed' : 'todo',
      group: groupName,
      completed: false,
      createdAt: now,
      updatedAt: now,
    };

    const currentList = useWorkspaceStore.getState().todoItems;
    let nextList: TodoTaskItem[];
    if (afterItemId) {
      const idx = currentList.findIndex((t) => t.id === afterItemId);
      if (idx >= 0) {
        nextList = [...currentList.slice(0, idx + 1), newItem, ...currentList.slice(idx + 1)];
      } else {
        nextList = [...currentList, newItem];
      }
    } else {
      nextList = [...currentList, newItem];
    }

    if (activeTab === 'completed' || activeTab === 'cancelled') {
      setActiveTab('todo');
    }
    setCollapsedGroups((prev) => ({ ...prev, [groupName]: false }));
    setTodoItems(nextList);
    setFocusedTaskId(newId);
    setPendingFocusKey(`task:${newId}`);
  };

  // Listen to '+' MobileCreateSheet -> 待办清单: directly add & focus an inline row in first group!
  useEffect(() => {
    const onFocusAdd = () => {
      setActiveTab('todo');
      const firstGroup = allGroups[0] || '生活';
      insertInlineTask(firstGroup);
    };
    window.addEventListener('suiji:open-mobile-todo-add', onFocusAdd);
    return () => window.removeEventListener('suiji:open-mobile-todo-add', onFocusAdd);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allGroups]);

  const countsByStatus = useMemo(() => {
    const acc: Record<TodoStatus, number> = {
      todo: 0,
      snoozed: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const it of todoItems) {
      if (!it.title.trim() && it.id !== focusedTaskId) continue;
      acc[resolveTodoStatus(it)]++;
    }
    return acc;
  }, [todoItems, focusedTaskId]);

  const visibleItems = useMemo(() => {
    return todoItems.filter((it) => {
      if (celebratingIds[it.id] && activeTab === 'todo') return true;
      return resolveTodoStatus(it) === activeTab;
    });
  }, [todoItems, activeTab, celebratingIds]);

  const itemsByGroup = useMemo(() => {
    const map = new Map<string, TodoTaskItem[]>();
    for (const g of allGroups) map.set(g, []);
    for (const it of visibleItems) {
      const g = it.group?.trim() || allGroups[0] || '生活';
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(it);
    }
    return map;
  }, [allGroups, visibleItems]);

  const reminderItem = useMemo(
    () => (reminderItemId ? todoItems.find((t) => t.id === reminderItemId) ?? null : null),
    [reminderItemId, todoItems]
  );

  const patchItem = (id: string, patch: Partial<TodoTaskItem>) => {
    const now = Date.now();
    const latest = useWorkspaceStore.getState().todoItems;
    setTodoItems(
      latest.map((it) => {
        if (it.id !== id) return it;
        const merged: TodoTaskItem = { ...it, ...patch, updatedAt: now };
        if (patch.status !== undefined) {
          merged.completed = patch.status === 'completed';
        } else if (patch.completed !== undefined) {
          merged.status = patch.completed ? 'completed' : 'todo';
        }
        return merged;
      })
    );
  };

  const removeItemIfEmpty = (id: string) => {
    const latest = useWorkspaceStore.getState().todoItems;
    const hit = latest.find((t) => t.id === id);
    if (hit && !hit.title.trim() && (!hit.subtasks || hit.subtasks.length === 0)) {
      setTodoItems(latest.filter((t) => t.id !== id));
    }
  };

  const insertInlineSubtask = (item: TodoTaskItem, afterSubId?: string) => {
    const newSubId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newSub: TodoSubtaskItem = { id: newSubId, title: '', completed: false };
    const subs = item.subtasks ?? [];
    let nextSubs: TodoSubtaskItem[];
    if (afterSubId) {
      const idx = subs.findIndex((s) => s.id === afterSubId);
      nextSubs = idx >= 0 ? [...subs.slice(0, idx + 1), newSub, ...subs.slice(idx + 1)] : [...subs, newSub];
    } else {
      nextSubs = [...subs, newSub];
    }
    patchItem(item.id, { subtasks: nextSubs, subtasksCollapsed: false });
    setPendingFocusKey(`sub:${item.id}:${newSubId}`);
  };

  const handleToggleTaskCheck = (item: TodoTaskItem) => {
    if (!item.title.trim()) return;
    const curStatus = resolveTodoStatus(item);
    const willComplete = curStatus !== 'completed' && !celebratingIds[item.id];

    if (willComplete && activeTab === 'todo') {
      setCelebratingIds((prev) => ({ ...prev, [item.id]: true }));
      try {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(20);
        }
      } catch {
        // ignore
      }
      const now = Date.now();
      const nextSubs = item.subtasks?.map((s) => ({ ...s, completed: true }));
      setTodoItems(
        todoItems.map((it) =>
          it.id === item.id
            ? {
                ...it,
                status: 'completed',
                completed: true,
                ...(nextSubs ? { subtasks: nextSubs } : {}),
                updatedAt: now,
              }
            : it
        )
      );
      window.setTimeout(() => {
        setCelebratingIds((prev) => {
          const copy = { ...prev };
          delete copy[item.id];
          return copy;
        });
      }, 620);
    } else {
      patchItem(item.id, {
        status: willComplete ? 'completed' : 'todo',
        completed: willComplete,
      });
    }
  };

  const handleToggleSubtask = (item: TodoTaskItem, subId: string) => {
    const subs = (item.subtasks ?? []).map((s) =>
      s.id === subId ? { ...s, completed: !s.completed } : s
    );
    patchItem(item.id, { subtasks: subs });
  };

  const handleRightDismissOrDelete = (item: TodoTaskItem) => {
    if (!item.title.trim()) {
      setTodoItems(todoItems.filter((t) => t.id !== item.id));
      return;
    }
    const st = resolveTodoStatus(item);
    if (st === 'todo' || st === 'snoozed') {
      patchItem(item.id, { status: 'cancelled', completed: false });
    } else {
      setTodoItems(todoItems.filter((t) => t.id !== item.id));
    }
  };

  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newGroupName.trim();
    if (clean) {
      if (!allGroups.includes(clean)) {
        saveGroups([...allGroups, clean]);
      }
      setNewGroupName('');
      setAddingGroup(false);
      insertInlineTask(clean);
      return;
    }
    setNewGroupName('');
    setAddingGroup(false);
  };

  const handleExportToOutline = () => {
    const nonEmpty = visibleItems.filter((i) => i.title.trim());
    if (nonEmpty.length === 0) return;
    const groupNodes = Array.from(itemsByGroup.entries())
      .map(([gName, list]) => ({ gName, list: list.filter((x) => x.title.trim()) }))
      .filter((x) => x.list.length > 0)
      .map(({ gName, list }) =>
        createNode(gName, {
          children: list.map((it) =>
            createNode(it.title, {
              isTodo: true,
              completed: resolveTodoStatus(it) === 'completed',
              children: (it.subtasks ?? [])
                .filter((s) => s.title.trim())
                .map((sub) => createNode(sub.title, { isTodo: true, completed: sub.completed })),
            })
          ),
        })
      );
    const id = createDocument(`${todayYmd} 待办清单`, null, { nodes: groupNodes }, true);
    if (id) setMainView('editor');
  };

  const applyQuickReminder = (
    item: TodoTaskItem,
    preset: 'in1h' | 'tonight20' | 'tomorrow9' | 'clear'
  ) => {
    if (preset === 'clear') {
      patchItem(item.id, { date: undefined, time: undefined, reminder: 'none', repeat: 'none' });
      setReminderItemId(null);
      return;
    }
    requestBrowserNotificationIfNeeded();
    if (preset === 'in1h') {
      const dt = new Date(Date.now() + 60 * 60_000);
      const hh = String(dt.getHours()).padStart(2, '0');
      const mm = String(dt.getMinutes()).padStart(2, '0');
      patchItem(item.id, { date: formatYmd(dt), time: `${hh}:${mm}`, reminder: 'at-time' });
    } else if (preset === 'tonight20') {
      patchItem(item.id, { date: todayYmd, time: '20:00', reminder: 'at-time' });
    } else if (preset === 'tomorrow9') {
      patchItem(item.id, { date: addDaysYmd(todayYmd, 1), time: '09:00', reminder: 'at-time' });
    }
    setReminderItemId(null);
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-gradient-to-b from-[var(--ui-accent-soft)]/45 via-[var(--app-bg)] to-[var(--app-bg)] dark:from-slate-900 dark:via-[#181b22] dark:to-[#181b22]">
      <div className="mx-auto max-w-md px-3.5 pt-3 pb-28">
        {/* Pure Minimalist GlassToDo Card */}
        <div className="rounded-[26px] border border-slate-200/75 dark:border-slate-800 bg-white/92 dark:bg-slate-900/92 shadow-[0_10px_32px_rgba(15,23,42,0.05)] dark:shadow-[0_14px_36px_rgba(0,0,0,0.35)] px-4 pt-4 pb-4 space-y-4">
          {/* 4-State GlassToDo Segmented Tabs: 待办 / 暂缓 / 已完成 / 已取消 */}
          <div className="grid grid-cols-4 gap-1 rounded-2xl bg-slate-200/55 dark:bg-slate-800/85 p-1">
            {STATUS_TABS.map((tab) => {
              const active = activeTab === tab.id;
              const cnt = countsByStatus[tab.id];
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFocusedTaskId(null);
                    setActiveTab(tab.id);
                  }}
                  className={`h-8 rounded-xl text-[12.5px] font-semibold inline-flex items-center justify-center gap-1 transition ${
                    active
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span>{tab.label}</span>
                  {cnt > 0 && (
                    <span
                      className={`text-[10px] tabular-nums ${
                        active ? 'text-[var(--ui-accent-text)]' : 'opacity-60'
                      }`}
                    >
                      {cnt}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Direct-Editable Checklist Groups */}
          <div className="space-y-4">
            {(activeTab === 'completed' || activeTab === 'cancelled' || activeTab === 'snoozed') &&
            visibleItems.length === 0 ? (
              <div className="py-10 text-center text-[12.5px] text-slate-400">
                {activeTab === 'snoozed'
                  ? '暂无暂缓事项'
                  : activeTab === 'completed'
                  ? '暂无已完成事项'
                  : '暂无已取消事项'}
              </div>
            ) : (
              Array.from(itemsByGroup.entries()).map(([groupName, list]) => {
                if (activeTab !== 'todo' && list.length === 0) return null;
                const isCollapsed = Boolean(collapsedGroups[groupName]);

                return (
                  <div key={groupName} className="space-y-1">
                    {/* Minimal Group Header (▾ 生活) */}
                    <div className="flex items-center justify-between px-0.5 py-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedGroups((prev) => ({ ...prev, [groupName]: !prev[groupName] }))
                        }
                        className="inline-flex items-center gap-1 text-[13px] font-bold text-slate-700 dark:text-slate-200 active:opacity-70"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="size-3.5 text-slate-400" />
                        ) : (
                          <ChevronDown className="size-3.5 text-slate-400" />
                        )}
                        <span>{groupName}</span>
                      </button>

                      {activeTab === 'todo' && (
                        <button
                          type="button"
                          onClick={() => insertInlineTask(groupName)}
                          aria-label={`在${groupName}中添加待办`}
                          className="size-6 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center justify-center active:scale-90 transition"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      )}
                    </div>

                    {!isCollapsed && (
                      <div className="space-y-0.5">
                        {list.map((item) => {
                          const st = resolveTodoStatus(item);
                          const isDone = st === 'completed' || Boolean(celebratingIds[item.id]);
                          const isCancelled = st === 'cancelled';
                          const isFocused = focusedTaskId === item.id;
                          const subs = item.subtasks ?? [];
                          const doneSubCount = subs.filter((s) => s.completed).length;
                          const reminderBadge = formatReminderBadge(item, todayYmd);
                          const hasReminder =
                            Boolean(item.reminder && item.reminder !== 'none' && item.time) &&
                            !isDone &&
                            !isCancelled;

                          return (
                            <div
                              key={item.id}
                              className={`rounded-xl px-1.5 py-1 transition-colors ${
                                isFocused ? 'bg-slate-100/70 dark:bg-slate-800/60' : ''
                              }`}
                            >
                              {/* Direct Inline Task Row */}
                              <div className="flex items-center gap-2.5">
                                {/* Rounded-square Checkbox + Micro-Confetti */}
                                <button
                                  type="button"
                                  onClick={() => handleToggleTaskCheck(item)}
                                  aria-label={isDone ? '取消完成' : '完成待办'}
                                  className="relative size-[18px] shrink-0 flex items-center justify-center"
                                >
                                  <span
                                    className={`size-[17px] rounded-[5px] border flex items-center justify-center transition-all ${
                                      isDone
                                        ? 'bg-slate-700 border-slate-700 dark:bg-slate-200 dark:border-slate-200 text-white dark:text-slate-900 scale-95'
                                        : isCancelled
                                        ? 'border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800'
                                        : 'border-slate-400/85 dark:border-slate-500 bg-white dark:bg-slate-800'
                                    }`}
                                  >
                                    {isDone && <Check className="size-3 stroke-[2.8]" />}
                                  </span>

                                  {celebratingIds[item.id] &&
                                    CONFETTI_PARTICLES.map((p, idx) => (
                                      <span
                                        key={idx}
                                        style={{
                                          backgroundColor: p.color,
                                          transform: `translate(${p.dx}px, ${p.dy}px)`,
                                        }}
                                        className="pointer-events-none absolute size-1.5 rounded-full transition-all duration-500 opacity-90"
                                      />
                                    ))}
                                </button>

                                {/* Direct Inline Input — tap and type immediately! */}
                                <input
                                  ref={(el) => {
                                    inputRefs.current[`task:${item.id}`] = el;
                                  }}
                                  type="text"
                                  value={item.title}
                                  readOnly={isDone || isCancelled}
                                  placeholder="输入待办事项…"
                                  onFocus={() => setFocusedTaskId(item.id)}
                                  onBlur={() => {
                                    removeItemIfEmpty(item.id);
                                  }}
                                  onChange={(e) => patchItem(item.id, { title: e.target.value })}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      if (item.title.trim()) {
                                        insertInlineTask(groupName, item.id);
                                      } else {
                                        (e.currentTarget as HTMLInputElement).blur();
                                      }
                                    } else if (e.key === 'Backspace' && !item.title) {
                                      e.preventDefault();
                                      setTodoItems(todoItems.filter((t) => t.id !== item.id));
                                      setFocusedTaskId(null);
                                    }
                                  }}
                                  className={`flex-1 min-w-0 bg-transparent py-1 text-[14px] outline-none placeholder:text-slate-400/80 ${
                                    isDone || isCancelled
                                      ? 'line-through text-slate-400 dark:text-slate-500'
                                      : 'text-slate-800 dark:text-slate-100'
                                  }`}
                                />

                                {/* Compact Reminder Pill / Bell Button */}
                                {reminderBadge ? (
                                  <button
                                    type="button"
                                    onClick={() => setReminderItemId(item.id)}
                                    className={`shrink-0 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] tabular-nums transition ${
                                      hasReminder
                                        ? 'bg-amber-50 dark:bg-amber-950/45 text-amber-700 dark:text-amber-300'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                                    }`}
                                  >
                                    <BellRing className="size-2.5 shrink-0" />
                                    <span>{reminderBadge}</span>
                                  </button>
                                ) : (
                                  !isDone &&
                                  !isCancelled &&
                                  isFocused && (
                                    <button
                                      type="button"
                                      onMouseDown={(e) => e.preventDefault()}
                                      onClick={() => setReminderItemId(item.id)}
                                      title="设置提醒"
                                      className="size-6 shrink-0 rounded-lg text-slate-400 hover:text-amber-500 flex items-center justify-center active:scale-90"
                                    >
                                      <Bell className="size-3.5" />
                                    </button>
                                  )
                                )}

                                {/* Subtask Counter (e.g. 1/3 ▾) */}
                                {subs.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      patchItem(item.id, {
                                        subtasksCollapsed: !item.subtasksCollapsed,
                                      })
                                    }
                                    className="shrink-0 inline-flex items-center gap-0.5 px-1 py-0.5 text-[11px] tabular-nums text-slate-400"
                                  >
                                    <span>
                                      {doneSubCount}/{subs.length}
                                    </span>
                                    <ChevronDown
                                      className={`size-3 transition-transform ${
                                        item.subtasksCollapsed ? '-rotate-90' : ''
                                      }`}
                                    />
                                  </button>
                                )}

                                {/* Restore for snoozed / cancelled */}
                                {(st === 'snoozed' || st === 'cancelled') && (
                                  <button
                                    type="button"
                                    onClick={() => patchItem(item.id, { status: 'todo', completed: false })}
                                    title="放回待办"
                                    className="size-6 shrink-0 rounded-lg text-slate-400 hover:text-[var(--ui-accent)] flex items-center justify-center active:scale-90"
                                  >
                                    <RotateCcw className="size-3.5" />
                                  </button>
                                )}

                                {/* Right '×' Dismiss / Delete */}
                                <button
                                  type="button"
                                  onClick={() => handleRightDismissOrDelete(item)}
                                  aria-label={st === 'todo' || st === 'snoozed' ? '取消事项' : '删除'}
                                  className="size-6 shrink-0 rounded-lg text-slate-300 dark:text-slate-600 hover:text-slate-500 flex items-center justify-center active:scale-90"
                                >
                                  <X className="size-3.5" />
                                </button>
                              </div>

                              {/* Minimal Inline Micro-Actions ONLY for the currently focused active row */}
                              {isFocused && !isDone && !isCancelled && (
                                <div className="pl-7 pt-0.5 pb-1 flex items-center gap-3 text-[11px] text-slate-400">
                                  <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => insertInlineSubtask(item)}
                                    className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200 active:opacity-70"
                                  >
                                    <CornerDownRight className="size-3" />
                                    <span>加子步骤</span>
                                  </button>
                                  <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => setReminderItemId(item.id)}
                                    className="inline-flex items-center gap-1 hover:text-amber-600 dark:hover:text-amber-400 active:opacity-70"
                                  >
                                    <Bell className="size-3" />
                                    <span>{reminderBadge ? '改提醒' : '设提醒'}</span>
                                  </button>
                                  {st === 'todo' && (
                                    <button
                                      type="button"
                                      onMouseDown={(e) => e.preventDefault()}
                                      onClick={() => {
                                        patchItem(item.id, { status: 'snoozed', completed: false });
                                        setFocusedTaskId(null);
                                      }}
                                      className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200 active:opacity-70"
                                    >
                                      <PauseCircle className="size-3" />
                                      <span>暂缓</span>
                                    </button>
                                  )}
                                </div>
                              )}

                              {/* Indented Direct-Editable Subtasks */}
                              {subs.length > 0 && !item.subtasksCollapsed && (
                                <div className="mt-0.5 pl-7 space-y-0.5">
                                  {subs.map((sub) => (
                                    <div key={sub.id} className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => handleToggleSubtask(item, sub.id)}
                                        className={`size-[15px] shrink-0 rounded-[4px] border flex items-center justify-center transition ${
                                          sub.completed
                                            ? 'bg-slate-600 border-slate-600 dark:bg-slate-300 dark:border-slate-300 text-white dark:text-slate-900'
                                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                                        }`}
                                      >
                                        {sub.completed && <Check className="size-2.5 stroke-[3]" />}
                                      </button>
                                      <input
                                        ref={(el) => {
                                          inputRefs.current[`sub:${item.id}:${sub.id}`] = el;
                                        }}
                                        type="text"
                                        value={sub.title}
                                        placeholder="输入子步骤…"
                                        onFocus={() => setFocusedTaskId(item.id)}
                                        onBlur={() => {
                                          if (!sub.title.trim()) {
                                            const latest = useWorkspaceStore.getState().todoItems;
                                            const cur = latest.find((t) => t.id === item.id);
                                            if (cur) {
                                              patchItem(item.id, {
                                                subtasks: (cur.subtasks ?? []).filter((s) => s.id !== sub.id),
                                              });
                                            }
                                          }
                                        }}
                                        onChange={(e) => {
                                          const nextSubs = subs.map((s) =>
                                            s.id === sub.id ? { ...s, title: e.target.value } : s
                                          );
                                          patchItem(item.id, { subtasks: nextSubs });
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            if (sub.title.trim()) {
                                              insertInlineSubtask(item, sub.id);
                                            } else {
                                              (e.currentTarget as HTMLInputElement).blur();
                                            }
                                          } else if (e.key === 'Backspace' && !sub.title) {
                                            e.preventDefault();
                                            patchItem(item.id, {
                                              subtasks: subs.filter((s) => s.id !== sub.id),
                                            });
                                            setPendingFocusKey(`task:${item.id}`);
                                          }
                                        }}
                                        className={`flex-1 min-w-0 bg-transparent py-0.5 text-[13px] outline-none placeholder:text-slate-400/75 ${
                                          sub.completed
                                            ? 'line-through text-slate-400 dark:text-slate-500'
                                            : 'text-slate-600 dark:text-slate-300'
                                        }`}
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          patchItem(item.id, {
                                            subtasks: subs.filter((s) => s.id !== sub.id),
                                          })
                                        }
                                        className="size-5 shrink-0 text-slate-300 dark:text-slate-600 hover:text-slate-500 flex items-center justify-center"
                                      >
                                        <X className="size-3" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {/* Direct Tap-to-Add Row right inside each group */}
                        {activeTab === 'todo' && (
                          <button
                            type="button"
                            onClick={() => insertInlineTask(groupName)}
                            className="w-full flex items-center gap-2.5 px-1.5 py-1.5 text-left text-[13px] text-slate-400/85 hover:text-slate-600 dark:hover:text-slate-300 active:opacity-70 transition"
                          >
                            <span className="size-[17px] rounded-[5px] border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center">
                              <Plus className="size-3" />
                            </span>
                            <span>添加待办…</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Subtle Footer: + 新建分组 & 转大纲 */}
          <div className="pt-2 border-t border-slate-100/90 dark:border-slate-800/80 flex items-center justify-between gap-2">
            {addingGroup ? (
              <form onSubmit={handleAddGroup} className="flex items-center gap-1.5 flex-1">
                <input
                  autoFocus
                  type="text"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  onBlur={() => {
                    if (!newGroupName.trim()) setAddingGroup(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setAddingGroup(false);
                      setNewGroupName('');
                    }
                  }}
                  placeholder="分组名称（如：学习 / 购物）"
                  className="flex-1 min-w-0 rounded-xl border border-[var(--ui-accent-border)] bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs outline-none"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-xl bg-[var(--ui-accent)] text-white text-xs font-semibold"
                >
                  确定
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingGroup(true)}
                className="inline-flex items-center gap-1 text-[11.5px] font-medium text-slate-400 hover:text-[var(--ui-accent-text)] transition"
              >
                <Plus className="size-3.5" />
                <span>新建分组</span>
              </button>
            )}

            {visibleItems.some((i) => i.title.trim()) && !addingGroup && (
              <button
                type="button"
                onClick={handleExportToOutline}
                className="inline-flex items-center gap-1 text-[11.5px] text-slate-400 hover:text-[var(--ui-accent-text)] transition"
              >
                <FilePlus2 className="size-3.5" />
                <span>转为大纲</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Lightweight, Focused Reminder Picker Sheet */}
      {reminderItem &&
        createPortal(
          <div
            data-floating-panel="true"
            onClick={() => setReminderItemId(null)}
            className="fixed inset-0 z-[1080] bg-slate-900/45 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[360px] rounded-3xl border border-slate-200/90 dark:border-slate-700/90 bg-[var(--app-bg)] dark:bg-slate-900 p-4 shadow-2xl space-y-3.5 animate-pop"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[14px] font-bold text-slate-900 dark:text-slate-100">设置提醒时间</div>
                  <div className="text-[11.5px] text-slate-400 truncate mt-0.5">
                    {reminderItem.title || '待办事项'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReminderItemId(null)}
                  className="size-7 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 shrink-0"
                >
                  <X className="size-4" />
                </button>
              </div>

              {/* 1-Tap Quick Presets */}
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'in1h' as const, label: '1 小时后' },
                  { id: 'tonight20' as const, label: '今晚 20:00' },
                  { id: 'tomorrow9' as const, label: '明早 09:00' },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyQuickReminder(reminderItem, p.id)}
                    className="h-9 rounded-xl border border-slate-200/90 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs font-medium text-slate-700 dark:text-slate-200 active:scale-95 transition"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Custom Date & Time */}
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={reminderItem.date || todayYmd}
                  onChange={(e) => {
                    requestBrowserNotificationIfNeeded();
                    patchItem(reminderItem.id, {
                      date: e.target.value || undefined,
                      time: reminderItem.time || '09:00',
                      reminder:
                        !reminderItem.reminder || reminderItem.reminder === 'none'
                          ? 'at-time'
                          : reminderItem.reminder,
                    });
                  }}
                  className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs text-slate-800 dark:text-slate-100 outline-none"
                />
                <input
                  type="time"
                  value={reminderItem.time || '09:00'}
                  onChange={(e) => {
                    requestBrowserNotificationIfNeeded();
                    patchItem(reminderItem.id, {
                      date: reminderItem.date || todayYmd,
                      time: e.target.value || undefined,
                      reminder:
                        !reminderItem.reminder || reminderItem.reminder === 'none'
                          ? 'at-time'
                          : reminderItem.reminder,
                    });
                  }}
                  className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs text-slate-800 dark:text-slate-100 outline-none"
                />
              </div>

              {/* Optional Repeat */}
              <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                {REPEAT_OPTIONS.map((rep) => {
                  const active = reminderItem.repeat === rep.id;
                  return (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() => {
                        const nextRem: TodoReminder =
                          !reminderItem.reminder || reminderItem.reminder === 'none'
                            ? 'at-time'
                            : reminderItem.reminder;
                        patchItem(reminderItem.id, {
                          repeat: rep.id,
                          ...(rep.id !== 'none'
                            ? {
                                date: reminderItem.date || todayYmd,
                                time: reminderItem.time || '09:00',
                                reminder: nextRem,
                              }
                            : {}),
                        });
                      }}
                      className={`h-7 rounded-lg text-[11.5px] font-medium transition ${
                        active
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {rep.label}
                    </button>
                  );
                })}
              </div>

              {/* Footer: Clear vs Save */}
              <div className="flex items-center justify-between pt-1">
                {reminderItem.date || reminderItem.time ? (
                  <button
                    type="button"
                    onClick={() => applyQuickReminder(reminderItem, 'clear')}
                    className="text-xs font-medium text-rose-500 px-2 py-1.5"
                  >
                    关闭提醒
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => {
                    requestBrowserNotificationIfNeeded();
                    if (!reminderItem.date && !reminderItem.time) {
                      patchItem(reminderItem.id, {
                        date: todayYmd,
                        time: '09:00',
                        reminder: 'at-time',
                      });
                    } else if (!reminderItem.reminder || reminderItem.reminder === 'none') {
                      patchItem(reminderItem.id, { reminder: 'at-time' });
                    }
                    setReminderItemId(null);
                  }}
                  className="h-9 px-5 rounded-xl bg-[var(--ui-accent)] text-white text-xs font-semibold active:scale-95 transition"
                >
                  确定
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
