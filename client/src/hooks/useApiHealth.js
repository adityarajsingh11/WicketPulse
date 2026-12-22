import { useCallback, useEffect, useState } from 'react';
import { fetchHealth } from '../services/healthService.js';

export function useApiHealth() {
  const [state, setState] = useState({
    loading: true,
    data: null,
    error: null,
    checkedAt: null
  });

  const refresh = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await fetchHealth();
      setState({
        loading: false,
        data,
        error: null,
        checkedAt: new Date().toLocaleTimeString()
      });
    } catch (error) {
      setState({
        loading: false,
        data: null,
        error,
        checkedAt: new Date().toLocaleTimeString()
      });
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { ...state, refresh };
}
