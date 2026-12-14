import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { VERSION_LABELS } from '@shared/search-options';
import { getSession, logout as apiLogout } from '@/api/client';
import BrandMark from '@/components/BrandMark';
import EmptyState from '@/components/EmptyState';
import ErrorState from '@/components/ErrorState';
import FilterBar from '@/components/FilterBar';
import LoginGate from '@/components/LoginGate';
import ResultCard from '@/components/ResultCard';
import ResultSkeleton from '@/components/ResultSkeleton';
import SearchBar from '@/components/SearchBar';
import { useRecentSearches } from '@/hooks/useRecentSearches';
import { useSearch } from '@/hooks/useSearch';
import {
  DEFAULT_STATE,
  activeFilterCount,
  buildUrl,
  readState,
  toBody,
  type SearchState,
} from '@/hooks/useUrlState';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import { getSweep, preloadSweep, SWEEP_COLORS } from '@/lib/sweep';

interface AuthState {
  checked: boolean;
  required: boolean;
  authenticated: boolean;
}

function isEditable(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable;
}

export default function App() {
  const [state, setState] = useState<SearchState>(DEFAULT_STATE);
  const [draft, setDraft] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [auth, setAuth] = useState<AuthState>({ checked: false, required: false, authenticated: true });
  const searchWrapRef = useRef<HTMLDivElement>(null);

  const { data, loading, error, version, run, reset } = useSearch();
  const { items: recent, add: addRecent, clear: clearRecent } = useRecentSearches();

  const hasQuery = Boolean(state.q);
  const activeFilters = activeFilterCount(state);
  const versionLabel = VERSION_LABELS[version] ?? '';

  const focusSearch = useCallback((): void => {
    searchWrapRef.current?.querySelector('input')?.focus();
  }, []);

  function syncUrl(push: boolean, next: SearchState): void {
    const url = buildUrl(next);
    if (push) history.pushState({}, '', url);
    else history.replaceState({}, '', url);
  }

  function commitQuery(query: string, control?: Element | null): void {
    const value = query.trim();
    if (!value) return;
    const next: SearchState = { ...state, q: value };
    const fromHome = !state.q;
    const applyChange = (): void => {
      flushSync(() => {
        setState(next);
        setDraft(value);
        syncUrl(true, next);
        addRecent(value);
      });
    };

    // 首页 → 结果页：整页波浪转场（Sweep）。等待搜索请求返回（最多 700ms），
    // 波浪从「搜索」按钮下方扩开并翻到结果页；环境不支持时 sweepPage 返回 false，走普通切页。
    const trigger = fromHome && control ? control : null;
    const sweep = trigger ? getSweep() : null;
    if (sweep && trigger) {
      const request = run(toBody(next));
      const capped = new Promise<void>((resolve) => {
        window.setTimeout(resolve, 700);
      });
      const started = sweep.sweepPage({
        ...sweep.sweepFrom(trigger, 'center'),
        colors: SWEEP_COLORS,
        work: Promise.race([request, capped]),
        change: applyChange,
      });
      if (started) return;
    }

    applyChange();
    void run(toBody(next));
  }

  function onFilterChange(patch: Partial<SearchState>): void {
    const next: SearchState = { ...state, ...patch };
    setState(next);
    syncUrl(false, next);
    if (next.q) void run(toBody(next));
  }

  function clearFilters(): void {
    onFilterChange({ mode: 2, freshness: null, industry: null, cnt: 20, site: null, deeplinks: true });
  }

  function retry(): void {
    if (state.q) void run(toBody(state));
  }

  function goHome(): void {
    setState(DEFAULT_STATE);
    setDraft('');
    setFilterOpen(false);
    reset();
    syncUrl(true, DEFAULT_STATE);
  }

  function onPopState(): void {
    setFilterOpen(false);
    const next = readState(location.search);
    setState(next);
    setDraft(next.q);
    if (next.q) void run(toBody(next));
    else reset();
  }

  function onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && filterOpen) {
      setFilterOpen(false);
      return;
    }
    if (event.key === '/' && !isEditable(event.target)) {
      event.preventDefault();
      focusSearch();
    }
  }

  function onLoginSuccess(): void {
    setAuth((prev) => ({ ...prev, required: true, authenticated: true }));
    if (state.q) void run(toBody(state));
  }

  async function doLogout(): Promise<void> {
    try {
      await apiLogout();
    } catch {
      // 即便请求失败也回到登录页
    }
    setAuth((prev) => ({ ...prev, authenticated: false }));
    reset();
  }

  // 首页空闲时预载 Sweep 模块并预热着色器，首次点击不卡顿
  useEffect(() => {
    if (!hasQuery) void preloadSweep();
  }, [hasQuery]);

  // 初始加载：读 URL、挂监听、查会话、有查询则搜索（仅挂载一次；搜索为计费调用，
  // 故不用 effect 在每次状态变化时触发，StrictMode 已关闭以保证只跑一次）
  useEffect(() => {
    const initial = readState(location.search);
    setState(initial);
    setDraft(initial.q);
    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKeydown);
    void (async () => {
      const session = await getSession().catch(() => null);
      const required = session?.authRequired ?? false;
      const authenticated = session?.authenticated ?? true;
      setAuth({ checked: true, required, authenticated });
      if ((!required || authenticated) && initial.q) {
        void run(toBody(initial));
      }
    })();
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeydown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (error?.code === 'UNAUTHORIZED') {
      setAuth((prev) => ({ ...prev, required: true, authenticated: false }));
    }
  }, [error]);

  // 版本降级：确认版本后，把不支持的筛选值回到默认（与旧版 watch 行为一致，不重搜）
  useEffect(() => {
    if (version === 'unknown') return;
    let next = state;
    if (version === 'lite') {
      if (next.mode !== 2 || next.cnt !== 20 || next.industry !== null) {
        next = { ...next, mode: 2, cnt: 20, industry: null };
      }
    }
    if (version !== 'flagship' && next.deeplinks !== true) {
      next = { ...next, deeplinks: true };
    }
    if (next !== state) {
      setState(next);
      syncUrl(false, next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, state]);

  useEffect(() => {
    document.body.style.overflow = filterOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [filterOpen]);

  if (!auth.checked) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <span className="boot-mark" aria-label="加载中" />
      </div>
    );
  }

  if (auth.required && !auth.authenticated) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-5">
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-sky-100 via-white to-violet-100" />
        <div aria-hidden="true" className="absolute -left-24 top-1/4 h-72 w-72 rounded-full bg-sky-300/60 blur-3xl" />
        <div aria-hidden="true" className="absolute -right-20 bottom-10 h-80 w-80 rounded-full bg-violet-300/50 blur-3xl" />
        <div className="relative">
          <LoginGate onSuccess={onLoginSuccess} />
        </div>
      </div>
    );
  }

  if (!hasQuery) {
    return (
      <div className="relative flex min-h-dvh flex-col overflow-hidden">
        {/* 背景用 CSS 渐变（radial-gradient）而不是 blur 滤镜的色块：
            Sweep 转场的页面快照不绘制 filter: blur，渐变能让快照与实时画面一致 */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(560px 560px at 22% 8%, rgba(125,211,252,0.55), rgba(125,211,252,0) 70%),' +
              'radial-gradient(500px 500px at 88% 44%, rgba(196,181,253,0.5), rgba(196,181,253,0) 70%),' +
              'radial-gradient(460px 460px at 46% 108%, rgba(253,230,138,0.55), rgba(253,230,138,0) 70%),' +
              'linear-gradient(135deg, #e0f2fe 0%, #ffffff 52%, #fffbeb 100%)',
          }}
        />

        <main className="relative mx-auto flex w-full max-w-[680px] flex-1 flex-col items-center justify-center px-5 pb-8 pt-14">
          <BrandMark size="large" />
          <p className="mb-8 mt-2.5 text-[15px] text-ink-2">元宝搜索 · 自用</p>

          <div ref={searchWrapRef} className="w-full max-w-xl">
            <SearchBar value={draft} onChange={setDraft} onSubmit={(control) => commitQuery(draft, control)} autofocus />
          </div>

          {recent.length > 0 && (
            <div className="mt-8 w-full max-w-xl rounded-3xl border border-white/60 bg-white/50 px-5 py-4 backdrop-blur-md">
              <div className="mb-2.5 flex items-center justify-between text-[13px] text-ink-2">
                <span>最近搜索</span>
                <button type="button" onClick={clearRecent} className="text-accent hover:underline">清空</button>
              </div>
              <div data-testid="recent-list" className="flex flex-wrap gap-2">
                {recent.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={(e) => commitQuery(item, e.currentTarget)}
                    className="h-8 rounded-full bg-white/80 px-3.5 text-sm text-ink shadow-sm transition-colors hover:text-accent"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="mt-8 text-[13px] text-ink-3">按 <kbd>/</kbd> 快速聚焦搜索框</p>
        </main>

        <footer className="relative flex items-center justify-center gap-4 pb-6 text-[13px] text-ink-3">
          <span>数据来源：腾讯云元宝搜索 API</span>
          {auth.required && auth.authenticated && (
            <button type="button" onClick={doLogout} className="text-ink-2 hover:text-accent">退出登录</button>
          )}
        </footer>
      </div>
    );
  }

  return (
    <div>
      <header className="sticky top-0 z-40 border-b border-line/70 bg-gradient-to-b from-sky-50/90 via-white/85 to-white/75 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-[900px] items-center gap-2.5 px-3 pt-3 pb-3 sm:px-4 md:gap-4 md:px-6 md:pb-0">
          <a href="/" aria-label="返回首页" onClick={(e) => { e.preventDefault(); goHome(); }} className="shrink-0">
            <BrandMark iconOnMobile />
          </a>
          <div ref={searchWrapRef} className="min-w-0 flex-1">
            <SearchBar value={draft} onChange={setDraft} onSubmit={() => commitQuery(draft)} compact loading={loading} />
          </div>
          <div data-testid="mobile-filter-toggle" className="relative shrink-0 md:hidden">
            <button
              type="button"
              onClick={() => setFilterOpen(true)}
              aria-haspopup="dialog"
              className={`inline-flex h-12 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-4 max-sm:px-3.5 text-[15px] font-medium transition-colors ${
                activeFilters > 0
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line bg-white text-ink hover:border-line-strong'
              }`}
            >
              筛选
              {activeFilters > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[12px] font-semibold leading-none text-white">
                  {activeFilters}
                </span>
              )}
            </button>
          </div>
        </div>
        <div data-testid="desktop-filters" data-glass-skip="" className="mx-auto hidden w-full max-w-[900px] px-6 pb-3 pt-2.5 md:block">
          <FilterBar state={state} version={version} onChange={onFilterChange} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[760px] px-5 pb-16 pt-2" aria-live="polite">
        {data?.msg && (
          <p role="status" className="mt-4 rounded-xl bg-accent-soft px-4 py-2.5 text-sm text-accent">{data.msg}</p>
        )}

        {data && !loading && !error && (
          <p data-testid="search-summary" className="mt-4 flex flex-wrap items-center gap-x-2 text-[13px] text-ink-3">
            <span>{data.count} 条结果</span>
            <span aria-hidden="true">·</span>
            <span>用时 {data.elapsedMs} ms</span>
            {versionLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>{versionLabel}</span>
              </>
            )}
          </p>
        )}

        {loading || (!data && !error) ? (
          <ResultSkeleton />
        ) : error ? (
          <ErrorState error={error} onRetry={retry} />
        ) : data ? (
          data.results.length === 0 ? (
            <EmptyState hasFilters={activeFilters > 0} onClearFilters={clearFilters} />
          ) : (
            <div>
              {data.results.map((item, index) => (
                <ResultCard key={`${item.url}-${index}`} result={item} />
              ))}
            </div>
          )
        ) : null}
      </main>

      <footer className="flex items-center justify-center gap-4 pb-8 text-[13px] text-ink-3">
        <span>数据来源：腾讯云元宝搜索 API</span>
        {auth.required && auth.authenticated && (
          <button type="button" onClick={doLogout} className="text-ink-2 hover:text-accent">退出登录</button>
        )}
      </footer>

      {filterOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="presentation">
          <button type="button" aria-label="关闭筛选" className="absolute inset-0 bg-ink/40" onClick={() => setFilterOpen(false)} />
          <section role="dialog" aria-modal="true" aria-label="筛选" data-glass-skip="" className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-white px-5 pb-8 pt-4 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <strong className="text-base">筛选</strong>
              <GlassButton size="md" material="tinted" className="bg-accent text-white" onClick={() => setFilterOpen(false)}>完成</GlassButton>
            </div>
            <FilterBar variant="panel" state={state} version={version} onChange={onFilterChange} />
          </section>
        </div>
      )}
    </div>
  );
}
