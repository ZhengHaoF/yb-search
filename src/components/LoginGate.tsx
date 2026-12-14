import { useEffect, useRef, useState } from 'react';
import { ApiError, login } from '@/api/client';
import BrandMark from './BrandMark';
import { GlassButton } from './liquid-glass/glass-button';
import { GlassInput } from './liquid-glass/glass-input';

export default function LoginGate({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    rootRef.current?.querySelector('input')?.focus();
  }, []);

  async function submit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (!password || loading) return;
    setLoading(true);
    setError('');
    try {
      await login(password);
      onSuccess();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : '登录失败，请稍后重试。');
      const input = rootRef.current?.querySelector('input');
      input?.focus();
      input?.select();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div ref={rootRef} data-testid="login-gate" className="w-full max-w-sm rounded-3xl border border-line/70 bg-white/80 p-8 shadow-[0_16px_40px_rgba(31,35,41,0.10)] backdrop-blur-xl">
      <div className="flex flex-col items-center">
        <BrandMark size="large" />
        <p className="mb-7 mt-2.5 text-sm text-ink-2">元宝搜索 · 自用</p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label htmlFor="site-password" className="sr-only">访问口令</label>
        <GlassInput
          id="site-password"
          type="password"
          autoComplete="current-password"
          placeholder="请输入访问口令"
          value={password}
          onValueChange={(v) => setPassword(v)}
          clearable={false}
          className="w-full"
          aria-label="访问口令"
        />
        {error && (
          <p className="m-0 text-sm text-danger" role="alert">{error}</p>
        )}
        <GlassButton
          type="submit"
          material="tinted"
          className="w-full bg-accent text-white"
          disabled={!password || loading}
        >
          {loading ? '验证中…' : '进入'}
        </GlassButton>
      </form>
    </div>
  );
}
