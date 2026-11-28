import { useCallback, useEffect, useState } from 'react';
import type { DatabasePayload } from '../types/database';

const OFFLINE_CACHE_KEY = 'mb_offline_catalog_v3';

interface CachedSnapshot {
  savedAt: string;
  data: DatabasePayload;
}

export function useOfflineStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CachedSnapshot;
      return parsed.savedAt || null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const saveOfflineCatalog = useCallback((data: DatabasePayload) => {
    const savedAt = new Date().toISOString();
    setLastSyncedAt(savedAt);
    try {
      localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify({ savedAt, data } satisfies CachedSnapshot));
    } catch {
      // ignore quota errors
    }
  }, []);

  const readOfflineCatalog = useCallback((): DatabasePayload | null => {
    try {
      const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CachedSnapshot;
      return parsed?.data?.items ? parsed.data : null;
    } catch {
      return null;
    }
  }, []);

  const clearOfflineCatalog = useCallback(() => {
    setLastSyncedAt(null);
    try {
      localStorage.removeItem(OFFLINE_CACHE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return {
    isOnline,
    lastSyncedAt,
    saveOfflineCatalog,
    readOfflineCatalog,
    clearOfflineCatalog,
  };
}
