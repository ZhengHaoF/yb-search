import { useCallback, useState } from 'react';

const STORAGE_KEY = 'yb.recent.v1';
const MAX_ITEMS = 10;

function readItems(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && Boolean(item.trim())).slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
}

function persist(items: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // 本地存储不可用时静默降级
  }
}

export function useRecentSearches() {
  const [items, setItems] = useState<string[]>(readItems);

  const add = useCallback((query: string): void => {
    const value = query.trim();
    if (!value) return;
    setItems((prev) => {
      const next = [value, ...prev.filter((item) => item !== value)].slice(0, MAX_ITEMS);
      persist(next);
      return next;
    });
  }, []);

  const clear = useCallback((): void => {
    setItems([]);
    persist([]);
  }, []);

  return { items, add, clear };
}
