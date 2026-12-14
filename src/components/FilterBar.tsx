import { CNTS, INDUSTRY_OPTIONS, MODE_OPTIONS } from '@shared/search-options';
import type { Cnt, Industry, Mode, Version } from '@shared/types';
import { activeFilterCount, type SearchState } from '@/hooks/useUrlState';
import FreshnessPicker from './FreshnessPicker';
import GlassDropdown, { chipCls } from './GlassDropdown';
import SitePicker from './SitePicker';

interface Props {
  state: SearchState;
  version: Version;
  variant?: 'bar' | 'panel';
  onChange: (patch: Partial<SearchState>) => void;
}

export default function FilterBar({ state, version, variant = 'bar', onChange }: Props) {
  const isPanel = variant === 'panel';
  const supportsMode = version !== 'lite';
  const supportsDeeplinks = version === 'flagship' || version === 'unknown';
  const activeCount = activeFilterCount(state);

  function reset(): void {
    onChange({ mode: 2, freshness: null, industry: null, cnt: 20, site: null, deeplinks: true });
  }

  const labelCls = 'mb-1.5 block text-[13px] font-medium text-ink-2';

  return (
    <div className={isPanel ? 'flex flex-col gap-5' : 'flex flex-wrap items-end gap-x-3 gap-y-2'}>
      {supportsMode && (
        <div className={isPanel ? '' : ''}>
          {isPanel && <span className={labelCls}>结果类型</span>}
          <div
            role="radiogroup"
            aria-label="结果类型"
            className="inline-flex items-center gap-0.5 rounded-full border border-line bg-soft p-1"
          >
            {MODE_OPTIONS.map((option) => {
              const checked = state.mode === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  onClick={() => onChange({ mode: option.value })}
                  className={`h-8 cursor-pointer rounded-full px-4 text-[14px] transition-colors ${
                    checked
                      ? 'border border-line bg-white font-semibold text-ink shadow-[0_1px_2px_rgba(31,35,41,0.08)]'
                      : 'border border-transparent font-medium text-ink-2 hover:text-ink'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className={isPanel ? '' : ''}>
        {isPanel && <span className={labelCls}>时效</span>}
        <FreshnessPicker value={state.freshness} onChange={(freshness) => onChange({ freshness })} inline={isPanel} />
      </div>

      {supportsMode && (
        <div className={isPanel ? 'w-full [&>div]:w-full' : 'w-40 [&>div]:w-full'}>
          <GlassDropdown
            plain
            label="垂直领域"
            display={`领域：${INDUSTRY_OPTIONS.find((o) => o.value === state.industry)?.label ?? '不限'}`}
            value={state.industry ?? '__all'}
            onChange={(v) => onChange({ industry: v === '__all' ? null : (v as Industry) })}
            options={[
              { value: '__all', label: '不限' },
              ...INDUSTRY_OPTIONS.filter((o) => o.value !== null).map((o) => ({ value: o.value as string, label: o.label })),
            ]}
          />
        </div>
      )}

      {supportsMode && (
        <div className={isPanel ? 'w-full [&>div]:w-full' : 'w-36 [&>div]:w-full'}>
          <GlassDropdown
            plain
            label="返回条数"
            display={`${state.cnt} 条`}
            value={String(state.cnt)}
            onChange={(v) => onChange({ cnt: Number(v) as Cnt })}
            options={CNTS.map((value) => ({ value: String(value), label: `${value} 条` }))}
          />
        </div>
      )}

      <div className={isPanel ? '' : ''}>
        {isPanel && <span className={labelCls}>站点</span>}
        <SitePicker value={state.site} onChange={(site) => onChange({ site })} inline={isPanel} />
      </div>

      {supportsDeeplinks && (
        <div className={isPanel ? '' : ''}>
          {isPanel && <span className={labelCls}>返回子页链接</span>}
          <button
            type="button"
            aria-pressed={state.deeplinks}
            onClick={() => onChange({ deeplinks: !state.deeplinks })}
            className={`${chipCls} ${state.deeplinks ? 'border-accent bg-accent-soft text-accent' : ''}`}
          >
            子链：{state.deeplinks ? '开' : '关'}
          </button>
        </div>
      )}

      {activeCount > 0 && (
        <div className={isPanel ? '' : 'pb-0.5'}>
          <button type="button" onClick={reset} className="h-12 px-2 text-sm text-accent hover:underline">
            重置
          </button>
        </div>
      )}
    </div>
  );
}
