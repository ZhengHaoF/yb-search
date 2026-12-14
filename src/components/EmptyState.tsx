import { GlassButton } from './liquid-glass/glass-button';

export default function EmptyState({ hasFilters, onClearFilters }: { hasFilters: boolean; onClearFilters: () => void }) {
  return (
    <div data-testid="empty-state" className="flex flex-col items-center px-4 py-14 text-center">
      <svg className="mb-4 h-16 w-16 text-ink-3" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="28" cy="28" r="16" stroke="currentColor" strokeWidth="3" />
        <path d="m40 40 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <path d="M22 28h12" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <h2 className="m-0 text-lg font-semibold">没有找到相关结果</h2>
      <p className="mt-2 text-sm text-ink-2">试试更换关键词，或放宽时效、领域与站点限制。</p>
      <ul className="mt-4 space-y-1 text-left text-[13px] text-ink-2">
        <li>检查关键词是否过长或包含特殊符号</li>
        <li>切换「时效」为不限，或选择更宽的领域</li>
        <li>移除站点包含/排除条件后再试</li>
      </ul>
      {hasFilters && (
        <div className="mt-6">
          <GlassButton onClick={onClearFilters}>清空筛选</GlassButton>
        </div>
      )}
    </div>
  );
}
