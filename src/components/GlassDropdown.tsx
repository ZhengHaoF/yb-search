import { useEffect, useId, useRef, useState } from 'react';
import { GlassButton } from './liquid-glass/glass-button';

export interface DropdownOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface Props {
  /** 用清晰描边的胶囊触发器（而非玻璃），适合压在白底工具栏上。 */
  plain?: boolean;
  /** 无障碍名称，同时用于测试定位 */
  label: string;
  /** 触发器上显示的完整文本，如「领域：不限」 */
  display: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  className?: string;
}

/**
 * 玻璃触发器 + 纯白面板的下拉。
 * 不使用 Kit 的 GlassSelect：它的玻璃面是「先拉伸成形、选项逐个浮现」，
 * 中间帧会出现带描边的空玻璃盒。这里面板按 Kit 的布局原则用普通元素。
 */
export const chipCls =
  'inline-flex h-10 cursor-pointer items-center justify-between gap-2 rounded-full border border-line bg-white px-4 text-[14px] text-ink transition-colors hover:border-line-strong aria-expanded:border-accent aria-expanded:text-accent';

export default function GlassDropdown({ label, display, value, options, onChange, className = '', plain = false }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const listId = `${id}-list`;

  function focusTrigger(): void {
    rootRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }

  useEffect(() => {
    if (!open) return;
    const index = options.findIndex((option) => option.value === value);
    setActive(index < 0 ? 0 : index);
  }, [open, options, value]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent): void {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.focus();
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [open]);

  function choose(index: number): void {
    const option = options[index];
    if (!option || option.disabled) return;
    onChange(option.value);
    setOpen(false);
    focusTrigger();
  }

  function move(delta: number): void {
    setActive((current) => {
      let next = current;
      for (let step = 0; step < options.length; step += 1) {
        next = (next + delta + options.length) % options.length;
        if (!options[next]?.disabled) break;
      }
      return next;
    });
  }

  function onListKeyDown(event: React.KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        move(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        move(-1);
        break;
      case 'Home':
        event.preventDefault();
        setActive(0);
        break;
      case 'End':
        event.preventDefault();
        setActive(options.length - 1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        choose(active);
        break;
      case 'Escape':
        event.preventDefault();
        setOpen(false);
        focusTrigger();
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        break;
    }
  }

  const activeId = options[active] ? `${id}-opt-${active}` : undefined;

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      {plain ? (
        <button
          type="button"
          role="combobox"
          aria-label={label}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          onClick={() => {
            const index = options.findIndex((option) => option.value === value);
            setActive(index < 0 ? 0 : index);
            setOpen((prev) => !prev);
          }}
          className={`${chipCls} w-full`}
        >
          <span className="truncate">{display}</span>
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className={`size-4 shrink-0 text-ink-3 transition-transform ${open ? 'rotate-180' : ''}`}
          >
            <path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : (
      <GlassButton
        size="lg"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => {
          // 同步设定高亮项，避免首次绘制时闪一帧停在第 0 项
          const index = options.findIndex((option) => option.value === value);
          setActive(index < 0 ? 0 : index);
          setOpen((prev) => !prev);
        }}
        className="w-full justify-between!"
      >
        <span className="truncate">{display}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className={`size-4 shrink-0 opacity-60 transition-transform ${open ? 'rotate-180' : ''}`}
        >
          <path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </GlassButton>
      )}

      {open && (
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          tabIndex={-1}
          aria-activedescendant={activeId}
          onKeyDown={onListKeyDown}
          className="absolute left-0 top-full z-50 mt-2 max-h-80 min-w-full overflow-y-auto rounded-2xl bg-white p-1.5 shadow-[0_16px_40px_rgba(31,35,41,0.16),0_2px_8px_rgba(31,35,41,0.06)] ring-1 ring-black/5 outline-none"
        >
          {options.map((option, index) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                id={`${id}-opt-${index}`}
                type="button"
                role="option"
                aria-selected={selected}
                disabled={option.disabled}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(index)}
                className={`flex h-10 w-full items-center rounded-xl px-3.5 text-left text-[15px] transition-colors ${
                  index === active ? 'bg-black/[0.06]' : ''
                } ${selected ? 'font-semibold text-ink' : 'font-medium text-ink-2'} ${
                  option.disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'
                }`}
              >
                <span className="truncate">{option.label}</span>
                {selected && (
                  <svg aria-hidden="true" viewBox="0 0 20 20" className="ml-auto size-4 shrink-0 text-accent">
                    <path d="m4 10.5 4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
