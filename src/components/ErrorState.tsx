import { useState } from 'react';
import type { UiError } from '@/hooks/useSearch';
import { GlassButton } from './liquid-glass/glass-button';

export default function ErrorState({ error, onRetry }: { error: UiError; onRetry: () => void }) {
  const [copied, setCopied] = useState(false);

  async function copyRequestId(): Promise<void> {
    if (!error.requestId) return;
    try {
      await navigator.clipboard.writeText(error.requestId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // 剪贴板不可用时静默失败
    }
  }

  return (
    <div data-testid="error-card" className="mx-4 my-10 rounded-2xl border border-line bg-soft px-6 py-10 text-center" role="alert">
      <svg className="mx-auto mb-4 h-14 w-14 text-danger" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="22" stroke="currentColor" strokeWidth="3" />
        <path d="M32 20v16" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <circle cx="32" cy="43" r="2" fill="currentColor" />
      </svg>
      <h2 className="m-0 text-lg font-semibold">搜索请求失败</h2>
      <p className="mt-2 text-sm text-ink-2">{error.message}</p>
      {error.requestId && (
        <p className="mt-3 flex items-center justify-center gap-2 text-[13px] text-ink-2">
          RequestId：<code className="break-all">{error.requestId}</code>
          <button data-testid="copy-request-id" type="button" className="text-accent hover:underline" onClick={copyRequestId}>
            {copied ? '已复制' : '复制'}
          </button>
        </p>
      )}
      {error.code && <p className="mt-1 text-xs text-ink-3">错误码：{error.code}</p>}
      <div className="mt-6 flex justify-center">
        <GlassButton material="tinted" className="bg-accent text-white" onClick={onRetry}>重试</GlassButton>
      </div>
    </div>
  );
}
