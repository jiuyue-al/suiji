import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface ThemedSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface ThemedSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: ThemedSelectOption[];
  placeholder?: string;
  title?: string;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  size?: 'xs' | 'sm';
  prefix?: React.ReactNode;
}

export const ThemedSelect: React.FC<ThemedSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = '请选择',
  title,
  disabled = false,
  className = '',
  buttonClassName = '',
  menuClassName = '',
  size = 'sm',
  prefix,
}) => {
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !rootRef.current) return;
    const rect = rootRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedMenuH = Math.min(260, options.length * 34 + 16);
    setOpenUp(spaceBelow < estimatedMenuH && rect.top > spaceBelow);
  }, [open, options.length]);

  const padCls =
    size === 'xs'
      ? 'px-2 py-1 text-[11px] rounded-lg gap-1'
      : 'px-2.5 py-1.5 text-xs rounded-xl gap-1.5';

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        disabled={disabled}
        title={title}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`w-full inline-flex items-center justify-between border transition select-none outline-none disabled:opacity-50 ${padCls} ${
          open
            ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
        } ${buttonClassName}`}
      >
        <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
          {prefix}
          <span className="truncate">{selected?.label ?? placeholder}</span>
        </span>
        <ChevronDown
          className={`size-3.5 shrink-0 opacity-65 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          className={`absolute left-0 z-[95] min-w-full w-max max-w-[280px] max-h-64 overflow-y-auto rounded-2xl border border-slate-200/95 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl ${
            openUp ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          } ${menuClassName}`}
        >
          {options.map((opt) => {
            const isActive = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                disabled={opt.disabled}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition disabled:opacity-40 ${
                  isActive
                    ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {isActive && <Check className="size-3.5 shrink-0 text-[var(--ui-accent)]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
