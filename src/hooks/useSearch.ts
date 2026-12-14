import { useCallback, useRef, useState } from 'react';
import type { SearchRequestBody, SearchResponse, Version } from '@shared/types';
import { ApiError, search as apiSearch } from '@/api/client';

export interface UiError {
  message: string;
  code: string;
  requestId?: string;
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export function useSearch() {
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<UiError | null>(null);
  const [version, setVersion] = useState<Version>('unknown');

  const controllerRef = useRef<AbortController | null>(null);
  const sequenceRef = useRef(0);

  const run = useCallback(async (body: SearchRequestBody): Promise<void> => {
    if (!body.query) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const current = ++sequenceRef.current;

    setLoading(true);
    setError(null);
    setData(null);

    try {
      const response = await apiSearch(body, controller.signal);
      if (current !== sequenceRef.current) return;
      setData(response);
      if (response.version !== 'unknown') setVersion(response.version);
    } catch (caught) {
      if (current !== sequenceRef.current || isAbortError(caught)) return;
      if (caught instanceof ApiError) {
        setError({ message: caught.message, code: caught.code, requestId: caught.requestId });
      } else {
        setError({ message: '网络请求失败，请稍后重试。', code: 'NETWORK_ERROR' });
      }
    } finally {
      if (current === sequenceRef.current) setLoading(false);
    }
  }, []);

  const reset = useCallback((): void => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    sequenceRef.current += 1;
    setLoading(false);
    setError(null);
    setData(null);
  }, []);

  return { data, loading, error, version, count: data?.count ?? 0, run, reset };
}
