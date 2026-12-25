import { useCallback, useEffect, useRef, useState } from 'react';
import { useDataMode } from '../context/DataModeContext';

/**
 * Reusable hook to fetch data from the live FastAPI service, or cleanly serve
 * clearly labelled demonstration data when VITE_USE_MOCK_DATA is enabled.
 */
export function useAsyncData({ apiFn, mockData, deps = [], onLiveError }) {
  const { useMockData } = useDataMode();
  const [liveData, setLiveData] = useState(null);
  const [loading, setLoading] = useState(!useMockData);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(useMockData ? new Date() : null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const execute = useCallback(async () => {
    setError(null);

    if (useMockData) {
      setLoading(true);
      await new Promise((resolve) => setTimeout(resolve, 140));
      if (!isMountedRef.current) return;
      setLastUpdated(new Date());
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const result = await apiFn();
      if (!isMountedRef.current) return;
      setLiveData(result);
      setLastUpdated(new Date());
    } catch (err) {
      if (!isMountedRef.current) return;
      setError(err);
      setLiveData(null);
      if (onLiveError) onLiveError(err);
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useMockData, ...deps]);

  useEffect(() => {
    execute();
  }, [execute]);

  return {
    data: useMockData ? mockData : liveData,
    setData: setLiveData,
    loading,
    error: useMockData ? null : error,
    isUsingFallback: useMockData,
    lastUpdated,
    refetch: execute,
  };
}
