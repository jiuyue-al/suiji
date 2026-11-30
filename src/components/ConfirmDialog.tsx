import React, { useEffect, useState, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Trash2, RotateCcw, AlertTriangle, X } from 'lucide-react';

export interface ConfirmDialogProps {
  open: boolean;
  title?: string;
  description?: string;
  message?: string;
  confirmLabel?: string;
  confirmText?: string;
  cancelLabel?: string;
  cancelText?: string;
  danger?: boolean;
  tone?: 'danger' | 'warning' | 'accent';
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  message,
  confirmLabel,
  confirmText,
  cancelLabel,
  cancelText,
  danger,
  tone,
  onConfirm,
  onCancel,
}) => {
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      confirmBtnRef.current?.focus();
    }, 10);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        onConfirm();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, onCancel, onConfirm]);

  if (!open || typeof document === 'undefined') return null;

  const resolvedTone: 'danger' | 'warning' | 'accent' =
    tone ?? (danger === false ? 'accent' : 'danger');
  const resolvedTitle =
    title ||
    (resolvedTone === 'danger' ? '确认删除' : resolvedTone === 'warning' ? '请确认操作' : '确认继续');
  const resolvedBody = message ?? description ?? '';
  const resolvedConfirmText =
    confirmText || confirmLabel || (resolvedTone === 'danger' ? '确认删除' : '确定');
  const resolvedCancelText = cancelText || cancelLabel || '取消';

  const Icon =
    resolvedTone === 'danger' ? Trash2 : resolvedTone === 'warning' ? AlertTriangle : RotateCcw;

  const iconWrapClass =
    resolvedTone === 'danger'
      ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-500 dark:text-rose-400 border-rose-200/70 dark:border-rose-500/25'
      : resolvedTone === 'warning'
        ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-500 dark:text-amber-400 border-amber-200/70 dark:border-amber-500/25'
        : 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border-[var(--ui-accent-border)]';

  const confirmBtnClass =
    resolvedTone === 'danger'
      ? 'bg-[var(--ui-danger,#ef4444)] hover:brightness-95 text-white shadow-sm'
      : resolvedTone === 'warning'
        ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-sm'
        : 'bg-[var(--ui-accent)] hover:brightness-95 text-white shadow-sm';

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/35 dark:bg-black/55 select-none"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="suiji-confirm-title"
    >
      <div
        className="w-full max-w-[380px] rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700/85 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-5 pb-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`shrink-0 w-9 h-9 rounded-xl border flex items-center justify-center ${iconWrapClass}`}
            >
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <h3
                  id="suiji-confirm-title"
                  className="text-[15px] font-semibold text-slate-800 dark:text-slate-100 leading-snug"
                >
                  {resolvedTitle}
                </h3>
                <button
                  type="button"
                  onClick={onCancel}
                  className="p-1 -mr-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors"
                  aria-label="关闭"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {resolvedBody && (
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line break-words">
                  {resolvedBody}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50/85 dark:bg-slate-900/45 border-t border-slate-100 dark:border-slate-700/70 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-1.5 rounded-xl text-[13px] font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            {resolvedCancelText}
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            onClick={onConfirm}
            className={`px-4 py-1.5 rounded-xl text-[13px] font-medium transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[var(--ui-accent)] ${confirmBtnClass}`}
          >
            {resolvedConfirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export interface ConfirmDialogOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  tone?: 'danger' | 'warning' | 'accent';
}

interface PendingConfirm {
  options: ConfirmDialogOptions;
  resolve: (value: boolean) => void;
}

type Listener = (pending: PendingConfirm | null) => void;

const listeners = new Set<Listener>();
let queue: PendingConfirm[] = [];
let active: PendingConfirm | null = null;

function notify() {
  listeners.forEach((fn) => fn(active));
}

function flushNext() {
  if (active || queue.length === 0) return;
  active = queue.shift() || null;
  notify();
}

export function confirmDialog(options: ConfirmDialogOptions | string): Promise<boolean> {
  const normalized: ConfirmDialogOptions =
    typeof options === 'string' ? { message: options } : options;
  return new Promise<boolean>((resolve) => {
    queue.push({ options: normalized, resolve });
    flushNext();
  });
}

function settleActive(result: boolean) {
  if (!active) return;
  const current = active;
  active = null;
  notify();
  current.resolve(result);
  flushNext();
}

export const ConfirmDialogHost: React.FC = () => {
  const [current, setCurrent] = useState<PendingConfirm | null>(active);

  useEffect(() => {
    const handler: Listener = (next) => setCurrent(next);
    listeners.add(handler);
    setCurrent(active);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  const handleConfirm = useCallback(() => settleActive(true), []);
  const handleCancel = useCallback(() => settleActive(false), []);

  return (
    <ConfirmDialog
      open={Boolean(current)}
      title={current?.options.title}
      message={current?.options.message}
      confirmText={current?.options.confirmText}
      cancelText={current?.options.cancelText}
      tone={current?.options.tone ?? 'danger'}
      onConfirm={handleConfirm}
      onCancel={handleCancel}
    />
  );
};
