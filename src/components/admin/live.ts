'use client';
import { useCallback, useEffect, useState } from 'react';
import { errorText, request } from '@/lib/client';
import type { Overview, Workspace } from '@/lib/overview';
import { useAdmin } from './shell';

export type Filters = { store: string; days: number; live: boolean };
export const defaults: Filters = { store: '', days: 30, live: false };

export function useAnalytics({ store, days, live }: Filters) {
  const { hosted } = useAdmin();
  const [value, setValue] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [connection, setConnection] = useState('Connecting');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let mounted = true;
    let streamActive = false;
    let pending = false;
    let refreshAgain = false;
    setLoading(true);
    setError('');
    setConnection('Connecting');
    const params = new URLSearchParams({ store, days: String(days), live: String(live) });
    const refresh = async () => {
      if (!mounted) return;
      if (pending) {
        refreshAgain = true;
        return;
      }
      pending = true;
      try {
        const result = await request<{ overview: Overview; revision: number }>(
          '/api/analytics?' + params.toString(),
        );
        if (!mounted) return;
        setValue(result.overview);
        setLoading(false);
        setError('');
        setConnection(streamActive ? 'Live connected' : hosted ? 'MySQL sync' : 'Local sync');
      } catch (e) {
        if (mounted) {
          setError(errorText(e));
          setLoading(false);
          setConnection('Reconnecting');
        }
      } finally {
        pending = false;
        if (refreshAgain) {
          refreshAgain = false;
          void refresh();
        }
      }
    };
    void refresh();
    const interval = setInterval(refresh, 2500);
    const onFocus = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener('visibilitychange', onFocus);
    const stream = typeof EventSource === 'undefined' ? null : new EventSource('/api/live');
    stream?.addEventListener('revision', () => {
      streamActive = true;
      void refresh();
    });
    if (stream)
      stream.onerror = () => {
        streamActive = false;
      };
    return () => {
      mounted = false;
      clearInterval(interval);
      stream?.close();
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [store, days, live, hosted]);
  return { value, error, connection, loading };
}
export function useWorkspace() {
  const [data, setData] = useState<Workspace | null>(null);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try {
      const value = await request<Workspace>('/api/workspace');
      setData(value);
      setError('');
      return value;
    } catch (e) {
      setError(errorText(e));
      return null;
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return { data, error, refresh };
}
