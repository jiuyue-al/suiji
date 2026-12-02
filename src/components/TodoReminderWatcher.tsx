import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BellRing, Check, Clock, MapPin, X } from 'lucide-react';
import { TodoTaskItem } from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { useIsMobile } from '../utils/platform';
import { formatYmd, occursOnDate, parseYmd } from './TodoListPanel';

interface ActiveAlert {
  key: string;
  item: TodoTaskItem;
  occDate: string;
}

function computeTriggerTs(dateStr: string, timeStr: string, reminder: TodoTaskItem['reminder']): number | null {
  if (!dateStr || !timeStr || !reminder || reminder === 'none') return null;
  const [hh, mm] = timeStr.split(':').map(Number);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  const d = parseYmd(dateStr);
  d.setHours(hh, mm, 0, 0);
  const offsetMin = reminder === '10m' ? 10 : reminder === '30m' ? 30 : reminder === '1h' ? 60 : 0;
  return d.getTime() - offsetMin * 60_000;
}

function playReminderBell() {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([120, 60, 120]);
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const notes = [659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  } catch {
    // ignore audio block
  }
}

export const TodoReminderWatcher: React.FC = () => {
  const { todoItems, setTodoItems } = useWorkspaceStore();
  const isMobile = useIsMobile();
  const [alerts, setAlerts] = useState<ActiveAlert[]>([]);
  const firedKeysRef = useRef<Set<string>>(new Set());
  const snoozedUntilRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const check = () => {
      const now = Date.now();
      const todayStr = formatYmd(new Date(now));
      const newAlerts: ActiveAlert[] = [];

      for (const item of todoItems) {
        if (!item.reminder || item.reminder === 'none' || !item.time || !item.date) continue;
        if (item.status === 'snoozed' || item.status === 'cancelled' || item.status === 'completed') continue;
        if (item.repeat === 'none' && item.completed) continue;

        const occDate = item.repeat !== 'none' ? todayStr : item.date;
        if (item.repeat !== 'none') {
          if (!occursOnDate(item, todayStr)) continue;
          if ((item.completedDates ?? []).includes(todayStr)) continue;
        }

        const triggerTs = computeTriggerTs(occDate, item.time, item.reminder);
        if (!triggerTs) continue;

        const key = `${item.id}:${occDate}:${item.time}:${item.reminder}`;
        const snoozeTs = snoozedUntilRef.current.get(key);
        const effectiveTrigger = snoozeTs ?? triggerTs;

        // Fire if within [effectiveTrigger, effectiveTrigger + 10 min] and not already fired
        if (now >= effectiveTrigger && now - effectiveTrigger <= 10 * 60_000 && !firedKeysRef.current.has(key)) {
          firedKeysRef.current.add(key);
          snoozedUntilRef.current.delete(key);
          newAlerts.push({ key, item, occDate });
          playReminderBell();

          // Also fire native system notification if permitted
          try {
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              new Notification(`随记清单提醒 · ${item.title}`, {
                body: `${item.time}${item.group ? ` · ${item.group}` : ''}${item.location ? ` · ${item.location}` : ''}`,
              });
            }
          } catch {
            // ignore
          }
        }
      }

      if (newAlerts.length > 0) {
        setAlerts((prev) => {
          const existing = new Set(prev.map((a) => a.key));
          return [...newAlerts.filter((a) => !existing.has(a.key)), ...prev].slice(0, 3);
        });
      }
    };

    check();
    const id = window.setInterval(check, 15_000);
    return () => window.clearInterval(id);
  }, [todoItems]);

  const dismiss = (key: string) => {
    setAlerts((prev) => prev.filter((a) => a.key !== key));
  };

  const snooze10m = (alert: ActiveAlert) => {
    firedKeysRef.current.delete(alert.key);
    snoozedUntilRef.current.set(alert.key, Date.now() + 10 * 60_000);
    dismiss(alert.key);
  };

  const completeFromAlert = (alert: ActiveAlert) => {
    const now = Date.now();
    const next = todoItems.map((it) => {
      if (it.id !== alert.item.id) return it;
      if (it.repeat !== 'none') {
        const set = new Set(it.completedDates ?? []);
        set.add(alert.occDate);
        return { ...it, completedDates: Array.from(set).sort(), updatedAt: now };
      }
      return { ...it, completed: true, status: 'completed' as const, updatedAt: now };
    });
    setTodoItems(next);
    dismiss(alert.key);
  };

  if (alerts.length === 0) return null;

  return createPortal(
    <div
      style={
        isMobile
          ? { top: 'calc(env(safe-area-inset-top, 0px) + 12px)' }
          : undefined
      }
      className={`fixed z-[1200] flex flex-col gap-2.5 pointer-events-none ${
        isMobile ? 'inset-x-3 items-center' : 'top-14 right-4 w-[320px]'
      }`}
    >
      {alerts.map((alert) => (
        <div
          key={alert.key}
          className="pointer-events-auto w-full max-w-md rounded-2xl border border-slate-200/90 dark:border-slate-700/90 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-3.5 shadow-2xl space-y-2.5 animate-pop"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="size-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <BellRing className="size-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-amber-600 dark:text-amber-400">待办提醒</div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-50 break-words">
                  {alert.item.title}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                  {alert.item.time && (
                    <span className="inline-flex items-center gap-0.5 tabular-nums">
                      <Clock className="size-3" /> {alert.item.time}
                    </span>
                  )}
                  {alert.item.location && (
                    <span className="inline-flex items-center gap-0.5">
                      <MapPin className="size-3" /> {alert.item.location}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismiss(alert.key)}
              className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <X className="size-3.5" />
            </button>
          </div>

          <div className="flex items-center justify-end gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => snooze10m(alert)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              10分钟后再提醒
            </button>
            <button
              type="button"
              onClick={() => completeFromAlert(alert)}
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--ui-accent)] text-white px-3 py-1.5 text-[11px] font-semibold hover:opacity-90 transition"
            >
              <Check className="size-3" /> 标记完成
            </button>
          </div>
        </div>
      ))}
    </div>,
    document.body
  );
};
