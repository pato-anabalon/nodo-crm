import { useState } from "react";

/**
 * Pull to refresh that spins only when somebody pulled. A screen opened from
 * the cache draws at once and asks the server again behind it; drawn from
 * `isRefetching`, the pull's spinner turned up over content that was already
 * there every time that happened — a job opened a second time, a list after a
 * save — as if the screen were still loading.
 */
export function usePullRefresh(refresh: () => unknown) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };
  return { refreshing, onRefresh };
}
