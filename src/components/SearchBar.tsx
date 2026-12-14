import { useEffect, useRef } from 'react';
import { GlassButton } from './liquid-glass/glass-button';
import { GlassInput } from './liquid-glass/glass-input';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (control?: HTMLButtonElement | null) => void;
  compact?: boolean;
  loading?: boolean;
  autofocus?: boolean;
}

export default function SearchBar({ value, onChange, onSubmit, compact = false, loading = false, autofocus = false }: SearchBarProps) {
  const rootRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (autofocus) rootRef.current?.querySelector('input')?.focus();
  }, [autofocus]);

  function submit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!value.trim()) return;
    // 传提交按钮给上层：首页→结果页的整页波浪转场从按钮位置扩开
    onSubmit(event.currentTarget.querySelector<HTMLButtonElement>('button[type="submit"]'));
  }

  function clearAndBlur(): void {
    onChange('');
    rootRef.current?.querySelector('input')?.blur();
  }

  return (
    <form ref={rootRef} role="search" onSubmit={submit} className={`flex items-center gap-2 ${compact ? 'min-w-0 flex-1' : 'w-full'}`}>
      <div className="flex min-w-0 flex-1 items-center">
      <GlassInput
        size="lg"
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder="搜索全网内容…"
        aria-label="搜索词"
        value={value}
        onValueChange={(v) => onChange(v)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            clearAndBlur();
          }
        }}
        // 不用自带的「清空圆滴」（有字时它会从框尾分离、留一道缝）；
        // 改为框外紧贴的独立圆形 × 按钮（见下方）
        clearable={false}
        // 压低落地阴影：画布会外扩约 16px，默认阴影会盖到下方筛选行上
        optics={{ shadow: 0.45, shadowSoftness: 0.7, shadowOffset: 0.55 }}
        className="yb-field min-w-0 flex-1"
      />
      {value && (
        <button
          type="button"
          aria-label="清空搜索"
          onClick={() => {
            onChange('');
            rootRef.current?.querySelector('input')?.focus();
          }}
          className="-ml-px flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white/70 text-neutral-900 shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition-colors hover:bg-white"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" className="h-[18px] w-[18px]" aria-hidden>
            <path d="M7 7l10 10M17 7 7 17" />
          </svg>
        </button>
      )}
      </div>
      <GlassButton
        type="submit"
        size="lg"
        material="tinted"
        className="shrink-0 bg-accent text-white max-sm:px-4!"
        disabled={!value.trim()}
      >
        {loading ? '搜索中' : '搜索'}
      </GlassButton>
    </form>
  );
}
