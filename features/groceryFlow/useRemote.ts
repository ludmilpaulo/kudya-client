import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

type RemoteState<T> = { data: T | null; loading: boolean; error: unknown };

/**
 * Loads `load()` whenever `deps` change; keeps the previous data while refetching.
 * Pass `enabled=false` to skip the fetch (e.g. closed substitution sheet).
 */
export function useRemote<T>(load: () => Promise<T>, deps: DependencyList, enabled = true) {
  const [state, setState] = useState<RemoteState<T>>({ data: null, loading: enabled, error: null });
  const [attempt, setAttempt] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (!enabled) {
      setState((prev) => ({ ...prev, loading: false, error: null }));
      return undefined;
    }
    let active = true;
    setState((prev) => ({ ...prev, loading: true, error: null }));
    loadRef
      .current()
      .then((data) => {
        if (active) setState({ data, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (active) setState((prev) => ({ data: prev.data, loading: false, error }));
      });
    return () => {
      active = false;
    };
  }, [...deps, attempt, enabled]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  return { ...state, reload };
}
