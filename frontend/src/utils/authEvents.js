const refreshListeners = new Set();

/** Subscribe to JWT access-token refresh (e.g. sync /me after rotation). */
export function onAuthSessionRefresh(listener) {
  refreshListeners.add(listener);
  return () => refreshListeners.delete(listener);
}

export function notifyAuthSessionRefresh() {
  refreshListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      /* ignore listener errors */
    }
  });
}
