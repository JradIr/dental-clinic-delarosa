/**
 * Render free-tier services sleep when idle. Prefer a fast login path when the
 * API is already warm; only block/retry on cold-start failures.
 */

const AWAKE_CACHE_MS = 3 * 60 * 1000;
let awakeUntil = 0;

export function getApiHealthUrl() {
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  if (!base) return '';
  return `${base}/health/`;
}

export function shouldWakeDeployedApi() {
  const url = import.meta.env.VITE_API_URL || '';
  return (
    Boolean(import.meta.env.PROD)
    || /onrender\.com/i.test(url)
    || url === '/api'
    || url.startsWith('/api/')
  );
}

export function markApiAwake() {
  awakeUntil = Date.now() + AWAKE_CACHE_MS;
}

export function isApiRecentlyAwake() {
  return Date.now() < awakeUntil;
}

export function isTimeoutOrNetworkError(error) {
  const code = error?.code || '';
  const message = String(error?.message || '');
  return (
    code === 'ECONNABORTED'
    || code === 'ERR_NETWORK'
    || /timeout/i.test(message)
    || /network error/i.test(message)
  );
}

/** Fire-and-forget ping used on app load. */
export function pingApiWake(signal) {
  const healthUrl = getApiHealthUrl();
  if (!healthUrl || !shouldWakeDeployedApi()) return;
  fetch(healthUrl, { signal, cache: 'no-store' })
    .then((res) => {
      if (res.ok) markApiAwake();
    })
    .catch(() => {});
}

/**
 * Quick readiness probe. Skips when we recently saw a healthy response.
 * Used only after a failed login (cold start), not before every attempt.
 */
export async function ensureApiAwake({ timeoutMs = 35000 } = {}) {
  if (!shouldWakeDeployedApi()) return;
  if (isApiRecentlyAwake()) return;

  const healthUrl = getApiHealthUrl();
  if (!healthUrl) return;

  const deadline = Date.now() + timeoutMs;
  let delayMs = 400;

  while (Date.now() < deadline) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 6000);
      const res = await fetch(healthUrl, { signal: controller.signal, cache: 'no-store' });
      window.clearTimeout(timer);
      if (res.ok) {
        markApiAwake();
        return;
      }
    } catch {
      // Dyno still starting — keep retrying.
    }
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    await new Promise((resolve) => {
      window.setTimeout(resolve, Math.min(delayMs, remaining));
    });
    delayMs = Math.min(Math.round(delayMs * 1.4), 2500);
  }
}
