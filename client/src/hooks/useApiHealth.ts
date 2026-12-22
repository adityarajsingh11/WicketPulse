import { useCallback, useEffect, useState } from 'react';
import type { HealthResponse, NormalizedApiError } from '@shared/types';
import { isNormalizedApiError } from '../services/apiClient';
import { fetchHealth } from '../services/healthService';

export interface ApiHealthState {
  loading: boolean;
  data: HealthResponse | null;
  error: NormalizedApiError | null;
  checkedAt: string | null;
}

export interface UseApiHealthResult extends ApiHealthState {
  refresh: () => Promise<void>;
}

export function useApiHealth(): UseApiHealthResult {
  const [state, setState] = useState<ApiHealthState>({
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
    } catch (err: unknown) {
      const error: NormalizedApiError = isNormalizedApiError(err)
        ? err
        : {
            status: 0,
            code: 'UNKNOWN_ERROR',
            message: err instanceof Error ? err.message : 'Unexpected error occurred.'
          };

      setState({
        loading: false,
        data: null,
        error,
        checkedAt: new Date().toLocaleTimeString()
      });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { ...state, refresh };
}
