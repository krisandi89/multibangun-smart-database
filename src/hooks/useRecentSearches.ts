import { useCallback, useState } from 'react';

const STORAGE_KEY = 'mb_recent_searches_v2';
const MAX_RECENT = 6;

export const POPULAR_SEARCH_SUGGESTIONS = [
  'TriAx',
  'InterAx',
  'HDPE',
  'Retaining Wall',
  'Geotextile',
  'Tambang',
  'Erosi',
  'Asphalt',
];

export function useRecentSearches() {
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const parsed = saved ? (JSON.parse(saved) as unknown) : [];
      return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
    } catch {
      return [];
    }
  });

  const recordSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setRecent((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, MAX_RECENT);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearRecent = useCallback(() => {
    setRecent([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return { recent, recordSearch, clearRecent };
}
