import { useEffect, useState } from 'react';
import { QUICK_FRESHNESS, freshnessLabel, isValidDate, todayLocal } from '@shared/search-options';
import { chipCls } from './GlassDropdown';
import { GlassButton } from './liquid-glass/glass-button';
import { GlassDialog, GlassDialogContent, GlassDialogTitle } from './liquid-glass/glass-dialog';

type CustomMode = 'relative' | 'date' | 'range';

interface Props {
  value: string | null;
  onChange: (value: string | null) => void;
  inline?: boolean;
}

const inputCls = 'h-10 rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-accent';

export default function FreshnessPicker({ value, onChange, inline = false }: Props) {
  const [open, setOpen] = useState(false);
  const [customMode, setCustomMode] = useState<CustomMode>('relative');
  const [relN, setRelN] = useState(7);
  const [relUnit, setRelUnit] = useState<'d' | 'm' | 'y'>('d');
  const [singleDate, setSingleDate] = useState('');
  const [rangeA, setRangeA] = useState('');
  const [rangeB, setRangeB] = useState('');
  const [error, setError] = useState('');
  const today = todayLocal();

  const unitMax = relUnit === 'd' ? 30 : relUnit === 'm' ? 12 : 5;
  const unitLabel = relUnit === 'd' ? '天' : relUnit === 'm' ? '月' : '年';
  const isActive = Boolean(value);

  function sync(v: string | null): void {
    setError('');
    if (!v) {
      setCustomMode('relative');
      setRelN(7);
      setRelUnit('d');
      setSingleDate('');
      setRangeA('');
      setRangeB('');
      return;
    }
    const relative = v.match(/^([dmy])(\d+)$/);
    if (relative) {
      setCustomMode('relative');
      setRelUnit(relative[1] as 'd' | 'm' | 'y');
      setRelN(Number(relative[2]));
      return;
    }
    if (v.includes(',')) {
      const [from, to] = v.split(',');
      setCustomMode('range');
      setRangeA(from);
      setRangeB(to);
      return;
    }
    setCustomMode('date');
    setSingleDate(v);
  }

  useEffect(() => {
    sync(value);
  }, [value]);

  function pick(v: string | null): void {
    setError('');
    onChange(v);
    if (!inline) setOpen(false);
  }

  function apply(): void {
    let next: string;
    if (customMode === 'relative') {
      const amount = Number(relN);
      if (!Number.isInteger(amount) || amount < 1 || amount > unitMax) {
        setError(`请输入 1–${unitMax} 之间的整数`);
        return;
      }
      next = `${relUnit}${amount}`;
    } else if (customMode === 'date') {
      if (!isValidDate(singleDate)) {
        setError('请选择有效日期（最早 1970-01-01，最晚今天）');
        return;
      }
      next = singleDate;
    } else {
      if (!isValidDate(rangeA) || !isValidDate(rangeB)) {
        setError('请选择有效的起止日期');
        return;
      }
      if (rangeA > rangeB) {
        setError('开始日期不能晚于结束日期');
        return;
      }
      next = `${rangeA},${rangeB}`;
    }
    setError('');
    onChange(next);
    if (!inline) setOpen(false);
  }

  function clear(): void {
    setError('');
    onChange(null);
    if (!inline) setOpen(false);
  }

  const body = (
    <div className="flex flex-col gap-5">
      <div>
        <span className="mb-2 block text-[13px] font-medium text-ink-2">快捷</span>
        <div className="flex flex-wrap gap-2">
          {QUICK_FRESHNESS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => pick(item.value)}
              className={`h-9 rounded-full border px-3.5 text-sm transition-colors ${
                value === item.value
                  ? 'border-accent bg-accent-soft font-medium text-accent'
                  : 'border-line bg-white text-ink-2 hover:border-line-strong hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-line" />

      <div>
        <span className="mb-2 block text-[13px] font-medium text-ink-2">自定义</span>
        <div className="mb-3 inline-flex rounded-full bg-muted p-1" role="tablist" aria-label="自定义时效方式">
          {(
            [
              ['relative', '相对时间'],
              ['date', '指定日期'],
              ['range', '日期区间'],
            ] as Array<[CustomMode, string]>
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={customMode === mode}
              onClick={() => {
                setCustomMode(mode);
                setError('');
              }}
              className={`h-8 rounded-full px-3 text-[13px] transition-colors ${
                customMode === mode ? 'bg-white font-medium text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {customMode === 'relative' && (
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={unitMax}
              value={relN}
              onChange={(e) => setRelN(Number(e.target.value))}
              className={`${inputCls} w-20`}
              aria-label="数量"
            />
            <select
              value={relUnit}
              onChange={(e) => setRelUnit(e.target.value as 'd' | 'm' | 'y')}
              className={`${inputCls} w-24`}
              aria-label="时间单位"
            >
              <option value="d">天</option>
              <option value="m">月</option>
              <option value="y">年</option>
            </select>
            <span className="text-[13px] text-ink-3">最多 {unitMax} {unitLabel}</span>
          </div>
        )}

        {customMode === 'date' && (
          <input
            type="date"
            min="1970-01-01"
            max={today}
            value={singleDate}
            onChange={(e) => setSingleDate(e.target.value)}
            className={`${inputCls} w-full sm:w-52`}
            aria-label="指定日期"
          />
        )}

        {customMode === 'range' && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              min="1970-01-01"
              max={today}
              value={rangeA}
              onChange={(e) => setRangeA(e.target.value)}
              className={`${inputCls} w-44`}
              aria-label="开始日期"
            />
            <span className="text-sm text-ink-3">至</span>
            <input
              type="date"
              min="1970-01-01"
              max={today}
              value={rangeB}
              onChange={(e) => setRangeB(e.target.value)}
              className={`${inputCls} w-44`}
              aria-label="结束日期"
            />
          </div>
        )}

        {error && (
          <p className="mt-3 text-sm text-danger" role="alert">{error}</p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <GlassButton size="md" onClick={clear}>清除</GlassButton>
          <GlassButton size="md" material="tinted" className="bg-accent text-white" onClick={apply}>应用</GlassButton>
        </div>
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
        <span className="text-ink-3">时效：</span>
        <span className={isActive ? 'font-medium' : ''}>{isActive ? freshnessLabel(value) : '不限'}</span>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 shrink-0 text-ink-3">
          <path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <GlassDialog open={open} onOpenChange={setOpen}>
        <GlassDialogContent>
          <GlassDialogTitle>选择时效</GlassDialogTitle>
          <div className="mt-4">{body}</div>
        </GlassDialogContent>
      </GlassDialog>
    </>
  );
}
