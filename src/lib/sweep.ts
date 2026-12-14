/**
 * Sweep（整页波浪转场）的懒加载入口。
 * glass-sweep.ts 体积不小（~86KB 源码，含 WebGL 波浪渲染），只在首页空闲时预载，
 * 不进首屏主包。预载失败或环境不支持时调用方退回普通切页。
 */
export type SweepModule = typeof import('@/components/liquid-glass/glass-sweep');

/** 波浪四色（从波尾到波头：深、鲜、浅、淡），取自站点的强调蓝色系。 */
export const SWEEP_COLORS = ['#0a2a73', '#0052d9', '#5f97ff', '#dbe8ff'] as const;

let loaded: SweepModule | null = null;
let loading: Promise<SweepModule | null> | null = null;

export function getSweep(): SweepModule | null {
  return loaded;
}

/** 预载 sweep 模块并在空闲时预热着色器；返回的 promise 永不 reject。 */
export function preloadSweep(): Promise<SweepModule | null> {
  if (loaded) return Promise.resolve(loaded);
  loading ??= import('@/components/liquid-glass/glass-sweep')
    .then((mod) => {
      loaded = mod;
      try {
        mod.warmSweep();
      } catch {
        // 预热失败不影响正式播放
      }
      return mod;
    })
    .catch(() => null);
  return loading;
}
