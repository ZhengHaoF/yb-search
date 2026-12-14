import { useEffect, useState } from 'react';
import { normalizeDomain, parseSiteValue } from '@shared/search-options';
import { chipCls } from './GlassDropdown';
import { GlassButton } from './liquid-glass/glass-button';
import { GlassDialog, GlassDialogContent, GlassDialogTitle } from './liquid-glass/glass-dialog';

type SiteMode = 'include' | 'exclude';

interface Props {
  value: string | null;
  onChange: (value: string | null) => void;
  inline?: boolean;
}

const inputCls = 'h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none placeholder:text-ink-3 focus:border-accent';

export default function SitePicker({ value, onChange, inline = false }: Props) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<SiteMode>('include');
  const [includeDomain, setIncludeDomain] = useState('');
  const [excludeDomains, setExcludeDomains] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');

  const isActive = Boolean(value);
  const parsed = value ? parseSiteValue(value) : null;
  const triggerLabel = !value ? '不限' : !parsed ? '自定义' : parsed.type === 'include' ? parsed.domains[0] : `排除 ${parsed.domains.length} 站`;

  function sync(v: string | null): void {
    setError('');
    setInput('');
    const p = v ? parseSiteValue(v) : null;
    if (!p) {
      setMode('include');
      setIncludeDomain('');
      setExcludeDomains([]);
      return;
    }
    setMode(p.type);
    if (p.type === 'include') {
      setIncludeDomain(p.domains[0]);
      setExcludeDomains([]);
    } else {
      setIncludeDomain('');
      setExcludeDomains([...p.domains]);
    }
  }

  useEffect(() => {
    sync(value);
  }, [value]);

  function addDomain(): void {
    const raw = input.trim();
    if (!raw) return;
    const domain = normalizeDomain(raw);
    if (!domain) {
      setError('请输入有效域名，如 zhihu.com');
      return;
    }
    if (excludeDomains.includes(domain)) {
      setError('该域名已在排除列表中');
      return;
    }
    if (excludeDomains.length >= 5) {
      setError('最多排除 5 个域名');
      return;
    }
    setExcludeDomains((prev) => [...prev, domain]);
    setInput('');
    setError('');
  }

  function removeDomain(domain: string): void {
    setExcludeDomains((prev) => prev.filter((item) => item !== domain));
    setError('');
  }

  function apply(): void {
    if (mode === 'include') {
      const domain = normalizeDomain(includeDomain);
      if (!domain) {
        setError('请输入有效域名，如 zhihu.com');
        return;
      }
      setError('');
      onChange(domain);
    } else {
      if (!excludeDomains.length) {
        setError('请至少添加一个要排除的域名');
        return;
      }
      setError('');
      onChange(`exclude:${excludeDomains.join('|')}`);
    }
    if (!inline) setOpen(false);
  }

  function clear(): void {
    setError('');
    onChange(null);
    if (!inline) setOpen(false);
  }

  const body = (
    <div className="flex flex-col gap-4">
      <div className="inline-flex rounded-full bg-muted p-1" role="radiogroup" aria-label="站点筛选方式">
        {(
          [
            ['include', '包含单站点'],
            ['exclude', '排除站点'],
          ] as Array<[SiteMode, string]>
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            onClick={() => {
              setMode(m);
              setError('');
            }}
            className={`h-9 rounded-full px-4 text-sm transition-colors ${
              mode === m ? 'bg-white font-medium text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'include' ? (
        <div>
          <label htmlFor={inline ? 'site-include-inline' : 'site-include'} className="sr-only">包含站点域名</label>
          <input
            id={inline ? 'site-include-inline' : 'site-include'}
            type="text"
            value={includeDomain}
            onChange={(e) => setIncludeDomain(e.target.value)}
            placeholder="如 zhihu.com"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            className={inputCls}
          />
        </div>
      ) : (
        <div>
          <div className="flex gap-2">
            <label htmlFor={inline ? 'site-exclude-inline' : 'site-exclude'} className="sr-only">要排除的域名</label>
            <input
              id={inline ? 'site-exclude-inline' : 'site-exclude'}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addDomain();
                }
              }}
              placeholder="输入域名后回车添加"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className={inputCls}
            />
            <GlassButton size="md" onClick={addDomain} className="shrink-0">添加</GlassButton>
          </div>
          {excludeDomains.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {excludeDomains.map((domain) => (
                <span key={domain} className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft py-1 pl-3 pr-1.5 text-[13px] text-accent">
                  {domain}
                  <button
                    type="button"
                    aria-label={`移除 ${domain}`}
                    onClick={() => removeDomain(domain)}
                    className="flex h-5 w-5 items-center justify-center rounded-full text-accent hover:bg-white"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          <p className="mt-2 text-xs text-ink-3">最多排除 5 个域名。</p>
        </div>
      )}

      <p className="text-[13px] leading-relaxed text-ink-3">站点条件只作用于普通网页结果，权威卡不受影响。</p>

      {error && (
        <p className="text-sm text-danger" role="alert">{error}</p>
      )}

      <div className="flex justify-end gap-2">
        <GlassButton size="md" onClick={clear}>清除</GlassButton>
        <GlassButton size="md" material="tinted" className="bg-accent text-white" onClick={apply}>应用</GlassButton>
      </div>
    </div>
  );

  if (inline) return body;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          sync(value);
          setOpen(true);
        }}
        aria-haspopup="dialog"
        className={`${chipCls} ${isActive ? 'border-accent bg-accent-soft text-accent' : ''}`}
      >
        <span className="text-ink-3">站点：</span>
        <span className={isActive ? 'font-medium' : ''}>{triggerLabel}</span>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 shrink-0 text-ink-3">
          <path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <GlassDialog open={open} onOpenChange={setOpen}>
        <GlassDialogContent>
          <GlassDialogTitle>站点筛选</GlassDialogTitle>
          <div className="mt-4">{body}</div>
        </GlassDialogContent>
      </GlassDialog>
    </>
  );
}
