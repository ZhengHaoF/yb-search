import { CNTS, INDUSTRY_OPTIONS, MODE_OPTIONS } from '@shared/search-options';
import type { Cnt, Industry, Mode, Version } from '@shared/types';
import { activeFilterCount, type SearchState } from '@/hooks/useUrlState';
import FreshnessPicker from './FreshnessPicker';
import SitePicker from './SitePicker';
import { GlassButton } from './liquid-glass/glass-button';
import { GlassSelect } from './liquid-glass/glass-select';
import { GlassTabs } from './liquid-glass/glass-tabs';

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
          <GlassTabs
            size="lg"
            aria-label="结果类型"
            value={String(state.mode)}
            onValueChange={(v) => onChange({ mode: Number(v) as Mode })}
            options={MODE_OPTIONS.map((o) => ({ value: String(o.value), label: o.label }))}
          />
        </div>
      )}

      <div className={isPanel ? '' : ''}>
        {isPanel && <span className={labelCls}>时效</span>}
        <FreshnessPicker value={state.freshness} onChange={(freshness) => onChange({ freshness })} inline={isPanel} />
      </div>

      {supportsMode && (
        <div className={isPanel ? 'w-full [&>div]:w-full' : 'w-40 [&>div]:w-full'}>
          <GlassSelect
            tempo="quick"
            label={isPanel ? '垂直领域' : <span className="sr-only">垂直领域</span>}
            placeholder="领域：不限"
            value={state.industry === null ? null : state.industry}
            onValueChange={(v) => onChange({ industry: v === '__all' || v === null ? null : (v as Industry) })}
            options={[
              { value: '__all', label: '不限' },
              ...INDUSTRY_OPTIONS.filter((o) => o.value !== null).map((o) => ({ value: o.value as string, label: o.label })),
            ]}
          />
        </div>
      )}

      {supportsMode && (
        <div className={isPanel ? 'w-full [&>div]:w-full' : 'w-36 [&>div]:w-full'}>
          <GlassSelect
            tempo="quick"
            label={isPanel ? '返回条数' : <span className="sr-only">返回条数</span>}
            value={String(state.cnt)}
            onValueChange={(v) => onChange({ cnt: Number(v) as Cnt })}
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
          <GlassButton
            size="lg"
            material={state.deeplinks ? 'tinted' : 'clear'}
            className={state.deeplinks ? 'bg-accent-soft text-accent' : ''}
            aria-pressed={state.deeplinks}
            onClick={() => onChange({ deeplinks: !state.deeplinks })}
          >
            子链：{state.deeplinks ? '开' : '关'}
          </GlassButton>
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
