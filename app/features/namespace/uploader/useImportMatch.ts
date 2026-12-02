import { useEffect, useMemo, useState } from "react";
import { type ImportMatch, matchImportFiles } from "./importMatch";

export function useImportMatch(
  files: File[] | null,
  force: boolean,
  owner?: string,
) {
  const key = useMemo(() => ({ files, force, owner }), [files, force, owner]);
  const [state, setState] = useState<{
    key: object | null;
    matches: Record<number, ImportMatch>;
    error: boolean;
  }>({ key: null, matches: {}, error: false });
  useEffect(() => {
    const controller = new AbortController();
    if (!files || force) return () => controller.abort();
    void matchImportFiles(files, controller.signal).then(
      (matches) => {
        if (!controller.signal.aborted)
          setState({ key, matches, error: false });
      },
      () => {
        if (!controller.signal.aborted)
          setState({ key, matches: {}, error: true });
      },
    );
    return () => controller.abort();
  }, [files, force, key]);
  return {
    checking: !!files && !force && state.key !== key,
    matches: !force && state.key === key ? state.matches : {},
    error: !force && state.key === key && state.error,
  };
}
